# SPDX-License-Identifier: Apache-2.0
from dataclasses import dataclass
import re
from .core import (
    Action,
    Client,
    Reviewer,
    integer,
    invalid,
    one_of,
    review_and_execute,
    text,
)


@dataclass
class Payment:
    request_id: str
    origin: str
    kind: str
    amount_minor: str
    currency: str
    payment_reference: str
    merchant_reference: str
    customer_hash: str | None = None
    beneficiary_reference: str | None = None
    context: dict | None = None
    signals: dict | None = None


def to_minor_units(amount: str, decimals: int = 2) -> str:
    if (
        type(decimals) is not int
        or not 0 <= decimals <= 18
        or not isinstance(amount, str)
        or not re.fullmatch(r"(?:0|[1-9][0-9]*)(?:\.[0-9]+)?", amount)
    ):
        invalid("Use an exact decimal amount and 0-18 decimal places.")
    whole, _, fraction = amount.partition(".")
    if len(fraction) > decimals:
        invalid("Amount has too many decimal places.")
    return integer((whole + fraction.ljust(decimals, "0")).lstrip("0") or "0", "amount")


def payment_action(payment: Payment) -> Action:
    one_of(payment.kind, ("card", "bank"), "payment kind")
    amount = integer(payment.amount_minor, "amount")
    if amount == "0":
        invalid("Payment amount must be positive.")
    if not re.fullmatch(r"[A-Z]{3}", payment.currency):
        invalid("Use a three-letter uppercase currency.")
    return Action(
        payment.request_id,
        "bank",
        "card_payment" if payment.kind == "card" else "bank_transfer",
        payment.origin,
        {
            **(payment.signals or {}),
            **({"beneficiary_reference": text(payment.beneficiary_reference, "beneficiary reference")} if payment.beneficiary_reference else {}),
            "amount_minor": amount,
            "currency": payment.currency,
            "payment_reference": text(payment.payment_reference, "payment reference"),
            "merchant_reference": text(
                payment.merchant_reference, "merchant reference"
            ),
        },
        user_ref_hash=payment.customer_hash,
        context=payment.context,
    ).validated()


def review_and_pay(payment: Payment, reviewer: Reviewer, pay, *, cancel=None):
    return review_and_execute(
        payment_action(payment), reviewer, lambda action, _: pay(action), cancel=cancel
    )


class PaymentsClient(Client):
    def review_payment(self, payment: Payment, *, cancel=None):
        return self.review(payment_action(payment), cancel=cancel)
