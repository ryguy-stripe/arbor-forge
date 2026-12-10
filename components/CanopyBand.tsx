"use client";

import { Theme } from "@astryxdesign/core/theme";
import type { ReactNode } from "react";
import { arborCanopyTheme } from "@/themes/arbor-canopy/arbor-canopy";

/** Repaints its children in the green canopy theme (a nested Astryx theme). */
export function CanopyBand({ children }: { children: ReactNode }) {
  return (
    <Theme theme={arborCanopyTheme} mode="light">
      {children}
    </Theme>
  );
}
