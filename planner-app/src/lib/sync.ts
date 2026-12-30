import { supabase } from './supabase'
import { AppData, Task, Transaction, DiaryEntry, Habit, HabitLog, Budget, SavingsGoal, Goal, RecurringTx, defaultSettings, WidgetKey } from '../types'
import type { PendingDelete } from './syncQueue'
import { uid } from './date'

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'error' | 'offline'

export interface IdRemap {
  table: string
  from: string
  to: string
}

export interface PushResult {
  errors: string[]
  remaps: IdRemap[]
}

export interface DeletePushResult {
  succeeded: PendingDelete[]
  errors: string[]
}

function extractErrorMessage(e: any): string {
  if (!e) return 'неизвестная ошибка'
  if (typeof e === 'string') return e
  const parts: string[] = []
  if (e.code) parts.push(`код ${e.code}`)
  if (e.message) parts.push(String(e.message))
  if (e.details && typeof e.details === 'string' && e.details !== e.message) parts.push(e.details)
  if (!parts.length) {
    try { return JSON.stringify(e) } catch { return String(e) }
  }
  return parts.join(' — ')
}

export function formatSyncError(e: any): string {
  if (e instanceof Error && e.message) return e.message
  return extractErrorMessage(e)
}

function errorCode(e: any): string {
  return String(e?.code || '')
}

function isConflictOrRls(e: any): boolean {
  const code = errorCode(e)
  if (code === '23505' || code === '42501') return true
  const m = String(e?.message || '')
  return /duplicate key|row-level security/i.test(m)
}

function tsOf(x?: { updatedAt?: string; createdAt?: string } | null): number {
  if (!x) return 0
  return Date.parse(x.updatedAt || x.createdAt || '') || 0
}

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
  return { id: t.id, user_id: userId, title: t.title, notes: t.notes || '', date: t.date, time: t.time || null, priority: t.priority || 'medium', status: t.status || 'todo', project: t.project || 'Личное', repeat: t.repeat || { type: 'none' }, remind_minutes: t.remindMinutes ?? null, reminder_sent: !!t.reminderSent, created_at: t.createdAt || t.updatedAt, updated_at: t.updatedAt || t.createdAt }
}
function rowToTx(r: any): Transaction {
  return { id: r.id, type: r.type, amount: Number(r.amount), category: r.category || '', account: r.account || '', date: r.date, note: r.note || '', createdAt: r.created_at, updatedAt: r.updated_at }
}
function txToRow(t: Transaction, userId: string) {
  return { id: t.id, user_id: userId, type: t.type, amount: t.amount, category: t.category || '', account: t.account || '', date: t.date, note: t.note || '', created_at: t.createdAt, updated_at: t.updatedAt || t.createdAt }
}
function rowToDiary(r: any): DiaryEntry {
  return { id: r.id, date: r.date, title: r.title || '', text: r.text || '', mood: r.mood || 3, tags: Array.isArray(r.tags) ? r.tags : [], photos: Array.isArray(r.photos) ? r.photos : [], createdAt: r.created_at, updatedAt: r.updated_at }
}
function diaryToRow(d: DiaryEntry, userId: string) {
  return { id: d.id, user_id: userId, date: d.date, title: d.title || '', text: d.text || '', mood: d.mood || 3, tags: Array.isArray(d.tags) ? d.tags : [], photos: Array.isArray(d.photos) ? d.photos : [], created_at: d.createdAt, updated_at: d.updatedAt || d.createdAt }
}
function rowToHabit(r: any): Habit {
  return { id: r.id, name: r.name || '', color: r.color || '#4f7cff', archived: !!r.archived, targetPerWeek: r.target_per_week || 7, createdAt: r.created_at }
}
function habitToRow(h: Habit, userId: string) {
  return { id: h.id, user_id: userId, name: h.name, color: h.color || '#4f7cff', archived: !!h.archived, target_per_week: h.targetPerWeek || 7, created_at: h.createdAt }
}
function rowToLog(r: any): HabitLog { return { habitId: r.habit_id, date: r.date, done: !!r.done } }
function logToRow(l: HabitLog, userId: string) { return { user_id: userId, habit_id: l.habitId, date: l.date, done: l.done } }

function rowToRecurring(r: any): RecurringTx { return { id: r.id, type: r.type, amount: Number(r.amount), category: r.category || '', account: r.account || '', note: r.note || '', dayOfMonth: r.day_of_month || 1, createdAt: r.created_at } }
function recurringToRow(r: RecurringTx, userId: string) { return { id: r.id, user_id: userId, type: r.type, amount: r.amount, category: r.category || '', account: r.account || '', note: r.note || '', day_of_month: r.dayOfMonth || 1, created_at: r.createdAt } }
function rowToBudget(r: any): Budget { return { category: r.category, limit: Number(r.month_limit ?? r.limit ?? 0) } }
function budgetToRow(b: Budget, userId: string) { return { user_id: userId, category: b.category, month_limit: b.limit } }
function rowToSavings(r: any): SavingsGoal { return { id: r.id, name: r.name, target: Number(r.target), saved: Number(r.saved), color: r.color || '#4f7cff', createdAt: r.created_at } }
function savingsToRow(s: SavingsGoal, userId: string) { return { id: s.id, user_id: userId, name: s.name, target: s.target, saved: s.saved, color: s.color || '#4f7cff', created_at: s.createdAt } }
function rowToGoal(r: any): Goal { return { id: r.id, title: r.title, description: r.description || '', deadline: r.deadline || undefined, progress: Number(r.progress) || 0, status: r.status || 'active', createdAt: r.created_at } }
function goalToRow(g: Goal, userId: string) { return { id: g.id, user_id: userId, title: g.title, description: g.description || '', deadline: g.deadline || null, progress: g.progress || 0, status: g.status || 'active', created_at: g.createdAt } }

function mergeWidgetOrder(a: WidgetKey[] = [], b: WidgetKey[] = []): WidgetKey[] {
  const all = defaultSettings.widgetOrder
  const order = [...new Set([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])].filter(k => all.includes(k)))]
  return [...order, ...all.filter(k => !order.includes(k))]
}

function mergeNumericMap(a: Record<string, number> = {}, b: Record<string, number> = {}, limit = 2000): Record<string, number> {
  const out: Record<string, number> = { ...a }
  for (const [k, v] of Object.entries(b || {})) {
    const n = Number(v) || 0
    if (n > (out[k] || 0)) out[k] = n
  }
  const entries = Object.entries(out).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).slice(0, limit)
  return Object.fromEntries(entries)
}

function isTombstoned(tombstones: Record<string, number>, table: string, id: string, item?: { updatedAt?: string; createdAt?: string }): boolean {
  const ts = tombstones[`${table}:${id}`]
  if (!ts) return false
  const itemTs = tsOf(item) || 0
  // tombstone wins if it is at least as recent as item creation/update (with 1s tolerance for clock skew on same second)
  return ts + 1000 >= itemTs
}

function pickNewer<T>(l: T, r: T | undefined, lt: number, rt: number): T {
  if (!r) return l
  if (lt > rt) return l
  if (rt > lt) return r
  // Equal timestamps: prefer canonical server copy unless local has an explicit unsynced edit timestamp.
  return lt > 0 && rt === 0 ? l : r
}

export function applyIdRemaps(data: AppData, remaps: IdRemap[]): AppData {
  if (!remaps.length) return data
  const byTable = new Map<string, Map<string, string>>()
  for (const r of remaps) {
    if (!byTable.has(r.table)) byTable.set(r.table, new Map())
    byTable.get(r.table)!.set(r.from, r.to)
  }
  const mapIn = (table: string, id: string) => byTable.get(table)?.get(id) || id
  const habitsMap = byTable.get('habits')
  return {
    ...data,
    tasks: data.tasks.map(t => ({ ...t, id: mapIn('tasks', t.id) })),
    transactions: data.transactions.map(t => ({ ...t, id: mapIn('transactions', t.id) })),
    diary: data.diary.map(d => ({ ...d, id: mapIn('diary_entries', d.id) })),
    habits: data.habits.map(h => ({ ...h, id: mapIn('habits', h.id) })),
    habitLogs: data.habitLogs.map(l => habitsMap?.get(l.habitId) ? { ...l, habitId: mapIn('habits', l.habitId) } : l),
    recurringTx: data.recurringTx.map(r => ({ ...r, id: mapIn('recurring_tx', r.id) })),
    savingsGoals: data.savingsGoals.map(s => ({ ...s, id: mapIn('savings_goals', s.id) })),
    goals: data.goals.map(g => ({ ...g, id: mapIn('goals', g.id) })),
  }
}

export function mergeData(local: AppData, remote: Partial<AppData>): AppData {
  const hasRemoteSettings = remote.settings && Object.keys(remote.settings).length > 0
  const tombstones = mergeNumericMap(local.settings.tombstones || {}, (remote.settings as any)?.tombstones || {}, 500)
  const localM = local.settings.itemModifiedAt || {}
  const remoteM = (remote.settings as any)?.itemModifiedAt || {}
  const itemModifiedAt = mergeNumericMap(localM, remoteM, 3000)

  const savingsRate = Math.max(0, Math.min(100, Number((remote.settings as any)?.savingsRate ?? local.settings.savingsRate ?? defaultSettings.savingsRate) || 0))

  const mKey = (table: string, id: string) => `${table}|${id}`

  const mergeTimed = <T extends { id: string; updatedAt?: string; createdAt?: string }>(table: string, localItems: T[], remoteItems: T[]) => {
    const map = new Map<string, { item: T; fromRemote: boolean }>()
    for (const r of remoteItems) map.set(r.id, { item: r, fromRemote: true })
    for (const l of localItems) {
      const found = map.get(l.id)
      const item = found
        ? pickNewer(l, found.item, localM[mKey(table, l.id)] !== undefined ? localM[mKey(table, l.id)] : tsOf(l), remoteM[mKey(table, l.id)] !== undefined ? remoteM[mKey(table, l.id)] : tsOf(found.item))
        : l
      map.set(l.id, { item, fromRemote: false })
    }
    return [...map.values()].map(v => v.item).filter(i => !isTombstoned(tombstones, table, i.id, i))
  }

  const mergeKeyed = <T,>(table: string, localItems: T[], remoteItems: T[], keyFn: (x: T) => string, fallbackTs?: (x: T) => number) => {
    const map = new Map<string, T>()
    for (const r of remoteItems) map.set(keyFn(r), r)
    for (const l of localItems) {
      const k = keyFn(l)
      const r = map.get(k)
      const mk = mKey(table, k)
      const item = r !== undefined
        ? pickNewer(l, r, localM[mk] !== undefined ? localM[mk] : (fallbackTs ? fallbackTs(l) : 0), remoteM[mk] !== undefined ? remoteM[mk] : (fallbackTs ? fallbackTs(r) : 0))
        : l
      map.set(k, item)
    }
    return [...map.entries()]
      .filter(([k]) => !isTombstoned(tombstones, table, k))
      .map(([, v]) => v)
  }
  const habits = mergeKeyed('habits', local.habits, remote.habits || [], h => h.id, h => Date.parse(h.createdAt || '') || 0)
    .filter(h => !isTombstoned(tombstones, 'habits', h.id, h))
  const habitIds = new Set(habits.map(h => h.id))

  const logsMap = new Map<string, HabitLog>()
  // group by key and pick winner using local/remote itemModifiedAt
  const localLogMap = new Map(local.habitLogs.map(l => [`${l.habitId}|${l.date}`, l] as const))
  const remoteLogMap = new Map((remote.habitLogs || []).map(l => [`${l.habitId}|${l.date}`, l] as const))
  for (const key of new Set([...localLogMap.keys(), ...remoteLogMap.keys()])) {
    const l = localLogMap.get(key)
    const r = remoteLogMap.get(key)
    const habitId = (l || r)!.habitId
    const mk = mKey('habit_logs', key)
    const lt = localM[mk] || 0
    const rt = remoteM[mk] || 0
    const chosen = (l && r) ? pickNewer(l, r, lt, rt) : (l || r)!
    const isDeleted = tombstones[`habit_logs:${key}`] && tombstones[`habit_logs:${key}`] >= Math.max(lt, rt)
    if (!isDeleted && habitIds.has(habitId)) logsMap.set(key, chosen)
  }

  const budgets = mergeKeyed('budgets', local.budgets, remote.budgets || [], b => b.category)
    .filter(b => !isTombstoned(tombstones, 'budgets', b.category))

  const merged: AppData = {
    tasks: mergeTimed('tasks', local.tasks, remote.tasks || []),
    transactions: mergeTimed('transactions', local.transactions, remote.transactions || []),
    diary: mergeTimed('diary_entries', local.diary, remote.diary || []),
    habits,
    habitLogs: [...logsMap.values()],
    recurringTx: mergeKeyed('recurring_tx', local.recurringTx, remote.recurringTx || [], r => r.id, r => Date.parse(r.createdAt || '') || 0),
    budgets,
    savingsGoals: mergeKeyed('savings_goals', local.savingsGoals, remote.savingsGoals || [], s => s.id, s => Date.parse(s.createdAt || '') || 0),
    goals: mergeKeyed('goals', local.goals, remote.goals || [], g => g.id, g => Date.parse(g.createdAt || '') || 0),
    settings: hasRemoteSettings
      ? {
          ...defaultSettings, ...local.settings, ...remote.settings,
          widgets: { ...defaultSettings.widgets, ...(local.settings.widgets || {}), ...(remote.settings?.widgets || {}) },
          widgetSizes: { ...defaultSettings.widgetSizes, ...(local.settings.widgetSizes || {}), ...(remote.settings?.widgetSizes || {}) },
          widgetOrder: mergeWidgetOrder(local.settings.widgetOrder, remote.settings?.widgetOrder),
          activeDashboard: remote.settings?.activeDashboard || local.settings.activeDashboard || defaultSettings.activeDashboard,
          savingsRate,
          tombstones,
          itemModifiedAt,
        }
      : { ...defaultSettings, ...local.settings, savingsRate, tombstones, itemModifiedAt },
  }
  return merged
}

export async function pushDeletes(userId: string, items: PendingDelete[]): Promise<DeletePushResult> {
  if (!supabase) return { succeeded: [], errors: [] }
  const succeeded: PendingDelete[] = []
  const errors: string[] = []
  for (const d of items) {
    try {
      const q = d.table === 'budgets'
        ? supabase.from('budgets').delete().eq('user_id', userId).eq('category', d.category || '')
        : supabase.from(d.table).delete().eq('user_id', userId).eq('id', d.id || '')
      const { error } = await q
      if (error) errors.push(`удаление ${d.table}: ${extractErrorMessage(error)}`)
      else succeeded.push(d)
    } catch (e: any) {
      errors.push(`удаление ${d.table}: ${extractErrorMessage(e)}`)
    }
  }
  return { succeeded, errors }
}

function chunkRows<T>(rows: T[], maxChars = 900_000): T[][] {
  const chunks: T[][] = []
  let cur: T[] = []
  let size = 0
  for (const r of rows) {
    const s = JSON.stringify(r).length
    if (cur.length && size + s > maxChars) { chunks.push(cur); cur = []; size = 0 }
    cur.push(r)
    size += s
  }
  if (cur.length) chunks.push(cur)
  return chunks
}

async function runUpsert(table: string, rows: any[], onConflict: string): Promise<any | null> {
  try {
    const { error } = await supabase!.from(table).upsert(rows, { onConflict })
    return error || null
  } catch (e: any) {
    return e
  }
}

async function pushIdTable(
  table: string,
  label: string,
  rows: any[],
  errors: string[],
  remaps: IdRemap[],
): Promise<void> {
  if (!supabase || !rows.length) return
  for (const chunk of chunkRows(rows)) {
    const err = await runUpsert(table, chunk, 'id')
    if (!err) continue
    if (isConflictOrRls(err)) {
      // Per-row fallback: isolates foreign-owned IDs (from a previous account on this device)
      // and remaps only the colliding IDs instead of failing the entire sync forever.
      for (const row of chunk) {
        let singleErr = await runUpsert(table, [row], 'id')
        if (singleErr && isConflictOrRls(singleErr)) {
          const oldId = row.id
          const newId = uid()
          const retryRow = { ...row, id: newId }
          if ('updated_at' in retryRow) retryRow.updated_at = new Date().toISOString()
          const retryErr = await runUpsert(table, [retryRow], 'id')
          if (!retryErr) {
            remaps.push({ table, from: oldId, to: newId })
            continue
          }
          singleErr = retryErr
        }
        if (singleErr) {
          const extra = errorCode(singleErr) === '42501'
            ? ' [нет прав RLS на запись — проверьте политики таблицы в Supabase]'
            : ''
          errors.push(`${label}: ${extractErrorMessage(singleErr)}${extra}`)
        }
      }
      continue
    }
    const extra = /413|payload too large|too large/i.test(extractErrorMessage(err))
      ? ' [слишком большой объём данных — уменьшите размер фото в дневнике]'
      : ''
    errors.push(`${label}: ${extractErrorMessage(err)}${extra}`)
  }
}

async function pushPlainTable(
  table: string,
  label: string,
  rows: any[],
  onConflict: string,
  errors: string[],
): Promise<void> {
  if (!supabase || !rows.length) return
  for (const chunk of chunkRows(rows)) {
    const err = await runUpsert(table, chunk, onConflict)
    if (err) {
      const extra = errorCode(err) === '42501'
        ? ' [нет прав RLS на запись — проверьте политики таблицы в Supabase]'
        : ''
      errors.push(`${label}: ${extractErrorMessage(err)}${extra}`)
    }
  }
}

export async function pushAll(userId: string, data: AppData): Promise<PushResult> {
  const result: PushResult = { errors: [], remaps: [] }
  if (!supabase) return result

  // Clean orphan habit logs (habit may have been deleted) and deduplicate by PK to avoid self-conflicts
  const habitIds = new Set(data.habits.map(h => h.id))
  const logMap = new Map<string, HabitLog>()
  for (const l of data.habitLogs) {
    if (habitIds.has(l.habitId)) logMap.set(`${l.habitId}|${l.date}`, l)
  }
  const logs = [...logMap.values()]

  await Promise.all([
    pushIdTable('tasks', 'tasks (задачи)', data.tasks.map(t => taskToRow(t, userId)), result.errors, result.remaps),
    pushIdTable('transactions', 'transactions (транзакции)', data.transactions.map(t => txToRow(t, userId)), result.errors, result.remaps),
    pushIdTable('diary_entries', 'diary_entries (дневник)', data.diary.map(d => diaryToRow(d, userId)), result.errors, result.remaps),
    pushIdTable('habits', 'habits (привычки)', data.habits.map(h => habitToRow(h, userId)), result.errors, result.remaps),
    pushIdTable('recurring_tx', 'recurring_tx (регулярные платежи)', data.recurringTx.map(r => recurringToRow(r, userId)), result.errors, result.remaps),
    pushIdTable('savings_goals', 'savings_goals (копилки)', data.savingsGoals.map(s => savingsToRow(s, userId)), result.errors, result.remaps),
    pushIdTable('goals', 'goals (цели)', data.goals.map(g => goalToRow(g, userId)), result.errors, result.remaps),
    pushPlainTable('budgets', 'budgets (бюджеты)', data.budgets.map(b => budgetToRow(b, userId)), 'user_id,category', result.errors),
  ])

  // NOTE: habit_logs are upserted directly without wiping the whole table first.
  await pushPlainTable('habit_logs', 'habit_logs (отметки привычек)', logs.map(l => logToRow(l, userId)), 'user_id,habit_id,date', result.errors)

  // Profiles carries settings + tombstones + itemModifiedAt; its errors must NOT be swallowed.
  await pushPlainTable(
    'profiles',
    'profiles (настройки/профиль)',
    [{ id: userId, name: data.settings.userName || '', settings: { ...data.settings, itemModifiedAt: mergeNumericMap(data.settings.itemModifiedAt || {}, {}, 3000) }, updated_at: new Date().toISOString() }],
    'id',
    result.errors,
  )

  return result
}

export async function pullRemote(userId: string): Promise<Partial<AppData>> {
  if (!supabase) return {}
  const queries: [string, PromiseLike<any>][] = [
    ['tasks', supabase.from('tasks').select('*').eq('user_id', userId)],
    ['transactions', supabase.from('transactions').select('*').eq('user_id', userId)],
    ['diary_entries', supabase.from('diary_entries').select('*').eq('user_id', userId)],
    ['habits', supabase.from('habits').select('*').eq('user_id', userId)],
    ['habit_logs', supabase.from('habit_logs').select('*').eq('user_id', userId)],
    ['recurring_tx', supabase.from('recurring_tx').select('*').eq('user_id', userId)],
    ['budgets', supabase.from('budgets').select('*').eq('user_id', userId)],
    ['savings_goals', supabase.from('savings_goals').select('*').eq('user_id', userId)],
    ['goals', supabase.from('goals').select('*').eq('user_id', userId)],
    ['profiles', supabase.from('profiles').select('*').eq('id', userId).maybeSingle()],
  ]
  const results = await Promise.all(queries.map(async ([label, q]) => {
    try {
      const r: any = await q
      return { label, data: r?.data, error: r?.error || null }
    } catch (e: any) {
      return { label, data: null, error: e }
    }
  }))
  const failed = results.filter(r => r.error)
  if (failed.length) {
    const msg = failed
      .map(f => `${f.label}: ${extractErrorMessage(f.error)}${errorCode(f.error) === '42501' ? ' [проверьте RLS-политики в Supabase]' : ''}`)
      .join('\n')
    throw new Error(msg)
  }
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
