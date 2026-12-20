import { AppData, emptyData, defaultSettings, WidgetKey, Dashboard } from '../types'

const BASE_KEY = 'planner-app-v1'
const ALL_WIDGET_KEYS: WidgetKey[] = defaultSettings.widgetOrder
const ALL_DASHBOARDS: Dashboard[] = ['all', 'morning', 'work', 'evening']

export function storageKey(userId?: string | null): string {
  return userId ? `${BASE_KEY}:user:${userId}` : BASE_KEY
}

export function loadData(userId?: string | null): AppData {
  try {
    const key = storageKey(userId)
    let raw = localStorage.getItem(key)
    if (!raw && userId) raw = localStorage.getItem(BASE_KEY)
    if (!raw) return clone(emptyData)
    return normalize(JSON.parse(raw))
  } catch {
    return clone(emptyData)
  }
}

export function saveData(data: AppData, userId?: string | null): void {
  localStorage.setItem(storageKey(userId), JSON.stringify(data))
}

export function clearData(userId?: string | null): void {
  localStorage.removeItem(storageKey(userId))
}

export function exportData(data: AppData): string {
  return JSON.stringify(data, null, 2)
}

export function importData(json: string): AppData {
  const parsed = JSON.parse(json)
  if (!parsed || typeof parsed !== 'object') throw new Error('Некорректный файл')
  return normalize(parsed)
}

function normalize(parsed: any): AppData {
  const base = clone(emptyData)
  return {
    ...base,
    ...parsed,
    settings: {
      ...defaultSettings,
      ...(parsed.settings || {}),
      widgets: { ...defaultSettings.widgets, ...(parsed.settings?.widgets || {}) },
      widgetOrder: (() => {
        const saved = Array.isArray(parsed.settings?.widgetOrder)
          ? (parsed.settings.widgetOrder as any[]).filter((k): k is WidgetKey => ALL_WIDGET_KEYS.includes(k))
          : []
        const missing = ALL_WIDGET_KEYS.filter(k => !saved.includes(k))
        return [...saved, ...missing]
      })(),
      widgetSizes: { ...defaultSettings.widgetSizes, ...(parsed.settings?.widgetSizes || {}) },
      activeDashboard: ALL_DASHBOARDS.includes(parsed.settings?.activeDashboard) ? parsed.settings.activeDashboard : defaultSettings.activeDashboard,
      savingsRate: (() => {
        const v = Number(parsed.settings?.savingsRate)
        return Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : defaultSettings.savingsRate
      })(),
    },
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks.map((t: any) => ({ repeat: { type: 'none' }, ...t })) : [],
    transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    recurringTx: Array.isArray(parsed.recurringTx) ? parsed.recurringTx : [],
    budgets: Array.isArray(parsed.budgets) ? parsed.budgets : [],
    savingsGoals: Array.isArray(parsed.savingsGoals) ? parsed.savingsGoals : [],
    diary: Array.isArray(parsed.diary) ? parsed.diary.map((d: any) => ({ photos: [], ...d })) : [],
    habits: Array.isArray(parsed.habits) ? parsed.habits.map((h: any) => ({ targetPerWeek: 7, ...h })) : [],
    habitLogs: Array.isArray(parsed.habitLogs) ? parsed.habitLogs : [],
    goals: Array.isArray(parsed.goals) ? parsed.goals : [],
  }
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v))
}
