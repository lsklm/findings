import type { Finding } from '../shared/findings.ts'

const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Tallinn', year: 'numeric', month: '2-digit', day: '2-digit',
})

export function observedDay(value: string | null): string | null {
  if (!value || !Number.isFinite(Date.parse(value))) return null
  const parts = dayFormatter.formatToParts(new Date(value))
  const part = (type: string) => parts.find((item) => item.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function timelineDays(records: Finding[], type: string) {
  const counts = new Map<string, number>()
  const days: string[] = []
  let undated = 0
  for (const record of records) {
    const day = observedDay(record.observedAt)
    if (day) days.push(day)
    if (type && record.type !== type) continue
    if (day) counts.set(day, (counts.get(day) ?? 0) + 1)
    else undated++
  }
  days.sort()
  const bins: { day: string; count: number }[] = []
  if (days.length) {
    const last = Date.parse(`${days[days.length - 1]}T00:00:00Z`)
    for (let time = Date.parse(`${days[0]}T00:00:00Z`); time <= last; time += 86400000) {
      const day = new Date(time).toISOString().slice(0, 10)
      bins.push({ day, count: counts.get(day) ?? 0 })
    }
  }
  return { bins, undated }
}
