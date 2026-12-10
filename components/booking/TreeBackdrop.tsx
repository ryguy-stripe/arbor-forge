import { VStack } from "@astryxdesign/core/VStack";
import type { CSSProperties } from "react";

// Faint conifer and maple outlines along the bottom edges of the booking page.
// Decoration only: hidden from assistive tech, behind the content, and so
// close to the page canvas (#F1F2EE) that text over it keeps its contrast.
const FAINT = "#E1E6DC";
const SOFT = "#D6DDD0";
const LINE = "#D3DACE";

const frame: CSSProperties = { position: "absolute", inset: 0, zIndex: -1, pointerEvents: "none" };

/** A conifer: three stacked tiers on a short trunk, base centred at (x, ground). */
function Conifer({ x, ground, h, fill }: { x: number; ground: number; h: number; fill: string }) {
  const w = h * 0.42;
  const tier = (top: number, half: number, bottom: number) => `M ${x} ${top} L ${x + half} ${bottom} L ${x - half} ${bottom} Z`;
  return (
    <g>
      <rect x={x - h * 0.03} y={ground - h * 0.12} width={h * 0.06} height={h * 0.12} fill={LINE} />
      <path d={tier(ground - h, w * 0.55, ground - h * 0.55)} fill={fill} stroke={LINE} strokeWidth={1.5} />
      <path d={tier(ground - h * 0.78, w * 0.8, ground - h * 0.3)} fill={fill} stroke={LINE} strokeWidth={1.5} />
      <path d={tier(ground - h * 0.55, w, ground - h * 0.1)} fill={fill} stroke={LINE} strokeWidth={1.5} />
    </g>
  );
}

/** A big-leaf maple: a broad rounded crown of overlapping circles on a trunk. */
function Maple({ x, ground, h }: { x: number; ground: number; h: number }) {
  const r = h * 0.22;
  return (
    <g>
      <path
        d={`M ${x - h * 0.05} ${ground} L ${x - h * 0.03} ${ground - h * 0.45} L ${x + h * 0.03} ${ground - h * 0.45} L ${x + h * 0.05} ${ground} Z`}
        fill={LINE}
      />
      <circle cx={x - r * 0.9} cy={ground - h * 0.62} r={r} fill={FAINT} stroke={LINE} strokeWidth={1.5} />
      <circle cx={x + r * 0.9} cy={ground - h * 0.62} r={r} fill={FAINT} stroke={LINE} strokeWidth={1.5} />
      <circle cx={x} cy={ground - h * 0.78} r={r * 1.15} fill={SOFT} stroke={LINE} strokeWidth={1.5} />
    </g>
  );
}

/** Background art for /book: place inside a positioned frame. */
export function TreeBackdrop() {
  const g = 900;
  return (
    <VStack style={frame} aria-hidden="true">
      <svg viewBox="0 0 1440 900" width="100%" height="100%" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
        <path d={`M 0 ${g - 18} C 360 ${g - 40} 1080 ${g - 4} 1440 ${g - 26} L 1440 ${g} L 0 ${g} Z`} fill={FAINT} />
        <Conifer x={70} ground={g - 20} h={420} fill={FAINT} />
        <Conifer x={180} ground={g - 24} h={300} fill={SOFT} />
        <Maple x={300} ground={g - 26} h={260} />
        <Maple x={1150} ground={g - 18} h={300} />
        <Conifer x={1280} ground={g - 20} h={360} fill={SOFT} />
        <Conifer x={1385} ground={g - 22} h={460} fill={FAINT} />
      </svg>
    </VStack>
  );
}
