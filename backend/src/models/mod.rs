pub mod availability;
pub mod employee;
pub mod event;

pub use availability::*;
pub use employee::*;
pub use event::*;

use chrono::NaiveDateTime;
use serde::Serialize;
use uuid::Uuid;

/// Maps directly to the three UI filter tabs when staffing an event or inspecting a date.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum AvailabilityBucket {
    CompletelyFree,
    FreeSameDayEvent,
    UnavailableOrBooked,
}

/// Explains why an employee is warned or blocked so the UI can display clear badges.
#[derive(Debug, Clone, Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum AvailabilityReason {
    Clear,
    PersonalBlockout { note: Option<String> },
    NotOptedIn,
    SameDayNonOverlapping { events: Vec<BookedEventSummary> },
    TimeConflict { events: Vec<BookedEventSummary> },
}

#[derive(Debug, Clone, Serialize)]
pub struct BookedEventSummary {
    pub event_id: Uuid,
    pub title: String,
    pub venue: String,
    pub starts_at: NaiveDateTime,
    pub ends_at: NaiveDateTime,
}

#[derive(Debug, Clone, Serialize)]
pub struct ResolvedEmployeeAvailability {
    pub employee: EmployeeWithRole,
    pub bucket: AvailabilityBucket,
    pub reason: AvailabilityReason,
}