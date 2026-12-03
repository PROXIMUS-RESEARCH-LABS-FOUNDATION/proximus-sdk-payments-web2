// SPDX-License-Identifier: Apache-2.0
use crate::core::*;
use serde::{Deserialize, Serialize};
use serde_json::json;
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Payment {
    pub request_id: String,
    pub origin: String,
    pub kind: String,
    pub amount_minor: String,
    pub currency: String,
    pub payment_reference: String,
    pub merchant_reference: String,
    pub customer_hash: Option<String>,
    pub beneficiary_reference: Option<String>,
    pub context: Option<serde_json::Map<String, serde_json::Value>>,
    pub signals: Option<serde_json::Map<String, serde_json::Value>>,
}
pub fn to_minor_units(amount: &str, decimals: u8) -> Result<String> {
    if decimals > 18 {
        return Err(invalid("Use 0-18 decimal places."));
    }
    let mut parts = amount.split('.');
    let whole = parts.next().unwrap_or("");
    let fraction = parts.next();
    integer(whole, None)?;
    if parts.next().is_some()
        || fraction.is_some_and(|f| {
            f.is_empty() || !f.bytes().all(|c| c.is_ascii_digit()) || f.len() > decimals as usize
        })
    {
        return Err(invalid("Use an exact decimal without rounding."));
    }
    let fraction = fraction.unwrap_or("");
    let joined = format!(
        "{whole}{fraction}{}",
        "0".repeat(decimals as usize - fraction.len())
    );
    let result = joined.trim_start_matches('0');
    let result = if result.is_empty() { "0" } else { result };
    integer(result, None)?;
    Ok(result.into())
}
pub fn payment_action(p: &Payment) -> Result<Action> {
    integer(&p.amount_minor, None)?;
    if p.amount_minor == "0"
        || !matches!(p.kind.as_str(), "card" | "bank")
        || p.currency.len() != 3
        || !p.currency.bytes().all(|c| c.is_ascii_uppercase())
    {
        return Err(invalid("Invalid payment kind, amount or currency."));
    }
    text(&p.payment_reference, 256)?;
    text(&p.merchant_reference, 256)?;
    let mut value = json!({"request_id":p.request_id,"origin":p.origin,"network":"bank","action_type":if p.kind=="card"{"card_payment"}else{"bank_transfer"},"payload":{"amount_minor":p.amount_minor,"currency":p.currency,"payment_reference":p.payment_reference,"merchant_reference":p.merchant_reference}});
    if let Some(signals) = &p.signals {
        for (k, v) in signals {
            if value["payload"].get(k).is_none() {
                value["payload"][k] = v.clone()
            }
        }
    }
    if let Some(beneficiary) = &p.beneficiary_reference {
        text(beneficiary, 256)?;
        value["payload"]["beneficiary_reference"] = json!(beneficiary)
    }
    if let Some(context) = &p.context {
        value["context"] = json!(context)
    }
    if let Some(hash) = &p.customer_hash {
        value["user_ref_hash"] = json!(hash)
    }
    action(value)
}
impl Client {
    pub fn review_payment(&self, p: &Payment, cancel: &Cancellation) -> Result<Review> {
        self.review(&payment_action(p)?, cancel)
    }
}
pub fn review_and_pay<T>(
    p: &Payment,
    reviewer: impl FnOnce(&Action) -> Result<Review>,
    pay: impl FnOnce(&Action) -> Result<T>,
    cancel: &Cancellation,
) -> Result<(Review, T)> {
    review_and_execute(&payment_action(p)?, reviewer, |a, _| pay(a), cancel)
}
