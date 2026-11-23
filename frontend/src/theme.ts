import { createTheme } from '@mui/material/styles'

export const lucillesTheme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#154722',      // Deep forest green from the Lucille's emblem
      light: '#2A6B3B',
      dark: '#0B2912',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#B68B22',      // Burnished gold accent from emblem typography
      light: '#D4AF37',
      dark: '#856210',
      contrastText: '#FFFFFF',
    },
    background: {
      default: '#FAF9F5',   // Warm alabaster canvas
      paper: '#FFFFFF',
    },
    text: {
      primary: '#18241B',
      secondary: '#526156',
    },
    divider: '#E6E2D6',
    success: {
      main: '#1E6F3D',      // Completely Free bucket
      light: '#E8F5EC',
      dark: '#124726',
    },
    warning: {
      main: '#B87A14',      // Free (Same-Day Event) bucket
      light: '#FEF6E6',
      dark: '#7A4F08',
    },
    error: {
      main: '#B43C3C',      // Unavailable / Booked bucket
      light: '#FDECEC',
      dark: '#7A2222',
    },
  },
  shape: {
    borderRadius: 14,
  },
  typography: {
    fontFamily: '"Commissioner", -apple-system, BlinkMacSystemFont, sans-serif',
    h1: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 700, letterSpacing: '-0.02em' },
    h2: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 700, letterSpacing: '-0.015em' },
    h3: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 600, letterSpacing: '-0.01em' },
    h4: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 600 },
    h5: { fontWeight: 600 },
    h6: { fontWeight: 600 },
    button: {
      textTransform: 'none',
      fontWeight: 600,
    },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          paddingInline: 18,
          paddingBlock: 9,
          boxShadow: 'none',
          '&:hover': {
            boxShadow: 'none',
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          border: '1px solid #E6E2D6',
          boxShadow: '0 2px 10px rgba(21, 71, 34, 0.04)',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        rounded: {
          borderRadius: 16,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          fontWeight: 500,
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          paddingBlock: 16,
          borderBottomColor: '#EDEAE0',
        },
        head: {
          fontWeight: 600,
          color: '#526156',
          backgroundColor: '#F5F3EC',
        },
      },
    },
  },
})