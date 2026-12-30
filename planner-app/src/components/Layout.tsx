import { NavLink, Outlet, useLocation, Link } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { useAuth } from '../store/AuthContext'
import { useAppBadge } from '../hooks/useAppBadge'
import { todayISO } from '../lib/date'

const nav = [
  { to: '/', label: 'Сегодня', icon: TodayIcon },
  { to: '/planner', label: 'Планы', icon: PlanIcon },
  { to: '/finance', label: 'Финансы', icon: FinanceIcon },
  { to: '/diary', label: 'Дневник', icon: DiaryIcon },
  { to: '/goals', label: 'Цели', icon: GoalIcon },
  { to: '/habits', label: 'Привычки', icon: HabitIcon },
  { to: '/settings', label: 'Настройки', icon: SettingsIcon },
]

export default function Layout() {
  const { data, syncStatus, syncError } = useStore()
  const { user, syncEnabled } = useAuth()
  const loc = useLocation()
  const openTasks = data.tasks.filter(t => t.status !== 'done' && t.date <= todayISO()).length
  useAppBadge(openTasks)
  const title = nav.find(n => n.to === loc.pathname)?.label || 'Планер'
  const name = data.settings.userName?.trim()
  const syncText = !syncEnabled ? 'Локальный режим' : !user ? 'Вход не выполнен' : syncStatus === 'offline' ? 'Ожидает сети' : syncStatus === 'syncing' ? 'Синхронизация…' : syncStatus === 'error' ? 'Ошибка синхронизации' : 'Синхронизировано'

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="m9 16 2 2 4-5"/>
            </svg>
          </div>
          <div>
            <div className="brand-name">Мой планер</div>
            <div className="brand-sub">{name ? `Привет, ${name}` : 'Твой центр жизни'}</div>
          </div>
        </div>
        <nav className="side-nav">
          {nav.map(item => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}>
              <item.icon />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="sidebar-foot-note">
            {user && syncStatus === 'error' ? (
              <Link to="/settings" style={{ color: 'var(--danger, #d93848)', fontWeight: 700, marginBottom: 6, display: 'inline-block' }} title={syncError || 'Ошибка синхронизации'}>{syncText} →</Link>
            ) : (
              <div style={{marginBottom:6}} title={syncError || undefined}>{syncText}</div>
            )}
            {syncEnabled && !user ? <Link to="/login">Войти для синхронизации</Link> : <span>{user ? user.email : 'Данные хранятся на этом устройстве'}</span>}
          </div>
        </div>
      </aside>

      <div className="main-wrap">
        <header className="topbar">
          <div>
            <h1 className="page-title">{title}</h1>
            <p className="page-sub">{new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>

      <nav className="bottom-nav">
        {nav.map(item => (
          <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => 'bottom-nav-item' + (isActive ? ' active' : '')}>
            <item.icon />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

function TodayIcon() {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>
}
function PlanIcon() {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
}
function FinanceIcon() {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 7h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/><path d="M16 12h2"/><path d="M3 7l2-3h14l2 3"/></svg>
}
function DiaryIcon() {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 1 4 16.5z"/><path d="M4 16.5A2.5 2.5 0 0 1 6.5 14H20"/></svg>
}
function SettingsIcon() {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1l2.1-1.6-1.5-2.6-2.4 1a7 7 0 0 0-1.7-1l-.3-2.6h-3l-.3 2.6a7 7 0 0 0-1.7 1l-2.4-1-1.5 2.6L5.1 11a7 7 0 0 0 0 2l-2.1 1.6 1.5 2.6 2.4-1c.5.4 1.1.8 1.7 1l.3 2.6h3l.3-2.6c.6-.2 1.2-.6 1.7-1l2.4 1 1.5-2.6L18.9 13c.1-.3.1-.7.1-1Z"/></svg>
}
function GoalIcon(){ return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/></svg> }
function HabitIcon(){ return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 21c5-3 7-7 7-11a7 7 0 1 0-14 0c0 4 2 8 7 11Z"/><path d="M12 17v-8"/><path d="M9 11h6"/></svg> }
