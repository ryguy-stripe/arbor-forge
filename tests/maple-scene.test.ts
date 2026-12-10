import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MapleScene, MapleSceneArt } from "@/components/pixel/MapleScene";

const LABEL = "Pixel-art maple tree with an axe, and a falling leaf";
const render = (animate: boolean) => renderToStaticMarkup(createElement(MapleSceneArt, { animate }));

describe("maple scene", () => {
  it("static scene has no animation", () => {
    expect(render(false)).not.toContain("<animate");
  });

  it("animated scene loops forever", () => {
    const html = render(true);
    expect(html).toContain("animateTransform");
    expect(html).toContain('repeatCount="indefinite"');
  });

  it("scene is one labelled image", () => {
    const html = render(true);
    expect(html).toContain('role="img"');
    expect(html).toContain(`aria-label="${LABEL}"`);
    expect(html.match(/<svg/g)).toHaveLength(1);
  });

  it("pixels are integer-aligned", () => {
    const rects = render(false).match(/<rect [^>]*>/g) ?? [];
    expect(rects.length).toBeGreaterThan(0);
    for (const rect of rects) {
      for (const attr of ["x", "y", "width", "height"]) {
        expect(rect.match(new RegExp(` ${attr}="([^"]*)"`))?.[1], `${attr} in ${rect}`).toMatch(/^\d+$/);
      }
    }
  });

  it("server render is static", () => {
    expect(renderToStaticMarkup(createElement(MapleScene))).not.toContain("<animate");
  });
});
