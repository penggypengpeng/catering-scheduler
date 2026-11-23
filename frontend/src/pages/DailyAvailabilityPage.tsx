import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import dayjs, { Dayjs } from 'dayjs'
import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Skeleton,
  Stack,
  Switch,
  Tab,
  Tabs,
  Typography,
} from '@mui/material'
import { DatePicker, DateTimePicker } from '@mui/x-date-pickers'
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import BlockIcon from '@mui/icons-material/Block'
import PhoneIcon from '@mui/icons-material/Phone'
import { api } from '../api/client'
import type { AvailabilityBucket, ResolvedEmployeeAvailability } from '../api/types'

function formatEventWindow(startsAt: string, endsAt: string): string {
  const start = dayjs(startsAt)
  const end = dayjs(endsAt)
  if (start.isSame(end, 'day')) {
    return `${start.format('h:mm A')} – ${end.format('h:mm A')}`
  }
  return `${start.format('MMM D, h:mm A')} – ${end.format('MMM D, h:mm A')}`
}

export function DailyAvailabilityPage() {
  const [useExactWindow, setUseExactWindow] = useState(false)
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(dayjs())
  const [startsAt, setStartsAt] = useState<Dayjs | null>(
    dayjs().hour(10).minute(0).second(0),
  )
  const [endsAt, setEndsAt] = useState<Dayjs | null>(
    dayjs().hour(15).minute(0).second(0),
  )
  const [selectedRoleId, setSelectedRoleId] = useState<string>('all')
  const [activeBucket, setActiveBucket] = useState<AvailabilityBucket>('completely_free')

  const { data: roles = [] } = useQuery({
    queryKey: ['roles'],
    queryFn: api.getRoles,
  })

  const queryParams = useMemo(() => {
    if (useExactWindow && startsAt && endsAt && endsAt.isAfter(startsAt)) {
      return {
        starts_at: startsAt.format('YYYY-MM-DDTHH:mm:ss'),
        ends_at: endsAt.format('YYYY-MM-DDTHH:mm:ss'),
      }
    }
    return {
      date: (selectedDate ?? dayjs()).format('YYYY-MM-DD'),
    }
  }, [useExactWindow, selectedDate, startsAt, endsAt])

  const {
    data: resolved = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ['resolve-availability', queryParams],
    queryFn: () => api.resolveAvailability(queryParams),
  })

  const roleFiltered = useMemo(() => {
    if (selectedRoleId === 'all') return resolved
    return resolved.filter((item) => item.employee.role_id === selectedRoleId)
  }, [resolved, selectedRoleId])

  const counts = useMemo(() => {
    return {
      completely_free: roleFiltered.filter((r) => r.bucket === 'completely_free').length,
      free_same_day_event: roleFiltered.filter((r) => r.bucket === 'free_same_day_event')
        .length,
      unavailable_or_booked: roleFiltered.filter(
        (r) => r.bucket === 'unavailable_or_booked',
      ).length,
    }
  }, [roleFiltered])

  const displayedList = useMemo(
    () => roleFiltered.filter((r) => r.bucket === activeBucket),
    [roleFiltered, activeBucket],
  )

  return (
    <Stack spacing={3.5}>
      <Box>
        <Typography variant="h3" color="primary.main" gutterBottom>
          Daily Staff Availability
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Inspect who is completely clear, working a non-overlapping shift on the same day,
          or blocked out.
        </Typography>
      </Box>

      <Card>
        <CardContent sx={{ p: 3 }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={2.5}
            sx={{
              alignItems: { xs: 'stretch', md: 'center' },
              justifyContent: 'space-between',
            }}
          >
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={2}
              useFlexGap
              sx={{
                alignItems: { xs: 'stretch', sm: 'center' },
                flexWrap: 'wrap',
              }}
            >
              {!useExactWindow ? (
                <DatePicker
                  label="Target Date"
                  value={selectedDate}
                  onChange={(val) => setSelectedDate(val)}
                  slotProps={{ textField: { size: 'medium', sx: { minWidth: 210 } } }}
                />
              ) : (
                <>
                  <DateTimePicker
                    label="Event Starts"
                    value={startsAt}
                    onChange={(val) => setStartsAt(val)}
                    slotProps={{ textField: { size: 'medium', sx: { minWidth: 230 } } }}
                  />
                  <DateTimePicker
                    label="Event Ends (Supports Overnight)"
                    value={endsAt}
                    onChange={(val) => setEndsAt(val)}
                    slotProps={{ textField: { size: 'medium', sx: { minWidth: 230 } } }}
                  />
                </>
              )}

              <FormControl sx={{ minWidth: 210 }}>
                <InputLabel id="role-filter-label">Catering Role</InputLabel>
                <Select
                  labelId="role-filter-label"
                  label="Catering Role"
                  value={selectedRoleId}
                  onChange={(e) => setSelectedRoleId(e.target.value)}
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

            <FormControlLabel
              control={
                <Switch
                  checked={useExactWindow}
                  onChange={(e) => setUseExactWindow(e.target.checked)}
                  color="primary"
                />
              }
              label="Test specific event hours"
            />
          </Stack>

          {useExactWindow && startsAt && endsAt && !endsAt.isAfter(startsAt) && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              End timestamp must be after start timestamp. Showing full-day view until corrected.
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <Tabs
          value={activeBucket}
          onChange={(_, val: AvailabilityBucket) => setActiveBucket(val)}
          variant="fullWidth"
          sx={{
            borderBottom: 1,
            borderColor: 'divider',
            '& .MuiTab-root': { py: 2, fontSize: '0.95rem' },
          }}
        >
          <Tab
            value="completely_free"
            icon={<CheckCircleOutlinedIcon color="success" />}
            iconPosition="start"
            label={`Completely Free (${counts.completely_free})`}
          />
          <Tab
            value="free_same_day_event"
            icon={<WarningAmberIcon color="warning" />}
            iconPosition="start"
            label={`Free — Same-Day Event (${counts.free_same_day_event})`}
          />
          <Tab
            value="unavailable_or_booked"
            icon={<BlockIcon color="error" />}
            iconPosition="start"
            label={`Unavailable / Booked (${counts.unavailable_or_booked})`}
          />
        </Tabs>

        <CardContent sx={{ p: 3 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {(error as Error).message}
            </Alert>
          )}

          {isLoading ? (
            <Stack spacing={2}>
              <Skeleton variant="rounded" height={76} />
              <Skeleton variant="rounded" height={76} />
              <Skeleton variant="rounded" height={76} />
            </Stack>
          ) : displayedList.length === 0 ? (
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <Typography variant="h6" color="text.secondary">
                No staff members in this category
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                Try switching tabs, clearing the role filter, or selecting another date.
              </Typography>
            </Box>
          ) : (
            <Stack spacing={2}>
              {displayedList.map((item) => (
                <AvailabilityRowCard key={item.employee.employee_id} item={item} />
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>
    </Stack>
  )
}

function AvailabilityRowCard({ item }: { item: ResolvedEmployeeAvailability }) {
  const { employee, reason } = item

  return (
    <Box
      sx={{
        p: 2.5,
        borderRadius: '14px',
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        alignItems: { xs: 'flex-start', sm: 'center' },
        justifyContent: 'space-between',
        gap: 2,
      }}
    >
      <Box>
        <Stack direction="row" spacing={1.25} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="h6">{employee.full_name}</Typography>
          <Chip label={employee.role_name} size="small" color="primary" variant="outlined" />
          <Chip
            label={employee.availability_mode === 'opt_out' ? 'Regular (Opt-Out)' : 'On-Call (Opt-In)'}
            size="small"
            sx={{
              bgcolor: employee.availability_mode === 'opt_in' ? '#F6EED9' : '#EEF2EF',
              color: employee.availability_mode === 'opt_in' ? '#7A5908' : '#2E4033',
            }}
          />
        </Stack>

        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 0.75 }}>
          <PhoneIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
          <Typography variant="body2" color="text.secondary">
            {employee.contact_number}
          </Typography>
        </Stack>
      </Box>

      <Box sx={{ maxWidth: { sm: '52%' } }}>
        {reason.type === 'clear' && (
          <Chip
            icon={<CheckCircleOutlinedIcon />}
            label="Available all day"
            sx={{ bgcolor: 'success.light', color: 'success.dark', fontWeight: 600 }}
          />
        )}

        {reason.type === 'personal_blockout' && (
          <Chip
            icon={<BlockIcon />}
            label={`Blocked Out${reason.note ? `: ${reason.note}` : ''}`}
            sx={{ bgcolor: 'error.light', color: 'error.dark', fontWeight: 600 }}
          />
        )}

        {reason.type === 'not_opted_in' && (
          <Chip
            icon={<BlockIcon />}
            label="On-Call — Not opted in for this date"
            sx={{ bgcolor: 'error.light', color: 'error.dark', fontWeight: 600 }}
          />
        )}

        {reason.type === 'same_day_non_overlapping' && (
          <Stack spacing={0.75} sx={{ alignItems: { xs: 'flex-start', sm: 'flex-end' } }}>
            {reason.events.map((ev) => (
              <Chip
                key={ev.event_id}
                icon={<WarningAmberIcon />}
                label={`Same-Day: ${ev.title} (${formatEventWindow(ev.starts_at, ev.ends_at)})`}
                sx={{ bgcolor: 'warning.light', color: 'warning.dark', fontWeight: 600 }}
              />
            ))}
          </Stack>
        )}

        {reason.type === 'time_conflict' && (
          <Stack spacing={0.75} sx={{ alignItems: { xs: 'flex-start', sm: 'flex-end' } }}>
            {reason.events.map((ev) => (
              <Chip
                key={ev.event_id}
                icon={<BlockIcon />}
                label={`Conflict: ${ev.title} (${formatEventWindow(ev.starts_at, ev.ends_at)})`}
                sx={{ bgcolor: 'error.light', color: 'error.dark', fontWeight: 600 }}
              />
            ))}
          </Stack>
        )}
      </Box>
    </Box>
  )
}