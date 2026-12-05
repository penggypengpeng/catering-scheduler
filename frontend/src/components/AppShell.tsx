import {
  Avatar,
  Box,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from '@mui/material'
import EventAvailableIcon from '@mui/icons-material/EventAvailable'
import CelebrationIcon from '@mui/icons-material/Celebration'
import GroupsIcon from '@mui/icons-material/Groups'

export type NavSection = 'availability' | 'events' | 'employees'

const DRAWER_WIDTH = 256

interface AppShellProps {
  activeSection: NavSection
  onNavigate: (section: NavSection) => void
  children: React.ReactNode
}

export function AppShell({ activeSection, onNavigate, children }: AppShellProps) {
  const navItems: { id: NavSection; label: string; icon: React.ReactNode }[] = [
    {
      id: 'availability',
      label: 'Daily Availability',
      icon: <EventAvailableIcon fontSize="small" />,
    },
    {
      id: 'events',
      label: 'Catering Events',
      icon: <CelebrationIcon fontSize="small" />,
    },
    {
      id: 'employees',
      label: 'Staff Directory',
      icon: <GroupsIcon fontSize="small" />,
    },
  ]

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', width: '100%', bgcolor: 'background.default' }}>
      <Drawer
        variant="permanent"
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: DRAWER_WIDTH,
            boxSizing: 'border-box',
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            borderRight: 'none',
            borderRadius: 0,
            px: 2,
            py: 3,
          },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            px: 1,
            pb: 2.5,
            mb: 2,
            borderBottom: '1px solid rgba(255, 255, 255, 0.14)',
          }}
        >
          <Avatar
            src="/lucilles-logo.png"
            alt="Lucille's Premium Catering"
            sx={{
              width: 46,
              height: 46,
              border: '1.5px solid',
              borderColor: 'secondary.light',
              bgcolor: '#0B2912',
            }}
          />
          <Box>
            <Typography
              variant="h6"
              sx={{
                fontFamily: '"Fraunces", Georgia, serif',
                fontSize: '1.1rem',
                lineHeight: 1.15,
                color: '#F7E7B4',
              }}
            >
              Lucille&apos;s
            </Typography>
            <Typography
              variant="caption"
              sx={{
                color: 'rgba(255, 255, 255, 0.72)',
                letterSpacing: '0.06em',
                fontSize: '0.68rem',
              }}
            >
              PREMIUM CATERING
            </Typography>
          </Box>
        </Box>

        <List sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
          {navItems.map((item) => {
            const selected = activeSection === item.id
            return (
              <ListItemButton
                key={item.id}
                selected={selected}
                onClick={() => onNavigate(item.id)}
                sx={{
                  borderRadius: '10px',
                  py: 1.2,
                  px: 1.5,
                  color: selected ? '#FFFFFF' : 'rgba(255, 255, 255, 0.76)',
                  bgcolor: selected ? 'rgba(182, 139, 34, 0.24)' : 'transparent',
                  border: selected
                    ? '1px solid rgba(212, 175, 55, 0.45)'
                    : '1px solid transparent',
                  '&:hover': {
                    bgcolor: selected
                      ? 'rgba(182, 139, 34, 0.3)'
                      : 'rgba(255, 255, 255, 0.08)',
                  },
                  '&.Mui-selected': {
                    bgcolor: 'rgba(182, 139, 34, 0.24)',
                  },
                }}
              >
                <ListItemIcon
                  sx={{
                    minWidth: 34,
                    color: selected ? 'secondary.light' : 'rgba(255, 255, 255, 0.68)',
                  }}
                >
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  slotProps={{
                    primary: {
                      sx: { fontWeight: selected ? 600 : 500, fontSize: '0.92rem' },
                    },
                  }}
                />
              </ListItemButton>
            )
          })}
        </List>
      </Drawer>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          py: { xs: 3, md: 4.5 },
          px: { xs: 3, md: 5, xl: 7 },
        }}
      >
        {children}
      </Box>
    </Box>
  )
}