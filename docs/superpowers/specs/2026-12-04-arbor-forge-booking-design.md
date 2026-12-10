# Arbor Forge booking app — design

## Intent

Arbor Forge is a tree-care business: trimming, arborist consultations, removals and similar work. This app lets customers create an account, book an appointment from a calendar, and pay in full with a card. Admins manage appointments, the service catalogue and the technician directory.

The real purpose is teaching. The app is the starting point for a **Stripe upgrade workshop**. It is meant to look like a realistic mid-2024 Stripe integration, so attendees can practise upgrading it: newer API versions, newer SDKs, newer payment surfaces and new features such as `capture_method: manual`. Workshop attendees will read the Stripe code, so it has to be easy to find and easy to follow.

## Goals

- A working customer flow: sign up, book, pay and optionally save a card. Customers can reuse saved cards and manage them.
- A working admin area with appointments, services and technicians.
- All Stripe usage pinned to API version **`2024-06-20`**, using the Card Element and PaymentIntents.
- Stripe code kept in a few clearly named files, so attendees can see exactly what changes during an upgrade.
- Branded as Arbor Forge, using the theming doc's palette, typography and sharp corners.

## Non-goals

- Production auth hardening: email verification, password reset, OAuth and MFA.
- Refunds, cancellations with refunds, disputes and invoices.
- Notifications by email or SMS.
- Live mode. The app only ever uses test mode.
- Multiple admins, roles or permissions beyond customer and admin.
- Technician self-service logins.

## Anti-goals (failure even if it works)

- Any use of Checkout, the Payment Element, the Express Checkout Element, Link, or another newer payment surface.
- Any API version other than `2024-06-20`, or a Stripe SDK whose built-in version differs from it.
- Relying on `automatic_payment_methods`. Card-only is explicit (see below).
- Using `capture_method: manual` or any authorize-then-capture flow. That is deliberately left for the workshop exercise.
- Stripe logic spread thinly across many components, or hidden behind abstractions that make the upgrade hard to follow.

## Constraints

- **Existing project.** It runs Next.js 16.4.5 (App Router, `cacheComponents` on) with React 19.3 and Astryx 0.7.6. This Next version has breaking changes compared with older releases, so read `node_modules/next/dist/docs/` before writing routing, data or proxy/middleware code. Follow `AGENTS.md`: start from Astryx templates, use no raw `<div>`/`<span>`, use tokens rather than raw hex/px, and run `astryx doctor` before delivery.
- **Pinned Stripe packages.** Pin these exact versions, with no `^`:
  - `stripe@16.12.0`. Its built-in `ApiVersion` is `'2024-06-20'` (verified in the package) and its `LatestApiVersion` type is `'2024-06-20'`.
  - `@stripe/stripe-js@4.10.0`
  - `@stripe/react-stripe-js@3.1.1`
- **Explicit API version.** Pass `apiVersion: "2024-06-20"` explicitly when constructing the Stripe client, even though it matches the default. That way the pin is visible in code and is the first thing attendees change.
- **Test mode only.** Keys come from `.env.local`: `STRIPE_SECRET_KEY` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` are required, and `STRIPE_WEBHOOK_SECRET` is optional. Commit a `.env.example`.
- Node 22.13 or newer. The current machine has Node 24.

## Approaches considered

1. **PaymentIntents + Card Element (chosen).** The client calls `stripe.confirmCardPayment(clientSecret, …)`, and cards are saved with `setup_future_usage` or SetupIntents. This is what a real 2024 integration looks like. The upgrade path covers bumping the API version and SDK, adding manual capture, and optionally moving to the Payment Element.
2. **Charges API + card tokens.** This is older and would give more to migrate. It was rejected because it isn't representative of a 2024 app, and parts of it are already deprecated.
3. **Charge after the job (manual capture, or off-session).** This is more realistic for tree work. The user chose to charge in full at booking and keep `capture_method: manual` as a workshop exercise.

**Architecture:** extend the existing Next.js app with server actions, route handlers and a local SQLite database. This was the one sensible option. A separate backend would split the Stripe code across two projects for no teaching benefit.

## Decided design

### Accounts and auth

- Email and password sign-up and login. Passwords are hashed with a slow KDF (scrypt or similar). Sessions use an httpOnly cookie backed by a sessions table.
- Each user has a role: `customer` or `admin`.
- **One admin**, created by the seed script from `ADMIN_EMAIL` / `ADMIN_PASSWORD` env vars. Admin routes are blocked for non-admins.
- **Each customer gets a Stripe Customer**, created on sign-up. Store `stripe_customer_id` on the user.

### Data (SQLite)

- **users:** id, email (unique), password_hash, role, name, stripe_customer_id, created_at
- **services:** id, name, description, price_cents, duration_minutes, active. Prices live here, not as Stripe Products or Prices.
- **technicians:** id, name, email, phone, active, plus a many-to-many `technician_services` table for the services each technician is qualified to deliver.
- **appointments:** id, customer_id, service_id, technician_id, date, slot, address, notes, status (`pending_payment` | `confirmed` | `completed` | `cancelled`), hold_expires_at, base_price_cents, premium_cents (0 on weekdays), amount_cents (the total charged), stripe_payment_intent_id, payment_status (mirrors the PaymentIntent status), last_payment_error, needs_attention, paid_at, created_at

The seed script creates the admin, about six services (Tree Trimming, Arborist Consultation, Tree Removal, Stump Grinding, Hedge Shaping and Storm Cleanup, with plausible prices) and about four technicians with a mix of qualifications.

### Booking calendar

- Customers pick a service, then a date on a month calendar, then a slot. Slots are fixed two-hour blocks, bookable from tomorrow onward:
  - **Weekdays:** 08–10, 10–12, 12–14 and 14–16
  - **Weekends:** 10–12, 12–14 and 14–16
- **Weekend premium:** weekend appointments cost an extra 25% on top of the service price.
  - The premium is calculated in integer cents and rounded half-up to the nearest cent.
  - The calendar marks weekend days so customers can see the premium before picking.
  - The booking summary and receipt show the service price, the weekend premium and the total as separate lines.
- **Capacity (my call):** availability is based on technicians, not appointment counts.
  - A technician is *busy* in a slot if they're assigned to an appointment there that is `confirmed`, `completed`, or `pending_payment` with an unexpired hold.
  - A slot is bookable for a service if at least one active technician qualified for that service is free in it.
  - At booking, the server **auto-assigns** a free qualified technician. It does the check and the insert in one transaction, so two concurrent bookings can't take the same technician.
  - The admin can reassign the appointment to any other qualified technician who is free in that slot. The assign control rejects technicians who are busy.
- The customer enters a job address and optional notes.

### Payment (charged in full at booking)

1. On submit, the server creates the appointment as `pending_payment`, which holds the slot. It then creates a PaymentIntent with:
   - `amount`: the total, meaning the service price plus any weekend premium, computed on the server and never taken from the client. `currency: "usd"`.
   - `metadata.base_price_cents` and `metadata.premium_cents`, so the breakdown is visible in the Dashboard
   - `customer` (the user's Stripe Customer)
   - `payment_method_types: ["card"]`, explicit, with no `automatic_payment_methods`
   - `metadata.appointment_id`
   - `setup_future_usage: "off_session"` **only if** the customer ticked "Save this card for next time"

   It returns the client secret.
2. The client confirms:
   - **New card:** a `CardElement` from `@stripe/react-stripe-js`, then `stripe.confirmCardPayment(clientSecret, { payment_method: { card, billing_details } })`
   - **Saved card:** the customer picks from their saved cards, then `stripe.confirmCardPayment(clientSecret, { payment_method: "pm_…" })`

   3D Secure is handled by `confirmCardPayment`'s built-in flow.
3. **Webhook (when configured):** a webhook route handles `payment_intent.succeeded` by setting the appointment to `confirmed` and recording `paid_at`. It also handles `payment_intent.payment_failed` and records the failure. Webhook signatures are verified with `STRIPE_WEBHOOK_SECRET`.
   - **Webhooks are optional.** Workshop attendees are unlikely to set them up, so the app must work fully without them (see 4).
   - When a webhook is used, pin the endpoint to `api_version: "2024-06-20"`. `docs/stripe-integration.md` shows how to create one that way (Dashboard or API). It also notes that `stripe listen` uses the account's default version, which is fine for a quick local test.
   - `STRIPE_WEBHOOK_SECRET` is optional in `.env.example`.
4. **Without webhooks (the default):** the confirmation page also retrieves the PaymentIntent server-side and confirms the appointment if it has succeeded. Both paths must be idempotent. Only move `pending_payment` to `confirmed`; never move an appointment backwards.
5. **Hold (my call):** a `pending_payment` appointment holds its technician and slot for 30 minutes (`hold_expires_at`). After that it no longer blocks availability.
6. **Failure and retry (my call):**
   - A failed payment leaves the appointment `pending_payment`. The customer can retry on the **same** appointment and PaymentIntent while the hold lasts, with the same or a different card.
   - `payment_intent.payment_failed` stores `last_payment_error` (the message) on the appointment.
   - The admin "payment status" column shows the stored `payment_status`, which mirrors the PaymentIntent status. The webhook and confirmation-page paths update it.
   - Abandoned appointments simply expire. There's no Stripe cancel call, which keeps the Stripe surface small.
7. **Late success (my call):**
   - Before calling `confirmCardPayment`, the client calls a server action that re-checks the hold. If the hold expired, the action re-reserves a free qualified technician and extends the hold. If no technician is free, it tells the customer the slot is gone and doesn't confirm the card.
   - A remaining race (for example, a 3D Secure check outlasting the hold) still confirms the appointment and sets `needs_attention` so the admin can reassign. There are no refund or cancel calls.

### Saved cards page

- Lists the customer's card PaymentMethods (brand, last 4 and expiry).
- **Add a card:** a SetupIntent (`payment_method_types: ["card"]`, `usage: "off_session"`) confirmed with `CardElement` + `stripe.confirmCardSetup`.
- **Remove a card:** detach the PaymentMethod.

### Customer pages

- Sign up and log in
- Book (service → date → slot → details → pay)
- Confirmation
- My appointments (upcoming and past, with status)
- Saved cards

### Admin pages

- **Appointments:** a table filterable by status and date. Columns: customer, service, date, slot, technician, status and payment status. Admins can assign or reassign a qualified technician and mark an appointment completed or cancelled. Cancelling does **not** refund; refunds are out of scope.
- **Services:** list, create, edit and deactivate.
- **Technicians:** list, create, edit, deactivate and set qualified services.

### Stripe code layout

Keep it concentrated so the upgrade surface is obvious:

- `lib/stripe.ts`: the single server client, with an explicit `apiVersion`
- one server module for PaymentIntent and SetupIntent creation and PaymentMethod listing
- `app/api/webhooks/stripe/route.ts`
- client components for the card form and the saved-card picker
- a short `docs/stripe-integration.md` listing every Stripe touchpoint (file, API call, why), as a map for workshop attendees

### Look and feel

- The source is the "Arbor forge design resources" Google Doc (`11AF7hA7P0q3dLO-sK1wDhrSplVg_8zixljcMQIaQv80`). It defines light mode only, so dark mode is out of scope. Everything needed from it is summarised below.
- Create an **Arbor Forge Astryx theme** from the theming doc, going through the theme system (`astryx docs theme`) rather than `:root` overrides, as `AGENTS.md` requires.
- **Palette:**
  - Alabaster Stone `#F1F2EE`: background
  - Warm Mist `#E5E7E1`: surfaces
  - Forged Iron `#111613`: ink and primary button fill
  - Charcoal Bark `#262926`: heavy borders
  - Redwood Moss `#6E9C66`: accent and button hover
  - Deep Canopy `#527A4B`: focus and hover
  - Lichen Gray `#6C736E`: muted text
  - `#CFD3CC`: subtle borders
- **Shape:** 0–2px radii, with 2px heavy borders on featured cards.
- **Type:** Chakra Petch or Space Grotesk for headings and navigation (uppercase, 0.06em tracking, weight 700). Inter for body text (line height 1.6). JetBrains Mono for prices and specifications. Load the fonts with `next/font`.
- **Buttons:** the primary button is Forged Iron with uppercase light text, turning Redwood Moss on hover. The secondary button is transparent with a 2px Forged Iron border.
- **Card Element:** style it via its `style` option to match the body font and ink colors. The Card Element lives in an iframe, so theme tokens won't reach it.
- Use the existing AF monogram (`app/icon.svg`) as the favicon. Use an "ARBOR FORGE" wordmark in the top-left navigation.

## Left to the builder

- The SQLite driver (`node:sqlite` vs `better-sqlite3`), the migration and seed mechanism, and the session implementation details.
- Which Astryx templates and components to use for each page.
- Exact seed prices, descriptions and technician names.
- Form validation details and empty, loading and error states.
- Route structure and URLs.
- Whether admin edits use server actions or route handlers.
