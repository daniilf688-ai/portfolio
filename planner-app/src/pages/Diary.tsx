import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { todayISO, formatDate, weekdayName, addDays } from '../lib/date'
import { moodEmoji, moodLabel } from '../lib/format'
import Modal from '../components/Modal'
import { DiaryEntry } from '../types'

export default function Diary() {
  const { data, dispatch } = useStore()
  const [searchParams,setSearchParams]=useSearchParams()
  const [q,setQ]=useState('')
  const [editing,setEditing]=useState<Partial<DiaryEntry>|null>(null)
  const [tab,setTab]=useState<'entries'|'calendar'|'templates'>('entries')

  const entries=useMemo(()=>{const query=q.trim().toLowerCase();return [...data.diary].sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt)).filter(e=>!query||[e.title,e.text,...(e.tags||[])].join(' ').toLowerCase().includes(query))},[data.diary,q])

  const openNew=(template?:{title:string;text:string;mood:number;tags:string[]})=>{
    const existing=data.diary.find(d=>d.date===todayISO())
    setEditing(existing||{date:todayISO(),title:template?.title||'',text:template?.text||'',mood:template?.mood||3,tags:template?.tags||[],photos:[]})
  }

  useEffect(()=>{
    if(!searchParams.has('new')) return
    openNew()
    setSearchParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  const templates=[
    {title:'Итоги дня',text:'Что сделал:\n\nЧему научился:\n\nЗа что благодарен:\n\nПланы на завтра:',mood:3,tags:['итоги']},
    {title:'Утро',text:'Как себя чувствую:\n\nГлавная задача на день:\n\nНастроение:',mood:4,tags:['утро']},
    {title:'Свободная запись',text:'',mood:3,tags:[]},
  ]

  const heat=useMemo(()=>{const arr:{date:string;mood:number}[]=[];for(let i=89;i>=0;i--){const d=addDays(todayISO(),-i);const e=data.diary.find(x=>x.date===d);arr.push({date:d,mood:e?.mood||0})}return arr},[data.diary])

  return <div className="stack" style={{gap:20}}>
    <div className="row-between" style={{flexWrap:'wrap'}}>
      <div className="seg">{([['entries','Записи'],['calendar','Календарь настроения'],['templates','Шаблоны']] as const).map(([k,l])=><button key={k} className={tab===k?'active':''} onClick={()=>setTab(k)}>{l}</button>)}</div>
      <div className="row"><input className="input" placeholder="Поиск по записям..." value={q} onChange={e=>setQ(e.target.value)} style={{maxWidth:260}}/><button className="btn primary" onClick={()=>openNew()}>+ Запись</button></div>
    </div>

    {tab==='entries'&&<div className="card">{entries.length===0?<div className="empty">Записей пока нет.</div>:<div>{entries.map(e=><article key={e.id} className="diary-entry">
      <div className="diary-entry-head"><div><div className="diary-date">{weekdayName(e.date)}, {formatDate(e.date)}</div><div style={{display:'flex',alignItems:'center',gap:10}}><span className="mood">{moodEmoji[e.mood]||'😐'}</span><h3 className="diary-title">{e.title||'Запись дня'}</h3></div></div><div className="row"><button className="btn-icon" onClick={()=>setEditing(e)}>✎</button><button className="btn-icon" onClick={()=>dispatch({type:'deleteDiary',id:e.id})}>🗑</button></div></div>
      {e.text&&<p className="diary-text">{e.text}</p>}
      {e.photos?.length>0&&<div className="row" style={{gap:8,marginTop:12,flexWrap:'wrap'}}>{e.photos.map((p,i)=><img key={i} src={p} style={{width:120,height:90,objectFit:'cover',borderRadius:10,border:'1px solid var(--line)'}}/>)}</div>}
      {e.tags?.length>0&&<div className="diary-tags">{e.tags.map(t=><span key={t} className="pill">#{t}</span>)}</div>}
    </article>)}</div>}</div>}

    {tab==='calendar'&&<div className="card"><div className="card-header"><div><h2 className="card-title">Календарь настроения</h2><p className="card-sub">Последние 90 дней</p></div></div><div style={{display:'grid',gridTemplateColumns:'repeat(30,1fr)',gap:3}}>{heat.map(h=><div key={h.date} title={`${h.date}: ${h.mood?moodLabel[h.mood]:'нет записи'}`} style={{aspectRatio:1,borderRadius:4,background:h.mood?['#e05a6a','#e6a23c','#c9d2e3','#7ac9a5','#3aa37a'][h.mood-1]:'var(--bg-soft)'}}/>)}</div></div>}

    {tab==='templates'&&<div className="grid grid-3">{templates.map((t,i)=><div key={i} className="card"><h3 className="card-title">{t.title}</h3><p className="small muted" style={{whiteSpace:'pre-wrap',margin:'10px 0'}}>{t.text||'Произвольная запись без структуры.'}</p><button className="btn sm" onClick={()=>openNew(t)}>Использовать</button></div>)}</div>}

    {editing&&<DiaryModal initial={editing} onClose={()=>setEditing(null)}/>}
  </div>
}

function DiaryModal({initial,onClose}:{initial:Partial<DiaryEntry>;onClose:()=>void}){
  const {dispatch}=useStore()
  const [date,setDate]=useState(initial.date||todayISO());const [title,setTitle]=useState(initial.title||'');const [text,setText]=useState(initial.text||'');const [mood,setMood]=useState(initial.mood||3);const [tagsRaw,setTagsRaw]=useState((initial.tags||[]).join(', '));const [photos,setPhotos]=useState<string[]>(initial.photos||[])
  const save=(e?:React.FormEvent)=>{e?.preventDefault();const tags=tagsRaw.split(',').map(s=>s.trim().replace(/^#/,'')).filter(Boolean);dispatch({type:'upsertDiary',entry:{id:initial.id,date,title:title.trim(),text:text.trim(),mood,tags,photos}});onClose()}
  const addPhotos=(files:FileList|null)=>{if(!files)return;Array.from(files).slice(0,6).forEach(f=>{const r=new FileReader();r.onload=()=>setPhotos(p=>[...p,String(r.result)].slice(0,6));r.readAsDataURL(f)})}
  return <Modal title={initial.id?'Редактировать запись':'Новая запись'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Отмена</button><button className="btn primary" onClick={()=>save()}>Сохранить</button></>}><form onSubmit={save}>
    <div className="field-row"><div className="field"><label>Дата</label><input className="input" type="date" value={date} onChange={e=>setDate(e.target.value)}/></div><div className="field"><label>Настроение</label><div className="seg">{[1,2,3,4,5].map(m=><button key={m} type="button" className={mood===m?'active':''} onClick={()=>setMood(m)}>{moodEmoji[m]}</button>)}</div></div></div>
    <div className="field"><label>Заголовок</label><input className="input" value={title} onChange={e=>setTitle(e.target.value)}/></div>
    <div className="field"><label>Текст</label><textarea className="input" style={{minHeight:160}} value={text} onChange={e=>setText(e.target.value)}/></div>
    <div className="field"><label>Теги</label><input className="input" value={tagsRaw} onChange={e=>setTagsRaw(e.target.value)} placeholder="работа, семья, идеи"/></div>
    <div className="field"><label>Фото (до 6)</label><input className="input" type="file" accept="image/*" multiple onChange={e=>addPhotos(e.target.files)}/>{photos.length>0&&<div className="row" style={{gap:8,flexWrap:'wrap',marginTop:8}}>{photos.map((p,i)=><div key={i} style={{position:'relative'}}><img src={p} style={{width:90,height:70,objectFit:'cover',borderRadius:8}}/><button type="button" className="btn-icon" style={{position:'absolute',top:-8,right:-8,background:'var(--bg-elev)'}} onClick={()=>setPhotos(v=>v.filter((_,j)=>j!==i))}>×</button></div>)}</div>}</div>
  </form></Modal>
}
