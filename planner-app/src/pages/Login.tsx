import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../store/AuthContext'

export default function Login() {
  const { user, loading, signIn, signUp, resendConfirmation, syncEnabled } = useAuth()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [needsConfirm, setNeedsConfirm] = useState(false)
  const [resending, setResending] = useState(false)
  const [resendMsg, setResendMsg] = useState<string | null>(null)

  if (!loading && user) return <Navigate to="/" replace />

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null); setInfo(null); setResendMsg(null)
    if (!syncEnabled) { setError('Supabase не настроен. Добавь ключи в .env и перезапусти приложение.'); return }
    if (!email.trim() || !password.trim()) { setError('Введите email и пароль.'); return }
    setBusy(true)
    try {
      if (mode === 'signin') {
        const res = await signIn(email.trim(), password)
        if (res.error) setError(res.error)
        else setNeedsConfirm(false)
      } else {
        const res = await signUp(email.trim(), password)
        if (res.error) setError(res.error)
        else if (res.needsConfirm) {
          setNeedsConfirm(true)
          setMode('signin')
          setInfo('Аккаунт создан. Подтвердите почту: откройте письмо от Supabase (проверьте «Спам»). Пока адрес не подтверждён, вход выдаёт «Invalid login credentials».')
        } else {
          setNeedsConfirm(false)
          setInfo('Аккаунт создан. Выполняется вход...')
        }
      }
    } catch (err: any) {
      console.error('Auth error', err)
      setError(err?.message || 'Не удалось выполнить вход. Проверьте интернет и попробуйте снова.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'var(--bg)' }}>
      <div className="card" style={{ width: 'min(460px, 100%)', padding: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <div className="brand-mark" style={{ width: 46, height: 46 }}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="m9 16 2 2 4-5"/>
            </svg>
          </div>
          <div>
            <div style={{ fontSize: 22, fontWeight: 750 }}>Мой планер</div>
            <div className="small muted">Вход для синхронизации между устройствами</div>
          </div>
        </div>

        {!syncEnabled && (
          <div style={{ padding: 12, borderRadius: 10, background: 'var(--accent-soft)', color: 'var(--text)', fontSize: 13, lineHeight: 1.7, marginBottom: 16 }}>
            Supabase не настроен. Приложение работает в локальном режиме. Чтобы включить аккаунт и синхронизацию, укажи <code>VITE_SUPABASE_URL</code> и <code>VITE_SUPABASE_ANON_KEY</code> в <code>.env</code>.
          </div>
        )}

        <div className="seg" style={{ marginBottom: 18 }}>
          <button className={mode==='signin'?'active':''} onClick={()=>setMode('signin')}>Вход</button>
          <button className={mode==='signup'?'active':''} onClick={()=>setMode('signup')}>Регистрация</button>
        </div>

        <form onSubmit={submit}>
          <div className="field">
            <label>Email</label>
            <input className="input" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" autoFocus />
          </div>
          <div className="field">
            <label>Пароль</label>
            <input className="input" type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Минимум 6 символов" />
          </div>
          {error && <div style={{ color: 'var(--danger)', fontSize: 13, marginBottom: 10 }}>{error}</div>}
          {info && <div style={{ color: 'var(--success)', fontSize: 13, marginBottom: 10 }}>{info}</div>}
          <button className="btn primary" style={{ width: '100%', justifyContent: 'center' }} disabled={busy || loading}>
            {busy ? 'Подождите...' : (mode === 'signin' ? 'Войти' : 'Создать аккаунт')}
          </button>
        </form>

        {needsConfirm && (
          <>
            <button
              type="button"
              className="btn"
              style={{ width: '100%', justifyContent: 'center', marginTop: 10 }}
              disabled={resending}
              onClick={async () => {
                setResending(true); setResendMsg(null)
                try {
                  const res = await resendConfirmation(email.trim())
                  setResendMsg(res.error ? `Не удалось отправить: ${res.error}` : 'Письмо отправлено повторно.')
                } catch (err: any) {
                  setResendMsg(`Не удалось отправить: ${err?.message || 'ошибка сети'}`)
                } finally { setResending(false) }
              }}
            >
              {resending ? 'Отправляем...' : 'Отправить письмо повторно'}
            </button>
            {resendMsg && (
              <div style={{ color: resendMsg.startsWith('Не удалось') ? 'var(--danger)' : 'var(--success)', fontSize: 13, marginTop: 8 }}>
                {resendMsg}
              </div>
            )}
          </>
        )}

        <p className="small muted" style={{ marginTop: 16, lineHeight: 1.7 }}>
          Можно пользоваться планером и без входа — данные останутся на этом устройстве. Вход нужен для синхронизации между компьютером и телефоном.
        </p>
      </div>
    </div>
  )
}
