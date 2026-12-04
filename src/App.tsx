import { useEffect, useRef, useState } from 'react'
import type { FindingSort } from '../shared/sortFindings'
import { FindingDetails } from './FindingDetails'
import { CaseSummary } from './CaseSummary'
import { formatObservedAt } from './formatObservedAt'
import { Box, Button, Flex, Heading, Highlight, Icon, Input, Link, NativeSelect, Popover, Portal, Skeleton, Table, Text, Tooltip } from '@chakra-ui/react'
import { sourceLink } from './sourceLink'
import { applyColorMode } from './colorMode'
import { observedDay } from './timelineData'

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
  const [darkMode, setDarkMode] = useState(() => document.documentElement.classList.contains('dark'))
  const [selectedFinding, setSelectedFinding] = useState<Finding | null>(null)
  const detailTrigger = useRef<HTMLElement | null>(null)
  const searchInput = useRef<HTMLInputElement | null>(null)
  const typeSelect = useRef<HTMLSelectElement | null>(null)
  const [findings, setFindings] = useState<Finding[]>([])
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [caseId, setCaseId] = useState('')
  const [selectedDay, setSelectedDay] = useState('')
  function selectCase(id: string) {
    setCaseId(id)
    setSelectedDay('')
  }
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

  const sortedFindings = findings.filter((finding) => !selectedDay || observedDay(finding.observedAt) === selectedDay).map((finding, index) => ({ finding, index }))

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
      position="relative"
      width="full"
      maxWidth="1200px"
      mx="auto"
      pt="clamp(76px, 10vh, 100px)"
      px="6"
      pb="12"
    >
      <Button
        position="absolute" top="4" right="6" size="sm" variant="outline" boxSize="9" p="0" role="switch" aria-checked={darkMode} aria-label="Dark mode"
        title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
        onClick={() => {
          const next = !darkMode
          setDarkMode(next)
          applyColorMode(next)
          try { localStorage.setItem('findings-color-mode', next ? 'dark' : 'light') } catch { /* Keep the toggle usable without storage. */ }
        }}
      >
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          {!darkMode ? (
            <>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
            </>
          ) : <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />}
        </svg>
      </Button>
      <Heading
        as="h1"
        mb="8"
        color="ink"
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
          bg="surface"
          borderWidth="1px"
          borderColor="line"
          borderRadius="xl"
          boxShadow="0 2px 6px #17212f05"
          _focusWithin={{ borderColor: '#54749b', outline: '3px solid #54749b20' }}
        >
          <Icon boxSize="5" flexShrink="0" color="fg.muted" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <circle cx="10.75" cy="10.75" r="6.75" />
              <path d="m16 16 4 4" />
            </svg>
          </Icon>
          <Input
            ref={searchInput}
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
            css={{ '&::-webkit-search-cancel-button': { display: 'none' } }}
            fontSize="md"
            lineHeight="1.5"
            _placeholder={{ color: 'fg.muted' }}
            _focusVisible={{ outline: 'none', boxShadow: 'none' }}
          />
          {query && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              boxSize="9"
              minWidth="9"
              p="0"
              display="inline-flex"
              alignItems="center"
              justifyContent="center"
              flexShrink="0"
              aria-label="Clear search"
              title="Clear search"
              onClick={() => {
                setQuery('')
                searchInput.current?.focus()
              }}
            >
              <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" style={{ display: 'block', flexShrink: 0 }}><path d="m6 6 12 12M18 6 6 18" /></svg>
            </Button>
          )}
        </Flex>
        <Box position="relative" width={{ base: 'full', sm: '220px' }} flexShrink="0">
        <NativeSelect.Root width="full">
          <NativeSelect.Field
            ref={typeSelect}
            id="finding-type"
            aria-label="Filter by type"
            value={type}
            onChange={(event) => setType(event.target.value)}
            height="60px"
            ps="4.5"
            pe={type ? '20' : '10'}
            bg="surface"
            borderWidth="1px"
            borderColor="line"
            borderRadius="xl"
            boxShadow="0 2px 6px #17212f05"
            fontSize="md"
            color={type ? 'ink' : 'fg.muted'}
            _focusVisible={{ borderColor: '#54749b', outline: '3px solid #54749b20' }}
          >
            <option value="">All types</option>
            {availableTypes.map((value) => (
              <option key={value} value={value}>
                {{ ip: 'IP address', domain: 'Domain', email: 'Email', handle: 'Handle', alias: 'Alias', wallet: 'Wallet', url: 'URL' }[value] ?? value}
              </option>
            ))}
          </NativeSelect.Field>
          <NativeSelect.Indicator color="fg.muted" />
        </NativeSelect.Root>
        {type && (
          <Button
            type="button"
            position="absolute"
            right="9"
            top="50%"
            transform="translateY(-50%)"
            variant="outline"
            size="sm"
            boxSize="9"
            minWidth="9"
            p="0"
            display="inline-flex"
            alignItems="center"
            justifyContent="center"
            aria-label="Clear type filter"
            title="Clear type filter"
            onClick={() => {
              setType('')
              typeSelect.current?.focus()
            }}
          >
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" style={{ display: 'block', flexShrink: 0 }}><path d="m6 6 12 12M18 6 6 18" /></svg>
          </Button>
        )}
        </Box>
      </Flex>
      {caseId && (
        <Box maxWidth="800px" mx="auto">
        <CaseSummary key={caseId} caseId={caseId} onClear={() => selectCase('')} selectedType={type} onTypeSelect={setType} selectedDay={selectedDay} onDaySelect={setSelectedDay} />
        </Box>
      )}
      <Box mt="10" aria-busy={loading}>
        <Flex align="center" justify="space-between" gap="3" mb="3">
          {loading ? <Skeleton height="5" width="44" /> : (
            <Text id="findings-count" role="status" fontSize="sm" fontWeight="medium">
              {error ? 'Findings' : query.trim() || type || caseId
                ? `Matching findings (${sortedFindings.length} of ${totalRecords})`
                : `All findings (${findings.length})`}
            </Text>
          )}
          <Popover.Root positioning={{ placement: 'bottom-end' }}>
            <Popover.Trigger asChild>
              <Button size="sm" variant="outline" boxSize="9" p="0" aria-label="Show columns" title="Show columns">
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <path d="M9 4v16M15 4v16" />
                </svg>
              </Button>
            </Popover.Trigger>
            <Portal>
              <Popover.Positioner>
                <Popover.Content width="240px" maxWidth="calc(100vw - 32px)">
                  <Popover.Body p="4">
      <Box as="fieldset" border="0" p="0" minWidth="0">
        <Text as="legend" mb="3" fontSize="sm" fontWeight="semibold">Show columns</Text>
        <Flex direction="column" gap="2">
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
                  </Popover.Body>
                </Popover.Content>
              </Popover.Positioner>
            </Portal>
          </Popover.Root>
        </Flex>
        {loading ? (
          <>
            <Text role="status" srOnly>Loading findings…</Text>
            <Box aria-hidden="true">
              {columns.length > 0 ? (
                <Table.ScrollArea borderWidth="1px" borderRadius="lg" bg="surface">
                  <Table.Root size="sm" tableLayout="auto">
                    <Table.Header>
                      <Table.Row bg="bg.subtle">
                        {columns.map((column) => (
                          <Table.ColumnHeader key={column} px="4" py="3" whiteSpace="nowrap">
                            {columnLabels[column]}
                          </Table.ColumnHeader>
                        ))}
                      </Table.Row>
                    </Table.Header>
                    <Table.Body>
                      {Array.from({ length: 8 }, (_, row) => (
                        <Table.Row key={row}>
                          {columns.map((column, index) => (
                            <Table.Cell key={column} px="4" py="4">
                              <Skeleton
                                height="4"
                                minWidth={column === 'notes' || column === 'sourceUrl' ? '32' : '12'}
                                width={`${65 + ((row + index) % 3) * 15}%`}
                              />
                            </Table.Cell>
                          ))}
                        </Table.Row>
                      ))}
                    </Table.Body>
                  </Table.Root>
                </Table.ScrollArea>
              ) : <Skeleton height="20" borderRadius="lg" />}
            </Box>
          </>
        ) : error ? (
          <Text role="alert" color="red.600">{error}</Text>
        ) : totalRecords === 0 ? (
          <Text role="status" color="fg.muted">No findings in the file.</Text>
        ) : (
          <>

            {columns.length === 0 ? (
              <Text role="status" p="6" borderWidth="1px" borderRadius="lg" bg="surface" color="fg.muted">
                All columns are hidden. Open Columns to show a column.
              </Text>
            ) : (
            <Table.ScrollArea borderWidth="1px" borderRadius="lg" bg="surface">
              <Table.Root size="sm" variant="line" tableLayout="auto" aria-labelledby="findings-count">
                <Table.Header>
                  <Table.Row bg="bg.subtle">
                    {columns.map((column) => (
                      <Table.ColumnHeader key={column} scope="col" px="4" py="3" whiteSpace="nowrap" aria-sort={sort?.column === column ? sort.direction : 'none'}>
                        <Button
                          variant="plain"
                          size="sm"
                          height="auto"
                          p="0"
                          color="ink"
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
                    <Table.Row
                      key={index}
                      tabIndex={0}
                      cursor="pointer"
                      aria-label={`View finding ${finding.id}: ${finding.entity}`}
                      _hover={{ bg: 'soft' }}
                      _focusVisible={{ bg: 'soft', outline: '2px solid #54749b', outlineOffset: '-2px' }}
                      onClick={(event) => {
                        if ((event.target as HTMLElement).closest('button, a, input, select, textarea')) return
                        detailTrigger.current = event.currentTarget
                        setSelectedFinding(finding)
                      }}
                      onKeyDown={(event) => {
                        if (event.target !== event.currentTarget || !['Enter', ' '].includes(event.key)) return
                        event.preventDefault()
                        detailTrigger.current = event.currentTarget
                        setSelectedFinding(finding)
                      }}
                    >
                      {columns.map((column) => (
                        <Table.Cell key={column} px="4" py="3" verticalAlign="top" whiteSpace={['notes', 'entity', 'sourceUrl'].includes(column) ? 'pre-wrap' : 'nowrap'} overflowWrap={['notes', 'entity', 'sourceUrl'].includes(column) ? 'anywhere' : 'normal'}>
                          {column === 'id' ? (
                            <Button
                              variant="outline"
                              bg="tableButton"
                              height="auto"
                              px="2" py="0.5"
                              fontSize="inherit"
                              fontWeight="bold"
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
                              <Box as="span" key={`${id}-${caseIndex}`} display="inline-block" marginInlineStart={caseIndex > 0 ? '2' : '0'}>
                                <Button
                                  variant="outline"
                                  bg="tableButton"
                                  height="auto"
                                  px="2"
                                  py="0.5"
                                  minWidth="0"
                                  fontSize="inherit"
                                  aria-label={`Filter by case ${id}`}
                                  onClick={() => selectCase(id)}
                                >
                                  <Highlight query={query.trim().normalize('NFC')} ignoreCase matchAll styles={{ bg: 'yellow.200', color: 'gray.900', borderRadius: 'sm' }}>
                                    {id.normalize('NFC')}
                                  </Highlight>
                                </Button>
                              </Box>
                            )) : '—'
                          ) : column === 'type' ? (
                            <Button
                              variant="outline"
                              bg="tableButton"
                              height="auto"
                              px="2"
                              py="0.5"
                              minWidth="0"
                              fontSize="inherit"
                              justifyContent="flex-start"
                              textAlign="left"
                              aria-label={`Filter by type ${finding.type}`}
                              onClick={() => setType(finding.type)}
                            >
                              {finding.type}
                            </Button>
                          ) : column === 'sourceUrl' ? (
                            sourceLink(finding.sourceUrl) ? (
                              <Link href={sourceLink(finding.sourceUrl)} target="_blank" rel="noopener noreferrer" color="fg.info" display="inline" textDecoration="none" _hover={{ textDecoration: 'underline' }}>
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
