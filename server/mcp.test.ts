import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Readable } from 'node:stream'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createMcpHandler, MCP_VERSION } from './mcp.ts'
import { createApp } from './http.ts'
import { createFindingsService } from './findings.ts'
import { loadFindings } from './loadFindings.ts'

const service = createFindingsService(await loadFindings())
const app = createApp(service)
const meta = {
  'io.modelcontextprotocol/protocolVersion': MCP_VERSION,
  'io.modelcontextprotocol/clientCapabilities': {},
  'io.modelcontextprotocol/clientInfo': { name: 'test', version: '1' },
}
function message(method: string, params: Record<string, unknown> = {}) {
  return { jsonrpc: '2.0', id: 1, method, params: { _meta: meta, ...params } }
}
// Exercise /mcp routing and the transport handler using Node streams without listening on a port.
async function call(body: unknown, options: {
  headers?: Record<string, string | undefined>
  method?: string
  path?: string
  raw?: string
  handler?: ReturnType<typeof createMcpHandler>
} = {}) {
  const msg = body as { method?: string; params?: { name?: string } }
  const request = Object.assign(Readable.from([Buffer.from(options.raw ?? JSON.stringify(body))]), {
    url: options.path ?? '/mcp', method: options.method ?? 'POST',
    headers: {
      'content-type': 'application/json', accept: 'application/json, text/event-stream',
      'mcp-protocol-version': MCP_VERSION, 'mcp-method': msg?.method,
      ...(msg?.params?.name ? { 'mcp-name': msg.params.name } : {}), ...options.headers,
    },
  }) as unknown as IncomingMessage
  return new Promise<{ status: number; body: Record<string, unknown>; headers: Record<string, string> }>((resolve, reject) => {
    let status = 200
    const headers: Record<string, string> = {}
    const response = {
      setHeader(name: string, value: string) { headers[name.toLowerCase()] = value },
      writeHead(code: number, values?: Record<string, string>) { status = code; Object.assign(headers, values) },
      end(value?: string) { resolve({ status, headers, body: value ? JSON.parse(value) : {} }) },
    } as unknown as ServerResponse
    if (options.handler) void options.handler(request, response).catch(reject)
    else app.emit('request', request, response)
  })
}
function result(body: Record<string, unknown>) { return body.result as Record<string, unknown> }
function errorCode(body: Record<string, unknown>) { return (body.error as {code: number}).code }

test('modern discovery and tool listing work without initialization or sessions', async () => {
  const discovery = await call(message('server/discover'))
  assert.equal(discovery.status, 200)
  assert.equal(result(discovery.body).resultType, 'complete')
  assert.deepEqual(result(discovery.body).supportedVersions, [MCP_VERSION])
  assert.deepEqual(result(discovery.body).capabilities, { tools: {} })
  const list = await call(message('tools/list'))
  const tools = result(list.body).tools as {name: string; inputSchema: unknown}[]
  assert.deepEqual(tools.map(tool => tool.name), ['search_findings', 'get_finding', 'list_cases'])
  assert.equal(list.headers['mcp-session-id'], undefined)
  for (const response of [discovery, list]) {
    assert.equal(result(response.body).ttlMs, 0)
    assert.equal(result(response.body).cacheScope, 'private')
  }
})

test('search results match the shared HTTP service with text, type, cases and sorting', async () => {
  for (const query of ['beaconing', 'ÖÖKULL', 'c-122', 'no-match-xyz', '']) {
    const response = await call(message('tools/call', { name: 'search_findings', arguments: { query } }))
    assert.equal(response.status, 200)
    assert.equal(result(response.body).isError, false)
    assert.deepEqual(result(response.body).structuredContent, service.search({ query }))
  }
  const response = await call(message('tools/call', { name: 'search_findings', arguments: { query: '', type: ' IPv4 ', caseId: 'C-122', sortBy: 'id', sortDirection: 'ascending' } }))
  assert.deepEqual(result(response.body).structuredContent, service.search({ type: 'ip', caseId: 'C-122', sort: { column: 'id', direction: 'ascending' } }))
})

test('get_finding reports unique, missing and ambiguous IDs without losing candidates', async () => {
  for (const id of ['F-10327', 'F-10578', 'missing']) {
    const response = await call(message('tools/call', { name: 'get_finding', arguments: { id } }))
    assert.equal(response.status, 200)
    const lookup = service.get(id)
    const data = result(response.body).structuredContent as Record<string, unknown>
    assert.equal(result(response.body).isError, lookup.status !== 'found')
    if (lookup.status === 'found') assert.deepEqual(data.finding, lookup.finding)
    if (lookup.status === 'ambiguous') assert.deepEqual(data.findings, lookup.findings)
  }
  const cases = await call(message('tools/call', { name: 'list_cases' }))
  assert.deepEqual(result(cases.body).structuredContent, { cases: service.listCases() })
})

test('version and mirrored headers are validated on every request', async () => {
  const missing = await call(message('tools/list'), { headers: { 'mcp-method': undefined } })
  assert.equal(missing.status, 400)
  assert.equal(errorCode(missing.body), -32020)
  const mismatch = await call(message('tools/call', { name: 'list_cases' }), { headers: { 'mcp-name': 'get_finding' } })
  assert.equal(errorCode(mismatch.body), -32020)
  const encoded = await call(message('tools/call', { name: 'list_cases' }), { headers: { 'mcp-name': `=?base64?${Buffer.from('list_cases').toString('base64')}?=` } })
  assert.equal(encoded.status, 200)
  const old = '2025-11-25'
  const unsupported = await call(message('tools/list', { _meta: { ...meta, 'io.modelcontextprotocol/protocolVersion': old } }), { headers: { 'mcp-protocol-version': old } })
  assert.equal(unsupported.status, 400)
  assert.equal(errorCode(unsupported.body), -32022)
  assert.deepEqual((unsupported.body.error as {data: unknown}).data, { requested: old, supported: [MCP_VERSION] })
  const malformed = await call(message('tools/list', { _meta: {} }))
  assert.equal(errorCode(malformed.body), -32602)
})

test('tool validation errors are distinguishable from protocol errors', async () => {
  const unknown = await call(message('tools/call', { name: 'unknown' }))
  assert.equal(errorCode(unknown.body), -32602)
  const method = await call(message('unknown/method'))
  assert.equal(method.status, 404)
  assert.equal(errorCode(method.body), -32601)
  for (const args of [{ id: 123 }, {}, { id: 'x', extra: true }]) {
    const response = await call(message('tools/call', { name: 'get_finding', arguments: args }))
    assert.equal(response.status, 200)
    assert.equal(result(response.body).isError, true)
  }
  const invalidSort = await call(message('tools/call', { name: 'search_findings', arguments: {sortBy: 'original'} }))
  assert.equal(result(invalidSort.body).isError, true)
})

test('rejects invalid HTTP methods, origins, media types, JSON and oversized requests', async () => {
  const request = message('tools/list')
  for (const method of ['GET', 'DELETE']) assert.equal((await call(request, { method })).status, 405)
  assert.equal((await call(request, { headers: { origin: 'https://evil.example' } })).status, 403)
  assert.equal((await call(request, { headers: { origin: 'http://localhost:3000' } })).status, 200)
  assert.equal((await call(request, { headers: { 'content-type': 'text/plain' } })).status, 415)
  assert.equal((await call(request, { headers: { accept: 'application/json' } })).status, 406)
  assert.equal(errorCode((await call(request, { raw: '{' })).body), -32700)
  assert.equal(errorCode((await call([request])).body), -32600)
  assert.equal((await call(request, { raw: ' '.repeat(65537) })).status, 413)
  assert.equal((await call({jsonrpc:'2.0',method:'notifications/initialized'})).status,400)
})

test('optional bearer authentication and bounded rate limiting', async () => {
  const auth = createMcpHandler(service, { token: 'test-token' })
  const request = message('tools/list')
  assert.equal((await call(request, { handler: auth })).status,401)
  assert.equal((await call(request, { handler: auth, headers: {authorization:'Bearer test-token'} })).status,200)
  const limited = createMcpHandler(service, {requestsPerMinute:1})
  assert.equal((await call(request, {handler:limited})).status,200)
  assert.equal((await call(request, {handler:limited})).status,429)
})


test('HTTP and MCP adapters return identical search, detail, and case data', async () => {
  const scenarios = [
    { query: '', type: '', caseId: '' },
    { query: 'BEACONING', type: ' IPv4 ', caseId: '' },
    { query: 'ÖÖKULL', type: 'alias', caseId: '' },
    { query: '', type: '', caseId: 'C-122' },
    { query: 'no-match-xyz', type: 'email', caseId: '' },
  ]
  for (const args of scenarios) {
    const params = new URLSearchParams({ q: args.query, type: args.type, caseId: args.caseId, sortBy: 'id', sortDirection: 'ascending' })
    const http = await call({}, { method: 'GET', path: `/api/findings?${params}` })
    const mcp = await call(message('tools/call', { name: 'search_findings', arguments: { ...args, sortBy: 'id', sortDirection: 'ascending' } }))
    assert.equal(http.status, 200)
    assert.equal(mcp.status, 200)
    assert.deepEqual(result(mcp.body).structuredContent, http.body)
  }
  const cases = await call({}, { method: 'GET', path: '/api/cases' })
  const mcpCases = await call(message('tools/call', { name: 'list_cases' }))
  assert.deepEqual(result(mcpCases.body).structuredContent, cases.body)
  const detail = await call({}, { method: 'GET', path: '/api/findings/F-10327' })
  const mcpDetail = await call(message('tools/call', { name: 'get_finding', arguments: { id: 'F-10327' } }))
  assert.deepEqual(result(mcpDetail.body).structuredContent, detail.body)
  const duplicate = await call({}, { method: 'GET', path: '/api/findings/F-10578' })
  const mcpDuplicate = await call(message('tools/call', { name: 'get_finding', arguments: { id: 'F-10578' } }))
  assert.equal(duplicate.status, 409)
  assert.equal(result(mcpDuplicate.body).isError, true)
  assert.deepEqual((result(mcpDuplicate.body).structuredContent as Record<string, unknown>).findings, duplicate.body.findings)
})
