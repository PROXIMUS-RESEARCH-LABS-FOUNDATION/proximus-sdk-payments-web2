// Run on your backend with real validated inputs. No signing or charging occurs.
import { createPaymentsClient, requireAllow } from "@proximuslabs/sdk-payments-web2";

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
