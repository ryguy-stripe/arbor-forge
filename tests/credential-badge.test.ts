import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CredentialBadge, initials, wrapLines } from "@/components/marketing/CredentialBadge";
import { CREDENTIALS, type Credential } from "@/lib/marketing-content";

const render = (credential: Credential) => renderToStaticMarkup(createElement(CredentialBadge, { credential }));

describe("credential badges", () => {
  it("initials skip small words", () => {
    expect(initials("Pacific Tree Care Alliance")).toBe("PTC");
    expect(initials("Licensed & Insured")).toBe("LI");
    expect(initials("Cascadia Arboricultural Society")).toBe("CAS");
  });

  it("credential wraps into short lines", () => {
    expect(wrapLines("Climber Safety Certified")).toEqual(["CLIMBER SAFETY", "CERTIFIED"]);
    for (const c of CREDENTIALS) for (const line of wrapLines(c.credential)) expect(line.length, line).toBeLessThanOrEqual(14);
  });

  it("badge is one labelled image", () => {
    for (const c of CREDENTIALS) {
      const html = render(c);
      expect(html.match(/<svg/g), c.id).toHaveLength(1);
      expect(html).toContain('role="img"');
      expect(html).toContain(`aria-label="${`${c.org}: ${c.credential}`.replace(/&/g, "&amp;")}"`);
    }
  });

  it("every shape renders", () => {
    for (const shape of ["seal", "shield", "ribbon"] as const) {
      const html = render({ id: shape, org: "Test Org", credential: "Tested", shape });
      expect(html, shape).toMatch(/<(path|circle)/);
    }
  });
});
