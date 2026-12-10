import type { CSSProperties } from "react";
import type { Credential } from "@/lib/marketing-content";

// Badges for the made-up organisations in lib/marketing-content.ts, drawn in
// the brand palette. They're art, so they use fixed hex colours.
const IRON = "#111613";
const CANOPY = "#46693F";
const MOSS = "#6E9C66";
const ALABASTER = "#F1F2EE";

const SMALL_WORDS = new Set(["and", "of", "the", "&"]);

/** First letters of the significant words, up to three: "Pacific Tree Care Alliance" → "PTC". */
export function initials(org: string): string {
  return org
    .split(/\s+/)
    .filter((w) => w && !SMALL_WORDS.has(w.toLowerCase()))
    .map((w) => w[0].toUpperCase())
    .slice(0, 3)
    .join("");
}

const lettering: CSSProperties = { fontFamily: "var(--font-heading), sans-serif", fontWeight: 700 };

/** Splits a credential into short lines that fit inside a badge. */
export function wrapLines(text: string, max = 14): string[] {
  const lines: string[] = [];
  for (const word of text.toUpperCase().split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last && `${last} ${word}`.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

function Lines({ text, y, size, fill }: { text: string; y: number; size: number; fill: string }) {
  return (
    <>
      {wrapLines(text).map((line, i) => (
        <text
          key={line}
          x={60}
          y={y + i * size * 1.3}
          fontSize={size}
          fill={fill}
          textAnchor="middle"
          style={lettering}
          letterSpacing={0.4}
        >
          {line}
        </text>
      ))}
    </>
  );
}

function Initials({ text, y, size, fill }: { text: string; y: number; size: number; fill: string }) {
  return (
    <text x={60} y={y} fontSize={size} fill={fill} textAnchor="middle" style={lettering}>
      {text}
    </text>
  );
}

function Seal({ c }: { c: Credential }) {
  return (
    <>
      <circle cx={60} cy={60} r={57} fill={CANOPY} />
      <circle cx={60} cy={60} r={43} fill="none" stroke={ALABASTER} strokeWidth={1.5} strokeDasharray="2 3" />
      <circle cx={60} cy={60} r={38} fill={IRON} />
      <Initials text={initials(c.org)} y={60} size={22} fill={ALABASTER} />
      <path d="M 44 66 L 76 66" stroke={MOSS} strokeWidth={1.5} />
      <Lines text={c.credential} y={76} size={6.5} fill={ALABASTER} />
    </>
  );
}

function Shield({ c }: { c: Credential }) {
  return (
    <>
      <path d="M 60 4 L 108 18 L 108 58 C 108 86 86 106 60 116 C 34 106 12 86 12 58 L 12 18 Z" fill={IRON} />
      <path
        d="M 60 12 L 100 24 L 100 58 C 100 81 82 98 60 107 C 38 98 20 81 20 58 L 20 24 Z"
        fill="none"
        stroke={MOSS}
        strokeWidth={2}
      />
      <Initials text={initials(c.org)} y={56} size={24} fill={ALABASTER} />
      <path d="M 6 66 L 114 66 L 108 76 L 114 86 L 6 86 L 12 76 Z" fill={CANOPY} />
      <text x={60} y={79} fontSize={7.5} fill={ALABASTER} textAnchor="middle" style={lettering}>
        {c.credential.toUpperCase()}
      </text>
    </>
  );
}

/** A rosette: a scalloped disc with two ribbon tails. */
function Ribbon({ c }: { c: Credential }) {
  const points = Array.from({ length: 32 }, (_, i) => {
    const r = i % 2 === 0 ? 50 : 45;
    const a = (i / 32) * Math.PI * 2;
    return `${(60 + r * Math.cos(a)).toFixed(1)} ${(54 + r * Math.sin(a)).toFixed(1)}`;
  });
  return (
    <>
      <path d="M 40 88 L 30 118 L 44 110 L 52 120 L 56 92 Z" fill={CANOPY} />
      <path d="M 80 88 L 90 118 L 76 110 L 68 120 L 64 92 Z" fill={CANOPY} />
      <path d={`M ${points.join(" L ")} Z`} fill={MOSS} />
      <circle cx={60} cy={54} r={38} fill={IRON} />
      <circle cx={60} cy={54} r={34} fill="none" stroke={ALABASTER} strokeWidth={1} />
      <Initials text={initials(c.org)} y={52} size={20} fill={ALABASTER} />
      <Lines text={c.credential} y={64} size={6} fill={ALABASTER} />
    </>
  );
}

const SHAPES = { seal: Seal, shield: Shield, ribbon: Ribbon } as const;

/** One made-up credential badge, announced as "Organisation: credential". */
export function CredentialBadge({ credential }: { credential: Credential }) {
  const Shape = SHAPES[credential.shape];
  return (
    <svg viewBox="0 0 120 120" width={96} height={96} role="img" aria-label={`${credential.org}: ${credential.credential}`}>
      <g aria-hidden="true">
        <Shape c={credential} />
      </g>
    </svg>
  );
}
