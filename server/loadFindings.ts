import { readFile } from 'node:fs/promises'
import { normalizeFindings } from '../shared/findings.ts'

/** Read once at server startup and pass the resulting records to the services. */
export async function loadFindings(file = new URL('../data/findings.json', import.meta.url)) {
  const data: unknown = JSON.parse(await readFile(file, 'utf8'))
  return normalizeFindings(data)
}
