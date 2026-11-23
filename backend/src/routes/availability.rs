use axum::{
    extract::{Path, State},
    http::StatusCode,
    routing::{delete, get},
    Json, Router,
};
use uuid::Uuid;

use crate::{
    error::AppError,
    models::{
        AvailabilityEntry, AvailabilityMode, AvailabilityStatus, CreateAvailabilityEntryRequest,
    },
    AppState,
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route(
            "/employees/{employee_id}/availability",
            get(list_employee_availability).post(create_availability_entry),
        )
        .route("/availability/{entry_id}", delete(delete_availability_entry))
}

async fn list_employee_availability(
    State(state): State<AppState>,
    Path(employee_id): Path<Uuid>,
) -> Result<Json<Vec<AvailabilityEntry>>, AppError> {
    let entries = sqlx::query_as::<_, AvailabilityEntry>(
        r#"
        SELECT entry_id, employee_id, start_date, end_date, status, note, created_at
        FROM availability_entries
        WHERE employee_id = $1
        ORDER BY start_date ASC
        "#,
    )
    .bind(employee_id)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(entries))
}

async fn create_availability_entry(
    State(state): State<AppState>,
    Path(employee_id): Path<Uuid>,
    Json(payload): Json<CreateAvailabilityEntryRequest>,
) -> Result<(StatusCode, Json<AvailabilityEntry>), AppError> {
    if payload.end_date < payload.start_date {
        return Err(AppError::BadRequest(
            "end_date must be on or after start_date.".into(),
        ));
    }

    let mode = sqlx::query_scalar::<_, AvailabilityMode>(
        "SELECT availability_mode FROM employees WHERE employee_id = $1",
    )
    .bind(employee_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::NotFound("Employee not found.".into()))?;

    match (mode, payload.status) {
        (AvailabilityMode::OptOut, AvailabilityStatus::Available) => {
            return Err(AppError::BadRequest(
                "Opt-out (regular) employees are available by default and can only log 'unavailable' entries."
                    .into(),
            ));
        }
        (AvailabilityMode::OptIn, AvailabilityStatus::Unavailable) => {
            return Err(AppError::BadRequest(
                "Opt-in (on-call) employees are unavailable by default and can only log 'available' entries."
                    .into(),
            ));
        }
        _ => {}
    }

    let entry = sqlx::query_as::<_, AvailabilityEntry>(
        r#"
        INSERT INTO availability_entries (employee_id, start_date, end_date, status, note)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING entry_id, employee_id, start_date, end_date, status, note, created_at
        "#,
    )
    .bind(employee_id)
    .bind(payload.start_date)
    .bind(payload.end_date)
    .bind(payload.status)
    .bind(payload.note.as_deref().map(str::trim))
    .fetch_one(&state.db)
    .await?;

    Ok((StatusCode::CREATED, Json(entry)))
}

async fn delete_availability_entry(
    State(state): State<AppState>,
    Path(entry_id): Path<Uuid>,
) -> Result<StatusCode, AppError> {
    let result = sqlx::query("DELETE FROM availability_entries WHERE entry_id = $1")
        .bind(entry_id)
        .execute(&state.db)
        .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("Availability entry not found.".into()));
    }

    Ok(StatusCode::NO_CONTENT)
}