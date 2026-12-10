# Brand Logos and Color Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put the Arbor Forge logos from the theming doc into the app, and bring the brand's greens into the pages.

**Architecture:**
- Logo files live in `public/brand/` and render through `next/image`. The favicon follows the `app/icon.png` file convention.
- The green hero band uses a second, nested Astryx theme, so app code stays token-only.

**Tech Stack:** Next.js 16 (App Router), Astryx 0.7.6 themes, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-04-brand-logos-and-color-design.md`

## Global Constraints

- Follow `AGENTS.md`: no raw `<div>` or `<span>`, no raw hex or px in app code, and `astryx doctor` must pass.
- Body text contrast must be at least 4.5:1.
- The primary button stays Forged Iron (`#111613`) and turns Redwood Moss (`#6E9C66`) on hover.
- Don't touch the Stripe code or `lib/`.

## Review Focus

- **The nav logo still works as a home link and has alt text.** The lockup image replaces the text heading, so the link needs a name.
- **There's only one favicon.** The old `app/icon.svg` must be removed, or both icons are served.
- **Hero text is readable on green.** The canopy theme's text and background pairs must be at least 4.5:1; Task 2's test covers this.
- **The nested theme's CSS is loaded server-side.** Without it, the band flashes or loses its overrides.
- **The footer appears on every customer page,** including the pay and confirmation pages.

---

### Task 1: Brand assets and favicon

**Files:**
- Create: `public/brand/arbor-forge-lockup.jpg` (640×311) and `public/brand/af-badge.jpg` (512×512), both already cropped from the doc's images
- Create: `app/icon.png` (256) and `app/apple-icon.png` (180), made from the badge
- Delete: `app/icon.svg`
- Test: `tests/brand.test.ts`

- [ ] **Step 1: Write the failing tests**
  - `brand assets exist`: both `public/brand/*` files exist.
  - `one favicon`: `app/icon.png` exists and `app/icon.svg` does not.
- [ ] **Step 2: Run the tests.** `npx vitest run tests/brand.test.ts`. Expected: "one favicon" fails, because `icon.svg` still exists.
- [ ] **Step 3: Delete `app/icon.svg`.**
- [ ] **Step 4: Run the tests.** Expected: PASS.

### Task 2: Canopy theme for green bands

**Files:**
- Create: `themes/arbor-canopy/arborCanopyTheme.ts`, plus its built output from `npx astryx theme build`
- Modify: `package.json` (`theme:build` builds both themes), `app/layout.tsx` (imports the canopy CSS), `eslint.config.mjs` (ignores the built output)
- Test: `tests/brand.test.ts`

**Interfaces:**
- Produces: `arborCanopyTheme`, exported from `@/themes/arbor-canopy/arbor-canopy` (the built module), and the raw `CANOPY_TOKENS` record exported from the source file.

- [ ] **Step 1: Write the failing test**
  - `canopy text contrast ≥ 4.5`: for each pair in `CANOPY_TOKENS`, the contrast ratio is at least 4.5.
    - `--color-text-primary` and `--color-text-secondary` against `--color-background-surface`.
    - `--color-text-accent` against `--color-background-surface`.
  - It uses the WCAG relative-luminance formula, implemented in the test file.
- [ ] **Step 2: Run the test.** Expected: FAIL, because the module isn't there yet.
- [ ] **Step 3: Write the canopy theme.**
  - Extend `arborForgeTheme`.
  - Surface, body and section backgrounds are `#46693F` (Deep Canopy darkened). Primary text is Alabaster `#F1F2EE`, and secondary text is Warm Mist `#E5E7E1`.
  - Accent text and icons are Alabaster.
  - The primary button keeps its Forged Iron fill.
- [ ] **Step 4: Run the test.** Expected: PASS. Then build the theme, and check that `npm run lint` and `npx tsc --noEmit` are clean.

### Task 3: Logos, hero, footer and accents in the UI

**Files:**
- Create: `components/BrandLogo.tsx` (`BrandLockup` and `BrandBadge`, `next/image` wrappers with fixed intrinsic sizes and alt text "Arbor Forge"), `components/SiteFooter.tsx`
- Modify: `components/SiteNav.tsx` (`TopNavHeading logo={<BrandLockup/>} headingHref="/"`, with the heading text dropped), `components/AppFrame.tsx` (renders `SiteFooter` after the children), `components/AdminFrame.tsx` (`SideNavHeading icon={<BrandBadge size="sm"/>}`), `app/(site)/page.tsx` (the hero wrapped in `<Theme theme={arborCanopyTheme}>`, with the badge beside the copy), and the weekend-premium notes (`color="accent"`)

- [ ] **Step 1: Run `npm run build`.** Expected: success.
- [ ] **Step 2: Start the dev server and curl these pages:** `/`, `/login` and `/admin` (signed in).
  - Expected: the HTML contains `/_next/image?url=%2Fbrand%2Farbor-forge-lockup.jpg` and `alt="Arbor Forge"`.
  - Expected: `/icon.png` returns 200.
- [ ] **Step 3: Run `npx astryx doctor --built .next`.** Expected: pass.
- [ ] **Step 4: Run the whole suite and lint.** `npm test && npm run lint`. Expected: all green.
- [ ] **Step 5: Commit.**
