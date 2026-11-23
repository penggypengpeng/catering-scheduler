import type {
  AvailabilityEntry,
  AvailabilityMode,
  AvailabilityStatus,
  CateringEvent,
  EmployeeWithRole,
  EventDetailResponse,
  EventStatus,
  ResolvedEmployeeAvailability,
  Role,
} from './types'

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Request failed (${res.status})`)
  }
  if (res.status === 204) return undefined as T
  return res.json()
}

export const api = {
  getRoles: () => request<Role[]>('/api/roles'),

  getEmployees: (includeInactive = false) =>
    request<EmployeeWithRole[]>(`/api/employees?include_inactive=${includeInactive}`),

  createEmployee: (data: {
    full_name: string
    contact_number: string
    email?: string | null
    availability_mode: AvailabilityMode
    primary_role_id: string
  }) =>
    request<EmployeeWithRole>('/api/employees', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateEmployee: (
    employeeId: string,
    data: Partial<{
      full_name: string
      contact_number: string
      email: string | null
      availability_mode: AvailabilityMode
      primary_role_id: string
      is_active: boolean
    }>,
  ) =>
    request<EmployeeWithRole>(`/api/employees/${employeeId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  getEmployeeAvailability: (employeeId: string) =>
    request<AvailabilityEntry[]>(`/api/employees/${employeeId}/availability`),

  createAvailabilityEntry: (
    employeeId: string,
    data: {
      start_date: string
      end_date: string
      status: AvailabilityStatus
      note?: string | null
    },
  ) =>
    request<AvailabilityEntry>(`/api/employees/${employeeId}/availability`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteAvailabilityEntry: (entryId: string) =>
    request<void>(`/api/availability/${entryId}`, { method: 'DELETE' }),

  resolveAvailability: (params: {
    date?: string
    starts_at?: string
    ends_at?: string
    exclude_event_id?: string
  }) => {
    const qs = new URLSearchParams()
    if (params.date) qs.set('date', params.date)
    if (params.starts_at) qs.set('starts_at', params.starts_at)
    if (params.ends_at) qs.set('ends_at', params.ends_at)
    if (params.exclude_event_id) qs.set('exclude_event_id', params.exclude_event_id)
    return request<ResolvedEmployeeAvailability[]>(`/api/availability/resolve?${qs.toString()}`)
  },

  getEvents: (status?: EventStatus) =>
    request<CateringEvent[]>(status ? `/api/events?status=${status}` : '/api/events'),

  getEventDetail: (eventId: string) =>
    request<EventDetailResponse>(`/api/events/${eventId}`),

  createEvent: (data: {
    title: string
    client_name: string
    venue: string
    starts_at: string
    ends_at: string
    status?: EventStatus
  }) =>
    request<CateringEvent>('/api/events', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateEventStatus: (eventId: string, status: EventStatus) =>
    request<CateringEvent>(`/api/events/${eventId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  assignEmployee: (eventId: string, employeeId: string, assignedRoleId?: string) =>
    request(`/api/events/${eventId}/assignments`, {
      method: 'POST',
      body: JSON.stringify({
        employee_id: employeeId,
        assigned_role_id: assignedRoleId ?? null,
      }),
    }),

  removeAssignment: (eventId: string, employeeId: string) =>
    request<void>(`/api/events/${eventId}/assignments/${employeeId}`, {
      method: 'DELETE',
    }),
}