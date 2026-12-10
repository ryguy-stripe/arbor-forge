import { describe, expect, it } from "vitest";
import { INITIAL_WIZARD, slideKeyframes, wizardReducer, type WizardState } from "@/lib/booking-steps";

const run = (...actions: Parameters<typeof wizardReducer>[1][]) => actions.reduce(wizardReducer, INITIAL_WIZARD);

describe("booking wizard steps", () => {
  it("service advances to date and time", () => {
    expect(run({ type: "chooseService", id: 1 })).toMatchObject({ step: "datetime", direction: 1, serviceId: 1 });
  });

  it("slot advances to details", () => {
    const s = run({ type: "chooseService", id: 1 }, { type: "chooseDate", date: "2026-12-12" }, { type: "chooseSlot", slot: "10" });
    expect(s).toMatchObject({ step: "details", direction: 1, slot: "10" });
  });

  it("changing service clears the time", () => {
    const s = run(
      { type: "chooseService", id: 1 },
      { type: "chooseDate", date: "2026-12-12" },
      { type: "chooseSlot", slot: "10" },
      { type: "goTo", step: "service" },
      { type: "chooseService", id: 2 },
    );
    expect(s).toMatchObject({ serviceId: 2, date: "2026-12-12", slot: null, step: "datetime" });
  });

  it("choosing the same service keeps the time", () => {
    const s = run(
      { type: "chooseService", id: 1 },
      { type: "chooseDate", date: "2026-12-12" },
      { type: "chooseSlot", slot: "10" },
      { type: "goTo", step: "service" },
      { type: "chooseService", id: 1 },
    );
    expect(s.slot).toBe("10");
  });

  it("changing the date clears the time and stays on the step", () => {
    const s = run({ type: "chooseService", id: 1 }, { type: "chooseDate", date: "2026-12-12" }, { type: "chooseSlot", slot: "10" }, { type: "back" }, { type: "chooseDate", date: "2026-12-13" });
    expect(s).toMatchObject({ step: "datetime", date: "2026-12-13", slot: null });
  });

  it("back goes one step back and keeps choices", () => {
    const s = run({ type: "chooseService", id: 1 }, { type: "back" });
    expect(s).toMatchObject({ step: "service", direction: -1, serviceId: 1 });
    expect(wizardReducer(INITIAL_WIZARD, { type: "back" })).toBe(INITIAL_WIZARD);
  });

  it("cannot jump ahead of what is chosen", () => {
    expect(wizardReducer(INITIAL_WIZARD, { type: "goTo", step: "details" }).step).toBe("service");
    const s = run({ type: "chooseService", id: 1 }, { type: "goTo", step: "details" });
    expect(s.step).toBe("datetime");
  });

  it("slot taken returns to date and time without a time", () => {
    const s: WizardState = run({ type: "chooseService", id: 1 }, { type: "chooseDate", date: "2026-12-12" }, { type: "chooseSlot", slot: "10" }, { type: "slotTaken" });
    expect(s).toMatchObject({ step: "datetime", direction: -1, slot: null, date: "2026-12-12" });
  });

  it("keyframes slide in from the side of travel", () => {
    const forward = slideKeyframes(1);
    const back = slideKeyframes(-1);
    expect(String(forward[0].transform)).toMatch(/translateX\(\d/);
    expect(String(back[0].transform)).toMatch(/translateX\(-\d/);
    expect(forward[0].opacity).toBe(0);
    expect(forward[forward.length - 1]).toEqual({ opacity: 1, transform: "none" });
  });
});
