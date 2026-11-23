# Lucille's Premium Catering — Roster & Availability

A full-stack workforce scheduling and event roster application built for **Lucille's Premium Catering**. Designed specifically for on-demand catering operations without fixed weekly shifts, the system tracks irregular employee availability, supports cross-midnight events, and prevents double-bookings at both the application and database layers.

---

## Key Domain & Engineering Highlights

* **Dual Availability Policies (`Opt-Out` vs. `Opt-In`):**
  * **Regular Staff (`opt_out`):** Assumed available on all future calendar dates unless covered by an explicit `unavailable` blackout range.
  * **On-Call Staff (`opt_in`):** Assumed unavailable by default unless they explicitly submit `available` date ranges.
* **Database-Level Overlap Prevention (PostgreSQL GiST):**
  * Uses PostgreSQL's `btree_gist` extension and an `EXCLUDE USING gist` constraint on `daterange(start_date, end_date, '[]')` per `employee_id`. Contradictory or overlapping availability entries are rejected by the database (`23P01`) and surfaced cleanly as `409 Conflict` API responses.
* **Overnight Event Support & Multi-Day Span Checks:**
  * Events store wall-clock timestamps (`starts_at` and `ends_at`) to natively support functions crossing midnight (e.g., `18:00` to `02:00` the next day).
  * Personal availability is evaluated across every calendar day touched by `[starts_at::date, (ends_at - 1μs)::date]`, ensuring an event ending at exactly `00:00:00` does not falsely require availability on the following day.
* **Two-Stage Availability Resolution & UI Buckets:**
  * Evaluates personal date overrides first, then checks `confirmed` catering assignments using half-open interval intersection (`[starts_at, ends_at)`), sorting active staff into three actionable buckets:
    1. **Completely Free** — Clear for the entire date/window.
    2. **Free (Same-Day Event)** — Working another confirmed event on the same day with non-overlapping hours (surfaced with a visual warning and event details).
    3. **Unavailable / Booked** — Blocked out personally, not opted in, or overlapping with a confirmed booking.
* **Inquiry-to-Confirmed State Guard:**
  * Staff can be tentatively drafted onto `inquiry` events without locking them out of other inquiries. Promoting an event from `inquiry` to `confirmed` re-runs the two-stage resolver across all drafted staff and blocks confirmation if any assigned employee has a conflict.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Backend** | **Rust + Axum 0.8 + Tokio** | Async REST API, type-safe extractors, structured error mapping (`thiserror`), and `tower-http` tracing/CORS. |
| **Database** | **PostgreSQL 17 + SQLx 0.8** | Relational schema, SQL migrations, `btree_gist` range exclusion constraints, and native `DATE`/`TIMESTAMP` handling. |
| **Frontend** | **React 19 + TypeScript + Vite** | Single-page operational dashboard with strict end-to-end API contracts. |
| **UI & Styling** | **Material UI (MUI v9) + MUI X Pickers** | Custom theme inspired by Lucille's forest green (`#154722`) and burnished gold (`#B68B22`) palette, paired with `Fraunces` and `Commissioner` typography. |
| **State & Dates** | **TanStack Query + Day.js** | Server-state caching, automatic query invalidation on roster mutations, and wall-clock date/time formatting. |

---

## Data Model Overview

```text
[ roles ] 1 --------< [ employee_roles ] >-------- 1 [ employees ]
    |                                                    |       |
    | (1)                                            (1) |       | (1)
    |                                                    v       v
    +--------------> [ event_assignments ] <---- (0..*) [ availability_entries ]
                            ^
                            | (0..*)
                            | (1)
                     [ catering_events ]
```

* **`employees` & `roles` / `employee_roles`:** Separates role definitions (`Head Chef`, `Line Cook`, `Server`, `Bartender`, `Driver / Setup`) via an associative table constrained to one primary role in v1 (`WHERE is_primary = TRUE`), allowing multi-role assignments later without schema changes.
* **`availability_entries`:** Unified date-range override table enforcing `end_date >= start_date` and non-overlapping `daterange` intervals per employee.
* **`catering_events` & `event_assignments`:** Tracks event lifecycle (`inquiry`, `confirmed`, `completed`, `cancelled`) and assigns employees with event-specific role tracking.

---

## Repository Structure

```text
catering-scheduler/
├── docker-compose.yml              # PostgreSQL 17 container configuration
├── backend/
│   ├── Cargo.toml
│   ├── .env.example
│   ├── migrations/
│   │   └── *_init_schema.sql       # Enums, tables, GiST constraints, and seed roles
│   └── src/
│       ├── main.rs                 # Tokio runtime, PgPool initialization, Axum router
│       ├── error.rs                # Centralized AppError -> HTTP status / JSON mapper
│       ├── models/                 # Domain structs, enums, and DTOs
│       ├── services/
│       │   └── resolver.rs         # Two-stage availability & conflict resolution engine
│       └── routes/
│           ├── employees.rs        # Roles and staff directory CRUD
│           ├── availability.rs     # Opt-in / opt-out date override management
│           └── events.rs           # Event CRUD, roster assignments, status transitions
└── frontend/
    ├── index.html                  # Google Fonts (Fraunces & Commissioner)
    ├── vite.config.ts              # Dev server + /api proxy to localhost:3000
    └── src/
        ├── theme.ts                # Custom MUI v9 palette and component overrides
        ├── api/                    # TypeScript domain types and typed fetch client
        ├── components/
        │   └── AppShell.tsx        # Persistent left navigation drawer
        └── pages/
            ├── DailyAvailabilityPage.tsx
            ├── EventsPage.tsx
            └── StaffDirectoryPage.tsx
```

---

## Getting Started

### Prerequisites
* **Rust** (stable toolchain, 1.80+) and `sqlx-cli`:
  ```bash
  cargo install sqlx-cli --no-default-features --features rustls,postgres
  ```
* **Node.js** (20+) and **npm**
* **Docker** & **Docker Compose**

### 1. Start PostgreSQL
From the repository root, start the PostgreSQL container (mapped to host port `5433` to avoid colliding with any local PostgreSQL instance on `5432`):

```bash
docker compose up -d
```

### 2. Configure & Run the Axum Backend
Create `backend/.env` from the example file, run the database migrations, and start the API server:

```bash
cd backend
cp .env.example .env
# Ensure DATABASE_URL matches your configured port:
# DATABASE_URL=postgres://catering_user:catering_pass@localhost:5433/catering_db

sqlx migrate run
cargo run
```
The API will listen on `http://localhost:3000` (verify via `GET http://localhost:3000/api/health`).

### 3. Start the React Frontend
In a second terminal, install dependencies and start the Vite development server:

```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. Vite automatically proxies all `/api/*` requests to the Axum backend.

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Verifies API and PostgreSQL connection health. |
| `GET` | `/api/roles` | Lists available catering roles. |
| `GET` | `/api/employees` | Lists active (or all, via `?include_inactive=true`) staff with primary roles. |
| `POST` | `/api/employees` | Creates a new `opt_out` or `opt_in` employee with a primary role. |
| `PATCH` | `/api/employees/{id}` | Updates employee profile, role, policy, or active status. |
| `GET` | `/api/employees/{id}/availability` | Lists logged date overrides for an employee. |
| `POST` | `/api/employees/{id}/availability` | Logs an `unavailable` (`opt_out`) or `available` (`opt_in`) date range. |
| `DELETE` | `/api/availability/{entry_id}` | Removes a logged date override. |
| `GET` | `/api/availability/resolve` | Resolves all active staff into availability buckets for `?date=` or `?starts_at=&ends_at=`. |
| `GET` | `/api/events` | Lists catering events (optional `?status=` filter). |
| `POST` | `/api/events` | Creates a single-day or overnight catering event. |
| `GET` | `/api/events/{id}` | Fetches event metadata and currently assigned staff roster. |
| `POST` | `/api/events/{id}/assignments` | Assigns an employee to an event (enforces conflict checks if `confirmed`). |
| `DELETE` | `/api/events/{id}/assignments/{emp_id}` | Removes an employee from an event roster. |
| `PATCH` | `/api/events/{id}/status` | Updates event status; re-validates all assigned staff before promoting to `confirmed`. |

---

## Future Enhancements

* **Authentication & Role-Based Access:** Session-based owner login (`tower-sessions` + Argon2) plus a self-service portal for on-call staff to submit their own open dates.
* **Event Schedule Rescheduling:** Automatic conflict re-validation when editing the `starts_at` or `ends_at` timestamps of an already `confirmed` event.
* **Multi-Role Qualification:** Relaxing the single-primary-role constraint in `employee_roles` so cross-trained staff (e.g., *Driver / Setup* + *Server*) can be filtered and assigned by secondary skills.