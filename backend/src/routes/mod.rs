pub mod availability;
pub mod employees;
pub mod events;

use axum::Router;
use crate::AppState;

pub fn api_router() -> Router<AppState> {
    Router::new()
        .merge(employees::router())
        .merge(availability::router())
        .merge(events::router())
}