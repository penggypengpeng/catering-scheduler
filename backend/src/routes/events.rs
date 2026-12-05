use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    routing::{delete, get, patch, post},
    Json, Router,
};
use chrono::{NaiveDate, NaiveDateTime};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

use crate::{
    error::AppError,
    models::{
        AssignEmployeeRequest, AssignmentStatus, AvailabilityBucket, CateringEvent,
        CreateEventRequest, EventAssignment, EventStatus, ResolvedEmployeeAvailability,
    },
    services::resolver::{resolve_all_employees, ResolutionWindow},
    AppState,
};

#[derive(Debug, Deserialize)]
pub struct ResolveAvailabilityQuery {
    pub date: Option<NaiveDate>,
    pub starts_at: Option<NaiveDateTime>,
    pub ends_at: Option<NaiveDateTime>,
    pub exclude_event_id: Option<Uuid>,
}

#[derive(Debug, Deserialize)]
pub struct ListEventsQuery {
    pub status: Option<EventStatus>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateEventStatusRequest {
    pub status: EventStatus,
}

#[derive(Debug, Serialize, FromRow)]
pub struct RosterMemberView {
    pub assignment_id: Uuid,
    pub employee_id: Uuid,
    pub full_name: String,
    pub contact_number: String,
    pub assigned_role_id: Uuid,
    pub assigned_role_name: String,
    pub status: AssignmentStatus,
}

#[derive(Debug, Serialize)]
pub struct EventDetailResponse {
    pub event: CateringEvent,
    pub roster: Vec<RosterMemberView>,
}

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/availability/resolve", get(resolve_availability))
        .route("/events", get(list_events).post(create_event))
        .route("/events/{event_id}", get(get_event_detail))
        .route("/events/{event_id}/status", patch(update_event_status))
        .route("/events/{event_id}/assignments", post(assign_employee))
        .route(
            "/events/{event_id}/assignments/{employee_id}",
            delete(remove_assignment),
        )
}

async fn resolve_availability(
    State(state): State<AppState>,
    Query(query): Query<ResolveAvailabilityQuery>,
) -> Result<Json<Vec<ResolvedEmployeeAvailability>>, AppError> {
    let window = match (query.starts_at, query.ends_at, query.date) {
        (Some(starts_at), Some(ends_at), _) => ResolutionWindow::TimeWindow { starts_at, ends_at },
        (None, None, Some(date)) => ResolutionWindow::FullDate(date),
        _ => {
            return Err(AppError::BadRequest(
                "Provide either 'date' or both 'starts_at' and 'ends_at'.".into(),
            ));
        }
    };

    let resolved = resolve_all_employees(&state.db, window, query.exclude_event_id).await?;
    Ok(Json(resolved))
}

async fn list_events(
    State(state): State<AppState>,
    Query(query): Query<ListEventsQuery>,
) -> Result<Json<Vec<CateringEvent>>, AppError> {
    let events = sqlx::query_as::<_, CateringEvent>(
        r#"
        SELECT 
            event_id, 
            title, 
            client_name, 
            venue, 
            starts_at, 
            ends_at, 
            status,
            (
                SELECT COUNT(*)
                FROM event_assignments ea
                WHERE ea.event_id = catering_events.event_id AND ea.status = 'assigned'
            ) AS roster_count,
            created_at, 
            updated_at
        FROM catering_events
        WHERE ($1::event_status IS NULL OR status = $1)
        ORDER BY starts_at ASC
        "#,
    )
    .bind(query.status)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(events))
}

async fn create_event(
    State(state): State<AppState>,
    Json(payload): Json<CreateEventRequest>,
) -> Result<(StatusCode, Json<CateringEvent>), AppError> {
    if payload.title.trim().is_empty() {
        return Err(AppError::BadRequest("Event title cannot be empty.".into()));
    }
    if payload.ends_at <= payload.starts_at {
        return Err(AppError::BadRequest(
            "ends_at must be strictly after starts_at.".into(),
        ));
    }

    let status = payload.status.unwrap_or(EventStatus::Inquiry);

    let event = sqlx::query_as::<_, CateringEvent>(
        r#"
        INSERT INTO catering_events (title, client_name, venue, starts_at, ends_at, status)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING event_id, title, client_name, venue, starts_at, ends_at, status,             (
                SELECT COUNT(*)
                FROM event_assignments ea
                WHERE ea.event_id = catering_events.event_id AND ea.status = 'assigned'
            ) AS roster_count, created_at, updated_at
        "#,
    )
    .bind(payload.title.trim())
    .bind(payload.client_name.trim())
    .bind(payload.venue.trim())
    .bind(payload.starts_at)
    .bind(payload.ends_at)
    .bind(status)
    .fetch_one(&state.db)
    .await?;

    Ok((StatusCode::CREATED, Json(event)))
}

async fn get_event_detail(
    State(state): State<AppState>,
    Path(event_id): Path<Uuid>,
) -> Result<Json<EventDetailResponse>, AppError> {
    let event = sqlx::query_as::<_, CateringEvent>(
        r#"
        SELECT event_id, title, client_name, venue, starts_at, ends_at, status,             (
                SELECT COUNT(*)
                FROM event_assignments ea
                WHERE ea.event_id = catering_events.event_id AND ea.status = 'assigned'
            ) AS roster_count, created_at, updated_at
        FROM catering_events
        WHERE event_id = $1
        "#,
    )
    .bind(event_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::NotFound("Catering event not found.".into()))?;

    let roster = sqlx::query_as::<_, RosterMemberView>(
        r#"
        SELECT
            ea.assignment_id,
            e.employee_id,
            e.full_name,
            e.contact_number,
            r.role_id AS assigned_role_id,
            r.name AS assigned_role_name,
            ea.status
        FROM event_assignments ea
        JOIN employees e ON ea.employee_id = e.employee_id
        JOIN roles r ON ea.assigned_role_id = r.role_id
        WHERE ea.event_id = $1 AND ea.status = 'assigned'
        ORDER BY r.name ASC, e.full_name ASC
        "#,
    )
    .bind(event_id)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(EventDetailResponse { event, roster }))
}

async fn assign_employee(
    State(state): State<AppState>,
    Path(event_id): Path<Uuid>,
    Json(payload): Json<AssignEmployeeRequest>,
) -> Result<(StatusCode, Json<EventAssignment>), AppError> {
    let event = sqlx::query_as::<_, CateringEvent>(
        r#"
        SELECT event_id, title, client_name, venue, starts_at, ends_at, status,            (
                SELECT COUNT(*)
                FROM event_assignments ea
                WHERE ea.event_id = catering_events.event_id AND ea.status = 'assigned'
            ) AS roster_count, created_at, updated_at
        FROM catering_events
        WHERE event_id = $1
        "#,
    )
    .bind(event_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::NotFound("Catering event not found.".into()))?;

    // If the event is already Confirmed, enforce availability immediately
    if event.status == EventStatus::Confirmed {
        let resolved = resolve_all_employees(
            &state.db,
            ResolutionWindow::TimeWindow {
                starts_at: event.starts_at,
                ends_at: event.ends_at,
            },
            Some(event.event_id),
        )
        .await?;

        let emp_status = resolved
            .into_iter()
            .find(|r| r.employee.employee_id == payload.employee_id)
            .ok_or_else(|| AppError::NotFound("Active employee not found.".into()))?;

        if emp_status.bucket == AvailabilityBucket::UnavailableOrBooked {
            return Err(AppError::Conflict(format!(
                "{} is unavailable or has a conflicting confirmed booking during this event.",
                emp_status.employee.full_name
            )));
        }
    }

    // Resolve role: use provided override or fall back to employee's primary role
    let role_id = match payload.assigned_role_id {
        Some(id) => id,
        None => sqlx::query_scalar::<_, Uuid>(
            "SELECT role_id FROM employee_roles WHERE employee_id = $1 AND is_primary = TRUE",
        )
        .bind(payload.employee_id)
        .fetch_optional(&state.db)
        .await?
        .ok_or_else(|| AppError::BadRequest("Employee has no primary role configured.".into()))?,
    };

    let assignment = sqlx::query_as::<_, EventAssignment>(
        r#"
        INSERT INTO event_assignments (event_id, employee_id, assigned_role_id, status)
        VALUES ($1, $2, $3, 'assigned')
        ON CONFLICT (event_id, employee_id)
        DO UPDATE SET assigned_role_id = EXCLUDED.assigned_role_id, status = 'assigned'
        RETURNING assignment_id, event_id, employee_id, assigned_role_id, status, created_at
        "#,
    )
    .bind(event_id)
    .bind(payload.employee_id)
    .bind(role_id)
    .fetch_one(&state.db)
    .await?;

    Ok((StatusCode::CREATED, Json(assignment)))
}

async fn remove_assignment(
    State(state): State<AppState>,
    Path((event_id, employee_id)): Path<(Uuid, Uuid)>,
) -> Result<StatusCode, AppError> {
    let result =
        sqlx::query("DELETE FROM event_assignments WHERE event_id = $1 AND employee_id = $2")
            .bind(event_id)
            .bind(employee_id)
            .execute(&state.db)
            .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("Assignment not found.".into()));
    }

    Ok(StatusCode::NO_CONTENT)
}

async fn update_event_status(
    State(state): State<AppState>,
    Path(event_id): Path<Uuid>,
    Json(payload): Json<UpdateEventStatusRequest>,
) -> Result<Json<CateringEvent>, AppError> {
    let event = sqlx::query_as::<_, CateringEvent>(
        r#"
        SELECT event_id, title, client_name, venue, starts_at, ends_at, status,            (
                SELECT COUNT(*)
                FROM event_assignments ea
                WHERE ea.event_id = catering_events.event_id AND ea.status = 'assigned'
            ) AS roster_count, created_at, updated_at
        FROM catering_events
        WHERE event_id = $1
        "#,
    )
    .bind(event_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::NotFound("Catering event not found.".into()))?;

    // State-Transition Invariant: Re-validate all drafted staff before promoting to Confirmed
    if payload.status == EventStatus::Confirmed && event.status != EventStatus::Confirmed {
        let assigned_ids = sqlx::query_scalar::<_, Uuid>(
            "SELECT employee_id FROM event_assignments WHERE event_id = $1 AND status = 'assigned'",
        )
        .bind(event_id)
        .fetch_all(&state.db)
        .await?;

        if !assigned_ids.is_empty() {
            let resolved = resolve_all_employees(
                &state.db,
                ResolutionWindow::TimeWindow {
                    starts_at: event.starts_at,
                    ends_at: event.ends_at,
                },
                Some(event_id),
            )
            .await?;

            let conflicts: Vec<String> = resolved
                .into_iter()
                .filter(|r| {
                    assigned_ids.contains(&r.employee.employee_id)
                        && r.bucket == AvailabilityBucket::UnavailableOrBooked
                })
                .map(|r| r.employee.full_name)
                .collect();

            if !conflicts.is_empty() {
                return Err(AppError::Conflict(format!(
                    "Cannot confirm event: the following assigned staff are unavailable or double-booked: {}",
                    conflicts.join(", ")
                )));
            }
        }
    }

    let updated = sqlx::query_as::<_, CateringEvent>(
        r#"
        UPDATE catering_events
        SET status = $2, updated_at = NOW()
        WHERE event_id = $1
        RETURNING event_id, title, client_name, venue, starts_at, ends_at, status, (
                SELECT COUNT(*)
                FROM event_assignments ea
                WHERE ea.event_id = catering_events.event_id AND ea.status = 'assigned'
            ) AS roster_count, created_at, updated_at
        "#,
    )
    .bind(event_id)
    .bind(payload.status)
    .fetch_one(&state.db)
    .await?;

    Ok(Json(updated))
}
