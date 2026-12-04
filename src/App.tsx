import { useEffect, useRef, useState } from 'react'
import type { FindingSort } from '../shared/sortFindings'
import { FindingDetails } from './FindingDetails'
import { formatObservedAt } from './formatObservedAt'
import { Box, Button, Flex, Heading, Highlight, Icon, Input, Link, NativeSelect, Portal, Table, Text, Tooltip } from '@chakra-ui/react'
import { sourceLink } from './sourceLink'

import { type Finding } from '../shared/findings'

const columnLabels: Record<string, string> = {
  id: 'ID',
  caseIds: 'Case ID',
  entity: 'Entity',
  type: 'Type',
  sourceUrl: 'Source URL',
  observedAt: 'Observed at',
  notes: 'Notes',
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '—'
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

function App() {
  const [selectedFinding, setSelectedFinding] = useState<Finding | null>(null)
  const detailTrigger = useRef<HTMLButtonElement | null>(null)
  const [findings, setFindings] = useState<Finding[]>([])
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [caseId, setCaseId] = useState('')
  const [hiddenColumns, setHiddenColumns] = useState<string[]>([])
  const [availableTypes, setAvailableTypes] = useState<string[]>([])
  const [totalRecords, setTotalRecords] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [sort, setSort] = useState<FindingSort | null>({
    column: 'id',
    direction: 'ascending',
  })

  useEffect(() => {
    const controller = new AbortController()

    async function loadFindings() {
      try {
        const params = new URLSearchParams({ q: query, sortBy: sort?.column ?? 'id', sortDirection: sort?.direction ?? 'ascending' })
        if (type) params.set('type', type)
        if (caseId) params.set('caseId', caseId)
        const response = await fetch(`/api/findings?${params}`, { signal: controller.signal })
        if (!response.ok) throw new Error(`Could not load findings (HTTP ${response.status}).`)
        const data = await response.json() as { findings: Finding[]; totalRecords: number; availableTypes: string[] }
        if (!controller.signal.aborted) {
          setFindings(data.findings)
          setTotalRecords(data.totalRecords)
          setAvailableTypes(data.availableTypes)
        }
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : 'Could not load findings from the server.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    const timer = setTimeout(() => {
      setLoading(true)
      setError(null)
      void loadFindings()
    }, 200)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, sort, type, caseId])

  const columns = Object.keys(columnLabels).filter((column) => !hiddenColumns.includes(column))

  const sortedFindings = findings.map((finding, index) => ({ finding, index }))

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
      <Flex as="search" maxWidth="800px" mx="auto" gap="3" direction={{ base: 'column', sm: 'row' }}>
        <Flex
          flex={{ base: 'none', sm: '1' }}
          minWidth="0"
          height="60px"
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
            aria-label="Search by ID, case ID, entity or notes"
            placeholder="Search by ID, case ID, entity or notes…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            unstyled
            width="full"
            minWidth="0"
            height="full"
            py="0"
            px="0"
            border="0"
            borderRadius="0"
            bg="transparent"
            appearance="none"
            fontSize="md"
            lineHeight="1.5"
            _placeholder={{ color: '#748093' }}
            _focusVisible={{ outline: 'none', boxShadow: 'none' }}
          />
        </Flex>
        <NativeSelect.Root width={{ base: 'full', sm: '200px' }} flexShrink="0">
          <NativeSelect.Field
            id="finding-type"
            aria-label="Filter by type"
            value={type}
            onChange={(event) => setType(event.target.value)}
            height="60px"
            ps="4.5"
            pe="10"
            bg="white"
            borderWidth="1px"
            borderColor="#d6dce4"
            borderRadius="xl"
            boxShadow="0 2px 6px #17212f05"
            fontSize="md"
            color={type ? '#17212f' : '#748093'}
            _focusVisible={{ borderColor: '#54749b', outline: '3px solid #54749b20' }}
          >
            <option value="">All types</option>
            {availableTypes.map((value) => (
              <option key={value} value={value}>
                {{ ip: 'IP address', domain: 'Domain', email: 'Email', handle: 'Handle', alias: 'Alias', wallet: 'Wallet', url: 'URL' }[value] ?? value}
              </option>
            ))}
          </NativeSelect.Field>
          <NativeSelect.Indicator color="#718096" />
        </NativeSelect.Root>
      </Flex>
      {caseId && (
        <Flex maxWidth="800px" mx="auto" mt="4" align="center" gap="3" flexWrap="wrap">
          <Text fontSize="sm">Filtering by case: <strong>{caseId}</strong></Text>
          <Button size="xs" variant="outline" onClick={() => setCaseId('')}>Clear case filter</Button>
        </Flex>
      )}
      <Box as="fieldset" maxWidth="800px" mx="auto" mt="5" border="0" p="0" minWidth="0">
        <Text as="legend" mb="2" fontSize="sm" fontWeight="semibold">Show columns</Text>
        <Flex flexWrap="wrap" columnGap="5" rowGap="2">
          {Object.entries(columnLabels).map(([column, label]) => (
            <Flex as="label" key={column} align="center" gap="2" py="1" cursor="pointer" fontSize="sm">
              <input
                type="checkbox"
                checked={!hiddenColumns.includes(column)}
                onChange={(event) => {
                  const checked = event.currentTarget.checked
                  setHiddenColumns((current) => checked
                    ? current.filter((value) => value !== column)
                    : [...current, column])
                }}
                style={{ width: 16, height: 16, accentColor: '#2563eb' }}
              />
              {label}
            </Flex>
          ))}
        </Flex>
      </Box>
      <Box mt="10" aria-busy={loading}>
        {loading ? (
          <Text role="status" color="fg.muted">Loading findings…</Text>
        ) : error ? (
          <Text role="alert" color="red.600">{error}</Text>
        ) : totalRecords === 0 ? (
          <Text role="status" color="fg.muted">No findings in the file.</Text>
        ) : (
          <>
            <Text id="findings-count" role="status" mb="3" fontSize="sm" fontWeight="medium">
              {query.trim() || type || caseId
                ? `Matching findings (${sortedFindings.length} of ${totalRecords})`
                : `All findings (${findings.length})`}
            </Text>
            {columns.length === 0 ? (
              <Text role="status" p="6" borderWidth="1px" borderRadius="lg" bg="white" color="fg.muted">
                All columns are hidden. Select a checkbox above to show a column.
              </Text>
            ) : (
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
                        No findings match your search and filters.
                      </Table.Cell>
                    </Table.Row>
                  )}
                  {sortedFindings.map(({ finding, index }) => (
                    <Table.Row key={index}>
                      {columns.map((column) => (
                        <Table.Cell key={column} px="4" py="3" verticalAlign="top" whiteSpace={['notes', 'entity', 'sourceUrl'].includes(column) ? 'pre-wrap' : 'nowrap'} overflowWrap={['notes', 'entity', 'sourceUrl'].includes(column) ? 'anywhere' : 'normal'}>
                          {column === 'id' ? (
                            <Button
                              variant="plain"
                              height="auto"
                              p="0"
                              color="blue.600"
                              fontSize="inherit"
                              aria-label={`View finding ${finding.id}: ${finding.entity}`}
                              onClick={(event) => {
                                detailTrigger.current = event.currentTarget
                                setSelectedFinding(finding)
                              }}
                            >
                              <Highlight
                                query={query.trim().normalize('NFC')}
                                ignoreCase
                                matchAll
                                styles={{ bg: 'yellow.200', color: 'gray.900', borderRadius: 'sm' }}
                              >
                                {finding.id}
                              </Highlight>
                            </Button>
                          ) : column === 'caseIds' ? (
                            finding.caseIds.length ? finding.caseIds.map((id, caseIndex) => (
                              <Box as="span" key={`${id}-${caseIndex}`}>
                                {caseIndex > 0 && ', '}
                                <Button
                                  variant="plain"
                                  height="auto"
                                  p="0"
                                  color="blue.600"
                                  fontSize="inherit"
                                  textDecoration="underline"
                                  aria-label={`Show all findings for case ${id}`}
                                  onClick={() => {
                                    setCaseId(id)
                                    setQuery('')
                                    setType('')
                                  }}
                                >
                                  <Highlight query={query.trim().normalize('NFC')} ignoreCase matchAll styles={{ bg: 'yellow.200', color: 'gray.900', borderRadius: 'sm' }}>
                                    {id.normalize('NFC')}
                                  </Highlight>
                                </Button>
                              </Box>
                            )) : '—'
                          ) : column === 'sourceUrl' ? (
                            sourceLink(finding.sourceUrl) ? (
                              <Link href={sourceLink(finding.sourceUrl)} target="_blank" rel="noopener noreferrer" color="blue.600" display="inline" textDecoration="underline">
                                {finding.sourceUrl}
                              </Link>
                            ) : finding.sourceUrl || '—'
                          ) : column === 'observedAt' ? (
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
                                    {formatValue(finding.original.observedAt)}
                                  </Tooltip.Content>
                                </Tooltip.Positioner>
                              </Portal>
                            </Tooltip.Root>
                          ) : ['entity', 'notes'].includes(column) && query.trim() ? (
                            <Highlight
                              query={query.trim().normalize('NFC')}
                              ignoreCase
                              matchAll
                              styles={{ bg: 'yellow.200', color: 'gray.900', borderRadius: 'sm' }}
                            >
                              {formatValue(finding[column]).normalize('NFC')}
                            </Highlight>
                          ) : formatValue(finding[column])}
                        </Table.Cell>
                      ))}
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Root>
            </Table.ScrollArea>
            )}
          </>
        )}
      </Box>
      <FindingDetails
        finding={selectedFinding}
        onClose={() => setSelectedFinding(null)}
        returnFocus={() => detailTrigger.current}
      />
    </Box>
  )
}

export default App
