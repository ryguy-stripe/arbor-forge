// Pixel-art sprites for the splash page, as plain text grids.
// Each character is one pixel: "." is transparent, any other character is a
// key in the sprite's palette. The scene is drawn on a 96×64 grid.

export type Sprite = { rows: readonly string[]; palette: Readonly<Record<string, string>> };

export const SCENE = { width: 96, height: 64, groundY: 56 } as const;

const LEAF_GREENS = { D: "#2F4A2B", M: "#46693F", L: "#6E9C66" };
const AUTUMN = { A: "#C8892E", R: "#A4452A" };

/** Big-leaf maple: a broad crown in three greens with a few turning leaves. */
export const MAPLE: Sprite = {
  palette: { ...LEAF_GREENS, ...AUTUMN, B: "#5A3B24", b: "#3E2817" },
  rows: [
    "............LLLLLLRLLLLLRLLLLLLL............",
    "..........ALLLLLLLLLLLLLLLLLLLLLLL..........",
    ".........LLLMMLLLLMMMMMLLLMMMMMMLLL.........",
    "........LLMMMLLLMMMMDDLLMMMMMMMMMMLL........",
    "........LLMMLLRMMMMMDDLLMMMMMMMDMMDL........",
    ".......LLMMLLMMMMMMMMDDMMMMMMMMDDMMDL.......",
    ".......LLMMLLMMMMMMMMDDMMMMMMMMDDMMDL.......",
    ".......LLMLLMMMRMMMMMDDMMMMMMMMMDDMDD.......",
    ".......LLMLLMMMMMMMMMDDMMMMMMMMMDDMDD.......",
    ".......LLLLMMAMMMMMMMDDMMMMMMMMMMDDDD.......",
    ".......LLLLLLLMMMMMMMDDMMMMMMMLLLDDDD.......",
    "......LLLLLLLMMMMMMMDDMMMMMMLLLLLDDDDL......",
    ".....LLMMLLMMMMMMMMLDDLLLMMLLMMMMDDDMLL.....",
    "....RLMMMLDDMMMMMDDDDLLLDDLLMMMMDDDMMMLL....",
    "...ALMMMMLDRDDDDDDDDMMMMDDDDDDDDDDDMMMMLL...",
    "...LLMMMMLLMDDDDDDDMMMMMMLDDDDDDMDDMMMMDL...",
    "..LLMMMMMLLMMMLLMMDDMMMMLLMMDDMMMDDMMMMMDL..",
    "..LLMMMMMMMMMLLMMMDDMMMMLRMMMDDMDDMMMMMMDL..",
    "..LLMMMMMMMMMLMMMMDDMMMMLLMMMMDMDDMMMMMMDD..",
    "..LLLLLMMMMMLLMMMMDDMMMMLLMMMMDDDMMMLLLMDD..",
    "..LLLLMMMMMMLAMMMMDDMMMMLLMMMRDDDMLLLLMMDD..",
    "..LLMMMMMDMMLRMMMMDDMMMMLMMMMMDDMMLLMMMMDD..",
    ".LLMMMMMMDDMLRDDMMDMMMMMMMMMDDDDMLLMMMMMDDL.",
    ".LLMMMMMMDDMLLDDDDDMMMMRMMDDDDDDMLLMMMMDDDL.",
    ".LLMMMMMMDDMLMMMDDDDDDDDDDDDMMDDMLMMMMDDMDD.",
    ".LLMMDDMMDDMMMMDBMDDRDDDDDMBDMDMMMMMMDDMMDD.",
    "..ALMMDDDDDDDDDDMBMBMBBbMMBMDDDDDDDDDDMMDD..",
    "..LLDDDDDRDDDDDMMMBMMMMMMBMMDDDDADDDDDDDAD..",
    "....LLDR......LLDMMBBMBMbMMDDD......LLDD....",
    "...............LLDDBBBBbMDDDD...............",
    ".................LLDBDDDDDD.................",
    "...................BBBBbb...................",
    "...................BBBBbb...................",
    "...................BBBBbb...................",
    "...................BBBBbb...................",
    "...................BBBBbb...................",
    "...................BBBBbb...................",
    "...................BBBBbb...................",
    "...................BBBBbb...................",
    "...................BBBBbb...................",
    "...................BBBBbb...................",
    "...................BBBBbb...................",
    "...................BBBBbb...................",
    "...................BBBBbb...................",
    "..................BBBBBBbb..................",
    ".................BBBBBBBBbb.................",
    "................BBBBBBBBBBbb................",
    "...............BBBBBBBBBBBBbb...............",
  ],
};

/** Felling axe, leaning with its head against the trunk. */
export const AXE: Sprite = {
  palette: { G: "#8A8F8C", E: "#C9CDCB", H: "#9C6B3C", h: "#6F4A28" },
  rows: [
    "......GGGGE.",
    ".....GGGGGEE",
    "....GGGGGGEE",
    "....GGHHGGEE",
    ".....GHHGGE.",
    "......HH....",
    "......Hh....",
    "......Hh....",
    ".....Hh.....",
    ".....Hh.....",
    "....Hh......",
    "....Hh......",
    "...Hh.......",
    "...Hh.......",
    "..Hh........",
    "..Hh........",
    ".Hh.........",
    ".Hh.........",
    "Hh..........",
    "Hh..........",
  ],
};

/** A five-point maple leaf. */
export const LEAF: Sprite = {
  palette: { ...AUTUMN, S: "#5A3B24" },
  rows: [
    "....R....",
    "..A.R.A..",
    "..AARAA..",
    "A.AARAA.A",
    "AAAARAAAA",
    ".AARRRAA.",
    "..A.R.A..",
    "....S....",
    "....S....",
  ],
};

/** Grass on top, soil below, across the whole scene. */
export const GROUND: Sprite = {
  palette: { g: "#6E9C66", G: "#46693F", S: "#7A5A3A", s: "#5E4329" },
  rows: [
    "gggGggGggGggggGggGggGggggGggGggGggggGggGggGggggGggGggGggggGggGggGggggGggGggGggggGggGggGggggGggGg",
    "GSGSGSGSGGSGSGSGSGGSGSGSGSGGSGSGSGSGGSGSGSGSGGSGSGSGSGGSGSGSGSGGSGSGSGSGGSGSGSGSGGSGSGSGSGGSGSGS",
    "SSSSSSSSsSSSsSSSSSSSSSSSSSSSSsSsSSSSSSSSSSSSSSsSSSSSSSsSSSSSSSSsSSSSSSSSSSSSSsSSsSSSSSSSSSSSSSSS",
    "SsSSSSSSSSSSsSSSSSsSSSSSSSSSSSSSSSSsSSSSSSSSSSSSSSSSsSSSSSsSSSSSSSSSSsSSSSSSSSSSSsSSSSsSSSSSSSSS",
    "SSSSSSSsSSSSSSSSsSSSSSSSsSSSSSSSSSSSSSSsSsSSSSSSSSSSSSSSSSsSSSsSSSSSSSSSSSSsSSSSSSSSSsSSSSSSsSSS",
    "SSSSSSSSSSSSSsSSSSSSsSSSSSSSSSsSSSSSSSSSSSSsSSSsSSSSSSSSSSSSSSSSsSsSSSSSSSSSSSSSSsSSSSSSSsSSSSSS",
    "SssSSSSSSSSSSSSSSSSsSSSSsSSSSSSSSSSSsSSSSSSSSSSsSSSSSsSSSSSSSSSSSSSSSSsSSSSSSSSSSSSSSSSsSSSSSsSS",
    "SSSSSsSSsSSSSSSSSSSSSSSSSsSSsSSSSSSSSSSSSSsSSSSSSSSsSSSSSSSsSSSSSSSSSSSSSSsSsSSSSSSSSSSSSSSSSsSS",
  ],
};

// The trunk occupies columns 19–24 of MAPLE (x 67–72); the axe head overlaps it by one pixel.
export const PLACEMENTS = {
  ground: { x: 0, y: SCENE.groundY },
  tree: { x: 48, y: SCENE.groundY - MAPLE.rows.length },
  axe: { x: 56, y: SCENE.groundY - AXE.rows.length },
} as const;

export const LEAF_FALL = { durationS: 7, restS: 3 } as const;

export type LeafFrame = { x: number; y: number; rotate: number };

/** The leaf's top-left position (grid units) and tilt at each keyframe, from canopy to ground. */
export function leafKeyframes(): LeafFrame[] {
  return [
    { x: 60, y: 14, rotate: 0 },
    { x: 52, y: 22, rotate: -25 },
    { x: 61, y: 30, rotate: 25 },
    { x: 50, y: 38, rotate: -20 },
    { x: 55, y: 45, rotate: 15 },
    { x: 42, y: SCENE.groundY - LEAF.rows.length, rotate: 10 },
  ];
}
