import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import dayjs, { Dayjs } from 'dayjs'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  Grid,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { DateTimePicker } from '@mui/x-date-pickers'
import AddIcon from '@mui/icons-material/Add'
import GroupsIcon from '@mui/icons-material/Groups'
import PlaceIcon from '@mui/icons-material/Place'
import AccessTimeIcon from '@mui/icons-material/AccessTime'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import PersonRemoveIcon from '@mui/icons-material/PersonRemove'
import CloseIcon from '@mui/icons-material/Close'
import { api } from '../api/client'
import type { CateringEvent, EventStatus } from '../api/types'

const STATUS_CHIP: Record<
  EventStatus,
  { label: string; color: 'default' | 'warning' | 'success' | 'error' }
> = {
  inquiry: { label: 'Inquiry (Draft)', color: 'warning' },
  confirmed: { label: 'Confirmed', color: 'success' },
  completed: { label: 'Completed', color: 'default' },
  cancelled: { label: 'Cancelled', color: 'error' },
}

export function EventsPage() {
  const [createOpen, setCreateOpen] = useState(false)
  const [activeEventId, setActiveEventId] = useState<string | null>(null)

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events'],
    queryFn: () => api.getEvents(),
  })

  return (
    <Stack spacing={3.5}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'center' },
        }}
      >
        <Box>
          <Typography variant="h3" color="primary.main" gutterBottom>
            Catering Events &amp; Rosters
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Schedule single-day or overnight events, assign eligible staff, and confirm bookings.
          </Typography>
        </Box>

        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setCreateOpen(true)}
        >
          New Catering Event
        </Button>
      </Stack>

      {!isLoading && events.length === 0 ? (
        <Card>
          <CardContent sx={{ py: 7, textAlign: 'center' }}>
            <Typography variant="h6" color="text.secondary">
              No catering events scheduled yet
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Create an inquiry or confirmed booking to start staffing your roster.
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Grid container spacing={2.5}>
          {events.map((ev) => (
            <Grid key={ev.event_id} size={{ xs: 12, md: 6 }}>
              <EventCard event={ev} onManageRoster={() => setActiveEventId(ev.event_id)} />
            </Grid>
          ))}
        </Grid>
      )}

      <CreateEventDialog open={createOpen} onClose={() => setCreateOpen(false)} />

      <EventRosterDrawer
        eventId={activeEventId}
        onClose={() => setActiveEventId(null)}
      />
    </Stack>
  )
}

function EventCard({
  event,
  onManageRoster,
}: {
  event: CateringEvent
  onManageRoster: () => void
}) {
  const start = dayjs(event.starts_at)
  const end = dayjs(event.ends_at)
  const isOvernight = !start.isSame(end, 'day')
  const badge = STATUS_CHIP[event.status]

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CardContent sx={{ p: 3, flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Stack
          direction="row"
          spacing={1}
          sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
        >
          <Box>
            <Typography variant="h5" color="primary.main">
              {event.title}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Client: {event.client_name}
            </Typography>
          </Box>
          <Chip label={badge.label} color={badge.color} size="small" />
        </Stack>

        <Stack spacing={0.75} sx={{ my: 1 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <AccessTimeIcon sx={{ fontSize: 18, color: 'secondary.main' }} />
            <Typography variant="body2" sx={{ fontWeight: 500 }}>
              {isOvernight
                ? `${start.format('MMM D, YYYY h:mm A')} → ${end.format('MMM D, h:mm A')}`
                : `${start.format('MMM D, YYYY')} • ${start.format('h:mm A')} – ${end.format('h:mm A')}`}
            </Typography>
            {isOvernight && (
              <Chip label="Overnight" size="small" variant="outlined" color="secondary" />
            )}
          </Stack>

          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <PlaceIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
            <Typography variant="body2" color="text.secondary">
              {event.venue}
            </Typography>
          </Stack>
        </Stack>

        <Box sx={{ mt: 'auto', pt: 1 }}>
          <Button
            variant="outlined"
            fullWidth
            startIcon={<GroupsIcon />}
            onClick={onManageRoster}
          >
            Manage Event Roster
          </Button>
        </Box>
      </CardContent>
    </Card>
  )
}

function CreateEventDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [clientName, setClientName] = useState('')
  const [venue, setVenue] = useState('')
  const [startsAt, setStartsAt] = useState<Dayjs | null>(
    dayjs().add(1, 'day').hour(17).minute(0).second(0),
  )
  const [endsAt, setEndsAt] = useState<Dayjs | null>(
    dayjs().add(1, 'day').hour(22).minute(0).second(0),
  )
  const [error, setError] = useState<string | null>(null)

  const createMutation = useMutation({
    mutationFn: api.createEvent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] })
      setTitle('')
      setClientName('')
      setVenue('')
      setError(null)
      onClose()
    },
    onError: (err: Error) => setError(err.message),
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!startsAt || !endsAt || !endsAt.isAfter(startsAt)) {
      setError('End date & time must be after start date & time.')
      return
    }
    createMutation.mutate({
      title,
      client_name: clientName,
      venue,
      starts_at: startsAt.format('YYYY-MM-DDTHH:mm:ss'),
      ends_at: endsAt.format('YYYY-MM-DDTHH:mm:ss'),
      status: 'inquiry',
    })
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <form onSubmit={handleSubmit}>
        <DialogTitle sx={{ fontFamily: '"Fraunces", Georgia, serif' }}>
          Create Catering Event
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Event Title"
              placeholder="e.g. Reyes Wedding Reception"
              required
              fullWidth
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <TextField
              label="Client Name"
              required
              fullWidth
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
            />
            <TextField
              label="Venue / Location"
              required
              fullWidth
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
            />
            <DateTimePicker
              label="Starts At"
              value={startsAt}
              onChange={(val) => setStartsAt(val)}
            />
            <DateTimePicker
              label="Ends At (Can cross midnight)"
              value={endsAt}
              minDateTime={startsAt ?? undefined}
              onChange={(val) => setEndsAt(val)}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={createMutation.isPending}>
            Save as Inquiry
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function EventRosterDrawer({
  eventId,
  onClose,
}: {
  eventId: string | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [actionError, setActionError] = useState<string | null>(null)

  const { data: detail } = useQuery({
    queryKey: ['event-detail', eventId],
    queryFn: () => api.getEventDetail(eventId!),
    enabled: Boolean(eventId),
  })

  const event = detail?.event
  const roster = detail?.roster ?? []
  const assignedIds = new Set(roster.map((r) => r.employee_id))

  const { data: candidates = [] } = useQuery({
    queryKey: ['event-candidates', event?.event_id, event?.starts_at, event?.ends_at],
    queryFn: () =>
      api.resolveAvailability({
        starts_at: event!.starts_at,
        ends_at: event!.ends_at,
        exclude_event_id: event!.event_id,
      }),
    enabled: Boolean(event),
  })

  const assignMutation = useMutation({
    mutationFn: (employeeId: string) => api.assignEmployee(eventId!, employeeId),
    onSuccess: () => {
      setActionError(null)
      queryClient.invalidateQueries({ queryKey: ['event-detail', eventId] })
      queryClient.invalidateQueries({ queryKey: ['resolve-availability'] })
    },
    onError: (err: Error) => setActionError(err.message),
  })

  const removeMutation = useMutation({
    mutationFn: (employeeId: string) => api.removeAssignment(eventId!, employeeId),
    onSuccess: () => {
      setActionError(null)
      queryClient.invalidateQueries({ queryKey: ['event-detail', eventId] })
      queryClient.invalidateQueries({ queryKey: ['resolve-availability'] })
    },
    onError: (err: Error) => setActionError(err.message),
  })

  const confirmMutation = useMutation({
    mutationFn: () => api.updateEventStatus(eventId!, 'confirmed'),
    onSuccess: () => {
      setActionError(null)
      queryClient.invalidateQueries({ queryKey: ['event-detail', eventId] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
      queryClient.invalidateQueries({ queryKey: ['resolve-availability'] })
    },
    onError: (err: Error) => setActionError(err.message),
  })

  const eligibleCandidates = candidates.filter(
    (c) =>
      !assignedIds.has(c.employee.employee_id) &&
      c.bucket !== 'unavailable_or_booked',
  )

  return (
    <Drawer
      anchor="right"
      open={Boolean(eventId)}
      onClose={() => {
        setActionError(null)
        onClose()
      }}
      slotProps={{ paper: { sx: { width: { xs: '100%', sm: 520 }, p: 3, borderRadius: 0 } } }}
    >
      {event && (
        <Stack spacing={3}>
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
          >
            <Box>
              <Typography variant="h4" color="primary.main">
                {event.title}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {dayjs(event.starts_at).format('MMM D, YYYY h:mm A')} –{' '}
                {dayjs(event.ends_at).format('MMM D, h:mm A')}
              </Typography>
            </Box>
            <IconButton onClick={onClose}>
              <CloseIcon />
            </IconButton>
          </Stack>

          {actionError && <Alert severity="error">{actionError}</Alert>}

          {event.status === 'inquiry' && (
            <Box
              sx={{
                p: 2,
                borderRadius: 3,
                bgcolor: 'warning.light',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 2,
              }}
            >
              <Typography variant="body2" color="warning.dark" sx={{ fontWeight: 500 }}>
                Draft inquiry — staff are not locked until confirmed.
              </Typography>
              <Button
                variant="contained"
                color="primary"
                size="small"
                startIcon={<CheckCircleIcon />}
                disabled={confirmMutation.isPending}
                onClick={() => confirmMutation.mutate()}
              >
                Confirm Event
              </Button>
            </Box>
          )}

          <Divider />

          <Stack spacing={1.5}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              Assigned Staff ({roster.length})
            </Typography>
            {roster.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No staff assigned to this event yet.
              </Typography>
            ) : (
              roster.map((member) => (
                <Box
                  key={member.assignment_id}
                  sx={{
                    p: 2,
                    borderRadius: 3,
                    border: '1px solid',
                    borderColor: 'divider',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Box>
                    <Typography sx={{ fontWeight: 600 }}>{member.full_name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {member.assigned_role_name} • {member.contact_number}
                    </Typography>
                  </Box>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => removeMutation.mutate(member.employee_id)}
                  >
                    <PersonRemoveIcon fontSize="small" />
                  </IconButton>
                </Box>
              ))
            )}
          </Stack>

          <Divider />

          <Stack spacing={1.5}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              Available Staff to Assign ({eligibleCandidates.length})
            </Typography>
            {eligibleCandidates.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No remaining free staff for this time window.
              </Typography>
            ) : (
              eligibleCandidates.map((c) => {
                const isSameDayWarn = c.bucket === 'free_same_day_event'
                return (
                  <Box
                    key={c.employee.employee_id}
                    sx={{
                      p: 2,
                      borderRadius: 3,
                      border: '1px solid',
                      borderColor: isSameDayWarn ? 'warning.main' : 'divider',
                      bgcolor: isSameDayWarn ? '#FFFDF8' : 'background.paper',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 1.5,
                    }}
                  >
                    <Box>
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <Typography sx={{ fontWeight: 600 }}>{c.employee.full_name}</Typography>
                        <Chip label={c.employee.role_name} size="small" variant="outlined" />
                      </Stack>
                      {isSameDayWarn && c.reason.type === 'same_day_non_overlapping' && (
                        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', mt: 0.5 }}>
                          <WarningAmberIcon sx={{ fontSize: 15, color: 'warning.main' }} />
                          <Typography variant="caption" color="warning.dark" sx={{ fontWeight: 500 }}>
                            Also working: {c.reason.events.map((e) => e.title).join(', ')}
                          </Typography>
                        </Stack>
                      )}
                    </Box>
                    <Button
                      size="small"
                      variant={isSameDayWarn ? 'outlined' : 'contained'}
                      color={isSameDayWarn ? 'warning' : 'primary'}
                      disabled={assignMutation.isPending}
                      onClick={() => assignMutation.mutate(c.employee.employee_id)}
                    >
                      Assign
                    </Button>
                  </Box>
                )
              })
            )}
          </Stack>
        </Stack>
      )}
    </Drawer>
  )
}