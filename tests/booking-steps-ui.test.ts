import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DateTimeStep, TIMES_OFFSET } from "@/components/booking/DateTimeStep";
import { DetailsStep } from "@/components/booking/DetailsStep";
import { ServiceStep } from "@/components/booking/ServiceStep";
import type { Service } from "@/lib/services";

const SERVICES: Service[] = [
  { id: 1, name: "Tree Trimming", description: "Crown thinning.", priceCents: 35000, durationMinutes: 120, active: true },
  { id: 2, name: "Stump Grinding", description: "Grind stumps.", priceCents: 25000, durationMinutes: 120, active: true },
];
const noop = () => {};
const ADDRESS = { line1: "", line2: "", city: "", state: "", zip: "" };

const service = (serviceId: number | null) =>
  renderToStaticMarkup(createElement(ServiceStep, { services: SERVICES, serviceId, onChoose: noop }));
const dateTime = () =>
  renderToStaticMarkup(
    createElement(DateTimeStep, { minDate: "2026-12-09", date: null, slot: null, slots: [], loading: false, onDate: noop, onSlot: noop, onBack: noop }),
  );
const details = (fieldError?: { field: "zip"; message: string }) =>
  renderToStaticMarkup(
    createElement(DetailsStep, {
      values: ADDRESS,
      onChange: noop,
      notes: "",
      onNotes: noop,
      fieldError,
      error: fieldError?.message,
      pending: false,
      canSubmit: false,
      onBack: noop,
    }),
  );

describe("booking wizard steps (UI)", () => {
  it("selected service shows a check", () => {
    expect(service(1).match(/✓ Selected/g)).toHaveLength(1);
    expect(service(null)).not.toContain("✓ Selected");
  });

  it("times line up with the dates", () => {
    expect(TIMES_OFFSET).toContain("calc(");
    expect(dateTime()).toContain("padding-block-start:calc(");
  });

  it("address fields autofill", () => {
    const out = details();
    for (const token of ["address-line1", "address-line2", "address-level2", "address-level1", "postal-code"]) {
      expect(out, token).toMatch(new RegExp(`autocomplete="${token}"`, "i"));
    }
  });

  it("field error is shown on its field", () => {
    expect(details({ field: "zip", message: "Enter a 5-digit ZIP code, like 97201." })).toContain("Enter a 5-digit ZIP code, like 97201.");
  });

  it("step headings take focus", () => {
    for (const out of [service(null), dateTime(), details()]) expect(out).toMatch(/<h2[^>]*tabindex="-1"/);
  });
});

// Book first, pay later: the wizard's last step books, it doesn't take payment.
it("details step books instead of paying", () => {
  const out = details();
  expect(out).toContain("Book appointment");
  expect(out).not.toContain("Continue to payment");
});
