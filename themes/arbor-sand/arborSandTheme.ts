import { defineTheme } from "@astryxdesign/core/theme";
import { arborForgeTheme } from "../arbor-forge/arborForgeTheme";

// Tan "sawdust" background for the pixel-art splash page. Nest it inside the
// main Arbor Forge theme: <Theme theme={arborSandTheme} mode="light">.
// Canopy text (#46693F) is only about 4.4:1 on tan, so accents use #3B5A35.
const SAWDUST = "#E9DCC0";
const FORGED_IRON = "#111613";
const TEXT_SECONDARY = "#3E4540";
const DEEP_MOSS = "#3B5A35";
const SAWDUST_BORDER = "#CDBB94";

export const SAND_TOKENS = {
  "--color-background-body": SAWDUST,
  "--color-background-surface": SAWDUST,
  "--color-background-card": SAWDUST,
  "--color-background-muted": SAWDUST,
  "--color-text-primary": FORGED_IRON,
  "--color-text-secondary": TEXT_SECONDARY,
  "--color-text-accent": DEEP_MOSS,
  "--color-icon-accent": DEEP_MOSS,
  "--color-border": SAWDUST_BORDER,
} as const;

export const arborSandTheme = defineTheme({
  name: "arbor-sand",
  extends: arborForgeTheme,
  tokens: SAND_TOKENS,
});
