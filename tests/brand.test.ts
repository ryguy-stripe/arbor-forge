import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..");

describe("brand assets", () => {
  it("brand assets exist", () => {
    expect(existsSync(join(root, "public/brand/arbor-forge-lockup.jpg"))).toBe(true);
    expect(existsSync(join(root, "public/brand/af-badge.jpg"))).toBe(true);
  });

  it("one favicon", () => {
    expect(existsSync(join(root, "app/icon.png"))).toBe(true);
    expect(existsSync(join(root, "app/icon.svg"))).toBe(false);
  });
});

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("canopy theme", () => {
  it("canopy text contrast ≥ 4.5", async () => {
    const { CANOPY_TOKENS: t } = await import("@/themes/arbor-canopy/arborCanopyTheme");
    const bg = t["--color-background-surface"];
    for (const fg of ["--color-text-primary", "--color-text-secondary", "--color-text-accent"] as const) {
      expect(contrast(t[fg], bg), fg).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("sand theme", () => {
  it("sand text contrast ≥ 4.5", async () => {
    const { SAND_TOKENS: t } = await import("@/themes/arbor-sand/arborSandTheme");
    const bg = t["--color-background-surface"];
    for (const fg of ["--color-text-primary", "--color-text-secondary", "--color-text-accent"] as const) {
      expect(contrast(t[fg], bg), fg).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("canopy buttons", () => {
  // Over the hero's dark scrim, the brand's outlined secondary button
  // (dark text, dark border, no fill) was nearly invisible.
  it("secondary button is white with dark text", async () => {
    const { CANOPY_SECONDARY_BUTTON: b } = await import("@/themes/arbor-canopy/arborCanopyTheme");
    expect(b.backgroundColor).toBe("#F1F2EE");
    expect(contrast(b.color, b.backgroundColor)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(b[":hover"].color, b[":hover"].backgroundColor)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("selected service card", () => {
  // User feedback: the selected service wasn't clear. It gets its own fill.
  it("selected service fill keeps text readable", async () => {
    const { SELECTED_FILL } = await import("@/themes/arbor-forge/arborForgeTheme");
    expect(SELECTED_FILL).not.toBe("#F1F2EE");
    expect(contrast("#111613", SELECTED_FILL)).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#3E4540", SELECTED_FILL)).toBeGreaterThanOrEqual(4.5);
  });
});
