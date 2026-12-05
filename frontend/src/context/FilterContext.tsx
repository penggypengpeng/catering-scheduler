import { createContext, useContext, useState } from 'react'
import dayjs, { Dayjs } from 'dayjs'
import type { AvailabilityBucket, AvailabilityMode, EventStatus } from '../api/types'

export type EventStatusFilter = 'all' | EventStatus
export type StaffPolicyTab = 'all' | AvailabilityMode

export interface AvailabilityFilters {
  useExactWindow: boolean
  selectedDate: Dayjs | null
  startsAt: Dayjs | null
  endsAt: Dayjs | null
  selectedRoleId: string
  searchQuery: string
  activeBucket: AvailabilityBucket
}

export interface EventFilters {
  statusFilter: EventStatusFilter
  searchQuery: string
  upcomingOnly: boolean
}

export interface StaffFilters {
  policyTab: StaffPolicyTab
  searchQuery: string
  roleFilter: string
  activeOnly: boolean
}

interface FilterContextValue {
  availabilityFilters: AvailabilityFilters
  setAvailabilityFilters: React.Dispatch<React.SetStateAction<AvailabilityFilters>>
  resetAvailabilityFilters: () => void

  eventFilters: EventFilters
  setEventFilters: React.Dispatch<React.SetStateAction<EventFilters>>
  resetEventFilters: () => void

  staffFilters: StaffFilters
  setStaffFilters: React.Dispatch<React.SetStateAction<StaffFilters>>
  resetStaffFilters: () => void
}

const FilterContext = createContext<FilterContextValue | null>(null)

export function FilterProvider({ children }: { children: React.ReactNode }) {
  const [availabilityFilters, setAvailabilityFilters] = useState<AvailabilityFilters>({
    useExactWindow: false,
    selectedDate: dayjs(),
    startsAt: dayjs().hour(10).minute(0).second(0),
    endsAt: dayjs().hour(15).minute(0).second(0),
    selectedRoleId: 'all',
    searchQuery: '',
    activeBucket: 'completely_free',
  })

  const [eventFilters, setEventFilters] = useState<EventFilters>({
    statusFilter: 'all',
    searchQuery: '',
    upcomingOnly: false,
  })

  const [staffFilters, setStaffFilters] = useState<StaffFilters>({
    policyTab: 'all',
    searchQuery: '',
    roleFilter: 'all',
    activeOnly: false,
  })

  const resetAvailabilityFilters = () =>
    setAvailabilityFilters((prev) => ({
      ...prev,
      selectedRoleId: 'all',
      searchQuery: '',
    }))

  const resetEventFilters = () =>
    setEventFilters({
      statusFilter: 'all',
      searchQuery: '',
      upcomingOnly: false,
    })

  const resetStaffFilters = () =>
    setStaffFilters({
      policyTab: 'all',
      searchQuery: '',
      roleFilter: 'all',
      activeOnly: false,
    })

  return (
    <FilterContext.Provider
      value={{
        availabilityFilters,
        setAvailabilityFilters,
        resetAvailabilityFilters,
        eventFilters,
        setEventFilters,
        resetEventFilters,
        staffFilters,
        setStaffFilters,
        resetStaffFilters,
      }}
    >
      {children}
    </FilterContext.Provider>
  )
}

export function useFilterState() {
  const ctx = useContext(FilterContext)
  if (!ctx) {
    throw new Error('useFilterState must be used within a FilterProvider')
  }
  return ctx
}