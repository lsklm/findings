import { Box, Flex, Heading, Icon, Input } from '@chakra-ui/react'

function App() {
  return (
    <Box
      as="main"
      width="full"
      maxWidth="640px"
      mx="auto"
      pt="clamp(100px, 24vh, 240px)"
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
          aria-label="Search investigation findings"
          placeholder="Search investigation findings…"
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
    </Box>
  )
}

export default App
