import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { useAuth } from '../store/AuthContext'
import { exportData, importData, clearData } from '../lib/storage'
import { Accent, ThemeMode, Lang, WidgetKey, WidgetSize } from '../types'

const WIDGET_LABELS: Record<WidgetKey, string> = {
  tasks: 'План на сегодня', finance: 'Финансы', diary: 'Дневник', habits: 'Привычки',
  goals: 'Цели', calendar: 'Календарь',
}
const SIZE_OPTIONS: [WidgetSize, string][] = [['s', 'S'], ['m', 'M'], ['l', 'L']]

export default function Settings() {
  const { data, dispatch, syncStatus, lastSyncAt, syncNow } = useStore()
  const { user, syncEnabled, signOut } = useAuth()
  const s=data.settings; const fileRef=useRef<HTMLInputElement>(null); const [msg,setMsg]=useState<string|null>(null)
  const [dragKey,setDragKey]=useState<WidgetKey|null>(null)
  const set=(patch:Partial<typeof s>)=>dispatch({type:'patchSettings',patch})

  const doExport=()=>{const blob=new Blob([exportData(data)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`planner-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(a.href);setMsg('Экспорт готов.')}
  const doImport=async(f:File)=>{try{dispatch({type:'setAll',data:importData(await f.text())});setMsg('Данные импортированы.')}catch(e:any){setMsg('Ошибка импорта: '+(e?.message||'неверный файл'))}}
  const clearAll=()=>{if(!confirm('Удалить все локальные данные на этом устройстве?'))return;clearData(user?.id??null);location.reload()}
  const syncLabel=!syncEnabled?'Supabase не настроен':!user?'Вход не выполнен':syncStatus==='offline'?'Ожидает сети':syncStatus==='syncing'?'Синхронизация...':syncStatus==='error'?'Ошибка':'Синхронизировано'
  const syncClass=!syncEnabled||!user?'orange':syncStatus==='offline'?'orange':syncStatus==='error'?'red':syncStatus==='syncing'?'blue':'green'

  const accentColors:[Accent,string][]=[['blue','#4f7cff'],['green','#3fae84'],['violet','#7a6cf0'],['orange','#e68a3a'],['rose','#e05a7f'],['teal','#2fb7c9']]

  return <div className="stack" style={{gap:20}}>
    {msg&&<div className="card" style={{padding:'12px 16px',borderColor:'var(--accent)',background:'var(--accent-soft)'}}>{msg}</div>}

    <div className="card"><div className="settings-section"><h3>Аккаунт и синхронизация</h3><div className="stack" style={{gap:12}}>
      <div className="row" style={{gap:10,flexWrap:'wrap'}}><span className={'pill '+syncClass}>{syncLabel}</span>{user&&<span className="small muted">{user.email}</span>}{lastSyncAt&&<span className="small muted">{new Date(lastSyncAt).toLocaleString('ru-RU')}</span>}</div>
      {!syncEnabled&&<p className="small muted" style={{margin:0,lineHeight:1.7}}>Создай проект Supabase, выполни <code>supabase/schema.sql</code>, укажи ключи в <code>.env</code> и перезапусти приложение.</p>}
      {syncEnabled&&!user&&<Link to="/login" className="btn primary">Войти / Зарегистрироваться</Link>}
      {syncEnabled&&user&&<div className="row"><button className="btn" onClick={()=>void syncNow()}>Синхронизировать сейчас</button><button className="btn" onClick={()=>void signOut()}>Выйти</button></div>}
      <p className="small muted" style={{margin:0}}>PWA: открой в браузере и выбери «Установить приложение» / «На экран Домой». Системные виджеты Android/iOS — отдельный нативный этап.</p>
    </div></div></div>

    <div className="card"><div className="settings-section"><h3>Профиль и язык</h3>
      <div className="field" style={{maxWidth:360}}><label>Имя</label><input className="input" value={s.userName} onChange={e=>set({userName:e.target.value})}/></div>
      <div className="setting-row"><div><div className="setting-label">Язык интерфейса</div><div className="setting-hint">Сейчас базовый переключатель</div></div><div className="seg">{([['ru','RU'],['en','EN']] as [Lang,string][]).map(([k,l])=><button key={k} className={s.lang===k?'active':''} onClick={()=>set({lang:k})}>{l}</button>)}</div></div>
    </div></div>

    <div className="card"><div className="settings-section"><h3>Оформление</h3>
      <div className="setting-row"><div><div className="setting-label">Тема</div></div><div className="seg">{([['light','Светлая'],['dark','Тёмная'],['system','Система']] as [ThemeMode,string][]).map(([k,l])=><button key={k} className={s.theme===k?'active':''} onClick={()=>set({theme:k})}>{l}</button>)}</div></div>
      <div className="setting-row"><div><div className="setting-label">Акцентный цвет</div></div><div className="color-dots">{accentColors.map(([k,c])=><button key={k} className={'color-dot'+(s.accent===k?' active':'')} style={{background:c}} onClick={()=>set({accent:k})}/>)}</div></div>
    </div></div>

    <div className="card"><div className="settings-section"><h3>Основные и напоминания</h3>
      <div className="setting-row"><div><div className="setting-label">Валюта</div></div><select className="input" style={{width:150}} value={s.currency} onChange={e=>set({currency:e.target.value})}><option value="RUB">RUB ₽</option><option value="USD">USD $</option><option value="EUR">EUR €</option><option value="KZT">KZT ₸</option><option value="UAH">UAH ₴</option><option value="BYN">BYN Br</option></select></div>
      <div className="setting-row"><div><div className="setting-label">Начало недели</div></div><div className="seg"><button className={s.weekStartsOn===1?'active':''} onClick={()=>set({weekStartsOn:1})}>Пн</button><button className={s.weekStartsOn===0?'active':''} onClick={()=>set({weekStartsOn:0})}>Вс</button></div></div>
      <div className="setting-row"><div><div className="setting-label">Откладывать с дохода</div><div className="setting-hint">Используется помощником «Сколько можно потратить»</div></div><input className="input" type="number" min="0" max="100" value={s.savingsRate} onChange={e=>set({savingsRate:Math.max(0,Math.min(100,Number(e.target.value)||0))})} style={{width:90}}/></div>
      <div className="setting-row"><div><div className="setting-label">Напоминания в браузере</div><div className="setting-hint">Нужно разрешение браузера</div></div><input type="checkbox" checked={s.remindersEnabled} onChange={e=>set({remindersEnabled:e.target.checked})}/></div>
      <div className="setting-row"><div><div className="setting-label">Ежедневный итог</div></div><input className="input" type="time" value={s.dailyReviewTime||'21:00'} onChange={e=>set({dailyReviewTime:e.target.value})} style={{width:130}}/></div>
    </div></div>

    <div className="card"><div className="settings-section"><h3>Виджеты главного экрана</h3><p className="small muted">Тяни строку мышью или используй стрелки. S — узкий, M — половина экрана, L — на всю ширину.</p>
      <div className="stack">{s.widgetOrder.map((key,idx)=>(
        <div
          className={'setting-row widget-row' + (dragKey===key?' dragging':'')}
          key={key}
          draggable
          onDragStart={e=>{setDragKey(key); e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain',key)}}
          onDragOver={e=>{e.preventDefault(); e.dataTransfer.dropEffect='move'}}
          onDrop={e=>{
            e.preventDefault()
            const from=(dragKey||e.dataTransfer.getData('text/plain')) as WidgetKey
            setDragKey(null)
            if(!from||from===key) return
            const o=[...s.widgetOrder]
            const fi=o.indexOf(from); const ti=o.indexOf(key)
            if(fi<0||ti<0) return
            o.splice(fi,1); o.splice(ti,0,key)
            set({widgetOrder:o})
          }}
          onDragEnd={()=>setDragKey(null)}
        >
          <div className="row" style={{gap:8}}><span className="pill blue">⋮⋮ {idx+1}</span><span className="setting-label">{WIDGET_LABELS[key]}</span></div>
          <div className="row" style={{gap:8,flexWrap:'wrap'}}>
            <div className="seg small-seg">{(SIZE_OPTIONS as [WidgetSize,string][]).map(([size,label])=><button key={size} className={(s.widgetSizes?.[key]||'m')===size?'active':''} onClick={()=>set({widgetSizes:{...s.widgetSizes,[key]:size}})}>{label}</button>)}</div>
            <input type="checkbox" checked={s.widgets[key]} onChange={e=>set({widgets:{...s.widgets,[key]:e.target.checked}})}/>
            <button className="btn sm" disabled={idx===0} onClick={()=>{const o=[...s.widgetOrder];[o[idx-1],o[idx]]=[o[idx],o[idx-1]];set({widgetOrder:o})}}>↑</button>
            <button className="btn sm" disabled={idx===s.widgetOrder.length-1} onClick={()=>{const o=[...s.widgetOrder];[o[idx+1],o[idx]]=[o[idx],o[idx+1]];set({widgetOrder:o})}}>↓</button>
          </div>
        </div>
      ))}</div>
    </div></div>

    <div className="card"><div className="settings-section"><h3>Данные</h3><div className="row" style={{flexWrap:'wrap'}}><button className="btn" onClick={doExport}>Экспорт JSON</button><button className="btn" onClick={()=>fileRef.current?.click()}>Импорт JSON</button><input ref={fileRef} type="file" accept="application/json,.json" style={{display:'none'}} onChange={e=>{const f=e.target.files?.[0];if(f)void doImport(f);e.target.value=''}}/><button className="btn danger" onClick={clearAll}>Удалить данные</button></div></div></div>
    <div className="small muted" style={{padding:'0 4px'}}>Мой Планер v0.4 · Локальный режим + Supabase + офлайн-очередь</div>
  </div>
}
