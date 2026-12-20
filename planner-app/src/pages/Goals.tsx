import { useState } from 'react'
import { useStore } from '../store/useStore'
import Modal from '../components/Modal'
import { formatDate } from '../lib/date'
import { Goal } from '../types'

export default function Goals() {
  const { data, dispatch } = useStore()
  const [editing, setEditing] = useState<Partial<Goal> | null>(null)
  const active = data.goals.filter(g=>g.status==='active')
  const done = data.goals.filter(g=>g.status==='completed')

  const openNew = () => setEditing({ title:'', description:'', deadline:'', progress:0, status:'active' })

  return (
    <div className="stack" style={{gap:20}}>
      <div className="row-between">
        <div className="row" style={{gap:8}}>
          <span className="pill blue">Активных: {active.length}</span>
          <span className="pill green">Завершено: {done.length}</span>
        </div>
        <button className="btn primary" onClick={openNew}>+ Новая цель</button>
      </div>

      <div className="grid grid-2">
        {active.length===0 && done.length===0 && <div className="card empty">Пока нет целей. Добавь long-term цель и отслеживай прогресс.</div>}
        {[...active,...done].map(g=>(
          <div key={g.id} className="card">
            <div className="row-between" style={{alignItems:'flex-start'}}>
              <div>
                <h3 className="card-title" style={{fontSize:17}}>{g.title}</h3>
                {g.description && <p className="small muted" style={{margin:'6px 0'}}>{g.description}</p>}
                {g.deadline && <div className="small muted">Дедлайн: {formatDate(g.deadline)}</div>}
              </div>
              <div className="row" style={{gap:2}}>
                <button className="btn-icon" onClick={()=>setEditing(g)}>✎</button>
                <button className="btn-icon" onClick={()=>dispatch({type:'deleteGoal',id:g.id})}>🗑</button>
              </div>
            </div>
            <div style={{marginTop:14}}>
              <div className="row-between small muted" style={{marginBottom:6}}><span>Прогресс</span><span>{g.progress}%</span></div>
              <div style={{height:10,background:'var(--bg-soft)',borderRadius:99,overflow:'hidden'}}><div style={{height:'100%',width:`${g.progress}%`,background:'var(--accent)'}}/></div>
              <input type="range" min="0" max="100" value={g.progress} onChange={e=>dispatch({type:'upsertGoal',goal:{...g,progress:Number(e.target.value)}})} style={{width:'100%',marginTop:10}}/>
            </div>
            <div className="row" style={{gap:8,marginTop:10}}>
              {g.status==='active' ? <button className="btn sm" onClick={()=>dispatch({type:'upsertGoal',goal:{...g,progress:100,status:'completed'}})}>Завершить</button> : <button className="btn sm" onClick={()=>dispatch({type:'upsertGoal',goal:{...g,status:'active'}})}>Вернуть в работу</button>}
            </div>
          </div>
        ))}
      </div>

      {editing && <GoalModal initial={editing} onClose={()=>setEditing(null)}/>}
    </div>
  )
}

function GoalModal({initial,onClose}:{initial:Partial<Goal>;onClose:()=>void}){
  const {dispatch}=useStore()
  const [title,setTitle]=useState(initial.title||'')
  const [description,setDescription]=useState(initial.description||'')
  const [deadline,setDeadline]=useState(initial.deadline||'')
  const save=(e?:React.FormEvent)=>{e?.preventDefault();if(!title.trim())return;dispatch({type:'upsertGoal',goal:{id:initial.id,title:title.trim(),description,deadline:deadline||undefined,progress:initial.progress||0,status:initial.status||'active'}});onClose()}
  return <Modal title={initial.id?'Редактировать цель':'Новая цель'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Отмена</button><button className="btn primary" onClick={()=>save()}>Сохранить</button></>}>
    <form onSubmit={save}>
      <div className="field"><label>Название</label><input className="input" autoFocus value={title} onChange={e=>setTitle(e.target.value)}/></div>
      <div className="field"><label>Описание</label><textarea className="input" value={description} onChange={e=>setDescription(e.target.value)}/></div>
      <div className="field"><label>Дедлайн</label><input className="input" type="date" value={deadline} onChange={e=>setDeadline(e.target.value)}/></div>
    </form>
  </Modal>
}
