import { describe, expect, it } from "vitest";
import { AXE, GROUND, LEAF, MAPLE, PLACEMENTS, SCENE, leafKeyframes, type Sprite } from "@/lib/pixel-art";

const SPRITES: Record<string, Sprite> = { GROUND, MAPLE, AXE, LEAF };

describe("pixel-art sprites", () => {
  it("every sprite is rectangular", () => {
    for (const [name, s] of Object.entries(SPRITES)) {
      const widths = new Set(s.rows.map((r) => r.length));
      expect(widths.size, name).toBe(1);
    }
  });

  it("every pixel has a colour", () => {
    for (const [name, s] of Object.entries(SPRITES)) {
      for (const ch of s.rows.join("")) {
        if (ch !== ".") expect(s.palette[ch], `${name} '${ch}'`).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    }
  });

  it("ground spans the scene", () => {
    expect(GROUND.rows[0].length).toBe(SCENE.width);
    expect(GROUND.rows.length).toBe(SCENE.height - SCENE.groundY);
    expect(PLACEMENTS.ground).toEqual({ x: 0, y: SCENE.groundY });
  });

  it("tree and axe stand on the ground", () => {
    expect(PLACEMENTS.tree.y + MAPLE.rows.length).toBe(SCENE.groundY);
    expect(PLACEMENTS.axe.y + AXE.rows.length).toBe(SCENE.groundY);
    expect(PLACEMENTS.tree.x).toBeGreaterThanOrEqual(46);
    expect(PLACEMENTS.tree.x + MAPLE.rows[0].length).toBeLessThanOrEqual(SCENE.width);
  });
});

describe("leaf fall", () => {
  const frames = leafKeyframes();

  it("leaf lands on the ground", () => {
    const last = frames[frames.length - 1];
    expect(last.y + LEAF.rows.length).toBe(SCENE.groundY);
  });

  it("leaf stays in the scene", () => {
    for (const f of frames) {
      expect(f.x).toBeGreaterThanOrEqual(0);
      expect(f.x).toBeLessThanOrEqual(SCENE.width - LEAF.rows[0].length);
      expect(f.y).toBeGreaterThanOrEqual(0);
    }
  });

  it("leaf falls downward", () => {
    for (let i = 1; i < frames.length; i++) expect(frames[i].y).toBeGreaterThanOrEqual(frames[i - 1].y);
  });
});
