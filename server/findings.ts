import { getFindingById, type Finding } from '../shared/findings.ts'
import { matchesFinding } from '../shared/matchesFinding.ts'
import { compareFindings, type FindingSort } from '../shared/sortFindings.ts'

export const sortColumns = ['id', 'caseIds', 'entity', 'type', 'sourceUrl', 'observedAt', 'notes']
export type SearchOptions = {
  query?: string
  type?: string
  caseId?: string
  sort?: FindingSort
}

export function createFindingsService(records: Finding[]) {
  const availableTypes = [...new Set(records.map((finding) => finding.type))].sort()
  return {
    search({ query = '', type, caseId, sort = { column: 'observedAt', direction: 'descending' } }: SearchOptions = {}) {
      const findings = records.filter((finding) =>
        matchesFinding(finding, query)
        && (!type || finding.type === type)
        && (!caseId || finding.caseIds.includes(caseId)),
      ).sort((a, b) => compareFindings(a, b, sort))
      return { findings, total: findings.length, totalRecords: records.length, availableTypes }
    },
    get: (id: string) => getFindingById(records, id),
    listCases() {
      const counts = new Map<string, number>()
      for (const finding of records) {
        for (const id of new Set(finding.caseIds)) counts.set(id, (counts.get(id) ?? 0) + 1)
      }
      return [...counts].map(([id, findingCount]) => ({ id, findingCount }))
        .sort((a, b) => a.id.localeCompare(b.id, 'et', { numeric: true }))
    },
  }
}
