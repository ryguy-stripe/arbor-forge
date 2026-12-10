"use client";

import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme } from "@astryxdesign/core/theme";
import Link from "next/link";
import type { ReactNode } from "react";
import { arborForgeTheme } from "@/themes/arbor-forge/arbor-forge";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <Theme theme={arborForgeTheme} mode="light">
      <LinkProvider component={Link}>{children}</LinkProvider>
    </Theme>
  );
}
