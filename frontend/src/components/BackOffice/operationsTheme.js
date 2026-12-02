import { createTheme } from '@mui/material/styles';
export const operationsColors = {
  primary: '#0B3A63',
  accent: '#005BAC',
  border: '#E2E8F0',
  background: '#F8FAFC',
  text: '#0F172A',
  muted: '#64748B',
  soft: '#E0F2FE'
};
export const operationsCard = {
  border: '1px solid #E2E8F0',
  borderRadius: '12px',
  backgroundColor: '#FFFFFF',
  boxShadow: '0 1px 3px rgba(15,23,42,0.04)'
};
export const operationsTheme = createTheme({
  palette: {
    primary: {
      main: '#005BAC',
      dark: '#0B3A63'
    },
    text: {
      primary: '#0F172A',
      secondary: '#64748B'
    },
    background: {
      default: '#F8FAFC',
      paper: '#FFFFFF'
    },
    divider: '#E2E8F0'
  },
  typography: {
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    fontSize: 13,
    h4: {
      fontSize: '1.45rem',
      fontWeight: 800,
      lineHeight: 1.35,
      color: '#0B3A63'
    },
    h5: {
      fontSize: '1.2rem',
      fontWeight: 750,
      lineHeight: 1.4
    },
    h6: {
      fontSize: '0.9375rem',
      fontWeight: 750,
      lineHeight: 1.5
    },
    body1: {
      fontSize: '0.8125rem',
      lineHeight: 1.65
    },
    body2: {
      fontSize: '0.78125rem',
      lineHeight: 1.6
    },
    caption: {
      fontSize: '0.6875rem',
      lineHeight: 1.6
    },
    overline: {
      fontSize: '0.625rem',
      fontWeight: 700,
      lineHeight: 1.8
    },
    button: {
      fontSize: '0.78125rem',
      fontWeight: 600,
      textTransform: 'none'
    }
  },
  shape: {
    borderRadius: 8
  },
  components: {
    MuiButton: {
      defaultProps: {
        disableElevation: true
      },
      styleOverrides: {
        root: {
          minHeight: 36,
          borderRadius: 8,
          textTransform: 'none',
          whiteSpace: 'nowrap',
          fontWeight: 600
        },
        outlined: {
          borderColor: '#CBD5E1'
        }
      }
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          '&:focus-visible': {
            outline: '2px solid #005BAC',
            outlineOffset: 2
          }
        }
      }
    },
    MuiTextField: {
      defaultProps: {
        size: 'small',
        variant: 'outlined'
      }
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          minHeight: 40,
          fontSize: '0.8125rem',
          borderRadius: 8,
          backgroundColor: '#FAFBFC',
          '& fieldset': {
            borderColor: '#E2E8F0'
          },
          '&:hover fieldset': {
            borderColor: '#CBD5E1'
          }
        },
        input: {
          padding: '10px 12px'
        }
      }
    },
    MuiSelect: {
      styleOverrides: {
        select: {
          display: 'flex',
          alignItems: 'center',
          minWidth: 0
        }
      }
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontSize: '0.78125rem'
        }
      }
    },
    MuiTab: {
      styleOverrides: {
        root: {
          minHeight: 44,
          padding: '10px 16px',
          textTransform: 'none',
          fontSize: '0.78125rem',
          fontWeight: 600,
          minWidth: 0
        }
      }
    },
    MuiTabs: {
      styleOverrides: {
        root: {
          minHeight: 44
        },
        indicator: {
          height: 2
        }
      }
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          padding: '15px 18px',
          borderColor: '#EDF1F5',
          fontSize: '0.8125rem',
          verticalAlign: 'middle'
        },
        head: {
          backgroundColor: '#F8FAFC',
          color: '#64748B',
          fontWeight: 700,
          fontSize: '0.6875rem',
          whiteSpace: 'nowrap'
        }
      }
    },
    MuiTablePagination: {
      styleOverrides: {
        toolbar: {
          minHeight: 56,
          paddingLeft: 18
        },
        selectLabel: {
          fontSize: '0.75rem'
        },
        displayedRows: {
          fontSize: '0.75rem'
        }
      }
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontSize: '0.6875rem',
          fontWeight: 600,
          height: 24,
          borderRadius: 6
        },
        label: {
          paddingLeft: 9,
          paddingRight: 9
        }
      }
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          fontSize: '1rem',
          fontWeight: 750,
          padding: '20px 24px'
        }
      }
    },
    MuiDialogContent: {
      styleOverrides: {
        root: {
          padding: '20px 24px'
        }
      }
    },
    MuiDialogActions: {
      styleOverrides: {
        root: {
          padding: '14px 24px',
          gap: 8,
          borderTop: '1px solid #E2E8F0'
        }
      }
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          fontSize: '0.8125rem',
          minHeight: 36
        }
      }
    }
  }
});
