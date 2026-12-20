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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(!!supabase)

  useEffect(() => {
    if (!supabase) { setLoading(false); return }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess)
    })
    return () => { sub.subscription.unsubscribe() }
  }, [])

  const value = useMemo<AuthCtx>(() => ({
    session,
    user: session?.user ?? null,
    loading,
    syncEnabled,
    signIn: async (email, password) => {
      if (!supabase) return { error: 'Supabase не настроен' }
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      return { error: error?.message }
    },
    signUp: async (email, password) => {
      if (!supabase) return { error: 'Supabase не настроен' }
      const { data, error } = await supabase.auth.signUp({ email, password })
      return { error: error?.message, needsConfirm: !data.session && !error }
    },
    resendConfirmation: async (email) => {
      if (!supabase) return { error: 'Supabase не настроен' }
      const { error } = await supabase.auth.resend({ type: 'signup', email })
      return { error: error?.message }
    },
    signOut: async () => { if (supabase) await supabase.auth.signOut() },
  }), [session, loading])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
