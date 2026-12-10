"use client";

import { useSyncExternalStore } from "react";
import { AXE, GROUND, LEAF, LEAF_FALL, MAPLE, PLACEMENTS, SCENE, leafKeyframes, type Sprite } from "@/lib/pixel-art";

const LABEL = "Pixel-art maple tree with an axe, and a falling leaf";

/** One <rect> per horizontal run of same-coloured pixels, at integer grid positions. */
function SpritePixels({ sprite, x: ox, y: oy }: { sprite: Sprite; x: number; y: number }) {
  const rects = [];
  for (let y = 0; y < sprite.rows.length; y++) {
    const row = sprite.rows[y];
    for (let x = 0; x < row.length; ) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      if (ch !== ".") {
        rects.push(<rect key={`${x}-${y}`} x={ox + x} y={oy + y} width={end - x} height={1} fill={sprite.palette[ch]} />);
      }
      x = end;
    }
  }
  return <>{rects}</>;
}

/** The falling leaf: SMIL animation (no CSS), or resting on the ground when static. */
function Leaf({ animate }: { animate: boolean }) {
  const frames = leafKeyframes();
  const last = frames[frames.length - 1];
  const cx = LEAF.rows[0].length / 2;
  const cy = LEAF.rows.length / 2;
  const leaf = <SpritePixels sprite={LEAF} x={0} y={0} />;

  if (!animate) {
    return (
      <g transform={`translate(${last.x} ${last.y})`}>
        <g transform={`rotate(${last.rotate} ${cx} ${cy})`}>{leaf}</g>
      </g>
    );
  }

  // The fall takes durationS of the loop; the leaf then rests for restS.
  const total = LEAF_FALL.durationS + LEAF_FALL.restS;
  const fallEnd = LEAF_FALL.durationS / total;
  const keyTimes = [...frames.map((_, i) => (i / (frames.length - 1)) * fallEnd), 1].map((t) => t.toFixed(3)).join(";");
  const hold = [...frames, last];
  const splines = Array.from({ length: hold.length - 1 }, () => "0.45 0 0.55 1").join(";");
  const timing = { dur: `${total}s`, repeatCount: "indefinite", keyTimes, calcMode: "spline", keySplines: splines } as const;

  return (
    <g>
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.04;0.95;1" dur={`${total}s`} repeatCount="indefinite" />
      <animateTransform attributeName="transform" type="translate" values={hold.map((f) => `${f.x} ${f.y}`).join(";")} {...timing} />
      <g>
        <animateTransform
          attributeName="transform"
          type="rotate"
          values={hold.map((f) => `${f.rotate} ${cx} ${cy}`).join(";")}
          {...timing}
        />
        {leaf}
      </g>
    </g>
  );
}

/** The whole scene as one labelled image. `animate` controls whether the leaf falls. */
export function MapleSceneArt({ animate }: { animate: boolean }) {
  return (
    <svg
      viewBox={`0 0 ${SCENE.width} ${SCENE.height}`}
      width="100%"
      role="img"
      aria-label={LABEL}
      shapeRendering="crispEdges"
    >
      <g aria-hidden="true">
        <SpritePixels sprite={GROUND} {...PLACEMENTS.ground} />
        <SpritePixels sprite={MAPLE} {...PLACEMENTS.tree} />
        <SpritePixels sprite={AXE} {...PLACEMENTS.axe} />
        <Leaf animate={animate} />
      </g>
    </svg>
  );
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * The splash scene. The server render (and the first client render) is
 * static; the leaf starts falling after hydration unless the visitor prefers
 * reduced motion.
 */
export function MapleScene() {
  const reduced = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true,
  );
  return <MapleSceneArt animate={!reduced} />;
}
