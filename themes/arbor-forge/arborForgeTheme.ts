import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral";

// Arbor Forge brand theme, from the "Arbor forge design resources" doc.
// Light mode only. Colours live here (not in app code) so every component
// reads them through Astryx tokens.
const ALABASTER_STONE = "#F1F2EE"; // page canvas
const WARM_MIST = "#E5E7E1"; // cards, sidebars
const FORGED_IRON = "#111613"; // ink, primary buttons
const CHARCOAL_BARK = "#262926"; // heavy borders
const TEXT_SECONDARY = "#3E4540";
const LICHEN_GRAY = "#6C736E"; // captions on large text, disabled
const REDWOOD_MOSS = "#6E9C66"; // brand accent, hover
const DEEP_CANOPY = "#527A4B"; // focus rings
const CANOPY_TEXT = "#46693F"; // Deep Canopy darkened to reach 4.5:1 for link text
const SUBTLE_BORDER = "#CFD3CC";
// Light canopy green behind a selected choice card (ink text stays above 4.5:1).
export const SELECTED_FILL = "#E3EDDF";

export const arborForgeTheme = defineTheme({
  name: "arbor-forge",
  extends: neutralTheme,
  typography: {
    scale: { base: 16, ratio: 1.2 },
    body: { family: "var(--font-body)", fallbacks: "Inter, -apple-system, system-ui, sans-serif" },
    heading: {
      family: "var(--font-heading)",
      fallbacks: '"Chakra Petch", "Space Grotesk", system-ui, sans-serif',
      weight: "bold",
    },
    code: { family: "var(--font-mono)", fallbacks: '"JetBrains Mono", ui-monospace, monospace' },
  },
  // Sharp, architectural corners: 0–2px.
  radius: { base: 1, multiplier: 1 },
  tokens: {
    "--color-background-body": ALABASTER_STONE,
    "--color-background-surface": ALABASTER_STONE,
    "--color-background-card": WARM_MIST,
    "--color-background-popover": ALABASTER_STONE,
    "--color-background-muted": WARM_MIST,
    "--color-background-inverted": FORGED_IRON,
    "--color-text-primary": FORGED_IRON,
    "--color-text-secondary": TEXT_SECONDARY,
    "--color-text-disabled": LICHEN_GRAY,
    "--color-text-accent": CANOPY_TEXT,
    "--color-icon-primary": FORGED_IRON,
    "--color-icon-secondary": TEXT_SECONDARY,
    "--color-icon-accent": DEEP_CANOPY,
    // The primary action colour is Forged Iron, per the brand's primary CTA.
    "--color-accent": FORGED_IRON,
    "--color-on-accent": ALABASTER_STONE,
    "--color-accent-muted": "#6E9C6633",
    "--color-border": SUBTLE_BORDER,
    "--color-border-emphasized": CHARCOAL_BARK,
    "--focus-outline-color": DEEP_CANOPY,
    "--text-body-leading": "1.6",
  },
  components: {
    heading: {
      base: { textTransform: "uppercase", letterSpacing: "0.06em" },
    },
    // Uppercase wordmark and nav, echoing the ARBOR FORGE logo.
    "top-nav-heading": {
      base: { fontFamily: "var(--font-family-heading)", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.06em" },
    },
    "top-nav-item": { base: { textTransform: "uppercase", letterSpacing: "0.06em" } },
    button: {
      base: { textTransform: "uppercase", letterSpacing: "0.06em" },
      "variant:primary": {
        backgroundColor: FORGED_IRON,
        color: ALABASTER_STONE,
        // Redwood Moss on hover. Light text on moss is only 2.8:1, so the
        // label switches to ink (5.8:1).
        ":hover": { backgroundColor: REDWOOD_MOSS, color: FORGED_IRON },
      },
      "variant:secondary": {
        backgroundColor: "transparent",
        color: FORGED_IRON,
        borderWidth: "2px",
        borderStyle: "solid",
        borderColor: FORGED_IRON,
      },
    },
    card: {
      base: { borderWidth: "2px", borderStyle: "solid", borderColor: CHARCOAL_BARK },
    },
    // A selected choice (e.g. the service on /book) gets a green fill and a
    // canopy border, not just the thin accent ring.
    "selectable-card": {
      "selected:true": {
        backgroundColor: SELECTED_FILL,
        borderColor: CANOPY_TEXT,
        borderWidth: "2px",
        borderStyle: "solid",
        "--selectable-card-ring-color": CANOPY_TEXT,
      },
    },
  },
});
