const estonianDateTime = new Intl.DateTimeFormat('et-EE', {
  timeZone: 'Europe/Tallinn',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

/** Display ISO timestamps and Unix milliseconds in Estonian local time. */
export function formatObservedAt(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value !== 'string' && typeof value !== 'number') return 'Invalid date'

  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return 'Invalid date'

  return estonianDateTime.format(date)
}
