import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase, syncEnabled } from '../lib/supabase'

interface AuthCtx {
  session: Session | null
  user: User | null
  loading: boolean
  syncEnabled: boolean
  signIn: (email: string, password: string) => Promise<{ error?: string }>
  signUp: (email: string, password: string) => Promise<{ error?: string; needsConfirm?: boolean }>
  resendConfirmation: (email: string) => Promise<{ error?: string }>
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthCtx | null>(null)
const AUTH_TIMEOUT_MS = 15000

function withTimeout<T>(p: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = window.setTimeout(() => reject(new Error('AUTH_TIMEOUT')), AUTH_TIMEOUT_MS)
    p.then(
      v => { window.clearTimeout(id); resolve(v) },
      e => { window.clearTimeout(id); reject(e) },
    )
  })
}

function friendlyAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '')
  if (msg === 'AUTH_TIMEOUT') {
    return 'Сервер Supabase не ответил за 15 секунд. Проверьте, открывается ли ваш проект в Supabase Dashboard.'
  }
  if (err instanceof TypeError || /failed to fetch|network ?error|network request failed|load failed|econn|enotfound|dns/i.test(msg)) {
    return 'Не удалось подключиться к серверу Supabase. Похоже, проект удалён, переименован или временно недоступен. Проверьте проект в Supabase Dashboard (приложение продолжает работать локально без входа).'
  }
  if (/invalid login credentials/i.test(msg)) {
    return 'Invalid login credentials (неверный email или пароль, либо почта ещё не подтверждена)'
  }
  return msg || 'Неизвестная ошибка входа'
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(!!supabase)

  useEffect(() => {
    if (!supabase) { setLoading(false); return }
    let cancelled = false
    withTimeout(supabase.auth.getSession())
      .then(({ data }) => { if (!cancelled) setSession(data.session ?? null) })
      .catch(() => { if (!cancelled) setSession(null) })
      .finally(() => { if (!cancelled) setLoading(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess)
      setLoading(false)
    })
    return () => { cancelled = true; sub.subscription.unsubscribe() }
  }, [])

  const value = useMemo<AuthCtx>(() => ({
    session,
    user: session?.user ?? null,
    loading,
    syncEnabled,
    signIn: async (email, password) => {
      if (!supabase) return { error: 'Supabase не настроен' }
      try {
        const { error } = await withTimeout(supabase.auth.signInWithPassword({ email, password }))
        return { error: error ? friendlyAuthError(error) : undefined }
      } catch (err) {
        return { error: friendlyAuthError(err) }
      }
    },
    signUp: async (email, password) => {
      if (!supabase) return { error: 'Supabase не настроен' }
      try {
        const { data, error } = await withTimeout(supabase.auth.signUp({ email, password }))
        return { error: error ? friendlyAuthError(error) : undefined, needsConfirm: !data.session && !error }
      } catch (err) {
        return { error: friendlyAuthError(err) }
      }
    },
    resendConfirmation: async (email) => {
      if (!supabase) return { error: 'Supabase не настроен' }
      try {
        const { error } = await withTimeout(supabase.auth.resend({ type: 'signup', email }))
        return { error: error ? friendlyAuthError(error) : undefined }
      } catch (err) {
        return { error: friendlyAuthError(err) }
      }
    },
    signOut: async () => {
      if (!supabase) return
      try { await withTimeout(supabase.auth.signOut()) } catch { /* локальный выход ниже */ }
    },
  }), [session, loading])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
