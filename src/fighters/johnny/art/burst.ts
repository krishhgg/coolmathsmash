import type { Paint, PathShape } from '../../../render/rig/types';
import { glint } from './props';
import { ellipse, poly, star, type P } from './shapes';

/**
 * Upgraded Laser's burst, in its own space with the hit's centre on the origin. A solid crackling energy ring marks
 * the edge of the 14-unit hit, with coin-gold sparks riding it. Inside, a faint glow and a see-through star with an
 * inked outline pulse over the fighters the loops pull to the centre, so they still read: matches draw entities over
 * fighters. The match plays the loop on the burst's age at 12 fps, five frames a drawing, so its seven drawings cover the
 * burst's 30 frames once: it opens, pulses through the looping hits (ages 1-28) and swells into the finisher (29-30).
 * The hit is the same size all through, so every drawing reaches it; art/index.test.ts checks that.
 */

/** The burst hit's radius: Limit Blade Beam's 14 (upgrade.ts, MEGA_LASER.burstRadius). */
export const BURST_RADIUS = 14;
const R = BURST_RADIUS;

/** Per drawing: the star's reach and the ring's inner edge (fractions of R), the star's turn, the glow's strength. */
const DRAWINGS: { star: number; ring: number; turn: number; glow: number }[] = [
  { star: 0.6, ring: 0.88, turn: 0, glow: 0.7 },
  { star: 0.76, ring: 0.85, turn: 14, glow: 0.85 },
  { star: 0.68, ring: 0.87, turn: 28, glow: 0.75 },
  { star: 0.78, ring: 0.85, turn: 42, glow: 0.85 },
  { star: 0.7, ring: 0.87, turn: 56, glow: 0.75 },
  { star: 0.84, ring: 0.83, turn: 70, glow: 0.9 },
  { star: 0.95, ring: 0.8, turn: 84, glow: 1 },
];

/** A closed zigzag round the origin: `count` points alternating `r` +- `jag`, the first at `deg` degrees. */
function zigzag(r: number, jag: number, count: number, deg: number): P[] {
  return Array.from({ length: count }, (_, i) => {
    const a = ((deg + (i * 360) / count) * Math.PI) / 180;
    const rr = r + (i % 2 ? -jag : jag);
    return [Math.cos(a) * rr, Math.sin(a) * rr];
  });
}

/** A bolt of lightning along the ring: a jagged sliver from `deg` round to `deg + span`, `r` from the middle. */
function arc(r: number, deg: number, span: number, width: number): string {
  const [out, back]: [P[], P[]] = [[], []];
  const steps = 7;
  for (let i = 0; i <= steps; i++) {
    const a = ((deg + (span * i) / steps) * Math.PI) / 180;
    const w = (width / 2) * Math.sin((Math.PI * i) / steps);
    const jag = (i % 2 ? 1 : -1) * R * 0.022;
    out.push([Math.cos(a) * (r + jag + w), Math.sin(a) * (r + jag + w)]);
    back.unshift([Math.cos(a) * (r + jag - w), Math.sin(a) * (r + jag - w)]);
  }
  return poly([...out, ...back]);
}

/** A flat see-through fill: the same colour and `alpha` from the centre out to `r` (flat fills are opaque). */
function tint(color: string, alpha: number, r: number): Paint {
  return {
    type: 'radial',
    cx: 0,
    cy: 0,
    r,
    stops: [
      { offset: 0, color, alpha },
      { offset: 1, color, alpha },
    ],
  };
}

function burst({ star: reach, ring, turn, glow }: (typeof DRAWINGS)[number]): PathShape[] {
  const crackle = turn / 7;
  const tip = R * reach;
  return [
    // The glow: faintest at the centre, where the loops hold the fighters, stronger out to the ring.
    {
      d: ellipse(0, 0, R),
      fill: {
        type: 'radial',
        cx: 0,
        cy: 0,
        r: R,
        stops: [
          { offset: 0, color: 'laserHi', alpha: 0.12 * glow },
          { offset: 0.55, color: 'laser', alpha: 0.2 * glow },
          { offset: 1, color: 'laser', alpha: 0.35 * glow },
        ],
      },
    },
    // The ring: a jagged outer edge just round the hit's edge and a jagged inner edge (the hole) inside it.
    {
      d: poly(zigzag(R * 1.0, R * 0.025, 36, crackle)) + poly(zigzag(R * ring, R * 0.02, 36, crackle + 5)),
      fill: 'laser',
      stroke: { color: 'laserLo', width: 0.3 },
    },
    {
      d:
        poly(zigzag(R * (ring + 0.085), R * 0.014, 36, crackle + 2.5)) +
        poly(zigzag(R * (ring + 0.035), R * 0.008, 36, crackle + 5)),
      fill: 'laserHi',
    },
    // Lightning crawling round inside the ring.
    ...[0, 120, 240].flatMap((a) => [
      { d: arc(R * (ring - 0.06), a + turn * 3, 64, 0.6), fill: 'laserLo' },
      { d: arc(R * (ring - 0.06), a + turn * 3 + 4, 56, 0.3), fill: 'laserHi' },
    ]),
    // The star: an inked outline over a see-through fill, so the fighters it holds show through.
    {
      d: star(0, 0, tip, tip * 0.5, 10, turn - 90),
      fill: {
        type: 'radial',
        cx: 0,
        cy: 0,
        r: tip,
        stops: [
          { offset: 0, color: 'laserHi', alpha: 0.15 },
          { offset: 0.5, color: 'laser', alpha: 0.25 },
          { offset: 1, color: 'laser', alpha: 0.55 },
        ],
      },
      stroke: { color: 'laser', width: 0.2 },
    },
    { d: star(0, 0, tip * 0.62, tip * 0.34, 10, turn - 72), fill: tint('laserHi', 0.2, tip * 0.62) },
    ...[0, 60, 120, 180, 240, 300].flatMap((deg, i) => {
      const a = ((deg + turn * 2) * Math.PI) / 180;
      const [x, y] = [Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93];
      const size = 0.95 - 0.25 * (i % 2);
      return [glint(x, y, size, 'coinLo'), glint(x, y, size * 0.72, 'coinHi')];
    }),
  ];
}

export const burstSymbols: Record<string, PathShape[]> = Object.fromEntries(
  DRAWINGS.map((d, k) => [`laserBurst${k}`, burst(d)]),
);
export const BURST_LOOP = { loop: DRAWINGS.map((_, k) => `laserBurst${k}`), fps: 12 };
