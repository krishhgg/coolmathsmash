import type { ArtSymbol, ColorRef, Key, PathShape } from '../../../render/rig/types';
import {
  TAU,
  circle,
  clamp01,
  closed,
  crescent,
  fill,
  inner,
  lerp,
  ribbonPath,
  smoothstep,
  tearPath,
  type OutlinePt,
  type Pt,
  type Ribbon,
  type Tear,
} from './effects';
import { lickShapes } from './fire';

/**
 * The swap's burst (down special, src/fighters/fireboy/swap.ts), drawn frame by frame round the figure in rig space. The
 * twin leaving is wound up in two ribbons of their own element until it closes over them in a bright shell. Fire meets
 * water, steam bursts out of the seam, and the shell breaks open on the other twin in the other element.
 *
 * Both twins share the clip, and each has its own drawings under the same names. The game changes the fighter on move
 * frame 18, which is clip frame 14.04 (the clip's 39 frames play over the move's 50). So the drawings before SWITCH show
 * the element of the twin who leaves and those from SWITCH on the element of the one who arrives. The shell hides the
 * figure on both sides of it.
 */

/** The clip frame the arriving twin is first drawn on. */
const SWITCH = 14;
/** Clip frames that start a new drawing, winding up and then bursting. */
const WIND = [1, 3, 5, 7, 9, 11, 12, 13];
const BURST = [14, 15, 16, 17, 18, 20, 22, 24, 26];
/** The clip frame the last drawing is gone on. */
const CLEAR = 28;
const FRAMES = [...WIND, ...BURST];

/** The middle of the shell, a little over the middle of the figure. */
const MIDDLE = -8;
/** Nothing is drawn under this, just over the floor line. */
const GROUND = -0.35;
const LINE = 0.3;

const front = (i: number) => `fxSwap${i}`;
const behind = (i: number) => `fxSwapBack${i}`;

/**
 * The down special's keys with the burst added on the front effect slot and the one behind the figure. A key's swaps
 * replace the ones before it, so every key gets all of them: `swapsAt` its frame, and the drawing showing then.
 */
export function withSwap(
  keys: readonly Key[],
  swapsAt: (frame: number) => Record<string, string | null>,
): Key[] {
  const frames = [...new Set([...keys.map((k) => k.frame), ...FRAMES, CLEAR])].sort((a, b) => a - b);
  return frames.map((frame) => {
    const i = frame < CLEAR ? FRAMES.filter((f) => f <= frame).length - 1 : -1;
    const drawn: Record<string, string> = i < 0 ? {} : { fx1: front(i), fxBack: behind(i) };
    return { frame, ...keys.find((k) => k.frame === frame), swaps: { ...swapsAt(frame), ...drawn } };
  });
}

/** How one element draws the burst's parts. */
export interface Element {
  /** The ribbons winding round the figure, all on the same side of it. */
  ribbons(parts: readonly Ribbon[], line: number): PathShape[];
  /** The shell closed over the figure, at `size` of its full size round MIDDLE. `t` moves its edge. */
  shell(size: number, t: number): PathShape[];
  /** The arms the shell breaks into. */
  arms(parts: readonly Ribbon[], line: number): PathShape[];
  /** Bits flying off. */
  bits(parts: readonly Tear[], line: number): PathShape[];
  /** The other element's bits, thrown clear as it is driven out. */
  driven(parts: readonly Tear[], line: number): PathShape[];
  /** The width of an arm's tip against its root: 0 for a point, more for a round end. */
  tip: number;
  /** How the bits move after the burst: down for water, up for fire, in units a frame squared. */
  pull: number;
  /** The colors of the ring the burst throws out: its edge and its middle. */
  ring: [ColorRef, ColorRef];
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/**
 * One of the two ribbons winding up round the figure: a helix seen from a little above, split where it passes from the
 * figure's front to its back.
 */
function helix(k: number, start: number): { front: Ribbon[]; back: Ribbon[] } {
  const height = lerp(2.5, 16, smoothstep(k * 1.25));
  const turns = lerp(0.8, 1.7, k);
  const spin = start + 200 + 620 * k;
  const width = lerp(0.45, 1.75, k);
  const at = (q: number): { p: Pt; depth: number; w: number } => {
    const a = rad(spin - q * turns * 360);
    const radius = lerp(7.8, 6, k) * (0.55 + 0.45 * Math.sin(Math.PI * (0.18 + 0.72 * q)));
    const depth = Math.sin(a);
    const y = GROUND - 1.6 - q * height + depth * 0.2 * radius;
    return {
      p: [Math.cos(a) * radius, y],
      depth,
      // Thin where it turns edge on at the sides, and towards both of its ends.
      w: width * (0.3 + 0.7 * Math.abs(depth)) * Math.sin(Math.PI * clamp01(0.06 + 0.9 * q)) ** 0.6,
    };
  };
  const out: { front: Ribbon[]; back: Ribbon[] } = { front: [], back: [] };
  // Where the ribbon crosses the sides, its angle is a multiple of 180 degrees.
  const crossings = [0, 1];
  for (let n = Math.ceil((spin - turns * 360) / 180); n * 180 < spin; n++)
    crossings.push((spin - n * 180) / (turns * 360));
  const cuts = crossings.filter((q) => q >= 0 && q <= 1).sort((a, b) => a - b);
  for (let i = 0; i < cuts.length - 1; i++) {
    const [q0, q1] = [cuts[i]!, cuts[i + 1]!];
    if (q1 - q0 < 0.04) continue;
    const points = Array.from({ length: 7 }, (_, j) => at(lerp(q0, q1, j / 6)));
    const ribbon = { spine: points.map((p) => p.p), widths: points.map((p, j) => (j % 6 ? p.w : 0)) };
    (points[3]!.depth > 0 ? out.front : out.back).push(ribbon);
  }
  return out;
}

/** Bits drawn in towards the figure as the ribbons wind up. */
function gathered(k: number, i: number): Tear[] {
  return [0, 1, 2, 3, 4, 5].map((j) => {
    const a = rad(-200 + j * 44 + i * 23);
    const far = lerp(11, 5.5, (k * 1.4 + j * 0.31) % 1);
    const [x, y] = [Math.cos(a) * far, Math.min(-2.6, MIDDLE + Math.sin(a) * far * 0.85)];
    return {
      x,
      y,
      r: 0.24 + 0.2 * ((j * 5) % 3),
      deg: (Math.atan2(MIDDLE - y, -x) * 180) / Math.PI,
      tail: 2.6,
    };
  });
}

/** The arms of the burst: where each leaves the shell (degrees), its length, its bend and its weight. */
const ARMS: readonly (readonly [number, number, number, number])[] = [
  [-172, 1, 0.32, 1],
  [-153, 0.78, -0.3, 0.72],
  [-134, 1.12, -0.34, 1.05],
  [-113, 0.84, -0.22, 0.7],
  [-94, 1.2, -0.12, 1.1],
  [-72, 0.86, 0.24, 0.72],
  [-49, 1.14, 0.34, 1.05],
  [-28, 0.8, 0.3, 0.74],
  [-7, 1.02, -0.32, 1],
];

/** The burst's arms `t` frames after the shell breaks (1 = the first): they shoot out, then their roots follow. */
function arms(t: number, tip: number, pull: number): Ribbon[] {
  const ease = (u: number) => 1 - (1 - clamp01(u)) ** 2.6;
  const [near, far] = [lerp(2.2, 14, ease((t - 0.6) / 8)), lerp(7, 17.5, ease((t + 0.6) / 6))];
  return ARMS.map(([deg, length, bend, weight]) => {
    const a = rad(deg);
    const [r0, r1] = [near * (0.75 + 0.25 * length), Math.max(near + 0.8, far * length)];
    const spine = [0, 1, 2, 3, 4, 5].map((i): Pt => {
      const s = i / 5;
      const r = lerp(r0, r1, s);
      const turn = a + bend * s ** 2;
      const y = MIDDLE + Math.sin(turn) * r * 0.88 + pull * t * t * 0.35 * s;
      return [Math.cos(turn) * r, Math.min(GROUND - 1.6, y)];
    });
    const w = 1.95 * weight * (1 - clamp01((t - 1) / 6.5)) ** 0.7;
    return {
      spine,
      widths: spine.map((_, i) => {
        const s = i / 5;
        if (i === 0) return 0;
        if (i === 5) return tip * w;
        // Water necks in before the drop at its tip. Fire is widest near its root and burns out to a point.
        return (
          w * (tip ? 1 - 0.62 * Math.sin((Math.PI * s) / 1.45) ** 2 : Math.sin(Math.PI * (0.3 + 0.66 * s)))
        );
      }),
    };
  });
}

/** Bits thrown out by the burst, `t` frames after it, pulled down (water) or up (fire). */
function thrown(t: number, pull: number, seed: number, size: number, until: number): Tear[] {
  if (t >= until) return [];
  return Array.from({ length: 11 }, (_, i) => {
    const a = rad(-186 + i * 19.2 + ((i * 7 + seed * 5) % 5) * 3);
    const speed = 1.15 + 0.17 * ((i * 3 + seed) % 5);
    const go = (u: number): Pt => {
      const far = 4.5 + (speed * (1 - Math.exp(-0.22 * u))) / 0.13;
      return [Math.cos(a) * far, MIDDLE + Math.sin(a) * far * 0.85 + 0.5 * pull * u * u];
    };
    const [[x, y], [px, py]] = [go(t), go(t - 0.5)];
    const r = size * (0.62 + 0.2 * ((i * 2 + seed) % 3)) * (1 - t / until) ** 0.6;
    return { x, y, r, deg: (Math.atan2(y - py, x - px) * 180) / Math.PI, tail: 2.4 };
  }).filter(({ y, r }) => y < GROUND - r && r > 0.12);
}

/** Puffs of steam: which side of the figure, where they start (x, y), how far they drift and their size. */
const PUFFS: readonly (readonly ['front' | 'back', number, number, number, number, number])[] = [
  ['back', -5.4, -11.8, -4.6, -4.2, 1.7],
  ['back', 4.9, -13, 3.6, -5, 1.5],
  ['front', -6.6, -5.6, -5.4, -1.6, 1.9],
  ['front', 6.9, -7.2, 6, -2.8, 1.65],
  ['back', -4.6, -2.2, -7.4, 0.2, 1.75],
  ['back', 5.4, -2.4, 7, 0.2, 2],
];

/** Steam where fire meets water, `t` frames after the burst: it rolls out fast, then hangs and thins away. */
function steam(t: number, back: boolean): PathShape[] {
  const out = 1 - Math.exp(-0.3 * t);
  const blobs = PUFFS.filter(([side]) => (side === 'back') === back).flatMap(
    ([, x0, y0, dx, dy, size], i) => {
      const r = size * Math.sin(Math.PI * clamp01(0.36 + (t + i * 0.7) / 17)) ** 0.75;
      if (r < 0.2) return [];
      const [x, y] = [x0 + dx * out, y0 + dy * out - 0.12 * t];
      const side = Math.sign(dx);
      return [
        [x, y, r],
        [x + side * r * 1.05, y + r * 0.28, r * 0.68],
        [x - side * r * 0.9, y + r * 0.2, r * 0.6],
        [x + side * r * 0.35, y - r * 0.72, r * 0.62],
      ] as [number, number, number][];
    },
  );
  const low = blobs.map(([x, y, r]): [number, number, number] => [x, Math.min(y, GROUND - r - 0.2), r]);
  return [
    ...fill('waterSteamLo', ...low.map(([x, y, r]) => circle(x, y, r + 0.22))),
    ...fill('waterSteam', ...low.map(([x, y, r]) => circle(x - r * 0.08, y - r * 0.1, r * 0.92))),
  ];
}

/** Half of the ring the burst throws out round the figure, seen from a little above. */
function shock(t: number, [edge, middle]: [ColorRef, ColorRef], back: boolean): PathShape[] {
  const k = clamp01(t / 7);
  if (k >= 1) return [];
  const rx = lerp(6, 16.5, 1 - (1 - k) ** 2);
  const ry = rx * 0.19;
  const width = 1.15 * (1 - k) ** 1.2;
  const y = -5.2;
  const [a0, a1] = back ? [182, 358] : [2, 178];
  return [
    ...fill(edge, crescent(0, y, rx + 0.25, a0, a1, width + 0.55, ry + 0.25)),
    ...fill(middle, crescent(0, y, rx, a0, a1, width, ry)),
  ];
}

/** Drawing `i` of the burst for one element: in front of the figure, and behind it. */
function drawSwap(own: Element, i: number): [PathShape[], PathShape[]] {
  const frame = FRAMES[i]!;
  if (frame < SWITCH) {
    const k = frame / (SWITCH - 1);
    const [a, b] = [helix(k, 0), helix(k, 180)];
    const size = frame < 11 ? 0 : lerp(0.76, 1, (frame - 11) / (SWITCH - 1 - 11));
    const closing = clamp01((frame - 11) / 2);
    return [
      [
        ...(size ? own.shell(size, i) : []),
        ...own.ribbons([...a.front, ...b.front], LINE),
        ...(closing < 1 ? own.bits(gathered(k, i), 0.2) : steam(0, false)),
      ],
      [...(closing ? steam(0, true) : []), ...own.ribbons([...a.back, ...b.back], LINE)],
    ];
  }
  const t = frame - SWITCH;
  const driven = thrown(1.6 * t + 1.2, -own.pull * 0.4, 3, 1, 13);
  if (t === 0)
    return [
      [...own.driven(driven, 0.24), ...own.shell(1, i), ...steam(0, false)],
      [...steam(0, true), ...shock(0.3, own.ring, true)],
    ];
  const flung = thrown(t, own.pull, 1, 1, 13.5);
  const open = t < 6.5 ? arms(t, own.tip, own.pull) : [];
  return [
    [
      ...own.driven(
        driven.filter((_, j) => j % 2 === 0),
        0.24,
      ),
      ...own.arms(
        open.filter((_, j) => j % 2 === 0),
        LINE,
      ),
      ...shock(t, own.ring, false),
      ...own.bits(
        flung.filter((_, j) => j % 2 === 0),
        0.24,
      ),
      ...steam(t, false),
    ],
    [
      ...shock(t, own.ring, true),
      ...steam(t, true),
      ...own.arms(
        open.filter((_, j) => j % 2 === 1),
        LINE,
      ),
      ...own.driven(
        driven.filter((_, j) => j % 2 === 1),
        0.24,
      ),
      ...own.bits(
        flung.filter((_, j) => j % 2 === 1),
        0.24,
      ),
    ],
  ];
}

/**
 * The burst's symbols for one element. Each pair of drawings is made the first time either is shown, which takes one to
 * four milliseconds. Made on import, all of them would cost more than the rest of the twins' effects together.
 */
export function swapSymbols(own: Element): Record<string, ArtSymbol> {
  const symbols: Record<string, ArtSymbol> = {};
  FRAMES.forEach((_, i) => {
    let drawn: [PathShape[], PathShape[]] | undefined;
    const layer = (n: 0 | 1) => ({
      enumerable: true,
      configurable: true,
      get: () => (drawn ??= drawSwap(own, i))[n],
    });
    Object.defineProperties(symbols, { [front(i)]: layer(0), [behind(i)]: layer(1) });
  });
  return symbols;
}

/** A shell point `deg` round it at `k` of its width, `size` of full size. Its outer edge (k = 1.1) rests on the floor. */
export function onShell(deg: number, k: number, size: number): Pt {
  const a = rad(deg);
  const y = MIDDLE + Math.sin(a) * 8.1 * k * size;
  return [Math.cos(a) * 6.7 * k * size, Math.min(y, 0.04 - (1.1 - k) * 3)];
}

/** The shell's glow still turning inside it, as two pairs of curls. */
export function glow(t: number, size: number): string[] {
  const at = t * 47;
  const curl = (from: number, r: number, width: number) =>
    crescent(0, MIDDLE, r * size, at + from, at + from + 125, width * size, r * 1.2 * size);
  return [curl(0, 3.7, 0.95), curl(180, 3.7, 0.95), curl(70, 1.9, 0.6), curl(250, 1.9, 0.6)];
}

/** Fire's shell: a round flame whose tongues whip up round it. */
function fireShell(size: number, t: number): PathShape[] {
  const flame = (k: number, reach: number): string => {
    const pts: OutlinePt[] = [];
    for (let i = 0; i < 9; i++) {
      const deg = 90 + i * 40;
      const up = 0.5 - 0.5 * Math.sin(rad(deg));
      const flick = 0.8 + 0.4 * Math.sin(TAU * (i * 0.37 + t * 0.29));
      const [x, y] = onShell(deg, k, size);
      const [vx, vy] = onShell(deg + 16, k * 0.97, size);
      const [tx, ty] = onShell(deg + 27, k * (1.02 + reach * up * flick), size);
      pts.push(
        [x, y],
        [vx, vy],
        ...(up > 0.2 ? ([[tx, ty - reach * up * 2 * size, 'tip']] as OutlinePt[]) : []),
      );
    }
    return closed(pts);
  };
  return [
    ...fill('fxLine', flame(1.1, 0.42)),
    ...fill('fireEdge', flame(1.05, 0.38)),
    ...fill('fx', flame(0.97, 0.3)),
    ...fill('fxHot', flame(0.87, 0.24)),
    ...fill('fireGold', flame(0.76, 0.18)),
    ...fill('fxCore', flame(0.62, 0.1)),
    ...fill('fireGold', ...glow(t, size)),
  ];
}

/** A bit flying off as flame, its point leading and its round end behind. */
export const streaming = (t: Tear): Tear => ({ ...t, deg: t.deg + 180, bend: 0.5 });

const fire: Element = {
  tip: 0,
  pull: -0.075,
  ring: ['fx', 'fxCore'],
  shell: fireShell,
  ribbons: (parts, line) => [
    ...fill('fxLine', ...parts.map((r) => ribbonPath(r, line))),
    ...fill('fireEdge', ...parts.map((r) => ribbonPath(r))),
    ...fill('fx', ...parts.map((r) => ribbonPath(inner(r, 0.94, 0.8, 0.06)))),
    ...fill('fireGold', ...parts.map((r) => ribbonPath(inner(r, 0.84, 0.5, 0.16)))),
    ...fill('fxCore', ...parts.map((r) => ribbonPath(inner(r, 0.72, 0.24, 0.28)))),
  ],
  arms: (parts, line) => [
    ...fill('fxLine', ...parts.map((r) => ribbonPath(r, line))),
    ...fill('fireEdge', ...parts.map((r) => ribbonPath(r))),
    ...fill('fx', ...parts.map((r) => ribbonPath(inner(r, 0.88, 0.8, 0.03)))),
    ...fill('fireGold', ...parts.map((r) => ribbonPath(inner(r, 0.7, 0.54, 0.05)))),
    ...fill('fxCore', ...parts.map((r) => ribbonPath(inner(r, 0.48, 0.3, 0.07)))),
  ],
  bits: (parts, line) => lickShapes(parts.map(streaming), line),
  driven: (parts, line) => [
    ...fill('waterDeep', ...parts.map((t) => tearPath(t, line))),
    ...fill('waterBody', ...parts.map((t) => tearPath(t))),
    ...fill('waterSteam', ...parts.map((t) => circle(t.x - t.r * 0.25, t.y - t.r * 0.3, t.r * 0.36))),
  ],
};

export const fireSwap = swapSymbols(fire);
