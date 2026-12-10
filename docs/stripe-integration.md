# Stripe integration map

Arbor Forge deliberately uses an **older Stripe integration**: API version **`2024-06-20`**, PaymentIntents, and the classic **Card Element**. It is the starting point for an upgrade workshop. This page lists every place the app touches Stripe, so you can see exactly what an upgrade changes.

## Where the version is pinned

| Where | What |
|---|---|
| `package.json` | `stripe` **16.12.0** (the last stripe-node release built for 2024-06-20), `@stripe/stripe-js` **4.10.0**, `@stripe/react-stripe-js` **3.1.1** (the first release that supports React 19). All three are exact pins, with no `^`. |
| `lib/stripe/client.ts` | `STRIPE_API_VERSION = "2024-06-20"`, passed explicitly to `new Stripe(key, { apiVersion })`. |
| `lib/stripe/browser.ts` | `loadStripe(pk, { apiVersion: "2024-06-20" })`. |
| Webhook endpoint (optional) | The API version is set on the endpoint itself (see [Webhooks](#webhooks-optional)). |

## Every Stripe touchpoint

### Server (`lib/stripe/payments.ts` unless noted)

| Function | Stripe API | Why |
|---|---|---|
| `createStripeCustomer` | `POST /v1/customers` | One Customer per app account, created at sign-up (`app/(site)/signup/actions.ts`). |
| `getOrCreatePaymentIntent` | `POST /v1/payment_intents` or `GET /v1/payment_intents/:id` | Creates the booking's PaymentIntent once, using an idempotency key, and reuses it on reload or retry. It uses `payment_method_types: ["card"]` and **no** `automatic_payment_methods`. The amount is computed on the server and includes the weekend premium. |
| `setSaveCard` | `POST /v1/payment_intents/:id` | Sets `setup_future_usage: "off_session"` when "Save this card" is ticked, and clears it (`""`) otherwise. |
| `retrievePaymentIntent` | `GET /v1/payment_intents/:id?expand[]=payment_method` | The confirmation page reads the status and card details. |
| `createCardSetupIntent` | `POST /v1/setup_intents` | Saved cards page: saves a card without charging it. Uses `payment_method_types: ["card"]` and `usage: "off_session"`. |
| `listSavedCards` | `GET /v1/customers/:id/payment_methods?type=card` | Saved cards on the pay page and the Saved cards page. |
| `detachSavedCard` | `GET /v1/payment_methods/:id` then `POST /v1/payment_methods/:id/detach` | Removes a card, but only after checking it belongs to the signed-in customer. |
| `constructWebhookEvent` | (signature check, no API call) | Optional webhook route. |
| `prepareCardConfirmation` (`lib/stripe/confirm.ts`) | uses the functions above | Runs right before the browser confirms: checks the appointment is `booked` (unpaid), applies the save-card choice and returns the client secret. |
| `syncAppointmentFromPaymentIntent` / `handleStripeEvent` (`lib/stripe/sync.ts`) | none | Copies a PaymentIntent's status onto its appointment. It's shared by the confirmation page and the webhook, and it's idempotent. |

### Browser (`components/stripe/`)

| File | Stripe.js | Why |
|---|---|---|
| `StripeElementsProvider.tsx` | `<Elements stripe={…}>` | No `clientSecret` option. That's the Payment Element pattern. |
| `CardField.tsx` | `<CardElement>` | The single card input (number, expiry, CVC and postal code). It's styled through its `style` option because it renders in a Stripe iframe. |
| `PayForm.tsx` | `stripe.confirmCardPayment(clientSecret, { payment_method: { card } })`, or `{ payment_method: "pm_…" }` for a saved card | Pays for a booking. 3D Secure is handled automatically. |
| `AddCardForm.tsx` | `stripe.confirmCardSetup(clientSecret, { payment_method: { card } })` | Saves a card from the Saved cards page. |

## Payment flow

1. The customer books a slot. The server creates a `booked` appointment, and the slot is confirmed straight away. No payment is needed to keep it.
2. Later, the customer opens **My appointments** and clicks **Pay now**. They can pay any booked appointment, before or after its date. The pay page creates (or reuses) the PaymentIntent.
3. The customer clicks **Pay**. `prepareConfirmation` checks the appointment is still `booked`, sets or clears `setup_future_usage`, and returns the client secret.
4. The browser calls `confirmCardPayment`.
5. The confirmation page retrieves the PaymentIntent and marks the appointment `confirmed`, shown as "Paid". The webhook, if configured, does the same.

If a payment succeeds for an appointment that was cancelled in the meantime, the appointment stays cancelled, but the payment is recorded and the appointment is flagged for an admin to refund.

Booking and paying are separate steps. The customer pays the full price when they choose to pay. There is no `capture_method: "manual"`, no refunds and no Checkout or Payment Element.

## Webhooks (optional)

The app works without webhooks. If you want them, create an endpoint **pinned to `2024-06-20`**, so event payloads have the same shape as the rest of the app:

- **Dashboard:** Developers → Webhooks → Add endpoint. Choose API version **2024-06-20**, and the events `payment_intent.succeeded` and `payment_intent.payment_failed`.
- **API:**

  ```js
  await stripe.webhookEndpoints.create({
    url: "https://your-host/api/webhooks/stripe",
    enabled_events: ["payment_intent.succeeded", "payment_intent.payment_failed"],
    api_version: "2024-06-20",
  });
  ```

Put the endpoint's signing secret in `.env.local` as `STRIPE_WEBHOOK_SECRET`.

For a quick local test, run `stripe listen --forward-to localhost:3000/api/webhooks/stripe`. Note that `stripe listen` sends events in your **account's default** API version, not 2024-06-20.

## Test cards

| Card | Result |
|---|---|
| `4242 4242 4242 4242` | Succeeds |
| `4000 0000 0000 0002` | Declined: retry on the same booking with another card |
| `4000 0025 0000 3155` | Requires 3D Secure authentication |

Use any future expiry date, any CVC and any postal code.

## Upgrade exercises

- Bump the API version and the Stripe SDKs
- Authorize at booking and capture after the job (`capture_method: "manual"`)
- Migrate from the Card Element to the Payment Element
