# Booking wizard: design

## Intent

`/book` is one long stacked form, and it's hard to read. The selected service barely stands out, the time list doesn't line up with the calendar dates, and the page is plain. The user wants it to feel like a modern booking app: one step at a time, sliding forward as soon as a choice is made.

## Goals

- **Three steps, one at a time.** The steps are **Service**, **Date & time** and **Details & pay**, with an Astryx `Stepper` progress bar above them.
  - Choosing a service slides on to Date & time.
  - Choosing a time slides on to Details & pay.
  - **Back** slides back. Completed steps in the stepper can be clicked to jump back.
- **The slide:**
  - The new step enters from the right when moving forward, and from the left when going back.
  - It uses Astryx motion tokens.
  - With "reduce motion" on, the step changes without any movement.
  - Focus moves to the new step's heading.
- **Selected service:**
  - A clearly different background (a light canopy-green fill), a thicker green border, and a ✓ in the corner.
  - This is done through a `selectable-card` `selected` override in the Arbor Forge theme, so it applies everywhere selectable cards are used.
- **Date & time layout:**
  - The time slots sit beside the calendar, with their top lined up with the first row of dates rather than the month heading.
  - They use two columns, so the list is about as tall as the calendar.
  - On narrow screens, the times go below the calendar.
- **Details & pay:**
  - Structured address fields with browser autofill tags: street (`address-line1`), apt/unit (optional, `address-line2`), city (`address-level2`), state (`address-level1`) and ZIP (`postal-code`).
  - Then the notes, the summary and price, and **Continue to payment**.
- **Summary:** a compact line that travels with every step, showing the chosen service, date and time and the price, including the weekend premium.
- **Background:**
  - Faint, light conifer and maple outlines at the page edges, drawn as inline SVG art.
  - They're decorative, hidden from screen readers, and placed behind the content.
  - They're low contrast, so all text keeps 4.5:1.

## Non-goals

- Stripe.js or the Address Element on the booking step. A Stripe Address Element with autocomplete stays a possible workshop exercise.
- Changes to the pay page or the confirmation page.

## Constraints

- Same rules as before:
  - `AGENTS.md` and Astryx-first, with no raw `<div>` or `<span>`.
  - Tokens in UI code. Art hex values only in SVG.
  - `npx astryx doctor` must pass.
- Booking behaviour is unchanged:
  - The server-side checks.
  - The 30-minute hold.
  - The weekend premium.
  - The slot reload after a failed booking.
- The appointment's `address` column stays a single string. The structured fields are joined into one formatted line ("123 Elm St, Apt 4, Portland, OR 97201"), so admin views, the pay page and existing appointments keep working without a migration.
- Server validation:
  - street, city, state and ZIP are required.
  - The ZIP must be 5 digits or ZIP+4.
  - The state must be a 2-letter US code.

## Approaches

The user picked **A, a one-step-at-a-time wizard**. The alternative, **B**, was a single long page that scrolls down to the next step and collapses finished steps.

## Builder's calls

These were proposed to the user and not objected to:

- The green fill, border and ✓ for the selected service.
- Two columns of times.
- The tree outlines at the page edges.
- Structured address fields, joined into the existing column.
