/** Match the complete query in any searchable field, ignoring case. */
export function matchesFinding(finding: Record<string, unknown>, query: string): boolean {
  const normalizedQuery = query.trim().normalize('NFC').toLocaleLowerCase('et')
  if (!normalizedQuery) return true

  const caseIds = Array.isArray(finding.caseIds) ? finding.caseIds : [finding.caseIds]

  return [finding.id, finding.entity, finding.notes, ...caseIds].some((value) =>
    typeof value === 'string'
      && value.normalize('NFC').toLocaleLowerCase('et').includes(normalizedQuery),
  )
}
