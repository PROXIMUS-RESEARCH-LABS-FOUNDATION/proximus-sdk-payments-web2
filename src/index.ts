// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 PROXIMUS Research Labs Foundation
export * from "./core.js";
export * from "./payment.js";
import { createClient, integer, oneOf, ProximusError, reviewAndExecute, text, validateAction, type Json, type ClientOptions, type RequestOptions, type Reviewer, type ReviewAction } from "./core.js";
/** Decimal-string conversion, with no floating point. Supply the currency's minor-unit exponent. */
export function toMinorUnits(amount: string, decimals = 2): string {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18 || typeof amount !== "string" || !/^(0|[1-9][0-9]*)(\.[0-9]+)?$/.test(amount)) throw new ProximusError("Invalid decimal amount.", "VALIDATION");
  const [whole, fraction = ""] = amount.split(".");
  if (fraction.length > decimals) throw new ProximusError("Amount exceeds currency precision.", "VALIDATION");
  return integer(BigInt(whole! + fraction.padEnd(decimals, "0")), "minor units");
}
export interface Payment {
  requestId: string; origin: string; kind: "card" | "bank";
  amountMinor: string | bigint; currency: string;
  paymentReference: string; merchantReference: string;
  customerHash?: string;
  beneficiaryReference?: string;
  context?: Record<string, Json>;
  signals?: Record<string, Json>;
}
export function paymentAction(input: Payment): ReviewAction {
  oneOf(input.kind, ["card", "bank"], "payment kind");
  if (!/^[A-Z]{3}$/.test(input.currency)) throw new ProximusError("Use a three-letter uppercase currency code.", "VALIDATION");
  const amount = integer(input.amountMinor, "minor units");
  if (amount === "0") throw new ProximusError("Payment amount must be positive.", "VALIDATION");
  return validateAction({ request_id: input.requestId, origin: input.origin, network: "bank", action_type: input.kind === "card" ? "card_payment" : "bank_transfer", payload: { ...(input.signals ?? {}), ...(input.beneficiaryReference ? {beneficiary_reference: text(input.beneficiaryReference, "beneficiary reference")} : {}), amount_minor: amount, currency: input.currency, payment_reference: text(input.paymentReference, "provider payment reference"), merchant_reference: text(input.merchantReference, "merchant reference") }, ...(input.context ? {context: input.context} : {}), ...(input.customerHash ? { user_ref_hash: input.customerHash } : {}) });
}
/** Server-side only for charging. Independently authenticate the user and apply PSP idempotency. */
export function reviewAndPay<T>(input: Payment, reviewer: Reviewer, execute: (reviewed: ReviewAction) => Promise<T>, options?: RequestOptions) {
  return reviewAndExecute(paymentAction(input), reviewer, execute, options);
}
export function createPaymentsClient(options: ClientOptions) {
  const client = createClient(options);
  return Object.freeze({ ...client, reviewPayment: (input: Payment, opts?: RequestOptions) => client.review(paymentAction(input), opts) });
}
