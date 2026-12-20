import { addDays, toISO } from './date'
import { RepeatRule, Task } from '../types'

export function nextDate(date: string, rule: RepeatRule): string | null {
  if (rule.type === 'none') return null
  if (rule.type === 'daily') return addDays(date, Math.max(1, rule.every))
  if (rule.type === 'weekly') {
    if (rule.days && rule.days.length) {
      const d = new Date(date + 'T00:00:00')
      const cur = d.getDay()
      const sorted = [...rule.days].sort((a,b)=>a-b)
      const next = sorted.find(x => x > cur) ?? sorted[0]
      if (next === undefined) return null
      let diff = (next - cur + 7) % 7
      if (diff === 0) diff = 7
      return addDays(date, diff)
    }
    return addDays(date, 7 * Math.max(1, rule.every))
  }
  if (rule.type === 'monthly') {
    const d = new Date(date + 'T00:00:00')
    d.setMonth(d.getMonth() + Math.max(1, rule.every))
    return toISO(d)
  }
  return null
}

export function shouldGenerateNext(task: Task, dateToday: string): boolean {
  if (task.repeat.type === 'none') return false
  if (task.date > dateToday) return false
  return true
}

export function generateNextTask(task: Task, today: string): Omit<Task, 'id'|'createdAt'|'updatedAt'> | null {
  const nd = nextDate(task.date, task.repeat)
  if (!nd) return null
  return {
    title: task.title,
    notes: task.notes,
    date: nd,
    time: task.time,
    priority: task.priority,
    status: 'todo',
    project: task.project,
    repeat: task.repeat,
    remindMinutes: task.remindMinutes,
    reminderSent: false,
  }
}

export function describeRepeat(rule: RepeatRule): string {
  if (rule.type === 'none') return ''
  if (rule.type === 'daily') return rule.every === 1 ? 'Каждый день' : `Каждые ${rule.every} дн.`
  if (rule.type === 'weekly') return rule.every === 1 ? 'Каждую неделю' : `Каждые ${rule.every} нед.`
  if (rule.type === 'monthly') return rule.every === 1 ? 'Каждый месяц' : `Каждые ${rule.every} мес.`
  return ''
}
