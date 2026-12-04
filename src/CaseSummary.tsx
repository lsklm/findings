import { useEffect, useState } from 'react'
import { Box, Button, Flex, Skeleton, Text } from '@chakra-ui/react'
import type { Finding } from '../shared/findings'
const observedDate = new Intl.DateTimeFormat('et-EE', {
  timeZone: 'Europe/Tallinn', day: '2-digit', month: '2-digit', year: 'numeric',
})

export function CaseSummary({ caseId, onClear, selectedType, onTypeSelect }: {
  caseId: string
  onClear: () => void
  selectedType: string
  onTypeSelect: (type: string) => void
}) {
  const [records, setRecords] = useState<Finding[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(`/api/findings?${new URLSearchParams({ caseId })}`, { signal: controller.signal })
        if (!response.ok) throw new Error('Could not load case summary')
        const data = await response.json() as { findings: Finding[] }
        if (!controller.signal.aborted) setRecords(data.findings)
      } catch {
        if (!controller.signal.aborted) setError(true)
      }
    }
    void load()
    return () => controller.abort()
  }, [caseId])

  const counts = new Map<string, number>()
  let earliest: number | null = null
  let latest: number | null = null
  let missingDates = 0
  for (const finding of records ?? []) {
    counts.set(finding.type, (counts.get(finding.type) ?? 0) + 1)
    const timestamp = finding.observedAt ? Date.parse(finding.observedAt) : NaN
    if (Number.isFinite(timestamp)) {
      earliest = earliest === null ? timestamp : Math.min(earliest, timestamp)
      latest = latest === null ? timestamp : Math.max(latest, timestamp)
    } else missingDates++
  }

  return (
    <Box as="section" aria-label={`Summary for case ${caseId}`} mt="3" p="4" bg="blue.50" borderWidth="1px" borderColor="#d6dce4" borderRadius="lg" fontSize="sm">
      <Flex align="center" justify="space-between" gap="3" flexWrap="wrap" mb="3">
        <Text as="h2" fontSize="lg" fontWeight="semibold">Filtering by case: {caseId}</Text>
        <Button size="xs" variant="outline" bg="white" _hover={{ bg: 'blue.100', borderColor: 'blue.300' }} onClick={onClear}>Clear case filter</Button>
      </Flex>
      {error ? <Text role="alert">Could not load the case summary.</Text> : records === null ? (
        <Box aria-busy="true">
          <Text role="status" srOnly>Loading case summary…</Text>
          <Skeleton height="4" width="40" mb="3" />
          <Skeleton height="4" width="full" />
        </Box>
      ) : (
        <>
          <Text fontWeight="semibold">{records.length} findings in this case</Text>
          <Flex flexWrap="wrap" gap="2" mt="2">
            {[...counts].sort(([a], [b]) => a.localeCompare(b)).map(([type, count]) => (
              <Button
                key={type}
                size="xs"
                variant="outline"
                color="#526175"
                bg={selectedType === type ? '#e2e8f0' : 'white'}
                borderColor={selectedType === type ? '#94a3b8' : '#d6dce4'}
                _hover={{ bg: '#e2e8f0', color: '#17212f', borderColor: '#94a3b8' }}
                aria-label={selectedType === type ? `Clear type filter ${type}` : `Filter by type ${type}: ${count} findings`}
                aria-pressed={selectedType === type}
                onClick={() => onTypeSelect(selectedType === type ? '' : type)}
              >
                {type}: <strong>{count}</strong>
              </Button>
            ))}
          </Flex>
          <Text mt="3" color="fg.muted">Observed range (Europe/Tallinn)</Text>
          <Text>{earliest === null || latest === null ? 'No valid observation dates.' : `${observedDate.format(earliest)} – ${observedDate.format(latest)}`}</Text>
          {missingDates > 0 && <Text mt="1" color="fg.muted">{missingDates} findings without a valid date.</Text>}
          <Text mt="2" fontSize="xs" color="fg.muted">Includes all findings in the case, regardless of search or type filters.</Text>
        </>
      )}
    </Box>
  )
}
