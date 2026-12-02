import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Finding } from '../shared/findings.ts'
import { loadFindings } from './loadFindings.ts'
import { createFindingsService } from './findings.ts'
import { createApp } from './http.ts'

const records = await loadFindings()
const server = createApp(createFindingsService(records))
const base = 'http://localhost'

// Exercise the real HTTP request listener without binding a network socket.
async function fetch(url: string, options: { method?: string } = {}): Promise<Response> {
  return new Promise((resolve) => {
    let status = 200
    const headers = new Headers()
    const response = {
      setHeader(name: string, value: string) { headers.set(name, value) },
      writeHead(code: number, values: Record<string, string>) {
        status = code
        for (const [name, value] of Object.entries(values)) headers.set(name, value)
      },
      end(body?: string | Buffer) { resolve(new Response(body, { status, headers })) },
    }
    const parsed = new URL(url)
    server.emit('request', { url: parsed.pathname + parsed.search, method: options.method ?? 'GET' } as IncomingMessage, response as unknown as ServerResponse)
  })
}

test('loads all records newest first, preserving duplicates', async () => {
  const response = await fetch(`${base}/api/findings`)
  assert.equal(response.status, 200)
  const data = await response.json() as { findings: Finding[]; total: number; totalRecords: number }
  assert.equal(data.total, 1032)
  assert.equal(data.totalRecords, 1032)
  assert.equal(data.findings.filter((r: { id: string }) => r.id === 'F-10578').length, 2)
  for (let i=1; i<data.findings.length; i++) {
    assert(Date.parse(data.findings[i-1].observedAt!) >= Date.parse(data.findings[i].observedAt!))
  }
})

test('combines text, type and case filters, supports sorting and empty results', async () => {
  const response = await fetch(`${base}/api/findings?q=BEACONING&type=ip&sortBy=id&sortDirection=ascending`)
  const data = await response.json() as { findings: Finding[]; total: number; totalRecords: number }
  const expected = records.filter(r=>r.type==='ip' && r.notes.toLowerCase().includes('beaconing'))
  assert.equal(data.total, expected.length)
  const cases = await (await fetch(`${base}/api/findings?caseId=C-122`)).json() as { findings: Finding[] }
  assert(cases.findings.every((r: {caseIds: string[]})=>r.caseIds.includes('C-122')))
  assert(cases.findings.some((r: {caseIds: string[]})=>r.caseIds.length>1))
  const estonian = await (await fetch(`${base}/api/findings?q=${encodeURIComponent('ÖÖKULL')}`)).json() as { total: number }
  assert(estonian.total > 0)
  assert.equal(((await (await fetch(`${base}/api/findings?q=unmatchable-xyz`)).json()) as { total: number }).total, 0)
})

test('supports details and reports ambiguous, missing and invalid requests', async () => {
  assert.equal((await fetch(`${base}/api/findings/F-10327`)).status,200)
  assert.equal((await fetch(`${base}/api/findings/F-10578`)).status,409)
  assert.equal((await fetch(`${base}/api/findings/missing`)).status,404)
  assert.equal((await fetch(`${base}/api/findings?sortBy=original`)).status,400)
  assert.equal((await fetch(`${base}/api/findings?sortDirection=wrong`)).status,400)
  assert.equal((await fetch(`${base}/api/findings?q=a&q=b`)).status,400)
  assert.equal((await fetch(`${base}/api/findings`,{method:'POST'})).status,405)
})

test('lists cases with counts and exposes health without exposing source data', async () => {
  const {cases} = await (await fetch(`${base}/api/cases`)).json() as { cases: { id: string; findingCount: number }[] }
  const c = cases.find((c: {id:string})=>c.id==='C-122')
  assert(c)
  assert.equal(c.findingCount,records.filter(r=>r.caseIds.includes('C-122')).length)
  assert.deepEqual(await (await fetch(`${base}/api/health`)).json(),{status:'ok'})
  assert.equal((await fetch(`${base}/data/findings.json`)).status,404)
  assert.equal((await fetch(`${base}/api/unknown`)).status,404)
})


test('type options remain complete for filtered and empty searches', async () => {
  const expected = [...new Set(records.map(record => record.type))].sort()
  for (const query of ['type=ip', 'q=unmatchable-xyz&type=ip', '']) {
    const data = await (await fetch(`${base}/api/findings?${query}`)).json() as { availableTypes: string[] }
    assert.deepEqual(data.availableTypes, expected)
  }
})
