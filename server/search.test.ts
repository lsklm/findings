import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matchesFinding } from '../shared/matchesFinding.ts'
import { compareFindings } from '../shared/sortFindings.ts'
import { formatObservedAt } from '../src/formatObservedAt.ts'

test('search matches full and partial finding IDs, ignoring case', () => {
  assert(matchesFinding({ id: 'F-10327' }, '  f-10327  '))
  assert(matchesFinding({ id: 'F-10327' }, '10327'))
  assert(!matchesFinding({ id: 'F-10327' }, 'F-99999'))
})

test('search preserves Estonian accents, normalizes Unicode and treats queries as literal text', () => {
  assert(matchesFinding({entity: 'Öökull'}, '  ÖÖK  '))
  assert(matchesFinding({entity: 'O\u0308o\u0308kull'}, 'ÖÖK'))
  assert(!matchesFinding({entity: 'Öökull'}, 'ookull'))
  assert(matchesFinding({notes: 'Observed beaconing every 300s.'}, 'BEACONING'))
  assert(matchesFinding({caseIds: ['C-104', 'C-122']}, 'c-122'))
  assert(matchesFinding({entity: '[example].test'}, '[example]'))
  assert(!matchesFinding({entity: 'anything'}, '.*'))
  assert(!matchesFinding({notes: null}, 'null'))
  assert(matchesFinding({}, '   '))
})

test('sorting compares instants, natural IDs, and keeps missing dates last', () => {
  const ascending = { column: 'observedAt', direction: 'ascending' } as const
  assert.equal(compareFindings({observedAt:'2026-09-10T14:00:00+03:00'}, {observedAt:'2026-09-10T11:00:00Z'}, ascending), 0)
  assert(compareFindings({id:'F-2'}, {id:'F-10'}, {column:'id',direction:'ascending'}) < 0)
  for (const direction of ['ascending', 'descending'] as const) {
    assert(compareFindings({observedAt:null}, {observedAt:0}, {...ascending,direction}) > 0)
  }
})

test('Estonian date formatting uses Tallinn winter and summer offsets', () => {
  assert.equal(formatObservedAt('2026-09-10T11:11:30Z'), '10.09.2026, 14:11:30')
  assert.equal(formatObservedAt('2026-12-10T11:11:30Z'), '10.12.2026, 13:11:30')
  assert.equal(formatObservedAt(null), '—')
  assert.equal(formatObservedAt('invalid'), 'Invalid date')
})
