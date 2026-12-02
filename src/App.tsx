import { useEffect, useMemo, useState } from 'react'
import { compareFindings, type FindingSort } from './sortFindings'
import { matchesFinding } from './matchesFinding'
import { formatObservedAt } from './formatObservedAt'
import { Box, Button, Flex, Heading, Highlight, Icon, Input, Portal, Table, Text, Tooltip } from '@chakra-ui/react'

type Finding = Record<string, unknown>

const columnLabels: Record<string, string> = {
  id: 'ID',
  caseId: 'Case ID',
  entity: 'Entity',
  type: 'Type',
  sourceUrl: 'Source URL',
  observedAt: 'Observed at (EET/EEST)',
  notes: 'Notes',
}

function parseFindings(data: unknown): Finding[] {
  const records =
    typeof data === 'object' && data !== null && 'findings' in data
      ? data.findings
      : data

  if (!Array.isArray(records) || records.some(
    (record) => typeof record !== 'object' || record === null || Array.isArray(record),
  )) {
    throw new Error('Expected an array of records or an object containing a findings array.')
  }

  return records as Finding[]
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '—'
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

function App() {
  const [findings, setFindings] = useState<Finding[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [sort, setSort] = useState<FindingSort | null>({
    column: 'observedAt',
    direction: 'descending',
  })

  useEffect(() => {
    const controller = new AbortController()

    async function loadFindings() {
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}findings.json`, {
          signal: controller.signal,
        })
        if (!response.ok) {
          throw new Error(`Could not load findings.json (HTTP ${response.status}).`)
        }
        if (!response.headers.get('content-type')?.includes('application/json')) {
          throw new Error('Could not load findings.json. Place the JSON file in the public folder.')
        }
        const data: unknown = await response.json()
        if (!controller.signal.aborted) setFindings(parseFindings(data))
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : 'Could not load findings.json.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadFindings()
    return () => controller.abort()
  }, [])

  const columns = [...new Set(findings.flatMap((finding) => Object.keys(finding)))]

  const sortedFindings = useMemo(() => {
    const rows = findings
      .map((finding, index) => ({ finding, index }))
      .filter(({ finding }) => matchesFinding(finding, query))
    if (sort) rows.sort((a, b) => compareFindings(a.finding, b.finding, sort))
    return rows
  }, [findings, sort, query])

  function toggleSort(column: string) {
    setSort((current) => ({
      column,
      direction: current?.column === column && current.direction === 'ascending'
        ? 'descending'
        : 'ascending',
    }))
  }

  return (
    <Box
      as="main"
      width="full"
      maxWidth="1200px"
      mx="auto"
      pt="clamp(48px, 10vh, 100px)"
      px="6"
      pb="12"
    >
      <Heading
        as="h1"
        mb="8"
        color="#17212f"
        fontSize="clamp(28px, 5vw, 40px)"
        fontWeight="600"
        lineHeight="1.2"
        letterSpacing="-1px"
        textAlign="center"
      >
        Investigation Findings
      </Heading>
      <Flex
        as="search"
        maxWidth="592px"
        mx="auto"
        align="center"
        gap="3"
        px="4.5"
        bg="white"
        borderWidth="1px"
        borderColor="#d6dce4"
        borderRadius="xl"
        boxShadow="0 2px 6px #17212f05"
        _focusWithin={{ borderColor: '#54749b', outline: '3px solid #54749b20' }}
      >
        <Icon boxSize="5" flexShrink="0" color="#718096" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
            <circle cx="10.75" cy="10.75" r="6.75" />
            <path d="m16 16 4 4" />
          </svg>
        </Icon>
        <Input
          type="search"
          name="query"
          aria-label="Search by case ID, entity or notes"
          placeholder="Search by case ID, entity or notes…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          unstyled
          width="full"
          minWidth="0"
          height="auto"
          py="4.5"
          px="0"
          fontSize="md"
          lineHeight="1.5"
          _placeholder={{ color: '#748093' }}
          _focusVisible={{ outline: 'none', boxShadow: 'none' }}
        />
      </Flex>
      <Box mt="10" aria-busy={loading}>
        {loading ? (
          <Text role="status" color="fg.muted">Loading findings…</Text>
        ) : error ? (
          <Text role="alert" color="red.600">{error}</Text>
        ) : findings.length === 0 ? (
          <Text role="status" color="fg.muted">No findings in the file.</Text>
        ) : (
          <>
            <Text id="findings-count" role="status" mb="3" fontSize="sm" fontWeight="medium">
              {query.trim()
                ? `Matching findings (${sortedFindings.length} of ${findings.length})`
                : `All findings (${findings.length})`}
            </Text>
            <Table.ScrollArea borderWidth="1px" borderRadius="lg" bg="white">
              <Table.Root size="sm" variant="line" tableLayout="auto" aria-labelledby="findings-count">
                <Table.Header>
                  <Table.Row bg="gray.50">
                    {columns.map((column) => (
                      <Table.ColumnHeader key={column} scope="col" px="4" py="3" whiteSpace="nowrap" aria-sort={sort?.column === column ? sort.direction : 'none'}>
                        <Button
                          variant="plain"
                          size="sm"
                          height="auto"
                          p="0"
                          fontWeight="medium"
                          onClick={() => toggleSort(column)}
                          aria-label={`Sort by ${columnLabels[column] ?? column} ${sort?.column === column && sort.direction === 'ascending' ? 'descending' : 'ascending'}`}
                        >
                          {columnLabels[column] ?? column}
                          <Box as="span" aria-hidden="true" color={sort?.column === column ? 'fg' : 'fg.muted'}>
                            {sort?.column === column ? (sort.direction === 'ascending' ? '↑' : '↓') : '↕'}
                          </Box>
                        </Button>
                      </Table.ColumnHeader>
                    ))}
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {sortedFindings.length === 0 && (
                    <Table.Row>
                      <Table.Cell colSpan={columns.length} px="4" py="8" textAlign="center" color="fg.muted">
                        No findings match your search.
                      </Table.Cell>
                    </Table.Row>
                  )}
                  {sortedFindings.map(({ finding, index }) => (
                    <Table.Row key={index}>
                      {columns.map((column) => (
                        <Table.Cell key={column} px="4" py="3" verticalAlign="top" whiteSpace={['notes', 'entity', 'sourceUrl'].includes(column) ? 'pre-wrap' : 'nowrap'} overflowWrap={['notes', 'entity', 'sourceUrl'].includes(column) ? 'anywhere' : 'normal'}>
                          {column === 'observedAt' ? (
                            <Tooltip.Root openDelay={300} lazyMount unmountOnExit>
                              <Tooltip.Trigger asChild>
                                <Box as="span" tabIndex={0} display="inline-block" borderRadius="sm" _focusVisible={{ outline: '2px solid', outlineColor: 'blue.500', outlineOffset: '2px' }}>
                                  {formatObservedAt(finding[column])}
                                </Box>
                              </Tooltip.Trigger>
                              <Portal>
                                <Tooltip.Positioner>
                                  <Tooltip.Content>
                                    <Tooltip.Arrow>
                                      <Tooltip.ArrowTip />
                                    </Tooltip.Arrow>
                                    {formatValue(finding[column])}
                                  </Tooltip.Content>
                                </Tooltip.Positioner>
                              </Portal>
                            </Tooltip.Root>
                          ) : ['caseId', 'entity', 'notes'].includes(column) && query.trim() ? (
                            <Highlight
                              query={query.trim().normalize('NFC')}
                              ignoreCase
                              matchAll
                              styles={{ bg: 'yellow.200', color: 'gray.900', borderRadius: 'sm' }}
                            >
                              {(column === 'caseId' && Array.isArray(finding[column])
                                ? finding[column].map(formatValue).join(', ')
                                : formatValue(finding[column])).normalize('NFC')}
                            </Highlight>
                          ) : column === 'caseId' && Array.isArray(finding[column])
                            ? finding[column].map(formatValue).join(', ')
                            : formatValue(finding[column])}
                        </Table.Cell>
                      ))}
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Root>
            </Table.ScrollArea>
          </>
        )}
      </Box>
    </Box>
  )
}

export default App
