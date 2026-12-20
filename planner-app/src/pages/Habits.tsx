import { useState } from 'react'
import { useStore } from '../store/useStore'
import Modal from '../components/Modal'
import { addDays, todayISO, toISO } from '../lib/date'
import { Habit } from '../types'

const COLORS=['#4f7cff','#3fae84','#7a6cf0','#e68a3a','#e05a6a','#2fb7c9']

export default function Habits() {
  const {data,dispatch}=useStore()
  const [editing,setEditing]=useState<Partial<Habit>|null>(null)
  const habits=data.habits.filter(h=>!h.archived)
  const days=Array.from({length:14},(_,i)=>addDays(todayISO(),i-13))

  const streak=(id:string)=>{
    let n=0; let d=todayISO()
    while(data.habitLogs.some(l=>l.habitId===id&&l.date===d&&l.done)){n++;d=addDays(d,-1)}
    return n
  }
  const weekDone=(id:string)=>days.slice(-7).filter(d=>data.habitLogs.some(l=>l.habitId===id&&l.date===d&&l.done)).length

  return <div className="stack" style={{gap:20}}>
    <div className="row-between">
      <div className="row" style={{gap:8}}><span className="pill blue">Привычек: {habits.length}</span></div>
      <button className="btn primary" onClick={()=>setEditing({name:'',color:COLORS[0],archived:false,targetPerWeek:7})}>+ Привычка</button>
    </div>

    <div className="card">
      {habits.length===0?<div className="empty">Добавь привычку и отслеживай серии.</div>:<div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}>
        <thead><tr><th style={{textAlign:'left',padding:'8px'}}>Привычка</th>{days.map(d=><th key={d} style={{padding:'4px',fontWeight:500,fontSize:10,color:'var(--muted)'}}>{d.slice(8)}</th>)}<th>Серия</th><th>7 дней</th><th></th></tr></thead>
        <tbody>{habits.map(h=>{
          const s=streak(h.id); const w=weekDone(h.id)
          return <tr key={h.id} style={{borderTop:'1px solid var(--line)'}}>
            <td style={{padding:'8px'}}><span className="habit-dot" style={{background:h.color,display:'inline-block',marginRight:8}}/>{h.name}</td>
            {days.map(d=>{
              const done=data.habitLogs.some(l=>l.habitId===h.id&&l.date===d&&l.done)
              return <td key={d} style={{textAlign:'center',padding:'4px'}}><button className={'habit-check'+(done?' done':'')} style={{width:24,height:24,margin:'0 auto'}} onClick={()=>dispatch({type:'toggleHabitLog',habitId:h.id,date:d})}>{done?'✓':''}</button></td>
            })}
            <td style={{textAlign:'center'}}>{s}🔥</td>
            <td style={{textAlign:'center'}}>{w}/{h.targetPerWeek}</td>
            <td style={{textAlign:'right'}}><button className="btn-icon" onClick={()=>setEditing(h)}>✎</button><button className="btn-icon" onClick={()=>dispatch({type:'deleteHabit',id:h.id})}>🗑</button></td>
          </tr>
        })}</tbody>
      </table></div>}
    </div>

    {editing&&<HabitModal initial={editing} onClose={()=>setEditing(null)}/>}
  </div>
}

function HabitModal({initial,onClose}:{initial:Partial<Habit>;onClose:()=>void}){
  const {dispatch}=useStore()
  const [name,setName]=useState(initial.name||'')
  const [color,setColor]=useState(initial.color||COLORS[0])
  const [target,setTarget]=useState(initial.targetPerWeek||7)
  const save=(e?:React.FormEvent)=>{e?.preventDefault();if(!name.trim())return;dispatch({type:'upsertHabit',habit:{id:initial.id,name:name.trim(),color,archived:false,targetPerWeek:target}});onClose()}
  return <Modal title={initial.id?'Редактировать привычку':'Новая привычка'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Отмена</button><button className="btn primary" onClick={()=>save()}>Сохранить</button></>}>
    <form onSubmit={save}>
      <div className="field"><label>Название</label><input className="input" autoFocus value={name} onChange={e=>setName(e.target.value)}/></div>
      <div className="field"><label>Цель раз в неделю</label><input className="input" type="number" min="1" max="7" value={target} onChange={e=>setTarget(Number(e.target.value))}/></div>
      <div className="field"><label>Цвет</label><div className="color-dots">{COLORS.map(c=><button key={c} type="button" className={'color-dot'+(color===c?' active':'')} style={{background:c}} onClick={()=>setColor(c)}/>)}</div></div>
    </form>
  </Modal>
}
