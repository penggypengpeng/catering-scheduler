use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "availability_mode", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum AvailabilityMode {
    OptOut,
    OptIn,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Role {
    pub role_id: Uuid,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Employee {
    pub employee_id: Uuid,
    pub full_name: String,
    pub contact_number: String,
    pub email: Option<String>,
    pub availability_mode: AvailabilityMode,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

/// Flattened read model joining Employee with their primary Role for roster views.
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct EmployeeWithRole {
    pub employee_id: Uuid,
    pub full_name: String,
    pub contact_number: String,
    pub email: Option<String>,
    pub availability_mode: AvailabilityMode,
    pub is_active: bool,
    pub role_id: Uuid,
    pub role_name: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateEmployeeRequest {
    pub full_name: String,
    pub contact_number: String,
    pub email: Option<String>,
    pub availability_mode: AvailabilityMode,
    pub primary_role_id: Uuid,
}

#[derive(Debug, Deserialize)]
pub struct UpdateEmployeeRequest {
    pub full_name: Option<String>,
    pub contact_number: Option<String>,
    pub email: Option<String>,
    pub availability_mode: Option<AvailabilityMode>,
    pub primary_role_id: Option<Uuid>,
    pub is_active: Option<bool>,
}