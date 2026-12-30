import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { todayISO, formatDate, weekdayName, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, monthLabel as monthLabelFromDate } from '../lib/date'
import { formatMoney, moodEmoji } from '../lib/format'
import { describeRepeat } from '../lib/recurrence'
import Modal from '../components/Modal'
import { Priority, WidgetKey, Dashboard } from '../types'

const DASHBOARD_ORDER: Record<Exclude<Dashboard, 'all'>, WidgetKey[]> = {
  morning: ['tasks', 'habits', 'calendar', 'diary', 'finance', 'goals'],
  work: ['tasks', 'calendar', 'goals', 'finance', 'diary', 'habits'],
  evening: ['diary', 'finance', 'habits', 'goals', 'calendar', 'tasks'],
}
const DASHBOARD_LABELS: [Dashboard, string][] = [
  ['all', 'Все'], ['morning', 'Утро'], ['work', 'Работа'], ['evening', 'Вечер'],
]
const quickExpenseCats = ['Еда', 'Транспорт', 'Дом', 'Здоровье', 'Подписки', 'Покупки', 'Развлечения', 'Другое']

export default function Today() {
  const { data, dispatch } = useStore()
  const navigate = useNavigate()
  const today = todayISO()
  const [searchParams, setSearchParams] = useSearchParams()
  const [quickTask, setQuickTask] = useState(() => searchParams.has('new'))
  const [quickExpense, setQuickExpense] = useState(false)
  const [fabOpen, setFabOpen] = useState(false)
  const fabRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!fabOpen) return
    const onDown = (e: PointerEvent) => { if (fabRef.current && !fabRef.current.contains(e.target as Node)) setFabOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFabOpen(false) }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [fabOpen])

  useEffect(() => {
    if (searchParams.has('new')) setQuickTask(true)
  }, [searchParams])

  const closeQuickTask = () => {
    setQuickTask(false)
    if (searchParams.has('new')) setSearchParams({}, { replace: true })
  }

  const todayTasks = useMemo(() => data.tasks.filter(t => t.date === today).sort((a,b) => (a.status==='done'?1:0)-(b.status==='done'?1:0)), [data.tasks, today])
  const doneCount = todayTasks.filter(t => t.status === 'done').length
  const overdue = useMemo(() => data.tasks.filter(t => t.date < today && t.status !== 'done'), [data.tasks, today])

  const month = today.slice(0, 7)
  const monthTx = data.transactions.filter(t => t.date.startsWith(month))
  const income = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const expense = monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)

  const todayEntry = data.diary.find(d => d.date === today)
  const lastEntry = [...data.diary].sort((a,b) => b.date.localeCompare(a.date))[0]

  const habits = data.habits.filter(h => !h.archived)
  const habitDone = habits.filter(h => data.habitLogs.some(l => l.habitId === h.id && l.date === today && l.done)).length

  const w = data.settings.widgets

  const tasksWidget = (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">План на сегодня</h2>
          <p className="card-sub" style={{textTransform:'capitalize'}}>{weekdayName(today)}, {formatDate(today)}</p>
        </div>
        <button className="btn primary sm" onClick={() => setQuickTask(true)}>+ Задача</button>
      </div>
      {todayTasks.length === 0 ? (
        <div className="empty"><div className="empty-icon">☀️</div>На сегодня задач нет. Добавь первую.</div>
      ) : (
        <ul className="task-list">
          {todayTasks.slice(0, 7).map(t => (
            <li key={t.id} className="task-item">
              <button className={'task-check' + (t.status === 'done' ? ' done' : '')} onClick={() => dispatch({ type: 'toggleTask', id: t.id })} aria-label="Готово">
                {t.status === 'done' && <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="m5 12 4 4 10-9"/></svg>}
              </button>
              <div className="task-body">
                <div className={'task-title' + (t.status === 'done' ? ' done' : '')}>{t.title}</div>
                <div className="task-meta">
                  {t.time && <span>⏰ {t.time}</span>}
                  {t.project && <span>📁 {t.project}</span>}
                  <PriorityPill p={t.priority} />
                  {t.repeat && t.repeat.type !== 'none' && <span className="pill blue">{describeRepeat(t.repeat)}</span>}
                  {t.remindMinutes !== undefined && <span>🔔 {t.remindMinutes === 0 ? 'в момент' : `за ${t.remindMinutes} мин`}</span>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {todayTasks.length > 7 && <div style={{marginTop:12}}><Link to="/planner" className="small">Показать все ({todayTasks.length}) →</Link></div>}
      {overdue.length > 0 && <div style={{marginTop:14, paddingTop:12, borderTop:'1px solid var(--line)'}} className="small muted">Есть просроченные задачи — <Link to="/planner">открыть планы</Link></div>}
    </div>
  )

  const financeWidget = (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Финансы</h2>
          <p className="card-sub">Последние операции за месяц</p>
        </div>
        <Link to="/finance" className="btn sm">Открыть</Link>
      </div>
      {monthTx.length === 0 ? (
        <div className="empty"><div className="empty-icon">💳</div>Пока нет операций. Добавь доход или расход.</div>
      ) : (
        <div>
          {[...monthTx].sort((a,b)=>b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0,5).map(tx => (
            <div key={tx.id} className="tx-row">
              <div className={'tx-icon ' + tx.type}>{tx.type === 'income' ? '↓' : '↑'}</div>
              <div className="tx-body">
                <div className="tx-title">{tx.category || (tx.type === 'income' ? 'Доход' : 'Расход')}</div>
                <div className="tx-meta">{tx.note || tx.date}</div>
              </div>
              <div className={'tx-amount ' + (tx.type === 'income' ? 'pos' : 'neg')}>
                {tx.type === 'income' ? '+' : '-'}{formatMoney(tx.amount, data.settings.currency)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )

  const diaryWidget = (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Дневник</h2>
          <p className="card-sub">Как прошёл день?</p>
        </div>
        <Link to="/diary" className="btn sm">{todayEntry ? 'Открыть' : 'Написать'}</Link>
      </div>
      {lastEntry ? (
        <div>
          <div className="diary-date">{formatDate(lastEntry.date)}</div>
          <div style={{display:'flex', alignItems:'center', gap:10, marginBottom:8}}>
            <span className="mood">{moodEmoji[lastEntry.mood] || '😐'}</span>
            <h3 className="diary-title" style={{fontSize:15}}>{lastEntry.title || 'Запись дня'}</h3>
          </div>
          <p className="diary-text" style={{color:'var(--muted)', maxHeight:96, overflow:'hidden'}}>{lastEntry.text || 'Без текста'}</p>
        </div>
      ) : (
        <div className="empty"><div className="empty-icon">📓</div>Записей пока нет. Начни дневник с пары строк о сегодняшнем дне.</div>
      )}
    </div>
  )

  const habitsWidget = (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Привычки</h2>
          <p className="card-sub">Отметь, что сделал сегодня</p>
        </div>
        <Link to="/habits" className="btn sm">Все</Link>
      </div>
      {habits.length === 0 ? (
        <div className="empty"><div className="empty-icon">🌱</div>Пока нет привычек. Добавь их в разделе «Привычки».</div>
      ) : (
        <div>
          {habits.map(h => {
            const done = data.habitLogs.some(l => l.habitId === h.id && l.date === today && l.done)
            return (
              <div key={h.id} className="habit-row">
                <span className="habit-dot" style={{ background: h.color || 'var(--accent)' }} />
                <span className="habit-name">{h.name}</span>
                <button className={'habit-check' + (done ? ' done' : '')} onClick={() => dispatch({ type: 'toggleHabitLog', habitId: h.id, date: today })} aria-label="Отметить">
                  {done && <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="m5 12 4 4 10-9"/></svg>}
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )

  const activeGoals = data.goals.filter(g => g.status === 'active').slice(0, 3)
  const goalsWidget = (
    <div className="card">
      <div className="card-header">
        <div><h2 className="card-title">Цели</h2><p className="card-sub">Прогресс по главному</p></div>
        <Link to="/goals" className="btn sm">Все</Link>
      </div>
      {activeGoals.length === 0 ? (
        <div className="empty"><div className="empty-icon">🎯</div>Пока нет активных целей.</div>
      ) : (
        <div className="stack" style={{ gap: 14 }}>
          {activeGoals.map(g => (
            <div key={g.id}>
              <div className="row-between small" style={{ marginBottom: 6 }}><span>{g.title}</span><span className="muted">{g.progress}%</span></div>
              <div style={{ height: 8, background: 'var(--bg-soft)', borderRadius: 99, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${g.progress}%`, background: 'var(--accent)' }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )


  const monthStart = startOfMonth(today)
  const monthEnd = endOfMonth(today)
  const gridStart = startOfWeek(monthStart, data.settings.weekStartsOn)
  const gridEnd = endOfWeek(monthEnd, data.settings.weekStartsOn)
  const cells: string[] = []
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) cells.push(d)
  const taskDays = new Set(data.tasks.filter(t => t.status !== 'done').map(t => t.date))
  const dowNames = data.settings.weekStartsOn === 1
    ? ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
    : ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
  const calendarWidget = (
    <div className="card">
      <div className="card-header">
        <div><h2 className="card-title">Календарь</h2><p className="card-sub">{monthLabelFromDate(monthStart)}</p></div>
        <Link to="/planner" className="btn sm">Планы</Link>
      </div>
      <div className="cal-grid">
        {dowNames.map(n => <div key={n} className="cal-dow">{n}</div>)}
        {cells.map(d => (
          <Link key={d} to={`/planner?date=${d}`} className={'cal-cell' + (d.slice(0, 7) !== today.slice(0, 7) ? ' muted' : '') + (d === today ? ' today' : '')}>
            {Number(d.slice(8, 10))}
            {taskDays.has(d) && <span className="dot" />}
          </Link>
        ))}
      </div>
    </div>
  )

  const widgetNodes: Record<WidgetKey, React.ReactNode> = {
    tasks: tasksWidget,
    finance: financeWidget,
    diary: diaryWidget,
    habits: habitsWidget,
    goals: goalsWidget,
    calendar: calendarWidget,
  }

  const activeDashboard = data.settings.activeDashboard || 'all'
  const order = (activeDashboard === 'all' ? data.settings.widgetOrder : DASHBOARD_ORDER[activeDashboard]).filter(key => w[key])

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="grid grid-4">
        <div className="card stat">
          <div className="stat-label">Задачи на сегодня</div>
          <div className="stat-value">{doneCount}/{todayTasks.length}</div>
          <div className="stat-note">{overdue.length > 0 ? <span style={{color:'var(--danger)'}}>Просрочено: {overdue.length}</span> : 'Все под контролем'}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Доход за месяц</div>
          <div className="stat-value pos">{formatMoney(income, data.settings.currency)}</div>
          <div className="stat-note">{monthLabel(month)}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Расход за месяц</div>
          <div className="stat-value neg">{formatMoney(expense, data.settings.currency)}</div>
          <div className="stat-note">Баланс: {formatMoney(income - expense, data.settings.currency)}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Привычки сегодня</div>
          <div className="stat-value">{habitDone}/{habits.length}</div>
          <div className="stat-note">{habits.length ? (habitDone === habits.length ? 'Все выполнены!' : 'Отметь прогресс') : 'Добавь привычки в планах'}</div>
        </div>
      </div>

      <div className="row-between" style={{ flexWrap: 'wrap' }}>
        <div className="seg">
          {DASHBOARD_LABELS.map(([key, label]) => (
            <button key={key} className={activeDashboard === key ? 'active' : ''} onClick={() => dispatch({ type: 'patchSettings', patch: { activeDashboard: key } })}>{label}</button>
          ))}
        </div>
        <span className="small muted">Порядок и размер блоков — в «Настройках»</span>
      </div>

      <div className="widgets-grid">
        {order.map(key => (
          <div key={key} className={`widget widget-${data.settings.widgetSizes?.[key] || 'm'}`}>
            {widgetNodes[key]}
          </div>
        ))}
      </div>

      <div className="fab-wrap" ref={fabRef}>
        {fabOpen && (
          <div className="fab-menu" role="menu">
            <button type="button" onClick={() => { setFabOpen(false); setQuickTask(true) }}><span className="fab-menu-icon">＋</span>Новая задача</button>
            <button type="button" onClick={() => { setFabOpen(false); setQuickExpense(true) }}><span className="fab-menu-icon">💳</span>Новый расход</button>
            <button type="button" onClick={() => { setFabOpen(false); navigate('/diary?new=1') }}><span className="fab-menu-icon">📓</span>Запись в дневник</button>
          </div>
        )}
        <button type="button" className={'fab' + (fabOpen ? ' open' : '')} onClick={() => setFabOpen(v => !v)} aria-label="Быстрые действия" aria-expanded={fabOpen}>
          <span className="fab-plus">+</span>
        </button>
      </div>

      {quickTask && <QuickTaskModal date={today} onClose={closeQuickTask} />}
      {quickExpense && <QuickExpenseModal date={today} onClose={() => setQuickExpense(false)} />}
    </div>
  )
}

function PriorityPill({ p }: { p: Priority }) {
  const map = { low: ['Низкий', ''], medium: ['Средний', 'orange'], high: ['Высокий', 'red'] } as const
  const [label, cls] = map[p]
  return <span className={'pill ' + cls}>{label}</span>
}

function monthLabel(ym: string) {
  const d = new Date(ym + '-01T00:00:00')
  const s = d.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function QuickTaskModal({ date, onClose }: { date: string; onClose: () => void }) {
  const { dispatch } = useStore()
  const [title, setTitle] = useState('')
  const [time, setTime] = useState('')
  const [priority, setPriority] = useState<Priority>('medium')
  const [project, setProject] = useState('Личное')
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    dispatch({ type: 'upsertTask', task: { title: title.trim(), notes: '', date, time: time || undefined, priority, status: 'todo', project, repeat: { type: 'none' } } })
    onClose()
  }
  return (
    <Modal title="Новая задача" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Отмена</button><button className="btn primary" onClick={submit}>Сохранить</button></>}>
      <form onSubmit={submit}>
        <div className="field"><label>Что нужно сделать</label><input className="input" autoFocus value={title} onChange={e=>setTitle(e.target.value)} placeholder="Например: Оплатить счета" /></div>
        <div className="field-row">
          <div className="field"><label>Время (необязательно)</label><input className="input" type="time" value={time} onChange={e=>setTime(e.target.value)} /></div>
          <div className="field"><label>Приоритет</label>
            <select className="input" value={priority} onChange={e=>setPriority(e.target.value as Priority)}>
              <option value="low">Низкий</option><option value="medium">Средний</option><option value="high">Высокий</option>
            </select>
          </div>
        </div>
        <div className="field"><label>Список</label><input className="input" value={project} onChange={e=>setProject(e.target.value)} placeholder="Личное / Работа" /></div>
      </form>
    </Modal>
  )
}

function QuickExpenseModal({ date, onClose }: { date: string; onClose: () => void }) {
  const { data, dispatch } = useStore()
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState(quickExpenseCats[0])
  const [note, setNote] = useState('')
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const value = Number(String(amount).replace(',', '.'))
    if (!value || value <= 0) return
    dispatch({ type: 'upsertTx', tx: { type: 'expense', amount: value, category, account: 'Основной', date, note: note.trim() } })
    onClose()
  }
  return (
    <Modal title="Быстрый расход" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Отмена</button><button className="btn primary" onClick={submit}>Сохранить</button></>}>
      <form onSubmit={submit}>
        <div className="field"><label>Сумма</label><input className="input" type="number" min="0" step="0.01" autoFocus value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Например: 350" /></div>
        <div className="field"><label>Категория</label><select className="input" value={category} onChange={e=>setCategory(e.target.value)}>{quickExpenseCats.map(c => <option key={c}>{c}</option>)}</select></div>
        <div className="field"><label>Комментарий (необязательно)</label><input className="input" value={note} onChange={e=>setNote(e.target.value)} placeholder="На что потратили" /></div>
        <p className="small muted">Запись появится в разделе «Финансы» и попадёт в расчёт помощника «Сколько можно потратить». Валюта: {data.settings.currency}.</p>
      </form>
    </Modal>
  )
}
