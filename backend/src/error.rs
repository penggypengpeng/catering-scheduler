use axum::{
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde::Serialize;

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("{0}")]
    BadRequest(String),

    #[error("{0}")]
    NotFound(String),

    #[error("{0}")]
    Conflict(String),

    #[error("Database error: {0}")]
    Database(#[from] sqlx::Error),
}

#[derive(Serialize)]
struct ErrorBody {
    error: String,
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, message) = match &self {
            AppError::BadRequest(msg) => (StatusCode::BAD_REQUEST, msg.clone()),
            AppError::NotFound(msg) => (StatusCode::NOT_FOUND, msg.clone()),
            AppError::Conflict(msg) => (StatusCode::CONFLICT, msg.clone()),
            AppError::Database(sqlx::Error::RowNotFound) => {
                (StatusCode::NOT_FOUND, "Requested record was not found".into())
            }
            AppError::Database(sqlx::Error::Database(db_err)) => {
                match db_err.code().as_deref() {
                    // 23P01: exclusion_violation (overlapping availability daterange)
                    Some("23P01") => (
                        StatusCode::CONFLICT,
                        "Date range overlaps with an existing availability entry for this employee."
                            .into(),
                    ),
                    // 23505: unique_violation
                    Some("23505") => (
                        StatusCode::CONFLICT,
                        "A record with these unique values already exists.".into(),
                    ),
                    // 23503: foreign_key_violation
                    Some("23503") => (
                        StatusCode::BAD_REQUEST,
                        "Referenced employee, role, or event does not exist.".into(),
                    ),
                    // 23514: check_violation
                    Some("23514") => (
                        StatusCode::BAD_REQUEST,
                        "Invalid date or time range order.".into(),
                    ),
                    _ => {
                        tracing::error!("Unhandled database error: {:?}", db_err);
                        (
                            StatusCode::INTERNAL_SERVER_ERROR,
                            "Internal database error".into(),
                        )
                    }
                }
            }
            AppError::Database(err) => {
                tracing::error!("Database error: {:?}", err);
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "Internal database error".into(),
                )
            }
        };

        (status, Json(ErrorBody { error: message })).into_response()
    }
}