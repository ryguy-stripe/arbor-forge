import { VStack } from "@astryxdesign/core/VStack";
import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { CanopyBand } from "@/components/CanopyBand";

// A full-width photo with its copy in normal page flow, so the band grows to
// fit the copy at any screen size (nothing is clipped). The photo and a
// darkening scrim sit behind the copy. The scrim mixes the brand ink token
// with the photo; at no point is it lighter than 62% ink, which keeps
// Alabaster text at least 4.5:1 even over a pure-white patch of photo.
const frame: CSSProperties = { position: "relative", isolation: "isolate", overflow: "hidden" };
const photo: CSSProperties = { objectFit: "cover", zIndex: -2 };
const scrim: CSSProperties = {
  position: "absolute",
  inset: 0,
  zIndex: -1,
  background:
    "linear-gradient(90deg, color-mix(in srgb, var(--color-background-inverted) 85%, transparent) 0%, color-mix(in srgb, var(--color-background-inverted) 70%, transparent) 50%, color-mix(in srgb, var(--color-background-inverted) 62%, transparent) 100%)",
};

export type Photo = { src: string; alt: string };

/** A photo band whose copy (in the light canopy theme) sets its height. */
export function PhotoBand({
  photo: { src, alt },
  minHeight,
  priority = false,
  children,
}: {
  photo: Photo;
  minHeight: string | number;
  priority?: boolean;
  children: ReactNode;
}) {
  return (
    <VStack style={frame} minHeight={minHeight} vAlign="center">
      <Image src={src} alt={alt} fill priority={priority} sizes="100vw" style={photo} />
      <VStack style={scrim} aria-hidden="true" />
      <CanopyBand>{children}</CanopyBand>
    </VStack>
  );
}
