import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CREDENTIALS, PHOTOS, STATS, STEPS, TESTIMONIALS, WHO_WE_ARE, yearsInBusiness } from "@/lib/marketing-content";

const root = join(__dirname, "..");
const HEADER =
  "// FICTIONAL WORKSHOP CONTENT. Arbor Forge, its history, stats, credentials, organisations and reviews are invented for the Stripe upgrade workshop.";

describe("marketing content", () => {
  it("fictional header is present", () => {
    expect(readFileSync(join(root, "lib/marketing-content.ts"), "utf8").startsWith(HEADER)).toBe(true);
  });

  it("fifty years in 2026", () => {
    expect(yearsInBusiness(new Date("2026-12-08"))).toBe(50);
  });

  it("five credentials with unique ids", () => {
    expect(CREDENTIALS).toHaveLength(5);
    expect(new Set(CREDENTIALS.map((c) => c.id)).size).toBe(5);
  });

  // Review finding: "ISA-certified" reached the landing page from the seed data.
  it("no real trademarks", () => {
    const TRADEMARKS = /\b(ISA|TCIA|BBB)\b|International Society of Arboriculture|Tree Care Industry Association|Better Business Bureau/;
    expect(JSON.stringify(CREDENTIALS)).not.toMatch(TRADEMARKS);
    for (const file of ["lib/marketing-content.ts", "lib/seed.ts"]) {
      expect(readFileSync(join(root, file), "utf8"), file).not.toMatch(TRADEMARKS);
    }
  });

  // Review finding: the stat was computed from the clock, so it would read
  // "51 years" next to "Fifty years" from 2027 and break the stats test.
  it("years figure is fixed and matches the story", () => {
    expect(STATS[0]).toEqual({ value: "50", label: "Years of arborist experience" });
    expect(WHO_WE_ARE.paragraphs.join(" ")).toContain("Fifty years");
  });

  it("photos exist", () => {
    for (const photo of Object.values(PHOTOS)) expect(existsSync(join(root, "public", photo.src)), photo.src).toBe(true);
  });

  it("three testimonials and three steps", () => {
    expect(TESTIMONIALS).toHaveLength(3);
    expect(STEPS).toHaveLength(3);
  });

  // Book first, pay later: the landing page no longer says you're charged at booking.
  it("how it works says pay before your visit", () => {
    expect(STEPS[0].body).toBe("Pick a service and a time that suits you, then pay online any time before your visit.");
  });
});
