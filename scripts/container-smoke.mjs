import assert from 'node:assert/strict'
import { setTimeout } from 'node:timers/promises'

const base = `http://127.0.0.1:${process.env.PORT ?? 3000}`
let ready = false
for (let attempt = 0; attempt < 30; attempt++) {
  try {
    ready = (await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(1000) })).ok
    if (ready) break
  } catch { /* Wait for the process to finish starting. */ }
  await setTimeout(1000)
}
assert(ready, 'Server did not become ready within 30 seconds')
assert.notEqual(process.getuid(), 0, 'Runtime must use a non-root user')
const html = await (await fetch(base)).text()
assert(html.includes('<div id="root">'), 'Built frontend is missing')
const asset = html.match(/src="([^"]+\.js)"/)[1]
assert.equal((await fetch(new URL(asset, base))).status, 200)
const findings = await (await fetch(`${base}/api/findings?q=beaconing&type=ip`)).json()
assert(findings.total > 0)
assert.equal(findings.totalRecords, 1032)
assert(findings.findings.every(finding => finding.type === 'ip'))
assert.equal((await fetch(`${base}/api/findings/F-10578`)).status, 409)
const mcp = await fetch(`${base}/mcp`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    'MCP-Protocol-Version': '2026-07-28',
    'Mcp-Method': 'tools/call',
    'Mcp-Name': 'search_findings',
  },
  body: JSON.stringify({
    jsonrpc: '2.0', id: 1, method: 'tools/call',
    params: {
      name: 'search_findings', arguments: { query: 'beaconing', type: 'ip' },
      _meta: {
        'io.modelcontextprotocol/protocolVersion': '2026-07-28',
        'io.modelcontextprotocol/clientCapabilities': {},
      },
    },
  }),
})
assert.equal(mcp.status, 200)
assert.deepEqual((await mcp.json()).result.structuredContent, findings)
console.log('Container checks passed: non-root runtime, frontend assets, HTTP search, duplicate IDs, and MCP/HTTP parity.')
