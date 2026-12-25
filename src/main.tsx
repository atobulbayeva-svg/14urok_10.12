import CssBaseline from '@mui/material/CssBaseline'
import GlobalStyles from '@mui/material/GlobalStyles'
import { ThemeProvider } from '@mui/material/styles'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { theme } from './theme.ts'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme} modeStorageKey="theme">
      <CssBaseline />
      <GlobalStyles
        styles={{
          html: { scrollBehavior: 'smooth', scrollPaddingTop: '8rem' },
          '@media (min-width: 900px)': { html: { scrollPaddingTop: '5.5rem' } },
          '@media (prefers-reduced-motion: reduce)': {
            '*, *::before, *::after': { animation: 'none !important', transition: 'none !important' },
            html: { scrollBehavior: 'auto' },
          },
        }}
      />
      <App />
    </ThemeProvider>
  </StrictMode>,
)
