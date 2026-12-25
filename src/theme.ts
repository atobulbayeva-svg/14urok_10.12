import { createTheme } from '@mui/material/styles'

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'data-theme' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: '#9c4a26', contrastText: '#ffffff' },
        secondary: { main: '#3a3836', contrastText: '#ffffff' },
        background: { default: '#f4efe4', paper: '#fffdf8' },
        text: { primary: '#2b2926', secondary: '#6f685e' },
        divider: '#e2dacb',
      },
    },
    dark: {
      palette: {
        primary: { main: '#e2a27d', contrastText: '#1b1a18' },
        secondary: { main: '#f1e8d5', contrastText: '#1b1a18' },
        background: { default: '#1b1a18', paper: '#262421' },
        text: { primary: '#f1e8d5', secondary: '#b5ab99' },
        divider: '#3b3833',
      },
    },
  },
  typography: {
    fontFamily: "'Manrope', system-ui, sans-serif",
    h1: { fontWeight: 800, fontSize: 'clamp(2.3rem, 5.2vw, 4rem)', lineHeight: 1.15, letterSpacing: '-0.02em' },
    h2: { fontWeight: 800, fontSize: 'clamp(1.6rem, 3vw, 2.2rem)', lineHeight: 1.2, letterSpacing: '-0.02em' },
    h3: { fontWeight: 700, fontSize: '1.1rem', lineHeight: 1.3 },
    button: { fontWeight: 700 },
  },
  shape: { borderRadius: 12 },
})
