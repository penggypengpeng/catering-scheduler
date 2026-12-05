export type AvailabilityMode = 'opt_out' | 'opt_in'
export type AvailabilityStatus = 'available' | 'unavailable'
export type EventStatus = 'inquiry' | 'confirmed' | 'completed' | 'cancelled'
export type AssignmentStatus = 'assigned' | 'dropped'
export type AvailabilityBucket =
  | 'completely_free'
  | 'free_same_day_event'
  | 'unavailable_or_booked'

export interface Role {
  role_id: string
  name: string
}

export interface EmployeeWithRole {
  employee_id: string
  full_name: string
  contact_number: string
  email: string | null
  availability_mode: AvailabilityMode
  is_active: boolean
  role_id: string
  role_name: string
}

export interface AvailabilityEntry {
  entry_id: string
  employee_id: string
  start_date: string // YYYY-MM-DD
  end_date: string   // YYYY-MM-DD
  status: AvailabilityStatus
  note: string | null
  created_at: string
}

export interface BookedEventSummary {
  event_id: string
  title: string
  venue: string
  starts_at: string // YYYY-MM-DDTHH:MM:SS
  ends_at: string
}

export type AvailabilityReason =
  | { type: 'clear' }
  | { type: 'personal_blockout'; note: string | null }
  | { type: 'not_opted_in' }
  | { type: 'same_day_non_overlapping'; events: BookedEventSummary[] }
  | { type: 'time_conflict'; events: BookedEventSummary[] }

export interface ResolvedEmployeeAvailability {
  employee: EmployeeWithRole
  bucket: AvailabilityBucket
  reason: AvailabilityReason
}

export interface CateringEvent {
  event_id: string
  title: string
  client_name: string
  venue: string
  starts_at: string
  ends_at: string
  status: EventStatus
  roster_count: number
  created_at: string
  updated_at: string
}

export interface RosterMemberView {
  assignment_id: string
  employee_id: string
  full_name: string
  contact_number: string
  assigned_role_id: string
  assigned_role_name: string
  status: AssignmentStatus
}

export interface EventDetailResponse {
  event: CateringEvent
  roster: RosterMemberView[]
}