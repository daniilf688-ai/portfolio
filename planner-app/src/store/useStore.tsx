import React, { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { AppData, Task, Transaction, DiaryEntry, Settings, emptyData, Habit, HabitLog, Budget, SavingsGoal, Goal, RecurringTx } from '../types'
import { loadData, saveData } from '../lib/storage'
import { nowISO, uid, todayISO } from '../lib/date'
import { Capacitor } from '@capacitor/core'
import { useAuth } from './AuthContext'
import { pullRemote, mergeData, pushAll, pushDeletes, formatSyncError, applyIdRemaps, SyncStatus } from '../lib/sync'
import { nextDate } from '../lib/recurrence'
import { markDirty, getDirtyUsers, clearDirty, queueDelete, getPendingDeletes, clearPendingDeletes } from '../lib/syncQueue'
import { pushWidgetsToNative, drainWidgetActions } from '../lib/widgetSync'

// Deterministic ID for generated recurring task instances so two devices generating
// the same series occurrence independently converge to one row instead of duplicating.
function recurringInstanceId(seriesKey: string, date: string): string {
  const s = `${seriesKey}|${date}`
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return 'r_' + (h >>> 0).toString(36) + '_' + date.replace(/-/g, '')
}

type Action =
  | { type: 'setAll'; data: AppData }
  | { type: 'patchSettings'; patch: Partial<Settings> }
  | { type: 'upsertTask'; task: Omit<Task, 'id'|'createdAt'|'updatedAt'|'repeat'|'reminderSent'> & { id?: string; repeat?: Task['repeat']; reminderSent?: boolean } }
  | { type: 'deleteTask'; id: string }
  | { type: 'toggleTask'; id: string }
  | { type: 'upsertTx'; tx: Omit<Transaction, 'id'|'createdAt'|'updatedAt'> & { id?: string } }
  | { type: 'deleteTx'; id: string }
  | { type: 'upsertRecurringTx'; item: Omit<RecurringTx,'id'|'createdAt'> & { id?: string } }
  | { type: 'deleteRecurringTx'; id: string }
  | { type: 'setBudget'; category: string; limit: number }
  | { type: 'deleteBudget'; category: string }
  | { type: 'upsertSavings'; item: Omit<SavingsGoal,'id'|'createdAt'> & { id?: string } }
  | { type: 'deleteSavings'; id: string }
  | { type: 'addSavings'; id: string; amount: number }
  | { type: 'upsertDiary'; entry: Omit<DiaryEntry,'id'|'createdAt'|'updatedAt'|'photos'> & { id?: string; photos?: string[] } }
  | { type: 'deleteDiary'; id: string }
  | { type: 'upsertHabit'; habit: Omit<Habit,'id'|'createdAt'|'targetPerWeek'> & { id?: string; targetPerWeek?: number } }
  | { type: 'deleteHabit'; id: string }
  | { type: 'toggleHabitLog'; habitId: string; date: string }
  | { type: 'upsertGoal'; goal: Omit<Goal,'id'|'createdAt'|'progress'|'status'> & { id?: string; progress?: number; status?: Goal['status'] } }
  | { type: 'deleteGoal'; id: string }
  | { type: 'generateRecurring' }
  | { type: 'generateRecurringTx' }
  | { type: 'markReminderSent'; id: string }

function withSyncMeta(state: AppData, modifiedKeys: string[], deletedKeys: string[] = [], nowMs = Date.now()): AppData['settings'] {
  if (!modifiedKeys.length && !deletedKeys.length) return state.settings
  const itemModifiedAt = { ...(state.settings.itemModifiedAt || {}) }
  for (const k of modifiedKeys) itemModifiedAt[k] = nowMs
  const entries = Object.entries(itemModifiedAt).sort((a, b) => b[1] - a[1]).slice(0, 3000)
  const tombstones = { ...(state.settings.tombstones || {}) }
  for (const k of deletedKeys) tombstones[k] = nowMs
  const tEntries = Object.entries(tombstones).sort((a, b) => b[1] - a[1]).slice(0, 500)
  return { ...state.settings, itemModifiedAt: Object.fromEntries(entries), tombstones: Object.fromEntries(tEntries) }
}

function reducer(state: AppData, action: Action): AppData {
  const now = nowISO()
  const nowMs = Date.parse(now)
  switch (action.type) {
    case 'setAll': return action.data
    case 'patchSettings': return { ...state, settings: { ...state.settings, ...action.patch, widgets: { ...state.settings.widgets, ...(action.patch.widgets||{}) } } }
    case 'upsertTask': {
      if (action.task.id) {
        const settings = withSyncMeta(state, [`tasks|${action.task.id}`], [], nowMs)
        return { ...state, settings, tasks: state.tasks.map(t => t.id===action.task.id ? { ...t, ...action.task, repeat: action.task.repeat ?? t.repeat, updatedAt: now } as Task : t) }
      }
      const task: Task = { ...action.task, id: uid(), repeat: action.task.repeat ?? { type:'none' }, reminderSent: false, createdAt: now, updatedAt: now } as Task
      const settings = withSyncMeta(state, [`tasks|${task.id}`], [], nowMs)
      return { ...state, settings, tasks: [task, ...state.tasks] }
    }
    case 'deleteTask': {
      const settings = withSyncMeta(state, [`tasks|${action.id}`], [`tasks:${action.id}`], nowMs)
      return { ...state, settings, tasks: state.tasks.filter(t=>t.id!==action.id) }
    }
    case 'toggleTask': {
      const settings = withSyncMeta(state, [`tasks|${action.id}`], [], nowMs)
      return { ...state, settings, tasks: state.tasks.map(t=>t.id===action.id ? { ...t, status: t.status==='done'?'todo':'done', updatedAt: now } : t) }
    }
    case 'markReminderSent': {
      const settings = withSyncMeta(state, [`tasks|${action.id}`], [], nowMs)
      return { ...state, settings, tasks: state.tasks.map(t=>t.id===action.id ? { ...t, reminderSent:true, updatedAt: now } : t) }
    }
    case 'generateRecurring': {
      const today = todayISO()
      const additions: Task[] = []
      const series = new Map<string, { latest: string; template: Task; dates: Set<string> }>()
      for (const t of state.tasks) {
        if (t.repeat.type === 'none') continue
        const key = `${t.title}|${t.time||''}|${t.project}|${JSON.stringify(t.repeat)}`
        const s = series.get(key)
        if (!s) series.set(key, { latest: t.date, template: t, dates: new Set([t.date]) })
        else { if (t.date > s.latest) s.latest = t.date; s.dates.add(t.date) }
      }
      for (const [sKey, s] of series.entries()) {
        if (s.latest > today) continue
        let cursor = s.latest
        for (let i = 0; i < 60; i++) {
          const next = nextDate(cursor, s.template.repeat)
          if (!next || next > today) break
          if (!s.dates.has(next)) {
            s.dates.add(next)
            additions.push({ ...s.template, id: recurringInstanceId(sKey, next), date: next, status: 'todo', reminderSent: false, createdAt: now, updatedAt: now })
          }
          cursor = next
        }
      }
      return additions.length ? { ...state, tasks: [...additions, ...state.tasks] } : state
    }
    case 'upsertTx': {
      if (action.tx.id) {
        const settings = withSyncMeta(state, [`transactions|${action.tx.id}`], [], nowMs)
        return { ...state, settings, transactions: state.transactions.map(t=>t.id===action.tx.id ? { ...t, ...action.tx, updatedAt: now } : t) }
      }
      const id = uid()
      const settings = withSyncMeta(state, [`transactions|${id}`], [], nowMs)
      return { ...state, settings, transactions: [{ ...action.tx, id, createdAt: now, updatedAt: now }, ...state.transactions] }
    }
    case 'deleteTx': {
      const settings = withSyncMeta(state, [`transactions|${action.id}`], [`transactions:${action.id}`], nowMs)
      return { ...state, settings, transactions: state.transactions.filter(t=>t.id!==action.id) }
    }
    case 'upsertRecurringTx': {
      if (action.item.id) {
        const settings = withSyncMeta(state, [`recurring_tx|${action.item.id}`], [], nowMs)
        return { ...state, settings, recurringTx: state.recurringTx.map(r=>r.id===action.item.id ? { ...r, ...action.item } as RecurringTx : r) }
      }
      const id = uid()
      const settings = withSyncMeta(state, [`recurring_tx|${id}`], [], nowMs)
      return { ...state, settings, recurringTx: [...state.recurringTx, { ...action.item, id, createdAt: now }] }
    }
    case 'deleteRecurringTx': {
      const settings = withSyncMeta(state, [`recurring_tx|${action.id}`], [`recurring_tx:${action.id}`], nowMs)
      return { ...state, settings, recurringTx: state.recurringTx.filter(r=>r.id!==action.id) }
    }
    case 'generateRecurringTx': {
      const today = todayISO()
      const day = Number(today.slice(8,10))
      const ym = today.slice(0,7)
      const additions: Transaction[] = []
      for (const r of state.recurringTx) {
        if (r.dayOfMonth !== day) continue
        const key = `${r.type}|${r.amount}|${r.category}|${r.account}|${ym}`
        const exists = state.transactions.some(t => `${t.type}|${t.amount}|${t.category}|${t.account}|${t.date.slice(0,7)}`===key) || additions.some(t => `${t.type}|${t.amount}|${t.category}|${t.account}|${t.date.slice(0,7)}`===key)
        if (!exists) additions.push({ id: uid(), type:r.type, amount:r.amount, category:r.category, account:r.account, date:today, note:r.note, createdAt:now, updatedAt:now })
      }
      return additions.length ? { ...state, transactions: [...additions, ...state.transactions] } : state
    }
    case 'setBudget': {
      const settings = withSyncMeta(state, [`budgets|${action.category}`], [], nowMs)
      return { ...state, settings, budgets: [...state.budgets.filter(b=>b.category!==action.category), { category:action.category, limit:action.limit }] }
    }
    case 'deleteBudget': {
      const settings = withSyncMeta(state, [`budgets|${action.category}`], [`budgets:${action.category}`], nowMs)
      return { ...state, settings, budgets: state.budgets.filter(b=>b.category!==action.category) }
    }
    case 'upsertSavings': {
      if (action.item.id) {
        const settings = withSyncMeta(state, [`savings_goals|${action.item.id}`], [], nowMs)
        return { ...state, settings, savingsGoals: state.savingsGoals.map(s=>s.id===action.item.id ? { ...s, ...action.item } : s) }
      }
      const id = uid()
      const settings = withSyncMeta(state, [`savings_goals|${id}`], [], nowMs)
      return { ...state, settings, savingsGoals: [...state.savingsGoals, { ...action.item, id, createdAt: now }] }
    }
    case 'deleteSavings': {
      const settings = withSyncMeta(state, [`savings_goals|${action.id}`], [`savings_goals:${action.id}`], nowMs)
      return { ...state, settings, savingsGoals: state.savingsGoals.filter(s=>s.id!==action.id) }
    }
    case 'addSavings': {
      const settings = withSyncMeta(state, [`savings_goals|${action.id}`], [], nowMs)
      return { ...state, settings, savingsGoals: state.savingsGoals.map(s=>s.id===action.id ? { ...s, saved: Math.max(0, s.saved+action.amount) } : s) }
    }
    case 'upsertDiary': {
      if (action.entry.id) {
        const settings = withSyncMeta(state, [`diary_entries|${action.entry.id}`], [], nowMs)
        return { ...state, settings, diary: state.diary.map(d=>d.id===action.entry.id ? { ...d, ...action.entry, photos: action.entry.photos ?? d.photos, updatedAt: now } : d) }
      }
      const id = uid()
      const settings = withSyncMeta(state, [`diary_entries|${id}`], [], nowMs)
      return { ...state, settings, diary: [{ ...action.entry, id, photos: action.entry.photos || [], createdAt: now, updatedAt: now }, ...state.diary] }
    }
    case 'deleteDiary': {
      const settings = withSyncMeta(state, [`diary_entries|${action.id}`], [`diary_entries:${action.id}`], nowMs)
      return { ...state, settings, diary: state.diary.filter(d=>d.id!==action.id) }
    }
    case 'upsertHabit': {
      if (action.habit.id) {
        const settings = withSyncMeta(state, [`habits|${action.habit.id}`], [], nowMs)
        return { ...state, settings, habits: state.habits.map(h=>h.id===action.habit.id ? { ...h, ...action.habit, targetPerWeek: action.habit.targetPerWeek ?? h.targetPerWeek } : h) }
      }
      const id = uid()
      const settings = withSyncMeta(state, [`habits|${id}`], [], nowMs)
      return { ...state, settings, habits: [...state.habits, { ...action.habit, id, targetPerWeek: action.habit.targetPerWeek ?? 7, createdAt: now }] }
    }
    case 'deleteHabit': {
      const logsOfHabit = state.habitLogs.filter(l => l.habitId === action.id)
      const mk = [`habits|${action.id}`, ...logsOfHabit.map(l => `habit_logs|${l.habitId}|${l.date}`)]
      const tk = [`habits:${action.id}`, ...logsOfHabit.map(l => `habit_logs:${l.habitId}|${l.date}`)]
      const settings = withSyncMeta(state, mk, tk, nowMs)
      return { ...state, settings, habits: state.habits.filter(h=>h.id!==action.id), habitLogs: state.habitLogs.filter(l=>l.habitId!==action.id) }
    }
    case 'toggleHabitLog': {
      const settings = withSyncMeta(state, [`habit_logs|${action.habitId}|${action.date}`], [], nowMs)
      const e = state.habitLogs.find(l=>l.habitId===action.habitId && l.date===action.date)
      if (e) return { ...state, settings, habitLogs: state.habitLogs.map(l=>l===e ? { ...l, done:!l.done } : l) }
      return { ...state, settings, habitLogs: [...state.habitLogs, { habitId:action.habitId, date:action.date, done:true }] }
    }
    case 'upsertGoal': {
      if (action.goal.id) {
        const settings = withSyncMeta(state, [`goals|${action.goal.id}`], [], nowMs)
        return { ...state, settings, goals: state.goals.map(g=>g.id===action.goal.id ? { ...g, ...action.goal, progress: action.goal.progress ?? g.progress, status: action.goal.status ?? g.status } : g) }
      }
      const id = uid()
      const settings = withSyncMeta(state, [`goals|${id}`], [], nowMs)
      return { ...state, settings, goals: [...state.goals, { ...action.goal, id, progress: action.goal.progress ?? 0, status: action.goal.status ?? 'active', createdAt: now }] }
    }
    case 'deleteGoal': {
      const settings = withSyncMeta(state, [`goals|${action.id}`], [`goals:${action.id}`], nowMs)
      return { ...state, settings, goals: state.goals.filter(g=>g.id!==action.id) }
    }
    default: return state
  }
}

interface StoreCtx { data: AppData; dispatch: React.Dispatch<Action>; syncStatus: SyncStatus; syncError: string|null; lastSyncAt: string|null; syncNow:()=>Promise<void> }
const Ctx = createContext<StoreCtx|null>(null)

function humanizeSyncError(e: unknown): string {
  const raw = formatSyncError(e)
  if (/failed to fetch|networkerror|network request failed|load failed/i.test(raw)) {
    return `Не удалось связаться с Supabase (нет сети, блокировка соединения или проект недоступен): ${raw}`
  }
  return raw
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, dispatchRaw] = useReducer(reducer, emptyData, ()=>loadData(null))
  const { user, loading: authLoading } = useAuth()
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('off')
  const [syncError, setSyncError] = useState<string|null>(null)
  const [lastSyncAt, setLastSyncAt] = useState<string|null>(null)
  const [hydratedFor, setHydratedFor] = useState<string|null>(null)
  const dataRef = useRef(data); const userRef = useRef(user)
  const activeUserIdRef = useRef<string|null>(null); const hydratedForRef = useRef<string|null>(null)
  const pushTimer = useRef<number|null>(null)
  const pendingLocalChangeRef = useRef(false)
  const chainRef = useRef<Promise<void>>(Promise.resolve())
  const syncBusyRef = useRef(false); const bgQueuedRef = useRef(false); const lastFullSyncRef = useRef(0)
  const flushRef = useRef<() => Promise<void>>(async () => {})
  const doSyncRef = useRef<() => Promise<void>>(async () => {})

  useEffect(()=>{ dataRef.current=data },[data])
  useEffect(()=>{ userRef.current=user },[user])

  const dispatch: React.Dispatch<Action> = (action)=>{
    pendingLocalChangeRef.current = true
    dispatchRaw(action)
    const u=userRef.current; if(!u) return
    if(action.type==='deleteTask') { void markDirty(u.id); queueDelete(u.id, { table: 'tasks', id: action.id }) }
    if(action.type==='deleteTx') { void markDirty(u.id); queueDelete(u.id, { table: 'transactions', id: action.id }) }
    if(action.type==='deleteDiary') { void markDirty(u.id); queueDelete(u.id, { table: 'diary_entries', id: action.id }) }
    if(action.type==='deleteHabit') { void markDirty(u.id); queueDelete(u.id, { table: 'habits', id: action.id }) }
    if(action.type==='deleteRecurringTx') { void markDirty(u.id); queueDelete(u.id, { table: 'recurring_tx', id: action.id }) }
    if(action.type==='deleteSavings') { void markDirty(u.id); queueDelete(u.id, { table: 'savings_goals', id: action.id }) }
    if(action.type==='deleteGoal') { void markDirty(u.id); queueDelete(u.id, { table: 'goals', id: action.id }) }
    if(action.type==='deleteBudget') { void markDirty(u.id); queueDelete(u.id, { table: 'budgets', category: action.category }) }
  }

  useEffect(()=>{
    if(authLoading) return
    const nextId=user?.id??null; const key=nextId??'anon'
    if(hydratedForRef.current===key) return
    const loaded=loadData(nextId)
    saveData(loaded,nextId)
    dispatchRaw({type:'setAll',data:loaded})
    dataRef.current=loaded; activeUserIdRef.current=nextId; hydratedForRef.current=key; setHydratedFor(key)
    setLastSyncAt(null); setSyncError(null); setSyncStatus(!nextId ? 'off' : navigator.onLine ? 'idle' : 'offline')
  },[user?.id,authLoading])

  useEffect(()=>{ if(!authLoading && hydratedFor) saveData(data,activeUserIdRef.current) },[data,authLoading,hydratedFor])

  useEffect(()=>{
    if(!Capacitor.isNativePlatform() || authLoading || !hydratedFor) return
    const t=window.setTimeout(()=>{ void pushWidgetsToNative(dataRef.current) },250)
    return ()=>window.clearTimeout(t)
  },[data,authLoading,hydratedFor])

  useEffect(()=>{
    if(!Capacitor.isNativePlatform()) return
    let busy=false
    const tick=async()=>{
      if(busy || document.visibilityState!=='visible') return
      busy=true
      try{
        const actions=await drainWidgetActions()
        if(actions.length){
          const byId=new Map(dataRef.current.tasks.map(t=>[t.id,t] as const))
          for(const a of actions){
            const task=byId.get(a.id)
            if(task && (task.status==='done')!==a.done){
              pendingLocalChangeRef.current = true
              dispatchRaw({type:'toggleTask',id:a.id})
            }
          }
        }
      } finally { busy=false }
    }
    void tick()
    const onVisible=()=>{
      if(document.visibilityState==='visible'){
        void tick()
        void pushWidgetsToNative(dataRef.current)
      }
    }
    const timer=window.setInterval(tick,2500)
    document.addEventListener('visibilitychange',onVisible)
    window.addEventListener('focus',tick)
    return ()=>{ window.clearInterval(timer); document.removeEventListener('visibilitychange',onVisible); window.removeEventListener('focus',tick) }
  },[])

  useEffect(()=>{
    const root=document.documentElement; const pref=data.settings.theme
    const dark=pref==='dark'||(pref==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches)
    root.dataset.theme=dark?'dark':'light'; root.dataset.accent=data.settings.accent; root.dataset.lang=data.settings.lang
  },[data.settings.theme,data.settings.accent,data.settings.lang])

  useEffect(()=>{
    if(data.settings.theme!=='system') return
    const mq=window.matchMedia('(prefers-color-scheme: dark)')
    const h=()=>{document.documentElement.dataset.theme=mq.matches?'dark':'light'}
    mq.addEventListener('change',h); return ()=>mq.removeEventListener('change',h)
  },[data.settings.theme])

  useEffect(()=>{
    if(!hydratedFor) return
    const runIfChanged = (action: Action) => {
      if (reducer(dataRef.current, action) !== dataRef.current) dispatch(action)
    }
    runIfChanged({type:'generateRecurring'})
    runIfChanged({type:'generateRecurringTx'})
  },[hydratedFor])

  useEffect(()=>{
    if(!data.settings.remindersEnabled || !('Notification' in window)) return
    if(Notification.permission==='default') void Notification.requestPermission()
    const check=()=>{
      const now=new Date(); const today=todayISO(); const hm=`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`
      for(const t of data.tasks){
        if(t.status==='done'||t.reminderSent||!t.time||t.remindMinutes===undefined||t.date!==today) continue
        const [hh,mm]=t.time.split(':').map(Number)
        const target=new Date(); target.setHours(hh,mm-(t.remindMinutes||0),0,0)
        if(now>=target && now.getTime()-target.getTime()<10*60*1000 && Notification.permission==='granted'){
          new Notification('Напоминание',{body:`${t.title} — ${t.time}`})
          dispatchRaw({type:'markReminderSent',id:t.id})
        }
      }
      if(data.settings.dailyReviewTime===hm){
        const key=`daily-review-${today}`
        if(!localStorage.getItem(key)){ localStorage.setItem(key,'1'); if(Notification.permission==='granted') new Notification('Итоги дня',{body:'Заполни дневник и проверь планы на завтра'}) }
      }
    }
    check(); const id=window.setInterval(check,30000); return ()=>window.clearInterval(id)
  },[data.tasks,data.settings.remindersEnabled,data.settings.dailyReviewTime])

  const enqueueSync = (job: () => Promise<void>, background = false): Promise<void> => {
    if (background && bgQueuedRef.current) return chainRef.current
    if (background) bgQueuedRef.current = true
    const run = chainRef.current.then(async () => {
      if (syncBusyRef.current) return
      syncBusyRef.current = true
      try { await job() } finally { syncBusyRef.current = false }
    }).catch(e => { console.error('sync queue error', e) }).finally(() => {
      if (background) bgQueuedRef.current = false
    })
    chainRef.current = run
    return run
  }

  const flushPush = async () => {
    const u = userRef.current
    if (!u) return
    if (!navigator.onLine) { setSyncStatus('offline'); return }
    const dirty = await getDirtyUsers()
    const pendingDeletes = getPendingDeletes(u.id)
    if (!dirty.includes(u.id) && pendingDeletes.length === 0) return
    setSyncStatus('syncing')
    // Clear dirty optimistically so edits made DURING the push set it again instead of being lost.
    await clearDirty(u.id)
    try {
      const delRes = pendingDeletes.length ? await pushDeletes(u.id, pendingDeletes) : { succeeded: [], errors: [] }
      if (delRes.succeeded.length) clearPendingDeletes(u.id, delRes.succeeded)
      const pushRes = await pushAll(u.id, dataRef.current)
      if (pushRes.remaps.length) {
        const remapped = applyIdRemaps(dataRef.current, pushRes.remaps)
        dataRef.current = remapped
        saveData(remapped, u.id)
        dispatchRaw({ type: 'setAll', data: remapped })
      }
      const allErrors = [...delRes.errors, ...pushRes.errors]
      if (allErrors.length) {
        console.error('sync push errors:\n' + allErrors.join('\n'))
        await markDirty(u.id)
        setSyncError(allErrors.join('\n'))
        setSyncStatus('error')
      } else {
        setSyncError(null)
        setLastSyncAt(new Date().toISOString())
        setSyncStatus('idle')
      }
    } catch (e) {
      console.error('push error', e)
      await markDirty(u.id)
      setSyncError(humanizeSyncError(e))
      setSyncStatus(navigator.onLine ? 'error' : 'offline')
    }
  }
  flushRef.current = flushPush

  const doSync = async (force = true) => {
    const u = userRef.current
    if (!u) return
    const nowMs = Date.now()
    if (!force && nowMs - lastFullSyncRef.current < 12000) return
    if (!navigator.onLine) { await markDirty(u.id); setSyncStatus('offline'); return }
    lastFullSyncRef.current = nowMs
    setSyncStatus('syncing')
    await clearDirty(u.id)
    try {
      const pendingDeletes = getPendingDeletes(u.id)
      const delRes = pendingDeletes.length ? await pushDeletes(u.id, pendingDeletes) : { succeeded: [], errors: [] }
      if (delRes.succeeded.length) clearPendingDeletes(u.id, delRes.succeeded)

      const remote = await pullRemote(u.id)
      const merged = mergeData(dataRef.current, remote)
      const pushRes = await pushAll(u.id, merged)
      const finalData = pushRes.remaps.length ? applyIdRemaps(merged, pushRes.remaps) : merged

      const changed = JSON.stringify(dataRef.current) !== JSON.stringify(finalData)
      dataRef.current = finalData
      saveData(finalData, u.id)
      if (changed) {
        dispatchRaw({ type: 'setAll', data: finalData })
      }

      const allErrors = [...delRes.errors, ...pushRes.errors]
      if (allErrors.length) {
        console.error('sync errors:\n' + allErrors.join('\n'))
        await markDirty(u.id)
        setSyncError(allErrors.join('\n'))
        setSyncStatus('error')
      } else {
        setSyncError(null)
        setLastSyncAt(new Date().toISOString())
        setSyncStatus('idle')
      }
    } catch (e) {
      console.error('sync error', e)
      await markDirty(u.id)
      setSyncError(humanizeSyncError(e))
      setSyncStatus(navigator.onLine ? 'error' : 'offline')
    }
  }
  doSyncRef.current = () => doSync(true)

  useEffect(() => {
    if (!user || authLoading || hydratedFor !== user.id) return
    void enqueueSync(() => doSync(true))
  }, [user?.id, authLoading, hydratedFor])

  useEffect(() => {
    if (!user || authLoading || hydratedFor !== user.id) return
    if (!pendingLocalChangeRef.current) return
    pendingLocalChangeRef.current = false
    void markDirty(user.id)
    if (pushTimer.current) window.clearTimeout(pushTimer.current)
    pushTimer.current = window.setTimeout(() => { void enqueueSync(() => flushRef.current(), true) }, 800)
    return () => { if (pushTimer.current) window.clearTimeout(pushTimer.current) }
  }, [data, user?.id, authLoading, hydratedFor])

  useEffect(() => {
    if (!user || authLoading || hydratedFor !== user.id) return
    const onOnline = () => { void enqueueSync(() => doSync(true), true) }
    const onFocusLike = () => {
      if (document.visibilityState === 'visible') void enqueueSync(() => doSync(false), true)
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void enqueueSync(() => doSync(false), true)
      }
    }, 15000)
    window.addEventListener('online', onOnline)
    window.addEventListener('focus', onFocusLike)
    document.addEventListener('visibilitychange', onFocusLike)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('focus', onFocusLike)
      document.removeEventListener('visibilitychange', onFocusLike)
    }
  }, [user?.id, authLoading, hydratedFor])

  const value=useMemo(()=>({data,dispatch,syncStatus,syncError,lastSyncAt,syncNow:()=>enqueueSync(()=>doSync(true))}),[data,syncStatus,syncError,lastSyncAt])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}


export function useStore(){ const ctx=useContext(Ctx); if(!ctx) throw new Error('useStore must be used within StoreProvider'); return ctx }




