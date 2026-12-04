import { Box, Button, Dialog, Link, Portal, Text } from '@chakra-ui/react'
import type { Finding } from '../shared/findings'
import { formatObservedAt } from './formatObservedAt'
import { sourceLink } from './sourceLink'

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
  ] : []

  return (
    <Dialog.Root
      open={finding !== null}
      onOpenChange={({ open }) => { if (!open) onClose() }}
      finalFocusEl={returnFocus}
      size="xl"
      scrollBehavior="inside"
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content mx="4">
            <Dialog.Header pt="4" pb="2">
                <Dialog.Title>Finding {finding?.id}</Dialog.Title>
                <Dialog.Description srOnly>Details for the selected record.</Dialog.Description>
            </Dialog.Header>
            <Dialog.Body pt="2" pb="6">
              <Box as="dl" display="grid" gridTemplateColumns={{ base: '1fr', md: '1fr 1fr' }} columnGap="5" rowGap="3">
                {fields.map(([label, value]) => (
                  <Box key={label} minWidth="0">
                    <Text as="dt" mb="0" fontSize="sm" fontWeight="semibold" color="fg.muted">{label}</Text>
                    <Text as="dd" lineHeight="1.7" whiteSpace="pre-wrap" overflowWrap="anywhere">{value}</Text>
                  </Box>
                ))}
                <Box gridColumn="1 / -1" p="4" bg="gray.50" borderRadius="md">
                  <Text as="dt" mb="2" fontSize="sm" fontWeight="semibold" color="fg.muted">Notes</Text>
                  <Text as="dd" lineHeight="1.8" whiteSpace="pre-wrap" overflowWrap="anywhere">{finding?.notes || 'No notes provided.'}</Text>
                </Box>
                <Box gridColumn="1 / -1" minWidth="0">
                  <Text as="dt" mb="1" fontSize="sm" fontWeight="semibold" color="fg.muted">Source URL</Text>
                  <Box as="dd" lineHeight="1.7" overflowWrap="anywhere">
                    {href ? (
                      <Link href={href} target="_blank" rel="noopener noreferrer" color="blue.600" textDecoration="none" _hover={{ textDecoration: 'underline' }}>
                        {finding?.sourceUrl}
                      </Link>
                    ) : <Text>{finding?.sourceUrl || 'No source URL provided.'}</Text>}
                  </Box>
                </Box>
              </Box>
              <Box as="section" aria-labelledby="original-record-heading" mt="7" pt="5" borderTopWidth="1px">
                <Text as="h3" id="original-record-heading" fontSize="lg" fontWeight="semibold">Original record</Text>
                <Box as="pre" mt="3" p={{ base: '4', md: '5' }} bg="gray.50" borderWidth="1px" borderColor="gray.200" borderRadius="md" fontSize="sm" lineHeight="1.8" whiteSpace="pre-wrap" overflowWrap="anywhere">
                  {finding ? JSON.stringify(finding.original, null, 2) : ''}
                </Box>
              </Box>
            </Dialog.Body>
            <Dialog.Footer borderTopWidth="1px">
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
