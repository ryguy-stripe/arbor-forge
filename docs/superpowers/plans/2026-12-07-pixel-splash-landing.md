# Pixel-Art Splash Landing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the home page at `/` with a tan, full-screen pixel-art scene: a big-leaf maple, an axe and a falling leaf. It has **Book today** (`/book`) and **Our services** (`/services`) buttons.

**Architecture:**
- The art is data. Sprites are string grids in `lib/pixel-art.ts`, and an inline SVG component draws one integer-aligned `<rect>` per pixel with `shape-rendering="crispEdges"`.
- The leaf falls with SVG SMIL animation (`<animateTransform>`), so no CSS is needed. It's left out when the visitor prefers reduced motion.
- The tan comes from a third nested Astryx theme (`arbor-sand`), built the same way as `arbor-canopy`.
- The splash lives in its own route group, so it can drop the footer.

**Tech Stack:** Next.js 16 (App Router), React 19, Astryx 0.7.6, Vitest (node environment, `tests/**/*.test.ts`), `react-dom/server` for render tests.

**Spec:** `docs/superpowers/specs/2026-12-07-pixel-splash-landing-design.md`

## Global Constraints

- **Astryx rules (`AGENTS.md`):**
  - No raw `<div>` or `<span>`. `<svg>`, `<rect>` and `<g>` are fine for the art.
  - No imported `.css` of our own, no StyleX or Tailwind, and no raw hex or px in UI code.
  - Art colours are hex values in `lib/pixel-art.ts` only.
  - `npx astryx doctor --built .next` must pass.
- **Contrast:** every text token in the sand theme must be at least 4.5:1 against its background.
- **Reduced motion:** with `prefers-reduced-motion: reduce`, nothing animates, and the leaf is drawn resting on the ground.
- **Scope:** don't touch `lib/stripe/`, `components/stripe/`, booking or admin code.
- **Links:** Book today goes to `/book`, and Our services goes to `/services`.

## Review Focus

- **Reduced motion:**
  - The server render and the reduced-motion render contain no `<animate` elements.
  - Watch for a flash of motion before hydration. Task 3 tests the static render.
- **Pixel seams:** non-integer rect coordinates show hairline gaps when the SVG scales, so every `x`, `y`, `width` and `height` must be an integer. Task 3 tests this.
- **The leaf lands on the ground:** the last keyframe puts the leaf's bottom edge exactly on the ground line, within the scene. Task 2 tests this.
- **Signed-out visitors:**
  - `/services` loads without logging in.
  - **Book today** still reaches `/book`, which redirects to `/login`. Task 4 checks both with curl.
- **Screen-reader name:** the scene is one labelled image (`role="img"` plus `aria-label`), and none of its pixels are announced. Task 3 tests this.

---

### Task 1: Sand theme for the splash

**Files:**
- Create:
  - `themes/arbor-sand/arborSandTheme.ts`
  - its built output from `npx astryx theme build`
  - `components/SandBand.tsx`
- Modify:
  - `package.json`: `theme:build` adds `&& astryx theme build themes/arbor-sand/arborSandTheme.ts`
  - `app/layout.tsx`: `import "@/themes/arbor-sand/arbor-sand.css";`
  - `eslint.config.mjs`: ignore `themes/arbor-sand/arbor-sand.*`
- Test: `tests/brand.test.ts`

**Interfaces:**
- Produces:
  - `SAND_TOKENS` and `arborSandTheme`, exported from the source file. The built module is `@/themes/arbor-sand/arbor-sand`.
  - `SandBand({ children })`, a `"use client"` wrapper (`<Theme theme={arborSandTheme} mode="light">`), mirroring `CanopyBand`.

- [ ] **Step 1: Write the failing test.** Add `describe("sand theme")` with the test `sand text contrast ≥ 4.5`.
  - Import `SAND_TOKENS` from `@/themes/arbor-sand/arborSandTheme`.
  - For `--color-text-primary`, `--color-text-secondary` and `--color-text-accent`, check `contrast(t[fg], t["--color-background-surface"]) >= 4.5`, reusing the file's `contrast` helper.
- [ ] **Step 2: Run the test.** `npx vitest run tests/brand.test.ts`. Expected: FAIL, because the module can't be resolved.
- [ ] **Step 3: Write the theme.** Extend `arborForgeTheme` with these tokens:

  | Tokens | Value |
  |---|---|
  | body, surface, card and muted backgrounds | Sawdust `#E9DCC0` |
  | text-primary | `#111613` |
  | text-secondary | `#3E4540` |
  | text-accent and icon-accent | `#3B5A35`. The canopy `#46693F` is only about 4.4:1 on tan. |
  | border | `#CDBB94` |

  Then run `npm run theme:build` and wire `SandBand`, the CSS import and the eslint ignore.
- [ ] **Step 4: Run the tests and checks.** `npx vitest run tests/brand.test.ts && npx tsc --noEmit && npm run lint`. Expected: PASS and clean.
- [ ] **Step 5: Commit.** `git commit -m "feat: arbor-sand theme for the splash page"`

### Task 2: Sprites and the leaf's path

**Files:**
- Create: `lib/pixel-art.ts`
- Test: `tests/pixel-art.test.ts`

**Interfaces:**
- Produces:
  - `type Sprite = { rows: readonly string[]; palette: Readonly<Record<string, string>> }`. Each character is one pixel; `.` is transparent, and every other character is a key in `palette`, mapped to a hex colour.
  - The scene grid: `SCENE = { width: 96, height: 64, groundY: 56 } as const`. Rows 56–63 are the ground.
  - Sprites: `GROUND: Sprite` (96×8), `MAPLE: Sprite` (about 44 wide × 48 tall), `AXE: Sprite` (about 10 × 14) and `LEAF: Sprite` (7 × 7).
  - Positions: `PLACEMENTS: { tree: {x, y}; axe: {x, y}; ground: {x, y} }`.
    - The tree's and the axe's bottom rows sit on `groundY - 1`.
    - The axe leans against the trunk's left side.
    - The tree sits in the right half of the scene, with x of 46 or more.
  - `leafKeyframes(): { x: number; y: number; rotate: number }[]`: the leaf's top-left position per keyframe, in grid units. It starts inside the canopy and ends with `y + LEAF.rows.length === SCENE.groundY`.
  - `LEAF_FALL = { durationS: 7, restS: 3 }`
- **Art direction:**
  - The maple has a broad rounded crown in three greens: `#2F4A2B`, `#46693F` and `#6E9C66`. A few amber and red leaves (`#C8892E` and `#A4452A`) are scattered at the crown edge.
  - The trunk is bark brown (`#5A3B24` and `#3E2817`).
  - The axe has a grey head (`#8A8F8C` with a `#C9CDCB` edge) and a wood handle (`#9C6B3C`).
  - The leaf is a five-point maple shape in amber and red.
  - The ground is a top row of grass green with soil below (`#7A5A3A` and `#5E4329`).

- [ ] **Step 1: Write the failing tests.**
  - `every sprite is rectangular`: all rows have the same length.
  - `every pixel has a colour`: every character other than `.` is in `palette`.
  - `ground spans the scene`: `GROUND` is `SCENE.width` wide and `SCENE.height - SCENE.groundY` tall.
  - `tree and axe stand on the ground`: `placement.y + rows.length === SCENE.groundY` for each.
  - `leaf lands on the ground`: the last keyframe's `y + LEAF.rows.length === SCENE.groundY`.
  - `leaf stays in the scene`: every keyframe has `0 <= x <= SCENE.width - 7` and `y >= 0`.
  - `leaf falls downward`: `y` never decreases between keyframes.
- [ ] **Step 2: Run the tests.** `npx vitest run tests/pixel-art.test.ts`. Expected: FAIL, because the module doesn't exist.
- [ ] **Step 3: Implement `lib/pixel-art.ts`.**
  - There are about 6 keyframes, swaying left and right by 4–8 units.
  - `rotate` alternates between about −25° and 25°, and settles at about 10° when it lands.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat: pixel-art sprites and leaf fall path"`

### Task 3: The maple scene component

**Files:**
- Create: `components/pixel/MapleScene.tsx`
- Test: `tests/maple-scene.test.ts`. It uses `createElement` from `react` and `renderToStaticMarkup` from `react-dom/server`, because the test files are `.ts`.

**Interfaces:**
- Consumes: everything from Task 2.
- Produces:
  - `MapleSceneArt({ animate }: { animate: boolean })`
    - Renders a single `<svg viewBox="0 0 96 64" role="img" aria-label="Pixel-art maple tree with an axe, and a falling leaf" shape-rendering="crispEdges" width="100%">`.
    - It draws the ground, the tree, the axe and the leaf as `<rect>`s. All of them have `aria-hidden` children.
    - When `animate` is true, the leaf's `<g>` carries two `<animateTransform>` elements, one for `translate` and one for `rotate`, both using `values` from `leafKeyframes()`.
      - Rotation is around the leaf's centre.
      - `dur` = `durationS + restS`, and `repeatCount="indefinite"`.
      - `keyTimes` keep the leaf resting for the last `restS` seconds.
    - When `animate` is false, the leaf is drawn at the last keyframe.
  - `MapleScene()`: `"use client"`. It reads `prefers-reduced-motion` with `useSyncExternalStore`. The server snapshot reports reduced motion, so the server HTML is static. It renders `<MapleSceneArt animate={!reduced} />`.
- Implementation note: merge horizontal runs of the same colour into one `<rect>`, to keep the DOM small.

- [ ] **Step 1: Write the failing tests.**
  - `static scene has no animation`: the `MapleSceneArt({animate:false})` markup doesn't contain `<animate`.
  - `animated scene loops forever`: the `animate:true` markup contains `animateTransform` and `repeatCount="indefinite"`.
  - `scene is one labelled image`: the markup contains `role="img"` and the exact `aria-label`, and only one `<svg`.
  - `pixels are integer-aligned`: every `x`, `y`, `width` and `height` value on a `<rect` matches `/^\d+$/`.
  - `server render is static`: `renderToStaticMarkup(createElement(MapleScene))` contains no `<animate`.
- [ ] **Step 2: Run the tests.** `npx vitest run tests/maple-scene.test.ts`. Expected: FAIL, because the module doesn't exist.
- [ ] **Step 3: Implement `components/pixel/MapleScene.tsx`.**
- [ ] **Step 4: Run the tests.** Expected: PASS. Then `npx tsc --noEmit && npm run lint` are clean.
- [ ] **Step 5: Commit.** `git commit -m "feat: animated pixel-art maple scene"`

### Task 4: The splash at `/`, the services page and wiring

**Files:**
- Modify: `components/AppFrame.tsx`. Add `footer?: boolean`, defaulting to `true`; when it's false, `SiteFooter` isn't rendered.
- Create: `app/(splash)/layout.tsx` (`<AppFrame footer={false}>`) and `app/(splash)/page.tsx`.
- Create: `app/(site)/services/page.tsx`.
  - It contains `export const metadata = { title: "Services" }`.
  - It shows the `Heading` "Services" and the weekend-premium note.
  - The `ServiceList` (with `Suspense` and `io()`) moves over unchanged from the old home page.
- Delete: `app/(site)/page.tsx`
- Modify: `README.md`'s code map. Add `app/(splash)/`, `lib/pixel-art.ts`, `components/pixel/` and `themes/arbor-sand/`.
- `CanopyBand` and `arbor-canopy` stay. They're unused after this task, but the services page will reuse them.

**Splash page layout:**
- `<SandBand><Section padding={10} minHeight="85dvh">`, containing an `HStack gap={10} vAlign="center" hAlign="between" wrap="wrap"`.
- The left side is a `VStack gap={5} hAlign="start" maxWidth={560}` with:
  - `Heading level={1} type="display-2"`: "Tree care, one branch at a time."
  - `Text type="large" color="secondary"`: "Pacific Northwest trimming, removals and certified arborist advice. Book online in a minute."
  - `HStack gap={3} wrap="wrap"` with `Button href="/book" variant="primary" size="lg" label="Book today"` and `Button href="/services" variant="secondary" size="lg" label="Our services"`.
- The right side is a `VStack` with `width="min(100%, 560px)"`, wrapping `<MapleScene />`. If the string width is rejected, use a `maxWidth` number.

- [ ] **Step 1: Build.** `npm run build`. Expected: success, with `/` and `/services` in the route list.
- [ ] **Step 2: Start the server and check the pages with curl (signed out).** Run `npm run start`, then:
  - `curl -s localhost:3000/ | rg -o 'Book today|Our services|role="img"' | sort -u`. Expected: all three.
  - `curl -s localhost:3000/ | rg -c '<animate'`. Expected: 0. The server HTML is static.
  - `curl -s localhost:3000/ | rg -c 'Tree care for the Pacific Northwest'`. Expected: 0, because there's no footer.
  - `curl -s -o /dev/null -w '%{http_code}' localhost:3000/services`. Expected: 200, and the HTML contains "Tree Trimming".
  - `curl -s -o /dev/null -w '%{http_code} %{redirect_url}' localhost:3000/book`. Expected: a redirect to `/login`, as before.
- [ ] **Step 3: Run `npx astryx doctor --built .next`.** Expected: no failures.
- [ ] **Step 4: Run the whole suite and lint.** `npm test && npm run lint`. Expected: all green.
- [ ] **Step 5: Commit.** `git commit -m "feat: pixel-art splash landing page and services page"`
