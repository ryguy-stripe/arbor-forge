import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// User feedback: "Who we are" goes directly below the hero photo.
describe("landing page order", () => {
  it("who we are comes right after the hero", () => {
    const src = readFileSync(join(__dirname, "..", "app/(site)/page.tsx"), "utf8");
    const order = [...src.matchAll(/^\s*<(\w+) \/>$/gm)].map((m) => m[1]);
    expect(order.slice(0, 2)).toEqual(["Hero", "WhoWeAre"]);
  });
});
