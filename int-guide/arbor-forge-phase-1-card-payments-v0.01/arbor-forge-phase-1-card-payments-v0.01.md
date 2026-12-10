---
title: "Arbor Forge Payments Integration Guide"
user: "Arbor Forge"
persona: "Direct merchant (single Stripe account), Next.js web booking app"
use_case: "Phase 1: card payments at booking with PaymentIntents and the Card Element on API version 2024-06-20"
lang: "Node.js (TypeScript)"
version: "0.01"
created: "2026-12-09"
updated: "2026-12-09"
status: published
gdoc_url: "https://docs.google.com/document/d/1NKcTSx9ru9Znz5Idv8ddaTAUQ21YsfJ0GEBbBMRcseQ"
---

# **Integration Guide for Arbor Forge**

## STRIPE CUSTOM INTEGRATION GUIDE

- [Overview](#overview)
- [Integration Guideline](#integration-guideline)
  - [Stripe Stakeholders](#stripe-stakeholders)
  - [Changelog](#changelog)
  - [Project Milestones](#project-milestones)
  - [Stripe API version](#stripe-api-version)
  - [Stripe Accounts](#stripe-accounts)
  - [Stripe Products in Scope](#stripe-products-in-scope)
  - [Use case](#use-case)
- [Integration Design](#integration-design)
  - [Architecture](#architecture)
  - [Payment Flow](#payment-flow)
  - [Phase A: Customer onboarding](#phase-a-customer-onboarding)
  - [Phase B: Booking and pay in](#phase-b-booking-and-pay-in)
  - [Phase C: Confirmation and webhooks](#phase-c-confirmation-and-webhooks)
  - [Phase D: Saved cards](#phase-d-saved-cards)
  - [Error Handling and Troubleshooting](#error-handling-and-troubleshooting)
- [Preview features](#preview-features)
- [Testing](#testing)
- [Best Practices](#best-practices)
- [Development Checklist](#development-checklist)
- [Open Questions and Risks](#open-questions-and-risks)

# **Overview**

This guide describes the Stripe integration that Arbor Forge built in Phase 1 of its online booking app. It covers the API shape, parameters and patterns your code uses today. Unlike the broader Stripe documentation, it's tailored to Arbor Forge's use case and architecture.

Phase 1 is the baseline for a later upgrade. It deliberately uses an older integration: Stripe API version `2024-06-20`, the `PaymentIntent` API and the classic Card Element. Phase 2 (not covered here) upgrades the API version and SDKs, and may move to the Payment Element and to authorizing at booking and capturing after the job.

Stripe changes over time, so these recommendations may be updated in future releases. Check the current Stripe documentation for the latest information.

# **Integration Guideline**

## **Stripe Stakeholders**

For the duration of this implementation you have access to an Implementation Consultant and an Integration Engineer.

**Implementation Consultant:** your main point of contact with Stripe during the deployment. They're responsible for project governance.

**Integration Engineer:** handles the technical side of the deployment, including your implementation plan and any technical questions about the payment process.

| Name | Email | Role |
| :---- | :---- | :---- |
| TBD | TBD | Implementation Consultant |
| Rob Bond | bond@stripe.com | Integration Engineer |
| TBD | TBD | Account Executive |
| TBD | TBD | Solution Architect |

## **Changelog**

| Date | Version | Notes |
| :---- | :---- | :---- |
| 2026-12-09 | 0.01 | First version. Documents the Phase 1 integration as built: PaymentIntents, the Card Element, SetupIntents for saved cards and an optional webhook, on API version `2024-06-20`. |

## **Project Milestones**

* Project start date: 3 December 2026
* Phase 1 complete: 9 December 2026

| Due date estimate | Milestone description |
| :---- | :---- |
| 3 December 2026 | Kick-off and booking app design |
| 3–8 December 2026 | Phase 1 development: accounts, booking, card payments, saved cards, optional webhook |
| 8–9 December 2026 | Testing with simulated traffic in a sandbox |
| TBD | Phase 2: API version and SDK upgrade (workshop) |
| TBD | Go-live |

## **Stripe API version**

This guide was created using Stripe API version [2024-06-20](https://docs.stripe.com/changelog/2024-06-20). This is not the latest version. Phase 1 pins it on purpose, because the integration is the starting point for an upgrade.

The version is pinned in three places, and they must stay in step:

| Where | Pin |
| :---- | :---- |
| `package.json` | `stripe` 16.12.0 (the last stripe-node release built for `2024-06-20`), `@stripe/stripe-js` 4.10.0, `@stripe/react-stripe-js` 3.1.1. All are exact pins. |
| `lib/stripe/client.ts` | `new Stripe(key, { apiVersion: "2024-06-20" })` |
| `lib/stripe/browser.ts` | `loadStripe(publishable_key, { apiVersion: "2024-06-20" })` |
| Webhook endpoint (optional) | `api_version: "2024-06-20"` set on the endpoint |

When you upgrade, check the [Changelog \| Stripe Documentation](https://docs.stripe.com/changelog) and follow [API upgrades \| Stripe Documentation](https://docs.stripe.com/upgrades). See [API version upgrades](#api-version-upgrades) below.

## **Stripe Accounts**

| Account identifier | Notes |
| :---- | :---- |
| `acct_*****` | Arbor Forge's single Stripe account. Phase 1 runs in a sandbox (test mode) only. No Connect, no connected accounts. |

## **Stripe Products in Scope**

| Payments | Elements (Card Element) | Radar (default rules only) |
| :---- | :---- | :---- |

## **Use case**

Arbor Forge is a tree-care company. Customers book a service (for example Tree Trimming at $350.00 or Tree Removal at $900.00) for a date and a two-hour time slot on the Arbor Forge website. Weekend appointments run 10 AM to 4 PM and carry a 25% premium.

* **Charged in full at booking.** The customer pays the whole price, including any weekend premium, when they book. There's no authorization-only hold, no deposit and no refund flow in Phase 1.
* **Cards only.** Payment is by card, entered in the classic Card Element or picked from cards saved on the customer's account.
* **One Stripe `Customer` per account.** Arbor Forge creates a `Customer` when someone signs up, so saved cards and payments are tied to one profile.
* **The slot is held for 30 minutes.** Booking creates a `pending_payment` appointment that holds the technician's slot for 30 minutes while the customer pays.
* **Webhooks are optional.** The confirmation page reads the `PaymentIntent` status straight from Stripe, so the app works without a webhook endpoint. A webhook endpoint adds a second, idempotent path for the same update.
* **US only, USD only.** All prices are in US dollars. The service address is a US street address.

# **Integration Design**

## **Architecture**

### Architecture Diagram

```mermaid
flowchart LR
  Customer["Customer (browser)"]
  subgraph AF["Arbor Forge (Next.js app)"]
    UI["Booking and pay pages\n(React, Card Element)"]
    Server["Server actions and route handlers\n(lib/stripe/*)"]
    DB[("SQLite\nusers, appointments")]
  end
  StripeJS["Stripe.js\n(Card Element iframe)"]
  StripeAPI["Stripe API\n(acct_*****, 2024-06-20)"]

  Customer --> UI
  UI --> StripeJS
  StripeJS -->|"confirmCardPayment / confirmCardSetup"| StripeAPI
  UI --> Server
  Server -->|"Customers, PaymentIntents,\nSetupIntents, PaymentMethods"| StripeAPI
  Server --> DB
  StripeAPI -.->|"[webhook] payment_intent.*\n(optional)"| Server
```

Arbor Forge is a direct integration on one Stripe account. Funds from every payment settle to that account's balance and pay out on its normal schedule.

* **Browser.** The pay page and the Saved cards page mount the Card Element through Stripe.js. Card details go straight from the iframe to Stripe and never touch your servers, which keeps you eligible for the simplest PCI validation (SAQ A).
* **Server.** Every server-side Stripe call lives in `lib/stripe/payments.ts`, and uses the single client from `lib/stripe/client.ts`. Your secret key stays on the server.
* **Database.** Each user row stores its `stripe_customer_id`. Each appointment stores its `stripe_payment_intent_id`, its price breakdown and its payment status.

## **Payment Flow**

This section describes the payment flow Arbor Forge implements.

### **Stripe Objects**

| Object | Definition | Usage in Arbor Forge |
| :---- | :---- | :---- |
| [Customers](https://docs.stripe.com/api/customers) | A customer of your business. Holds saved payment methods. | One per Arbor Forge account, created at sign-up. |
| [PaymentIntents](https://docs.stripe.com/api/payment_intents) | Tracks one payment through its lifecycle, ending in `succeeded`. | One per appointment, for the full price including any weekend premium. |
| [SetupIntents](https://docs.stripe.com/api/setup_intents) | Saves a payment method for future use without charging it. | Adding a card on the Saved cards page. |
| [PaymentMethods](https://docs.stripe.com/api/payment_methods) | A tokenized payment instrument, such as a card. | Created by the Card Element. Saved cards are `PaymentMethod` objects attached to the `Customer`. |
| [Events](https://docs.stripe.com/api/events) | A notification that something happened on your account. | `payment_intent.succeeded` and `payment_intent.payment_failed`, delivered to the optional webhook. |

### **Payment Steps**

The flow has four phases. Each phase below starts with its own diagram.

| Phase | What happens | Stripe calls |
| :---- | :---- | :---- |
| A. Customer onboarding | The customer signs up. You create their `Customer`. | `POST /v1/customers` |
| B. Booking and pay in | The customer books a slot and pays by card. | `POST /v1/payment_intents`, `POST /v1/payment_intents/pi_*****`, `GET /v1/customers/cus_*****/payment_methods`, Stripe.js `confirmCardPayment` |
| C. Confirmation and webhooks | You record the payment outcome on the appointment. | `GET /v1/payment_intents/pi_*****`, optional webhook |
| D. Saved cards | The customer adds or removes a saved card. | `POST /v1/setup_intents`, Stripe.js `confirmCardSetup`, `POST /v1/payment_methods/pm_*****/detach` |

## **Phase A: Customer onboarding**

### Sequence Diagram

```mermaid
sequenceDiagram
  participant UI as Sign-up page
  participant Backend as Arbor Forge server
  participant API as Stripe API
  UI->>Backend: 1. Submit name, email, password
  Backend->>Backend: 2. Validate, reject duplicate email, insert user row
  Backend->>API: 3. POST /v1/customers
  API-->>Backend: 4. Returns customer (cus_*****)
  Backend->>Backend: 5. Save stripe_customer_id on the user row
  Backend-->>UI: 6. Signed in
```

You create one `Customer` per Arbor Forge account at sign-up. Check for a duplicate email first, so a repeat sign-up never creates a second `Customer`. If the Stripe call fails, delete the new user row so the account and its `Customer` are always created together.

#### Step A1: Create the Customer

```bash
curl https://api.stripe.com/v1/customers \
  -u sk_*****: \
  -H "Stripe-Version: 2024-06-20" \
  -d email={{CUSTOMER_EMAIL}} \
  -d name={{CUSTOMER_NAME}} \
  -d "metadata[user_id]"={{ARBOR_FORGE_USER_ID}}
```

* `email` (optional): the customer's sign-in email. Stripe uses it for receipts if you turn them on. [Create a customer \| Stripe API Reference](https://docs.stripe.com/api/customers/create)
* `name` (optional): the customer's full name, shown in the Dashboard.
* `metadata[user_id]` (optional): your internal user ID, so you can find the account from the Dashboard. [Metadata \| Stripe Documentation](https://docs.stripe.com/metadata)

```ts
// lib/stripe/payments.ts
const customer = await stripe.customers.create({
  email,
  name,
  metadata: { user_id: String(user_id) }, // links the Customer back to your users table
});
// Save customer.id as users.stripe_customer_id.
```

## **Phase B: Booking and pay in**

### Sequence Diagram

```mermaid
sequenceDiagram
  participant UI as Booking and pay pages
  participant Customer
  participant Backend as Arbor Forge server
  participant StripeJS as Stripe.js
  participant API as Stripe API
  Customer->>UI: 1. Choose service, date and time, enter address
  UI->>Backend: 2. Create booking
  Backend->>Backend: 3. Price it (weekend +25%), create pending_payment appointment, hold slot 30 min
  Backend->>API: 4. POST /v1/payment_intents (Idempotency-Key)
  API-->>Backend: 5. Returns payment_intent (pi_*****, requires_payment_method)
  Backend->>API: 6. GET /v1/customers/cus_*****/payment_methods?type=card
  API-->>Backend: 7. Returns list of payment_method
  Backend-->>UI: 8. Render pay page with saved cards and Card Element
  Customer->>UI: 9. Enter card or pick saved card, click Pay
  UI->>Backend: 10. prepareConfirmation (re-check hold, save-card choice)
  Backend->>API: 11. POST /v1/payment_intents/pi_***** (setup_future_usage)
  API-->>Backend: 12. Returns payment_intent
  Backend-->>UI: 13. Returns client_secret
  UI->>StripeJS: 14. confirmCardPayment(client_secret, payment_method)
  StripeJS->>API: 15. Confirm payment_intent (3D Secure if required)
  API-->>StripeJS: 16. Returns payment_intent (succeeded)
  StripeJS-->>UI: 17. Result
  UI->>Backend: 18. Go to confirmation page
```

The customer moves through a three-step wizard: Service, Date & time, and Details & pay. When they submit the details step, your server prices the booking, creates a `pending_payment` appointment that holds the slot for 30 minutes, and sends them to the pay page.

The amount is always computed on your server, from the stored service price and the date. Never accept an amount from the browser.

#### Step B1: Create the PaymentIntent

The pay page creates the `PaymentIntent` the first time it loads, and reuses it on every reload or retry.

```bash
curl https://api.stripe.com/v1/payment_intents \
  -u sk_*****: \
  -H "Stripe-Version: 2024-06-20" \
  -H "Idempotency-Key: appointment-{{APPOINTMENT_ID}}-{{PAYMENT_KEY}}" \
  -d amount={{AMOUNT_CENTS}} \
  -d currency=usd \
  -d customer=cus_***** \
  -d "payment_method_types[]"=card \
  -d description="Arbor Forge — {{SERVICE_NAME}} on {{DATE}}" \
  -d "metadata[appointment_id]"={{APPOINTMENT_ID}} \
  -d "metadata[base_price_cents]"={{BASE_PRICE_CENTS}} \
  -d "metadata[premium_cents]"={{PREMIUM_CENTS}}
```

* `amount` (required): the total in cents, including the weekend premium. For example, Tree Trimming on a Saturday is 35000 + 8750 = `43750`. The premium is rounded half-up to the cent. [Create a PaymentIntent \| Stripe API Reference](https://docs.stripe.com/api/payment_intents/create)
* `currency` (required): `usd`. All Arbor Forge prices are in US dollars.
* `customer` (optional): the signed-in customer's `Customer`. Needed so a card can be saved to them, and so saved cards can be used.
* `payment_method_types[]` (optional): `card`. On `2024-06-20`, a `PaymentIntent` created without this or `automatic_payment_methods` gets `automatic_payment_methods` turned on by default. Listing `card` explicitly keeps this a card-only Card Element integration.
* `description` (optional): shown in the Dashboard and on receipts.
* `metadata[appointment_id]` (optional, but your sync logic depends on it): the appointment this payment pays for. Your confirmation page and webhook use it to find the appointment.
* `metadata[base_price_cents]` and `metadata[premium_cents]` (optional): the price breakdown, for support and reconciliation.

Store the returned `pi_*****` on the appointment immediately.

⚠️ **Always send the idempotency key.** The key is the appointment ID plus a per-booking value, so a retried request after a timeout returns the same `PaymentIntent` instead of creating a second one. Two `PaymentIntent` objects for one appointment would let a customer pay twice. Stripe keeps idempotency keys for at least 24 hours. [Idempotent requests \| Stripe API Reference](https://docs.stripe.com/api/idempotent_requests)

For the per-currency minimum and maximum amounts, see [Supported currencies \| Stripe Documentation](https://docs.stripe.com/currencies#minimum-and-maximum-charge-amounts). Arbor Forge's prices are well above the USD minimum, but check it if you ever add low-priced services or discounts.

#### Step B2: List saved cards

```bash
curl -G https://api.stripe.com/v1/customers/cus_*****/payment_methods \
  -u sk_*****: \
  -H "Stripe-Version: 2024-06-20" \
  -d type=card
```

* `customer` (required, in the path): the signed-in customer.
* `type` (optional): `card`, so only cards are returned. [List a Customer's PaymentMethods \| Stripe API Reference](https://docs.stripe.com/api/payment_methods/customer_list)

Show each card as brand, last four digits and expiry. Show the Card Element as a "Use a new card" option.

#### Step B3: Prepare the confirmation

When the customer clicks **Pay**, the browser first calls the `prepareConfirmation` server action. On the server:

1. Load the appointment and check it belongs to the signed-in customer and is still `pending_payment`.
2. If the appointment already has a `PaymentIntent` in `succeeded` or `processing`, record that and stop. This covers a customer who closed the tab after 3D Secure.
3. If the customer chose a saved card, check it's in their own list from Step B2.
4. Refresh the 30-minute hold. If the slot was taken or the date has passed, return an error and don't confirm.
5. Set or clear `setup_future_usage` (below), then return the `client_secret`.

```bash
curl https://api.stripe.com/v1/payment_intents/pi_***** \
  -u sk_*****: \
  -H "Stripe-Version: 2024-06-20" \
  -d setup_future_usage=off_session
```

* `setup_future_usage` (optional): `off_session` when the customer ticks "Save this card for next time". Send an empty value (`setup_future_usage=`) to clear it when they don't, or when they pay with a card that's already saved. When the payment succeeds, Stripe attaches the card to the `Customer`. [Update a PaymentIntent \| Stripe API Reference](https://docs.stripe.com/api/payment_intents/update)

⚠️ **Set `setup_future_usage` on every attempt.** The `PaymentIntent` is reused across attempts. If you only set it when the box is ticked, a customer who ticks it, gets declined, unticks it and pays with another card still has that card saved.

#### Step B4: Confirm the payment in the browser

```ts
// components/stripe/PayForm.tsx
const result = using_saved_card
  ? await stripe.confirmCardPayment(client_secret, { payment_method: saved_payment_method_id })
  : await stripe.confirmCardPayment(client_secret, {
      payment_method: {
        card: elements.getElement(CardElement)!,
        billing_details: { email }, // helps Radar and receipts
      },
    });

if (result.error) {
  // Card declined, 3D Secure failed, or invalid details. Show result.error.message
  // and let the customer try again on the same PaymentIntent.
} else if (["succeeded", "processing"].includes(result.paymentIntent.status)) {
  // Go to the confirmation page, which re-reads the status from Stripe (Phase C).
}
```

* `client_secret` (required): from Step B3. Treat it as sensitive. Don't log it or put it in a URL. [stripe.confirmCardPayment \| Stripe.js Reference](https://docs.stripe.com/js/payment_intents/confirm_card_payment)
* `payment_method.card` (required for a new card): the mounted Card Element. It collects the card number, expiry, CVC and postal code.
* `payment_method` as a `pm_*****` string (required for a saved card): the saved card's ID.

`confirmCardPayment` handles 3D Secure automatically: it opens the bank's authentication in a modal and resolves when the customer finishes.

Don't treat the browser result as final. The customer can close the tab before it resolves. The confirmation page (Phase C) is the source of truth.

## **Phase C: Confirmation and webhooks**

### Sequence Diagram

```mermaid
sequenceDiagram
  participant UI as Confirmation page
  participant Backend as Arbor Forge server
  participant API as Stripe API
  UI->>Backend: 1. Load /book/{appointment}/confirmation
  Backend->>API: 2. GET /v1/payment_intents/pi_*****?expand[]=payment_method
  API-->>Backend: 3. Returns payment_intent
  Backend->>Backend: 4. Sync status onto appointment (confirmed if succeeded)
  Backend-->>UI: 5. Show paid, processing or not paid
  API-->>Backend: 6. [webhook] payment_intent.succeeded (optional)
  Backend->>Backend: 7. Verify signature, same idempotent sync
  Backend-->>API: 8. 200 received
```

Two paths record a payment's outcome, and both call the same idempotent sync function:

* **The confirmation page (always on).** It retrieves the `PaymentIntent` and copies its status onto the appointment.
* **The webhook (optional).** It does the same when Stripe sends an event.

The sync function ignores updates for a `PaymentIntent` the appointment doesn't own, and ignores anything that arrives after the appointment is already paid. That makes it safe for both paths to run, in any order, any number of times.

#### Step C1: Retrieve the PaymentIntent

```bash
curl -G https://api.stripe.com/v1/payment_intents/pi_***** \
  -u sk_*****: \
  -H "Stripe-Version: 2024-06-20" \
  -d "expand[]"=payment_method
```

* `id` (required, in the path): the appointment's stored `PaymentIntent`. [Retrieve a PaymentIntent \| Stripe API Reference](https://docs.stripe.com/api/payment_intents/retrieve)
* `expand[]` (optional): `payment_method`, so you can show the card brand and last four digits on the confirmation page. [Expanding responses \| Stripe API Reference](https://docs.stripe.com/api/expanding_objects)

| `PaymentIntent` status | What you do |
| :---- | :---- |
| `succeeded` | Mark the appointment `confirmed` and record when it was paid. |
| `processing` | Show "payment processing". Rare for cards. Wait for the next update. |
| `requires_payment_method` | The last attempt failed. Keep the appointment `pending_payment` and record the error. The customer can retry until the hold expires. |
| `requires_action` | The customer didn't finish 3D Secure. Treat it as not paid yet. |
| `canceled` | Not used in Phase 1, because you never cancel a `PaymentIntent`. |

⚠️ **Late payment on an expired hold.** A payment can succeed after the 30-minute hold has expired, for example after a slow 3D Secure flow. If another customer booked the same slot in the meantime, the sync still confirms the appointment, because the customer has paid, but flags it `needs_attention` for an admin to rebook or refund. Make sure someone watches for that flag, because the API call succeeds and nothing else alerts you.

#### Step C2: Create a webhook endpoint (optional)

Pin the endpoint to `2024-06-20`, so event payloads have the same shape as your API responses.

```bash
curl https://api.stripe.com/v1/webhook_endpoints \
  -u sk_*****: \
  -d url={{WEBHOOK_URL}} \
  -d "enabled_events[]"=payment_intent.succeeded \
  -d "enabled_events[]"=payment_intent.payment_failed \
  -d api_version=2024-06-20
```

* `url` (required): `https://{{YOUR_HOST}}/api/webhooks/stripe`. [Create a webhook endpoint \| Stripe API Reference](https://docs.stripe.com/api/webhook_endpoints/create)
* `enabled_events[]` (required): only the two events the app handles.
* `api_version` (optional): `2024-06-20`. Without it, events use your account's default API version, which may be newer than your code expects.

Store the returned signing secret (`whsec_*****`) as `STRIPE_WEBHOOK_SECRET`.

#### Step C3: Handle the webhook

```ts
// app/api/webhooks/stripe/route.ts
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return Response.json({ error: "Webhooks not configured" }, { status: 404 });

  // Signature verification needs the exact raw body, so read it as text, not JSON.
  const raw_body = await request.text();
  let event;
  try {
    event = stripe.webhooks.constructEvent(raw_body, request.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return Response.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "payment_intent.succeeded":
    case "payment_intent.payment_failed":
      // [your logic here] same idempotent sync as the confirmation page
      break;
    default:
      // Ignore event types you don't handle. Stripe can add new ones at any time.
      break;
  }
  return Response.json({ received: true });
}
```

Return a 2xx status quickly. Stripe retries events that don't get a 2xx response, for up to three days in live mode. [Receive Stripe events in your webhook endpoint \| Stripe Documentation](https://docs.stripe.com/webhooks)

## **Phase D: Saved cards**

### Sequence Diagram

```mermaid
sequenceDiagram
  participant UI as Saved cards page
  participant Backend as Arbor Forge server
  participant StripeJS as Stripe.js
  participant API as Stripe API
  UI->>Backend: 1. Add card
  Backend->>API: 2. POST /v1/setup_intents
  API-->>Backend: 3. Returns setup_intent (seti_*****)
  Backend-->>UI: 4. Returns client_secret
  UI->>StripeJS: 5. confirmCardSetup(client_secret, card)
  StripeJS->>API: 6. Confirm setup_intent (3D Secure if required)
  API-->>StripeJS: 7. Returns setup_intent (succeeded), card attached to cus_*****
  UI->>Backend: 8. Remove card pm_*****
  Backend->>API: 9. GET /v1/payment_methods/pm_*****
  API-->>Backend: 10. Returns payment_method
  Backend->>Backend: 11. Check payment_method.customer is the signed-in customer
  Backend->>API: 12. POST /v1/payment_methods/pm_*****/detach
  API-->>Backend: 13. Returns payment_method (customer null)
```

On the Saved cards page, customers can add a card without paying, and remove cards they've saved.

#### Step D1: Create a SetupIntent

```bash
curl https://api.stripe.com/v1/setup_intents \
  -u sk_*****: \
  -H "Stripe-Version: 2024-06-20" \
  -d customer=cus_***** \
  -d "payment_method_types[]"=card \
  -d usage=off_session
```

* `customer` (optional, but needed here): the signed-in customer. The card is attached to them when the `SetupIntent` succeeds. [Create a SetupIntent \| Stripe API Reference](https://docs.stripe.com/api/setup_intents/create)
* `payment_method_types[]` (optional): `card`, for the same reason as Step B1.
* `usage` (optional): `off_session`, matching how cards saved at payment are set up.

#### Step D2: Confirm the SetupIntent in the browser

```ts
// components/stripe/AddCardForm.tsx
const result = await stripe.confirmCardSetup(client_secret, {
  payment_method: { card: elements.getElement(CardElement)! },
});
if (result.error) {
  // Show result.error.message. Nothing was saved.
}
```

For more details, see [stripe.confirmCardSetup \| Stripe.js Reference](https://docs.stripe.com/js/setup_intents/confirm_card_setup).

#### Step D3: Remove a saved card

Retrieve the card first and check that its `customer` is the signed-in customer. Only then detach it. Otherwise a customer could remove someone else's card by sending its ID.

```bash
curl https://api.stripe.com/v1/payment_methods/pm_***** \
  -u sk_*****: \
  -H "Stripe-Version: 2024-06-20"
```

```bash
curl https://api.stripe.com/v1/payment_methods/pm_*****/detach \
  -u sk_*****: \
  -H "Stripe-Version: 2024-06-20" \
  -X POST
```

* `payment_method` (required, in the path): the card to remove. A detached card can't be used again. [Detach a PaymentMethod from a Customer \| Stripe API Reference](https://docs.stripe.com/api/payment_methods/detach)

## **Error Handling and Troubleshooting**

### Error flowchart

```mermaid
flowchart TD
  A[Customer clicks Pay] --> B{prepareConfirmation ok?}
  B -- "Already paid" --> C[Go to confirmation page]
  B -- "Slot taken or date passed" --> D[Show error, send back to booking]
  B -- "Saved card not theirs" --> E[Show error, choose another card]
  B -- "Stripe API error" --> F{Retryable?}
  F -- "Connection, rate limit, 5xx" --> G[Retry with the same idempotency key]
  F -- "Other" --> H[Log it, show a generic error]
  B -- "ok" --> I[confirmCardPayment]
  I --> J{result.error?}
  J -- "card_error: declined" --> K[Show message, customer tries another card]
  J -- "3D Secure failed or abandoned" --> K
  J -- "validation_error" --> L[Show field error on Card Element]
  J -- "none" --> C
```

### Error types

| Error type | HTTP status | Retryable | Common cause | Recommended action |
| :---- | :---- | :---- | :---- | :---- |
| `card_error` | 402 | No (same card) | Declined, insufficient funds, incorrect CVC, expired card | Show `error.message`. Let the customer try another card on the same `PaymentIntent`. |
| `card_error` with `authentication_required` | 402 | No | 3D Secure failed or was abandoned | Ask the customer to try again or use another card. |
| `validation_error` (Stripe.js) | n/a | No | Incomplete card number, expiry or postal code | Show the message under the Card Element. |
| `invalid_request_error` | 400 or 404 | No | Bad parameter, unknown ID, wrong mode's key | Fix the code. Log the request ID. |
| `idempotency_error` | 400 | No | Same idempotency key reused with different parameters | Don't reuse keys across different requests. Investigate the price change. |
| `authentication_error` | 401 | No | Missing or wrong secret key | Check `STRIPE_SECRET_KEY`. |
| `rate_limit_error` | 429 | Yes, with backoff | Too many requests | Retry with exponential backoff. |
| `api_error` / connection error | 5xx or none | Yes | Network or Stripe-side problem | Retry with the same idempotency key. |

Never retry a terminal error such as a decline with the same card. For more details, see [Error handling \| Stripe Documentation](https://docs.stripe.com/error-handling) and [Error codes \| Stripe API Reference](https://docs.stripe.com/error-codes).

The stripe-node SDK retries some network failures by default. Your idempotency key on Step B1 makes those retries safe. For rate limits, see [Rate limits \| Stripe Documentation](https://docs.stripe.com/rate-limits). Normal booking traffic is far below the default limits, but bulk scripts (for example, generating simulated bookings) can hit them in a sandbox.

### Troubleshooting

| Symptom | Likely cause | Fix |
| :---- | :---- | :---- |
| Webhook events have a different shape from API responses | `stripe listen` sends events in the account's default API version, not `2024-06-20` | Use a Dashboard or API endpoint pinned to `2024-06-20` for anything beyond a quick local test. |
| Webhook returns 400 "Invalid signature" | Body parsed as JSON before verification, or the wrong `whsec_*****` | Read the raw body as text. Use the secret from the endpoint (or from `stripe listen`). |
| Appointment stays `pending_payment` after payment | Customer closed the tab and no webhook is configured | The next visit to the confirmation or pay page syncs it. Add the webhook for a second path. |
| Card saved that the customer didn't want saved | `setup_future_usage` left on from an earlier attempt | Set or clear it on every attempt (Step B3). |

# **Preview features**

None. Phase 1 uses only generally available features on API version `2024-06-20`.

# **Testing**

Stripe provides several resources for testing your integration.

## **Sandboxes**

Stripe lets you create up to five sandboxes for each account. Each sandbox has its own data and API keys. Build and test the integration in a sandbox, and switch to live keys when you're ready to go live.

Phase 1 was also exercised with a simulated traffic scenario that creates about 100 bookings at a time in the sandbox.

## **Test card numbers**

Use [Testing \| Stripe Documentation](https://docs.stripe.com/testing) test cards with any future expiry date, any CVC and any postal code.

| Card | Result | What to check |
| :---- | :---- | :---- |
| `4242 4242 4242 4242` | Succeeds | Appointment is `confirmed`. Card is saved if the box was ticked. |
| `4000 0000 0000 0002` | Declined | Error shown. Retry with another card on the same booking succeeds. |
| `4000 0025 0000 3155` | Requires 3D Secure | Authentication modal appears. Completing it confirms the booking. Failing it shows an error. |

Test every card brand you plan to support end to end before launch.

## **Testing Webhooks**

The [Stripe CLI](https://docs.stripe.com/webhooks#test-webhook) forwards events to your machine and can trigger them:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
stripe trigger payment_intent.succeeded
```

⚠️ `stripe listen` sends events in your account's default API version, not `2024-06-20`. Use it for quick checks only, and test the pinned endpoint before go-live. A triggered event also has no `metadata[appointment_id]`, so your handler correctly ignores it.

# **Best Practices**

## **Go-Live Checklists**

Before going live, work through the [Account checklist \| Stripe Documentation](https://docs.stripe.com/get-started/checklist/go-live) and the [Development checklist \| Stripe Documentation](https://docs.stripe.com/get-started/checklist/go-live#development).

## **API Authentication**

[Authenticating to Stripe](https://docs.stripe.com/api/authentication) uses HTTP basic auth with your secret key. All requests must use a [modern version of TLS](https://docs.stripe.com/security#tls).

```bash
curl https://api.stripe.com/v1/payment_intents \
  -u sk_*****:
```

The stripe-node SDK handles authentication for you. Arbor Forge creates a single client in `lib/stripe/client.ts`, and only server code (marked `server-only`) can import it.

## **Idempotency**

Use [Idempotent requests \| Stripe API Reference](https://docs.stripe.com/api/idempotent_requests) for every request that creates something. Stripe returns the first result for any later request with the same key. Keys can be up to 255 characters.

Arbor Forge uses `appointment-{{APPOINTMENT_ID}}-{{PAYMENT_KEY}}` on `PaymentIntent` creation. Consider adding a key to `Customer` creation too (see [Open Questions and Risks](#open-questions-and-risks)).

## **API version upgrades**

Your API version controls which parameters you can send, which properties come back, and how webhook events are shaped. Phase 2 of this project upgrades from `2024-06-20`.

* **Monthly releases** include only backward-compatible changes.
* **Major releases** (named releases such as Acacia, Basil, Clover and Dahlia) come about twice a year and may include breaking changes.

### **Pin the API version in your code**

Don't rely on your account's default API version. Each stripe-node release pins the API version that was current when it was released. Upgrade the SDK to move the version, rather than overriding it in code. See [Stripe versioning and support policy \| Stripe Documentation](https://docs.stripe.com/sdks/versioning). Arbor Forge sets `apiVersion` explicitly as well, matching the SDK, so the pin is visible in `lib/stripe/client.ts`.

### **Understanding backward-compatible changes**

Stripe treats these as backward-compatible:

* New API resources
* New optional request parameters
* New properties in responses
* A different order of properties in responses
* Longer or differently formatted object IDs. Make sure your database columns can store IDs of up to 255 characters.
* New event types. Your webhook handler must ignore event types it doesn't know, as the Arbor Forge handler does.

### **How to upgrade safely**

1. Review the [Changelog \| Stripe Documentation](https://docs.stripe.com/changelog) for every breaking change between `2024-06-20` and the target version. Map each one to the touchpoints in this guide.
2. Upgrade `stripe`, `@stripe/stripe-js` and `@stripe/react-stripe-js` together, and update `STRIPE_API_VERSION` and the `loadStripe` pin. Run the test suite against a sandbox.
3. Create a new webhook endpoint on the target version, run it alongside the old one, then turn off the old one. See [Webhook versioning \| Stripe Documentation](https://docs.stripe.com/webhooks/versioning).
4. Deploy, then check API version usage in [Workbench](https://dashboard.stripe.com/workbench/overview) for any caller still on the old version.
5. Upgrade the account default in Workbench. You can roll back within 72 hours.

### **Monitoring version drift**

Workbench shows the API versions your recent traffic actually used. Check it periodically.

## **Key management**

Stripe has three kinds of [API keys \| Stripe Documentation](https://docs.stripe.com/keys): publishable, secret and restricted.

* `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is the only key the browser sees. It initializes Stripe.js.
* `STRIPE_SECRET_KEY` stays on the server, in `.env.local`, which is not committed. Consider a [restricted key](https://docs.stripe.com/keys#limit-access) limited to Customers, PaymentIntents, SetupIntents and PaymentMethods for production.
* `STRIPE_WEBHOOK_SECRET` is the webhook endpoint's signing secret.

Test keys work only in test mode and live keys only in live mode.

## **Metadata**

Arbor Forge uses `metadata` to link Stripe objects back to its own records:

| Object | Key | Value |
| :---- | :---- | :---- |
| `Customer` | `user_id` | Your users table ID |
| `PaymentIntent` | `appointment_id` | The appointment it pays for (required by your sync logic) |
| `PaymentIntent` | `base_price_cents`, `premium_cents` | The price breakdown |

Don't store sensitive data, such as card details or passwords, in metadata. See [Metadata \| Stripe Documentation](https://docs.stripe.com/metadata).

## **Configuring Webhooks**

The webhook is optional in Phase 1, because the confirmation page reads the status directly. If you turn it on:

* Verify every request's `Stripe-Signature` header with `stripe.webhooks.constructEvent` and the raw body. See [Check the webhook signatures \| Stripe Documentation](https://docs.stripe.com/webhooks#verify-events).
* Subscribe only to `payment_intent.succeeded` and `payment_intent.payment_failed`.
* Pin the endpoint to `2024-06-20`.
* Keep the handler idempotent. Stripe can deliver an event more than once, and out of order.

## **AVS + Zip code**

The Card Element collects the card's postal code and sends it to the issuer, which supports address verification and helps reduce declines. Arbor Forge also sends `billing_details.email` with new cards.

The service address the customer enters is where the work happens, which isn't necessarily the card's billing address, so Arbor Forge doesn't send it as `billing_details.address`. Saved cards keep the postal code they were saved with, so you don't need to send it again.

# **Development Checklist**

- [ ] Pin `stripe` 16.12.0, `@stripe/stripe-js` 4.10.0 and `@stripe/react-stripe-js` 3.1.1 exactly
- [ ] Set `apiVersion: "2024-06-20"` on the server client and on `loadStripe`
- [ ] Create a `Customer` at sign-up and store `stripe_customer_id`
- [ ] Price bookings on the server, including the 25% weekend premium, in integer cents
- [ ] Create one `PaymentIntent` per appointment with `payment_method_types[]=card` and an idempotency key
- [ ] Store `pi_*****` on the appointment as soon as it's created
- [ ] Re-check the slot hold before every confirmation
- [ ] Set or clear `setup_future_usage` on every attempt
- [ ] Confirm with `confirmCardPayment` for new and saved cards, and handle 3D Secure
- [ ] Check a saved card belongs to the customer before using or detaching it
- [ ] Record the outcome on the confirmation page by retrieving the `PaymentIntent`
- [ ] Flag late payments on a taken slot as `needs_attention`
- [ ] (Optional) Create a webhook endpoint pinned to `2024-06-20` and verify signatures
- [ ] Test `4242…`, `4000…0002` and `4000…3155`, plus a retry after a decline
- [ ] Work through the Stripe go-live checklists and swap to live keys

# **Open Questions and Risks**

| # | Item | Type | Owner | Risk | Notes / Recommended action |
|---|------|------|-------|------|---------------------------|
| 1 | No refund or cancellation flow | Risk | User | High | Customers are charged in full at booking, but there's no way to refund from the app. Late payments on a taken slot (`needs_attention`) can only be refunded from the Dashboard. Add a refund path, or a documented Dashboard process, before go-live. |
| 2 | Charging in full before the job is done | Question | Joint | Medium | Charging before work starts means refunds for cancellations and disputes for no-shows. Phase 2 may move to authorizing at booking and capturing after the job (`capture_method=manual`). Card authorizations usually expire after about 7 days, which limits how far ahead customers can book. See [Place a hold on a payment method \| Stripe Documentation](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method). |
| 3 | No dispute handling | Risk | User | Medium | There's no `charge.dispute.created` handling or evidence process. Decide who responds to disputes and how you collect evidence (booking record, photos of completed work). |
| 4 | API version `2024-06-20` is older than current | Risk | User | Medium | Deliberate for the workshop. Plan the Phase 2 upgrade before go-live so you're not launching on an old version. |
| 5 | Webhook is optional | Risk | User | Medium | If a customer closes the tab after paying, the appointment stays `pending_payment` until someone visits the confirmation or pay page. Turn on the webhook in production. |
| 6 | `Customer` creation has no idempotency key | Risk | User | Low | A retried sign-up after a timeout could create a duplicate `Customer`. Add an idempotency key based on the new user ID. |
| 7 | Card-only, USD-only | Question | User | Low | Fine for Phase 1. The Payment Element in Phase 2 would add wallets and other payment methods with little extra work. |
| 8 | Live-mode readiness not yet checked | Question | Joint | Low | Phase 1 runs only in a sandbox. Business details, payout bank account and statement descriptor still need setting up in live mode. |

### Overall Risk Assessment

**Engagement risk level:** High

**Rationale:** The Phase 1 payment flow itself is sound: server-side pricing, idempotent `PaymentIntent` creation, a re-checked slot hold and an idempotent status sync. The High rating comes from the missing refund path for a business that charges in full before doing the work, together with no dispute handling. Both need resolving before real customers pay.

**Risk breakdown:**
- Critical: 0
- High: 1
- Medium: 4
- Low: 3

### Summary

* 8 open items: 3 questions and 5 risks.
* Blocking go-live: item 1 (refund path).
* **Next steps for Arbor Forge:** decide on refunds and the charge timing (items 1 and 2), turn on the webhook (item 5), and plan the API upgrade (item 4).
* **Next steps for Stripe:** review the Phase 2 upgrade plan and the move to manual capture and the Payment Element.
