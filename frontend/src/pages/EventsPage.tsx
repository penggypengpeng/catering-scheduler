import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined'
import { useFilterState, type EventStatusFilter } from '../context/FilterContext'
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs, { Dayjs } from "dayjs";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  FormControl,
  FormControlLabel,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  Skeleton,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { DateTimePicker } from "@mui/x-date-pickers";
import AddIcon from "@mui/icons-material/Add";
import PlaceIcon from "@mui/icons-material/Place";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import PersonRemoveIcon from "@mui/icons-material/PersonRemove";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import ClearIcon from "@mui/icons-material/Clear";
import { api } from "../api/client";
import type {
  CateringEvent,
  EventStatus,
  RosterMemberView,
} from "../api/types";

const STATUS_META: Record<
  EventStatus,
  { label: string; accent: string; chipBg: string; chipColor: string }
> = {
  inquiry: {
    label: "Inquiry",
    accent: "#B87A14",
    chipBg: "#FEF6E6",
    chipColor: "#7A4F08",
  },
  confirmed: {
    label: "Confirmed",
    accent: "#1E6F3D",
    chipBg: "#E8F5EC",
    chipColor: "#124726",
  },
  completed: {
    label: "Completed",
    accent: "#6E7B71",
    chipBg: "#EFECE4",
    chipColor: "#455148",
  },
  cancelled: {
    label: "Cancelled",
    accent: "#B43C3C",
    chipBg: "#FDECEC",
    chipColor: "#7A2222",
  },
};

export function EventsPage() {
  const [createOpen, setCreateOpen] = useState(false)
  const [activeEventId, setActiveEventId] = useState<string | null>(null)
  const { eventFilters, setEventFilters, resetEventFilters } = useFilterState()
  const { statusFilter, searchQuery, upcomingOnly } = eventFilters

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events'],
    queryFn: () => api.getEvents(),
  })

  const statusCounts = useMemo(() => {
    const now = dayjs()
    const base = upcomingOnly ? events.filter((e) => dayjs(e.ends_at).isAfter(now)) : events
    return {
      all: base.length,
      inquiry: base.filter((e) => e.status === 'inquiry').length,
      confirmed: base.filter((e) => e.status === 'confirmed').length,
      completed: base.filter((e) => e.status === 'completed').length,
      cancelled: base.filter((e) => e.status === 'cancelled').length,
    }
  }, [events, upcomingOnly])

  const filteredEvents = useMemo(() => {
    const now = dayjs()
    const q = searchQuery.trim().toLowerCase()

    return events.filter((ev) => {
      if (upcomingOnly && !dayjs(ev.ends_at).isAfter(now)) {
        return false
      }
      if (statusFilter !== 'all' && ev.status !== statusFilter) {
        return false
      }
      if (q) {
        const matchTitle = ev.title.toLowerCase().includes(q)
        const matchClient = ev.client_name.toLowerCase().includes(q)
        const matchVenue = ev.venue.toLowerCase().includes(q)
        if (!matchTitle && !matchClient && !matchVenue) {
          return false
        }
      }
      return true
    })
  }, [events, statusFilter, searchQuery, upcomingOnly])

  const hasFilters = statusFilter !== 'all' || searchQuery.trim() !== '' || upcomingOnly

  return (
    <Stack spacing={3}>
      {/* Top Bar */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'center' },
        }}
      >
        <Typography variant="h3" color="primary.main">
          Catering Events
        </Typography>

        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setCreateOpen(true)}
        >
          New Event
        </Button>
      </Stack>

      {/* Unified Ledger Surface */}
      <Box
        sx={{
          bgcolor: 'background.paper',
          borderRadius: '14px',
          border: '1px solid',
          borderColor: 'divider',
          overflow: 'hidden',
        }}
      >
        {/* Status Tabs */}
        <Tabs
          value={statusFilter}
          onChange={(_, val: EventStatusFilter) =>
            setEventFilters((prev) => ({ ...prev, statusFilter: val }))
          }
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            px: 2,
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: '#F8F6F0',
            '& .MuiTab-root': {
              py: 1.75,
              minHeight: 48,
              fontSize: '0.88rem',
              fontVariantNumeric: 'tabular-nums',
            },
          }}
        >
          <Tab value="all" label={`All (${statusCounts.all})`} />
          <Tab value="inquiry" label={`Inquiries (${statusCounts.inquiry})`} />
          <Tab value="confirmed" label={`Confirmed (${statusCounts.confirmed})`} />
          <Tab value="completed" label={`Completed (${statusCounts.completed})`} />
          <Tab value="cancelled" label={`Cancelled (${statusCounts.cancelled})`} />
        </Tabs>

        {/* Search & Upcoming Controls */}
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{
            px: 2.5,
            py: 2,
            borderBottom: '1px solid',
            borderColor: 'divider',
            alignItems: { xs: 'stretch', sm: 'center' },
            justifyContent: 'space-between',
          }}
        >
          <TextField
            size="small"
            placeholder="Filter by event, client, or venue..."
            value={searchQuery}
            onChange={(e) =>
              setEventFilters((prev) => ({ ...prev, searchQuery: e.target.value }))
            }
            sx={{ minWidth: { xs: '100%', sm: 320 } }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                  </InputAdornment>
                ),
                endAdornment: searchQuery ? (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      onClick={() =>
                        setEventFilters((prev) => ({ ...prev, searchQuery: '' }))
                      }
                    >
                      <ClearIcon fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              },
            }}
          />

          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={upcomingOnly}
                  onChange={(e) =>
                    setEventFilters((prev) => ({ ...prev, upcomingOnly: e.target.checked }))
                  }
                />
              }
              label={
                <Typography variant="body2" color="text.secondary">
                  Upcoming only
                </Typography>
              }
            />
            {hasFilters && (
              <Button
                size="small"
                color="secondary"
                onClick={resetEventFilters}
                sx={{ py: 0.5, minHeight: 0 }}
              >
                Reset
              </Button>
            )}
          </Stack>
        </Stack>

        {/* Event Rows */}
        {isLoading ? (
          <Stack spacing={0} divider={<Divider />}>
            {[1, 2, 3].map((n) => (
              <Box key={n} sx={{ p: 2.5 }}>
                <Skeleton variant="rounded" height={54} />
              </Box>
            ))}
          </Stack>
        ) : filteredEvents.length === 0 ? (
          <Box sx={{ py: 8, px: 3, textAlign: 'center' }}>
            <Typography variant="h6" color="text.secondary">
              {events.length === 0 ? 'No catering events yet' : 'No events match your filters'}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
              {events.length === 0
                ? 'Create an inquiry or confirmed booking to begin staffing your roster.'
                : 'Clear active filters or create a new catering event.'}
            </Typography>
            {events.length > 0 && (
              <Button variant="outlined" size="small" onClick={resetEventFilters}>
                Clear Filters
              </Button>
            )}
          </Box>
        ) : (
          <Stack divider={<Divider />}>
            {filteredEvents.map((ev) => (
              <EventLedgerRow
                key={ev.event_id}
                event={ev}
                selected={activeEventId === ev.event_id}
                onSelect={() => setActiveEventId(ev.event_id)}
              />
            ))}
          </Stack>
        )}
      </Box>

      <CreateEventDialog open={createOpen} onClose={() => setCreateOpen(false)} />

      <EventRosterDrawer
        eventId={activeEventId}
        onClose={() => setActiveEventId(null)}
      />
    </Stack>
  )
}

function EventLedgerRow({
  event,
  selected,
  onSelect,
}: {
  event: CateringEvent
  selected: boolean
  onSelect: () => void
}) {
  const start = dayjs(event.starts_at)
  const end = dayjs(event.ends_at)
  const isOvernight = !start.isSame(end, 'day')
  const meta = STATUS_META[event.status]
  const isConfirmedUnstaffed = event.status === 'confirmed' && event.roster_count === 0

  return (
    <Box
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect()
        }
      }}
      sx={{
        px: 2.5,
        py: 2.25,
        cursor: 'pointer',
        display: 'grid',
        gridTemplateColumns: {
          xs: '68px 1fr',
          md: '76px minmax(0, 1.3fr) minmax(0, 1fr) 260px',
        },
        alignItems: 'center',
        gap: { xs: 2, md: 3 },
        borderLeft: '4px solid',
        borderLeftColor: meta.accent,
        bgcolor: selected ? '#F6F4EC' : 'transparent',
        transition: 'background-color 120ms ease',
        '&:hover': {
          bgcolor: '#FAF8F2',
        },
      }}
    >
      {/* Calendar Date Block */}
      <Box
        sx={{
          textAlign: 'center',
          py: 0.75,
          px: 1,
          borderRadius: '10px',
          bgcolor: '#F5F3EC',
          border: '1px solid',
          borderColor: 'divider',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <Typography
          variant="caption"
          sx={{
            display: 'block',
            fontWeight: 700,
            letterSpacing: '0.06em',
            color: 'secondary.dark',
            lineHeight: 1.1,
          }}
        >
          {start.format('MMM').toUpperCase()}
        </Typography>
        <Typography
          sx={{
            fontFamily: '"Fraunces", Georgia, serif',
            fontWeight: 700,
            fontSize: '1.35rem',
            lineHeight: 1.15,
            color: 'primary.main',
          }}
        >
          {start.format('DD')}
        </Typography>
        <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', fontSize: '0.7rem' }}>
          {start.format('ddd')}
        </Typography>
      </Box>

      {/* Event Title & Client */}
      <Box sx={{ minWidth: 0 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography
            variant="h6"
            sx={{
              fontSize: '1.02rem',
              color: 'text.primary',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {event.title}
          </Typography>
          {isOvernight && (
            <Chip
              label="Overnight"
              size="small"
              variant="outlined"
              color="secondary"
              sx={{ height: 22, fontSize: '0.72rem' }}
            />
          )}
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
          {event.client_name}
        </Typography>
      </Box>

      {/* Time & Venue */}
      <Stack
        spacing={0.4}
        sx={{
          gridColumn: { xs: '2 / -1', md: 'auto' },
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
          <AccessTimeIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {isOvernight
              ? `${start.format('h:mm A')} → ${end.format('MMM D, h:mm A')}`
              : `${start.format('h:mm A')} – ${end.format('h:mm A')}`}
          </Typography>
        </Stack>
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
          <PlaceIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
          <Typography variant="body2" color="text.secondary">
            {event.venue}
          </Typography>
        </Stack>
      </Stack>

      {/* Headcount, Status Pill & Action */}
      <Stack
        direction="row"
        spacing={1.5}
        sx={{
          gridColumn: { xs: '2 / -1', md: 'auto' },
          justifyContent: { xs: 'flex-start', md: 'flex-end' },
          alignItems: 'center',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <Stack
          direction="row"
          spacing={0.5}
          sx={{
            alignItems: 'center',
            color: isConfirmedUnstaffed ? 'warning.dark' : 'text.secondary',
          }}
        >
          <GroupsOutlinedIcon sx={{ fontSize: 16 }} />
          <Typography variant="caption" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
            {event.roster_count === 0 ? 'Unstaffed' : `${event.roster_count} staff`}
          </Typography>
        </Stack>

        <Chip
          label={meta.label}
          size="small"
          sx={{
            bgcolor: meta.chipBg,
            color: meta.chipColor,
            fontWeight: 600,
          }}
        />

        <Typography
          variant="body2"
          color="primary.main"
          sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}
        >
          Roster →
        </Typography>
      </Stack>
    </Box>
  )
}

function CreateEventDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [venue, setVenue] = useState("");
  const [status, setStatus] = useState<EventStatus>("inquiry");
  const [startsAt, setStartsAt] = useState<Dayjs | null>(
    dayjs().add(1, "day").hour(17).minute(0).second(0),
  );
  const [endsAt, setEndsAt] = useState<Dayjs | null>(
    dayjs().add(1, "day").hour(22).minute(0).second(0),
  );
  const [error, setError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: api.createEvent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      setTitle("");
      setClientName("");
      setVenue("");
      setStatus("inquiry");
      setError(null);
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  const applyPreset = (hours: number, overnight = false) => {
    const base = startsAt ?? dayjs().add(1, "day").hour(17).minute(0).second(0);
    if (overnight) {
      const eveningStart = base.hour(20).minute(0).second(0);
      setStartsAt(eveningStart);
      setEndsAt(eveningStart.add(6, "hour"));
    } else {
      setStartsAt(base);
      setEndsAt(base.add(hours, "hour"));
    }
  };

  const crossesMidnight = Boolean(
    startsAt &&
    endsAt &&
    endsAt.isAfter(startsAt) &&
    !startsAt.isSame(endsAt, "day"),
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startsAt || !endsAt || !endsAt.isAfter(startsAt)) {
      setError("End date & time must be after start date & time.");
      return;
    }
    createMutation.mutate({
      title,
      client_name: clientName,
      venue,
      starts_at: startsAt.format("YYYY-MM-DDTHH:mm:ss"),
      ends_at: endsAt.format("YYYY-MM-DDTHH:mm:ss"),
      status,
    });
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <form onSubmit={handleSubmit}>
        <DialogTitle sx={{ fontFamily: '"Fraunces", Georgia, serif' }}>
          New Catering Event
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.25} sx={{ mt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}

            <TextField
              label="Event Title"
              placeholder="e.g. Reyes Wedding Reception"
              required
              fullWidth
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                label="Client Name"
                required
                fullWidth
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
              />
              <FormControl fullWidth>
                <InputLabel id="new-event-status-label">
                  Initial Status
                </InputLabel>
                <Select
                  labelId="new-event-status-label"
                  label="Initial Status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as EventStatus)}
                >
                  <MenuItem value="inquiry">Inquiry (Draft)</MenuItem>
                  <MenuItem value="confirmed">Confirmed</MenuItem>
                </Select>
              </FormControl>
            </Stack>

            <TextField
              label="Venue / Location"
              required
              fullWidth
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
            />

            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              sx={{ alignItems: "center", flexWrap: "wrap" }}
            >
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ mr: 0.5 }}
              >
                Quick window:
              </Typography>
              <Chip
                label="4 hrs"
                size="small"
                clickable
                onClick={() => applyPreset(4)}
              />
              <Chip
                label="6 hrs"
                size="small"
                clickable
                onClick={() => applyPreset(6)}
              />
              <Chip
                label="Overnight (8 PM – 2 AM)"
                size="small"
                clickable
                onClick={() => applyPreset(6, true)}
              />
            </Stack>

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <DateTimePicker
                label="Starts At"
                value={startsAt}
                onChange={(val) => setStartsAt(val)}
                slotProps={{ textField: { fullWidth: true } }}
              />
              <DateTimePicker
                label="Ends At"
                value={endsAt}
                minDateTime={startsAt ?? undefined}
                onChange={(val) => setEndsAt(val)}
                slotProps={{ textField: { fullWidth: true } }}
              />
            </Stack>

            {crossesMidnight && (
              <Typography
                variant="caption"
                color="secondary.dark"
                sx={{ fontWeight: 600 }}
              >
                Crosses midnight — resolver will require staff availability
                across both calendar dates.
              </Typography>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={createMutation.isPending}
          >
            {status === "confirmed" ? "Create & Confirm" : "Save Inquiry"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function EventRosterDrawer({
  eventId,
  onClose,
}: {
  eventId: string | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);
  const [candidateSearch, setCandidateSearch] = useState("");
  const [candidateRoleFilter, setCandidateRoleFilter] = useState<string>("all");
  const [roleOverrides, setRoleOverrides] = useState<Record<string, string>>(
    {},
  );

  const { data: roles = [] } = useQuery({
    queryKey: ["roles"],
    queryFn: api.getRoles,
  });

  const { data: detail } = useQuery({
    queryKey: ["event-detail", eventId],
    queryFn: () => api.getEventDetail(eventId!),
    enabled: Boolean(eventId),
  });

  const event = detail?.event;
  const roster = detail?.roster ?? [];
  const assignedIds = useMemo(
    () => new Set(roster.map((r) => r.employee_id)),
    [roster],
  );

  const { data: candidates = [] } = useQuery({
    queryKey: [
      "event-candidates",
      event?.event_id,
      event?.starts_at,
      event?.ends_at,
    ],
    queryFn: () =>
      api.resolveAvailability({
        starts_at: event!.starts_at,
        ends_at: event!.ends_at,
        exclude_event_id: event!.event_id,
      }),
    enabled: Boolean(event),
  });

  const invalidateAll = () => {
    setActionError(null);
    queryClient.invalidateQueries({ queryKey: ["event-detail", eventId] });
    queryClient.invalidateQueries({ queryKey: ["events"] });
    queryClient.invalidateQueries({ queryKey: ["resolve-availability"] });
    queryClient.invalidateQueries({ queryKey: ["event-candidates"] });
  };

  const assignMutation = useMutation({
    mutationFn: ({
      employeeId,
      roleId,
    }: {
      employeeId: string;
      roleId?: string;
    }) => api.assignEmployee(eventId!, employeeId, roleId),
    onSuccess: invalidateAll,
    onError: (err: Error) => setActionError(err.message),
  });

  const removeMutation = useMutation({
    mutationFn: (employeeId: string) =>
      api.removeAssignment(eventId!, employeeId),
    onSuccess: invalidateAll,
    onError: (err: Error) => setActionError(err.message),
  });

  const statusMutation = useMutation({
    mutationFn: (newStatus: EventStatus) =>
      api.updateEventStatus(eventId!, newStatus),
    onSuccess: invalidateAll,
    onError: (err: Error) => setActionError(err.message),
  });

  const rosterSummaryByRole = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of roster) {
      counts.set(
        m.assigned_role_name,
        (counts.get(m.assigned_role_name) ?? 0) + 1,
      );
    }
    return Array.from(counts.entries());
  }, [roster]);

  const eligibleCandidates = useMemo(() => {
    const q = candidateSearch.trim().toLowerCase();
    return candidates.filter((c) => {
      if (assignedIds.has(c.employee.employee_id)) return false;
      if (c.bucket === "unavailable_or_booked") return false;
      if (
        candidateRoleFilter !== "all" &&
        c.employee.role_id !== candidateRoleFilter
      ) {
        return false;
      }
      if (q && !c.employee.full_name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [candidates, assignedIds, candidateRoleFilter, candidateSearch]);

  const handleDrawerClose = () => {
    setActionError(null);
    setCandidateSearch("");
    setCandidateRoleFilter("all");
    onClose();
  };

  return (
    <Drawer
      anchor="right"
      open={Boolean(eventId)}
      onClose={handleDrawerClose}
      slotProps={{
        paper: {
          sx: { width: { xs: "100%", sm: 540 }, p: 3, borderRadius: 0 },
        },
      }}
    >
      {event && (
        <Stack spacing={2.5}>
          {/* Header */}
          <Stack
            direction="row"
            sx={{
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 1.5,
            }}
          >
            <Box>
              <Stack
                direction="row"
                spacing={1}
                sx={{ alignItems: "center", mb: 0.5 }}
              >
                <Chip
                  label={STATUS_META[event.status].label}
                  size="small"
                  sx={{
                    bgcolor: STATUS_META[event.status].chipBg,
                    color: STATUS_META[event.status].chipColor,
                    fontWeight: 600,
                  }}
                />
                <Typography variant="caption" color="text.secondary">
                  {event.client_name}
                </Typography>
              </Stack>
              <Typography variant="h4" color="primary.main">
                {event.title}
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mt: 0.25, fontVariantNumeric: "tabular-nums" }}
              >
                {dayjs(event.starts_at).format("MMM D, YYYY h:mm A")} –{" "}
                {dayjs(event.ends_at).format("MMM D, h:mm A")} • {event.venue}
              </Typography>
            </Box>
            <IconButton onClick={handleDrawerClose}>
              <CloseIcon />
            </IconButton>
          </Stack>

          {actionError && <Alert severity="error">{actionError}</Alert>}

          {/* Lifecycle Controls */}
          <Stack
            direction="row"
            spacing={1.25}
            useFlexGap
            sx={{
              p: 1.75,
              borderRadius: "12px",
              bgcolor: "#F8F6F0",
              border: "1px solid",
              borderColor: "divider",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
            }}
          >
            <Typography variant="body2" color="text.secondary">
              {event.status === "inquiry" &&
                "Draft roster — not locked until confirmed."}
              {event.status === "confirmed" &&
                "Active booking — staff schedules locked."}
              {event.status === "completed" && "Event completed."}
              {event.status === "cancelled" && "Event cancelled."}
            </Typography>

            <Stack direction="row" spacing={1}>
              {event.status === "inquiry" && (
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<CheckCircleOutlinedIcon />}
                  disabled={statusMutation.isPending}
                  onClick={() => statusMutation.mutate("confirmed")}
                >
                  Confirm Event
                </Button>
              )}
              {event.status === "confirmed" && (
                <Button
                  variant="outlined"
                  size="small"
                  disabled={statusMutation.isPending}
                  onClick={() => statusMutation.mutate("completed")}
                >
                  Mark Completed
                </Button>
              )}
              {(event.status === "inquiry" || event.status === "confirmed") && (
                <Button
                  variant="text"
                  size="small"
                  color="error"
                  disabled={statusMutation.isPending}
                  onClick={() => statusMutation.mutate("cancelled")}
                >
                  Cancel
                </Button>
              )}
            </Stack>
          </Stack>

          <Divider />

          {/* Assigned Roster */}
          <Stack spacing={1.25}>
            <Stack
              direction="row"
              sx={{ justifyContent: "space-between", alignItems: "baseline" }}
            >
              <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                Assigned Roster ({roster.length})
              </Typography>
              {rosterSummaryByRole.length > 0 && (
                <Typography variant="caption" color="text.secondary">
                  {rosterSummaryByRole
                    .map(([role, count]) => `${count} ${role}`)
                    .join(" • ")}
                </Typography>
              )}
            </Stack>

            {roster.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No staff assigned yet.
              </Typography>
            ) : (
              <Box
                sx={{
                  border: "1px solid",
                  borderColor: "divider",
                  borderRadius: "12px",
                  overflow: "hidden",
                }}
              >
                <Stack divider={<Divider />}>
                  {roster.map((member: RosterMemberView) => (
                    <Box
                      key={member.assignment_id}
                      sx={{
                        px: 2,
                        py: 1.5,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {member.full_name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {member.assigned_role_name} • {member.contact_number}
                        </Typography>
                      </Box>
                      <IconButton
                        size="small"
                        color="error"
                        aria-label={`Remove ${member.full_name}`}
                        onClick={() =>
                          removeMutation.mutate(member.employee_id)
                        }
                      >
                        <PersonRemoveIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  ))}
                </Stack>
              </Box>
            )}
          </Stack>

          <Divider />

          {/* Available Staff to Assign */}
          <Stack spacing={1.5}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              Eligible Staff ({eligibleCandidates.length})
            </Typography>

            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <TextField
                size="small"
                placeholder="Search name..."
                value={candidateSearch}
                onChange={(e) => setCandidateSearch(e.target.value)}
                sx={{ flexGrow: 1 }}
              />
              <FormControl size="small" sx={{ minWidth: 165 }}>
                <InputLabel id="drawer-role-filter">Role</InputLabel>
                <Select
                  labelId="drawer-role-filter"
                  label="Role"
                  value={candidateRoleFilter}
                  onChange={(e) => setCandidateRoleFilter(e.target.value)}
                >
                  <MenuItem value="all">All Roles</MenuItem>
                  {roles.map((r) => (
                    <MenuItem key={r.role_id} value={r.role_id}>
                      {r.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>

            {eligibleCandidates.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No remaining free staff matching this filter.
              </Typography>
            ) : (
              <Box
                sx={{
                  border: "1px solid",
                  borderColor: "divider",
                  borderRadius: "12px",
                  overflow: "hidden",
                }}
              >
                <Stack divider={<Divider />}>
                  {eligibleCandidates.map((c) => {
                    const isSameDayWarn = c.bucket === "free_same_day_event";
                    const chosenRoleId =
                      roleOverrides[c.employee.employee_id] ??
                      c.employee.role_id;

                    return (
                      <Box
                        key={c.employee.employee_id}
                        sx={{
                          px: 2,
                          py: 1.5,
                          bgcolor: isSameDayWarn
                            ? "#FFFDF8"
                            : "background.paper",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 1.5,
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {c.employee.full_name}
                          </Typography>
                          {isSameDayWarn &&
                          c.reason.type === "same_day_non_overlapping" ? (
                            <Stack
                              direction="row"
                              spacing={0.5}
                              sx={{ alignItems: "center", mt: 0.25 }}
                            >
                              <WarningAmberIcon
                                sx={{ fontSize: 14, color: "warning.main" }}
                              />
                              <Typography
                                variant="caption"
                                color="warning.dark"
                                sx={{ fontWeight: 500 }}
                              >
                                Same-day:{" "}
                                {c.reason.events.map((e) => e.title).join(", ")}
                              </Typography>
                            </Stack>
                          ) : (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
                              {c.employee.contact_number}
                            </Typography>
                          )}
                        </Box>

                        <Stack
                          direction="row"
                          spacing={1}
                          sx={{ alignItems: "center", flexShrink: 0 }}
                        >
                          <Select
                            size="small"
                            value={chosenRoleId}
                            onChange={(e) =>
                              setRoleOverrides((prev) => ({
                                ...prev,
                                [c.employee.employee_id]: e.target.value,
                              }))
                            }
                            sx={{ fontSize: "0.8rem", minWidth: 128 }}
                          >
                            {roles.map((r) => (
                              <MenuItem
                                key={r.role_id}
                                value={r.role_id}
                                sx={{ fontSize: "0.85rem" }}
                              >
                                {r.name}
                              </MenuItem>
                            ))}
                          </Select>

                          <Button
                            size="small"
                            variant={isSameDayWarn ? "outlined" : "contained"}
                            color={isSameDayWarn ? "warning" : "primary"}
                            disabled={assignMutation.isPending}
                            onClick={() =>
                              assignMutation.mutate({
                                employeeId: c.employee.employee_id,
                                roleId: chosenRoleId,
                              })
                            }
                          >
                            Assign
                          </Button>
                        </Stack>
                      </Box>
                    );
                  })}
                </Stack>
              </Box>
            )}
          </Stack>
        </Stack>
      )}
    </Drawer>
  );
}
