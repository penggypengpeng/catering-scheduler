import { useFilterState, type StaffPolicyTab } from '../context/FilterContext'
import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import dayjs, { Dayjs } from 'dayjs'
import {
  Alert,
  Box,
  Button,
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
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { DatePicker } from '@mui/x-date-pickers'
import PersonAddIcon from '@mui/icons-material/PersonAdd'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import CloseIcon from '@mui/icons-material/Close'
import SearchIcon from '@mui/icons-material/Search'
import ClearIcon from '@mui/icons-material/Clear'
import { api } from '../api/client'
import type { AvailabilityMode, EmployeeWithRole, Role } from '../api/types'

export function StaffDirectoryPage() {
  const queryClient = useQueryClient()
  const [addOpen, setAddOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<EmployeeWithRole | null>(null)
  const [drawerEmployee, setDrawerEmployee] = useState<EmployeeWithRole | null>(null)

  const { staffFilters, setStaffFilters, resetStaffFilters } = useFilterState()
  const { policyTab, searchQuery, roleFilter, activeOnly } = staffFilters

  const { data: employees = [], isLoading } = useQuery({
    queryKey: ['employees'],
    queryFn: () => api.getEmployees(true),
  })

  const { data: roles = [] } = useQuery({
    queryKey: ['roles'],
    queryFn: api.getRoles,
  })

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      api.updateEmployee(id, { is_active }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] })
      queryClient.invalidateQueries({ queryKey: ['resolve-availability'] })
    },
  })

  const policyCounts = useMemo(() => {
    const base = activeOnly ? employees.filter((e) => e.is_active) : employees
    return {
      all: base.length,
      opt_out: base.filter((e) => e.availability_mode === 'opt_out').length,
      opt_in: base.filter((e) => e.availability_mode === 'opt_in').length,
    }
  }, [employees, activeOnly])

  const filteredEmployees = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return employees.filter((emp) => {
      if (activeOnly && !emp.is_active) {
        return false
      }
      if (policyTab !== 'all' && emp.availability_mode !== policyTab) {
        return false
      }
      if (roleFilter !== 'all' && emp.role_id !== roleFilter) {
        return false
      }
      if (query) {
        const matchesName = emp.full_name.toLowerCase().includes(query)
        const matchesPhone = emp.contact_number.toLowerCase().includes(query)
        const matchesEmail = emp.email?.toLowerCase().includes(query) ?? false
        if (!matchesName && !matchesPhone && !matchesEmail) {
          return false
        }
      }
      return true
    })
  }, [employees, activeOnly, policyTab, roleFilter, searchQuery])

  const hasFilters =
    policyTab !== 'all' ||
    searchQuery.trim() !== '' ||
    roleFilter !== 'all' ||
    activeOnly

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
          Staff Directory
        </Typography>

        <Button
          variant="contained"
          startIcon={<PersonAddIcon />}
          onClick={() => setAddOpen(true)}
        >
          Add Staff
        </Button>
      </Stack>

      {/* Unified Directory Ledger */}
      <Box
        sx={{
          bgcolor: 'background.paper',
          borderRadius: '14px',
          border: '1px solid',
          borderColor: 'divider',
          overflow: 'hidden',
        }}
      >
        {/* Schedule Policy Tabs */}
        <Tabs
          value={policyTab}
          onChange={(_, val: StaffPolicyTab) =>
            setStaffFilters((prev) => ({ ...prev, policyTab: val }))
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
          <Tab value="all" label={`All Staff (${policyCounts.all})`} />
          <Tab value="opt_out" label={`Regular — Opt-Out (${policyCounts.opt_out})`} />
          <Tab value="opt_in" label={`On-Call — Opt-In (${policyCounts.opt_in})`} />
        </Tabs>

        {/* Search & Role Filter Strip */}
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          useFlexGap
          sx={{
            px: 2.5,
            py: 2,
            borderBottom: '1px solid',
            borderColor: 'divider',
            alignItems: { xs: 'stretch', md: 'center' },
            justifyContent: 'space-between',
            flexWrap: 'wrap',
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            sx={{ alignItems: { xs: 'stretch', sm: 'center' }, flexGrow: 1 }}
          >
            <TextField
              size="small"
              placeholder="Search name, phone, or email..."
              value={searchQuery}
              onChange={(e) =>
                setStaffFilters((prev) => ({ ...prev, searchQuery: e.target.value }))
              }
              sx={{ minWidth: { xs: '100%', sm: 280 } }}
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
                          setStaffFilters((prev) => ({ ...prev, searchQuery: '' }))
                        }
                      >
                        <ClearIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                },
              }}
            />

            <FormControl size="small" sx={{ minWidth: 185 }}>
              <InputLabel id="staff-role-filter-label">Primary Role</InputLabel>
              <Select
                labelId="staff-role-filter-label"
                label="Primary Role"
                value={roleFilter}
                onChange={(e) =>
                  setStaffFilters((prev) => ({ ...prev, roleFilter: e.target.value }))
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
          </Stack>

          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={activeOnly}
                  onChange={(e) =>
                    setStaffFilters((prev) => ({ ...prev, activeOnly: e.target.checked }))
                  }
                />
              }
              label={
                <Typography variant="body2" color="text.secondary">
                  Active only
                </Typography>
              }
            />
            {hasFilters && (
              <Button
                size="small"
                color="secondary"
                onClick={resetStaffFilters}
                sx={{ py: 0.5, minHeight: 0 }}
              >
                Reset
              </Button>
            )}
          </Stack>
        </Stack>

        {/* Table Content */}
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ pl: 2.5, py: 1.5, bgcolor: '#FAF9F5' }}>Staff Member</TableCell>
                <TableCell sx={{ py: 1.5, bgcolor: '#FAF9F5' }}>Primary Role</TableCell>
                <TableCell sx={{ py: 1.5, bgcolor: '#FAF9F5' }}>Schedule Policy</TableCell>
                <TableCell sx={{ py: 1.5, bgcolor: '#FAF9F5' }}>Active</TableCell>
                <TableCell align="right" sx={{ pr: 2.5, py: 1.5, bgcolor: '#FAF9F5' }}>
                  Schedule
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading ? (
                [1, 2, 3].map((n) => (
                  <TableRow key={n}>
                    <TableCell colSpan={5} sx={{ px: 2.5, py: 2 }}>
                      <Skeleton variant="rounded" height={40} />
                    </TableCell>
                  </TableRow>
                ))
              ) : employees.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 8 }}>
                    <Typography variant="h6" color="text.secondary">
                      No staff members yet
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      Add your regular and on-call catering crew to begin tracking availability.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : filteredEmployees.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 8 }}>
                    <Typography variant="h6" color="text.secondary">
                      No staff match your filters
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
                      Adjust your search term or clear active filters.
                    </Typography>
                    <Button variant="outlined" size="small" onClick={resetStaffFilters}>
                      Clear Filters
                    </Button>
                  </TableCell>
                </TableRow>
              ) : (
                filteredEmployees.map((emp) => {
                  const isSelected = drawerEmployee?.employee_id === emp.employee_id
                  const isOptOut = emp.availability_mode === 'opt_out'

                  return (
                    <TableRow
                      key={emp.employee_id}
                      tabIndex={0}
                      role="button"
                      onClick={() => setDrawerEmployee(emp)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setDrawerEmployee(emp)
                        }
                      }}
                      sx={{
                        cursor: 'pointer',
                        bgcolor: isSelected ? '#F6F4EC' : 'transparent',
                        opacity: emp.is_active ? 1 : 0.62,
                        transition: 'background-color 120ms ease',
                        '&:hover': { bgcolor: '#FAF8F2' },
                        '&:focus-visible': {
                          outline: '2px solid',
                          outlineColor: 'primary.main',
                          outlineOffset: '-2px',
                        },
                      }}
                    >
                      <TableCell sx={{ pl: 2.5 }}>
                        <Typography sx={{ fontWeight: 600, color: 'text.primary' }}>
                          {emp.full_name}
                        </Typography>
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ fontVariantNumeric: 'tabular-nums', mt: 0.25 }}
                        >
                          {emp.contact_number}
                          {emp.email ? ` • ${emp.email}` : ''}
                        </Typography>
                      </TableCell>

                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>
                          {emp.role_name}
                        </Typography>
                      </TableCell>

                      <TableCell>
                        <Box
                          component="span"
                          sx={{
                            display: 'inline-block',
                            px: 1.25,
                            py: 0.4,
                            borderRadius: '8px',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            bgcolor: isOptOut ? '#EEF2EF' : '#F6EED9',
                            color: isOptOut ? '#2E4033' : '#7A5908',
                          }}
                        >
                          {isOptOut ? 'Regular (Opt-Out)' : 'On-Call (Opt-In)'}
                        </Box>
                      </TableCell>

                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Switch
                          size="small"
                          checked={emp.is_active}
                          onChange={(e) =>
                            toggleActiveMutation.mutate({
                              id: emp.employee_id,
                              is_active: e.target.checked,
                            })
                          }
                        />
                      </TableCell>

                      <TableCell align="right" sx={{ pr: 2.5 }}>
                        <Stack
                          direction="row"
                          spacing={1.25}
                          sx={{ justifyContent: 'flex-end', alignItems: 'center' }}
                        >
                          <IconButton
                            size="small"
                            aria-label={`Edit ${emp.full_name}`}
                            onClick={(e) => {
                              e.stopPropagation()
                              setEditingEmployee(emp)
                            }}
                            sx={{ color: 'text.secondary' }}
                          >
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                          <Typography
                            variant="body2"
                            color="primary.main"
                            sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}
                          >
                            {isOptOut ? 'Blockouts →' : 'Open Dates →'}
                          </Typography>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      <EmployeeFormDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        roles={roles}
      />

      <EmployeeFormDialog
        open={Boolean(editingEmployee)}
        employee={editingEmployee}
        onClose={() => setEditingEmployee(null)}
        roles={roles}
      />

      <AvailabilityDrawer
        employee={drawerEmployee}
        onClose={() => setDrawerEmployee(null)}
      />
    </Stack>
  )
}

function EmployeeFormDialog({
  open,
  employee,
  onClose,
  roles,
}: {
  open: boolean
  employee?: EmployeeWithRole | null
  onClose: () => void
  roles: Role[]
}) {
  const queryClient = useQueryClient()
  const isEdit = Boolean(employee)

  const [fullName, setFullName] = useState(employee?.full_name ?? '')
  const [contactNumber, setContactNumber] = useState(employee?.contact_number ?? '')
  const [email, setEmail] = useState(employee?.email ?? '')
  const [mode, setMode] = useState<AvailabilityMode>(employee?.availability_mode ?? 'opt_out')
  const [roleId, setRoleId] = useState(employee?.role_id ?? '')
  const [formError, setFormError] = useState<string | null>(null)

  // Sync fields when opening for a different employee
  const [prevEmployeeId, setPrevEmployeeId] = useState<string | undefined>(employee?.employee_id)
  if (employee?.employee_id !== prevEmployeeId) {
    setPrevEmployeeId(employee?.employee_id)
    setFullName(employee?.full_name ?? '')
    setContactNumber(employee?.contact_number ?? '')
    setEmail(employee?.email ?? '')
    setMode(employee?.availability_mode ?? 'opt_out')
    setRoleId(employee?.role_id ?? '')
    setFormError(null)
  }

  const saveMutation = useMutation({
    mutationFn: () => {
      if (isEdit && employee) {
        return api.updateEmployee(employee.employee_id, {
          full_name: fullName,
          contact_number: contactNumber,
          email: email.trim() || null,
          availability_mode: mode,
          primary_role_id: roleId,
        })
      }
      return api.createEmployee({
        full_name: fullName,
        contact_number: contactNumber,
        email: email.trim() || null,
        availability_mode: mode,
        primary_role_id: roleId,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] })
      queryClient.invalidateQueries({ queryKey: ['resolve-availability'] })
      if (!isEdit) {
        setFullName('')
        setContactNumber('')
        setEmail('')
        setMode('opt_out')
        setRoleId('')
      }
      setFormError(null)
      onClose()
    },
    onError: (err: Error) => setFormError(err.message),
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!roleId) {
      setFormError('Please select a primary role.')
      return
    }
    saveMutation.mutate()
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <form onSubmit={handleSubmit}>
        <DialogTitle sx={{ fontFamily: '"Fraunces", Georgia, serif' }}>
          {isEdit ? 'Edit Staff Member' : 'Add Catering Staff Member'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.25} sx={{ mt: 1 }}>
            {formError && <Alert severity="error">{formError}</Alert>}
            <TextField
              label="Full Name"
              required
              fullWidth
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Contact Number"
                required
                fullWidth
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
              />
              <TextField
                label="Email (Optional)"
                type="email"
                fullWidth
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Stack>
            <FormControl fullWidth required>
              <InputLabel id="employee-role-label">Primary Role</InputLabel>
              <Select
                labelId="employee-role-label"
                label="Primary Role"
                value={roleId}
                onChange={(e) => setRoleId(e.target.value)}
              >
                {roles.map((r) => (
                  <MenuItem key={r.role_id} value={r.role_id}>
                    {r.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth required>
              <InputLabel id="employee-policy-label">Schedule Policy</InputLabel>
              <Select
                labelId="employee-policy-label"
                label="Schedule Policy"
                value={mode}
                onChange={(e) => setMode(e.target.value as AvailabilityMode)}
              >
                <MenuItem value="opt_out">
                  Regular (Opt-Out — Available unless blocked out)
                </MenuItem>
                <MenuItem value="opt_in">
                  On-Call (Opt-In — Unavailable unless explicitly submitted)
                </MenuItem>
              </Select>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={saveMutation.isPending}>
            {isEdit ? 'Save Changes' : 'Save Staff'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function AvailabilityDrawer({
  employee,
  onClose,
}: {
  employee: EmployeeWithRole | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [startDate, setStartDate] = useState<Dayjs | null>(dayjs())
  const [endDate, setEndDate] = useState<Dayjs | null>(dayjs())
  const [note, setNote] = useState('')
  const [entryError, setEntryError] = useState<string | null>(null)

  const { data: entries = [] } = useQuery({
    queryKey: ['employee-availability', employee?.employee_id],
    queryFn: () => api.getEmployeeAvailability(employee!.employee_id),
    enabled: Boolean(employee),
  })

  const createEntryMutation = useMutation({
    mutationFn: () =>
      api.createAvailabilityEntry(employee!.employee_id, {
        start_date: (startDate ?? dayjs()).format('YYYY-MM-DD'),
        end_date: (endDate ?? dayjs()).format('YYYY-MM-DD'),
        status: employee!.availability_mode === 'opt_out' ? 'unavailable' : 'available',
        note: note.trim() || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['employee-availability', employee?.employee_id],
      })
      queryClient.invalidateQueries({ queryKey: ['resolve-availability'] })
      setNote('')
      setEntryError(null)
    },
    onError: (err: Error) => setEntryError(err.message),
  })

  const deleteEntryMutation = useMutation({
    mutationFn: api.deleteAvailabilityEntry,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['employee-availability', employee?.employee_id],
      })
      queryClient.invalidateQueries({ queryKey: ['resolve-availability'] })
    },
  })

  const isOptOut = employee?.availability_mode === 'opt_out'

  return (
    <Drawer
      anchor="right"
      open={Boolean(employee)}
      onClose={() => {
        setEntryError(null)
        onClose()
      }}
      slotProps={{ paper: { sx: { width: { xs: '100%', sm: 440 }, p: 3, borderRadius: 0 } } }}
    >
      {employee && (
        <Stack spacing={2.5}>
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
          >
            <Box>
              <Typography variant="caption" color="text.secondary">
                {employee.role_name} • {isOptOut ? 'Regular (Opt-Out)' : 'On-Call (Opt-In)'}
              </Typography>
              <Typography variant="h4" color="primary.main">
                {employee.full_name}
              </Typography>
            </Box>
            <IconButton onClick={onClose}>
              <CloseIcon />
            </IconButton>
          </Stack>

          <Divider />

          <Stack spacing={2}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              {isOptOut ? 'Log Unavailability Window' : 'Log Available Window'}
            </Typography>
            {entryError && <Alert severity="error">{entryError}</Alert>}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <DatePicker
                label="Start Date"
                value={startDate}
                onChange={(val) => {
                  setStartDate(val)
                  if (val && endDate && val.isAfter(endDate)) setEndDate(val)
                }}
                slotProps={{ textField: { fullWidth: true, size: 'small' } }}
              />
              <DatePicker
                label="End Date"
                value={endDate}
                minDate={startDate ?? undefined}
                onChange={(val) => setEndDate(val)}
                slotProps={{ textField: { fullWidth: true, size: 'small' } }}
              />
            </Stack>
            <TextField
              size="small"
              label="Note (Optional)"
              placeholder={isOptOut ? 'e.g. Out of town' : 'e.g. Free all weekend'}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button
              variant="contained"
              color={isOptOut ? 'error' : 'success'}
              disabled={createEntryMutation.isPending}
              onClick={() => createEntryMutation.mutate()}
            >
              {isOptOut ? 'Block Out Dates' : 'Save Available Dates'}
            </Button>
          </Stack>

          <Divider />

          <Stack spacing={1.25}>
            <Typography
              variant="subtitle1"
              sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}
            >
              Logged Date Ranges ({entries.length})
            </Typography>
            {entries.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No date entries recorded yet.
              </Typography>
            ) : (
              <Box
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: '12px',
                  overflow: 'hidden',
                }}
              >
                <Stack divider={<Divider />}>
                  {entries.map((entry) => (
                    <Box
                      key={entry.entry_id}
                      sx={{
                        px: 2,
                        py: 1.5,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Box>
                        <Typography
                          variant="body2"
                          sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}
                        >
                          {entry.start_date === entry.end_date
                            ? dayjs(entry.start_date).format('MMM D, YYYY')
                            : `${dayjs(entry.start_date).format('MMM D, YYYY')} – ${dayjs(entry.end_date).format('MMM D, YYYY')}`}
                        </Typography>
                        {entry.note && (
                          <Typography variant="caption" color="text.secondary">
                            {entry.note}
                          </Typography>
                        )}
                      </Box>
                      <IconButton
                        size="small"
                        color="error"
                        aria-label="Delete date entry"
                        onClick={() => deleteEntryMutation.mutate(entry.entry_id)}
                      >
                        <DeleteOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  ))}
                </Stack>
              </Box>
            )}
          </Stack>
        </Stack>
      )}
    </Drawer>
  )
}