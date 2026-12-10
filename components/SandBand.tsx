"use client";

import { Theme } from "@astryxdesign/core/theme";
import type { ReactNode } from "react";
import { arborSandTheme } from "@/themes/arbor-sand/arbor-sand";

/** Repaints its children in the tan sand theme (a nested Astryx theme). */
export function SandBand({ children }: { children: ReactNode }) {
  return (
    <Theme theme={arborSandTheme} mode="light">
      {children}
    </Theme>
  );
}
