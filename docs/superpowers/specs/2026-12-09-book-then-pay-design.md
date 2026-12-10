# Book first, pay later: design

## Intent

Today, booking and paying are one step. The wizard creates a `pending_payment` appointment that holds the slot for 30 minutes, then sends the customer to the pay page. If they don't pay in time, the booking lapses.

That isn't how tree care works. Customers have the bargaining power, and nobody prepays for an expensive job. The user wants scheduling and payment as two separate steps:

- **Booking confirms the slot straight away.** No payment is needed to keep it.
- **Payment comes later,** from **My appointments**.

The industry norm is to pay after the work is done. For the demo, customers can also pay before the visit, so nobody has to wait for an appointment date before a payment can be shown.

## Goals

- **Add a `booked` status.** It means the slot is confirmed and the appointment is unpaid. Creating an appointment sets it directly.
- **No more holds.** A `booked` appointment occupies its slot and technician until it's cancelled. There's no 30-minute hold, and nothing expires or gets abandoned.
- **The wizard's last step books the appointment.** The button reads **Book appointment**. It goes to the appointment's confirmation page, which says "You're booked" and offers **Pay now** and **View my appointments**.
- **Customers can pay any `booked` appointment from My appointments,** before or after its date. The existing pay page, PaymentIntent, Card Element and saved cards don't change.
- **A successful payment changes `booked` to `confirmed`.** The UI shows `confirmed` as "Paid".
- **The labels customers and admins see:**

  | Status | Label |
  | :-- | :-- |
  | `booked` | **Booked · Unpaid** |
  | `confirmed` | **Paid** |
  | `completed` | **Completed** |
  | `cancelled` | **Cancelled** |

  The admin filter lists "Booked" instead of "Pending payment".

## Non-goals

- Payment deadlines, reminders or automatic cancellation of unpaid bookings.
- Invoicing, or authorize-now-capture-later (`capture_method=manual`).
- Customer self-cancellation.
- Refunds.
- Changes to the Stripe calls, the API version or the Card Element.
- Updating the Google Doc integration guide. The user has been editing it by hand, so I'll offer the guide changes separately.

## Constraints

- **The repo rules still apply:** `AGENTS.md`, Astryx-first, no raw `div` or `span`, tokens only, and `npx astryx doctor` passes.
- **Server-side pricing doesn't change:** the 25% weekend premium and integer cents.
- **The PaymentIntent idempotency key doesn't change.**
- **The payment sync stays idempotent.** Only `booked` moves to `confirmed`, only once, and nothing moves backwards.
- **Existing databases must keep working,** including the user's `data/` DB.
  - SQLite can't change a `CHECK` constraint in place, so `migrate()` rebuilds the `appointments` table when its constraint still lists `pending_payment`.
  - In the same transaction it converts existing rows:
    - A `pending_payment` row that still has a live hold, or that has a PaymentIntent, becomes `booked`.
    - A `pending_payment` row whose hold expired with no PaymentIntent becomes `cancelled`, since that booking was abandoned and its slot was already given away.
- **Test-mode Stripe keys only.** Port 3000 and the user's `data/` DB aren't touched while I'm building. Verification uses a throwaway DB on port 3100.

## Approaches

| | What it means | Outcome |
| :-- | :-- | :-- |
| **1** | Keep `pending_payment` and stretch the hold to a payment deadline. | Proposed first. Dropped once the user said slots must not depend on payment at all. |
| **2** | Add a real `booked` status, confirmed at creation. | **Chosen by the user.** |

## What changes

- **`lib/db.ts`.** The schema's `CHECK` lists `booked`, `confirmed`, `completed` and `cancelled`. `migrate()` gains the table rebuild and row conversion above.
- **`lib/appointments.ts`.**
  - `createPendingAppointment` becomes `createBooking`. It inserts `booked` with no hold.
  - `refreshHold`, `isHoldExpired`, `isAbandoned` and `HOLD_MINUTES` are removed.
  - `applyPaymentIntentStatus` moves `booked` to `confirmed`.
  - Cancelling is allowed from `booked` or `confirmed`. Completing still needs `confirmed`.
- **`lib/availability.ts`.** A slot is occupied by `booked`, `confirmed` or `completed`.
- **`lib/stripe/confirm.ts`.** The pay step requires `booked`, and no longer re-checks or refreshes a hold. It still:
  - records an earlier success that was never recorded
  - checks that a chosen saved card belongs to the customer
  - sets or clears `setup_future_usage`
- **`app/(site)/book/actions.ts`.** Redirects to the confirmation page instead of the pay page.
- **Pay page, confirmation page and My appointments:**
  - They key off `booked` instead of `pending_payment`.
  - The confirmation page gets an unpaid "You're booked" state.
  - The Pay link shows for every `booked` appointment.
- **`lib/status.ts`, the admin page and its filters.** The new labels and filter values.
- **Wizard copy.** The submit button reads **Book appointment**. The "You're charged when you book" line in `STEPS` (`lib/marketing-content.ts`) is reworded to "Pay online any time before your visit".
- **Docs.** `docs/stripe-integration.md` describes the new flow.
- **Tests.** The tests for holds, expiry and abandonment are rewritten for `booked`, and new tests cover the migration.

## Builder's calls

These are my calls. The user can override any of them.

- **A paid appointment keeps the `confirmed` value in the database** and is shown as "Paid". Renaming it would touch more code for no visible gain.
- **Completing needs payment first.** An admin can only mark a paid appointment completed. This matches pay-before-the-visit for the demo, and keeps "Completed" from also meaning "unpaid".
- **The `needs_attention` double-booking flag stays in the schema,** but no code sets it any more. Slots are never released before payment, so a late payment can't double-book.
- **`hold_expires_at` stays as an unused column,** so the rebuild doesn't drop data.
