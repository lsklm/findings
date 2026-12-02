import { createServer, type ServerResponse } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { createMcpHandler } from './mcp.ts'
import { createFindingsService, sortColumns } from './findings.ts'

function json(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  response.end(JSON.stringify(body))
}

export function createApp(service: ReturnType<typeof createFindingsService>, dist = resolve('dist')) {
  const mcp = createMcpHandler(service, {
    allowedOrigins: process.env.MCP_ALLOWED_ORIGINS?.split(',').map(value => value.trim()).filter(Boolean),
    token: process.env.MCP_TOKEN,
  })
  return createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://localhost')
      if (url.pathname === '/mcp') return await mcp(request, response)
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        response.setHeader('Allow', 'GET, HEAD')
        return json(response, 405, { error: 'Method not allowed' })
      }
      if (url.pathname === '/api/health') return json(response, 200, { status: 'ok' })
      if (url.pathname === '/api/findings') {
        const allowed = ['q', 'type', 'caseId', 'sortBy', 'sortDirection']
        for (const key of url.searchParams.keys()) {
          if (!allowed.includes(key) || url.searchParams.getAll(key).length > 1) {
            return json(response, 400, { error: `Invalid or repeated parameter: ${key}` })
          }
        }
        const column = url.searchParams.get('sortBy') ?? 'observedAt'
        const direction = url.searchParams.get('sortDirection') ?? 'descending'
        if (!sortColumns.includes(column) || !['ascending', 'descending'].includes(direction)) {
          return json(response, 400, { error: 'Invalid sort column or direction' })
        }
        const query = url.searchParams.get('q') ?? ''
        if ([...query].length > 1000) return json(response, 400, { error: 'Query must be at most 1000 characters' })
        const type = url.searchParams.get('type')?.trim().toLowerCase()
        return json(response, 200, service.search({
          query,
          type: type === 'ipv4' ? 'ip' : type,
          caseId: url.searchParams.get('caseId')?.trim(),
          sort: { column, direction: direction as 'ascending' | 'descending' },
        }))
      }
      if (url.pathname === '/api/cases') return json(response, 200, { cases: service.listCases() })
      if (url.pathname.startsWith('/api/findings/')) {
        let id: string
        try { id = decodeURIComponent(url.pathname.slice('/api/findings/'.length)) }
        catch { return json(response, 400, { error: 'Invalid finding ID encoding' }) }
        const result = service.get(id)
        if (result.status === 'not_found') return json(response, 404, { error: 'Finding not found' })
        if (result.status === 'ambiguous') return json(response, 409, { error: 'Ambiguous finding ID', ...result })
        return json(response, 200, { finding: result.finding })
      }
      if (url.pathname.startsWith('/api/')) {
        return json(response, 404, { error: 'Endpoint not found' })
      }
      // Only serve the built app and its assets; never expose the data/source directories.
      if (url.pathname !== '/' && url.pathname !== '/index.html' && !url.pathname.startsWith('/assets/')) {
        return json(response, 404, { error: 'Not found' })
      }
      const file = resolve(dist, `.${url.pathname === '/' ? '/index.html' : url.pathname}`)
      if (!file.startsWith(`${resolve(dist)}${sep}`)) return json(response, 404, { error: 'Not found' })
      try {
        const body = await readFile(file)
        const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' }
        response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' })
        response.end(request.method === 'HEAD' ? undefined : body)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
        json(response, 404, { error: 'File not found. Run npm run build to serve the frontend.' })
      }
    } catch (error) {
      console.error(error)
      json(response, 500, { error: 'Internal server error' })
    }
  })
}
