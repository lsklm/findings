export function applyColorMode(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.classList.toggle('light', !dark)
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
}

export function initializeColorMode() {
  let preference: string | null = null
  try { preference = localStorage.getItem('findings-color-mode') } catch { /* Storage may be unavailable. */ }
  applyColorMode(preference === 'dark' || (preference !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches))
}
