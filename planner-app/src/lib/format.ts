export function formatMoney(amount: number, currency: string): string {
  const sign = amount < 0 ? '-' : ''
  const abs = Math.abs(amount)
  const formatted = abs.toLocaleString('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
  const symbol = currency === 'RUB' ? '₽' : currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'KZT' ? '₸' : currency
  return `${sign}${formatted} ${symbol}`
}

export const moodEmoji: Record<number, string> = { 1: '😞', 2: '😕', 3: '😐', 4: '🙂', 5: '😄' }
export const moodLabel: Record<number, string> = { 1: 'Плохо', 2: 'Так себе', 3: 'Нормально', 4: 'Хорошо', 5: 'Отлично' }
