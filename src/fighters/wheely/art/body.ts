import type { PathShape } from '../../../render/rig/types';
import { C, curve, ellipse, fill, glow, grad, poly, rad, rod, taper, type Node, type Pt } from './draw';
import {
  flat,
  grow,
  laid,
  onFront,
  onSide,
  onTop,
  outline,
  skin,
  where,
  type Lay,
  type Panel,
  type Skin,
  type V3,
  type View,
} from './model';

/**
 * Wheely's body in any view. The hull is the lower body with its nose, the cabin the glasshouse over it, and a wing
 * bulges over each wheel. Everything on them (windows, doors, lamps, the race number) is laid on the panel it belongs
 * to, so it turns with it.
 */

export const HULL: Panel = {
  a: 8.0,
  b: 4.15,
  h: 2.55,
  cx: 0,
  cy: 3.7,
  p: 2.9,
  n: 2.7,
  taper: (up) => 1 - 0.05 * up * up - 0.03 * up,
  warp: ([x, y, z]) => {
    const drop =
      x > -1 ? Math.min(1.1, ((x + 1) / 5) ** 1.6 * 0.72) : x < -3.5 ? ((-3.5 - x) / 4) ** 2 * 0.4 : 0;
    return [x, y - drop * Math.max(0, (y - 3.2) / 3.3), z];
  },
};
export const CABIN: Panel = {
  a: 5.25,
  b: 3.8,
  h: 4.45,
  cx: -1.45,
  cy: 5.3,
  p: 3.3,
  n: 2.9,
  taper: (up) => 1 - 0.17 * Math.max(0, up) ** 1.5,
  rake: (up) => -0.45 * Math.max(0, up) ** 1.6,
};
/** The axles, ahead of the middle and behind it, the tyres' outer walls and the wheel size. */
export const AXLE = { front: 3.75, back: -4.95 };
export const TRACK = 4.2;
export const TYRE = { r: 2.0, wide: 1.75 };
const ARCH = 2.36;

const wing = (end: 1 | -1, side: 1 | -1): Panel => ({
  a: end > 0 ? 2.85 : 2.95,
  b: 1.6,
  h: end > 0 ? 2.25 : 2.5,
  cx: end > 0 ? AXLE.front : AXLE.back,
  cy: end > 0 ? 3.45 : 3.6,
  cz: side * 3.0,
  p: 2.5,
  n: 2.4,
});

/** The key light, up and to the left and well in front: [right, up, towards the viewer]. */
const LIGHT: V3 = [-0.42, 0.62, 0.66];

/** Glossy paint over a skin: the ground it mirrors, the bright line of the horizon, the sky on top and the sun. */
function gloss(
  s: Skin,
  {
    rim = true,
    top = 0.8,
    sun = 0.5,
    cut,
  }: { rim?: boolean; top?: number; sun?: number; cut?: (k: number) => number } = {},
): PathShape[] {
  const m = s.nx.length;
  const [mirror, lit, shine] = [new Float64Array(m), new Float64Array(m), new Float64Array(m)];
  for (let k = 0; k < m; k++) {
    const [x, y, z] = [s.nx[k]!, s.ny[k]!, s.nz[k]!];
    // How high the thing the panel mirrors is: below 0 is the ground, 0 the horizon, 1 straight up.
    mirror[k] = 2 * z * y;
    lit[k] = x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2];
    shine[k] = 2 * z * x * LIGHT[0] + 2 * z * y * LIGHT[1] + (2 * z * z - 1) * LIGHT[2];
  }
  const out: PathShape[] = [];
  const layer = (color: string, field: (k: number) => number, least?: number) => {
    const d = where(s, cut ? (k) => Math.min(field(k), cut(k)) : field, 0.42, least);
    if (d) out.push(fill(d, color));
  };
  layer('paintLo', (k) => Math.max(-mirror[k]!, 0.02 - lit[k]!));
  layer('paintDeep', (k) => Math.max(-0.56 - mirror[k]!, -0.24 - lit[k]!));
  layer('paintHi', (k) =>
    Math.max(
      Math.min(mirror[k]! - 0.05, 0.22 - mirror[k]!, lit[k]! - 0.3),
      Math.min(s.ny[k]! - top, lit[k]! - 0.4),
    ),
  );
  // The sun: one long glint where the panel throws the light straight at the viewer, and a dot beside it.
  let best = -1;
  for (let k = 0; k < m; k++) if (s.nz[k]! > 0.25 && (best < 0 || shine[k]! > shine[best]!)) best = k;
  if (sun && best >= 0 && shine[best]! > 0.9) {
    const [x, y] = [s.x[best]!, s.y[best]!];
    out.push(fill(ellipse(x, y, sun, sun * 0.42, -24), 'shine'));
    out.push(fill(ellipse(x - sun * 1.35, y + sun * 0.72, sun * 0.24, sun * 0.2, -24), 'shine'));
  }
  if (rim)
    layer('rim', (k) =>
      Math.min(0.36 - s.nz[k]!, s.nz[k]! - 0.13, s.nx[k]! - 0.74, 0.4 - s.ny[k]!, s.ny[k]! + 0.62),
    );
  return out;
}

const cabinSide: Lay = (x, y) => onSide(CABIN, x, y);
const cabinFront: Lay = (u, y) => onFront(CABIN, -u, y);
const cabinBack: Lay = (u, y) => onFront(CABIN, u, y, -1);
const hullSide: Lay = (x, y) => onSide(HULL, x, y);
const hullBack: Lay = (u, y) => onFront(HULL, u, y, -1);
const hullTop: Lay = (x, z) => onTop(HULL, x, -z);
/** The flat outer side the wheels sit in. */
const wall: Lay = (x, y) => [x, y, TRACK + 0.32];

type Layer = PathShape[];
/** `nodes` laid on the car and filled. */
const patch = (nodes: Node[], lay: Lay, view: View, color: PathShape['fill']): Layer => {
  const p = laid(nodes, lay, view);
  return p && color ? [fill(curve(p), color)] : [];
};
/** A seam or crease along `nodes`, tapered at both ends. */
const seam = (nodes: Node[], lay: Lay, view: View, color: string, thick: number): Layer => {
  const p = laid(nodes, lay, view, false);
  return p && p.length > 2
    ? [
        fill(
          taper(
            p.map(([x, y]): Pt => [x, y]),
            thick,
            0.4,
          ),
          color,
        ),
      ]
    : [];
};
/** The middle and size on screen of a laid drawing, for gradients. */
const span = (nodes: Node[], lay: Lay, view: View): [Pt, Pt] => {
  const p = laid(nodes, lay, view, true, 2) ?? [[0, 0]];
  const [xs, ys] = [p.map((q) => q[0]), p.map((q) => q[1])];
  return [
    [Math.min(...xs), Math.min(...ys)],
    [Math.max(...xs), Math.max(...ys)],
  ];
};

// ---------------------------------------------------------------- the cabin

/** The side windows, the back one and the door's. */
const REAR_WINDOW: Node[] = [
  C(-5.6, 6.0),
  [-5.3, 7.5],
  [-4.65, 8.55],
  [-3.9, 8.9],
  C(-2.55, 8.98),
  C(-2.5, 6.0),
];
const DOOR_WINDOW: Node[] = [C(-1.8, 6.0), C(-1.8, 9.0), [-0.6, 8.95], [0.15, 8.6], [0.85, 7.6], C(1.3, 6.0)];
const WINDSCREEN: Node[] = [
  C(-2.6, 5.5),
  [-2.55, 7.6],
  [-2.2, 8.75],
  [-1.3, 9.1],
  [0, 9.15],
  [1.3, 9.1],
  [2.2, 8.75],
  [2.55, 7.6],
  C(2.6, 5.5),
];

/** `nodes` grown by `by` about its middle, for a frame round a window. */
const grown = (nodes: Node[], by: number): Node[] => {
  const xs = nodes.map((q) => q[0]);
  const ys = nodes.map((q) => q[1]);
  const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const [w, h] = [(Math.max(...xs) - Math.min(...xs)) / 2, (Math.max(...ys) - Math.min(...ys)) / 2];
  return nodes.map(([x, y, c]) => {
    const q = [cx + (x - cx) * (1 + by / w), cy + (y - cy) * (1 + by / h)] as const;
    return c ? [...q, 1] : q;
  });
};

/** A window: rubber frame, tinted glass, what is inside, and the sky across it. */
function pane(nodes: Node[], lay: Lay, view: View, inside: Layer, streaks: [number, number][]): Layer {
  if (!laid(nodes, lay, view)) return [];
  const [[, y0], [, y1]] = span(nodes, lay, view);
  const [lo, hi] = [6.05, 9.0];
  return [
    ...patch(grown(nodes, 0.26), lay, view, 'frame'),
    ...patch(nodes, lay, view, grad([0, y0], [0, y1], [0, 'glass'], [1, 'glassLo'])),
    ...inside,
    ...streaks.flatMap(([x, w]) =>
      patch(
        [C(x, lo), C(x + w, lo), C(x + w + 1.15, hi), C(x + 1.15, hi)],
        lay,
        view,
        grad([0, y0], [0, y1], [0, 'glassHi', 0.85], [1, 'glassHi', 0.15]),
      ),
    ),
  ];
}

export function cabin(view: View): PathShape[] {
  const s = skin(CABIN, view, 49, 25);
  const shape = outline(s);
  const seat = (x: number): Layer =>
    patch(
      [
        C(x, 6.0),
        [x - 0.15, 7.2],
        [x + 0.1, 7.9],
        [x + 0.6, 8.05],
        [x + 0.95, 7.7],
        [x + 0.85, 6.9],
        C(x + 1.0, 6.0),
      ],
      cabinSide,
      view,
      'seat',
    );
  const wheel = laid(
    [
      [0.75, 6.0],
      [0.8, 6.7],
      [1.05, 7.25],
      [1.3, 7.2],
      [1.35, 6.6],
    ],
    cabinSide,
    view,
    false,
  );
  return [
    fill(curve(grow(shape, ...INK)), 'line'),
    ...painted(s, shape, { top: 0.72 }),
    ...pane(REAR_WINDOW, cabinSide, view, seat(-4.1), [[-5.0, 0.35]]),
    ...pane(
      DOOR_WINDOW,
      cabinSide,
      view,
      [
        ...seat(-1.35),
        ...(wheel
          ? [
              rod(
                wheel.map(([x, y]): Pt => [x, y]),
                'cabinLine',
                0.2,
              ),
            ]
          : []),
      ],
      [
        [-1.35, 0.6],
        [-0.4, 0.22],
      ],
    ),
    ...pane(
      [C(-2.4, 5.8), [-2.3, 7.6], [-1.6, 8.6], [0, 8.8], [1.6, 8.6], [2.3, 7.6], C(2.4, 5.8)],
      cabinBack,
      view,
      [],
      [[-1.4, 0.6]],
    ),
    ...seam(
      [
        [-2.1, 5.4],
        [-2.08, 7.5],
        [-2.0, 9.4],
      ],
      cabinSide,
      view,
      'seam',
      0.14,
    ),
    ...windscreen(view),
    ...mirrors(view),
    ...rack(view),
  ];
}

/** The wing mirrors on their stalks. They stick out like ears. */
function mirrors(view: View): Layer {
  if (view.yaw < -20) return [];
  return ([-1, 1] as const).flatMap((side) => {
    const [x0, y0] = flat([2.6, 6.5, side * 3.3], view);
    const [x1, y1] = flat([2.3, 6.9, side * (side > 0 ? 4.4 : 4.35)], view);
    const lean = side * -14;
    return [
      rod(
        [
          [x0, y0],
          [x1, y1],
        ],
        'line',
        0.5,
      ),
      fill(ellipse(x1, y1, 0.78, 0.66, lean), 'line'),
      fill(ellipse(x1, y1, 0.56, 0.45, lean), 'paint'),
      fill(ellipse(x1 + 0.06, y1 + 0.17, 0.44, 0.23, lean), 'paintLo'),
      fill(ellipse(x1 - 0.14, y1 - 0.16, 0.25, 0.13, lean), 'shine'),
    ];
  });
}

/** The roof rack: two wooden rails on steel feet, with slats across. */
function rack(view: View): PathShape[] {
  const top = (x: number, z: number, up = 0): Pt => flat([CABIN.cx + x, 9.72 + up - 0.02 * x * x, z], view);
  const rail = (z: number): Layer => {
    const p = [-3.1, -2.2, -1.1, 0, 1.0, 1.9].map((x) => top(x, z, 0.32));
    return [
      ...[-2.3, 1.2].map((x) => rod([top(x, z * 0.96, -0.5), top(x, z, 0.3)], 'chromeLine', 0.5)),
      ...[-2.3, 1.2].map((x) => rod([top(x, z * 0.96, -0.4), top(x, z, 0.3)], 'chrome', 0.2)),
      rod(p, 'rackLine', 0.66),
      rod(p, 'rack', 0.36),
      rod(
        p.slice(0, 4).map(([x, y]): Pt => [x, y - 0.1]),
        'rackHi',
        0.1,
      ),
    ];
  };
  return [
    ...rail(-2.1),
    ...[-2.5, -0.7, 1.1].flatMap((x) => {
      const p = [-2.1, -1, 0, 1, 2.1].map((z) => top(x, z, 0.34));
      return [rod(p, 'rackLine', 0.52), rod(p, 'rack', 0.24)];
    }),
    ...rail(2.1),
  ];
}

/** The windscreen, dark inside so the eyes stand out. */
function windscreen(view: View): Layer {
  if (!laid(WINDSCREEN, cabinFront, view)) return [];
  const [[, y0], [, y1]] = span(WINDSCREEN, cabinFront, view);
  return [
    ...patch(grown(WINDSCREEN, 0.3), cabinFront, view, 'frame'),
    ...patch(WINDSCREEN, cabinFront, view, grad([0, y0], [0, y1], [0, 'screen'], [1, 'screenLo'])),
  ];
}

// ---------------------------------------------------------------- the hull

/** A flat disc on the car: middle `c`, facing `turn` degrees out from straight ahead, radius `r`. */
function disc(c: V3, turn: number, r: number, view: View, count = 20): Pt[] {
  const [fx, fz] = [Math.cos(rad(turn)), Math.sin(rad(turn))];
  return Array.from({ length: count }, (_, i): Pt => {
    const a = rad((360 * i) / count);
    const [side, up] = [r * Math.cos(a), r * Math.sin(a)];
    return flat([c[0] - fz * side, c[1] + up, c[2] + fx * side], view);
  });
}
const middle = (list: readonly Pt[]): Pt => [
  list.reduce((s, q) => s + q[0], 0) / list.length,
  list.reduce((s, q) => s + q[1], 0) / list.length,
];

/** Where the headlamps sit and which way each faces: the near one is turned out towards the viewer. */
const LAMPS: { at: V3; turn: number }[] = [
  { at: [7.0, 5.0, -2.75], turn: -18 },
  { at: [6.85, 5.0, 2.8], turn: 26 },
];

/** A lamp's ring of radius `r`, `out` ahead of its seat. */
const lampRing = ({ at, turn }: (typeof LAMPS)[number], r: number, out: number, view: View): Pt[] =>
  disc([at[0] + out * Math.cos(rad(turn)), at[1], at[2] + out * Math.sin(rad(turn))], turn, r, view);

/** A headlamp: a chrome ring, a warm bulb behind ribbed glass, and the glass's own glint. */
function lamp(seat: (typeof LAMPS)[number], view: View): Layer {
  if (Math.sin(rad(view.yaw + seat.turn)) < 0.12) return [];
  const ring = (r: number, out: number) => lampRing(seat, r, out, view);
  const lens = ring(0.84, 0.55);
  const [cx, cy] = middle(lens);
  const wide = Math.max(...lens.map((q) => q[0])) - cx;
  const rib = (k: number) =>
    rod(
      [
        [cx + k * wide, cy - 0.7 * Math.sqrt(1 - k * k)],
        [cx + k * wide * 1.15, cy],
        [cx + k * wide, cy + 0.7 * Math.sqrt(1 - k * k)],
      ],
      'lampMid',
      0.07,
    );
  return [
    fill(curve(ring(1.2, 0.1)), 'line'),
    fill(curve(ring(1.24, 0.35)), 'line'),
    fill(
      curve(ring(1.08, 0.4)),
      grad(
        [cx, cy - 1.1],
        [cx, cy + 1.1],
        [0, 'chromeHi'],
        [0.4, 'chrome'],
        [0.5, 'chromeLo'],
        [0.64, 'chromeLo'],
        [0.7, 'chrome'],
        [1, 'chromeHi'],
      ),
    ),
    fill(
      curve(lens),
      glow(cx, cy + 0.2, 0.95, [0, 'lampCore'], [0.4, 'lampHi'], [0.75, 'lampMid'], [1, 'lampLo']),
    ),
    rib(-0.5),
    rib(0.05),
    rib(0.55),
    fill(ellipse(cx - wide * 0.36, cy - 0.4, wide * 0.32, 0.16, -26), 'white'),
  ];
}

/** A rounded bar along points on the car: outline, body, underside and two top lights. */
function bar(
  at: V3[],
  r: number,
  view: View,
  k: { line: string; base: string; lo: string; hi: string; shine: string },
): Layer {
  let p = at.map((q) => flat(q, view));
  // It stops where it turns out of sight round the far corner.
  const turn = p.findIndex(([x], i) => i > 1 && x < p[i - 1]![0] + 0.02);
  if (turn > 1) p = p.slice(0, turn);
  if (p.length < 3) return [];
  const pipe = (r1: number, dy = 0, from = 0, to = 1): string => {
    const q = p.slice(Math.round(from * (p.length - 1)), Math.round(to * (p.length - 1)) + 1);
    const m = q.length - 1;
    const n = q.map((_, i): Pt => {
      const [a, b] = [q[Math.max(0, i - 1)]!, q[Math.min(m, i + 1)]!];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    });
    const side = (s: 1 | -1) => q.map(([x, y], i): Pt => [x + s * r1 * n[i]![0], y + dy + s * r1 * n[i]![1]]);
    const cap = (i: number, s: 1 | -1): Pt[] =>
      [-54, -18, 18, 54].map((deg): Pt => {
        const [c, t] = [Math.cos(rad(deg)), Math.sin(rad(deg)) * s];
        return [
          q[i]![0] + r1 * (s * c * n[i]![1] + t * n[i]![0]),
          q[i]![1] + dy + r1 * (-s * c * n[i]![0] + t * n[i]![1]),
        ];
      });
    return curve([...side(-1), ...cap(m, 1), ...side(1).reverse(), ...cap(0, -1)]);
  };
  return [
    fill(pipe(r + 0.24), k.line),
    fill(pipe(r), k.base),
    fill(pipe(r * 0.42, r * 0.5, 0.03, 0.97), k.lo),
    fill(pipe(r * 0.26, -r * 0.42, 0.06, 0.94), k.hi),
    fill(pipe(r * 0.11, -r * 0.5, 0.3, 0.7), k.shine),
  ];
}
const BUMPER = { line: 'bumperLine', base: 'bumper', lo: 'bumperLo', hi: 'bumperHi', shine: 'bumperShine' };

/** Points round the nose (or the tail) `out` from the hull at height `y`, from the near side to the far one. */
function round(end: 1 | -1, y: number, out: number, from: number, to: number, count = 17): V3[] {
  return Array.from({ length: count }, (_, i) => {
    const a = rad(from + ((to - from) * i) / (count - 1));
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const p = 2 / HULL.p;
    return [
      end * (HULL.a + out) * Math.sign(c) * Math.abs(c) ** p,
      y,
      (HULL.b + out) * Math.sign(s) * Math.abs(s) ** p,
    ];
  });
}

/** The front bumper, his lower lip. */
export const bumper = (view: View): PathShape[] =>
  view.yaw > 0 ? bar(round(1, 1.12, 0.45, 44, -75), 0.42, view, BUMPER) : [];

/** The number's white disc and the slanted 1 on it, on the door. */
function number(lay: Lay, view: View, x = -0.4, y = 4.0, r = 1.52): Layer {
  const ring = (k: number): Node[] =>
    Array.from({ length: 16 }, (_, i) => [
      x + k * Math.cos((i * Math.PI) / 8),
      y + k * Math.sin((i * Math.PI) / 8),
    ]);
  const one: Node[] = [
    C(-0.78, 0.4),
    C(0.02, 1.16),
    C(0.64, 1.16),
    C(0.38, -1.16),
    C(-0.4, -1.16),
    C(-0.18, 0.28),
    C(-0.62, -0.02),
  ];
  const shadow = Array.from({ length: 9 }, (_, i): Node => {
    const a = rad(-160 + 17.5 * i);
    const q = [x + r * Math.cos(a), y + r * Math.sin(a)] as const;
    return i === 0 || i === 8 ? [...q, 1] : q;
  });
  return [
    ...patch(ring(r + 0.24), lay, view, 'badgeLine'),
    ...patch(ring(r), lay, view, 'badge'),
    ...patch(shadow, lay, view, 'badgeLo'),
    ...patch(
      one.map(([u, v, c]): Node => (c ? [x + u, y + v, 1] : [x + u, y + v])),
      lay,
      view,
      'digit',
    ),
  ];
}

/** A panel's paint and everything it mirrors. */
const painted = (s: Skin, shape: Node[], o?: Parameters<typeof gloss>[1]): Layer => [
  fill(curve(shape), 'paint'),
  ...gloss(s, o),
];
/** The silhouette's line: thin towards the light, heavy on the shaded side. */
const INK = [0.24, 0.42] as const;

/** The lower body and the far wings, with the far lamp, the door and the number. The tyres go over it. */
export function hull(view: View): PathShape[] {
  const s = skin(HULL, view, 49, 25);
  const far = farWings(view).map((panel) => skin(panel, view, 25, 13));
  const body = outline(s);
  const shape = far.map((q) => outline(q));
  const tail = view.yaw < 0;
  return [
    ...wingEdge(view),
    ...pipe(view),
    ...[...shape, body].map((q) => fill(curve(grow(q, ...INK)), 'line')),
    ...far.flatMap((q, i) => painted(q, shape[i]!, { sun: 0 })),
    ...(tail ? [] : bar(round(-1, 2.3, 0.2, 82, 40), 0.4, view, BUMPER)),
    ...painted(s, body, { sun: 0.6 }),
    ...seam(
      [
        [-2.2, 6.2],
        [-2.3, 4.5],
        [-2.0, 1.8],
      ],
      hullSide,
      view,
      'seam',
      0.16,
    ),
    ...seam(
      [
        [2.0, 6.2],
        [2.1, 4.5],
        [1.6, 1.8],
      ],
      hullSide,
      view,
      'seam',
      0.16,
    ),
    ...number(hullSide, view),
    ...seam(BONNET_SEAM, hullTop, view, 'seam', 0.15),
    ...(tail || isEndOn(view) ? [] : lamp(LAMPS[0]!, view)),
    ...(tail && !isEndOn(view) ? tailEnd(view) : []),
    ...wells(view),
  ];
}
const BONNET_SEAM: Node[] = [
  [0.38, -0.84],
  [0.62, -0.78],
  [0.85, -0.6],
  [0.95, -0.3],
  [0.975, 0],
  [0.95, 0.3],
  [0.85, 0.6],
  [0.62, 0.78],
];

/** The back of the car: the number plate, the boot's shut line, both lamps and the bumper. */
function tailEnd(view: View): Layer {
  return [
    ...seam(
      [
        [-2.3, 5.9],
        [-2.35, 3.6],
        [-1.8, 2.9],
        [0, 2.75],
        [1.8, 2.9],
        [2.35, 3.6],
        [2.3, 5.9],
      ],
      hullBack,
      view,
      'seam',
      0.16,
    ),
    ...patch([C(-1.1, 3.4), C(-1.1, 4.3), C(1.1, 4.3), C(1.1, 3.4)], hullBack, view, 'badge'),
    ...([-1, 1] as const).flatMap((side) =>
      [
        [0.62, 'line'],
        [0.46, 'tail'],
        [0.2, 'tailHi'],
      ].flatMap(([r, color]) =>
        patch(
          Array.from({ length: 10 }, (_, i): Node => [
            side * 3.0 + (r as number) * Math.cos((i * Math.PI) / 5),
            4.5 + (r as number) * 1.35 * Math.sin((i * Math.PI) / 5),
          ]),
          hullBack,
          view,
          color as string,
        ),
      ),
    ),
    ...bar(
      round(-1, 2.0, 0.35, 62, -75).map(([x, y, z]): V3 => [x, y, -z]),
      0.46,
      view,
      BUMPER,
    ),
  ];
}

/** Where the exhaust ends, in car space. It is turned up when his nose is, to clear the floor. */
export const pipeEnd = (view: View): V3 => [
  -9.75 + 0.03 * Math.max(0, view.pitch),
  1.95 + 0.075 * Math.max(0, view.pitch),
  2.1,
];
function pipe(view: View): Layer {
  const [[x0, y0], [x1, y1]] = [flat([-6.5, 1.55, 2.1], view), flat(pipeEnd(view), view)];
  const r = 0.36;
  return [
    fill(
      poly([
        [x0, y0 - r - 0.2],
        [x1, y1 - r - 0.2],
        [x1, y1 + r + 0.2],
        [x0, y0 + r + 0.2],
      ]),
      'chromeLine',
    ),
    fill(
      poly([
        [x0, y0 - r],
        [x1, y1 - r],
        [x1, y1 + r],
        [x0, y0 + r],
      ]),
      grad([0, y1 - r], [0, y1 + r], [0, 'chromeHi'], [0.4, 'chrome'], [0.55, 'chromeLo'], [1, 'chrome']),
    ),
    fill(ellipse(x1, y1, 0.3, r + 0.2), 'chromeLine'),
    fill(ellipse(x1 + 0.03, y1, 0.17, r), 'chromeLo'),
    fill(ellipse(x1 + 0.05, y1 + 0.03, 0.1, r * 0.72), 'well'),
  ];
}

// ---------------------------------------------------------------- the near wings and their arches

const arcOn = (cx: number, r: number, from: number, to: number, view: View, count = 15): Pt[] =>
  Array.from({ length: count }, (_, i): Pt => {
    const a = rad(from + ((to - from) * i) / (count - 1));
    return flat(wall(cx + r * Math.cos(a), TYRE.r + r * Math.sin(a)), view);
  });

/** The dark wheel wells in the near side. */
const wells = (view: View): Layer =>
  [AXLE.back, AXLE.front].map((cx) => fill(poly(arcOn(cx, ARCH + 0.1, -10, 190, view)), 'well'));

/** How far a screen point is outside the arch over the wheel at `cx`, which is open at the bottom. */
function arch(cx: number, view: View): (x: number, y: number) => number {
  const [o, a, b] = [
    flat(wall(cx, TYRE.r), view),
    flat(wall(cx + 1, TYRE.r), view),
    flat(wall(cx, TYRE.r + 1), view),
  ];
  const [ax, ay, bx, by] = [a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1]];
  const det = ax * by - ay * bx || 1e-6;
  return (x, y) => {
    const [dx, dy] = [x - o[0], y - o[1]];
    const [u, v] = [(dx * by - dy * bx) / det, (ax * dy - ay * dx) / det];
    return (v > 0 ? Math.hypot(u, v) : Math.abs(u)) - ARCH;
  };
}

/** The outline `d` (points) with the arch over the wheel at `cx` cut out of its lower edge. */
function open(shape: Node[], cx: number, view: View): string {
  const out = arch(cx, view);
  const m = shape.length;
  const outside = shape.map(([x, y]) => out(x, y) > 0);
  const start = outside.findIndex((v, i) => v && !outside[(i - 1 + m) % m]);
  if (start < 0) return curve(shape);
  const kept: Node[] = [];
  for (let i = 0; i < m && outside[(start + i) % m]; i++) kept.push(shape[(start + i) % m]!);
  const lip = arcOn(cx, ARCH, -12, 192, view);
  const [last, first] = [kept.at(-1)!, lip[0]!];
  const gap = (q: Pt) => Math.hypot(q[0] - last[0], q[1] - last[1]);
  const back = gap(first) < gap(lip.at(-1)!) ? lip : [...lip].reverse();
  kept[0] = C(kept[0]![0], kept[0]![1]);
  kept[kept.length - 1] = C(last[0], last[1]);
  return curve([...kept, C(...back[0]!), ...back.slice(1, -1), C(...back.at(-1)!)]);
}

/** The near wings with their lips, the near lamp and the tail lamp. They go over the near tyres. */
export function wings(view: View): PathShape[] {
  if (isEndOn(view)) return endOn(view);
  const parts = ([-1, 1] as const).map((e) => {
    const panel = wing(e, 1);
    const s = skin(panel, view, 33, 17);
    const cx = panel.cx;
    const out = arch(cx, view);
    const rim = outline(s);
    return {
      s,
      cx,
      panel,
      d: open(rim, cx, view),
      wide: open(grow(rim, ...INK), cx, view),
      thin: open(grow(rim, 0.08, 0.13), cx, view),
      cut: (k: number) => out(s.x[k]!, s.y[k]!),
    };
  });
  const lip = (cx: number): Layer => {
    const band = (r0: number, r1: number, a0: number, a1: number, color: string) => {
      const [o, i] = [arcOn(cx, r1, a0, a1, view), arcOn(cx, r0, a0, a1, view)];
      return fill(
        curve([
          C(...o[0]!),
          ...o.slice(1, -1),
          C(...o.at(-1)!),
          C(...i.at(-1)!),
          ...i.slice(1, -1).reverse(),
          C(...i[0]!),
        ]),
        color,
      );
    };
    return [
      band(ARCH - 0.14, ARCH + 0.48, -6, 186, 'line'),
      band(ARCH, ARCH + 0.38, -3, 183, 'paintLo'),
      band(ARCH + 0.05, ARCH + 0.38, 42, 172, 'paint'),
      band(ARCH + 0.14, ARCH + 0.33, 78, 152, 'paintHi'),
      band(ARCH + 0.18, ARCH + 0.3, 104, 130, 'shine'),
    ];
  };
  const back = parts[0]!;
  const lens = (r: number): Node[] =>
    Array.from({ length: 10 }, (_, i): Node => [
      back.cx - 1.95 + r * 0.8 * Math.cos((i * Math.PI) / 5),
      4.75 + r * Math.sin((i * Math.PI) / 5),
    ]);
  const tail: Lay = (x, y) => onSide(back.panel, x, y);
  return [
    ...(view.yaw > 0 ? [] : [fill(back.wide, 'line')]),
    ...parts.flatMap(({ s, cx, d, thin, cut }, i) => [
      fill(thin, 'line'),
      fill(d, 'paint'),
      ...gloss(s, { cut, sun: i ? 0.42 : 0.5 }),
      ...lip(cx),
    ]),
    ...patch(lens(0.66), tail, view, 'line'),
    ...patch(lens(0.5), tail, view, 'tail'),
    ...patch(lens(0.22), tail, view, 'tailHi'),
    ...(view.yaw > 0 ? lamp(LAMPS[1]!, view) : []),
  ];
}
/**
 * Seen dead ahead or from right behind, the arches are edge-on: a wing bulges on each side of him, with the lamps or the
 * tail over them.
 */
function endOn(view: View): PathShape[] {
  const end = view.yaw > 0 ? 1 : -1;
  return [
    ...([-1, 1] as const).flatMap((side) => {
      const s = skin(wing(end, side), view, 33, 17);
      const shape = outline(s);
      return [fill(curve(grow(shape, 0.1, 0.18)), 'line'), ...painted(s, shape, { sun: 0.42, rim: false })];
    }),
    ...(end > 0 ? LAMPS.flatMap((seat) => lamp(seat, view)) : tailEnd(view)),
  ];
}

/** Whether he is seen dead ahead or from right behind, with a wing on each side rather than a near pair and a far one. */
const isEndOn = (view: View) => Math.abs(view.yaw) === 90;
/** The wings the hull stands in front of: the far pair, or end on, the pair at his other end. */
const farWings = (view: View): Panel[] => {
  const other = view.yaw > 0 ? -1 : 1;
  return isEndOn(view) ? [wing(other, -1), wing(other, 1)] : [wing(1, -1), wing(-1, -1)];
};
/** The outline of the wings that go over the hull, drawn behind it so it only shows round the silhouette. */
function wingEdge(view: View): PathShape[] {
  const end = view.yaw > 0 ? 1 : -1;
  const near = isEndOn(view) ? [wing(end, -1), wing(end, 1)] : [wing(1, 1), wing(-1, 1)];
  return near.map((panel) => fill(curve(grow(outline(skin(panel, view, 25, 13)), ...INK)), 'line'));
}

// ---------------------------------------------------------------- where the car ends

/** The outermost points of the hull and wings in `view`, worked out without drawing them. */
export function hullRim(view: View): Pt[] {
  const [x, y] = flat(pipeEnd(view), view);
  const back = round(-1, 2.1, 0.2, 82, -75, 9).map((p) => flat(p, view));
  const lamps = view.yaw > 0 ? LAMPS.flatMap((l) => lampRing(l, 1.24, 0.4, view)) : [];
  return [
    ...lamps,
    ...[HULL, wing(1, 1), wing(1, -1), wing(-1, 1), wing(-1, -1)].flatMap((panel) =>
      grow(outline(skin(panel, view, 25, 13)), ...INK).map(([u, v]): Pt => [u, v]),
    ),
    ...back.flatMap(([u, v]): Pt[] => [
      [u, v - 0.64],
      [u, v + 0.64],
    ]),
    [x - 0.3, y - 0.56],
    [x - 0.3, y + 0.56],
  ];
}

/** The same for the cabin with its rack. */
export function cabinRim(view: View): Pt[] {
  const rails = [-3.1, 1.9].flatMap((x) =>
    [-2.1, 2.1].map((z) => flat([CABIN.cx + x, 10.04 - 0.02 * x * x, z], view)),
  );
  return [
    ...grow(outline(skin(CABIN, view, 25, 13)), ...INK).map(([u, v]): Pt => [u, v]),
    ...rails.flatMap(([u, v]): Pt[] => [
      [u - 0.33, v],
      [u + 0.33, v],
      [u, v - 0.33],
      [u, v + 0.33],
    ]),
  ];
}
