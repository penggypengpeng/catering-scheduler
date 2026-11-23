import {
  Avatar,
  Box,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from "@mui/material";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import CelebrationIcon from "@mui/icons-material/Celebration";
import GroupsIcon from "@mui/icons-material/Groups";

export type NavSection = "availability" | "events" | "employees";

const DRAWER_WIDTH = 272;

interface AppShellProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  children: React.ReactNode;
}

export function AppShell({
  activeSection,
  onNavigate,
  children,
}: AppShellProps) {
  const navItems: {
    id: NavSection;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "availability",
      label: "Daily Availability",
      subtitle: "Check free & on-call staff",
      icon: <EventAvailableIcon />,
    },
    {
      id: "events",
      label: "Catering Events",
      subtitle: "Bookings & event rosters",
      icon: <CelebrationIcon />,
    },
    {
      id: "employees",
      label: "Staff Directory",
      subtitle: "Roles & opt-in/out logs",
      icon: <GroupsIcon />,
    },
  ];

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        bgcolor: "background.default",
      }}
    >
      <Drawer
        variant="permanent"
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: DRAWER_WIDTH,
            boxSizing: "border-box",
            bgcolor: "primary.main",
            color: "primary.contrastText",
            borderRight: "none",
            borderRadius: 0,
            px: 2,
            py: 3,
          },
        }}
      >
        {/* Brand Header */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.75,
            px: 1,
            pb: 3,
            mb: 2,
            borderBottom: "1px solid rgba(255, 255, 255, 0.14)",
          }}
        >
          <Avatar
            src="/lucilles-logo.png"
            alt="Lucille's Premium Catering"
            sx={{
              width: 52,
              height: 52,
              border: "2px solid",
              borderColor: "secondary.light",
              bgcolor: "#0B2912",
            }}
          />
          <Box>
            <Typography
              variant="h6"
              sx={{
                fontFamily: '"Fraunces", Georgia, serif',
                fontSize: "1.15rem",
                lineHeight: 1.2,
                color: "#F7E7B4",
              }}
            >
              Lucille&apos;s
            </Typography>
            <Typography
              variant="caption"
              sx={{
                color: "rgba(255, 255, 255, 0.78)",
                letterSpacing: "0.04em",
              }}
            >
              PREMIUM CATERING
            </Typography>
          </Box>
        </Box>

        {/* Navigation Links */}
        <List sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {navItems.map((item) => {
            const selected = activeSection === item.id;
            return (
              <ListItemButton
                key={item.id}
                selected={selected}
                onClick={() => onNavigate(item.id)}
                sx={{
                  borderRadius: 3,
                  py: 1.4,
                  px: 1.75,
                  color: selected ? "#FFFFFF" : "rgba(255, 255, 255, 0.78)",
                  bgcolor: selected
                    ? "rgba(182, 139, 34, 0.24)"
                    : "transparent",
                  border: selected
                    ? "1px solid rgba(212, 175, 55, 0.5)"
                    : "1px solid transparent",
                  "&:hover": {
                    bgcolor: selected
                      ? "rgba(182, 139, 34, 0.3)"
                      : "rgba(255, 255, 255, 0.08)",
                  },
                  "&.Mui-selected": {
                    bgcolor: "rgba(182, 139, 34, 0.24)",
                  },
                }}
              >
                <ListItemIcon
                  sx={{
                    minWidth: 38,
                    color: selected
                      ? "secondary.light"
                      : "rgba(255, 255, 255, 0.72)",
                  }}
                >
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  secondary={item.subtitle}
                  slotProps={{
                    primary: {
                      sx: { fontWeight: 600, fontSize: "0.95rem" },
                    },
                    secondary: {
                      sx: {
                        fontSize: "0.75rem",
                        color: "rgba(255, 255, 255, 0.65)",
                      },
                    },
                  }}
                />
              </ListItemButton>
            );
          })}
        </List>
      </Drawer>

      {/* Main Content Area */}
      <Box
        component="main"
        sx={{ flexGrow: 1, p: { xs: 3, md: 5 }, maxWidth: 1380 }}
      >
        {children}
      </Box>
    </Box>
  );
}
