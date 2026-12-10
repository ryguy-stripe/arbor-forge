# Booking Wizard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `/book` into a three-step wizard (Service → Date & time → Details & pay) that slides forward as each choice is made. Also: a clearly highlighted selected service, times lined up with the calendar's dates, structured address fields, and a faint tree backdrop.

**Architecture:**
- **Pure logic in `lib/`,** with tests:
  - the address parts and their validation
  - the step state machine
  - the slide keyframes
- **The wizard** (`components/booking/BookingWizard.tsx`) owns state and the server actions.
- **Each step** is a props-only component, so it can be rendered in tests without the server actions.
- **The slide** uses the Web Animations API (`element.animate`) with Astryx motion tokens read from CSS, and is skipped for reduced motion. No CSS files and no StyleX.
- **The address** is validated on the server, then joined into the existing single `address` column. There's no migration.

**Tech Stack:** Next.js 16, React 19, Astryx 0.7.6 (`Stepper`/`Step`, `SelectableCard`, `Calendar`, `ToggleButtonGroup`, `FormLayout`, `TextInput`, `Select` if present), Vitest (node).

**Spec:** `docs/superpowers/specs/2026-12-08-booking-wizard-design.md`

## Global Constraints

- **`AGENTS.md`:**
  - No raw `<div>` or `<span>`.
  - Tokens in UI code (`var(--spacing-*)`, `var(--size-*)`, `var(--duration-*)`, `var(--ease-*)`).
  - Art hex values only inside SVG.
  - `npx astryx doctor --built .next` must report 0 failures.
  - Read `npx astryx component <Name>` before using a component.
- **Booking rules don't change:** `createPendingAppointment`, the 30-minute hold, the weekend premium and the slot reload after a failed booking all behave as before. `lib/stripe/`, the pay page and the confirmation page aren't touched.
- **Address rules:**
  - Required: street, city, state and ZIP. Apt/unit is optional.
  - ZIP matches `^\d{5}(-\d{4})?$`.
  - State is a 2-letter US code (the 50 states plus DC).
  - The stored format is `"{line1}[, {line2}], {city}, {STATE} {zip}"`.
- **Reduced motion:** under `prefers-reduced-motion: reduce`, nothing animates. After every step change, focus moves to the new step's heading.

## Review Focus

- **Going back keeps earlier choices.** Back or a stepper click returns to a step with its selection still shown. Changing the service or date there clears the chosen time, as today. Task 3 owns the reducer test.
- **A slot taken between steps:** the booking fails with "That time was just taken". The wizard must return to Date & time with fresh slots and show the error there, not on a step where it can't be fixed. Task 4 checks this in the reducer and the wizard.
- **Keyboard and screen readers:**
  - Focus moves to the new step's heading on every change.
  - The stepper is an ordered list.
  - The backdrop is `aria-hidden` and never takes focus.
  - Task 4 and Task 5 have the tests.
- **Narrow screens:** the times stack below the calendar, and the slide doesn't add a horizontal scrollbar. The step container clips overflow during the animation (Task 3).
- **Address autofill:** each field has the right `autoComplete` token, so browsers fill them in. Task 1 holds the token list, and Task 4 renders it.

---

### Task 1: Address parts and validation

**Files:**
- Create: `lib/address.ts`
- Modify: `app/(site)/book/actions.ts`
  - Read `line1`, `line2`, `city`, `state` and `zip` from the form, and validate them.
  - On failure, return `{ error, field }`.
  - On success, pass `formatAddress(parts)` as `address`.
  - `BookingState` becomes `{ error?: string; field?: AddressField; step?: StepId }`. `StepId` comes from Task 3, so declare it in `lib/booking-steps.ts` now as `export type StepId = "service" | "datetime" | "details"`.
  - A `slot_unavailable` failure returns `step: "datetime"`.
- Test: `tests/address.test.ts`

**Interfaces:**
- Produces from `lib/address.ts`:
  - `type AddressParts = { line1: string; line2: string; city: string; state: string; zip: string }`
  - `type AddressField = keyof AddressParts`
  - `US_STATES: readonly string[]`: the 50 states plus DC.
  - `ADDRESS_FIELDS: { field: AddressField; label: string; autoComplete: string; optional?: true }[]`. In order:
    - line1, "Street address", `address-line1`
    - line2, "Apt, suite or unit", `address-line2`, optional
    - city, "City", `address-level2`
    - state, "State", `address-level1`
    - zip, "ZIP code", `postal-code`
  - `validateAddress(parts: AddressParts): { ok: true; formatted: string } | { ok: false; field: AddressField; message: string }`
    - Trim every part and upper-case the state.
    - The first failing field in `ADDRESS_FIELDS` order wins.
  - `formatAddress(parts: AddressParts): string`

- [ ] **Step 1: Write the failing tests.**
  - `formats a full address`: "123 Elm St", "Apt 4", "Portland", "or", "97201" gives `"123 Elm St, Apt 4, Portland, OR 97201"`.
  - `unit is optional`: there's no ", ," in the output.
  - `street, city, state and zip are required`: each one blank gives that `field`.
  - `zip must be 5 digits or ZIP+4`: "9720" and "97201-12" fail, "97201-1234" passes.
  - `state must be a US code`: "XX" fails, "dc" passes.
  - `autofill tokens`: `ADDRESS_FIELDS.map(f => f.autoComplete)` equals the five tokens above, in order.
- [ ] **Step 2: Run the tests.** `npx vitest run tests/address.test.ts`. Expected: FAIL, because the module doesn't exist.
- [ ] **Step 3: Implement `lib/address.ts`, the `StepId` type and the action changes.**
- [ ] **Step 4: Run the tests and checks.** `npx vitest run tests/address.test.ts && npx tsc --noEmit`. Expected: PASS and clean. `BookingForm` still compiles, because it's replaced in Task 4. Until then, keep it sending `address`: the action accepts the legacy `address` field when `line1` is absent.
- [ ] **Step 5: Commit.** `feat: structured, validated booking address`

### Task 2: A clearly highlighted selected service

**Files:**
- Modify:
  - `themes/arbor-forge/arborForgeTheme.ts`. Add a `"selectable-card"` override, `"selected:true"` (check the exact state key in the SelectableCard theming docs): `backgroundColor: SELECTED_FILL` (`#E3EDDF`, a light canopy green), `borderColor: CANOPY_TEXT`, `borderWidth: "2px"`, `borderStyle: "solid"`. Export `SELECTED_FILL`.
  - Rebuild with `npm run theme:build`.
- Test: `tests/brand.test.ts`

- [ ] **Step 1: Write the failing test.** `selected service fill keeps text readable`:
  - `SELECTED_FILL` isn't the page canvas (`#F1F2EE`).
  - `contrast("#111613", SELECTED_FILL)` and `contrast("#3E4540", SELECTED_FILL)` are both at least 4.5.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement, then rebuild the themes.** Confirm `themes/arbor-forge/arbor-forge.css` contains a `.astryx-selectable-card[data-selected` rule with `#E3EDDF`.
- [ ] **Step 4: Run the tests and lint.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat: clearer selected service card`

### Task 3: Step state and the slide

**Files:**
- Create:
  - `lib/booking-steps.ts`, extending Task 1's `StepId`.
  - `components/booking/useSlideIn.ts`
- Test: `tests/booking-steps.test.ts`

**Interfaces:**
- Produces from `lib/booking-steps.ts`:
  - `STEPS: { id: StepId; label: string }[]`: Service, Date & time, Details & pay.
  - `type WizardState = { step: StepId; direction: 1 | -1; serviceId: number | null; date: string | null; slot: string | null }`
  - `type WizardAction = { type: "chooseService"; id: number } | { type: "chooseDate"; date: string } | { type: "chooseSlot"; slot: string } | { type: "back" } | { type: "goTo"; step: StepId } | { type: "slotTaken" }`
  - `wizardReducer(state, action): WizardState`
    - `chooseService`: sets the service, clears the slot when it changed, and moves to `datetime` with direction 1.
    - `chooseDate`: sets the date, clears the slot, and stays on the step.
    - `chooseSlot`: sets the slot and moves to `details` with direction 1.
    - `back`: the previous step, direction −1. It's a no-op on the first step.
    - `goTo`: only to a step at or before the furthest reachable one (`service` always; `datetime` needs a service; `details` needs a slot). The direction comes from the index order.
    - `slotTaken`: clears the slot and moves to `datetime`, direction −1.
  - `slideKeyframes(direction: 1 | -1): Keyframe[]`: `[{ opacity: 0, transform: "translateX(calc(var(--spacing-10) * D))" }, { opacity: 1, transform: "none" }]`, where D is the direction. If `var()` inside a keyframe transform is rejected at runtime, compute the pixel value from `getComputedStyle` instead.
- Produces from `components/booking/useSlideIn.ts`:
  - `useSlideIn(ref: RefObject<HTMLElement | null>, key: string, direction: 1 | -1): void`
    - In a layout effect, whenever `key` changes after the first render, call `ref.current.animate(slideKeyframes(direction), { duration, easing: "var(--ease-entrance)" })`, unless reduced motion is on.
    - `duration` is read from `getComputedStyle(document.documentElement).getPropertyValue("--duration-medium")`. Fall back to 250 ms.
    - Also focus the first `h2` inside `ref.current`, which needs `tabIndex={-1}` on the step headings.

- [ ] **Step 1: Write the failing tests** for the reducer and `slideKeyframes`.
  - `service advances to date and time`.
  - `slot advances to details`.
  - `changing service clears the time`.
  - `choosing the same service keeps the time`.
  - `back goes one step back and keeps choices`.
  - `cannot jump ahead of what is chosen`.
  - `slot taken returns to date and time without a time`.
  - `keyframes slide in from the side of travel`: the direction sign appears in the first frame's transform, and the last frame is `none`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement both files.**
- [ ] **Step 4: Run the tests.** Expected: PASS. `tsc` and lint are clean.
- [ ] **Step 5: Commit.** `feat: booking wizard state and slide transition`

### Task 4: The wizard UI

**Files:**
- Create in `components/booking/`. Each step is props-only, and step headings are `Heading level={2}` with `tabIndex={-1}`.
  - **`ServiceStep.tsx` (`{ services, serviceId, onChoose }`):** the current service grid, with a "✓ Selected" `Text color="accent" weight="bold"` on the chosen card.
  - **`DateTimeStep.tsx` (`{ minDate, date, slot, slots, loading, hasService, error, onDate, onSlot, onBack }`):**
    - An `HStack wrap="wrap" vAlign="start"`, with `Calendar` on one side and a times `VStack` on the other.
    - The times column's top offset is `TIMES_OFFSET`, exported from this file. It's `calc(var(--spacing-3) + var(--size-element-md) + var(--spacing-2) + var(--size-element-md) + var(--spacing-1))`, which is the calendar's padding, header row, header gap and weekday row (see `node_modules/@astryxdesign/core/src/Calendar/styles.ts`). Confirm the header's nav buttons use `--size-element-md` in `Calendar.tsx`, and adjust if not.
    - The slots are a `ToggleButtonGroup` in a `Grid columns={2} gap={2}`, or vertical if the group can't wrap a Grid. The weekend note sits under them.
  - **`DetailsStep.tsx` (`{ values, onChange, notes, onNotes, fieldError, error, summary, pending, canSubmit, onBack }`):**
    - `FormLayout` with one `TextInput` per `ADDRESS_FIELDS` entry, in this layout: line1 full width; line2; then city, state and ZIP in one `HStack wrap`. Use `Select` for the state with `US_STATES` if Astryx has one, otherwise a `TextInput` with `maxLength={2}`.
    - Each input gets its `autoComplete` token and the field's error message.
    - Then the notes, a `Banner` for `error`, and **Continue to payment** as a `type="submit"` button.
  - **`BookingSummary.tsx` (`{ service, date, slotLabel, price }`):** one compact `Card` line, "Tree Trimming · Sat 12 Dec · 10 AM–12 PM · $437.50 (incl. weekend +25%)", shown above every step once a service is chosen.
  - **`BookingWizard.tsx`** replaces `components/BookingForm.tsx` and owns everything:
    - `useReducer(wizardReducer)`, the slot loading (as now), `useActionState(createBooking)` and the address state.
    - A `Stepper activeStep onStepClick` dispatching `goTo`.
    - It renders only the current step, inside a `VStack ref` with `style={{ overflow: "clip" }}`, and calls `useSlideIn`.
    - On an action result with `step: "datetime"`, it dispatches `slotTaken` and reloads the slots.
- Modify: `app/(site)/book/page.tsx`. Render `BookingWizard`.
- Delete: `components/BookingForm.tsx`.
- Test: `tests/booking-steps-ui.test.ts`, using `renderToStaticMarkup` on the props-only steps.

- [ ] **Step 1: Write the failing tests.**
  - `selected service shows a check`: ServiceStep with `serviceId` set contains "✓ Selected" once.
  - `times line up with the dates`: DateTimeStep markup contains `TIMES_OFFSET`'s `calc(` padding.
  - `address fields autofill`: DetailsStep markup contains `autocomplete="address-line1"`, `address-line2`, `address-level2`, `address-level1` and `postal-code`.
  - `field error is shown on its field`: DetailsStep with `fieldError={{ field: "zip", message: "Enter a 5-digit ZIP code." }}` contains that message.
  - `step headings take focus`: each step's markup has an `<h2` with `tabindex="-1"`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement the components, the page change and the deletion.**
- [ ] **Step 4: Run `npm test && npx tsc --noEmit && npm run lint`.** Expected: all green.
- [ ] **Step 5: Commit.** `feat: three-step booking wizard`

### Task 5: Tree backdrop and verification

**Files:**
- Create: `components/booking/TreeBackdrop.tsx`
  - An `<svg aria-hidden="true" focusable="false">` sized to fill its frame, holding faint conifer and maple outlines at the left and right edges.
  - Fills `#E1E6DC` and `#D6DDD0`, strokes `#C9D2C2`. These are very light on the `#F1F2EE` canvas.
  - It's wrapped in a `VStack` with `style={{ position: "absolute", inset: 0, zIndex: -1, pointerEvents: "none" }}`.
- Modify: `app/(site)/book/page.tsx`. Make the page `Section` a positioned frame (`VStack style={{ position: "relative", isolation: "isolate" }}`) containing `<TreeBackdrop />` and the content.
- Modify: `README.md`'s code map. Add `components/booking/`, `lib/address.ts` and `lib/booking-steps.ts`, and remove `components/BookingForm.tsx`. Update `docs/stripe-integration.md` if it names `BookingForm`.
- Test: `tests/tree-backdrop.test.ts`

- [ ] **Step 1: Write the failing tests.**
  - `backdrop is hidden from assistive tech`: the markup has `aria-hidden="true"` and no `role="img"`.
  - `backdrop is faint`: every `fill=` and `stroke=` hex in the markup has a contrast below 1.3 against `#F1F2EE`, using the `contrast` helper copied from `brand.test.ts`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement it and update the docs.**
- [ ] **Step 4: Build and check.**
  - `npm run build`. Expected: success.
  - `npx next start -p 3100`, then `curl -s -o /dev/null -w '%{http_code} %{redirect_url}' localhost:3100/book`. Expected: 307 to `/login`.
  - For a signed-in render, sign up a throwaway test customer with curl against `/signup`, or reuse the session cookie from a `/login` POST. Then confirm the `/book` HTML contains the stepper ("Service", "Date & time", "Details & pay") and the service cards. If signing in by curl isn't practical, record that, and rely on the Task 4 render tests.
  - Run `npx astryx doctor --built .next`. Expected: 0 failures.
- [ ] **Step 5: Run `npm test && npm run lint`.** Expected: all green.
- [ ] **Step 6: Commit.** `feat: tree backdrop on the booking page`
