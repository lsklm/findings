import { Box, Button, Flex, Text } from '@chakra-ui/react'
import type { Finding } from '../shared/findings'
import { timelineDays } from './timelineData'

export function CaseTimeline({ records, type, selectedDay, onSelect }: {
  records: Finding[]; type: string; selectedDay: string; onSelect: (day: string) => void
}) {
  const { bins, undated } = timelineDays(records, type)
  const maximum = Math.max(1, ...bins.map(({ count }) => count))
  const label = (day: string) => day.split('-').reverse().join('.')
  return (
    <Box mt="4" pt="4" borderTopWidth="1px" borderColor="line">
      <Flex align="center" justify="space-between" gap="2" flexWrap="wrap">
        <Text as="h3" fontWeight="semibold">Daily activity{type ? ` · ${type}` : ''}</Text>
        {selectedDay && <Button size="xs" variant="outline" onClick={() => onSelect('')}>Clear date: {label(selectedDay)}</Button>}
      </Flex>
      <Text fontSize="xs" color="fg.muted" mt="1">Findings per day · Tallinn time · click a bar to filter. Follows type; ignores text search.</Text>
      {bins.length ? (
        <Box overflowX="auto" mt="3" pb="2" role="group" aria-label="Daily findings timeline">
          <Flex gap="1" align="flex-end" minWidth={`${bins.length * 28}px`}>
            {bins.map(({ day, count }, index) => (
              <Box key={day} flex="1" minWidth="24px" textAlign="center">
                <Button
                  variant="plain" width="full" minWidth="0" height="100px" p="0" alignItems="flex-end"
                  aria-label={`${label(day)}: ${count} findings${selectedDay === day ? ', clear date filter' : ', filter by date'}`}
                  aria-pressed={selectedDay === day}
                  title={`${label(day)}: ${count} findings`}
                  onClick={() => onSelect(selectedDay === day ? '' : day)}
                  _hover={{ bg: 'hover' }}
                >
                  <Box width="full" height={`${count ? Math.max(8, count / maximum * 100) : 2}px`} bg={selectedDay === day ? 'fg.info' : 'strongLine'} borderRadius="sm" />
                </Button>
                <Text fontSize="9px" mt="1" height="4" whiteSpace="nowrap">{index % 7 === 0 || index === bins.length - 1 ? day.slice(5).split('-').reverse().join('.') : ''}</Text>
              </Box>
            ))}
          </Flex>
          <Flex justify="space-between" mt="1" fontSize="xs" color="fg.muted"><Text>{label(bins[0].day)}</Text><Text>Highest bar: {maximum} findings/day</Text><Text>{label(bins[bins.length - 1].day)}</Text></Flex>
        </Box>
      ) : <Text mt="2" color="fg.muted">No dated findings to chart.</Text>}
      {undated > 0 && <Text mt="1" fontSize="xs" color="fg.muted">{undated} undated findings excluded from the timeline.</Text>}
    </Box>
  )
}
