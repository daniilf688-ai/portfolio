import { supabase } from './supabase'
import { AppData, Task, Transaction, DiaryEntry, Habit, HabitLog, Budget, SavingsGoal, Goal, RecurringTx, defaultSettings, WidgetKey } from '../types'
import type { PendingDelete } from './syncQueue'

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'error' | 'offline'

function rowToTask(r: any): Task {
  return {
    id: r.id, title: r.title || '', notes: r.notes || '', date: r.date,
    time: r.time || undefined, priority: r.priority || 'medium', status: r.status || 'todo',
    project: r.project || 'Личное', repeat: r.repeat || { type: 'none' },
    remindMinutes: r.remind_minutes ?? undefined, reminderSent: !!r.reminder_sent,
    createdAt: r.created_at || r.updated_at || new Date().toISOString(),
    updatedAt: r.updated_at || r.created_at || new Date().toISOString(),
  }
}
function taskToRow(t: Task, userId: string) {
  return { id: t.id, user_id: userId, title: t.title, notes: t.notes, date: t.date, time: t.time || null, priority: t.priority, status: t.status, project: t.project, repeat: t.repeat, remind_minutes: t.remindMinutes ?? null, reminder_sent: !!t.reminderSent, created_at: t.createdAt, updated_at: t.updatedAt }
}
function rowToTx(r: any): Transaction {
  return { id: r.id, type: r.type, amount: Number(r.amount), category: r.category || '', account: r.account || '', date: r.date, note: r.note || '', createdAt: r.created_at, updatedAt: r.updated_at }
}
function txToRow(t: Transaction, userId: string) {
  return { id: t.id, user_id: userId, type: t.type, amount: t.amount, category: t.category, account: t.account, date: t.date, note: t.note, created_at: t.createdAt, updated_at: t.updatedAt }
}
function rowToDiary(r: any): DiaryEntry {
  return { id: r.id, date: r.date, title: r.title || '', text: r.text || '', mood: r.mood || 3, tags: Array.isArray(r.tags) ? r.tags : [], photos: Array.isArray(r.photos) ? r.photos : [], createdAt: r.created_at, updatedAt: r.updated_at }
}
function diaryToRow(d: DiaryEntry, userId: string) {
  return { id: d.id, user_id: userId, date: d.date, title: d.title, text: d.text, mood: d.mood, tags: d.tags, photos: d.photos, created_at: d.createdAt, updated_at: d.updatedAt }
}
function rowToHabit(r: any): Habit {
  return { id: r.id, name: r.name || '', color: r.color || '#4f7cff', archived: !!r.archived, targetPerWeek: r.target_per_week || 7, createdAt: r.created_at }
}
function habitToRow(h: Habit, userId: string) {
  return { id: h.id, user_id: userId, name: h.name, color: h.color, archived: h.archived, target_per_week: h.targetPerWeek, created_at: h.createdAt }
}
function rowToLog(r: any): HabitLog { return { habitId: r.habit_id, date: r.date, done: !!r.done } }
function logToRow(l: HabitLog, userId: string) { return { user_id: userId, habit_id: l.habitId, date: l.date, done: l.done } }

function rowToRecurring(r: any): RecurringTx { return { id: r.id, type: r.type, amount: Number(r.amount), category: r.category || '', account: r.account || '', note: r.note || '', dayOfMonth: r.day_of_month || 1, createdAt: r.created_at } }
function recurringToRow(r: RecurringTx, userId: string) { return { id: r.id, user_id: userId, type: r.type, amount: r.amount, category: r.category, account: r.account, note: r.note, day_of_month: r.dayOfMonth, created_at: r.createdAt } }
function rowToBudget(r: any): Budget { return { category: r.category, limit: Number(r.month_limit ?? r.limit ?? 0) } }
function budgetToRow(b: Budget, userId: string) { return { user_id: userId, category: b.category, month_limit: b.limit } }
function rowToSavings(r: any): SavingsGoal { return { id: r.id, name: r.name, target: Number(r.target), saved: Number(r.saved), color: r.color || '#4f7cff', createdAt: r.created_at } }
function savingsToRow(s: SavingsGoal, userId: string) { return { id: s.id, user_id: userId, name: s.name, target: s.target, saved: s.saved, color: s.color, created_at: s.createdAt } }
function rowToGoal(r: any): Goal { return { id: r.id, title: r.title, description: r.description || '', deadline: r.deadline || undefined, progress: Number(r.progress) || 0, status: r.status || 'active', createdAt: r.created_at } }
function goalToRow(g: Goal, userId: string) { return { id: g.id, user_id: userId, title: g.title, description: g.description, deadline: g.deadline || null, progress: g.progress, status: g.status, created_at: g.createdAt } }

function mergeById<T extends { id: string; updatedAt?: string; createdAt?: string }>(local: T[], remote: T[]): T[] {
  const map = new Map<string, T>()
  for (const r of remote) map.set(r.id, r)
  for (const l of local) {
    const r = map.get(l.id)
    if (!r) { map.set(l.id, l); continue }
    const lt = l.updatedAt || l.createdAt || ''
    const rt = r.updatedAt || r.createdAt || ''
    map.set(l.id, lt >= rt ? l : r)
  }
  return [...map.values()]
}
function mergeLogs(local: HabitLog[], remote: HabitLog[]): HabitLog[] {
  const map = new Map<string, HabitLog>()
  for (const r of remote) map.set(`${r.habitId}|${r.date}`, r)
  for (const l of local) map.set(`${l.habitId}|${l.date}`, l)
  return [...map.values()]
}
function mergeSimple<T extends { id?: string; category?: string }>(local: T[], remote: T[]): T[] {
  const key = (x: T) => x.id || x.category || ''
  const map = new Map<string, T>()
  for (const r of remote) map.set(key(r), r)
  for (const l of local) map.set(key(l), l)
  return [...map.values()]
}

export async function pullRemote(userId: string): Promise<Partial<AppData>> {
  if (!supabase) return {}
  const results = await Promise.all([
    supabase.from('tasks').select('*').eq('user_id', userId),
    supabase.from('transactions').select('*').eq('user_id', userId),
    supabase.from('diary_entries').select('*').eq('user_id', userId),
    supabase.from('habits').select('*').eq('user_id', userId),
    supabase.from('habit_logs').select('*').eq('user_id', userId),
    supabase.from('recurring_tx').select('*').eq('user_id', userId),
    supabase.from('budgets').select('*').eq('user_id', userId),
    supabase.from('savings_goals').select('*').eq('user_id', userId),
    supabase.from('goals').select('*').eq('user_id', userId),
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
  ])
  const err = results.find(r => 'error' in r && r.error) as any
  if (err?.error) throw err.error
  return {
    tasks: (results[0].data || []).map(rowToTask),
    transactions: (results[1].data || []).map(rowToTx),
    diary: (results[2].data || []).map(rowToDiary),
    habits: (results[3].data || []).map(rowToHabit),
    habitLogs: (results[4].data || []).map(rowToLog),
    recurringTx: (results[5].data || []).map(rowToRecurring),
    budgets: (results[6].data || []).map(rowToBudget),
    savingsGoals: (results[7].data || []).map(rowToSavings),
    goals: (results[8].data || []).map(rowToGoal),
    settings: results[9].data?.settings ? { ...defaultSettings, ...(results[9].data.settings as any) } : undefined,
  }
}

function mergeWidgetOrder(a: WidgetKey[] = [], b: WidgetKey[] = []): WidgetKey[] {
  const all = defaultSettings.widgetOrder
  const order = [...new Set([...a, ...b].filter(k => all.includes(k)))]
  return [...order, ...all.filter(k => !order.includes(k))]
}

function mergeTombstones(a: Record<string, number> = {}, b: Record<string, number> = {}): Record<string, number> {
  const out: Record<string, number> = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] || 0, Number(v) || 0)
  // keep last 500 to avoid unbounded growth
  const entries = Object.entries(out).sort((x, y) => y[1] - x[1]).slice(0, 500)
  return Object.fromEntries(entries)
}

function isTombstoned(tombstones: Record<string, number>, table: string, id: string, item?: { updatedAt?: string; createdAt?: string }): boolean {
  const ts = tombstones[`${table}:${id}`]
  if (!ts) return false
  const itemTs = Date.parse(item?.updatedAt || item?.createdAt || '') || 0
  return ts >= itemTs
}

export function mergeData(local: AppData, remote: Partial<AppData>): AppData {
  const hasRemoteSettings = remote.settings && Object.keys(remote.settings).length > 0
  const tombstones = mergeTombstones(local.settings.tombstones || {}, (remote.settings as any)?.tombstones || {})
  const savingsRate = Math.max(0, Math.min(100, Number((remote.settings as any)?.savingsRate ?? local.settings.savingsRate ?? defaultSettings.savingsRate) || 0))
  const drop = <T extends { id: string; updatedAt?: string; createdAt?: string }>(table: string, items: T[]) =>
    items.filter(i => !isTombstoned(tombstones, table, i.id, i))
  const dropSimple = <T extends { id?: string; category?: string }>(table: string, items: T[], key: (x: T) => string) =>
    items.filter(i => !isTombstoned(tombstones, table, key(i)))

  const merged: AppData = {
    tasks: drop('tasks', mergeById(local.tasks, remote.tasks || [])),
    transactions: drop('transactions', mergeById(local.transactions, remote.transactions || [])),
    diary: drop('diary_entries', mergeById(local.diary, remote.diary || [])),
    habits: drop('habits', mergeById(local.habits, remote.habits || [])),
    habitLogs: mergeLogs(local.habitLogs, remote.habitLogs || []).filter(l => !isTombstoned(tombstones, 'habits', l.habitId)),
    recurringTx: dropSimple('recurring_tx', mergeSimple(local.recurringTx, remote.recurringTx || []), x => x.id || ''),
    budgets: dropSimple('budgets', mergeSimple(local.budgets, remote.budgets || []), x => x.category || ''),
    savingsGoals: dropSimple('savings_goals', mergeSimple(local.savingsGoals, remote.savingsGoals || []), x => x.id || ''),
    goals: dropSimple('goals', mergeSimple(local.goals, remote.goals || []), x => x.id || ''),
    settings: hasRemoteSettings
      ? {
          ...defaultSettings, ...local.settings, ...remote.settings,
          widgets: { ...defaultSettings.widgets, ...(local.settings.widgets || {}), ...(remote.settings?.widgets || {}) },
          widgetSizes: { ...defaultSettings.widgetSizes, ...(local.settings.widgetSizes || {}), ...(remote.settings?.widgetSizes || {}) },
          widgetOrder: mergeWidgetOrder(local.settings.widgetOrder, remote.settings?.widgetOrder),
          activeDashboard: remote.settings?.activeDashboard || local.settings.activeDashboard || defaultSettings.activeDashboard,
          savingsRate,
          tombstones,
        }
      : { ...defaultSettings, ...local.settings, savingsRate, tombstones },
  }
  return merged
}

export async function pushDeletes(userId: string, items: PendingDelete[]): Promise<void> {
  if (!supabase || !items.length) return
  for (const d of items) {
    if (d.table === 'budgets') {
      const { error } = await supabase.from('budgets').delete().eq('user_id', userId).eq('category', d.category || '')
      if (error) throw error
      continue
    }
    if (!d.id) continue
    const { error } = await supabase.from(d.table).delete().eq('user_id', userId).eq('id', d.id)
    if (error) throw error
  }
}

export async function pushAll(userId: string, data: AppData): Promise<void> {
  if (!supabase) return
  const upserts: PromiseLike<any>[] = []
  if (data.tasks.length) upserts.push(supabase.from('tasks').upsert(data.tasks.map(t => taskToRow(t, userId))))
  if (data.transactions.length) upserts.push(supabase.from('transactions').upsert(data.transactions.map(t => txToRow(t, userId))))
  if (data.diary.length) upserts.push(supabase.from('diary_entries').upsert(data.diary.map(d => diaryToRow(d, userId))))
  if (data.habits.length) upserts.push(supabase.from('habits').upsert(data.habits.map(h => habitToRow(h, userId))))
  if (data.recurringTx.length) upserts.push(supabase.from('recurring_tx').upsert(data.recurringTx.map(r => recurringToRow(r, userId))))
  if (data.budgets.length) upserts.push(supabase.from('budgets').upsert(data.budgets.map(b => budgetToRow(b, userId))))
  if (data.savingsGoals.length) upserts.push(supabase.from('savings_goals').upsert(data.savingsGoals.map(s => savingsToRow(s, userId))))
  if (data.goals.length) upserts.push(supabase.from('goals').upsert(data.goals.map(g => goalToRow(g, userId))))
  const results = await Promise.all(upserts)
  const e = results.find(r => r?.error)
  if (e?.error) throw e.error

  await supabase.from('habit_logs').delete().eq('user_id', userId)
  if (data.habitLogs.length) {
    const { error } = await supabase.from('habit_logs').upsert(data.habitLogs.map(l => logToRow(l, userId)))
    if (error) throw error
  }
  await supabase.from('profiles').upsert({ id: userId, name: data.settings.userName || '', settings: data.settings, updated_at: new Date().toISOString() })
}
