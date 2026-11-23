import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import dayjs, { Dayjs } from 'dayjs'
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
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
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import CloseIcon from '@mui/icons-material/Close'
import { api } from '../api/client'
import type { AvailabilityMode, EmployeeWithRole } from '../api/types'

export function StaffDirectoryPage() {
  const queryClient = useQueryClient()
  const [addOpen, setAddOpen] = useState(false)
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeWithRole | null>(null)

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
            Staff Directory
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Manage regular (opt-out) and on-call (opt-in) catering staff and log date overrides.
          </Typography>
        </Box>

        <Button
          variant="contained"
          startIcon={<PersonAddIcon />}
          onClick={() => setAddOpen(true)}
        >
          Add Staff Member
        </Button>
      </Stack>

      <Card>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Name &amp; Contact</TableCell>
                <TableCell>Primary Role</TableCell>
                <TableCell>Schedule Policy</TableCell>
                <TableCell>Active</TableCell>
                <TableCell align="right">Date Overrides</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {!isLoading && employees.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 6 }}>
                    <Typography color="text.secondary">
                      No staff members added yet. Click &ldquo;Add Staff Member&rdquo; to begin.
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
              {employees.map((emp) => (
                <TableRow key={emp.employee_id} hover>
                  <TableCell>
                    <Typography sx={{ fontWeight: 600 }}>{emp.full_name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {emp.contact_number}
                      {emp.email ? ` • ${emp.email}` : ''}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip label={emp.role_name} size="small" color="primary" variant="outlined" />
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={
                        emp.availability_mode === 'opt_out'
                          ? 'Regular (Opt-Out)'
                          : 'On-Call (Opt-In)'
                      }
                      sx={{
                        bgcolor: emp.availability_mode === 'opt_in' ? '#F6EED9' : '#EEF2EF',
                        color: emp.availability_mode === 'opt_in' ? '#7A5908' : '#2E4033',
                      }}
                    />
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={emp.is_active}
                      onChange={(e) =>
                        toggleActiveMutation.mutate({
                          id: emp.employee_id,
                          is_active: e.target.checked,
                        })
                      }
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<CalendarMonthIcon />}
                      onClick={() => setSelectedEmployee(emp)}
                    >
                      {emp.availability_mode === 'opt_out' ? 'Log Blockouts' : 'Log Available Dates'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <AddEmployeeDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        roles={roles}
      />

      <AvailabilityDrawer
        employee={selectedEmployee}
        onClose={() => setSelectedEmployee(null)}
      />
    </Stack>
  )
}

function AddEmployeeDialog({
  open,
  onClose,
  roles,
}: {
  open: boolean
  onClose: () => void
  roles: { role_id: string; name: string }[]
}) {
  const queryClient = useQueryClient()
  const [fullName, setFullName] = useState('')
  const [contactNumber, setContactNumber] = useState('')
  const [email, setEmail] = useState('')
  const [mode, setMode] = useState<AvailabilityMode>('opt_out')
  const [roleId, setRoleId] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const createMutation = useMutation({
    mutationFn: api.createEmployee,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] })
      queryClient.invalidateQueries({ queryKey: ['resolve-availability'] })
      setFullName('')
      setContactNumber('')
      setEmail('')
      setMode('opt_out')
      setRoleId('')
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
    createMutation.mutate({
      full_name: fullName,
      contact_number: contactNumber,
      email: email.trim() || null,
      availability_mode: mode,
      primary_role_id: roleId,
    })
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <form onSubmit={handleSubmit}>
        <DialogTitle sx={{ fontFamily: '"Fraunces", Georgia, serif' }}>
          Add Catering Staff Member
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            {formError && <Alert severity="error">{formError}</Alert>}
            <TextField
              label="Full Name"
              required
              fullWidth
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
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
            <FormControl fullWidth required>
              <InputLabel>Primary Role</InputLabel>
              <Select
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
              <InputLabel>Schedule Policy</InputLabel>
              <Select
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
          <Button type="submit" variant="contained" disabled={createMutation.isPending}>
            Save Employee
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
      onClose={onClose}
      slotProps={{ paper: { sx: { width: { xs: '100%', sm: 440 }, p: 3, borderRadius: 0 } } }}
    >
      {employee && (
        <Stack spacing={3}>
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', alignItems: 'center' }}
          >
            <Box>
              <Typography variant="h4" color="primary.main">
                {employee.full_name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {isOptOut
                  ? 'Regular Staff — Log dates they CANNOT work'
                  : 'On-Call Staff — Log dates they ARE available to work'}
              </Typography>
            </Box>
            <IconButton onClick={onClose}>
              <CloseIcon />
            </IconButton>
          </Stack>

          <Divider />

          <Stack spacing={2}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              {isOptOut ? 'Add Unavailability Window' : 'Add Available Window'}
            </Typography>
            {entryError && <Alert severity="error">{entryError}</Alert>}
            <DatePicker
              label="Start Date"
              value={startDate}
              onChange={(val) => {
                setStartDate(val)
                if (val && endDate && val.isAfter(endDate)) setEndDate(val)
              }}
            />
            <DatePicker
              label="End Date"
              value={endDate}
              minDate={startDate ?? undefined}
              onChange={(val) => setEndDate(val)}
            />
            <TextField
              label="Note / Reason (Optional)"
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
              {isOptOut ? 'Block Out Dates' : 'Submit Available Dates'}
            </Button>
          </Stack>

          <Divider />

          <Stack spacing={1.5}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              Logged Date Ranges ({entries.length})
            </Typography>
            {entries.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No date entries recorded yet.
              </Typography>
            ) : (
              entries.map((entry) => (
                <Box
                  key={entry.entry_id}
                  sx={{
                    p: 2,
                    borderRadius: '14px',
                    border: '1px solid',
                    borderColor: 'divider',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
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
                    onClick={() => deleteEntryMutation.mutate(entry.entry_id)}
                  >
                    <DeleteOutlinedIcon fontSize="small" />
                  </IconButton>
                </Box>
              ))
            )}
          </Stack>
        </Stack>
      )}
    </Drawer>
  )
}