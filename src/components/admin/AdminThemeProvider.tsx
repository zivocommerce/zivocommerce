"use client";

import { createTheme, ThemeProvider } from "@mui/material/styles";

/**
 * MUI theme aligned with `src/styles/backend/variables.css` `--admin-*` tokens.
 * Dialogs portal outside `.admin-layout`, so contained buttons and primary
 * icons take this palette instead of the admin CSS overrides.
 */
const adminTheme = createTheme({
  palette: {
    primary: {
      main: "#1d4e89",
      dark: "#163e6e",
      light: "#3b82f6",
      contrastText: "#f8fafc",
    },
    secondary: {
      main: "#5c6b80",
      contrastText: "#f8fafc",
    },
    success: { main: "#16a34a" },
    warning: { main: "#d97706" },
    error: { main: "#dc2626" },
    info: { main: "#0284c7" },
    text: {
      primary: "#1c2433",
      secondary: "#5c6b80",
      disabled: "#8b97a8",
    },
    background: {
      default: "#f7f8fa",
      paper: "#ffffff",
    },
    divider: "#e3e8ef",
  },
  typography: {
    fontFamily:
      '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    fontSize: 13,
    h4: {
      fontWeight: 600,
      letterSpacing: "-0.02em",
      fontSize: "1.125rem",
    },
    h5: {
      fontWeight: 600,
      letterSpacing: "-0.015em",
      fontSize: "1rem",
    },
    h6: {
      fontWeight: 600,
      fontSize: "0.8125rem",
      lineHeight: 1.4,
    },
    body1: {
      fontSize: "0.8125rem",
    },
    body2: {
      fontSize: "0.75rem",
    },
  },
  shape: {
    borderRadius: 6,
  },
  components: {
    MuiButton: {
      defaultProps: {
        disableElevation: true,
        size: "small",
      },
      styleOverrides: {
        root: {
          textTransform: "none",
          fontWeight: 600,
          fontSize: "0.8125rem",
        },
      },
    },
    MuiIconButton: {
      defaultProps: {
        size: "small",
      },
    },
    MuiTextField: {
      defaultProps: {
        size: "small",
      },
    },
    MuiFormControl: {
      defaultProps: {
        size: "small",
      },
    },
    MuiSelect: {
      defaultProps: {
        size: "small",
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          textTransform: "none",
          fontSize: "0.8125rem",
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
        },
      },
    },
  },
});

export default function AdminThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ThemeProvider theme={adminTheme}>{children}</ThemeProvider>;
}
