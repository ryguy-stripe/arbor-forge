import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TreeBackdrop } from "@/components/booking/TreeBackdrop";

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("tree backdrop", () => {
  const html = renderToStaticMarkup(createElement(TreeBackdrop));

  it("backdrop is hidden from assistive tech", () => {
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('role="img"');
  });

  // Decoration only: it must stay faint enough that text over it keeps its contrast.
  it("backdrop is faint", () => {
    const colours = [...html.matchAll(/(?:fill|stroke)="(#[0-9A-Fa-f]{6})"/g)].map((m) => m[1]);
    expect(colours.length).toBeGreaterThan(0);
    for (const c of colours) expect(contrast(c, "#F1F2EE"), c).toBeLessThan(1.3);
  });
});
