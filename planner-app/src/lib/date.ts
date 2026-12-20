export function todayISO(): string {
  return toISO(new Date())
}

export function toISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return toISO(d)
}

export function startOfWeek(iso: string, weekStartsOn: 0 | 1): string {
  const d = new Date(iso + 'T00:00:00')
  const day = d.getDay() // 0 Sun
  const diff = weekStartsOn === 1 ? (day === 0 ? -6 : 1 - day) : -day
  d.setDate(d.getDate() + diff)
  return toISO(d)
}

export function endOfWeek(iso: string, weekStartsOn: 0 | 1): string {
  return addDays(startOfWeek(iso, weekStartsOn), 6)
}

export function startOfMonth(iso: string): string {
  return iso.slice(0, 7) + '-01'
}

export function endOfMonth(iso: string): string {
  const d = new Date(iso + 'T00:00:00')
  d.setMonth(d.getMonth() + 1, 0)
  return toISO(d)
}

export function formatDate(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function formatShort(iso: string): string {
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}

export function weekdayName(iso: string): string {
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('ru-RU', { weekday: 'long' })
}

export function monthLabel(iso: string): string {
  const d = new Date(iso + 'T00:00:00')
  const s = d.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

export function nowISO(): string {
  return new Date().toISOString()
}

export function daysInRange(from: string, to: string): string[] {
  const res: string[] = []
  let cur = from
  while (cur <= to) {
    res.push(cur)
    cur = addDays(cur, 1)
  }
  return res
}
