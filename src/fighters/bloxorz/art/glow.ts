import type { ArtSymbol, ColorRef, PathShape } from '../../../render/rig/types';
import { COLLAR, COLLAR_W, RECESS, SOCKET, SOCKET_R, bracket, channel } from './body';
import { DEPTH, area, box, circle, dot, poly, smooth, turn, type Pt } from './geom';

/**
 * The light inside the block. It has no face: a small ember floats in the socket of the upper cube, and the shape it
 * burns in and how far its light spreads say how the block feels. The ember stays level while the block tumbles round
 * it, and crosses the seam to whichever cube ends up on top.
 */

/** The shapes the ember takes. */
export const EMBERS = ['calm', 'blink', 'fierce', 'wide', 'hurt', 'glad', 'dizzy', 'shut'] as const;
export type Ember = (typeof EMBERS)[number];

/** How bright the block burns: 0 out, 1 banked, 2 stirred, 3 wound up, 4 flaring. */
export type Power = 0 | 1 | 2 | 3 | 4;

/** `pts` pushed out from its middle by `by`. */
function grown(pts: Pt[], by: number): Pt[] {
  const n = pts.length;
  let turnSum = 0;
  pts.forEach(([x, y], i) => {
    const [u, v] = pts[(i + 1) % n]!;
    turnSum += x * v - u * y;
  });
  const s = turnSum > 0 ? 1 : -1;
  const normal = (a: Pt, b: Pt): Pt => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(s * (b[1] - a[1])) / len, (-s * (b[0] - a[0])) / len];
  };
  return pts.map((p, i) => {
    const [m, k] = [normal(pts[(i + n - 1) % n]!, p), normal(p, pts[(i + 1) % n]!)];
    const f = by / Math.max(0.45, 1 + dot(m, k));
    return [p[0] + (m[0] + k[0]) * f, p[1] + (m[1] + k[1]) * f];
  });
}

/** One burning shape: a soft skirt, the flame's edge, its body and its hot core. */
function burn(
  shape: Pt[],
  core: number,
  colors: [ColorRef, ColorRef, ColorRef] = ['glow', 'ember', 'core'],
): PathShape[] {
  return [
    { d: smooth(grown(shape, 0.28)), fill: colors[0] },
    { d: smooth(shape), fill: colors[1] },
    { d: smooth(grown(shape, -core)), fill: colors[2] },
  ];
}

/** Half-lidded: a heavy flat top over a round belly. */
const CALM: Pt[] = [
  [-1.55, -0.75],
  [0, -0.85],
  [1.55, -0.75],
  [1.6, 0.25],
  [0.95, 1.15],
  [0, 1.35],
  [-0.95, 1.15],
  [-1.6, 0.25],
];
const BLINK: Pt[] = [
  [-1.6, 0.1],
  [0, 0.35],
  [1.6, 0.1],
  [1.5, 0.5],
  [0, 0.75],
  [-1.5, 0.5],
];
/** The lid comes down towards the front. */
const FIERCE: Pt[] = [
  [-1.75, -1.35],
  [-0.4, -0.75],
  [0.9, -0.05],
  [1.8, 0.35],
  [1.45, 1.1],
  [0.5, 1.55],
  [-0.75, 1.45],
  [-1.55, 0.7],
];
const GLAD: Pt[] = [
  [-1.75, 0.95],
  [-1.5, -0.35],
  [-0.75, -1.2],
  [0, -1.4],
  [0.75, -1.2],
  [1.5, -0.35],
  [1.75, 0.95],
  [1.05, 0.95],
  [0.65, 0.1],
  [0, -0.2],
  [-0.65, 0.1],
  [-1.05, 0.95],
];
const SHUT: Pt[] = [
  [-1.75, -0.3],
  [0, -0.22],
  [1.75, -0.3],
  [1.75, 0.22],
  [0, 0.3],
  [-1.75, 0.22],
];

/** A cross, broken by `slip` on the hurt flicker's off beats. */
function cross(slip: number): Pt[][] {
  const bar = (deg: number, dx: number, dy: number): Pt[] =>
    box(-2.05, -0.42, 2.05, 0.42).map((p): Pt => {
      const [x, y] = turn(p, deg);
      return [x + dx, y + dy];
    });
  return [bar(42, slip, -slip * 0.4), bar(-46, -slip * 0.5, slip)];
}
const hurt = (slip: number, bright: boolean): PathShape[] => [
  ...cross(slip).map((b) => area(grown(b, 0.3), 'hurt')),
  ...cross(slip).map((b) => area(b, bright ? 'hurtHi' : 'hurt')),
  ...(bright ? cross(slip).map((b) => area(grown(b, -0.24), 'hurtCore')) : []),
];

const ringOf = (r: number, inner: number): string => circle(0, 0, r) + circle(0, 0, inner);

/** A square spiral, as if the socket's own carving had come loose and begun to turn. */
function spiral(deg: number): PathShape[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= 26; i++) {
    const a = ((deg + i * 28) * Math.PI) / 180;
    const r = 0.2 + (1.75 * i) / 26;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const d = poly(pts, false);
  return [
    { d, stroke: { color: 'glow', width: 0.85 } },
    { d, stroke: { color: 'ember', width: 0.5 } },
  ];
}

const LIT: Record<1 | 2 | 3 | 4, [ColorRef, number]> = {
  1: ['glow', 0.5],
  2: ['glow', 0.8],
  3: ['ember', 0.85],
  4: ['core', 0.95],
};

/** The socket's floor lit by its ember, in the head's space: brighter with `power`. */
function litSocket(power: 1 | 2 | 3 | 4): PathShape[] {
  const [x, y] = SOCKET;
  const [color, alpha] = LIT[power];
  return [
    {
      d: poly(box(x - SOCKET_R, y - SOCKET_R, x + SOCKET_R, y + SOCKET_R)),
      fill: {
        type: 'radial',
        cx: x,
        cy: y,
        r: SOCKET_R * 1.35,
        stops: [
          { offset: 0, color, alpha },
          { offset: 0.5, color: 'glow', alpha: alpha * 0.75 },
          { offset: 1, color: 'glow', alpha: alpha * 0.2 },
        ],
      },
    },
  ];
}

/** The brackets and the channel filled with light, in the head's space, from a wind-up on. */
function litLines(power: 2 | 3 | 4): PathShape[] {
  const [edge, body] = ({ 2: ['glowDim', 'glow'], 3: ['glow', 'ember'], 4: ['ember', 'core'] } as const)[
    power
  ];
  const parts = [bracket(1), bracket(-1), channel()];
  const thick = power === 2 ? 0 : power === 3 ? 0.14 : 0.22;
  return [...parts.map((p) => area(grown(p, thick), edge)), ...parts.map((p) => area(grown(p, -0.1), body))];
}

/** The seam's light from banked to flaring: how far it spills, its edge and its core. */
const SEAM: Record<1 | 2 | 3 | 4, { spill: number; edge: ColorRef; body: ColorRef }> = {
  1: { spill: 0, edge: 'glowDim', body: 'glow' },
  2: { spill: 0.75, edge: 'glow', body: 'ember' },
  3: { spill: 1.15, edge: 'glow', body: 'core' },
  4: { spill: 1.8, edge: 'ember', body: 'core' },
};

/** The seam across the front, centred on the block. */
function seam(power: Power): PathShape[] {
  const lens = (w: number, h: number): Pt[] => [
    [-w, 0],
    [-w * 0.7, -h],
    [w * 0.7, -h],
    [w, 0],
    [w * 0.7, h],
    [-w * 0.7, h],
  ];
  const w = COLLAR_W;
  if (power === 0) return [area(box(-w, -0.1, w, 0.1), 'glowDim')];
  const { spill, edge, body } = SEAM[power];
  return [
    ...(spill ? [area(lens(w + 0.5, spill), 'glowSoft')] : []),
    area(box(-w, -0.34, w, 0.34), edge),
    area(box(-w + 0.25, -0.17, w - 0.25, 0.17), body),
  ];
}

/** The seam where it runs back along the block's side: one unit of it, along x from the front's edge. */
function seamSide(power: Power): PathShape[] {
  if (power === 0) return [area(box(0, -0.12, 1, 0.12), 'glowDim')];
  const { edge, body } = SEAM[power];
  return [area(box(0, -SIDE, 1, SIDE), edge), area(box(0, -SIDE / 2, 1, SIDE / 2), body)];
}
/** Half its height on the collar. */
const SIDE = 0.4;

/**
 * How that runs on screen from the front's edge of a block turned `deg`: along the depth, as thick as its side is
 * wide. The cubes stand proud of the collar, so on a side seen almost edge on, one of them comes round over the far end.
 */
export function seamRun(deg: number): { rot: number; sx: number; sy: number } {
  const [x, y] = turn(DEPTH, -deg);
  const length = Math.hypot(x, y);
  // How far along the collar the side's near edge cuts across the seam, and how much of its height is over by then.
  const at = (Math.abs(y) * RECESS) / Math.max(Math.abs(x), 0.01);
  const covered = Math.min(1, Math.max(0, (at + SIDE - COLLAR) / (2 * SIDE)));
  const reach = 1 + (Math.min(1, COLLAR / Math.max(Math.abs(y), 0.01)) - 1) * covered;
  return {
    rot: (Math.atan2(DEPTH[1], DEPTH[0]) * 180) / Math.PI,
    sx: length * reach,
    sy: Math.abs(x) / length,
  };
}

/** Half the core's width, and how far out from its middle the steel rods stand. */
export const CORE_W = 4.9;
const RODS = 4.1;
/**
 * What holds the two cubes together when a blow parts them: a column of light between two steel rods, one unit tall
 * and centred, stretched to the gap.
 */
const CORE: PathShape[] = [
  {
    d: poly(box(-CORE_W, -0.5, CORE_W, 0.5)),
    fill: {
      type: 'linear',
      x0: -CORE_W,
      y0: 0,
      x1: CORE_W,
      y1: 0,
      stops: [
        { offset: 0, color: 'glow', alpha: 0.35 },
        { offset: 0.16, color: 'glow' },
        { offset: 0.34, color: 'ember' },
        { offset: 0.47, color: 'core' },
        { offset: 0.53, color: 'core' },
        { offset: 0.66, color: 'ember' },
        { offset: 0.84, color: 'glow' },
        { offset: 1, color: 'glow', alpha: 0.35 },
      ],
    },
  },
  ...([-1, 1] as const).flatMap((s): PathShape[] => [
    area(box(s * RODS - 0.62, -0.5, s * RODS + 0.62, 0.5), 'line'),
    area(box(s * RODS - 0.38, -0.5, s * RODS + 0.38, 0.5), 'metal'),
    area(box(s * RODS - 0.38, -0.5, s * RODS - 0.12, 0.5), 'metalHi'),
  ]),
];

/** The ember's light on the block's front: a pool one unit in radius, scaled by the clip. */
const HALO: PathShape[] = [
  {
    d: circle(0, 0, 1),
    fill: {
      type: 'radial',
      cx: 0,
      cy: 0,
      r: 1,
      stops: [
        { offset: 0, color: 'ember', alpha: 0.6 },
        { offset: 0.4, color: 'glow', alpha: 0.34 },
        { offset: 1, color: 'glow', alpha: 0 },
      ],
    },
  },
];

/** Light shooting out of the socket on a flare, RAY units long. */
export const RAY = 5.9;
const RAYS: PathShape[] = [0, 90, 180, 270, 45, 135, 225, 315].map((deg, i) => {
  const long = i < 4 ? RAY : 4;
  const w = i < 4 ? 0.7 : 0.5;
  return area(
    [
      [2.2, -w],
      [long, 0],
      [2.2, w],
    ].map((p) => turn(p as Pt, deg)),
    i < 4 ? 'core' : 'ember',
  );
});

export function glowSymbols(): Record<string, ArtSymbol> {
  const glint = (x: number, y: number, r: number): PathShape => ({ d: circle(x, y, r), fill: 'core' });
  return {
    emberCalm: burn(CALM, 0.5),
    emberBlink: burn(BLINK, 0.16),
    emberFierce: [...burn(FIERCE, 0.5), glint(-1.05, 0.05, 0.26)],
    emberWide: [
      { d: ringOf(1.98, 0.62), fill: 'glow' },
      { d: ringOf(1.75, 0.84), fill: 'ember' },
      { d: ringOf(1.48, 1.1), fill: 'core' },
    ],
    emberGlad: burn(GLAD, 0.24),
    emberShut: burn(SHUT, 0.14),
    hurt0: hurt(0, true),
    hurt1: hurt(0.34, true),
    hurt2: hurt(-0.2, false),
    emberHurt: { loop: ['hurt0', 'hurt0', 'hurt1', 'hurt2', 'hurt0', 'hurt2'], fps: 20 },
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`spiral${i}`, spiral(i * 60)])),
    emberDizzy: { loop: Array.from({ length: 6 }, (_, i) => `spiral${i}`), fps: 12 },
    ...Object.fromEntries(([1, 2, 3, 4] as const).map((p) => [`lit${p}`, litSocket(p)])),
    ...Object.fromEntries(([2, 3, 4] as const).map((p) => [`lines${p}`, litLines(p)])),
    ...Object.fromEntries(([0, 1, 2, 3, 4] as const).map((p) => [`seam${p}`, seam(p)])),
    ...Object.fromEntries(([0, 1, 2, 3, 4] as const).map((p) => [`seamSide${p}`, seamSide(p)])),
    core: CORE,
    halo: HALO,
    rays: RAYS,
  };
}

/** The symbol for an ember. */
export const emberName = (e: Ember) => `ember${e[0]!.toUpperCase()}${e.slice(1)}`;
