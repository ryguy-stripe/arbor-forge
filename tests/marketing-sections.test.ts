import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HStack } from "@astryxdesign/core/HStack";
import { CredentialsBar } from "@/components/marketing/CredentialsBar";
import { Hero } from "@/components/marketing/Hero";
import { StatsStrip } from "@/components/marketing/StatsStrip";
import { Testimonials } from "@/components/marketing/Testimonials";
import { WhoWeAre } from "@/components/marketing/WhoWeAre";
import { SiteNav } from "@/components/SiteNav";
import { PHOTOS, STATS, TESTIMONIALS } from "@/lib/marketing-content";

const html = (c: FunctionComponent) => renderToStaticMarkup(createElement(c));

// Astryx sets alignment with generated classes, so find the ones HStack adds
// for hAlign="center" (and "between") by diffing against a plain HStack.
const classes = (m: string) => new Set(m.match(/class="([^"]*)"/)![1].split(" "));
const alignClasses = (hAlign: "center" | "between") => {
  const plain = classes(renderToStaticMarkup(createElement(HStack)));
  return [...classes(renderToStaticMarkup(createElement(HStack, { hAlign })))].filter((c) => !plain.has(c));
};
function expectCentredRow(out: string) {
  const row = out.match(/<div class="astryx-stack[^"]*"[^>]*data-direction="horizontal"[^>]*data-wrap="wrap"/);
  expect(row, "a wrapping horizontal row").not.toBeNull();
  const rowClasses = classes(row![0]);
  for (const c of alignClasses("center")) expect(rowClasses.has(c), `centre class ${c}`).toBe(true);
  for (const c of alignClasses("between")) expect(rowClasses.has(c), `space-between class ${c}`).toBe(false);
}
const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/'/g, "&#x27;");

describe("landing sections", () => {
  it("hero links to booking and services", () => {
    const out = html(Hero);
    expect(out).toContain('href="/book"');
    expect(out).toContain('href="/services"');
    expect(out).toContain("since 1976");
    expect(out).toContain(`alt="${attr(PHOTOS.hero.alt)}"`);
  });

  it("stats show fifty years", () => {
    const out = html(StatsStrip);
    expect(out).toContain(">50<");
    expect(out).toContain(">Years of arborist experience<");
  });

  // User feedback: the figures and labels ran together. Each stat is its own
  // tile: value, then a separate sentence-case label.
  it("each stat is its own tile", () => {
    const out = html(StatsStrip);
    expect(out.match(/data-stat-tile/g)).toHaveLength(STATS.length);
    for (const s of STATS) expect(out).toContain(`>${s.label}<`);
  });

  // User feedback: the four tiles sat to the left on wide screens (an
  // auto-fill grid leaves empty tracks). They're a centred, wrapping row.
  it("stat tiles are centred", () => {
    const out = html(StatsStrip);
    expect(out).not.toContain("astryx-grid");
    expectCentredRow(out);
  });

  // User feedback: the story and the climber photo sat at opposite edges.
  // They're a centred pair with a fixed gap.
  it("who we are copy and photo are centred together", () => {
    expectCentredRow(html(WhoWeAre));
  });

  // Review finding: the hero copy was absolutely positioned over a fixed-height
  // box and got clipped on small phones. The copy now sits in the page flow.
  it("hero copy is in the page flow, not a fixed-height overlay", () => {
    const out = html(Hero);
    expect(out).not.toContain("astryx-overlay");
    expect(out).not.toMatch(/min-height:\s*min\(78dvh/);
  });

  it("credentials bar shows all five", () => {
    expect(html(CredentialsBar).match(/role="img"/g)).toHaveLength(5);
  });

  it("who we are shows the climber", () => {
    expect(html(WhoWeAre)).toContain(`alt="${attr(PHOTOS.climber.alt)}"`);
  });

  it("testimonials show three quotes", () => {
    const out = html(Testimonials);
    for (const t of TESTIMONIALS) expect(out).toContain(t.name);
  });

  it("nav links to services when signed out", () => {
    expect(renderToStaticMarkup(createElement(SiteNav, { user: null }))).toContain('href="/services"');
  });
});
