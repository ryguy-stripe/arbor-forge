"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import { slideKeyframes } from "@/lib/booking-steps";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** Reads a CSS time token (e.g. "250ms" or "0.25s") as milliseconds. */
function tokenMs(name: string, fallback: number): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const n = parseFloat(raw);
  if (Number.isNaN(n)) return fallback;
  return raw.endsWith("ms") ? n : raw.endsWith("s") ? n * 1000 : n;
}

/** Reads a CSS length token as pixels (spacing tokens are rem or px). */
function tokenPx(name: string, fallback: number): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const n = parseFloat(raw);
  if (Number.isNaN(n)) return fallback;
  return raw.endsWith("rem") ? n * parseFloat(getComputedStyle(document.documentElement).fontSize) : n;
}

/**
 * When `key` changes (the step), slides the element in from the side of
 * travel using the theme's motion tokens, then moves focus to the step's
 * heading. Under reduced motion it only moves focus.
 */
export function useSlideIn(ref: RefObject<HTMLElement | null>, key: string, direction: 1 | -1): void {
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = ref.current;
    if (!el) return;
    if (!window.matchMedia(REDUCED_MOTION).matches) {
      el.animate(slideKeyframes(direction, tokenPx("--spacing-10", 40)), {
        duration: tokenMs("--duration-medium", 250),
        easing: getComputedStyle(document.documentElement).getPropertyValue("--ease-entrance").trim() || "ease-out",
      });
    }
    el.querySelector<HTMLElement>("h2")?.focus();
  }, [ref, key, direction]);
}
