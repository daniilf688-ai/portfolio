import { Capacitor, registerPlugin } from '@capacitor/core'
import type { AppData } from '../types'
import { calculateSafeToSpend } from './financeHelper'
import { addDays, todayISO } from './date'

export interface WidgetToggleAction {
  id: string
  done: boolean
}

interface PlannerWidgetsPlugin {
  update(options: { payload: string }): Promise<void>
  drainActions(): Promise<{ actions: WidgetToggleAction[] }>
  clear(): Promise<void>
}

const PlannerWidgets = registerPlugin<PlannerWidgetsPlugin>('PlannerWidgets')

function currencySymbol(currency: string): string {
  if (currency === 'RUB') return '₽'
  if (currency === 'USD') return '$'
  if (currency === 'EUR') return '€'
  if (currency === 'KZT') return '₸'
  return currency
}

/**
 * Builds compact snapshot for Android home-screen widgets.
 * Includes tasks up to tomorrow so after midnight native widgets roll over
 * to the new day's plan even if the app has not been opened yet.
 */
export function buildWidgetPayload(data: AppData): string {
  const today = todayISO()
  const tomorrow = addDays(today, 1)
  const month = today.slice(0, 7)

  const tasks = data.tasks
    .filter(t => t.date <= tomorrow && (t.status !== 'done' || t.date === today || t.date === tomorrow))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''))
    .slice(0, 200)
    .map(t => ({
      id: t.id,
      title: t.title,
      date: t.date,
      time: t.time || '',
      done: t.status === 'done',
      priority: t.priority,
    }))

  const helper = calculateSafeToSpend(data, month, data.settings.savingsRate)
  const monthTxs = data.transactions.filter(t => t.date.startsWith(month))
  const monthIncome = monthTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const monthExpense = monthTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)

  const payload = {
    v: 1,
    lang: data.settings.lang || 'ru',
    theme: data.settings.theme || 'system',
    currency: currencySymbol(data.settings.currency),
    finance: {
      available: Math.round(helper.available),
      income: Math.round(monthIncome),
      spent: Math.round(monthExpense),
      balance: Math.round(monthIncome - monthExpense),
      hasPlan: helper.hasPlan,
    },
    tasks,
  }

  return JSON.stringify(payload)
}

export async function pushWidgetsToNative(data: AppData): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    await PlannerWidgets.update({ payload: buildWidgetPayload(data) })
  } catch (e) {
    console.warn('Widget sync failed', e)
  }
}

export async function drainWidgetActions(): Promise<WidgetToggleAction[]> {
  if (!Capacitor.isNativePlatform()) return []
  try {
    const res = await PlannerWidgets.drainActions()
    return Array.isArray(res?.actions) ? res.actions : []
  } catch {
    return []
  }
}

export async function clearNativeWidgets(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    await PlannerWidgets.clear()
  } catch {
    // ignore
  }
}
