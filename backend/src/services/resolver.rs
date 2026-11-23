use chrono::{Duration, NaiveDate, NaiveDateTime, NaiveTime};
use sqlx::{FromRow, PgPool};
use std::collections::HashMap;
use uuid::Uuid;

use crate::{
    error::AppError,
    models::{
        AvailabilityBucket, AvailabilityEntry, AvailabilityMode, AvailabilityReason,
        AvailabilityStatus, BookedEventSummary, EmployeeWithRole, ResolvedEmployeeAvailability,
    },
};

#[derive(Debug, Clone)]
pub enum ResolutionWindow {
    /// Used when browsing a calendar day before picking specific event hours.
    FullDate(NaiveDate),
    /// Used when staffing or validating a specific event window (supports overnight).
    TimeWindow {
        starts_at: NaiveDateTime,
        ends_at: NaiveDateTime,
    },
}

#[derive(Debug, FromRow)]
struct ConfirmedAssignmentRow {
    employee_id: Uuid,
    event_id: Uuid,
    title: String,
    venue: String,
    starts_at: NaiveDateTime,
    ends_at: NaiveDateTime,
}

pub async fn resolve_all_employees(
    db: &PgPool,
    window: ResolutionWindow,
    exclude_event_id: Option<Uuid>,
) -> Result<Vec<ResolvedEmployeeAvailability>, AppError> {
    let (span_start_date, span_end_date, exact_window) = match window {
        ResolutionWindow::FullDate(d) => (d, d, None),
        ResolutionWindow::TimeWindow { starts_at, ends_at } => {
            if ends_at <= starts_at {
                return Err(AppError::BadRequest(
                    "ends_at must be strictly after starts_at.".into(),
                ));
            }
            // Subtract 1 microsecond so an event ending at 00:00:00 doesn't spill into the next date
            let effective_end_date = (ends_at - Duration::microseconds(1)).date();
            (starts_at.date(), effective_end_date, Some((starts_at, ends_at)))
        }
    };

    // 1. Fetch all active employees with their primary role
    let employees = sqlx::query_as::<_, EmployeeWithRole>(
        r#"
        SELECT
            e.employee_id,
            e.full_name,
            e.contact_number,
            e.email,
            e.availability_mode,
            e.is_active,
            r.role_id,
            r.name AS role_name
        FROM employees e
        JOIN employee_roles er ON e.employee_id = er.employee_id AND er.is_primary = TRUE
        JOIN roles r ON er.role_id = r.role_id
        WHERE e.is_active = TRUE
        ORDER BY e.full_name ASC
        "#,
    )
    .fetch_all(db)
    .await?;

    // 2. Fetch all personal availability entries overlapping [span_start_date, span_end_date]
    let entries = sqlx::query_as::<_, AvailabilityEntry>(
        r#"
        SELECT entry_id, employee_id, start_date, end_date, status, note, created_at
        FROM availability_entries
        WHERE start_date <= $2 AND end_date >= $1
        "#,
    )
    .bind(span_start_date)
    .bind(span_end_date)
    .fetch_all(db)
    .await?;

    let mut entries_by_emp: HashMap<Uuid, Vec<AvailabilityEntry>> = HashMap::new();
    for entry in entries {
        entries_by_emp
            .entry(entry.employee_id)
            .or_default()
            .push(entry);
    }

    // 3. Fetch all CONFIRMED assignments touching any calendar date in [span_start_date, span_end_date]
    let day_boundary_start = span_start_date.and_time(NaiveTime::MIN);
    let day_boundary_end = (span_end_date + Duration::days(1)).and_time(NaiveTime::MIN);

    let confirmed_rows = sqlx::query_as::<_, ConfirmedAssignmentRow>(
        r#"
        SELECT
            ea.employee_id,
            ce.event_id,
            ce.title,
            ce.venue,
            ce.starts_at,
            ce.ends_at
        FROM event_assignments ea
        JOIN catering_events ce ON ea.event_id = ce.event_id
        WHERE ea.status = 'assigned'
          AND ce.status = 'confirmed'
          AND ce.starts_at < $2
          AND ce.ends_at > $1
          AND ($3::uuid IS NULL OR ce.event_id <> $3)
        ORDER BY ce.starts_at ASC
        "#,
    )
    .bind(day_boundary_start)
    .bind(day_boundary_end)
    .bind(exclude_event_id)
    .fetch_all(db)
    .await?;

    let mut bookings_by_emp: HashMap<Uuid, Vec<ConfirmedAssignmentRow>> = HashMap::new();
    for row in confirmed_rows {
        bookings_by_emp
            .entry(row.employee_id)
            .or_default()
            .push(row);
    }

    // 4. Evaluate Stage 1 (Personal Policy) and Stage 2 (Confirmed Bookings) per employee
    let mut resolved = Vec::with_capacity(employees.len());

    for emp in employees {
        let emp_entries = entries_by_emp.get(&emp.employee_id);

        // --- STAGE 1: Personal Availability Check ---
        let stage1_block: Option<AvailabilityReason> = match emp.availability_mode {
            AvailabilityMode::OptOut => {
                // Blocked if ANY unavailable entry overlaps the event's date span
                emp_entries
                    .and_then(|list| {
                        list.iter()
                            .find(|e| e.status == AvailabilityStatus::Unavailable)
                    })
                    .map(|e| AvailabilityReason::PersonalBlockout {
                        note: e.note.clone(),
                    })
            }
            AvailabilityMode::OptIn => {
                // Must have an 'available' entry covering EVERY calendar day in [span_start_date, span_end_date]
                let mut current = span_start_date;
                let mut missing_day = false;
                while current <= span_end_date {
                    let covered = emp_entries.is_some_and(|list| {
                        list.iter().any(|e| {
                            e.status == AvailabilityStatus::Available
                                && e.start_date <= current
                                && e.end_date >= current
                        })
                    });
                    if !covered {
                        missing_day = true;
                        break;
                    }
                    current += Duration::days(1);
                }

                if missing_day {
                    Some(AvailabilityReason::NotOptedIn)
                } else {
                    None
                }
            }
        };

        if let Some(reason) = stage1_block {
            resolved.push(ResolvedEmployeeAvailability {
                employee: emp,
                bucket: AvailabilityBucket::UnavailableOrBooked,
                reason,
            });
            continue;
        }

        // --- STAGE 2: Confirmed Event Conflict / Same-Day Check ---
        let emp_bookings = bookings_by_emp.remove(&emp.employee_id).unwrap_or_default();

        if emp_bookings.is_empty() {
            resolved.push(ResolvedEmployeeAvailability {
                employee: emp,
                bucket: AvailabilityBucket::CompletelyFree,
                reason: AvailabilityReason::Clear,
            });
            continue;
        }

        let mut conflicting = Vec::new();
        let mut same_day = Vec::new();

        for b in emp_bookings {
            let summary = BookedEventSummary {
                event_id: b.event_id,
                title: b.title,
                venue: b.venue,
                starts_at: b.starts_at,
                ends_at: b.ends_at,
            };

            match exact_window {
                Some((win_start, win_end)) => {
                    // Half-open interval overlap check: [starts_at, ends_at)
                    if b.starts_at < win_end && b.ends_at > win_start {
                        conflicting.push(summary);
                    } else {
                        same_day.push(summary);
                    }
                }
                None => {
                    // Browsing a full date without a target time window yet
                    same_day.push(summary);
                }
            }
        }

        if !conflicting.is_empty() {
            resolved.push(ResolvedEmployeeAvailability {
                employee: emp,
                bucket: AvailabilityBucket::UnavailableOrBooked,
                reason: AvailabilityReason::TimeConflict {
                    events: conflicting,
                },
            });
        } else {
            resolved.push(ResolvedEmployeeAvailability {
                employee: emp,
                bucket: AvailabilityBucket::FreeSameDayEvent,
                reason: AvailabilityReason::SameDayNonOverlapping { events: same_day },
            });
        }
    }

    Ok(resolved)
}