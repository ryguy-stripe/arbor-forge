# Professional landing page: design

## Intent

The pixel-art splash is charming but reads as unprofessional for a tree-care company. Replace `/` with a landing page in the style of established tree-service sites: a photo hero, trust signals (experience, credentials, reviews), "Who we are", services and a clear call to booking. The pixel art moves to the 404 page.

## Goals

- **Hero:** a full-width photo of the sunlit maples (`hero-maples.jpeg`) with a dark scrim. Over it: "Pacific Northwest tree care since 1976", a supporting line ("Certified arborists · Licensed & insured · Free estimates"), **Book today** (`/book`) and **Our services** (`/services`).
- **Stats strip:** "50 years", "18,000+ trees cared for", "3 generations" and "4.9 ★ average rating".
- **Credentials bar:** five badges for made-up organisations, drawn in code in the brand style:
  - Cascadia Arboricultural Society, Certified Arborist
  - Pacific Tree Care Alliance, Accredited Member
  - Northwest Tree Risk Institute, Risk Assessment Qualified
  - Evergreen Safety Council, Climber Safety Certified
  - Licensed & Insured, OR CCB #000000
- **Who we are:** about five decades and three generations of arborists, with a few bullet points. Beside it, the climber photo (`climber.jpeg`).
- **Our services:** the active services from the database (name, one line and price), linking to `/services`.
- **How it works:** 1 Book online, 2 Arborist visit, 3 Job done.
- **Testimonials:** three customer quotes.
- **Closing call to action:** the planting photo (`planting.jpeg`), "Ready when your trees are." and **Book today**.
- **Footer:** the site footer is back on `/`.
- **Nav:** a **Services** link in the top nav for everyone.
- **404:** any unknown URL shows the tan pixel maple scene (with its falling leaf) and "This page fell out of the tree.", plus **Back to home** and **Book today**. It returns HTTP 404.

## Non-goals

- Changing the `/services` page.
- Any booking, payments, admin or Stripe change.
- Real organisations, logos or claims.

## Anti-goals

- **No real trademarks.** No real association names or logos appear anywhere. The repo is public, and a real logo would claim accreditation Arbor Forge doesn't have.
- **No buried fiction.** Every invented fact lives in one file, `lib/marketing-content.ts`, under a header comment saying it's fictional workshop content.
- **No slow pages.** The 5 MB source photos are served through `next/image`, with only the hero loaded eagerly.

## Constraints

- `AGENTS.md`:
  - Build from Astryx templates and blocks, with no raw `<div>` or `<span>`.
  - Use tokens only in UI code. Art colours in SVG are fine.
  - `npx astryx doctor --built .next` must pass.
- All text must have a contrast of at least 4.5:1 against its background. Hero text sits on the dark scrim.

## Approaches

There is one sensible approach: Astryx's marketing pieces. Those are the `centered-hero` template pattern, `Overlay` (with a dark scrim) over an `AspectRatio` photo, a split section for "Who we are" (the `side-gallery` pattern), the `BlockquoteTestimonials` block and `Grid` cards. Images go through `next/image`.

A hand-rolled layout was rejected because it breaks the repo's template-first and no-raw-div rules and gains nothing.

## What the user decided

- Made-up organisations and badges.
- Photos from `public/photos/`.
- Keep the pixel art for the 404 page.
- Proceed with the proposed layout.

## Builder's calls

These were proposed to the user and not objected to:

- The photo roles: maples for the hero, the climber for "Who we are", planting for the closing CTA.
- The organisation names, the copy and the founding year. The year is 1976, so "50 years" holds in 2026.
- Retire the splash route group. `/` moves back under `app/(site)/`.
