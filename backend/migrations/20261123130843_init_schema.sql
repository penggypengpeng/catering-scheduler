-- Add migration script here
-- Enable btree_gist so UUID equality (=) and DATERANGE overlap (&&)
-- can be combined inside a single GiST exclusion constraint.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Domain Enums
CREATE TYPE availability_mode AS ENUM ('opt_out', 'opt_in');
CREATE TYPE availability_status AS ENUM ('available', 'unavailable');
CREATE TYPE event_status AS ENUM ('inquiry', 'confirmed', 'completed', 'cancelled');
CREATE TYPE assignment_status AS ENUM ('assigned', 'dropped');

-- 1. Employees
CREATE TABLE employees (
    employee_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL,
    contact_number TEXT NOT NULL,
    email TEXT,
    availability_mode availability_mode NOT NULL DEFAULT 'opt_out',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Roles Lookup
CREATE TABLE roles (
    role_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE
);

-- 3. Employee-Role Mapping (Future-proof M:N, constrained to 1 primary role in v1)
CREATE TABLE employee_roles (
    employee_id UUID NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(role_id) ON DELETE RESTRICT,
    is_primary BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (employee_id, role_id)
);

-- Enforce at most one primary role per employee while allowing secondary roles later
CREATE UNIQUE INDEX idx_employee_single_primary_role
    ON employee_roles (employee_id)
    WHERE is_primary = TRUE;

-- 4. Availability Entries (Date-range overrides for both Opt-Out and Opt-In staff)
CREATE TABLE availability_entries (
    entry_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id UUID NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status availability_status NOT NULL,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_availability_date_order CHECK (end_date >= start_date),

    -- Prevent overlapping availability/unavailability entries for the same employee.
    -- '[]' treats both start_date and end_date as inclusive calendar days.
    CONSTRAINT excl_employee_overlapping_availability
        EXCLUDE USING gist (
            employee_id WITH =,
            daterange(start_date, end_date, '[]') WITH &&
        )
);

CREATE INDEX idx_availability_employee_dates
    ON availability_entries (employee_id, start_date, end_date);

-- 5. Catering Events (Supports single-day and cross-midnight schedules)
CREATE TABLE catering_events (
    event_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    client_name TEXT NOT NULL,
    venue TEXT NOT NULL,
    starts_at TIMESTAMP NOT NULL,
    ends_at TIMESTAMP NOT NULL,
    status event_status NOT NULL DEFAULT 'inquiry',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_event_time_order CHECK (ends_at > starts_at)
);

CREATE INDEX idx_events_status_starts_at
    ON catering_events (status, starts_at);

-- 6. Event Assignments (Roster linking employees to events)
CREATE TABLE event_assignments (
    assignment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES catering_events(event_id) ON DELETE CASCADE,
    employee_id UUID NOT NULL REFERENCES employees(employee_id) ON DELETE RESTRICT,
    assigned_role_id UUID NOT NULL REFERENCES roles(role_id) ON DELETE RESTRICT,
    status assignment_status NOT NULL DEFAULT 'assigned',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_event_employee UNIQUE (event_id, employee_id)
);

CREATE INDEX idx_assignments_employee_status
    ON event_assignments (employee_id, status);

-- Seed baseline catering roles
INSERT INTO roles (name) VALUES
    ('Head Chef'),
    ('Line Cook'),
    ('Server'),
    ('Bartender'),
    ('Driver / Setup');