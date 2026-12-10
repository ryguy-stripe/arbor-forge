import Image from "next/image";

// Logos from the "Arbor forge design resources" doc.
// Lockup: the main top-left nav. Badge: favicon, footer stamp, admin and other small spots.

const LOCKUP_ASPECT = 640 / 311;

/** Horizontal "ARBOR FORGE" lockup. */
export function BrandLockup({ height = 44 }: { height?: number }) {
  return (
    <Image
      src="/brand/arbor-forge-lockup.jpg"
      alt="Arbor Forge"
      width={Math.round(height * LOCKUP_ASPECT)}
      height={height}
      priority
    />
  );
}

const BADGE_SIZES = { sm: 28, md: 48, lg: 200 } as const;

/** Square AF monogram badge. Decorative by default, because it usually sits next to the name. */
export function BrandBadge({ size = "md", alt = "" }: { size?: keyof typeof BADGE_SIZES; alt?: string }) {
  const px = BADGE_SIZES[size];
  return <Image src="/brand/af-badge.jpg" alt={alt} width={px} height={px} />;
}
