import { AppData } from '../types'
import { endOfMonth, todayISO } from './date'

export interface SafeSpendResult {
  income: number
  spent: number
  planned: number
  upcoming: number
  savings: number
  available: number
  daily: number
  daysLeft: number
  budgetDetails: { category: string; limit: number; spent: number; left: number }[]
  hasPlan: boolean
}

function shiftMonth(month: string, delta: number): string {
  const d = new Date(`${month}-01T00:00:00`)
  d.setMonth(d.getMonth() + delta)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function sum(values: number[]): number {
  return values.reduce((s, v) => s + v, 0)
}

/**
 * Conservative "safe to spend" calculation:
 * income received - already spent - planned expenses - upcoming regular payments - savings share.
 * Planned expenses = monthly budgets + average of categories without a budget over previous 3 months.
 */
export function calculateSafeToSpend(data: AppData, month: string, savePercent: number): SafeSpendResult {
  const today = todayISO()
  const isCurrentMonth = today.startsWith(month)
  const dayOfMonth = isCurrentMonth ? Number(today.slice(8, 10)) : 0
  const daysInMonth = Number(endOfMonth(`${month}-01`).slice(8, 10))
  const daysLeft = isCurrentMonth ? Math.max(1, daysInMonth - dayOfMonth + 1) : daysInMonth

  const monthTxs = data.transactions.filter(t => t.date.startsWith(month))
  const income = sum(monthTxs.filter(t => t.type === 'income').map(t => t.amount))
  const spent = sum(monthTxs.filter(t => t.type === 'expense').map(t => t.amount))

  const budgetDetails = data.budgets.map(b => {
    const spentCategory = sum(monthTxs.filter(t => t.type === 'expense' && t.category === b.category).map(t => t.amount))
    return { category: b.category, limit: b.limit, spent: spentCategory, left: Math.max(0, b.limit - spentCategory) }
  })
  const budgetedCats = new Set(data.budgets.map(b => b.category))

  const historyMonths = [1, 2, 3].map(i => shiftMonth(month, -i))
  const history = data.transactions.filter(t => historyMonths.includes(t.date.slice(0, 7)) && t.type === 'expense')
  const avgByCat = new Map<string, number>()
  for (const t of history) avgByCat.set(t.category || 'Другое', (avgByCat.get(t.category || 'Другое') || 0) + t.amount / historyMonths.length)
  const unbudgetedAvg = sum([...avgByCat.entries()].filter(([cat]) => !budgetedCats.has(cat)).map(([, v]) => v))
  const planned = sum(data.budgets.map(b => b.limit)) + unbudgetedAvg

  const upcoming = isCurrentMonth
    ? sum(data.recurringTx
        .filter(r => r.type === 'expense' && r.dayOfMonth > dayOfMonth && !budgetedCats.has(r.category))
        .filter(r => !monthTxs.some(t => t.type === 'expense' && t.category === r.category && t.account === r.account && Math.abs(t.amount - r.amount) < 0.01))
        .map(r => r.amount))
    : 0

  const rate = Math.max(0, Math.min(100, savePercent))
  const savings = income * rate / 100
  const available = income - spent - planned - upcoming - savings
  const daily = available > 0 ? available / daysLeft : available

  return {
    income,
    spent,
    planned,
    upcoming,
    savings,
    available,
    daily,
    daysLeft,
    budgetDetails,
    hasPlan: data.budgets.length > 0 || history.length > 0,
  }
}
