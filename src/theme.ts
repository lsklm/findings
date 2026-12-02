import { createSystem, defaultConfig, defineConfig } from '@chakra-ui/react'

const config = defineConfig({
  globalCss: {
    body: {
      margin: 0,
      minWidth: '320px',
      minHeight: '100svh',
      color: '#17212f',
      background: '#fafbfc',
      fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    },
  },
})

export const system = createSystem(defaultConfig, config)
