# Brand logos and color — design (short)

## Intent

The app reads as bland: tan backgrounds and text, with no logo. Workshop attendees should see a believable merchant site. Use the two logos from the "Arbor forge design resources" doc and bring more of the brand's greens into the pages.

## Goals

- **Logos:** the horizontal "ARBOR FORGE" lockup in the top-left customer nav. The square AF badge as the favicon, as a stamp in a new site footer, and as the icon in the admin side nav.
- **Color:**
  - A Deep Canopy (`#527A4B`) hero band on the home page, with light text and the badge beside the copy.
  - Moss-green accents on headings' supporting text, links and the weekend-premium notes.

## Non-goals

- Tree photography. That is a later step.
- Dark mode.
- Changing the Stripe code.

## Anti-goals

- Text that falls below 4.5:1 contrast. Light text sits on Deep Canopy or darker only, never on Redwood Moss.
- Raw hex or px in app code. Colors go through the theme.
- Primary buttons that are no longer Forged Iron. The theming doc fixes them.

## Constraints

- Astryx rules apply (see `AGENTS.md`): no raw `div` or `span`, tokens only, and `astryx doctor` must pass.
- Images are served from `public/brand/` through `next/image`.
- The logos come from the doc (`image1` is the badge, `image2` the lockup), cropped and resized.

## Approaches

1. **Logos plus a theme-driven color pass (chosen).** It's small, and it's on-brand because it follows the doc's placement rules.
2. **Redraw the logos as SVG.** Rejected: slower, and it would drift from the brand artwork.
3. **Full redesign with photography.** Deferred: the user asked for logos and color first.

## Decided

- **Lockup:** replaces the text wordmark. The nav logo is linked home, and its alt text is "Arbor Forge".
- **Favicon:** `app/icon.png` and `app/apple-icon.png`, made from the badge, replace `app/icon.svg`.
- **Footer:** the badge stamp, the company line and the copyright, on Warm Mist.
- **Hero:** add theme tokens for an inverted brand surface (Deep Canopy background with Alabaster text), so app code stays token-only.

## Left to the builder

- Exact sizes.
- Which Astryx primitives to use for the hero and footer layout.
