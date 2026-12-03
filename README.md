# Proximus Web2 payments SDK

`@proximus/sdk-payments-web2` - `0.2.0-alpha.1`

API-first integration foundation from PROXIMUS Research Labs Foundation. Use the hosted API or a gateway on your own infrastructure. This is an unaudited alpha, not a complete wallet, payment processor or security engine.

## Current SDK and hosted platform scope

Reviewed 2026-12-03 against the alpha source and hosted documentation. Card and bank payment review envelopes with guarded provider callbacks. Charging, refunds, webhook verification and provider reconciliation remain responsibilities of the merchant backend.

Agent wallet custody, the eligible $50/action automatic spending allowance, manual EVM bridging, workspace RPC overrides, protocol inventory and isolated contract tests are hosted dashboard workflows. They are not additional methods in this package. A dashboard session route is not an API-key SDK endpoint. API clients continue to use the documented review and monitoring contract at `https://api.proximus.sh`.

Use [SDK capabilities](https://www.proximus.sh/documentation/sdk-capabilities) for the language and feature matrix, [this SDK's guide](https://www.proximus.sh/documentation/sdk-web2) for request examples and [SDK installation](https://www.proximus.sh/documentation/sdk-installation) for local alpha downloads. Registry publication is pending. Compare downloaded archives with the release [SHA256SUMS](https://www.proximus.sh/sdk/SHA256SUMS) before installation.

For hosted workflows, see [testing tutorials](https://www.proximus.sh/documentation/testing-tutorial), [protocol testing](https://www.proximus.sh/documentation/protocol-testing), [interactive maps](https://www.proximus.sh/documentation/test-maps), [Agent wallets](https://www.proximus.sh/documentation/agent-wallets) and [RPC settings](https://www.proximus.sh/documentation/environment-variables).

## Install

These packages are not on npm yet. Build this checkout and install its tarball:

```sh
npm install
npm run build
npm pack
# In your application:
npm install /path/to/proximus-sdk-payments-web2-0.2.0-alpha.1.tgz
```

The website's dashboard SDK guide also offers locally built tarballs. No production keys or database credentials belong in this repository.

## Server quickstart

```js
import { createPaymentsClient, requireAllow } from "@proximus/sdk-payments-web2";

const client = createPaymentsClient({
  apiKey: process.env.PROXIMUS_API_KEY,
  baseUrl: process.env.PROXIMUS_BASE_URL,
});
const review = await client.reviewPayment({
  requestId: "order_123_review_1",
  origin: "https://merchant.example",
  kind: "card",
  amountMinor: "1000",
  currency: "USD",
  paymentReference: "provider_payment_reference",
  merchantReference: "your_merchant_reference",
});
requireAllow(review); // Throws on challenge/block. Errors also pause execution.
console.log(review.verdict);
```

## Payment execution

`kind` is `card` or `bank`. Supply amounts from your server's order/payment record, in the currency's minor unit. `toMinorUnits("10.50", 2)` returns `"1050"` without floating point. Supply the correct decimal exponent for non-two-decimal currencies. Currency codes are shape-checked; this is not a currency registry.

Use provider-created references such as a PaymentIntent reference; never pass PAN, CVV, PIN, bank login credentials or raw customer identity. `customerHash`, if used, must be a 64-character hex hash. Only explicit allowlisted fields from `Payment` are serialized.

```js
import { reviewAndPay } from "@proximus/sdk-payments-web2";
// Server only. Build payment from a verified order and provider record.
const { result } = await reviewAndPay(payment, client.review, async reviewed => {
  // Call your PSP using the reviewed reference and the SAME order amount.
  // Use separate PSP idempotency, such as the immutable order ID.
  return yourPaymentProvider.confirm(reviewed.payload.payment_reference);
});
```

The SDK does not charge cards, move funds, bill the security fee, create Stripe customers or reconcile refunds/disputes. Keep that in your existing PSP integration. A reused Proximus request ID deduplicates a review, not the callback or a payment-provider charge. Design charge idempotency separately.

## Shared configuration and errors

- `apiKey`: scoped server-side API key. `review:write` for review submission, `reviews:read` for retrieval; monitoring additionally needs `monitor:write` and a linked integration.
- `baseUrl`: defaults to `https://api.proximus.sh`. Set your own HTTPS gateway URL for self-hosting. Loopback HTTP is allowed locally. A base path such as `https://app.example/security` is supported when your proxy mounts the contract there. The SDK does not follow redirects or send browser cookies.
- `fetch`: optional compatible implementation for your runtime. `timeoutMs`: default 15000, maximum 120000. Pass `{ signal }` to each request.
- Supply an immutable `requestId`. Reuse it with the identical body for retries. The SDK never retries or charges automatically. `requestId()` generates a secure UUID where `crypto.randomUUID` is available.
- `ProximusError` exposes `code`, `status` and `retryAfter`; it never includes your secret key or raw error response. 401/403 require configuration fixes, 402 is a hosted credit limit, 409 is a conflict/in-progress request, 429 is a rate limit and 503 is unavailable analysis. First retrieve uncertain reviews before deciding to submit another ID.
- `client.getReview(requestId)` returns the backend's stored review record. Hosted and reference-gateway storage shapes may differ; use the submitted review response for immediate execution gating.
- `reviewAndExecute` and wallet/payment guards call execution only on a valid matching allow response. Execution callbacks can still be called again if your app reruns the helper; protect all money movement with wallet/PSP idempotency.
- No telemetry, private-key custody, background scanning or direct database access is performed by these SDKs.

## Platforms

The transport and action builders are TypeScript with ESM/CommonJS outputs and no runtime dependencies. Node 22+ is the tested server target. Browser, React Native and Electron frontends use the action builders/guards with a reviewer calling their own authenticated backend; `createClient` rejects known browser/React Native environments to reduce accidental secret exposure. This runtime check is a guardrail, not a substitute for secure application architecture.

`examples/browser-reviewer.ts`, `examples/BackendReviewer.swift` and `examples/BackendReviewer.kt` demonstrate that backend boundary. Swift and Kotlin examples are not published native SDKs. React Native may need fetch, AbortController, TextEncoder and secure UUID polyfills; compatibility depends on runtime version. Native mobile, Windows, macOS, Linux, browser and hardware-wallet device matrices remain to be tested. Do not put long-lived API keys in mobile or desktop binaries.

Your backend must authenticate the app user, verify their ownership/permissions, derive the exact action, validate origin/CSRF where applicable, enforce quotas and apply decisions. A client can bypass its own UI guard.

## Build and verify

```sh
npm install
npm run build
npm test
npm pack --dry-run
```

Tests cover transport failures, cancellation, idempotency headers, exact amounts and allow-only execution. The Swift backend example passed a macOS SDK typecheck; the Kotlin example has not been compiled in this environment. The gateway test suite additionally exercises real HTTP and persistent storage. There are no claims of production security certification or live-chain/provider validation.

## License and roadmap

Apache-2.0, copyright PROXIMUS Research Labs Foundation. See LICENSE and NOTICE. No packages have been published by this change. See ROADMAP.md for the staged plan; full binary parsers, provider conformance, audited compute, native libraries and production self-hosting are follow-up work.

## Language packages

All five SDK products are available in TypeScript, Go, Python and Rust under Apache 2.0. The TypeScript package stays at the repository root. Each language has typed feature inputs, guarded execution, exact amounts, hosted/self-hosted URLs, examples and loopback HTTP tests.

| Language | Package and setup |
| --- | --- |
| TypeScript | This directory - ESM, CommonJS and declarations |
| Go | [go/README.md](go/README.md) - standard library, context cancellation |
| Python | [python/README.md](python/README.md) - Python 3.10+, standard library, typed inputs |
| Rust | [rust/README.md](rust/README.md) - blocking reqwest, serde types |

The 0.2.0-alpha.1 packages are available as local archives until registry publication. Python uses the equivalent version 0.2.0a1. No package has been published to npm, PyPI, crates.io or a Go release tag by this change.

Language contract fixtures live in `test/fixtures/language-contract.json` and are copied unchanged into each language package. Root tests verify TypeScript outputs against these fixtures. Website packaging rejects transport or fixture drift. Run every language test job before a release.

## Platform APIs

Use the [platform SDK](https://www.proximus.sh/documentation/platform-sdk) for chat, agents, testing and workspace APIs. This specialized package retains its review contract and execution guards. See the [API reference](https://www.proximus.sh/documentation/api-reference) for current public operations and required scopes.
