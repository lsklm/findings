export type Finding = Record<string, unknown> & {
  id: string
  caseIds: string[]
  entity: string
  type: string
  sourceUrl: string
  observedAt: string | null
  notes: string
  original: Record<string, unknown>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requiredString(record: Record<string, unknown>, key: string, index: number): string {
  if (typeof record[key] !== 'string') {
    throw new Error(`Finding at index ${index}: ${key} must be a string.`)
  }
  return record[key]
}

export function normalizeFindings(data: unknown): Finding[] {
  const records = isRecord(data) ? data.findings : data
  if (!Array.isArray(records)) throw new Error('Expected an array or a findings array.')

  return records.map((record: unknown, index) => {
    if (!isRecord(record)) throw new Error(`Finding at index ${index} must be an object.`)
    const rawCases = record.caseId == null ? [] : Array.isArray(record.caseId) ? record.caseId : [record.caseId]
    if (rawCases.some((value) => typeof value !== 'string')) {
      throw new Error(`Finding at index ${index}: caseId must contain strings.`)
    }
    if (record.notes != null && typeof record.notes !== 'string') {
      throw new Error(`Finding at index ${index}: notes must be a string or null.`)
    }
    const type = requiredString(record, 'type', index).trim().toLowerCase()
    const rawDate = record.observedAt
    const date = typeof rawDate === 'number' || typeof rawDate === 'string'
      ? new Date(rawDate)
      : null

    return {
      id: requiredString(record, 'id', index),
      caseIds: rawCases.map((value: string) => value.trim()).filter(Boolean),
      entity: requiredString(record, 'entity', index).trim(),
      type: type === 'ipv4' ? 'ip' : type,
      sourceUrl: requiredString(record, 'sourceUrl', index),
      observedAt: date && Number.isFinite(date.getTime()) ? date.toISOString() : null,
      notes: typeof record.notes === 'string' ? record.notes : '',
      original: { ...record },
    }
  })
}

export type FindingLookup =
  | { status: 'found'; finding: Finding }
  | { status: 'not_found' }
  | { status: 'ambiguous'; findings: Finding[] }

export function getFindingById(findings: Finding[], id: string): FindingLookup {
  const matches = findings.filter((finding) => finding.id === id)
  if (matches.length === 0) return { status: 'not_found' }
  if (matches.length > 1) return { status: 'ambiguous', findings: matches }
  return { status: 'found', finding: matches[0] }
}
