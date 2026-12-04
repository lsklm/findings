import assert from 'node:assert/strict'
import { test } from 'node:test'
import { observedDay, timelineDays } from '../src/timelineData.ts'
import { normalizeFindings } from '../shared/findings.ts'

test('timeline dates use Tallinn midnight and daylight saving offsets', () => {
  assert.equal(observedDay('2026-09-01T22:00:00Z'), '2026-09-02')
  assert.equal(observedDay('2026-12-01T21:30:00Z'), '2026-12-01')
  assert.equal(observedDay(null), null)
  assert.equal(observedDay('invalid'), null)
})

test('timeline retains empty days and case range when filtering types', () => {
  const records = normalizeFindings({ findings: [
    { id: '1', entity: 'a', type: 'ip', sourceUrl: '', observedAt: '2026-09-01T12:00:00Z' },
    { id: '2', entity: 'b', type: 'domain', sourceUrl: '', observedAt: '2026-09-03T12:00:00Z' },
    { id: '3', entity: 'c', type: 'ip', sourceUrl: '', observedAt: null },
  ] })
  assert.deepEqual(timelineDays(records, 'ip'), {
    bins: [{ day: '2026-09-01', count: 1 }, { day: '2026-09-02', count: 0 }, { day: '2026-09-03', count: 0 }], undated: 1,
  })
  assert.deepEqual(timelineDays([], ''), { bins: [], undated: 0 })
})
