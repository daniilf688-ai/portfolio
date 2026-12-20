import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { todayISO, toISO, startOfMonth, endOfMonth, startOfWeek, addDays, formatDate, monthLabel } from '../lib/date'
import Modal from '../components/Modal'
import { Task, Priority, TaskStatus, RepeatRule } from '../types'
import { describeRepeat } from '../lib/recurrence'

export default function Planner() {
  const { data, dispatch } = useStore()
  const [selected, setSelected] = useState(todayISO())
  const [monthCursor, setMonthCursor] = useState(todayISO().slice(0, 7) + '-01')
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    const d = params.get('date')
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
      setSelected(d)
      setMonthCursor(d.slice(0, 7) + '-01')
      setParams({}, { replace: true })
    }
  }, [params])
  const [editing, setEditing] = useState<Partial<Task> | null>(null)
  const [mode, setMode] = useState<'list'|'timeline'|'kanban'>('list')
  const [showHabit, setShowHabit] = useState(false)

  const tasksForDay = useMemo(() => data.tasks.filter(t => t.date === selected).sort(sortTasks), [data.tasks, selected])
  const overdue = useMemo(() => data.tasks.filter(t => t.date < todayISO() && t.status !== 'done').sort((a,b)=>a.date.localeCompare(b.date)), [data.tasks])
  const taskDates = useMemo(() => new Set(data.tasks.filter(t=>t.status!=='done').map(t=>t.date)), [data.tasks])

  const weekStart = startOfWeek(selected, data.settings.weekStartsOn)
  const weekDays = Array.from({length:7}, (_,i)=>addDays(weekStart,i))

  const openNew = (date = selected) => setEditing({ date, title: '', notes: '', priority: 'medium', status: 'todo', project: 'Личное', time: '', repeat: {type:'none'}, remindMinutes: undefined })

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="grid grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Календарь</h2>
              <p className="card-sub">Выбери день для планирования</p>
            </div>
            <button className="btn sm" onClick={() => { setSelected(todayISO()); setMonthCursor(todayISO().slice(0,7)+'-01') }}>Сегодня</button>
          </div>
          <MiniCalendar
            month={monthCursor}
            selected={selected}
            taskDates={taskDates}
            weekStartsOn={data.settings.weekStartsOn}
            onSelect={(d) => setSelected(d)}
            onMonthChange={setMonthCursor}
          />
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Неделя</h2>
              <p className="card-sub">Быстрый переход по дням</p>
            </div>
          </div>
          <div className="stack" style={{gap:8}}>
            {weekDays.map(d => {
              const count = data.tasks.filter(t=>t.date===d && t.status!=='done').length
              const done = data.tasks.filter(t=>t.date===d && t.status==='done').length
              const active = d === selected
              const isToday = d === todayISO()
              return (
                <button key={d} onClick={()=>{setSelected(d); setMonthCursor(d.slice(0,7)+'-01')}} style={{
                  display:'flex', alignItems:'center', justifyContent:'space-between', gap:12,
                  padding:'10px 12px', borderRadius:10, border:'1px solid ' + (active?'var(--accent)':'var(--line)'),
                  background: active?'var(--accent-soft)':'transparent', textAlign:'left'
                }}>
                  <div style={{display:'flex', alignItems:'center', gap:10}}>
                    <div style={{width:36, height:36, borderRadius:10, background: isToday?'var(--accent)':'var(--bg-soft)', color:isToday?'#fff':'var(--text)', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, fontSize:14}}>
                      {Number(d.slice(8,10))}
                    </div>
                    <div>
                      <div style={{fontSize:14, fontWeight:550, textTransform:'capitalize'}}>{new Date(d+'T00:00:00').toLocaleDateString('ru-RU',{weekday:'long'})}</div>
                      <div className="small muted">{formatDate(d)}</div>
                    </div>
                  </div>
                  <div className="small muted">{count + done > 0 ? `${done}/${count+done}` : '—'}</div>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Задачи на {formatDate(selected)}</h2>
            <p className="card-sub">{tasksForDay.length === 0 ? 'Ничего не запланировано' : `Всего: ${tasksForDay.length}, готово: ${tasksForDay.filter(t=>t.status==='done').length}`}</p>
          </div>
          <div className="row" style={{gap:8}}>
            <div className="seg">
              <button className={mode==='list'?'active':''} onClick={()=>setMode('list')}>Список</button>
              <button className={mode==='timeline'?'active':''} onClick={()=>setMode('timeline')}>Таймлайн</button>
              <button className={mode==='kanban'?'active':''} onClick={()=>setMode('kanban')}>Доска</button>
            </div>
            <button className="btn primary" onClick={() => openNew(selected)}>+ Добавить задачу</button>
          </div>
        </div>
        {mode==='timeline' ? (
          <div className="stack" style={{gap:0}}>
            {Array.from({length:18},(_,i)=>String(i+6).padStart(2,'0')+':00').map(h=>{
              const ht=tasksForDay.filter(t=>t.time?.slice(0,2)===h.slice(0,2))
              return <div key={h} style={{display:'flex',gap:12,borderTop:'1px solid var(--line)',padding:'8px 0',minHeight:48}}>
                <div className="small muted" style={{width:44,flexShrink:0}}>{h}</div>
                <div className="stack" style={{gap:6,flex:1}}>{ht.map(t=><button key={t.id} className="btn sm" style={{justifyContent:'flex-start'}} onClick={()=>setEditing(t)}>{t.title}{t.status==='done'?' ✅':''}</button>)}</div>
              </div>
            })}
          </div>
        ) : mode==='kanban' ? (
          <div className="grid grid-3">
            {(['todo','in_progress','done'] as TaskStatus[]).map(st=>(
              <div key={st} style={{background:'var(--bg-soft)',borderRadius:12,padding:12,minHeight:160}}>
                <div className="small" style={{fontWeight:650,marginBottom:10,textTransform:'capitalize'}}>{st==='todo'?'Не начато':st==='in_progress'?'В процессе':'Готово'}</div>
                <div className="stack" style={{gap:8}}>
                  {tasksForDay.filter(t=>t.status===st).map(t=><div key={t.id} className="card" style={{padding:12,boxShadow:'none'}}><div className="task-title">{t.title}</div><div className="row" style={{gap:4,marginTop:8}}><button className="btn sm" onClick={()=>setEditing(t)}>✎</button><button className="btn sm" onClick={()=>dispatch({type:'deleteTask',id:t.id})}>🗑</button></div></div>)}
                  {tasksForDay.filter(t=>t.status===st).length===0&&<div className="small muted">Пусто</div>}
                </div>
              </div>
            ))}
          </div>
        ) : tasksForDay.length === 0 ? (
          <div className="empty"><div className="empty-icon">🗓️</div>На этот день планов нет.</div>
        ) : (
          <ul className="task-list">
            {tasksForDay.map(t => (
              <li key={t.id} className="task-item">
                <button className={'task-check' + (t.status === 'done' ? ' done' : '')} onClick={() => dispatch({ type: 'toggleTask', id: t.id })}>
                  {t.status === 'done' && <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="m5 12 4 4 10-9"/></svg>}
                </button>
                <div className="task-body">
                  <div className={'task-title' + (t.status === 'done' ? ' done' : '')}>{t.title}</div>
                  <div className="task-meta">
                    {t.time && <span>⏰ {t.time}</span>}
                    {t.project && <span>📁 {t.project}</span>}
                    <PriorityPill p={t.priority} />
                    {t.repeat && t.repeat.type!=='none' && <span className="pill blue">{describeRepeat(t.repeat)}</span>}
                    {t.remindMinutes!==undefined && <span>🔔 {t.remindMinutes} мин</span>}
                    {t.notes && <span className="muted">есть заметка</span>}
                  </div>
                </div>
                <div className="task-actions">
                  <button className="btn-icon" onClick={() => setEditing(t)} aria-label="Редактировать"><EditIcon/></button>
                  <button className="btn-icon" onClick={() => dispatch({ type: 'deleteTask', id: t.id })} aria-label="Удалить"><TrashIcon/></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {overdue.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title" style={{color:'var(--danger)'}}>Просрочено</h2>
              <p className="card-sub">Задачи, которые остались незакрытыми</p>
            </div>
          </div>
          <ul className="task-list">
            {overdue.slice(0,10).map(t => (
              <li key={t.id} className="task-item">
                <button className={'task-check' + (t.status === 'done' ? ' done' : '')} onClick={() => dispatch({ type: 'toggleTask', id: t.id })} />
                <div className="task-body">
                  <div className="task-title">{t.title}</div>
                  <div className="task-meta"><span style={{color:'var(--danger)'}}>{formatDate(t.date)}</span>{t.project && <span>{t.project}</span>}</div>
                </div>
                <div className="task-actions">
                  <button className="btn sm" onClick={() => dispatch({type:'upsertTask', task: {...t, date: todayISO()}})}>На сегодня</button>
                  <button className="btn-icon" onClick={() => dispatch({ type: 'deleteTask', id: t.id })}><TrashIcon/></button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Привычки</h2>
            <p className="card-sub">Трекер привычек (отмечаются на главном экране)</p>
          </div>
          <button className="btn sm" onClick={() => setShowHabit(true)}>+ Привычка</button>
        </div>
        {data.habits.filter(h=>!h.archived).length === 0 ? (
          <div className="empty">Добавь привычку, чтобы отслеживать её каждый день.</div>
        ) : (
          <div>
            {data.habits.filter(h=>!h.archived).map(h => (
              <div key={h.id} className="habit-row">
                <span className="habit-dot" style={{ background: h.color || 'var(--accent)' }} />
                <span className="habit-name">{h.name}</span>
                <button className="btn-icon" onClick={() => dispatch({type:'deleteHabit', id: h.id})} aria-label="Удалить"><TrashIcon/></button>
              </div>
            ))}
          </div>
        )}
      </div>

      {editing && <TaskModal initial={editing} onClose={() => setEditing(null)} />}
      {showHabit && <HabitModal onClose={() => setShowHabit(false)} />}
    </div>
  )
}

function sortTasks(a: Task, b: Task) {
  if ((a.status==='done') !== (b.status==='done')) return a.status==='done' ? 1 : -1
  const p = {high:0, medium:1, low:2}
  if (p[a.priority] !== p[b.priority]) return p[a.priority]-p[b.priority]
  return (a.time||'99:99').localeCompare(b.time||'99:99')
}

function PriorityPill({ p }: { p: Priority }) {
  const map = { low: ['Низкий', ''], medium: ['Средний', 'orange'], high: ['Высокий', 'red'] } as const
  const [label, cls] = map[p]
  return <span className={'pill ' + cls}>{label}</span>
}

function EditIcon(){ return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg> }
function TrashIcon(){ return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M7 6l1 13h8l1-13"/></svg> }

function MiniCalendar({ month, selected, onSelect, onMonthChange, taskDates, weekStartsOn }: { month: string; selected: string; onSelect:(d:string)=>void; onMonthChange:(m:string)=>void; taskDates:Set<string>; weekStartsOn:0|1 }) {
  const monthStart = startOfMonth(month)
  const monthEnd = endOfMonth(month)
  const gridStart = startOfWeek(monthStart, weekStartsOn)
  const cells: string[] = []
  for (let i=0;i<42;i++) cells.push(addDays(gridStart, i))
  const dows = weekStartsOn === 1 ? ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'] : ['Вс','Пн','Вт','Ср','Чт','Пт','Сб']
  const prev = () => { const d = new Date(monthStart+'T00:00:00'); d.setMonth(d.getMonth()-1); onMonthChange(toISO(d)) }
  const next = () => { const d = new Date(monthStart+'T00:00:00'); d.setMonth(d.getMonth()+1); onMonthChange(toISO(d)) }
  const today = todayISO()
  return (
    <div>
      <div className="cal-head">
        <button className="btn-icon" onClick={prev} aria-label="Предыдущий месяц">‹</button>
        <div style={{fontWeight:650}}>{monthLabel(monthStart)}</div>
        <button className="btn-icon" onClick={next} aria-label="Следующий месяц">›</button>
      </div>
      <div className="cal-grid">
        {dows.map(d => <div key={d} className="cal-dow">{d}</div>)}
        {cells.map(d => {
          const inMonth = d >= monthStart && d <= monthEnd
          const isToday = d === today
          const isSel = d === selected
          return (
            <button key={d} className={'cal-cell' + (!inMonth?' muted':'') + (isToday?' today':'') + (isSel?' selected':'')} onClick={()=>onSelect(d)}>
              {Number(d.slice(8,10))}
              {taskDates.has(d) && !isSel && <span className="dot" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function TaskModal({ initial, onClose }: { initial: Partial<Task>; onClose: () => void }) {
  const { dispatch } = useStore()
  const [title, setTitle] = useState(initial.title || '')
  const [notes, setNotes] = useState(initial.notes || '')
  const [date, setDate] = useState(initial.date || todayISO())
  const [time, setTime] = useState(initial.time || '')
  const [priority, setPriority] = useState<Priority>((initial.priority as Priority) || 'medium')
  const [status, setStatus] = useState<TaskStatus>((initial.status as TaskStatus) || 'todo')
  const [project, setProject] = useState(initial.project || 'Личное')
  const [repeatType, setRepeatType] = useState<RepeatRule['type']>(initial.repeat?.type || 'none')
  const [repeatEvery, setRepeatEvery] = useState(1)
  const [remind, setRemind] = useState<string>(initial.remindMinutes!==undefined?String(initial.remindMinutes):'')

  const save = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!title.trim()) return
    const repeat: RepeatRule = repeatType==='none'?{type:'none'}:({type:repeatType,every:Math.max(1,repeatEvery)} as RepeatRule)
    dispatch({ type: 'upsertTask', task: { id: initial.id, title: title.trim(), notes, date, time: time || undefined, priority, status, project, repeat, remindMinutes: remind?Number(remind):undefined } })
    onClose()
  }

  return (
    <Modal title={initial.id ? 'Редактировать задачу' : 'Новая задача'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Отмена</button><button className="btn primary" onClick={()=>save()}>Сохранить</button></>}>
      <form onSubmit={save}>
        <div className="field"><label>Название</label><input className="input" autoFocus value={title} onChange={e=>setTitle(e.target.value)} placeholder="Что нужно сделать" /></div>
        <div className="field-row">
          <div className="field"><label>Дата</label><input className="input" type="date" value={date} onChange={e=>setDate(e.target.value)} /></div>
          <div className="field"><label>Время</label><input className="input" type="time" value={time} onChange={e=>setTime(e.target.value)} /></div>
        </div>
        <div className="field-row">
          <div className="field"><label>Приоритет</label>
            <select className="input" value={priority} onChange={e=>setPriority(e.target.value as Priority)}>
              <option value="low">Низкий</option><option value="medium">Средний</option><option value="high">Высокий</option>
            </select>
          </div>
          <div className="field"><label>Статус</label>
            <select className="input" value={status} onChange={e=>setStatus(e.target.value as TaskStatus)}>
              <option value="todo">Не начато</option><option value="in_progress">В процессе</option><option value="done">Готово</option>
            </select>
          </div>
        </div>
        <div className="field"><label>Список / проект</label><input className="input" value={project} onChange={e=>setProject(e.target.value)} placeholder="Личное / Работа" /></div>
        <div className="field-row">
          <div className="field"><label>Повторение</label>
            <select className="input" value={repeatType} onChange={e=>setRepeatType(e.target.value as RepeatRule['type'])}>
              <option value="none">Не повторять</option><option value="daily">Каждый день</option><option value="weekly">Каждую неделю</option><option value="monthly">Каждый месяц</option>
            </select>
          </div>
          <div className="field"><label>Интервал</label><input className="input" type="number" min="1" value={repeatEvery} disabled={repeatType==='none'} onChange={e=>setRepeatEvery(Number(e.target.value))}/></div>
        </div>
        <div className="field"><label>Напомнить за (минут)</label>
          <select className="input" value={remind} onChange={e=>setRemind(e.target.value)}>
            <option value="">Без напоминания</option><option value="0">В момент времени</option><option value="5">За 5 мин</option><option value="10">За 10 мин</option><option value="15">За 15 мин</option><option value="30">За 30 мин</option><option value="60">За 1 час</option>
          </select>
        </div>
        <div className="field"><label>Заметка</label><textarea className="input" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Детали..." /></div>
      </form>
    </Modal>
  )
}

function HabitModal({ onClose }: { onClose: () => void }) {
  const { dispatch } = useStore()
  const [name, setName] = useState('')
  const [color, setColor] = useState('#4f7cff')
  const colors = ['#4f7cff','#3fae84','#7a6cf0','#e68a3a','#e05a6a','#2fb7c9']
  const save = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!name.trim()) return
    dispatch({ type: 'upsertHabit', habit: { name: name.trim(), color, archived: false } })
    onClose()
  }
  return (
    <Modal title="Новая привычка" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Отмена</button><button className="btn primary" onClick={()=>save()}>Добавить</button></>}>
      <form onSubmit={save}>
        <div className="field"><label>Название</label><input className="input" autoFocus value={name} onChange={e=>setName(e.target.value)} placeholder="Например: Читать 20 минут" /></div>
        <div className="field"><label>Цвет</label>
          <div className="color-dots">
            {colors.map(c => <button key={c} type="button" className={'color-dot' + (color===c?' active':'')} style={{background:c}} onClick={()=>setColor(c)} aria-label={c} />)}
          </div>
        </div>
      </form>
    </Modal>
  )
}
