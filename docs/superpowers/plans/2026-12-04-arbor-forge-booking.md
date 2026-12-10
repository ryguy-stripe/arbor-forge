# Arbor Forge Booking App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a tree-care booking app (customer accounts, calendar booking, card payment with saved cards, and an admin area for appointments, services and technicians) that is deliberately pinned to Stripe API `2024-06-20` and the Card Element, to serve as the starting point for a Stripe upgrade workshop.

**Architecture:** This extends the existing Next.js 16 App Router app. Data lives in a local SQLite file through `node:sqlite`. Domain logic lives in plain TypeScript modules under `lib/` that take a `db` (and a `stripe` client where needed) as their first argument, so Vitest can test them against an in-memory database and a fake Stripe client. Pages are thin Server Components. Mutations are Server Actions. All Stripe code lives in `lib/stripe/` plus a few client components in `components/stripe/`, which keeps the upgrade surface small and obvious.

**Tech Stack:** Next.js 16.4.5, React 19.3, Astryx 0.7.6, `node:sqlite`, `stripe@16.12.0`, `@stripe/stripe-js@4.10.0`, `@stripe/react-stripe-js@3.1.1`, Vitest, and tsx (for scripts).

**Spec:** `docs/superpowers/specs/2026-12-04-arbor-forge-booking-design.md`. Read it before starting any task.

## Global Constraints

**Stripe**
- Pin these exact versions in `package.json`, with no `^` or `~`: `"stripe": "16.12.0"`, `"@stripe/stripe-js": "4.10.0"`, `"@stripe/react-stripe-js": "3.1.1"`.
- Construct the server client as `new Stripe(key, { apiVersion: "2024-06-20" })`, using the `STRIPE_API_VERSION` constant from `lib/stripe/client.ts`. Load Stripe.js with `loadStripe(pk, { apiVersion: "2024-06-20" })`.
- Never use Checkout, the Payment Element, the Express Checkout Element, Link, `automatic_payment_methods`, or `capture_method: "manual"`.
- Every PaymentIntent and SetupIntent uses `payment_method_types: ["card"]`. Card collection uses `CardElement` with `stripe.confirmCardPayment` or `stripe.confirmCardSetup`.
- Currency is `"usd"`. Amounts are integer cents and are always computed on the server.
- Webhooks are optional. The app must work fully without `STRIPE_WEBHOOK_SECRET`.

**Next.js 16**
- Read the relevant guide in `node_modules/next/dist/docs/` before writing routing or data code.
- `proxy.ts` replaces `middleware.ts`.
- `cookies()` is async.
- `params` and `searchParams` are Promises.
- Don't use `export const runtime`, `dynamic` or `revalidate` segment configs.
- Under `cacheComponents`, anything that reads cookies or the database must render inside `<Suspense>`. A component that reads `node:sqlite` without having read cookies first must call `await io()` (from `next/cache`) before the query.
- Server Actions must re-verify auth themselves. `proxy.ts` only does optimistic cookie checks.

**Astryx (`AGENTS.md`)**
- No raw `<div>` or `<span>`. Use component props, then tokens. No raw hex or px outside the theme file.
- Use `FormLayout` and `Field` inside a native `<form>`. Inputs are controlled.
- Show dense data as `Table` or `List`. `Badge` is for counts only; use `StatusDot` or `Token` for status.
- Before scaffolding with a template, preview it with `npx astryx template <id>`. If it imports `@stylexjs/stylex`, don't use it; compose from components instead, because no StyleX compiler is configured.
- Read a component's props with `npx astryx component <Name>` before using it.

**Domain values**
- Slots:
  - weekdays: `08-10`, `10-12`, `12-14` and `14-16`
  - weekends: `10-12`, `12-14` and `14-16`
- Bookable dates start the day after "today" in the server's local time zone.
- The weekend premium is 25% of the base price, in integer cents, rounded half-up: `Math.floor((base * 25 + 50) / 100)`.
- A payment hold lasts 30 minutes.

**Git**
- Work on a branch, `feat/booking-app`, not `main`.
- Commit at the end of every task.
- Commit `AGENTS.md` if `next dev` rewrites it.

## Review Focus

1. **Client tampering.** A forged booking submission can pick an inactive service, a past date, today, or a weekend `08-10` slot, or include its own `amount`. The server must reject or ignore all of it and compute the price itself. Tests in Task 3 and Task 5.
2. **Reloading the pay page, or a double-click on Pay.** This must reuse the appointment's existing PaymentIntent and must not create another. Test in Task 6 (`getOrCreatePaymentIntent`).
3. **Viewing another customer's data.** Opening another customer's `/book/[id]/pay`, `/book/[id]/confirmation`, or removing another customer's saved card (by PaymentMethod ID) must return not-found or a refusal. Tests in Task 5 (`getAppointmentForCustomer`) and Task 6 (`detachSavedCard`).
4. **Webhook and confirmation page both processing one payment, in either order.** The result must be exactly one transition to `confirmed`. A late `payment_failed` must never move a `confirmed` appointment backwards. Tests in Task 5 and Task 6.
5. **Date strings.** A `YYYY-MM-DD` date must be treated as a calendar date in every time zone. Saturday must never become Friday through UTC conversion. Tests in Task 3.

---

## File Structure

```
lib/
  db.ts                  createDb(path), getDb() singleton, schema migration
  seed.ts                seedDatabase(db, {adminEmail, adminPassword}), used by scripts/seed.ts
  calendar.ts            slots, weekend, bookable dates, todayLocal()
  pricing.ts             computePrice()
  auth/password.ts       hashPassword / verifyPassword (scrypt)
  auth/users.ts          createUser, findUserByEmail, findUserById
  auth/session.ts        DB-backed sessions + cookie helpers
  auth/dal.ts            getCurrentUser, requireCustomer, requireAdmin (server-only)
  services.ts            service CRUD
  technicians.ts         technician CRUD + qualifications
  availability.ts        getAvailability, findFreeTechnician
  appointments.ts        create/hold/assign/status/payment-state transitions + queries
  stripe/client.ts       STRIPE_API_VERSION, getStripe()
  stripe/payments.ts     every server-side Stripe API call
  stripe/sync.ts         syncAppointmentFromPaymentIntent()
  stripe/browser.ts      getStripeJs() (client)
components/
  AppFrame.tsx           customer TopNav shell
  AdminFrame.tsx         admin SideNav shell
  stripe/StripeElementsProvider.tsx, CardField.tsx, PayForm.tsx, AddCardForm.tsx
themes/arbor-forge/      arborForgeTheme.ts + built output
app/
  layout.tsx, providers.tsx, page.tsx (modify)
  login/, signup/, logout action
  book/page.tsx, book/actions.ts
  book/[appointmentId]/pay/page.tsx, pay/actions.ts
  book/[appointmentId]/confirmation/page.tsx
  appointments/page.tsx
  account/cards/page.tsx, account/cards/actions.ts
  admin/page.tsx (appointments), admin/actions.ts
  admin/services/page.tsx, admin/technicians/page.tsx (+ actions.ts each)
  api/webhooks/stripe/route.ts
proxy.ts
scripts/seed.ts
tests/                   *.test.ts mirroring lib/
docs/stripe-integration.md, .env.example, README.md
```

---

### Task 1: Tooling, pinned Stripe packages and the Stripe client

**Files:**
- Modify: `package.json`, `.gitignore`
- Create: `vitest.config.mts`, `.env.example`, `lib/stripe/client.ts`, `lib/stripe/browser.ts`, `tests/stripe-client.test.ts`

**Interfaces:**
- Produces:
  - `STRIPE_API_VERSION: "2024-06-20"`
  - `getStripe(): Stripe`, a lazy singleton that throws `Error("STRIPE_SECRET_KEY is not set")` if the key is missing
  - `getStripeJs(): Promise<Stripe | null>`, cached, from `lib/stripe/browser.ts`, marked `"use client"`-safe
- Scripts: `npm test` (`vitest run`), `npm run seed` (`tsx scripts/seed.ts`)

- [ ] **Step 1: Branch and install.** Run `git checkout -b feat/booking-app`. Then run `npm i -E stripe@16.12.0 @stripe/stripe-js@4.10.0 @stripe/react-stripe-js@3.1.1 server-only` and `npm i -D vitest vite-tsconfig-paths tsx`. Add `"test": "vitest run"` and `"seed": "tsx scripts/seed.ts"` to `package.json`. Add `data/` and `.env.local` to `.gitignore`.
- [ ] **Step 2: Configure Vitest.** In `vitest.config.mts`, use `defineConfig({ plugins: [tsconfigPaths()], test: { environment: "node", include: ["tests/**/*.test.ts"] } })`. Alias `server-only` to an empty module in `test.alias`.
- [ ] **Step 3: Write the failing test** in `tests/stripe-client.test.ts`:

```ts
import pkg from "../package.json";
import { STRIPE_API_VERSION, getStripe } from "@/lib/stripe/client";

test("API version is pinned to 2024-06-20", () => {
  expect(STRIPE_API_VERSION).toBe("2024-06-20");
});
test("Stripe packages are pinned exactly", () => {
  expect(pkg.dependencies.stripe).toBe("16.12.0");
  expect(pkg.dependencies["@stripe/stripe-js"]).toBe("4.10.0");
  expect(pkg.dependencies["@stripe/react-stripe-js"]).toBe("2.9.0");
});
test("client sends the pinned version", () => {
  process.env.STRIPE_SECRET_KEY = "sk_test_x";
  expect(getStripe().getApiField("version")).toBe("2024-06-20");
});
```

- [ ] **Step 4:** Run `npm test`. Expected: FAIL, because `lib/stripe/client` is not found.
- [ ] **Step 5: Implement the clients.** `lib/stripe/client.ts` imports `"server-only"`. Each line of that file gets a comment explaining what an upgrade would change there. `lib/stripe/browser.ts` uses `loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!, { apiVersion: "2024-06-20" })`. `.env.example` lists `STRIPE_SECRET_KEY=`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=`, `# Optional: STRIPE_WEBHOOK_SECRET=`, `ADMIN_EMAIL=admin@example.com`, `ADMIN_PASSWORD=` and `DATABASE_PATH=data/arborforge.db`.
- [ ] **Step 6:** Run `npm test`. Expected: 3 passing.
- [ ] **Step 7:** Commit with `chore: pin Stripe 2024-06-20 SDKs and add test tooling`.

### Task 2: Database, schema and seed

**Files:**
- Create: `lib/db.ts`, `lib/seed.ts`, `scripts/seed.ts`, `tests/db.test.ts`

**Interfaces:**
- Produces:
  - `type Db = DatabaseSync`
  - `createDb(path: string): Db`. It opens the database, enables `PRAGMA foreign_keys = ON` and `journal_mode = WAL` (except for `:memory:`), and runs idempotent `CREATE TABLE IF NOT EXISTS` statements for every table in the spec's Data section, plus `sessions(id TEXT PK, user_id, expires_at)`.
  - `getDb(): Db`, a singleton on `globalThis` that survives hot reload, using `DATABASE_PATH`. It creates the `data/` directory.
  - `transaction<T>(db: Db, fn: () => T): T`, which wraps `BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK`.
  - `seedDatabase(db, { adminEmail, adminPassword }): Promise<void>`, which is idempotent: it skips if the admin email exists. The admin gets no Stripe customer.
- Column conventions:
  - Dates are `TEXT 'YYYY-MM-DD'`.
  - Timestamps are ISO `TEXT`.
  - Booleans are `INTEGER 0/1`.
  - `appointments.status` and `users.role` use `CHECK` constraints.
- Seed services, as `name, price_cents, duration_minutes`:

| Name | Price (cents) | Duration (minutes) |
|---|---|---|
| Tree Trimming | 35000 | 120 |
| Arborist Consultation | 15000 | 60 |
| Tree Removal | 90000 | 120 |
| Stump Grinding | 25000 | 120 |
| Hedge Shaping | 18000 | 120 |
| Storm Cleanup | 45000 | 120 |

- Seed four technicians. At least one is qualified for every service, and **Arborist Consultation has exactly one qualified technician**, so capacity can be tested by hand.

- [ ] **Step 1: Write the failing tests.**
  - `createDb(":memory:")` creates every table. Calling it twice on the same file doesn't throw.
  - `seedDatabase` creates 1 admin (role `admin`), 6 services and 4 technicians. A second run creates no duplicates.
  - Inserting an appointment with `status = 'bogus'` throws.
  - `transaction` rolls back when `fn` throws.
- [ ] **Step 2:** Run `npm test -- db`. Expected: FAIL.
- [ ] **Step 3:** Implement `lib/db.ts` and `lib/seed.ts`. Password hashing comes from Task 4's `hashPassword`, so implement `lib/auth/password.ts` here first if Task 4 isn't done yet (see Task 4's interface). `scripts/seed.ts` loads `.env.local` (`process.loadEnvFile`), calls `seedDatabase(getDb(), …)`, and prints the counts.
- [ ] **Step 4:** Run `npm test -- db`. Expected: PASS. Then run `npm run seed`. Expected: it prints `admin: 1, services: 6, technicians: 4`.
- [ ] **Step 5:** Commit with `feat: SQLite schema and seed data`.

### Task 3: Calendar and pricing rules

**Files:**
- Create: `lib/calendar.ts`, `lib/pricing.ts`, `tests/calendar.test.ts`, `tests/pricing.test.ts`

**Interfaces:**
- Produces:
  - `type SlotId = "08-10" | "10-12" | "12-14" | "14-16"`
  - `SLOTS: Record<SlotId, { id; label: string /* "8:00–10:00 AM" */ }>`
  - `isWeekend(date: string): boolean`, computed with `new Date(Date.UTC(y, m - 1, d)).getUTCDay()`
  - `slotsForDate(date: string): SlotId[]`
  - `todayLocal(now: Date): string`
  - `isBookableDate(date: string, today: string): boolean`. True when the date is valid and strictly after `today`.
  - `isValidSlotForDate(date: string, slot: string): slot is SlotId`
  - `computePrice(baseCents: number, date: string): { baseCents: number; premiumCents: number; totalCents: number }`
  - `formatCents(cents: number): string`, e.g. `"$437.50"`

- [ ] **Step 1: Write the failing tests.** 2026-12-05 is a Saturday and 2026-12-07 is a Monday.
  - `slotsForDate("2026-12-05")` → `["10-12","12-14","14-16"]`
  - `slotsForDate("2026-12-07")` → all four slots
  - `isValidSlotForDate("2026-12-05","08-10")` → `false`
  - `isBookableDate("2026-12-04","2026-12-04")` → `false`
  - `isBookableDate("2026-12-05","2026-12-04")` → `true`
  - `isBookableDate("2026-02-30", …)` → `false`
  - `isBookableDate("not-a-date", …)` → `false`
  - `computePrice(35000,"2026-12-05")` → `{35000, 8750, 43750}`
  - `computePrice(35000,"2026-12-07")` → `{35000, 0, 35000}`
  - `computePrice(1002,"2026-12-05").premiumCents` → `251` (half-up)
  - `computePrice(999,"2026-12-05").premiumCents` → `250`
  - **Time-zone check:** run the `isWeekend("2026-12-05")` assertion with `process.env.TZ` set to `"Pacific/Kiritimati"` and to `"America/Los_Angeles"`. Both return `true`.
- [ ] **Step 2:** Run `npm test -- calendar pricing`. Expected: FAIL.
- [ ] **Step 3:** Implement both modules.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit with `feat: slot calendar and weekend premium pricing`.

### Task 4: Accounts, sessions and route protection

**Files:**
- Create: `lib/auth/password.ts`, `lib/auth/users.ts`, `lib/auth/session.ts`, `lib/auth/dal.ts`, `proxy.ts`, `tests/auth.test.ts`

**Interfaces:**
- Consumes: `Db` and `createDb` from Task 2.
- Produces:
  - `hashPassword(pw: string): Promise<string>`. It uses `scrypt` with a 16-byte salt and stores `scrypt$<saltHex>$<hashHex>`.
  - `verifyPassword(pw, stored): Promise<boolean>`, which compares with `timingSafeEqual`.
  - `type User = { id: number; email: string; name: string; role: "customer" | "admin"; stripeCustomerId: string | null }`
  - `createUser(db, { email, name, passwordHash, role, stripeCustomerId }): User`. It lowercases and trims the email and throws `EmailTakenError` on duplicates.
  - `findUserByEmail(db, email): (User & { passwordHash }) | null` and `findUserById(db, id): User | null`
  - `createSession(db, userId, now): { id: string; expiresAt: Date }`. The ID is 32 random bytes in base64url, and sessions last 7 days.
  - `getSessionUser(db, sessionId, now): User | null`. Expired sessions return `null` and are deleted.
  - `deleteSession(db, id)`
  - `SESSION_COOKIE = "af_session"`
  - In `dal.ts` (`server-only`):
    - `getCurrentUser(): Promise<User | null>`, wrapped in React `cache`, reads `(await cookies()).get(SESSION_COOKIE)`
    - `requireCustomer(): Promise<User>`, which redirects to `/login` and is for customers only
    - `requireAdmin(): Promise<User>`, which redirects to `/login`, or to `/` for non-admins
    - `startSession(userId)` and `endSession()`, which set and clear the cookie with httpOnly, sameSite `lax`, `secure` in production, and path `/`
- `proxy.ts` matches `["/book/:path*", "/appointments/:path*", "/account/:path*", "/admin/:path*"]`. If the cookie is missing, it redirects to `/login?next=<path>`. It does no database access.

- [ ] **Step 1: Write the failing tests.**
  - A password round trip verifies, and a wrong password fails.
  - Two hashes of the same password differ.
  - `createUser` stores an email given with surrounding spaces and capitals trimmed and lowercased. A second sign-up with the same address throws `EmailTakenError`.
  - A session is valid at `now` and returns `null` at `now + 7d + 1s`.
  - `deleteSession` invalidates the session.
- [ ] **Step 2:** Run `npm test -- auth`. Expected: FAIL.
- [ ] **Step 3:** Implement the auth modules. Read `node_modules/next/dist/docs/01-app/02-guides/authentication.md` (the DAL section) and `01-getting-started/16-proxy.md` first.
- [ ] **Step 4:** Run `npm test -- auth`. Expected: PASS.
- [ ] **Step 5:** Commit with `feat: email/password accounts and DB-backed sessions`.

### Task 5: Services, technicians, availability and the appointment lifecycle

**Files:**
- Create: `lib/services.ts`, `lib/technicians.ts`, `lib/availability.ts`, `lib/appointments.ts`, `tests/availability.test.ts`, `tests/appointments.test.ts`, `tests/catalog.test.ts`

**Interfaces:**
- Consumes: `Db` and `transaction`, plus the calendar and pricing functions from Task 3.
- Produces:

**Services** (`lib/services.ts`)
- `type Service = { id; name; description; priceCents; durationMinutes; active: boolean }`
- `listServices(db, { activeOnly }): Service[]`
- `getService(db, id): Service | null`
- `createService(db, input): Service` and `updateService(db, id, input): Service`. Validation: name required, `priceCents` an integer ≥ 50, and `durationMinutes` an integer from 30 to 120.
- `setServiceActive(db, id, active)`

**Technicians** (`lib/technicians.ts`)
- `type Technician = { id; name; email; phone; active: boolean; serviceIds: number[] }`
- `listTechnicians(db)`, `getTechnician(db, id)`
- `createTechnician(db, input)` and `updateTechnician(db, id, input)`, which replace the `technician_services` rows
- `setTechnicianActive(db, id, active)`

**Availability** (`lib/availability.ts`)
- A technician is busy in a slot if they hold an appointment there that is `confirmed` or `completed`, or `pending_payment` with `hold_expires_at > now`. Pass `excludeAppointmentId` to ignore one appointment.
- `findFreeTechnician(db, { serviceId, date, slot, now, excludeAppointmentId? }): number | null`. It returns the lowest-id active, qualified, free technician.
- `getAvailability(db, serviceId, date, now): { slot: SlotId; available: boolean }[]`. Only slots from `slotsForDate` are returned.

**Appointments** (`lib/appointments.ts`)
- `HOLD_MINUTES = 30`
- `type Appointment` mirrors the spec's columns in camelCase, joined with `serviceName`, `technicianName` and `customerEmail`.
- `createPendingAppointment(db, { customerId, serviceId, date, slot, address, notes }, now)` returns `{ ok: true; appointment } | { ok: false; reason: "invalid_date" | "invalid_slot" | "service_unavailable" | "slot_unavailable" | "address_required" }`. Inside a single `transaction`, it validates, computes the price with `computePrice`, calls `findFreeTechnician`, and inserts a `pending_payment` appointment with `hold_expires_at = now + 30m`.
- `setPaymentIntentId(db, appointmentId, piId)`
- `refreshHold(db, appointmentId, now): { ok: true } | { ok: false; reason: "slot_unavailable" | "not_pending" }`.
  - If the hold is still valid, it extends it.
  - If the hold has expired, it keeps the current technician when they're still free, otherwise re-assigns via `findFreeTechnician` (excluding itself), then extends.
- `applyPaymentIntentStatus(db, { appointmentId, paymentIntentId, status, lastPaymentError }, now): Appointment`
  - It always stores `payment_status`.
  - It sets `last_payment_error` when that's provided.
  - It ignores calls whose `paymentIntentId` doesn't match the stored one.
  - On `"succeeded"`, a `pending_payment` appointment becomes `confirmed` and gets `paid_at`. If its technician is now double-booked, it also sets `needs_attention = 1`. Any other status is left alone, which makes the call idempotent.
  - It never changes `status` for non-succeeded statuses.
- `assignTechnician(db, appointmentId, technicianId, now): { ok: true } | { ok: false; reason: "not_qualified" | "busy" | "inactive" }`. A successful assignment clears `needs_attention`.
- `setAppointmentStatus(db, id, "completed" | "cancelled")`
- `getAppointmentForCustomer(db, id, customerId): Appointment | null`
- `getAppointment(db, id)`
- `listAppointmentsForCustomer(db, customerId)`
- `listAppointmentsForAdmin(db, { status?, date? })`. It excludes `pending_payment` appointments whose hold expired more than 24h ago.

- [ ] **Step 1: Write the failing tests.** Use the seed fixture (Task 2) with `now = 2026-12-04T12:00` and date `2026-12-07`.
  - **Arborist Consultation** has one qualified technician. The first `createPendingAppointment` gives `ok`. A second one for the same slot gives `slot_unavailable`. After `now + 31m`, booking is `ok` again (the hold expired).
  - **Shared technicians:** a Tree Trimming booking that takes the only consultation-qualified technician makes Arborist Consultation `unavailable` in that slot.
  - **Rejected input:** a weekend `08-10` slot gives `invalid_slot`. Today's date gives `invalid_date`. An inactive service gives `service_unavailable`.
  - **Weekend price:** a booking on `2026-12-05` stores `base 35000, premium 8750, amount 43750`.
  - **Idempotent success:** `applyPaymentIntentStatus("succeeded")` twice keeps `confirmed` with the same `paid_at`. A following `"requires_payment_method"` with an error message keeps `confirmed` and stores `payment_status` and the error.
  - **Mismatched PaymentIntent:** a mismatched `paymentIntentId` causes no change.
  - **Late success:** let the hold expire, have someone else take the technician, then succeed. Expect `confirmed` with `needsAttention: true`.
  - **Reassignment:** `assignTechnician` with an unqualified technician gives `not_qualified`. A technician who is busy in that slot gives `busy`.
  - **Ownership:** `getAppointmentForCustomer` with another customer's id returns `null`.
  - **Catalogue:** `createService` with `priceCents: 10.5` throws. `updateTechnician` replaces qualifications.
- [ ] **Step 2:** Run `npm test`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement the four modules.
- [ ] **Step 4:** Run `npm test`. Expected: all PASS.
- [ ] **Step 5:** Commit with `feat: catalogue, technician availability and appointment lifecycle`.

### Task 6: Stripe server calls and payment sync

**Files:**
- Create: `lib/stripe/payments.ts`, `lib/stripe/sync.ts`, `tests/stripe-payments.test.ts`

**Interfaces:**
- Consumes: `getStripe` (Task 1), plus `applyPaymentIntentStatus`, `getAppointment` and `setPaymentIntentId` (Task 5).
- Produces: every function takes `stripe: Stripe` as its first argument so tests can pass a fake.

**Customers**
- `createStripeCustomer(stripe, { email, name, userId }): Promise<string>`. Calls `customers.create` with `metadata.user_id`.

**PaymentIntents**
- `getOrCreatePaymentIntent(stripe, db, appointment): Promise<Stripe.PaymentIntent>`.
  - If `appointment.stripePaymentIntentId` is set, it retrieves that PaymentIntent.
  - Otherwise it calls `paymentIntents.create` and then `setPaymentIntentId`. Create parameters:
    - `{ amount: appointment.amountCents, currency: "usd", customer, payment_method_types: ["card"], description: "Arbor Forge — <serviceName> on <date>", metadata: { appointment_id, base_price_cents, premium_cents } }`
    - idempotency key `appointment-<id>-payment-intent`
- `setSaveCard(stripe, piId, save: boolean)`. Calls `paymentIntents.update(piId, { setup_future_usage: save ? "off_session" : "" })`.
- `retrievePaymentIntent(stripe, id)`

**Saved cards**
- `createCardSetupIntent(stripe, customerId)`: `{ customer, payment_method_types: ["card"], usage: "off_session" }`
- `type SavedCard = { id; brand; last4; expMonth; expYear }`
- `listSavedCards(stripe, customerId): Promise<SavedCard[]>`. Calls `customers.listPaymentMethods(customerId, { type: "card" })`.
- `detachSavedCard(stripe, customerId, pmId): Promise<{ ok: boolean }>`. It retrieves the PaymentMethod and refuses unless `pm.customer === customerId`.

**Webhooks**
- `constructWebhookEvent(stripe, rawBody: string, signature: string, secret: string): Stripe.Event`

**Sync** (`lib/stripe/sync.ts`)
- `syncAppointmentFromPaymentIntent(db, pi: Stripe.PaymentIntent, now): Appointment | null`. It reads `pi.metadata.appointment_id` and calls `applyPaymentIntentStatus` with `pi.status` and `pi.last_payment_error?.message`.

**Comments**
- Each exported function gets a one-line comment naming the Stripe endpoint it calls. Workshop attendees grep these.

- [ ] **Step 1: Write the failing tests.** Use a fake Stripe client made of `vi.fn()` methods.
  - **PaymentIntent create:** the parameters have `payment_method_types: ["card"]` and no `automatic_payment_methods`, `capture_method` or `setup_future_usage`, plus `amount: 43750` for the weekend fixture and the idempotency key.
  - **Reuse:** a second `getOrCreatePaymentIntent` for the same appointment calls `retrieve`, not `create`.
  - **Save-card toggle:** `setSaveCard(true)` sends `"off_session"`, and `setSaveCard(false)` sends `""`.
  - **SetupIntent:** the parameters include `usage: "off_session"` and `payment_method_types: ["card"]`.
  - **Detach ownership:** `detachSavedCard` with a PaymentMethod whose `customer` is `"cus_other"` returns `{ ok: false }` and never calls `detach`.
  - **Sync:** `syncAppointmentFromPaymentIntent` with a `succeeded` PaymentIntent confirms the appointment (in-memory database).
- [ ] **Step 2:** Run `npm test -- stripe-payments`. Expected: FAIL.
- [ ] **Step 3:** Implement both modules.
- [ ] **Step 4:** Run `npm test`. Expected: all PASS.
- [ ] **Step 5:** Commit with `feat: Stripe 2024-06-20 PaymentIntent, SetupIntent and card helpers`.

### Task 7: Arbor Forge theme, fonts and app frames

**Files:**
- Create: `themes/arbor-forge/arborForgeTheme.ts` plus built output (`arbor-forge.css`, `.js` and `.d.ts`), `components/AppFrame.tsx`, `components/AdminFrame.tsx`
- Modify: `app/layout.tsx`, `app/providers.tsx`, `app/page.tsx`, `package.json` (add a `"theme:build"` script)

**Interfaces:**
- Produces:
  - `<AppFrame>{children}</AppFrame>` gives a `TopNav` with the "ARBOR FORGE" wordmark on the left (linking to `/`). The right side shows Book, My appointments, Saved cards and Log out when signed in, or Log in and Sign up otherwise, and Admin for admins. It reads the user inside `<Suspense>`.
  - `<AdminFrame>{children}</AdminFrame>` gives a `SideNav` with Appointments (`/admin`), Services and Technicians, and "Back to site".

**Theme**
- Use `defineTheme({ name: "arbor-forge", extends: neutralTheme, … })` (neutral imported from source, `@astryxdesign/theme-neutral`).
- **Tokens:** set from the spec's palette:
  - `--color-background-body` `#F1F2EE`
  - `--color-background-surface` / `card` `#E5E7E1`
  - `--color-text-primary` `#111613`
  - `--color-text-secondary` `#3E4540`
  - muted `#6C736E`
  - `--color-border` `#CFD3CC`
  - `--color-border-emphasized` `#262926`
  - `--color-accent` `#6E9C66` with `--color-on-accent` `#111613` (check contrast)
  - `--focus-outline-color` `#527A4B`
  - `--text-body-leading` `1.6`
- **Radius:** 0–2px.
- **Typography:** families `var(--font-heading)`, `var(--font-body)` and `var(--font-mono)`, each with fallbacks. Heading weight 700.
- **Component overrides:** headings uppercase with `letterSpacing: "0.06em"`. Buttons follow the spec's Look and feel section. Cards with `variant` emphasis get a 2px `#262926` border.
- **Light mode only:** `<Theme mode="light">`.
- **Fonts:** in `layout.tsx`, load `Chakra_Petch` (weights 500 and 700), `Inter` and `JetBrains_Mono` via `next/font/google` with `variable: "--font-heading" | "--font-body" | "--font-mono"`, applied to `<html className>`.
- **Home page:** the hero ("ARBOR FORGE", a one-line tagline about tree care, and a primary "Book an appointment" button to `/book`) plus a services `List` showing name, description and `formatCents(price)` in mono. The services list is inside `<Suspense>`, with `await io()` before the query.

- [ ] **Step 1:** Read `npx astryx docs author-a-theme` and `npx astryx docs use-a-theme`. Look at `node_modules/@astryxdesign/cli/assets/theme.template.ts` and `npx astryx theme targets Button`.
- [ ] **Step 2:** Write the theme and run `npm run theme:build` (`astryx theme build themes/arbor-forge/arborForgeTheme.ts`). Expected: it emits `.css`, `.js` and `.d.ts` without errors.
- [ ] **Step 3:** Wire the theme into `layout.tsx` and `providers.tsx`, replacing the neutral theme CSS and `neutralTheme`. Then build the frames and the home page.
- [ ] **Step 4:** Run `npm run build`. Expected: success with no blocking-route errors. Run `npx astryx doctor`. Expected: 0 fail. Run `npm run dev` and open `/`. Expected: the off-white canvas, uppercase Chakra Petch headings, a dark primary button that turns green on hover, square corners and the services list.
- [ ] **Step 5:** Commit with `feat: Arbor Forge theme, fonts, app frames and home page`.

### Task 8: Sign-up, log-in and log-out pages

**Files:**
- Create: `app/signup/page.tsx`, `app/signup/actions.ts`, `app/login/page.tsx`, `app/login/actions.ts`, `app/logout/actions.ts`, `components/AuthForm.tsx` (client)

**Interfaces:**
- Consumes: Task 4 (`createUser`, `findUserByEmail`, `verifyPassword`, `hashPassword`, `startSession`, `endSession`) and Task 6 (`createStripeCustomer`).
- Produces:
  - `signUp(prev: AuthState, form: FormData): Promise<AuthState>`
  - `logIn(prev, form)`
  - `logOut()`
  - `type AuthState = { error?: string; fieldErrors?: { email?: string; password?: string; name?: string } }`

**Behaviour**
- **Sign-up:** validate name (required), email format and password (at least 8 characters). Check for a duplicate email **before** creating the Stripe Customer. Then create the Stripe Customer, then `createUser` with role `customer`, then `startSession`, then redirect to `next` (it must start with `/` and not `//`), or `/book` by default.
- **Log-in:** a wrong email and a wrong password both give the same message, "Email or password is incorrect". Admins are redirected to `/admin`.
- **Layout:** use `useActionState` with `FormLayout`, `TextInput` (`type="email"` and `type="password"`, with `autoComplete`) and `Button type="submit" isLoading={pending}`. Preview the `login` template first and follow its frame if it isn't StyleX.

- [ ] **Step 1:** Implement the pages and actions. They're thin wrappers over tested `lib/` functions; Vitest can't render async Server Components.
- [ ] **Step 2: Verify.** Run `npm run dev`.
  - Sign up as `test@example.com`. Expected: you land on `/book`, and a Customer with that email shows in the Stripe test Dashboard.
  - Log out, then log in with the wrong password. Expected: the error message.
  - Log in as the admin. Expected: you land on `/admin` (a 404 is fine until Task 12).
  - Signing up with the same email again shows "An account with this email already exists" and creates no second Customer.
- [ ] **Step 3:** Commit with `feat: sign-up, log-in and log-out`.

### Task 9: Booking flow (service → date → slot → details)

**Files:**
- Create: `app/book/page.tsx`, `app/book/actions.ts`, `components/BookingForm.tsx` (client)

**Interfaces:**
- Consumes: `requireCustomer`, `listServices`, `getAvailability`, `createPendingAppointment`, `computePrice`, `isWeekend`, `todayLocal`, `SLOTS` and `formatCents`.
- Produces:
  - `loadAvailability(serviceId: number, date: string): Promise<{ slot: SlotId; label: string; available: boolean }[]>`, a Server Action that calls `requireCustomer()`
  - `createBooking(prev: BookingState, form: FormData): Promise<BookingState>`. It reads `serviceId`, `date`, `slot`, `address` and `notes` and **ignores any amount field**. On `ok` it redirects to `/book/<id>/pay`. Otherwise it returns `{ error }` with human copy for each `reason`, e.g. `slot_unavailable` gives "That time was just taken — please pick another."

**UI** (one page, top to bottom)
1. **Service:** a `SelectableCard` per active service, showing name, description and price in mono.
2. **Date:** `Calendar` with `min` = tomorrow. Weekend dates are marked with the note "Weekend +25%". Use `dateConstraints` or the day render props from `npx astryx component Calendar`; if neither works, put a `Text` note under the calendar.
3. **Slot:** a `ToggleButtonGroup` (`type="single"`) of `slotsForDate(date)`, with unavailable slots disabled. Slots reload when the service or date changes.
4. **Details:** an address `TextInput` (required) and a notes `TextArea`.
5. **Summary** `Card`: service price, a "Weekend premium (25%)" line only on weekends, and the total, using `computePrice` on the client for display only. Then the primary button "Continue to payment".

- [ ] **Step 1:** Run `npx astryx build "multi-step booking flow with calendar and time slots"`. Preview `form-wizard`; use it only if it isn't StyleX. Read the `Calendar`, `ToggleButtonGroup` and `SelectableCard` props.
- [ ] **Step 2:** Implement the page and the actions.
- [ ] **Step 3: Verify.** Run `npm run dev`.
  - Pick Saturday 2026-12-05. Expected: only the 10–12, 12–14 and 14–16 slots, and a 25% premium line in the summary.
  - Pick a Monday. Expected: 4 slots and no premium.
  - Book Arborist Consultation at Monday 10–12, go back, and try the same slot again. Expected: it's disabled.
  - Submit a form with a hand-edited `slot=08-10` on a Saturday (devtools). Expected: an error, and nothing is created.
- [ ] **Step 4:** Commit with `feat: booking calendar with technician-based availability`.

### Task 10: Pay with the Card Element (new or saved card) and confirmation

**Files:**
- Create: `app/book/[appointmentId]/pay/page.tsx`, `app/book/[appointmentId]/pay/actions.ts`, `app/book/[appointmentId]/confirmation/page.tsx`, `components/stripe/StripeElementsProvider.tsx`, `components/stripe/CardField.tsx`, `components/stripe/PayForm.tsx`

**Interfaces:**
- Consumes: `getOrCreatePaymentIntent`, `setSaveCard`, `listSavedCards`, `retrievePaymentIntent`, `syncAppointmentFromPaymentIntent`, `refreshHold` and `getAppointmentForCustomer`.
- Produces:
  - `prepareConfirmation(appointmentId: number, opts: { saveCard: boolean; savedPaymentMethodId?: string }): Promise<{ ok: true; clientSecret: string } | { ok: false; error: string }>`
    - It calls `requireCustomer`, checks ownership and calls `refreshHold`. On `slot_unavailable` it returns the error "Sorry — this time slot is no longer available. Please book another time."
    - If `savedPaymentMethodId` is set, it checks that the method is in `listSavedCards(customer)` and calls `setSaveCard(false)`. Otherwise it calls `setSaveCard(saveCard)`.
    - It returns the PaymentIntent's `client_secret`.
  - `<StripeElementsProvider>` wraps `<Elements stripe={getStripeJs()}>`. It takes no `options.clientSecret`, because that's a Payment Element pattern.
  - `<CardField onChange={(e: StripeCardElementChangeEvent) => void} error?: string>` is an Astryx `Field` (`label="Card"`, `inputID="card-element"`) wrapping `CardElement` with `options={{ hidePostalCode: false, style: { base: { fontFamily, color: "#111613", "::placeholder": { color: "#6C736E" } }, invalid: { color: <theme error colour> } } }}`. A Stripe iframe style is the one allowed exception to the no-raw-hex rule. Read the values from one exported `cardElementStyle` constant in `CardField.tsx` with a comment explaining why they're there.

**Pay page** (server)
- It's not-found unless the appointment belongs to the user.
- If the appointment is already `confirmed`, it redirects to the confirmation page.
- It shows the summary (service, date, slot label, technician first name, price lines).
- It calls `getOrCreatePaymentIntent`, which is idempotent on reload.
- It passes `{ appointmentId, amountLabel, savedCards }` to `PayForm`, and the client secret **only through** `prepareConfirmation`.

**`PayForm`** (client)
- If saved cards exist, show a `RadioList` of "Visa •••• 4242 (exp 12/34)" entries plus a "Use a new card" option. Otherwise show only the new-card option.
- For a new card, show `CardField` and `CheckboxInput` "Save this card for next time".
- **On Pay:**
  1. Call `prepareConfirmation`.
  2. For a new card, call `stripe.confirmCardPayment(clientSecret, { payment_method: { card: elements.getElement(CardElement)!, billing_details: { email } } })`. For a saved card, call `stripe.confirmCardPayment(clientSecret, { payment_method: pmId })`.
  3. On `error`, show `Banner status="error"` with `error.message` and allow a retry.
  4. On `paymentIntent.status === "succeeded"`, call `router.push("/book/<id>/confirmation")`.
- Disable the button while working, so a double click can't fire twice.

**Confirmation page**
- It checks ownership.
- If the appointment isn't confirmed and has a PaymentIntent ID, it calls `retrievePaymentIntent` and then `syncAppointmentFromPaymentIntent`. This is the webhook-free path.
- Then it shows the status.
  - **Confirmed:** a success `Banner`, and a receipt `List` (service, date, slot, address, technician, base price, premium when it's nonzero, total paid, card brand and last4 from `pi.payment_method` when expanded).
  - **Still processing:** an info `Banner` with a "Refresh" link.

- [ ] **Step 1:** Implement the provider, `CardField`, `PayForm`, the action and both pages. Read `npx astryx component Field`, `RadioList`, `CheckboxInput` and `Banner` first.
- [ ] **Step 2: Verify** with test keys in `.env.local` and `npm run dev`. Use these test cards:

| Test | Card | Expected |
|---|---|---|
| Plain success | `4242 4242 4242 4242`, with "Save" ticked | Confirmation shows confirmed. In the Dashboard, the PaymentIntent has API version 2024-06-20, `payment_method_types: ["card"]` and `setup_future_usage: off_session`, and the card is attached to the Customer. |
| Saved card | Book again and pick the saved Visa | Confirms without entering card details. |
| Decline, then retry | `4000 0000 0000 0002`, then `4242…` | A decline banner, then success on retry. Only **one** PaymentIntent exists for that appointment. |
| 3D Secure | `4000 0025 0000 3155` | The 3DS modal appears. Completing it confirms the appointment. |
| Another customer's link | Open the pay URL as a different customer | 404. |
| Reload | Reload the pay page twice before paying | Still one PaymentIntent. |

- [ ] **Step 3:** Commit with `feat: Card Element payment with saved cards and webhook-free confirmation`.

### Task 11: Saved cards page and My appointments page

**Files:**
- Create: `app/account/cards/page.tsx`, `app/account/cards/actions.ts`, `components/stripe/AddCardForm.tsx`, `app/appointments/page.tsx`

**Interfaces:**
- Consumes: `createCardSetupIntent`, `listSavedCards`, `detachSavedCard` and `listAppointmentsForCustomer`.
- Produces:
  - `startAddCard(): Promise<{ clientSecret: string }>`
  - `removeCard(pmId: string): Promise<{ ok: boolean }>`. It calls `refresh()` from `next/cache` on success.

**Saved cards page**
- A `List` of cards (brand, •••• last4, expiry), each with a secondary "Remove" button behind an `AlertDialog` confirmation.
- `EmptyState` when there are no cards.
- **"Add a card":** shows `AddCardForm`, which calls `startAddCard`, then `stripe.confirmCardSetup(clientSecret, { payment_method: { card } })`. On success it calls `router.refresh()`.

**My appointments page**
- A `Table` with columns date, slot, service, technician, status (`StatusDot` + label) and total.
- Upcoming appointments first, then past ones.
- Excludes expired-hold `pending_payment` rows.
- A `pending_payment` row with a live hold links to its pay page ("Finish payment").

- [ ] **Step 1:** Implement both pages.
- [ ] **Step 2: Verify.**
  - Add `4000 0025 0000 3155`. Expected: the 3DS modal, then the card listed.
  - Remove a card. Expected: it's gone from the list and detached in the Dashboard.
  - Check that `/appointments` shows the bookings from Task 10.
- [ ] **Step 3:** Commit with `feat: saved cards management and customer appointment list`.

### Task 12: Admin area

**Files:**
- Create: `app/admin/layout.tsx`, `app/admin/page.tsx`, `app/admin/actions.ts`, `app/admin/services/page.tsx`, `app/admin/services/actions.ts`, `app/admin/technicians/page.tsx`, `app/admin/technicians/actions.ts`, plus client form components as needed under `components/admin/`

**Interfaces:**
- Consumes: the Task 5 catalogue and appointment functions, `requireAdmin` and `AdminFrame`.
- Produces: Server Actions. Each one calls `requireAdmin()` first and `refresh()` after a success.
  - `assignTechnicianAction(appointmentId, technicianId)`
  - `setStatusAction(appointmentId, "completed" | "cancelled")`
  - `saveService(prev, form)` and `toggleService(id, active)`
  - `saveTechnician(prev, form)` and `toggleTechnician(id, active)`

**Appointments** (`/admin`)
- Filters: a status `Selector` (All, Pending payment, Confirmed, Completed, Cancelled) and a `DateInput`, both held in `searchParams`.
- A `Table` with columns date, slot, customer email, service, technician, status, payment status, total and an attention marker (a `Token` reading "Needs attention").
- **Row actions:**
  - A technician `Selector` listing only qualified, active technicians. Choosing one calls `assignTechnicianAction` and shows the `busy` or `not_qualified` errors in a toast.
  - "Mark completed".
  - "Cancel", behind an `AlertDialog` that says "This does not refund the customer."

**Services** (`/admin/services`)
- A `Table` with columns name, price (mono), duration and an active `Switch`.
- "New service" and "Edit" open a `Dialog` with a `FormLayout`: name, description, price in dollars (converted to cents on the server, rejecting more than 2 decimals) and duration.

**Technicians** (`/admin/technicians`)
- A `Table` with columns name, email, phone, qualified services (as labels) and an active `Switch`.
- The `Dialog` form has a `MultiSelector` for qualifications.

**Rules**
- A non-admin visiting `/admin` is redirected to `/`.

- [ ] **Step 1:** Run `npx astryx build "admin dashboard with sidebar nav and data tables"`. Preview `table-page` and `table-filter`; use one only if it isn't StyleX. Read the `Table`, `Selector`, `MultiSelector`, `Dialog` and `AlertDialog` props.
- [ ] **Step 2:** Implement the admin pages.
- [ ] **Step 3: Verify.**
  - As the admin, filter to Confirmed and reassign a technician. Choosing a busy technician shows an error toast.
  - Create the service "Cabling & Bracing" at $275.00. Expected: it appears on `/book`.
  - Deactivate a technician. Expected: their slots become unavailable for services where they were the only qualified technician.
  - Log in as a customer and visit `/admin`. Expected: redirected to `/`.
- [ ] **Step 4:** Commit with `feat: admin appointments, services and technicians`.

### Task 13: Optional webhook endpoint

**Files:**
- Create: `app/api/webhooks/stripe/route.ts`, `tests/webhook.test.ts`

**Interfaces:**
- Consumes: `constructWebhookEvent` and `syncAppointmentFromPaymentIntent`.
- Produces: a handler with this behaviour.
  - If `STRIPE_WEBHOOK_SECRET` is unset, it returns 404 `{ error: "Webhooks not configured" }`.
  - A bad signature gets 400.
  - `payment_intent.succeeded` and `payment_intent.payment_failed` each call `syncAppointmentFromPaymentIntent(getDb(), event.data.object, new Date())`.
  - Other events get 200 and are ignored.
  - Successful handling returns 200 `{ received: true }`.
- Extract the handler logic as `handleStripeEvent(db, event, now): "handled" | "ignored"` in `lib/stripe/sync.ts` so it can be tested.

- [ ] **Step 1: Write the failing tests** for `handleStripeEvent`.
  - A `payment_intent.succeeded` event confirms the appointment.
  - Replaying the same event is a no-op.
  - A `payment_intent.payment_failed` event after a confirmation leaves `confirmed` in place.
  - A `customer.created` event returns `"ignored"`.
- [ ] **Step 2:** Run `npm test -- webhook`. Expected: FAIL.
- [ ] **Step 3:** Implement the handler. The route reads `await request.text()` and `request.headers.get("stripe-signature")`.
- [ ] **Step 4:** Run `npm test`. Expected: all PASS. Then a manual check:
  - Run `stripe listen --forward-to localhost:3000/api/webhooks/stripe`, put the `whsec_` value in `.env.local`, and pay for a booking. Expected: a 200 in the listener output.
  - With the secret unset, the route returns 404.
- [ ] **Step 5:** Commit with `feat: optional Stripe webhook endpoint`.

### Task 14: Workshop docs and final verification

**Files:**
- Create: `docs/stripe-integration.md`
- Modify: `README.md`

**`docs/stripe-integration.md`**
- A short intro: this app is pinned to API `2024-06-20` and the Card Element on purpose.
- **A touchpoint table:** every Stripe call, with columns file, function, Stripe endpoint or Stripe.js method, and why it exists. Generate it by grepping `lib/stripe` and `components/stripe`.
- **Where the version is pinned:**
  - `package.json` (3 packages)
  - `lib/stripe/client.ts`
  - `lib/stripe/browser.ts`
  - webhook endpoint settings
- **Webhooks:** they're optional. How to create an endpoint pinned to `2024-06-20`, either in the Dashboard (choose API version) or with `stripe.webhookEndpoints.create({ url, enabled_events: ["payment_intent.succeeded", "payment_intent.payment_failed"], api_version: "2024-06-20" })`. A note that `stripe listen` uses the account's default version.
- **Test cards:** the table from Task 10.
- **Possible upgrade exercises:** headings only, and no solutions.
  - Bump the API version and SDKs.
  - Add `capture_method: "manual"`.
  - Migrate the Card Element to the Payment Element.

**`README.md`**
- Setup: `npm ci`, copy `.env.example` to `.env.local`, add test keys, `npm run seed`, `npm run dev`.
- Admin login.
- A link to `docs/stripe-integration.md`.

- [ ] **Step 1:** Write both docs.
- [ ] **Step 2: Full check.**
  - Run `npm test`. Expected: all pass.
  - Run `npm run lint`. Expected: no errors.
  - Run `npm run build`. Expected: success.
  - Run `npx astryx doctor --built .next`. Expected: no failures. Fix every raw-element warning in app code.
  - Run `rg -n "automatic_payment_methods|capture_method|PaymentElement|redirectToCheckout|checkout.sessions" app lib components`. Expected: no matches, except anti-goal mentions in comments, if any.
- [ ] **Step 3:** Run the end-to-end path once more from a fresh database: delete `data/`, run `npm run seed`, sign up, book a weekend slot, pay with a new card and save it, book again with the saved card, then check the admin view shows both bookings with correct totals.
- [ ] **Step 4:** Commit with `docs: Stripe integration map and setup guide`.
