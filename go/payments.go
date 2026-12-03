// SPDX-License-Identifier: Apache-2.0
package proximus

import (
	"context"
	"strings"
)

type Payment struct {
	BeneficiaryReference string         `json:"beneficiary_reference,omitempty"`
	Context              map[string]any `json:"context,omitempty"`
	Signals              map[string]any `json:"signals,omitempty"`
	RequestID            string         `json:"request_id"`
	Origin               string         `json:"origin"`
	Kind                 string         `json:"kind"`
	AmountMinor          string         `json:"amount_minor"`
	Currency             string         `json:"currency"`
	PaymentReference     string         `json:"payment_reference"`
	MerchantReference    string         `json:"merchant_reference"`
	CustomerHash         string         `json:"customer_hash,omitempty"`
}

func ToMinorUnits(amount string, decimals int) (string, error) {
	if decimals < 0 || decimals > 18 || !match(`^(0|[1-9][0-9]*)(\.[0-9]+)?$`, amount) {
		return "", invalid("Use an exact decimal and 0-18 decimal places.")
	}
	parts := strings.SplitN(amount, ".", 2)
	fraction := ""
	if len(parts) == 2 {
		fraction = parts[1]
	}
	if len(fraction) > decimals {
		return "", invalid("Too many decimal places.")
	}
	result := strings.TrimLeft(parts[0]+fraction+strings.Repeat("0", decimals-len(fraction)), "0")
	if result == "" {
		result = "0"
	}
	return result, integer(result, "")
}
func PaymentAction(p Payment) (Action, error) {
	if !oneOf(p.Kind, "card", "bank") || !match(`^[A-Z]{3}$`, p.Currency) || p.AmountMinor == "0" {
		return Action{}, invalid("Invalid payment kind, currency or amount.")
	}
	if e := integer(p.AmountMinor, ""); e != nil {
		return Action{}, e
	}
	if e := text(p.PaymentReference, "payment reference", 256); e != nil {
		return Action{}, e
	}
	if e := text(p.MerchantReference, "merchant reference", 256); e != nil {
		return Action{}, e
	}
	kind := "card_payment"
	if p.Kind == "bank" {
		kind = "bank_transfer"
	}
	payload := map[string]any{}
	for k, v := range p.Signals {
		payload[k] = v
	}
	payload["amount_minor"] = p.AmountMinor
	payload["currency"] = p.Currency
	payload["payment_reference"] = p.PaymentReference
	payload["merchant_reference"] = p.MerchantReference
	if p.BeneficiaryReference != "" {
		if e := text(p.BeneficiaryReference, "beneficiary reference", 256); e != nil {
			return Action{}, e
		}
		payload["beneficiary_reference"] = p.BeneficiaryReference
	}
	return (Action{RequestID: p.RequestID, Origin: p.Origin, Network: "bank", ActionType: kind, UserRefHash: p.CustomerHash, Payload: payload, Context: p.Context}).snapshot()
}
func (c *Client) ReviewPayment(ctx context.Context, p Payment) (Review, error) {
	a, e := PaymentAction(p)
	if e != nil {
		return Review{}, e
	}
	return c.Review(ctx, a)
}
func ReviewAndPay[T any](ctx context.Context, p Payment, reviewer Reviewer, pay func(context.Context, Action) (T, error)) (Review, T, error) {
	a, e := PaymentAction(p)
	if e != nil {
		var zero T
		return Review{}, zero, e
	}
	return ReviewAndExecute(ctx, a, reviewer, func(ctx context.Context, a Action, _ Review) (T, error) { return pay(ctx, a) })
}
