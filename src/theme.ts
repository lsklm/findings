import { createSystem, defaultConfig, defineConfig } from '@chakra-ui/react'
import lightBackground from './assets/cyber-light.png'
import darkBackground from './assets/cyber-dark.png'

const config = defineConfig({
  theme: {
    recipes: {
      button: {
        base: {
          borderRadius: 'md',
          cursor: 'pointer',
          textDecoration: 'none',
          _focusVisible: { outline: '2px solid', outlineColor: 'strongLine', outlineOffset: '2px' },
        },
        variants: {
          variant: {
            outline: {
              bg: 'buttonSurface', color: 'ink', borderWidth: '1px', borderColor: 'line',
              _hover: { bg: 'hover', borderColor: 'strongLine', textDecoration: 'none' },
              _pressed: { bg: 'hover', borderColor: 'strongLine' },
              _expanded: { bg: 'hover', borderColor: 'strongLine' },
            },
          },
        },
      },
    },
    semanticTokens: {
      colors: {
        bg: {
          DEFAULT: { value: { _light: '#ffffff', _dark: '#182b42' } },
          panel: { value: { _light: '#ffffff', _dark: '#182b42' } },
          subtle: { value: { _light: '{colors.gray.50}', _dark: '#203650' } },
          muted: { value: { _light: '{colors.gray.100}', _dark: '#263e59' } },
          emphasized: { value: { _light: '{colors.gray.200}', _dark: '#324e6d' } },
        },
        border: {
          DEFAULT: { value: { _light: '{colors.gray.200}', _dark: '#354f6d' } },
          muted: { value: { _light: '{colors.gray.100}', _dark: '#2a425d' } },
        },
        page: { value: { _light: '#fafbfc', _dark: '#101722' } },
        ink: { value: { _light: '#17212f', _dark: '#e5edf7' } },
        slate: { value: { _light: '#526175', _dark: '#b8c5d6' } },
        surface: { value: { _light: '#ffffff', _dark: '#182b42' } },
        summary: { value: { _light: '#eef2f6', _dark: '#243344' } },
        buttonSurface: { value: { _light: '#ffffff', _dark: '#263e59' } },
        tableButton: { value: { _light: '#edf1f5', _dark: '#263e59' } },
        soft: { value: { _light: '#f1f4f7', _dark: '#203650' } },
        hover: { value: { _light: '#e2e8f0', _dark: '#324e6d' } },
        line: { value: { _light: '#d6dce4', _dark: '#3a4b60' } },
        strongLine: { value: { _light: '#94a3b8', _dark: '#748ba8' } },
      },
    },
  },
  globalCss: {
    body: {
      margin: 0,
      minWidth: '320px',
      minHeight: '100svh',
      color: 'ink',
      background: 'page',
      backgroundImage: `url("${lightBackground}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundAttachment: 'fixed',
      backgroundRepeat: 'no-repeat',
      _dark: { backgroundImage: `url("${darkBackground}")` },
      fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    },
  },
})

export const system = createSystem(defaultConfig, config)
