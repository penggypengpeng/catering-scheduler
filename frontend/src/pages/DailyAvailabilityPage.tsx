import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import dayjs from 'dayjs'
import {
  Alert,
  Box,
  Button,
  Divider,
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
  Tooltip,
  Typography,
} from '@mui/material'
import { DatePicker, DateTimePicker } from '@mui/x-date-pickers'
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import BlockIcon from '@mui/icons-material/Block'
import SearchIcon from '@mui/icons-material/Search'
import ClearIcon from '@mui/icons-material/Clear'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import { api } from '../api/client'
import type { AvailabilityBucket, ResolvedEmployeeAvailability } from '../api/types'
import { useFilterState } from '../context/FilterContext'

function formatEventWindow(startsAt: string, endsAt: string): string {
  const start = dayjs(startsAt)
  const end = dayjs(endsAt)
  if (start.isSame(end, 'day')) {
    return `${start.format('h:mm A')} – ${end.format('h:mm A')}`
  }
  return `${start.format('MMM D, h:mm A')} – ${end.format('MMM D, h:mm A')}`
}

const BUCKET_ACCENT: Record<AvailabilityBucket, string> = {
  completely_free: '#1E6F3D',
  free_same_day_event: '#B87A14',
  unavailable_or_booked: '#B43C3C',
}

export function DailyAvailabilityPage() {
  const { availabilityFilters, setAvailabilityFilters, resetAvailabilityFilters } =
    useFilterState()
  const {
    useExactWindow,
    selectedDate,
    startsAt,
    endsAt,
    selectedRoleId,
    searchQuery,
    activeBucket,
  } = availabilityFilters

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

  const filteredBase = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return resolved.filter((item) => {
      if (selectedRoleId !== 'all' && item.employee.role_id !== selectedRoleId) {
        return false
      }
      if (q) {
        const matchName = item.employee.full_name.toLowerCase().includes(q)
        const matchPhone = item.employee.contact_number.toLowerCase().includes(q)
        if (!matchName && !matchPhone) return false
      }
      return true
    })
  }, [resolved, selectedRoleId, searchQuery])

  const counts = useMemo(() => {
    return {
      completely_free: filteredBase.filter((r) => r.bucket === 'completely_free').length,
      free_same_day_event: filteredBase.filter((r) => r.bucket === 'free_same_day_event')
        .length,
      unavailable_or_booked: filteredBase.filter(
        (r) => r.bucket === 'unavailable_or_booked',
      ).length,
    }
  }, [filteredBase])

  const displayedList = useMemo(
    () => filteredBase.filter((r) => r.bucket === activeBucket),
    [filteredBase, activeBucket],
  )

  const hasFilters = selectedRoleId !== 'all' || searchQuery.trim() !== ''

  const stepDay = (delta: number) => {
    const base = selectedDate ?? dayjs()
    setAvailabilityFilters((prev) => ({
      ...prev,
      selectedDate: base.add(delta, 'day'),
    }))
  }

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
          Daily Availability
        </Typography>

        <FormControlLabel
          control={
            <Switch
              size="small"
              checked={useExactWindow}
              onChange={(e) =>
                setAvailabilityFilters((prev) => ({
                  ...prev,
                  useExactWindow: e.target.checked,
                }))
              }
              color="primary"
            />
          }
          label={
            <Typography variant="body2" color="text.secondary">
              Test specific event hours
            </Typography>
          }
        />
      </Stack>

      {/* Unified Availability Ledger */}
      <Box
        sx={{
          bgcolor: 'background.paper',
          borderRadius: '14px',
          border: '1px solid',
          borderColor: 'divider',
          overflow: 'hidden',
        }}
      >
        {/* Three Bucket Tabs */}
        <Tabs
          value={activeBucket}
          onChange={(_, val: AvailabilityBucket) =>
            setAvailabilityFilters((prev) => ({ ...prev, activeBucket: val }))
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
          <Tab
            value="completely_free"
            icon={<CheckCircleOutlinedIcon fontSize="small" color="success" />}
            iconPosition="start"
            label={`Completely Free (${counts.completely_free})`}
          />
          <Tab
            value="free_same_day_event"
            icon={<WarningAmberIcon fontSize="small" color="warning" />}
            iconPosition="start"
            label={`Free — Same-Day Event (${counts.free_same_day_event})`}
          />
          <Tab
            value="unavailable_or_booked"
            icon={<BlockIcon fontSize="small" color="error" />}
            iconPosition="start"
            label={`Unavailable / Booked (${counts.unavailable_or_booked})`}
          />
        </Tabs>

        {/* Date / Window & Role Filter Strip */}
        <Stack
          direction={{ xs: 'column', lg: 'row' }}
          spacing={1.75}
          useFlexGap
          sx={{
            px: 2.5,
            py: 2,
            borderBottom: '1px solid',
            borderColor: 'divider',
            alignItems: { xs: 'stretch', lg: 'center' },
            justifyContent: 'space-between',
            flexWrap: 'wrap',
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            useFlexGap
            sx={{ alignItems: { xs: 'stretch', sm: 'center' }, flexWrap: 'wrap' }}
          >
            {!useExactWindow ? (
              <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                <Tooltip title="Previous day">
                  <IconButton
                    size="small"
                    aria-label="Previous day"
                    onClick={() => stepDay(-1)}
                    sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '10px' }}
                  >
                    <ChevronLeftIcon fontSize="small" />
                  </IconButton>
                </Tooltip>

                <DatePicker
                  label="Target Date"
                  value={selectedDate}
                  onChange={(val) =>
                    setAvailabilityFilters((prev) => ({ ...prev, selectedDate: val }))
                  }
                  slotProps={{ textField: { size: 'small', sx: { width: 185 } } }}
                />

                <Tooltip title="Next day">
                  <IconButton
                    size="small"
                    aria-label="Next day"
                    onClick={() => stepDay(1)}
                    sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '10px' }}
                  >
                    <ChevronRightIcon fontSize="small" />
                  </IconButton>
                </Tooltip>

                <Button
                  size="small"
                  variant="outlined"
                  onClick={() =>
                    setAvailabilityFilters((prev) => ({ ...prev, selectedDate: dayjs() }))
                  }
                  disabled={Boolean(selectedDate && selectedDate.isSame(dayjs(), 'day'))}
                  sx={{ py: 0.5, minHeight: 0, ml: 0.5 }}
                >
                  Today
                </Button>
              </Stack>
            ) : (
              <>
                <DateTimePicker
                  label="Starts"
                  value={startsAt}
                  onChange={(val) =>
                    setAvailabilityFilters((prev) => ({ ...prev, startsAt: val }))
                  }
                  slotProps={{ textField: { size: 'small', sx: { width: 215 } } }}
                />
                <DateTimePicker
                  label="Ends"
                  value={endsAt}
                  onChange={(val) =>
                    setAvailabilityFilters((prev) => ({ ...prev, endsAt: val }))
                  }
                  slotProps={{ textField: { size: 'small', sx: { width: 215 } } }}
                />
              </>
            )}

            <FormControl size="small" sx={{ minWidth: 175 }}>
              <InputLabel id="avail-role-filter-label">Role</InputLabel>
              <Select
                labelId="avail-role-filter-label"
                label="Role"
                value={selectedRoleId}
                onChange={(e) =>
                  setAvailabilityFilters((prev) => ({
                    ...prev,
                    selectedRoleId: e.target.value,
                  }))
                }
              >
                <MenuItem value="all">All Roles</MenuItem>
                {roles.map((r) => (
                  <MenuItem key={r.role_id} value={r.role_id}>
                    {r.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField
              size="small"
              placeholder="Search staff..."
              value={searchQuery}
              onChange={(e) =>
                setAvailabilityFilters((prev) => ({
                  ...prev,
                  searchQuery: e.target.value,
                }))
              }
              sx={{ minWidth: { xs: '100%', sm: 210 } }}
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
                        aria-label="Clear search"
                        onClick={() =>
                          setAvailabilityFilters((prev) => ({ ...prev, searchQuery: '' }))
                        }
                      >
                        <ClearIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                },
              }}
            />
          </Stack>

          {hasFilters && (
            <Button
              size="small"
              color="secondary"
              onClick={resetAvailabilityFilters}
              sx={{ py: 0.5, minHeight: 0 }}
            >
              Reset
            </Button>
          )}
        </Stack>

        {useExactWindow && startsAt && endsAt && !endsAt.isAfter(startsAt) && (
          <Alert severity="warning" sx={{ borderRadius: 0 }}>
            End timestamp must be after start timestamp. Showing full-day view until corrected.
          </Alert>
        )}

        {error && (
          <Alert severity="error" sx={{ borderRadius: 0 }}>
            {(error as Error).message}
          </Alert>
        )}

        {/* Staff Availability Rows */}
        {isLoading ? (
          <Stack divider={<Divider />}>
            {[1, 2, 3].map((n) => (
              <Box key={n} sx={{ p: 2.5 }}>
                <Skeleton variant="rounded" height={44} />
              </Box>
            ))}
          </Stack>
        ) : displayedList.length === 0 ? (
          <Box sx={{ py: 8, px: 3, textAlign: 'center' }}>
            <Typography variant="h6" color="text.secondary">
              No staff members in this category
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
              Switch tabs, adjust filters, or pick another date.
            </Typography>
            {hasFilters && (
              <Button variant="outlined" size="small" onClick={resetAvailabilityFilters}>
                Clear Filters
              </Button>
            )}
          </Box>
        ) : (
          <Stack divider={<Divider />}>
            {displayedList.map((item) => (
              <AvailabilityLedgerRow key={item.employee.employee_id} item={item} />
            ))}
          </Stack>
        )}
      </Box>
    </Stack>
  )
}

function AvailabilityLedgerRow({ item }: { item: ResolvedEmployeeAvailability }) {
  const { employee, bucket, reason } = item
  const isOptOut = employee.availability_mode === 'opt_out'

  return (
    <Box
      sx={{
        px: 2.5,
        py: 2,
        borderLeft: '4px solid',
        borderLeftColor: BUCKET_ACCENT[bucket],
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        alignItems: { xs: 'flex-start', sm: 'center' },
        justifyContent: 'space-between',
        gap: 1.5,
        transition: 'background-color 120ms ease',
        '&:hover': { bgcolor: '#FAF8F2' },
      }}
    >
      <Box>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
          <Typography sx={{ fontWeight: 600, color: 'text.primary' }}>
            {employee.full_name}
          </Typography>
          <Box
            component="span"
            sx={{
              px: 1,
              py: 0.25,
              borderRadius: '6px',
              fontSize: '0.74rem',
              fontWeight: 600,
              bgcolor: isOptOut ? '#EEF2EF' : '#F6EED9',
              color: isOptOut ? '#2E4033' : '#7A5908',
            }}
          >
            {isOptOut ? 'Regular' : 'On-Call'}
          </Box>
        </Stack>

        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ mt: 0.25, fontVariantNumeric: 'tabular-nums' }}
        >
          {employee.role_name} • {employee.contact_number}
        </Typography>
      </Box>

      <Box sx={{ textAlign: { xs: 'left', sm: 'right' } }}>
        {reason.type === 'clear' && (
          <Typography variant="body2" sx={{ color: 'success.dark', fontWeight: 600 }}>
            Clear all day
          </Typography>
        )}

        {reason.type === 'personal_blockout' && (
          <Typography variant="body2" sx={{ color: 'error.dark', fontWeight: 600 }}>
            Blocked out{reason.note ? ` — ${reason.note}` : ''}
          </Typography>
        )}

        {reason.type === 'not_opted_in' && (
          <Typography variant="body2" sx={{ color: 'error.dark', fontWeight: 600 }}>
            Not opted in for this date
          </Typography>
        )}

        {reason.type === 'same_day_non_overlapping' && (
          <Stack spacing={0.25} sx={{ alignItems: { xs: 'flex-start', sm: 'flex-end' } }}>
            {reason.events.map((ev) => (
              <Typography
                key={ev.event_id}
                variant="body2"
                sx={{
                  color: 'warning.dark',
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                Same-day: {ev.title} ({formatEventWindow(ev.starts_at, ev.ends_at)})
              </Typography>
            ))}
          </Stack>
        )}

        {reason.type === 'time_conflict' && (
          <Stack spacing={0.25} sx={{ alignItems: { xs: 'flex-start', sm: 'flex-end' } }}>
            {reason.events.map((ev) => (
              <Typography
                key={ev.event_id}
                variant="body2"
                sx={{
                  color: 'error.dark',
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                Booked: {ev.title} ({formatEventWindow(ev.starts_at, ev.ends_at)})
              </Typography>
            ))}
          </Stack>
        )}
      </Box>
    </Box>
  )
}