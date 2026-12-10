# Pixel-art splash landing page: design

## Intent

Make the first screen a visitor sees at `/` memorable and playful: lo-fi, cute and a little video-gamey, instead of the current plain green band. It replaces an earlier idea for a photoreal background video, which was dropped after the AI video limits ran out.

## Goals

- A tan background, a pixel-art big-leaf maple with an axe leaning against it, and one maple leaf that drifts and sways down and comes to rest on the ground.
- Two buttons:
  - **Book today** goes to `/book`. Visitors who aren't signed in are sent to log in first, as now.
  - **Our services** goes to a new `/services` page.
- The scene fills the screen below the existing top nav, with no footer on this screen.

## Non-goals

- The detailed services page with pictures. `/services` only gets today's services list for now, and pictures come later.
- Changes to booking, payments, the admin area or any Stripe code.

## Anti-goals

- It mustn't feel slow or heavy: no image or video downloads for the art.
- It mustn't make people motion-sick. With "reduce motion" on, the leaf is already resting on the ground.
- It mustn't look blurry. The pixels stay crisp at every screen size.

## Constraints

- Follow `AGENTS.md`: no raw `<div>` or `<span>`, colours and spacing from tokens only, and `astryx doctor` must pass.
- No CSS files and no StyleX compiler.
- The headline must contrast with the tan background by at least 4.5:1.

## Approaches

1. **Pixel art drawn in code (chosen).**
   - Inline SVG, with each "pixel" a square on a grid and `shape-rendering="crispEdges"`. The leaf animates with SVG's built-in animation, so no CSS is needed.
   - It's free, sharp at any size and easy to tweak.
   - The trade-off is a simpler, early-game look.
2. **AI-generated pixel art with a coded leaf.**
   - Richer detail, but it depends on image-generation limits.
   - AI "pixels" are often uneven, and matching the leaf's style is fiddly.
   - The user chose option 1.

## What the user decided

- Pixel art drawn in code.
- Book today goes to `/book`. Our services goes to a new `/services` page.
- The scene: tan background, big-leaf maple, an axe beside the tree, and a leaf drifting gently down to the ground.

## Builder's calls (proposed, open to correction)

- **Layout and nav:**
  - The current home page is retired. Its services list moves to `/services`.
  - The top nav stays on the splash. The footer is left off this screen only.
- **Placement:**
  - Wide screens: copy and buttons on the left, the scene on the right, with a strip of pixel ground along the bottom.
  - Phones: the scene stacks below the buttons.
- **Copy:**
  - The headline and a short line of copy are drafted by the builder for the user to edit.
  - The headline uses the existing brand font for readability; the pixel art carries the game feel.
- **Colours:**
  - The tree, ground and leaf use the brand greens plus big-leaf-maple ambers and reds.
  - These are fixed art colours in the SVG, not UI tokens.
- **Leaf animation:**
  - The fall takes about 6–8 seconds with a gentle side-to-side sway. The leaf comes to rest, pauses, then the loop restarts.
  - With reduce motion on, no animation runs.
- **Accessibility:**
  - The scene is a labelled image: "Pixel-art maple tree with an axe, and a falling leaf".
  - The buttons are standard Astryx buttons.
