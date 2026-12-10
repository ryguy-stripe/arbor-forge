# Book First, Pay Later: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Booking confirms the slot immediately with a new `booked` status. Payment becomes a separate, later step from My appointments, with no holds and no expiry.

**Architecture:**
- **Status model.** `pending_payment` is replaced by `booked` everywhere.
- **Holds.** The hold machinery (`hold_expires_at` logic, `refreshHold`, expiry and abandonment) is deleted, not adapted.
- **Existing databases.** `migrate()` in `lib/db.ts` rebuilds the `appointments` table to change its `CHECK` constraint and converts the rows.
- **Stripe.** The calls are unchanged. Only the guards around them change, from "pending with a live hold" to "booked".

**Tech Stack:** Next.js 16, React 19, `node:sqlite`, stripe-node 16.12.0, Astryx 0.7.6, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-09-book-then-pay-design.md`

## Global Constraints

- **Statuses:** `booked`, `confirmed`, `completed`, `cancelled`. The labels are:

  | Status | Label | Variant |
  | :-- | :-- | :-- |
  | `booked` | `Booked · Unpaid` | warning |
  | `confirmed` | `Paid` | success |
  | `completed` | `Completed` | neutral |
  | `cancelled` | `Cancelled` | error |

- **Transitions:**
  - Creating an appointment sets `booked`.
  - A successful PaymentIntent moves `booked` to `confirmed`, once only.
  - Cancelling is allowed from `booked` or `confirmed`.
  - Completing is allowed only from `confirmed`.
- **Occupancy:** a slot is occupied by `booked`, `confirmed` or `completed`, with no time condition.
- **Unchanged:** the Stripe calls, the API version `2024-06-20`, the PaymentIntent idempotency key `appointment-{id}-{payment_key}`, server-side pricing and the 25% weekend premium.
- **Migration of legacy `pending_payment` rows:**
  - A row with `stripe_payment_intent_id` set, or with `hold_expires_at > now`, becomes `booked`.
  - Any other `pending_payment` row becomes `cancelled`.
  - All other columns and rows are preserved.
- **Copy:**
  - The wizard submit button reads **Book appointment**.
  - The `STEPS[0].body` in `lib/marketing-content.ts` reads `"Pick a service and a time that suits you, then pay online any time before your visit."`
  - The confirmation page has a booked state: title `You're booked`, description `Your slot is reserved. Pay now or any time before your visit from My appointments.`, button **Pay now**.
- **`AGENTS.md`:** no raw `div` or `span`, tokens only, and `npx astryx doctor --built .next` reports 0 failures.
- **Don't touch** port 3000 or `data/`. Verify with `DATABASE_PATH=/tmp/pixgen/book-pay.db` on port 3100.

## Review Focus

1. **Migrating a real legacy DB.**
   - The user's `data/` DB is file-backed, in WAL mode, with foreign keys on.
   - The rebuild must keep every row, ID and index, and must leave `PRAGMA foreign_keys` back ON.
   - Running it twice must do nothing the second time.
   - Task 1 tests a file-backed legacy DB.
2. **Payment arriving for a cancelled appointment.** An admin cancels while the customer is on the pay page, and the browser confirmation then succeeds.
   - Money is taken but the sync ignores it, so nobody would ever know.
   - Ruling, deviating from the spec's call that `needs_attention` is no longer set: record `payment_status`, `paid_at` and `needs_attention = 1` without changing the status, so an admin can refund.
   - Task 2 owns the test.
3. **Paying on or after the visit date.** The old flow refused `date_passed`. The spec says a booked appointment can be paid before or after its date.
   - Task 3 tests that `prepareCardConfirmation` allows a past-date booked appointment.
   - Task 4 tests that My appointments shows Pay for it.
4. **Unknown named parameters in `node:sqlite`.** Removing `:now` from the occupancy SQL while still binding `now` throws at runtime, not at type-check time. Task 2's availability tests run the real SQL.
5. **Paying a booked appointment twice from two tabs.**
   - Both tabs must get the same PaymentIntent.
   - After the first payment succeeds, the second tab's prepare must return `alreadyPaid`.
   - Task 3 tests this.

---

### Task 1: Schema and migration

**Files:**
- Modify: `lib/db.ts`
- Test: `tests/db-migration.test.ts` (new)

**Interfaces:**
- Produces: the schema `CHECK (status IN ('booked', 'confirmed', 'completed', 'cancelled'))`. `migrate(db)` is still called by `createDb`, and nothing new is exported.

- [ ] **Step 1: Write the failing tests.** Use a temporary file path under `os.tmpdir()`, and build the legacy table with the old `CREATE TABLE` (status `CHECK` listing `pending_payment`) before calling `createDb`.
  - `fresh database accepts booked and rejects pending_payment`: insert a `booked` row and it succeeds. Insert a `pending_payment` row and it throws.
  - `legacy pending rows become booked or cancelled`:
    - A `pending_payment` row with a future `hold_expires_at` becomes `booked`.
    - A row with a past hold and a `stripe_payment_intent_id` becomes `booked`.
    - A row with a past hold and no PaymentIntent becomes `cancelled`.
    - A `confirmed` row stays `confirmed`.
    - All IDs and amounts are unchanged.
  - `migration keeps indexes and foreign keys`: `appointments_slot` and `appointments_customer` exist afterwards, `PRAGMA foreign_keys` returns 1, and `PRAGMA foreign_key_check` returns no rows.
  - `migration is idempotent`: closing and reopening with `createDb` leaves the same rows, and the table SQL no longer contains `pending_payment`.
- [ ] **Step 2: Run the tests.** `npx vitest run tests/db-migration.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Move the appointments `CREATE TABLE` body into one constant, used by both `SCHEMA` and the rebuild.
  - In `migrate()`, after the existing `payment_key` step, check whether `sqlite_master.sql` for `appointments` contains `pending_payment`. If it does:
    1. `PRAGMA foreign_keys = OFF`. This has to run outside a transaction.
    2. In a transaction: create `appointments_new`, copy every column with a `CASE` mapping the status (compare `hold_expires_at` against the current ISO time, passed as a parameter), drop the old table, rename the new one, and recreate both indexes.
    3. `PRAGMA foreign_keys = ON`.
- [ ] **Step 4: Run the tests and type-check.** `npx vitest run tests/db-migration.test.ts && npx tsc --noEmit`. Expected: PASS. Other suites may fail until Task 2.
- [ ] **Step 5: Commit.** `feat: booked status schema and legacy migration`

### Task 2: Booking and payment domain

**Files:**
- Modify: `lib/appointments.ts`, `lib/availability.ts`, `app/(site)/book/actions.ts` (the import rename only)
- Test: rewrite the hold, expiry and abandonment cases in `tests/appointments.test.ts`, `tests/availability.test.ts` and `tests/review-fixes.test.ts`. Keep every other case.

**Interfaces:**
- Produces:
  - `createBooking(db, input: BookingInput, now): { ok: true; appointment } | { ok: false; reason: BookingFailure }`. It replaces `createPendingAppointment`, inserts `booked`, and leaves `hold_expires_at` NULL.
  - `AppointmentStatus = "booked" | "confirmed" | "completed" | "cancelled"`.
  - `applyPaymentIntentStatus(db, update, now): Appointment`, with the same signature.
  - `setAppointmentStatus`, with the same signature.
  - `SlotQuery = { date; slot; excludeAppointmentId? }`. `now` is removed, and so is the `now` argument of `getAvailability`. Update the callers that `tsc` reports.
- Removes: `HOLD_MINUTES`, `refreshHold`, `isHoldExpired`, `isAbandoned`. The abandoned-hold clause in `listAppointmentsForAdmin` goes too, and so does its `now` parameter if nothing else uses it.

- [ ] **Step 1: Write the failing tests.**
  - `booking is confirmed immediately and keeps its slot`: after `createBooking`, the status is `booked` and a technician is set. Three days later, `getAvailability` still shows the slot taken for that technician's only service.
  - `cancelling a booking frees the slot`.
  - `payment moves booked to paid once`: `succeeded` sets `confirmed` and `paid_at`. A second `succeeded` changes nothing.
  - `failed payment keeps the booking`: `requires_payment_method` with an error keeps `booked` and records `last_payment_error`.
  - `payment for a cancelled booking is flagged, not lost`: `succeeded` on a `cancelled` appointment keeps `cancelled`, but sets `payment_status = 'succeeded'`, `paid_at` and `needs_attention = 1`.
  - `cannot complete an unpaid booking`: `setAppointmentStatus(id, "completed")` on `booked` returns false. `cancelled` from `booked` returns true.
  - Keep the existing test that ignores a PaymentIntent the appointment doesn't own.
- [ ] **Step 2: Run them.** `npx vitest run tests/appointments.test.ts tests/availability.test.ts tests/review-fixes.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `OCCUPYING` becomes `a.status IN ('booked', 'confirmed', 'completed')`, with no `:now` binding (see Review Focus 4).
  - In `applyPaymentIntentStatus`:
    - `booked` plus `succeeded` sets `confirmed`.
    - `cancelled` plus `succeeded` records the payment and sets `needs_attention = 1`.
    - Otherwise it records `payment_status` and the error, as now.
    - The double-booking check is removed.
- [ ] **Step 4: Run the tests.** `npx vitest run tests/appointments.test.ts tests/availability.test.ts tests/review-fixes.test.ts tests/db-migration.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit.** `feat: bookings confirm the slot without payment`

### Task 3: Status display and the Stripe pay step

**Files:**
- Modify: `lib/status.ts`, `lib/stripe/confirm.ts`
- Test: `tests/status.test.ts`, `tests/confirm-payment.test.ts`, `tests/webhook.test.ts`, `tests/webhook-route.test.ts`, `tests/stripe-payments.test.ts`. Update the fixtures from `pending_payment` to `booked`.

**Interfaces:**
- Produces:
  - `appointmentStatus(appt): StatusDisplay`. The `now` parameter is removed. The labels come from Global Constraints.
  - `customerAppointmentList(appts, today)`. The `now` parameter is removed, and so is the abandoned filter.
  - `ConfirmationState = "paid" | "booked" | "processing" | "cancelled"`. A `booked` appointment that isn't processing is `"booked"`.
  - `prepareCardConfirmation(stripe, db, opts, now): PrepareResult`, with the same signature.
- Consumes: from Task 2, `AppointmentStatus` and the removal of `refreshHold`.

- [ ] **Step 1: Write the failing tests.**
  - `booked shows Booked · Unpaid`, and `confirmed shows Paid`.
  - `unpaid booking confirmation state is booked`.
  - `prepare allows paying a booked appointment after its date`: a `booked` appointment dated yesterday returns `{ ok: true }`.
  - `prepare refuses a cancelled appointment`: it returns `ok: false`, and no Stripe update is called.
  - `second tab sees already paid`: if the existing PaymentIntent reports `succeeded`, prepare returns `alreadyPaid` and the appointment becomes `confirmed`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - In `prepareCardConfirmation`:
    - Require `status === "booked"`.
    - A `cancelled` appointment returns `{ ok: false, error: "This appointment was cancelled." }`.
    - `confirmed` or `completed` returns `ALREADY_PAID`.
    - Remove the hold refresh and the date check. Keep the already-succeeded sync, the saved-card ownership check and `setSaveCard`.
- [ ] **Step 4: Run the tests and type-check.** `npm test && npx tsc --noEmit`. Expected: the `lib/` and test layers pass. `tsc` may still flag pages until Task 4.
- [ ] **Step 5: Commit.** `feat: booked status labels and pay-later confirmation`

### Task 4: Pages, copy and docs

**Files:**
- Modify:
  - `app/(site)/book/actions.ts`: redirect to `/book/{id}/confirmation`.
  - `components/booking/DetailsStep.tsx`: the button label.
  - `app/(site)/book/[appointmentId]/confirmation/page.tsx`:
    - Add the booked banner, `status="info"`, with the **Pay now** button pointing at `/book/{id}/pay`.
    - Only sync from Stripe when the status is `booked` and a PaymentIntent exists.
    - Keep the warning banner for a booked appointment that has a `lastPaymentError`.
  - `app/(site)/book/[appointmentId]/pay/page.tsx`: redirect when the status isn't `booked`.
  - `app/(site)/appointments/page.tsx`: `payHref` is set for every `booked` appointment.
  - `app/admin/page.tsx`: `STATUSES` and `isOpen`.
  - `components/admin/AppointmentFilters.tsx`: `{ value: "booked", label: "Booked" }`.
  - `lib/marketing-content.ts`: `STEPS[0].body`.
  - `docs/stripe-integration.md` (the Payment flow section) and `README.md`, wherever they describe holds or charging at booking.
- Test: `tests/booking-steps-ui.test.ts`, `tests/marketing-content.test.ts`, and a new `tests/pay-later-pages.test.ts` for the pure helpers.

- [ ] **Step 1: Write the failing tests.**
  - `details step books instead of paying`: the DetailsStep markup contains `Book appointment` and not `Continue to payment`.
  - `how it works says pay before your visit`: `STEPS[0].body` equals the copy in Global Constraints.
  - `pay link for every booked appointment`: extract the row mapping in `app/(site)/appointments/page.tsx` into a helper, `appointmentRows(appts, today)` in `lib/status.ts`. A `booked` appointment dated yesterday has a `payHref`. `confirmed` and `cancelled` don't.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement the files above.**
- [ ] **Step 4: Verify.**
  - `npm test && npx tsc --noEmit && npm run lint`. Expected: all green.
  - `npm run build`. Expected: success.
  - `npx astryx doctor --built .next`. Expected: 0 failures.
  - Run `DATABASE_PATH=/tmp/pixgen/book-pay.db npx next start -p 3100` and sign in with a session from `/tmp/pixgen/mkuser.mts`. Insert one `booked` appointment for that user directly in the throwaway DB.
    - `/appointments` contains `Booked · Unpaid` and a link to `/book/{id}/pay`.
    - `/book/{id}/confirmation` contains `You're booked` and `Pay now`.
    - `/book/{id}/pay` returns 200.
  - Copy `data/` to `/tmp/pixgen/legacy-copy.db` (read-only use of the user's DB), open the copy with `createDb`, and confirm that no `pending_payment` rows remain and the row count is unchanged.
- [ ] **Step 5: Commit.** `feat: book now, pay later from My appointments`
