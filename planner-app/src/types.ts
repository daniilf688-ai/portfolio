export type ID = string

export type Priority = 'low' | 'medium' | 'high'
export type TaskStatus = 'todo' | 'in_progress' | 'done'

export type RepeatRule =
  | { type: 'none' }
  | { type: 'daily'; every: number }
  | { type: 'weekly'; every: number; days?: number[] }
  | { type: 'monthly'; every: number }

export interface Task {
  id: ID
  title: string
  notes: string
  date: string // YYYY-MM-DD
  time?: string // HH:mm
  priority: Priority
  status: TaskStatus
  project: string
  repeat: RepeatRule
  remindMinutes?: number // 0 = at time, 5/10/15/30/60...
  reminderSent?: boolean
  createdAt: string
  updatedAt: string
}

export type TxType = 'income' | 'expense'

export interface Transaction {
  id: ID
  type: TxType
  amount: number
  category: string
  account: string
  date: string // YYYY-MM-DD
  note: string
  createdAt: string
  updatedAt: string
}

export interface RecurringTx {
  id: ID
  type: TxType
  amount: number
  category: string
  account: string
  note: string
  dayOfMonth: number // 1-28
  createdAt: string
}

export interface Budget {
  category: string
  limit: number
}

export interface SavingsGoal {
  id: ID
  name: string
  target: number
  saved: number
  color: string
  createdAt: string
}

export interface DiaryEntry {
  id: ID
  date: string // YYYY-MM-DD
  title: string
  text: string
  mood: number // 1-5
  tags: string[]
  photos: string[] // data URL (local) or public URL
  createdAt: string
  updatedAt: string
}

export interface Habit {
  id: ID
  name: string
  color: string
  archived: boolean
  targetPerWeek: number
  createdAt: string
}

export interface HabitLog {
  habitId: ID
  date: string // YYYY-MM-DD
  done: boolean
}

export interface Goal {
  id: ID
  title: string
  description: string
  deadline?: string
  progress: number // 0-100
  status: 'active' | 'completed'
  createdAt: string
}

export type ThemeMode = 'light' | 'dark' | 'system'
export type Accent = 'blue' | 'green' | 'violet' | 'orange' | 'rose' | 'teal'
export type Lang = 'ru' | 'en'
export type WidgetKey = 'tasks' | 'finance' | 'diary' | 'habits' | 'goals' | 'calendar'
export type WidgetSize = 's' | 'm' | 'l'
export type Dashboard = 'all' | 'morning' | 'work' | 'evening'

export interface Settings {
  theme: ThemeMode
  accent: Accent
  currency: string
  weekStartsOn: 0 | 1 // 0 Sun, 1 Mon
  userName: string
  lang: Lang
  widgets: Record<WidgetKey, boolean>
  widgetOrder: WidgetKey[]
  widgetSizes: Record<WidgetKey, WidgetSize>
  activeDashboard: Dashboard
  remindersEnabled: boolean
  dailyReviewTime?: string // HH:mm
  savingsRate: number // 0-100, доля дохода на накопления в помощнике
  tombstones?: Record<string, number>
  itemModifiedAt?: Record<string, number>
}

export interface AppData {
  tasks: Task[]
  transactions: Transaction[]
  recurringTx: RecurringTx[]
  budgets: Budget[]
  savingsGoals: SavingsGoal[]
  diary: DiaryEntry[]
  habits: Habit[]
  habitLogs: HabitLog[]
  goals: Goal[]
  settings: Settings
}

export const defaultSettings: Settings = {
  theme: 'system',
  accent: 'blue',
  currency: 'RUB',
  weekStartsOn: 1,
  userName: '',
  lang: 'ru',
  widgets: { tasks: true, finance: true, diary: true, habits: true, goals: true, calendar: true },
  widgetOrder: ['tasks', 'finance', 'diary', 'habits', 'goals', 'calendar'],
  widgetSizes: { tasks: 'm', finance: 'm', diary: 'm', habits: 'm', goals: 's', calendar: 'm' },
  activeDashboard: 'all',
  remindersEnabled: true,
  dailyReviewTime: '21:00',
  savingsRate: 20,
}

export const emptyData: AppData = {
  tasks: [],
  transactions: [],
  recurringTx: [],
  budgets: [],
  savingsGoals: [],
  diary: [],
  habits: [],
  habitLogs: [],
  goals: [],
  settings: defaultSettings,
}
