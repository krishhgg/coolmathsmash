import type { ArtSymbol, PathShape } from '../../../render/rig/types';
import {
  TAU,
  circle,
  crescent,
  drawings,
  fill,
  inner,
  lerp,
  ribbonPath,
  tearPath,
  type Pt,
  type Ribbon,
  type Tear,
} from './effects';

/**
 * Fireboy's fire: the strike flame, the fireball and Fire Blast, drawn on the effect bones and as projectiles. Every
 * piece is a hot round head with pointed tongues swept back from it. The colors run from a white-yellow core in the head
 * to a deep red edge at the tips, and a ripple travels from the head out along each tongue, so the fire streams one way
 * instead of flickering in place.
 */

/** Drawings in a flicker. The ripple moves one of them along at a time and lands back on the first. */
const PHASES = [0, 1, 2, 3].map((i) => i / 4);
/** The same for the projectiles, which are seen for longer. */
const SIXTHS = [0, 1, 2, 3, 4, 5].map((i) => i / 6);

interface Tongue {
  /** Where it leaves the head and where its tip is, in the drawing's units. */
  from: Pt;
  to: Pt;
  /** Half its width at the root. */
  width: number;
  /** How far the ripple swings it, its place in the ripple (0-1), and how far the tip stretches and falls back. */
  sway: number;
  at: number;
  flick?: number;
}

const POINTS = 7;

/** A tongue of flame: widest just past its root, bending more towards its tip. */
function tongue({ from, to, width, sway, at, flick = 0.06 }: Tongue, phase: number): Ribbon {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const len = Math.hypot(dx, dy);
  const reach = 1 + flick * Math.sin(TAU * (phase + at));
  const spine: Pt[] = [];
  const widths: number[] = [];
  for (let i = 0; i < POINTS; i++) {
    const s = i / (POINTS - 1);
    const bend = sway * s ** 1.4 * Math.sin(TAU * (0.85 * s - phase + at));
    spine.push([from[0] + dx * s * reach - (dy / len) * bend, from[1] + dy * s * reach + (dx / len) * bend]);
    widths.push(i === POINTS - 1 ? 0 : width * (1 - s) ** 0.8 * (0.82 + 1.1 * s));
  }
  return { spine, widths };
}

/** A lick of flame torn off the fire, streaming from `from` to `to` and burning up on the way. */
function lick(from: Pt, to: Pt, size: number, t: number, turn = 1): Tear {
  const back = (Math.atan2(from[1] - to[1], from[0] - to[0]) * 180) / Math.PI;
  return {
    x: lerp(from[0], to[0], t),
    y: lerp(from[1], to[1], t),
    r: size * 0.55 * (1 - 0.6 * t),
    deg: back,
    tail: 2.8,
    bend: turn * 0.7,
  };
}

/** Licks and embers with their outline and hot middle. */
export function lickShapes(licks: readonly Tear[], line: number): PathShape[] {
  return [
    ...fill('fxLine', ...licks.map((t) => tearPath(t, line))),
    ...fill('fx', ...licks.map((t) => tearPath(t))),
    ...fill('fireGold', ...licks.map((t) => tearPath({ ...t, r: t.r * 0.55 }))),
  ];
}

interface Fire {
  tongues: Ribbon[];
  /** The round head, in front of the tongues' roots. */
  head: { x: number; y: number; r: number };
  licks: Tear[];
  /** The outline's width. */
  line: number;
  /** The way the tongues stream, as a unit vector: the hot layers sit against the far side of the head. */
  stream: Pt;
}

/** The layers of a fire, back to front: outline, red edge, orange body, yellow heart and white-hot core. */
function burning({ tongues, head: { x, y, r }, licks, line, stream: [sx, sy] }: Fire): PathShape[] {
  const heat = (k: number, back: number) => circle(x - sx * r * back, y - sy * r * back, r * k);
  return [
    ...fill('fxLine', ...tongues.map((t) => ribbonPath(t, line)), circle(x, y, r + line)),
    ...fill('fireEdge', ...tongues.map((t) => ribbonPath(t)), circle(x, y, r)),
    ...fill('fx', ...tongues.map((t) => ribbonPath(inner(t, 0.86, 0.74))), heat(0.88, 0.1)),
    ...fill('fxHot', ...tongues.map((t) => ribbonPath(inner(t, 0.62, 0.52))), heat(0.7, 0.2)),
    ...fill('fireGold', ...tongues.slice(0, 2).map((t) => ribbonPath(inner(t, 0.42, 0.4))), heat(0.52, 0.32)),
    ...fill('fxCore', heat(0.34, 0.44)),
    ...lickShapes(licks, line * 0.85),
  ];
}

/** How far the jet's middle tongue reaches from its base centre, in ball units. */
export const JET_TIP = 10.6;

/**
 * The strike flame, pointing up from its base at the origin, sized like the fireball (radius 3.6) so `flame()` in
 * poses.ts places it the same way. As a strike its head is on the hitbox and its tongues trail back to the limb.
 */
export const jets: PathShape[][] = PHASES.map((p) =>
  burning({
    head: { x: 0, y: 0, r: 2.7 },
    stream: [0, -1],
    line: 0.32,
    tongues: [
      tongue({ from: [0.1, -0.2], to: [0, -JET_TIP], width: 2.4, sway: 1.1, at: 0 }, p),
      tongue({ from: [-1.25, 0.6], to: [-3.1, -7.2], width: 1.5, sway: 0.65, at: 0.3, flick: 0.1 }, p),
      tongue({ from: [1.3, 0.7], to: [3.2, -5.9], width: 1.4, sway: 0.5, at: 0.65, flick: 0.12 }, p),
    ],
    licks: [
      lick([1.9, -5.6], [1.7, -8.4], 1.05, p, 1),
      lick([-2.4, -7.6], [-2.3, -11], 0.95, (p + 0.5) % 1, -1),
    ],
  }),
);

/** The fireball (radius 3.6 at scale 1, trailing towards -x). */
export const balls: PathShape[][] = SIXTHS.map((p) =>
  burning({
    head: { x: 0, y: 0, r: 3.35 },
    stream: [-1, 0],
    line: 0.34,
    tongues: [
      tongue({ from: [-0.4, 0], to: [-8.9, 0.1], width: 2.7, sway: 1, at: 0 }, p),
      tongue({ from: [0.7, -1.6], to: [-6.6, -3], width: 1.65, sway: 0.55, at: 0.35, flick: 0.12 }, p),
      tongue({ from: [0.7, 1.65], to: [-6.1, 3], width: 1.55, sway: 0.5, at: 0.7, flick: 0.12 }, p),
    ],
    licks: [lick([-6.2, -1.7], [-9.4, -2.3], 1.05, p, 1), lick([-6, 1.9], [-9, 2.4], 0.9, (p + 0.5) % 1, -1)],
  }),
);

/** One of Fire Blast's fireballs at `turn` degrees round the blast's middle, dragging a tail of fire behind it. */
function roller(turn: number): PathShape[] {
  const at = (deg: number): Pt => {
    const a = (deg * Math.PI) / 180;
    return [Math.cos(a) * 6.4 + 2, Math.sin(a) * 8.6];
  };
  const tail: Ribbon = {
    spine: [0, 1, 2, 3, 4, 5, 6].map((i) => at(turn - i * 24)),
    widths: [4.4, 4.3, 3.7, 2.9, 2, 1, 0],
  };
  const [x, y] = at(turn);
  return [
    ...fill('fxLine', ribbonPath(tail, 0.45), circle(x, y, 5.45)),
    ...fill('fx', ribbonPath(tail), circle(x, y, 5)),
    ...fill('fxHot', ribbonPath(inner(tail, 0.85, 0.7)), circle(x + 0.3, y - 0.3, 4.1)),
    ...fill('fireGold', ribbonPath(inner(tail, 0.62, 0.45)), circle(x + 0.5, y - 0.5, 3.2)),
    ...fill('fxCore', circle(x + 0.7, y - 0.8, 2.1)),
  ];
}

/**
 * Fire Blast's fire (src/fighters/fireboy/finalSmash.ts), at world scale: one flame as big as the blast's two radius-16
 * hitboxes, leading with its round front towards +x, with the two fireballs (fire1 and fire2, as in Mario Finale) rolling
 * round each other inside it.
 */
export const blasts: PathShape[][] = SIXTHS.map((p) => {
  // The two fireballs are half a turn apart, so half a turn brings them back round.
  const turn = 30 + p * 180;
  const back = Math.sin((turn * Math.PI) / 180) > 0 ? turn + 180 : turn;
  return [
    ...burning({
      head: { x: 0, y: 0, r: 17.4 },
      stream: [-1, 0],
      line: 0.75,
      tongues: [
        tongue({ from: [-3, 0], to: [-33, 0.5], width: 10, sway: 3.4, at: 0 }, p),
        tongue({ from: [2, -9], to: [-27, -13.5], width: 8.2, sway: 2.6, at: 0.36, flick: 0.1 }, p),
        tongue({ from: [2, 9.2], to: [-26, 13], width: 8, sway: 2.6, at: 0.72, flick: 0.1 }, p),
        tongue({ from: [-6, -5], to: [-31, -7], width: 5.5, sway: 2.2, at: 0.1, flick: 0.12 }, p),
        tongue({ from: [-6, 5.4], to: [-30, 7.6], width: 5.4, sway: 2.2, at: 0.55, flick: 0.12 }, p),
      ],
      licks: [
        lick([-24, -9.5], [-37, -11], 4, p, 1),
        lick([-25, 9.6], [-36, 11.5], 3.6, (p + 0.4) % 1, -1),
        lick([-30, -2.5], [-40, -3], 3, (p + 0.7) % 1, 1),
      ],
    }),
    ...roller(back),
    ...roller(back + 180),
    // The bright front it pushes ahead of it.
    ...fill('fxCore', crescent(0, 0, 16.4, -62, 62, 1.5)),
  ];
});

/** The fire in Fireboy's symbol table. Watergirl's water has the same names, so the clips they share draw either. */
export const fireSymbols: Record<string, ArtSymbol> = {
  ...drawings('fxBall', balls, 30),
  ...drawings('fxJet', jets, 24),
  /** The strike flame at a slower flicker, for flames that stand still. */
  fxFlame: { loop: PHASES.map((_, i) => `fxJet${i}`), fps: 20 },
  ...drawings('fxBlast', blasts, 20),
};
