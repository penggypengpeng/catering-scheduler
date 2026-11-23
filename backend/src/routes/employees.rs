use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    routing::{get, patch},
    Json, Router,
};
use serde::Deserialize;
use uuid::Uuid;

use crate::{
    error::AppError,
    models::{CreateEmployeeRequest, Employee, EmployeeWithRole, Role, UpdateEmployeeRequest},
    AppState,
};

#[derive(Debug, Deserialize)]
pub struct ListEmployeesParams {
    pub include_inactive: Option<bool>,
}

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/roles", get(list_roles))
        .route("/employees", get(list_employees).post(create_employee))
        .route("/employees/{employee_id}", patch(update_employee))
}

async fn list_roles(State(state): State<AppState>) -> Result<Json<Vec<Role>>, AppError> {
    let roles = sqlx::query_as::<_, Role>("SELECT role_id, name FROM roles ORDER BY name ASC")
        .fetch_all(&state.db)
        .await?;

    Ok(Json(roles))
}

async fn list_employees(
    State(state): State<AppState>,
    Query(params): Query<ListEmployeesParams>,
) -> Result<Json<Vec<EmployeeWithRole>>, AppError> {
    let include_inactive = params.include_inactive.unwrap_or(false);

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
        WHERE ($1 OR e.is_active = TRUE)
        ORDER BY e.full_name ASC
        "#,
    )
    .bind(include_inactive)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(employees))
}

async fn create_employee(
    State(state): State<AppState>,
    Json(payload): Json<CreateEmployeeRequest>,
) -> Result<(StatusCode, Json<EmployeeWithRole>), AppError> {
    if payload.full_name.trim().is_empty() {
        return Err(AppError::BadRequest("Full name cannot be empty.".into()));
    }

    let mut tx = state.db.begin().await?;

    let employee = sqlx::query_as::<_, Employee>(
        r#"
        INSERT INTO employees (full_name, contact_number, email, availability_mode)
        VALUES ($1, $2, $3, $4)
        RETURNING employee_id, full_name, contact_number, email, availability_mode, is_active, created_at, updated_at
        "#,
    )
    .bind(payload.full_name.trim())
    .bind(payload.contact_number.trim())
    .bind(payload.email.as_deref().map(str::trim))
    .bind(payload.availability_mode)
    .fetch_one(&mut *tx)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO employee_roles (employee_id, role_id, is_primary)
        VALUES ($1, $2, TRUE)
        "#,
    )
    .bind(employee.employee_id)
    .bind(payload.primary_role_id)
    .execute(&mut *tx)
    .await?;

    let role = sqlx::query_as::<_, Role>("SELECT role_id, name FROM roles WHERE role_id = $1")
        .bind(payload.primary_role_id)
        .fetch_one(&mut *tx)
        .await?;

    tx.commit().await?;

    Ok((
        StatusCode::CREATED,
        Json(EmployeeWithRole {
            employee_id: employee.employee_id,
            full_name: employee.full_name,
            contact_number: employee.contact_number,
            email: employee.email,
            availability_mode: employee.availability_mode,
            is_active: employee.is_active,
            role_id: role.role_id,
            role_name: role.name,
        }),
    ))
}

async fn update_employee(
    State(state): State<AppState>,
    Path(employee_id): Path<Uuid>,
    Json(payload): Json<UpdateEmployeeRequest>,
) -> Result<Json<EmployeeWithRole>, AppError> {
    let mut tx = state.db.begin().await?;

    let updated = sqlx::query_as::<_, Employee>(
        r#"
        UPDATE employees
        SET
            full_name = COALESCE($2, full_name),
            contact_number = COALESCE($3, contact_number),
            email = COALESCE($4, email),
            availability_mode = COALESCE($5, availability_mode),
            is_active = COALESCE($6, is_active),
            updated_at = NOW()
        WHERE employee_id = $1
        RETURNING employee_id, full_name, contact_number, email, availability_mode, is_active, created_at, updated_at
        "#,
    )
    .bind(employee_id)
    .bind(payload.full_name.as_deref().map(str::trim))
    .bind(payload.contact_number.as_deref().map(str::trim))
    .bind(payload.email.as_deref().map(str::trim))
    .bind(payload.availability_mode)
    .bind(payload.is_active)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| AppError::NotFound("Employee not found.".into()))?;

    if let Some(new_role_id) = payload.primary_role_id {
        sqlx::query("DELETE FROM employee_roles WHERE employee_id = $1 AND is_primary = TRUE")
            .bind(employee_id)
            .execute(&mut *tx)
            .await?;

        sqlx::query(
            "INSERT INTO employee_roles (employee_id, role_id, is_primary) VALUES ($1, $2, TRUE)",
        )
        .bind(employee_id)
        .bind(new_role_id)
        .execute(&mut *tx)
        .await?;
    }

    let role = sqlx::query_as::<_, Role>(
        r#"
        SELECT r.role_id, r.name
        FROM employee_roles er
        JOIN roles r ON er.role_id = r.role_id
        WHERE er.employee_id = $1 AND er.is_primary = TRUE
        "#,
    )
    .bind(employee_id)
    .fetch_one(&mut *tx)
    .await?;

    tx.commit().await?;

    Ok(Json(EmployeeWithRole {
        employee_id: updated.employee_id,
        full_name: updated.full_name,
        contact_number: updated.contact_number,
        email: updated.email,
        availability_mode: updated.availability_mode,
        is_active: updated.is_active,
        role_id: role.role_id,
        role_name: role.name,
    }))
}
