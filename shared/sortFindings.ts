export type FindingSort = {
  column: string
  direction: 'ascending' | 'descending'
}

const collator = new Intl.Collator('et', { numeric: true, sensitivity: 'base' })

function sortValue(value: unknown, column: string): string | number | null {
  if (value === null || value === undefined || value === '') return null
  if (column === 'observedAt') {
    if (typeof value !== 'string' && typeof value !== 'number') return null
    const timestamp = new Date(value).getTime()
    return Number.isFinite(timestamp) ? timestamp : null
  }
  if (column === 'caseIds' && Array.isArray(value)) return value.join(', ')
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

export function compareFindings(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
  sort: FindingSort,
): number {
  const left = sortValue(a[sort.column], sort.column)
  const right = sortValue(b[sort.column], sort.column)
  // Keep missing or invalid values last in either direction.
  if (left === null) return right === null ? 0 : 1
  if (right === null) return -1
  const comparison = typeof left === 'number' && typeof right === 'number'
    ? left - right
    : collator.compare(String(left), String(right))
  return sort.direction === 'ascending' ? comparison : -comparison
}
