# Professional Landing Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the pixel splash at `/` with a professional landing page: a photo hero, stats, made-up credential badges, "Who we are", services, how it works, testimonials and a closing call to action. Move the pixel scene to a 404 page.

**Architecture:**
- **Content:** all invented facts live in `lib/marketing-content.ts`, as plain data with tests.
- **Badges:** small inline-SVG components drawn in brand colours.
- **Page sections:** server components in `components/marketing/`, composed by `app/(site)/page.tsx`. Each is built from Astryx (`Overlay`, `AspectRatio`, `Grid`, `Section`, Stacks) and `next/image`.
- **404:** the root `app/not-found.tsx` reuses `SandBand`, `AppFrame` and `MapleScene`.

**Tech Stack:** Next.js 16 App Router, React 19, Astryx 0.7.6, Vitest (node, `tests/**/*.test.ts`, `react-dom/server` for render tests).

**Spec:** `docs/superpowers/specs/2026-12-08-professional-landing-design.md`

## Global Constraints

- **Astryx (`AGENTS.md`):**
  - No raw `<div>` or `<span>`.
  - Use tokens and component props in UI code. Inline `style` objects only where an Astryx template does the same, for image fit.
  - Hex colours only in SVG art.
  - `npx astryx doctor --built .next` must report 0 failures.
  - Read `npx astryx component <Name>` before using a component, and `npx astryx template BlockquoteTestimonials` before the testimonials.
- **Content:**
  - No real association names or logos.
  - Every invented fact is in `lib/marketing-content.ts`, under this exact header comment: `// FICTIONAL WORKSHOP CONTENT. Arbor Forge, its history, stats, credentials, organisations and reviews are invented for the Stripe upgrade workshop.`
- **Links:** Book today goes to `/book`, Our services to `/services`, and Back to home to `/`.
- **Scope:** don't touch `lib/stripe/`, `components/stripe/`, booking or admin code.

## Review Focus

- **Hero text readability:** the hero copy sits on `Overlay scrim="dark"`, and its text uses light tokens via `CanopyBand`. Check that white text is never left on the bright part of the photo, including on phones where the photo crops.
- **`next/image` with `fill`:** the image needs a positioned parent (the `AspectRatio` box) and a `sizes` value, or Next.js warns and serves a full-size image. Only the hero has `priority`. Task 4 checks this with build warnings and curl.
- **Unknown URLs return a real 404:** both the status code and the scene. Task 4 checks this with curl.
- **No real trademarks slip in:** a test checks that the credentials list contains none of ISA, TCIA, BBB, "International Society of Arboriculture" or "Tree Care Industry Association". Task 1 owns this test.
- **Signed-out access:** `/` and `/services` render signed out, and `/book` still redirects to log in. Task 4 checks this with curl.

---

### Task 1: Fictional content and photos

**Files:**
- Rename, with `git mv`:
  - `public/photos/Gemini_Generated_Image_5y3f0q5y3f0q5y3f.jpeg` → `public/photos/hero-maples.jpeg`
  - `…tr55hetr55hetr55.jpeg` → `climber.jpeg`
  - `…fop2zjfop2zjfop2.jpeg` → `planting.jpeg`
- Create: `lib/marketing-content.ts`
- Test: `tests/marketing-content.test.ts`

**Interfaces:**
- Produces from `lib/marketing-content.ts`:
  - `FOUNDED_YEAR = 1976`
  - `yearsInBusiness(now: Date): number`
  - `STATS: { value: string; label: string }[]` (4 items). The first is `{ value: \`${yearsInBusiness(new Date())} years\`, label: "of arborist experience" }`, then 18,000+ trees cared for, 3 generations and 4.9 ★ average rating.
  - `type Credential = { id: string; org: string; credential: string; shape: "seal" | "shield" | "ribbon" }`
  - `CREDENTIALS: Credential[]`: the 5 from the spec, in spec order.
  - `TESTIMONIALS: { quote: string; name: string; place: string }[]`: 3 items, with Pacific Northwest places.
  - `STEPS: { title: string; body: string }[]`: 3 items.
  - `PHOTOS`:
    - `hero: { src: "/photos/hero-maples.jpeg", alt: "Sunlit big-leaf maples over a gravel lane in a Pacific Northwest neighbourhood", width: 2336, height: 1752 }`
    - `climber: { src: "/photos/climber.jpeg", alt: "Arborist in a climbing harness and helmet with a chainsaw high on a Douglas fir", width: 1752, height: 2336 }`
    - `planting: { src: "/photos/planting.jpeg", alt: "Newly planted, staked cedars along a driveway", width: 2336, height: 1752 }`

- [ ] **Step 1: Write the failing tests.**
  - `fictional header is present`: the file text starts with the exact header comment.
  - `fifty years in 2026`: `yearsInBusiness(new Date("2026-12-08"))` is 50.
  - `five credentials with unique ids`.
  - `no real trademarks`: `JSON.stringify(CREDENTIALS)` doesn't match `/\b(ISA|TCIA|BBB)\b|International Society of Arboriculture|Tree Care Industry Association|Better Business Bureau/`.
  - `photos exist`: each `PHOTOS[*].src` exists under `public/`.
  - `three testimonials and three steps`.
- [ ] **Step 2: Run the tests.** `npx vitest run tests/marketing-content.test.ts`. Expected: FAIL, because the module doesn't exist.
- [ ] **Step 3: Do the renames and write `lib/marketing-content.ts`.**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat: fictional marketing content and landing photos`

### Task 2: Credential badges

**Files:**
- Create: `components/marketing/CredentialBadge.tsx`
- Test: `tests/credential-badge.test.ts`

**Interfaces:**
- Consumes: `Credential` (Task 1).
- Produces: `CredentialBadge({ credential }: { credential: Credential })`.
  - One `<svg viewBox="0 0 120 120" width={96} height={96} role="img" aria-label={\`${org}: ${credential}\`}>`.
  - **seal:** a double ring with the org's initials in the centre and the credential on an arc.
  - **shield:** a shield outline with initials and a ribbon.
  - **ribbon:** a rosette.
  - Colours are brand art hex values: Forged Iron `#111613`, Canopy `#46693F`, Redwood Moss `#6E9C66` and Alabaster `#F1F2EE`.
  - All text inside the SVG is `aria-hidden`.
- Also produces: `initials(org: string): string`. It takes the first letters of the words, skipping "and", "of" and "&", up to 3 letters. For example, "Cascadia Arboricultural Society" gives "CAS".

- [ ] **Step 1: Write the failing tests.**
  - `initials skip small words`: "Pacific Tree Care Alliance" gives "PTC", and "Licensed & Insured" gives "LI".
  - `badge is one labelled image`: each `CREDENTIALS` badge's markup has one `<svg`, `role="img"`, and an `aria-label` of `org: credential`.
  - `every shape renders`: seal, shield and ribbon each produce at least one `<path` or `<circle`.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests.** Expected: PASS. `npx tsc --noEmit` and `npm run lint` are clean.
- [ ] **Step 5: Commit.** `feat: made-up credential badges`

### Task 3: Landing page sections and nav link

**Files:**
- Create in `components/marketing/`:
  - `Hero.tsx`
  - `StatsStrip.tsx`
  - `CredentialsBar.tsx`
  - `WhoWeAre.tsx`
  - `ServicesPreview.tsx` (async, `io()` + `listServices`, as on `/services`)
  - `HowItWorks.tsx`
  - `Testimonials.tsx`
  - `ClosingCta.tsx`
- Modify: `components/SiteNav.tsx`. Add `{ href: "/services", label: "Services" }` for every visitor, ahead of the role links.
- Test: `tests/marketing-sections.test.ts`

**Section shapes.** Read each component's props before use.
- **Hero:**
  - `Overlay scrim="dark" align="start"`.
  - The children are an `AspectRatio ratio={21/9} fit="cover"` holding `next/image` with `fill`, `priority` and `sizes="100vw"`, using `PHOTOS.hero`.
  - The content is inside `CanopyBand`: a `VStack`, with `maxWidth` of 640 and padding from `Section padding={10}`, holding `Heading level={1} type="display-2"`, a supporting `Text`, and the two buttons.
- **StatsStrip:** a `Grid` with `columns={{ minWidth: 180 }}` of value (`Heading level={2}`) and label (`Text color="secondary"`).
- **CredentialsBar:** `Section variant="muted"`, with an `HStack wrap="wrap" hAlign="center" gap={8}` of `CredentialBadge`s, each with its org name in small text below.
- **WhoWeAre:**
  - An `HStack wrap="wrap" gap={10} vAlign="center"`, following the `side-gallery` pattern.
  - On one side: the copy and 3 bullet `Text`s.
  - On the other: `AspectRatio ratio={3/4}` with `next/image` `fill` and `sizes="(min-width: 900px) 420px, 100vw"`, using `PHOTOS.climber`.
- **ServicesPreview:** a `Grid` of `Card`s (name, description and `formatCents` price), with a `Button href="/services" variant="secondary" label="See all services"`. Use `Suspense` with a `Skeleton` fallback.
- **HowItWorks:** a `Grid` with 3 columns of numbered steps from `STEPS`.
- **Testimonials:** based on the `BlockquoteTestimonials` block, using `TESTIMONIALS`.
- **ClosingCta:** an `Overlay scrim="dark" align="center"` over `PHOTOS.planting` (`AspectRatio ratio={3}`, `sizes="100vw"`), with "Ready when your trees are." and **Book today**.

- [ ] **Step 1: Write the failing tests.** These are static renders of the synchronous sections, using `renderToStaticMarkup(createElement(X))`.
  - `hero links to booking and services`: the markup contains `href="/book"`, `href="/services"`, "since 1976", and the hero `alt`.
  - `stats show fifty years`: the markup contains "50 years".
  - `credentials bar shows all five`: 5 `role="img"` badges.
  - `who we are shows the climber`: the climber `alt` is present.
  - `testimonials show three quotes`.
  - `nav links to services when signed out`: `renderToStaticMarkup(createElement(SiteNav, { user: null }))` contains `href="/services"`.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement the sections and the nav link.**
- [ ] **Step 4: Run the tests.** Expected: PASS. `tsc` and lint are clean.
- [ ] **Step 5: Commit.** `feat: professional landing page sections and Services nav link`

### Task 4: Wire `/`, retire the splash and add the pixel 404

**Files:**
- Create: `app/(site)/page.tsx`. It composes, in this order: Hero, StatsStrip, CredentialsBar, WhoWeAre, ServicesPreview, HowItWorks, Testimonials, ClosingCta.
- Delete: `app/(splash)/` (its layout and page) and `tests/splash-layout.test.ts`.
- Create: `app/not-found.tsx`.
  - `<SandBand><AppFrame footer={false} height="fill">`, containing a `Section padding={10} minHeight="100%"`.
  - That section holds an `HStack wrap="wrap"` with the copy ("This page fell out of the tree.", a supporting line, **Back to home** and **Book today**) and `<MapleScene />`.
  - `export const metadata = { title: "Page not found" }`.
- Modify: `README.md`'s code map.
  - Remove `app/(splash)/`.
  - Add `components/marketing/` and `lib/marketing-content.ts` ("fictional workshop content").
  - Say the pixel scene is the 404.
  - Correct the canopy line, so it says it's used by the hero text.
- Test: `tests/not-found.test.ts`. `NotFound()` returns a `SandBand` whose child is `AppFrame` with `footer={false}`. This mirrors the old splash-layout test.

- [ ] **Step 1: Write the failing test** in `tests/not-found.test.ts`.
- [ ] **Step 2: Run it.** Expected: FAIL, because the module doesn't exist.
- [ ] **Step 3: Implement it, delete the splash files and update the README.**
- [ ] **Step 4: Build.** `npm run build`. Expected: success, with no `next/image` warnings in the log (`rg -i "image" build.log`). `/` and `/services` are listed.
- [ ] **Step 5: Start the server and check with curl, signed out.** Run `npx next start -p 3100`. Port 3000 is the user's dev server.
  - `/`: 200, containing "since 1976", `href="/book"`, `href="/services"`, 5 badge `role="img"`, and `/_next/image?url=%2Fphotos%2Fhero-maples.jpeg`.
  - `/does-not-exist`: **404**, containing "This page fell out of the tree" and the maple `aria-label`.
  - `/services`: 200. `/book`: 307 to `/login?next=%2Fbook`.
- [ ] **Step 6: Run the doctor, the whole suite and lint.** `npx astryx doctor --built .next`, then `npm test && npm run lint`. Expected: 0 failures, and all green.
- [ ] **Step 7: Commit.** `feat: professional landing page at / and pixel-art 404`
