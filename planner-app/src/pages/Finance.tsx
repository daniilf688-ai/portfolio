import { useMemo, useState } from 'react'
import { useStore } from '../store/useStore'
import { todayISO, formatDate, monthLabel } from '../lib/date'
import { formatMoney } from '../lib/format'
import { calculateSafeToSpend } from '../lib/financeHelper'
import Modal from '../components/Modal'
import { Transaction, TxType, Budget, SavingsGoal, RecurringTx } from '../types'

const incomeCats = ['Зарплата', 'Фриланс', 'Подарок', 'Возврат', 'Другое']
const expenseCats = ['Еда', 'Транспорт', 'Дом', 'Здоровье', 'Подписки', 'Покупки', 'Развлечения', 'Другое']

export default function Finance() {
  const { data, dispatch } = useStore()
  const [month, setMonth] = useState(todayISO().slice(0,7))
  const [filter, setFilter] = useState<'all'|TxType>('all')
  const [tab, setTab] = useState<'operations'|'helper'|'budgets'|'savings'|'recurring'|'analytics'>('operations')
  const [modal, setModal] = useState<null|{kind:'tx'|'budget'|'savings'|'recurring'; item?:any}>(null)
  const savePercent = data.settings.savingsRate

  const txs=useMemo(()=>data.transactions.filter(t=>t.date.startsWith(month)).filter(t=>filter==='all'||t.type===filter).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt)),[data.transactions,month,filter])
  const monthAll=data.transactions.filter(t=>t.date.startsWith(month))
  const income=monthAll.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0)
  const expense=monthAll.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0)
  const byCat=useMemo(()=>{const m=new Map<string,number>();for(const t of monthAll.filter(t=>t.type==='expense'))m.set(t.category||'Другое',(m.get(t.category||'Другое')||0)+t.amount);return [...m.entries()].sort((a,b)=>b[1]-a[1])},[monthAll])
  const maxCat=Math.max(1,...byCat.map(([,v])=>v))

  // monthly trend (last 6 months)
  const trend=useMemo(()=>{
    const arr:{label:string;income:number;expense:number}[]=[]
    const d=new Date(month+'-01T00:00:00')
    for(let i=5;i>=0;i--){const dd=new Date(d);dd.setMonth(dd.getMonth()-i);const k=dd.toISOString().slice(0,7);const list=data.transactions.filter(t=>t.date.startsWith(k));arr.push({label:k.slice(5),income:list.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0),expense:list.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0)})}
    return arr
  },[month,data.transactions])

  const helper=useMemo(()=>calculateSafeToSpend(data,month,savePercent),[data,month,savePercent])
  const cur=data.settings.currency

  const openNew=(kind:'tx'|'budget'|'savings'|'recurring',item?:any)=>setModal({kind,item})

  return <div className="stack" style={{gap:20}}>
    <div className="row-between" style={{flexWrap:'wrap'}}>
      <div className="row" style={{gap:8}}>
        <input className="input" type="month" value={month} onChange={e=>setMonth(e.target.value)} style={{width:180}}/>
        <div className="seg">{([['operations','Операции'],['helper','Помощник'],['budgets','Бюджеты'],['savings','Накопления'],['recurring','Регулярные'],['analytics','Аналитика']] as const).map(([k,l])=><button key={k} className={tab===k?'active':''} onClick={()=>setTab(k)}>{l}</button>)}</div>
      </div>
      <div className="row" style={{gap:8}}>
        <button className="btn" onClick={()=>openNew('recurring')}>+ Регулярное</button>
        <button className="btn" onClick={()=>openNew('budget')}>+ Бюджет</button>
        <button className="btn" onClick={()=>openNew('savings')}>+ Накопление</button>
        <button className="btn primary" onClick={()=>openNew('tx')}>+ Операция</button>
      </div>
    </div>

    <div className="grid grid-3">
      <div className="card stat"><div className="stat-label">Доходы</div><div className="stat-value pos">{formatMoney(income,data.settings.currency)}</div><div className="stat-note">{monthLabel(month+'-01')}</div></div>
      <div className="card stat"><div className="stat-label">Расходы</div><div className="stat-value neg">{formatMoney(expense,data.settings.currency)}</div><div className="stat-note">{monthAll.filter(t=>t.type==='expense').length} операций</div></div>
      <div className="card stat"><div className="stat-label">Баланс</div><div className="stat-value" style={{color:income-expense>=0?'var(--success)':'var(--danger)'}}>{formatMoney(income-expense,data.settings.currency)}</div><div className="stat-note">За месяц</div></div>
    </div>

    {tab==='helper'&&<div className="grid grid-2">
      <div className="card">
        <div className="card-header"><div><h2 className="card-title">Сколько можно потратить</h2><p className="card-sub">Безопасный остаток на {monthLabel(month+'-01')}</p></div></div>
        <div style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.1, color: helper.available>=0?'var(--success)':'var(--danger)' }}>
          {formatMoney(helper.available,cur)}
        </div>
        <div className="small muted" style={{ marginTop: 6 }}>
          {helper.available>=0
            ? `≈ ${formatMoney(helper.daily,cur)} в день на ${helper.daysLeft} дн.`
            : `План превышен на ${formatMoney(Math.abs(helper.available),cur)}`}
        </div>
        <div style={{ height: 10, background:'var(--bg-soft)', borderRadius:99, overflow:'hidden', margin:'16px 0' }}>
          <div style={{ height:'100%', width:`${helper.income>0?Math.min(100,helper.spent/helper.income*100):helper.spent>0?100:0}%`, background: helper.available>=0?'var(--accent)':'var(--danger)' }}/>
        </div>
        <div className="stack" style={{ gap:8 }}>
          <div className="row-between"><span className="small muted">Доход в месяце</span><span className="small pos">+{formatMoney(helper.income,cur)}</span></div>
          <div className="row-between"><span className="small muted">Уже потрачено</span><span className="small neg">−{formatMoney(helper.spent,cur)}</span></div>
          <div className="row-between"><span className="small muted">План расходов</span><span className="small neg">−{formatMoney(helper.planned,cur)}</span></div>
          {helper.upcoming>0&&<div className="row-between"><span className="small muted">Предстоящие регулярные</span><span className="small neg">−{formatMoney(helper.upcoming,cur)}</span></div>}
          <div className="row-between"><span className="small muted">Отложить ({savePercent}%)</span><span className="small neg">−{formatMoney(helper.savings,cur)}</span></div>
          <div className="row-between" style={{ borderTop:'1px solid var(--line)', paddingTop:8, marginTop:4 }}><strong>Доступно</strong><strong style={{ color: helper.available>=0?'var(--success)':'var(--danger)' }}>{formatMoney(helper.available,cur)}</strong></div>
        </div>
        <div className="field" style={{ marginTop:16 }}>
          <label>Какую долю дохода откладывать</label>
          <div className="row" style={{ gap:8 }}>
            <input className="input" type="number" min="0" max="100" value={savePercent} onChange={e=>dispatch({type:'patchSettings',patch:{savingsRate:Math.max(0,Math.min(100,Number(e.target.value)||0))}})} style={{ width:90 }}/>
            <span className="small muted">% · сейчас отложено {formatMoney(helper.savings,cur)}</span>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><div><h2 className="card-title">Как это считается</h2><p className="card-sub">Консервативная оценка, чтобы не потратить лишнее</p></div></div>
        <p className="small muted" style={{ lineHeight:1.7 }}>
          Из дохода вычитаются уже сделанные расходы, план расходов на месяц, предстоящие регулярные платежи без бюджета и выбранная доля на накопления. Остаток делится на оставшиеся дни месяца.
        </p>
        {!helper.hasPlan&&<div style={{ padding:12, borderRadius:10, background:'var(--accent-soft)', fontSize:13, margin:'12px 0' }}>
          Пока мало данных. Добавьте бюджеты или внесите операции за несколько месяцев — расчёт станет точнее.
        </div>}
        <div className="stack" style={{ gap:12, marginTop:8 }}>
          {helper.budgetDetails.length===0
            ? <div className="empty">Нет бюджетов по категориям.</div>
            : helper.budgetDetails.map(b=>{
              const pct=b.limit>0?Math.min(100,b.spent/b.limit*100):100
              return <div key={b.category}>
                <div className="row-between" style={{ marginBottom:6 }}><span>{b.category}</span><span className="small muted">осталось {formatMoney(b.left,cur)}</span></div>
                <div style={{ height:8, background:'var(--bg-soft)', borderRadius:99, overflow:'hidden' }}><div style={{ height:'100%', width:`${pct}%`, background:pct>=100?'var(--danger)':pct>=80?'var(--warn)':'var(--accent)' }}/></div>
              </div>
            })}
        </div>
        <div style={{ marginTop:14, padding:12, borderRadius:10, background:'var(--bg-soft)', fontSize:13, lineHeight:1.6 }}>
          {helper.available>=0
            ? `Можно спокойно тратить около ${formatMoney(helper.daily,cur)} в день. Крупную покупку лучше сверяйте с остатком, а не с балансом месяца.`
            : `Вы уже вышли за безопасный план. Проверьте категории с красным прогрессом и временно приостановите необязательные траты.`}
        </div>
        <button className="btn" style={{ width:'100%', justifyContent:'center', marginTop:12 }} onClick={()=>openNew('budget')}>+ Настроить бюджет</button>
      </div>
    </div>}

    {tab==='operations'&&<div className="grid grid-2">
      <div className="card">
        <div className="card-header"><div><h2 className="card-title">Операции</h2><p className="card-sub">{txs.length?`Показано: ${txs.length}`:'Нет операций'}</p></div></div>
        {txs.length===0?<div className="empty">Добавь доход или расход.</div>:<div>{txs.map(tx=><div key={tx.id} className="tx-row">
          <div className={'tx-icon '+tx.type}>{tx.type==='income'?'↓':'↑'}</div>
          <div className="tx-body"><div className="tx-title">{tx.category||(tx.type==='income'?'Доход':'Расход')}</div><div className="tx-meta">{formatDate(tx.date)}{tx.note?` · ${tx.note}`:''}{tx.account?` · ${tx.account}`:''}</div></div>
          <div className="tx-right"><div className={'tx-amount '+(tx.type==='income'?'pos':'neg')}>{tx.type==='income'?'+':'-'}{formatMoney(tx.amount,data.settings.currency)}</div><div className="row" style={{gap:0,justifyContent:'flex-end',marginTop:4}}><button className="btn-icon" onClick={()=>openNew('tx',tx)}>✎</button><button className="btn-icon" onClick={()=>dispatch({type:'deleteTx',id:tx.id})}>🗑</button></div></div>
        </div>)}</div>}
      </div>
      <div className="card"><div className="card-header"><div><h2 className="card-title">Расходы по категориям</h2><p className="card-sub">Куда уходят деньги</p></div></div>
        {byCat.length===0?<div className="empty">Нет расходов.</div>:<div className="stack" style={{gap:14}}>{byCat.map(([cat,val])=><div key={cat}><div className="row-between" style={{marginBottom:6}}><span>{cat}</span><span className="small muted">{formatMoney(val,data.settings.currency)}</span></div><div style={{height:8,background:'var(--bg-soft)',borderRadius:99,overflow:'hidden'}}><div style={{height:'100%',width:`${val/maxCat*100}%`,background:'var(--accent)'}}/></div></div>)}</div>}
      </div>
    </div>}

    {tab==='budgets'&&<div className="card">
      <div className="card-header"><div><h2 className="card-title">Бюджеты на месяц</h2><p className="card-sub">Лимиты по категориям расходов</p></div></div>
      {data.budgets.length===0?<div className="empty">Добавь бюджет на категорию.</div>:<div className="stack" style={{gap:16}}>{data.budgets.map(b=>{
        const spent=monthAll.filter(t=>t.type==='expense'&&t.category===b.category).reduce((s,t)=>s+t.amount,0)
        const pct=b.limit>0?Math.min(100,spent/b.limit*100):100
        return <div key={b.category}><div className="row-between"><div><strong>{b.category}</strong> <span className="small muted">{formatMoney(spent,data.settings.currency)} / {formatMoney(b.limit,data.settings.currency)}</span></div><div className="row"><button className="btn-icon" onClick={()=>openNew('budget',b)}>✎</button><button className="btn-icon" onClick={()=>dispatch({type:'deleteBudget',category:b.category})}>🗑</button></div></div><div style={{height:10,background:'var(--bg-soft)',borderRadius:99,overflow:'hidden',marginTop:6}}><div style={{height:'100%',width:`${pct}%`,background:pct>=100?'var(--danger)':pct>=80?'var(--warn)':'var(--accent)'}}/></div></div>
      })}</div>}
    </div>}

    {tab==='savings'&&<div className="grid grid-3">{data.savingsGoals.map(s=>{
      const pct=s.target>0?Math.min(100,s.saved/s.target*100):0
      return <div key={s.id} className="card"><div className="row-between"><div><h3 className="card-title">{s.name}</h3><div className="small muted">{formatMoney(s.saved,data.settings.currency)} / {formatMoney(s.target,data.settings.currency)}</div></div><div className="row"><button className="btn-icon" onClick={()=>openNew('savings',s)}>✎</button><button className="btn-icon" onClick={()=>dispatch({type:'deleteSavings',id:s.id})}>🗑</button></div></div><div style={{height:10,background:'var(--bg-soft)',borderRadius:99,overflow:'hidden',margin:'12px 0'}}><div style={{height:'100%',width:`${pct}%`,background:s.color}}/></div><div className="row"><input className="input" type="number" placeholder="Сумма" id={`add-${s.id}`} style={{width:100}}/><button className="btn sm" onClick={()=>{const el=document.getElementById(`add-${s.id}`) as HTMLInputElement;dispatch({type:'addSavings',id:s.id,amount:Number(el.value)||0});el.value=''}}>+ Добавить</button></div></div>
    })}{data.savingsGoals.length===0&&<div className="card empty">Нет целей накоплений.</div>}</div>}

    {tab==='recurring'&&<div className="card"><div className="card-header"><div><h2 className="card-title">Регулярные операции</h2><p className="card-sub">Создают транзакцию автоматически в указанный день</p></div></div>{data.recurringTx.length===0?<div className="empty">Пока нет регулярных операций.</div>:<div>{data.recurringTx.map(r=><div key={r.id} className="tx-row"><div className={'tx-icon '+r.type}>{r.type==='income'?'↓':'↑'}</div><div className="tx-body"><div className="tx-title">{r.category}</div><div className="tx-meta">Каждого {r.dayOfMonth} числа · {r.account}</div></div><div className="tx-right"><div className={'tx-amount '+(r.type==='income'?'pos':'neg')}>{formatMoney(r.amount,data.settings.currency)}</div><div className="row" style={{gap:0,justifyContent:'flex-end'}}><button className="btn-icon" onClick={()=>openNew('recurring',r)}>✎</button><button className="btn-icon" onClick={()=>dispatch({type:'deleteRecurringTx',id:r.id})}>🗑</button></div></div></div>)}</div>}</div>}

    {tab==='analytics'&&<div className="grid grid-2">
      <div className="card"><div className="card-header"><div><h2 className="card-title">Динамика 6 месяцев</h2><p className="card-sub">Доходы и расходы</p></div></div><div className="stack" style={{gap:12}}>{trend.map(t=>{const mx=Math.max(1,...trend.flatMap(x=>[x.income,x.expense]));return <div key={t.label}><div className="row-between small"><span>{t.label}</span><span><span className="pos">+{formatMoney(t.income,data.settings.currency)}</span> / <span className="neg">-{formatMoney(t.expense,data.settings.currency)}</span></span></div><div style={{display:'flex',gap:4,marginTop:4}}><div style={{height:10,width:`${t.income/mx*100}%`,background:'var(--success)',borderRadius:99}}/><div style={{height:10,width:`${t.expense/mx*100}%`,background:'var(--danger)',borderRadius:99}}/></div></div>})}</div></div>
      <div className="card"><div className="card-header"><div><h2 className="card-title">Средние показатели</h2></div></div><div className="stack"><div className="stat"><div className="stat-label">Средний доход в месяц</div><div className="stat-value pos">{formatMoney(trend.reduce((s,t)=>s+t.income,0)/trend.length,data.settings.currency)}</div></div><div className="stat"><div className="stat-label">Средний расход в месяц</div><div className="stat-value neg">{formatMoney(trend.reduce((s,t)=>s+t.expense,0)/trend.length,data.settings.currency)}</div></div></div></div>
    </div>}

    {modal?.kind==='tx'&&<TxModal initial={modal.item} onClose={()=>setModal(null)}/>}
    {modal?.kind==='budget'&&<BudgetModal initial={modal.item} onClose={()=>setModal(null)}/>}
    {modal?.kind==='savings'&&<SavingsModal initial={modal.item} onClose={()=>setModal(null)}/>}
    {modal?.kind==='recurring'&&<RecurringModal initial={modal.item} onClose={()=>setModal(null)}/>}
  </div>
}

function TxModal({initial,onClose}:{initial?:Transaction;onClose:()=>void}){
  const {dispatch}=useStore(); const [type,setType]=useState<TxType>(initial?.type||'expense'); const [amount,setAmount]=useState(String(initial?.amount||'')); const [category,setCategory]=useState(initial?.category||expenseCats[0]); const [account,setAccount]=useState(initial?.account||'Основной'); const [date,setDate]=useState(initial?.date||todayISO()); const [note,setNote]=useState(initial?.note||'')
  const save=(e?:React.FormEvent)=>{e?.preventDefault();const val=Number(String(amount).replace(',','.'));if(!val||val<=0)return;dispatch({type:'upsertTx',tx:{id:initial?.id,type,amount:val,category,account,date,note}});onClose()}
  const cats=type==='income'?incomeCats:expenseCats
  return <Modal title={initial?'Редактировать операцию':(type==='income'?'Новый доход':'Новый расход')} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Отмена</button><button className="btn primary" onClick={()=>save()}>Сохранить</button></>}><form onSubmit={save}>
    <div className="field"><label>Тип</label><div className="seg"><button type="button" className={type==='income'?'active':''} onClick={()=>{setType('income');setCategory(incomeCats[0])}}>Доход</button><button type="button" className={type==='expense'?'active':''} onClick={()=>{setType('expense');setCategory(expenseCats[0])}}>Расход</button></div></div>
    <div className="field-row"><div className="field"><label>Сумма</label><input className="input" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></div><div className="field"><label>Дата</label><input className="input" type="date" value={date} onChange={e=>setDate(e.target.value)}/></div></div>
    <div className="field-row"><div className="field"><label>Категория</label><select className="input" value={category} onChange={e=>setCategory(e.target.value)}>{cats.map(c=><option key={c}>{c}</option>)}</select></div><div className="field"><label>Счёт</label><input className="input" value={account} onChange={e=>setAccount(e.target.value)}/></div></div>
    <div className="field"><label>Комментарий</label><input className="input" value={note} onChange={e=>setNote(e.target.value)}/></div>
  </form></Modal>
}
function BudgetModal({initial,onClose}:{initial?:Budget;onClose:()=>void}){const {dispatch}=useStore();const [cat,setCat]=useState(initial?.category||expenseCats[0]);const [limit,setLimit]=useState(String(initial?.limit||''));const save=(e?:React.FormEvent)=>{e?.preventDefault();dispatch({type:'setBudget',category:cat,limit:Number(limit)||0});onClose()};return <Modal title="Бюджет" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Отмена</button><button className="btn primary" onClick={()=>save()}>Сохранить</button></>}><form onSubmit={save}><div className="field"><label>Категория</label><select className="input" value={cat} onChange={e=>setCat(e.target.value)}>{expenseCats.map(c=><option key={c}>{c}</option>)}</select></div><div className="field"><label>Лимит</label><input className="input" type="number" value={limit} onChange={e=>setLimit(e.target.value)}/></div></form></Modal>}
function SavingsModal({initial,onClose}:{initial?:SavingsGoal;onClose:()=>void}){const {dispatch}=useStore();const [name,setName]=useState(initial?.name||'');const [target,setTarget]=useState(String(initial?.target||''));const [saved,setSaved]=useState(String(initial?.saved||'0'));const [color,setColor]=useState(initial?.color||'#4f7cff');const save=(e?:React.FormEvent)=>{e?.preventDefault();if(!name.trim())return;dispatch({type:'upsertSavings',item:{id:initial?.id,name:name.trim(),target:Number(target)||0,saved:Number(saved)||0,color}});onClose()};return <Modal title="Цель накопления" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Отмена</button><button className="btn primary" onClick={()=>save()}>Сохранить</button></>}><form onSubmit={save}><div className="field"><label>Название</label><input className="input" value={name} onChange={e=>setName(e.target.value)}/></div><div className="field-row"><div className="field"><label>Цель</label><input className="input" type="number" value={target} onChange={e=>setTarget(e.target.value)}/></div><div className="field"><label>Уже накоплено</label><input className="input" type="number" value={saved} onChange={e=>setSaved(e.target.value)}/></div></div><div className="field"><label>Цвет</label><input type="color" value={color} onChange={e=>setColor(e.target.value)}/></div></form></Modal>}
function RecurringModal({initial,onClose}:{initial?:RecurringTx;onClose:()=>void}){const {dispatch}=useStore();const [type,setType]=useState<TxType>(initial?.type||'expense');const [amount,setAmount]=useState(String(initial?.amount||''));const [cat,setCat]=useState(initial?.category||expenseCats[0]);const [acc,setAcc]=useState(initial?.account||'Основной');const [day,setDay]=useState(initial?.dayOfMonth||1);const [note,setNote]=useState(initial?.note||'');const save=(e?:React.FormEvent)=>{e?.preventDefault();dispatch({type:'upsertRecurringTx',item:{id:initial?.id,type,amount:Number(amount)||0,category:cat,account:acc,note,dayOfMonth:Math.min(28,Math.max(1,day))}});onClose()};return <Modal title="Регулярная операция" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Отмена</button><button className="btn primary" onClick={()=>save()}>Сохранить</button></>}><form onSubmit={save}><div className="field"><label>Тип</label><div className="seg"><button type="button" className={type==='income'?'active':''} onClick={()=>setType('income')}>Доход</button><button type="button" className={type==='expense'?'active':''} onClick={()=>setType('expense')}>Расход</button></div></div><div className="field-row"><div className="field"><label>Сумма</label><input className="input" value={amount} onChange={e=>setAmount(e.target.value)}/></div><div className="field"><label>День месяца</label><input className="input" type="number" min="1" max="28" value={day} onChange={e=>setDay(Number(e.target.value))}/></div></div><div className="field"><label>Категория</label><input className="input" value={cat} onChange={e=>setCat(e.target.value)}/></div><div className="field"><label>Счёт</label><input className="input" value={acc} onChange={e=>setAcc(e.target.value)}/></div><div className="field"><label>Комментарий</label><input className="input" value={note} onChange={e=>setNote(e.target.value)}/></div></form></Modal>}
