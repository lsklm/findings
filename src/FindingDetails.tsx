import { Box, Button, Dialog, Link, Portal, Stack, Text } from '@chakra-ui/react'
import type { Finding } from '../shared/findings'
import { formatObservedAt } from './formatObservedAt'

function sourceLink(value: string): string | undefined {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : undefined
  } catch {
    return undefined
  }
}

export function FindingDetails({ finding, onClose, returnFocus }: {
  finding: Finding | null
  onClose: () => void
  returnFocus: () => HTMLElement | null
}) {
  const href = finding ? sourceLink(finding.sourceUrl) : undefined
  const fields = finding ? [
    ['ID', finding.id],
    ['Case IDs', finding.caseIds.join(', ') || '—'],
    ['Entity', finding.entity],
    ['Type', finding.type],
    ['Observed at (EET/EEST)', formatObservedAt(finding.observedAt)],
    ['Observed at (UTC)', finding.observedAt ?? '—'],
    ['Notes', finding.notes || '—'],
  ] : []

  return (
    <Dialog.Root
      open={finding !== null}
      onOpenChange={({ open }) => { if (!open) onClose() }}
      finalFocusEl={returnFocus}
      size="lg"
      scrollBehavior="inside"
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content mx="4">
            <Dialog.Header>
              <Stack gap="1">
                <Dialog.Title>Finding {finding?.id}</Dialog.Title>
                <Dialog.Description>Details for the selected record.</Dialog.Description>
              </Stack>
            </Dialog.Header>
            <Dialog.Body>
              <Stack as="dl" gap="4">
                {fields.map(([label, value]) => (
                  <Box key={label}>
                    <Text as="dt" fontSize="sm" fontWeight="semibold" color="fg.muted">{label}</Text>
                    <Text as="dd" whiteSpace="pre-wrap" overflowWrap="anywhere">{value}</Text>
                  </Box>
                ))}
                <Box>
                  <Text as="dt" fontSize="sm" fontWeight="semibold" color="fg.muted">Source URL</Text>
                  <Box as="dd" overflowWrap="anywhere">
                    {href ? (
                      <Link href={href} target="_blank" rel="noopener noreferrer" color="blue.600">
                        {finding?.sourceUrl}
                      </Link>
                    ) : <Text>{finding?.sourceUrl || 'No source URL provided.'}</Text>}
                  </Box>
                </Box>
              </Stack>
              <Box as="details" mt="6">
                <Box as="summary" cursor="pointer" fontWeight="semibold">Original record</Box>
                <Box as="pre" mt="3" p="4" bg="gray.50" borderRadius="md" fontSize="sm" whiteSpace="pre-wrap" overflowWrap="anywhere">
                  {finding ? JSON.stringify(finding.original, null, 2) : ''}
                </Box>
              </Box>
            </Dialog.Body>
            <Dialog.Footer>
              <Dialog.CloseTrigger asChild>
                <Button variant="outline">Close</Button>
              </Dialog.CloseTrigger>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
