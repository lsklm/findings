import { fileURLToPath } from 'node:url'
import { loadFindings } from './loadFindings.ts'
import { createFindingsService } from './findings.ts'
import { createApp } from './http.ts'

const port = Number(process.env.PORT ?? 3000)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be between 1 and 65535')
const records = await loadFindings()
const server = createApp(createFindingsService(records), fileURLToPath(new URL('../dist', import.meta.url)))
server.listen(port, process.env.HOST ?? '127.0.0.1', () => {
  console.log(`Findings server listening on port ${port} with ${records.length} records`)
})
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.close())
}
