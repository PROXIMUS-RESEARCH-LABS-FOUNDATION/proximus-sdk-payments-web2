//! Proximus payments-web2 SDK. Backend secrets only; configurable hosted or self-hosted API.
#[allow(dead_code)]
mod core;
mod payments;
pub use core::*;
pub use payments::*;

mod protection;
pub use protection::*;

mod payment;
pub use payment::*;
