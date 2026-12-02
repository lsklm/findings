import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { loadFindings } from './loadFindings.ts'
import { getFindingById, normalizeFindings } from '../shared/findings.ts'
import { matchesFinding } from '../shared/matchesFinding.ts'

const raw = JSON.parse(await readFile(new URL('../data/findings.json', import.meta.url), 'utf8'))
const findings = await loadFindings()

test('normalizes all source records without modifying the original data', () => {
  assert.equal(findings.length, 1032)
  findings.forEach((finding, index) => {
    assert.deepEqual(finding.original, raw.findings[index])
    assert.equal(finding.entity, raw.findings[index].entity.trim())
    assert(Array.isArray(finding.caseIds))
    assert.equal(typeof finding.notes, 'string')
    assert.equal(finding.type, finding.type.trim().toLowerCase())
    assert.notEqual(finding.type, 'ipv4')
    assert.equal(finding.observedAt, new Date(raw.findings[index].observedAt).toISOString())
    assert(!('caseId' in finding))
  })
})

test('preserves both duplicates and reports ambiguous ID lookups', () => {
  for (const id of ['F-10578', 'F-10401']) {
    const result = getFindingById(findings, id)
    assert.equal(result.status, 'ambiguous')
    if (result.status === 'ambiguous') assert.equal(result.findings.length, 2)
  }
  assert.equal(getFindingById(findings, 'missing').status, 'not_found')
  assert.equal(getFindingById(findings, 'F-10327').status, 'found')
})

test('supports normalized array cases in search', () => {
  const finding = findings.find((item) => item.caseIds.length > 1)!
  assert.deepEqual(finding.caseIds, ['C-104', 'C-122'])
  assert(matchesFinding(finding, 'c-122'))
})

test('handles missing cases, null notes, invalid dates and type aliases', () => {
  const [finding] = normalizeFindings([{ ...raw.findings[0], caseId: null, notes: null, observedAt: 'invalid', type: ' IPv4 ', entity: ' example.test ' }])
  assert.deepEqual(finding.caseIds, [])
  assert.equal(finding.notes, '')
  assert.equal(finding.observedAt, null)
  assert.equal(finding.original.observedAt, 'invalid')
  assert.equal(finding.type, 'ip')
  assert.equal(finding.entity, 'example.test')
  assert(!matchesFinding(finding, 'null'))
})
