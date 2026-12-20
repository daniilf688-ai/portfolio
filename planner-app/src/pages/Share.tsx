import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { todayISO } from '../lib/date'

export default function Share() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { dispatch } = useStore()

  const incoming = useMemo(() => {
    const title = params.get('title') || ''
    const text = params.get('text') || ''
    const url = params.get('url') || ''
    return [title, text, url].filter(Boolean).join('\n').trim()
  }, [params])

  const [kind, setKind] = useState<'task' | 'diary'>('task')
  const [value, setValue] = useState(incoming)
  const [saved, setSaved] = useState(false)

  const save = () => {
    const text = value.trim()
    if (!text) return
    if (kind === 'task') {
      dispatch({
        type: 'upsertTask',
        task: {
          title: text.split('\n')[0].slice(0, 120),
          notes: text,
          date: todayISO(),
          priority: 'medium',
          status: 'todo',
          project: 'Входящее',
          repeat: { type: 'none' },
        },
      })
    } else {
      dispatch({
        type: 'upsertDiary',
        entry: {
          date: todayISO(),
          title: 'Заметка из других приложений',
          text,
          mood: 3,
          tags: ['входящее'],
          photos: [],
        },
      })
    }
    setSaved(true)
    window.setTimeout(() => navigate(kind === 'task' ? '/' : '/diary', { replace: true }), 900)
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="card" style={{ width: 'min(560px, 100%)' }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Сохранить в планер</h2>
            <p className="card-sub">Материал, отправленный из другого приложения</p>
          </div>
        </div>
        {saved ? (
          <div className="empty"><div className="empty-icon">✅</div>Сохранено. Открываем {kind === 'task' ? 'план' : 'дневник'}…</div>
        ) : (
          <>
            <div className="field">
              <label>Куда сохранить</label>
              <div className="seg">
                <button className={kind === 'task' ? 'active' : ''} onClick={() => setKind('task')}>Задача</button>
                <button className={kind === 'diary' ? 'active' : ''} onClick={() => setKind('diary')}>Дневник</button>
              </div>
            </div>
            <div className="field">
              <label>Текст</label>
              <textarea className="input" style={{ minHeight: 160 }} value={value} onChange={e => setValue(e.target.value)} placeholder="Вставьте текст или ссылку" />
            </div>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => navigate('/', { replace: true })}>Отмена</button>
              <button className="btn primary" onClick={save} disabled={!value.trim()}>Сохранить</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
