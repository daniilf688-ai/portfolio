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

const RLS_FIX_SQL = `-- Повторно включить RLS и права владельца для всех таблиц планера
do $$
declare t text;
begin
  foreach t in array array['profiles','tasks','transactions','recurring_tx','budgets','savings_goals','diary_entries','habits','habit_logs','goals']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%s" on public.%I', t || ' own', t);
  end loop;
end $$;
drop policy if exists "profiles own" on public.profiles;
create policy "profiles own" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "tasks own" on public.tasks;
create policy "tasks own" on public.tasks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "transactions own" on public.transactions;
create policy "transactions own" on public.transactions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "recurring own" on public.recurring_tx;
create policy "recurring own" on public.recurring_tx for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "budgets own" on public.budgets;
create policy "budgets own" on public.budgets for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "savings own" on public.savings_goals;
create policy "savings own" on public.savings_goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "diary own" on public.diary_entries;
create policy "diary own" on public.diary_entries for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "habits own" on public.habits;
create policy "habits own" on public.habits for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "habit_logs own" on public.habit_logs;
create policy "habit_logs own" on public.habit_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "goals own" on public.goals;
create policy "goals own" on public.goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- Все таблицы должны позволять серверу доступ по API (права для роли authenticated)
grant select, insert, update, delete on public.profiles, public.tasks, public.transactions, public.recurring_tx, public.budgets, public.savings_goals, public.diary_entries, public.habits, public.habit_logs, public.goals to authenticated;
`

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'; ta.style.opacity = '0'
      document.body.appendChild(ta); ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      return ok
    } catch { return false }
  }
}

export default function Settings() {
  const { data, dispatch, syncStatus, syncError, lastSyncAt, syncNow } = useStore()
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
      <div className="row" style={{gap:10,flexWrap:'wrap'}}><span className={'pill '+syncClass}>{syncLabel}</span>{user&&<span className="small muted">{user.email}</span>}{lastSyncAt&&<span className="small muted">Последняя: {new Date(lastSyncAt).toLocaleString('ru-RU')}</span>}</div>
      {syncEnabled&&user&&syncStatus==='error'&&(
        <div style={{padding:'12px 14px',borderRadius:12,border:'1px solid rgba(217,56,72,.35)',background:'rgba(217,56,72,.08)'}}>
          <div style={{fontWeight:700,fontSize:13,marginBottom:6,color:'var(--danger, #d93848)'}}>Причина ошибки синхронизации (ответ сервера):</div>
          <pre style={{margin:0,whiteSpace:'pre-wrap',wordBreak:'break-word',fontSize:12,lineHeight:1.5,fontFamily:'monospace'}}>{syncError || 'Текст ошибки не получен — нажмите «Синхронизировать сейчас» для повтора.'}</pre>
          <div className="row" style={{gap:8,flexWrap:'wrap',marginTop:10}}>
            <button className="btn sm" onClick={()=>void copyText(syncError || 'Ошибка без текста').then(ok=>setMsg(ok?'Текст ошибки скопирован в буфер обмена.':'Не удалось скопировать автоматически — выделите текст вручную.'))}>Скопировать текст ошибки</button>
            {(syncError && /42501|row-level security|policy|permission denied|42P01|PGRST/i.test(syncError)) && (
              <button className="btn sm" onClick={async()=>{ const ok = await copyText(RLS_FIX_SQL); if(ok){ setMsg('SQL скопирован! В открывшейся странице Supabase SQL Editor вставьте его (Ctrl+V) и нажмите RUN.'); window.open('https://supabase.com/dashboard/project/rxoobucvdwwinqdhjqyg/sql/new','_blank','noopener') } else { setMsg('Скопируйте SQL из файла supabase/schema.sql вручную в Supabase SQL Editor.') } }}>Скопировать SQL исправления прав и открыть Supabase</button>
            )}
          </div>
        </div>
      )}
      {!syncEnabled&&<p className="small muted" style={{margin:0,lineHeight:1.7}}>Создай проект Supabase, выполни <code>supabase/schema.sql</code>, укажи ключи в <code>.env</code> и перезапусти приложение.</p>}
      {syncEnabled&&!user&&<Link to="/login" className="btn primary">Войти / Зарегистрироваться</Link>}
      {syncEnabled&&user&&<div className="row" style={{gap:8,flexWrap:'wrap'}}><button className="btn" onClick={()=>void syncNow()}>Синхронизировать сейчас</button><button className="btn" onClick={()=>void signOut()}>Выйти</button></div>}
      <p className="small muted" style={{margin:0,lineHeight:1.6}}>Синхронизация работает автоматически: при изменении данных (через ~1 сек), каждые 15 секунд при открытом приложении и при переключении обратно на вкладку. Убедитесь, что на обоих устройствах указан один и тот же email аккаунта.</p>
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
