import type { PathShape } from '../../../render/rig/types';
import {
  ANGLES,
  ANGLE_STEP,
  DEPTH,
  HALF_H,
  HALF_W,
  LIGHT,
  RIM,
  area,
  box,
  clip,
  disc,
  dot,
  hull,
  move,
  num,
  poly,
  turn,
  type Pt,
} from './geom';
import { lazy } from './lazy';
import { TONES } from './palettes';

/**
 * The block itself, drawn from scratch: two rusted 12-unit cubes bolted into one block. Each has beveled, chipped
 * edges, riveted steel gussets on its two outer corners and a square socket carved in its face, with a bracket either
 * side of it and a channel down to the seam. A steel collar joins them, set in a little so both cubes read. The light
 * inside is drawn over this by glow.ts.
 *
 * Everything is in the block's own space: x -6..6, y -12..12, standing. The head is the cube at the top and the foot
 * is the same drawing turned half a lap, so the whole block looks the same either way up and the clips never have to
 * remember which end it stands on.
 *
 * Three layers. `bevel<k>` holds the outline and the sides, `face` the front's paint, and `cubeRelief<k>` whatever
 * catches the light on one cube's front: chamfers, gussets, rivets and the socket's walls. The first and last are drawn
 * for every ANGLE_STEP degrees of turn, so the light stays at the upper left while the block tumbles. A cube on its own
 * has `cubeBevel<k>`. The foot wears the head's drawings on a bone turned half a lap from it.
 */

const OUTLINE = 1;
const INNER = 0.26;
/** The collar's half height, and how far it is set in from the cubes' sides. */
export const COLLAR = 1.5;
export const RECESS = 0.6;
/** The bevel along the front edges. */
const CHAMFER = 0.85;
/** The gussets' reach along each edge. */
const PLATE = 3.7;
/** The socket: its centre in the head, and half its width at the rim and at the bottom. */
export const SOCKET: Pt = [0, -6.7];
const RIM_R = 2.75;
export const SOCKET_R = 2.15;

/** How a front edge with the outward normal `n` (block space) is lit in a block turned `deg`: 0 to TONES. */
const tone = (n: Pt, deg: number, lift = 0) =>
  Math.max(0, Math.min(TONES, Math.round(TONES * (0.5 + 0.46 * dot(turn(n, deg), LIGHT) + lift))));

/** A chip knocked out of the head's edges: where along the edge, how long and how deep. */
const CHIPS: Record<number, [number, number, number]> = {
  0: [0.38, 1.5, 0.42],
  1: [0.56, 1.7, 0.5],
  3: [0.24, 1.3, 0.38],
};
const HEAD = box(-HALF_W, -HALF_H, HALF_W, -COLLAR);
const NORMALS: Pt[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** The head's front edge `i` from corner to corner, with its chip bitten out. */
function edgeLine(i: number): Pt[] {
  const [a, b] = [HEAD[i]!, HEAD[(i + 1) % 4]!];
  const chip = CHIPS[i];
  if (!chip) return [a, b];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [tx, ty] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const n = NORMALS[i]!;
  const at = (along: number, deep: number): Pt => [
    a[0] + tx * along - n[0] * deep,
    a[1] + ty * along - n[1] * deep,
  ];
  const [u, w, deep] = chip;
  const s = u * len;
  return [a, at(s, 0), at(s + w * 0.22, deep), at(s + w * 0.6, deep * 0.7), at(s + w, 0), b];
}
const EDGES = [0, 1, 2, 3].map(edgeLine);

/** DEPTH in the space of a block turned `deg`. */
const depthAt = (deg: number) => turn(DEPTH, -deg);

/** The outline of a front `pts` swept back along `d`: the convex hull of both, with the front's chips put back. */
function silhouette(d: Pt): Pt[] {
  const outer = hull([...HEAD, ...move(HEAD, d[0], d[1])]);
  const near = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6;
  return outer.flatMap((p, k) => {
    const next = outer[(k + 1) % outer.length]!;
    for (const [dx, dy] of [
      [0, 0],
      [d[0], d[1]],
    ])
      for (let i = 0; i < 4; i++) {
        const pts = move(EDGES[i]!, dx!, dy!);
        if (near(p, pts[0]!) && near(next, pts.at(-1)!)) return pts.slice(0, -1);
      }
    return [p];
  });
}

/** Worn patches on a side, in units along the edge and shares of the depth: [along, width, across, height]. */
const SIDE_WEAR: [number, number, number, number][] = [
  [5.1, 2.3, 0.62, 0.5],
  [7.9, 1.2, 0.3, 0.32],
];
const END_WEAR: [number, number, number, number][] = [[6.1, 2.9, 0.56, 0.42]];

/**
 * The sides of the head that show at `deg`, back to front: `inner`, the ledge round the collar and the collar's own
 * sides, with its glowing end if the cubes can part (`split`), and `outer`, the sides that stand proud of it.
 */
function sides(deg: number, split: boolean): { inner: PathShape[]; outer: PathShape[] } {
  const d = depthAt(deg);
  const inner: PathShape[] = [];
  const outer: PathShape[] = [];
  const quad = (a: Pt, b: Pt, v0 = 0, v1 = 1): Pt[] => [
    [a[0] + d[0] * v0, a[1] + d[1] * v0],
    [b[0] + d[0] * v0, b[1] + d[1] * v0],
    [b[0] + d[0] * v1, b[1] + d[1] * v1],
    [a[0] + d[0] * v1, a[1] + d[1] * v1],
  ];
  const shows = (n: Pt) => dot(n, d) > 1e-6;
  const w = HALF_W - RECESS;
  if (shows([0, 1])) {
    const [a, b] = [HEAD[2]!, HEAD[3]!];
    inner.push(area(quad(a, b), `skin${Math.max(0, tone([0, 1], deg) - 2)}`));
  }
  for (const side of [1, -1] as const) {
    if (!shows([side, 0])) continue;
    const t = tone([side, 0], deg, -0.1);
    inner.push(area(quad([side * w, -COLLAR], [side * w, 0]), `metal${t}`));
    inner.push(area(quad([side * w, -COLLAR], [side * w, -COLLAR + 0.55]), 'line'));
  }
  if (split && shows([0, 1])) {
    inner.push(area(quad([-w, 0], [w, 0]), 'glow'), area(quad([-w + 1, 0], [w - 1, 0], 0.12, 0.88), 'ember'));
  }
  NORMALS.forEach((n, i) => {
    if (!shows(n) || i === 2) return;
    const [a, b] = [HEAD[i]!, HEAD[(i + 1) % 4]!];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const at = (along: number, v: number): Pt => [
      a[0] + ((b[0] - a[0]) * along) / len + d[0] * v,
      a[1] + ((b[1] - a[1]) * along) / len + d[1] * v,
    ];
    const strip = (from: number, to: number, v0: number, v1: number) => [
      at(from, v0),
      at(to, v0),
      at(to, v1),
      at(from, v1),
    ];
    const t = tone(n, deg);
    const [skin, dark, lit] = [`skin${t}`, `skin${Math.max(0, t - 2)}`, `skin${Math.min(TONES, t + 3)}`];
    const [metal, metalDark] = [`metal${t}`, `metal${Math.max(0, t - 3)}`];
    outer.push(area(strip(0, len, 0, 1), skin));
    for (const [along, wide, v, high] of i === 0 ? END_WEAR : SIDE_WEAR) {
      const x = i === 3 ? len - along : along;
      const patch = [
        at(x - wide / 2, v - high * 0.1),
        at(x - wide * 0.2, v - high / 2),
        at(x + wide * 0.36, v - high * 0.42),
        at(x + wide / 2, v + high * 0.2),
        at(x + wide * 0.1, v + high / 2),
        at(x - wide * 0.32, v + high * 0.36),
      ];
      outer.push(area(patch, dark));
    }
    // The gussets wrap round the corners: at both ends of the top, and the outer end of a long side.
    const plates = i === 0 ? [0, len - PLATE] : i === 1 ? [0] : [len - PLATE];
    for (const from of plates) {
      const slant = from ? from : PLATE;
      outer.push(area(strip(from, from + PLATE, 0, 1), metal));
      outer.push(area(strip(slant - 0.18, slant + 0.18, 0, 1), metalDark));
      const c = at(from + PLATE / 2, 0.5);
      outer.push(
        area(disc(c[0], c[1], 0.5, 9), 'line'),
        area(disc(c[0], c[1], 0.32, 9), `metal${Math.min(TONES, t + 3)}`),
      );
    }
    // The edge it shares with the front is polished by wear.
    outer.push(area(strip(0.2, len - 0.2, 0.03, 0.13), lit));
    const rim = dot(turn(n, deg), RIM);
    if (rim > 0.2) outer.push(area(strip(0.15, len - 0.15, 0.97 - 0.11 * rim, 0.97), 'rim'));
    outer.push({ d: poly(strip(0, len, 0, 1)), stroke: { color: 'line', width: INNER } });
  });
  return { inner, outer };
}

/**
 * The head's outline at `deg`. The collar's has no line along the end it slides on, so the cubes close up and part
 * without one flashing between them.
 */
function headOutline(deg: number): PathShape[] {
  const d = depthAt(deg);
  const w = HALF_W - RECESS + OUTLINE / 2;
  const past = 1 + OUTLINE / 2 / Math.hypot(...d);
  const collar = box(-w, -COLLAR - 0.4, w, 0);
  return [
    area(hull([...collar, ...move(collar, d[0] * past, d[1] * past)]), 'line'),
    { d: poly(silhouette(d)), fill: 'line', stroke: { color: 'line', width: OUTLINE } },
  ];
}

/** The head's outline and sides at `deg`, on its own. */
function headBevel(deg: number): PathShape[] {
  const { inner, outer } = sides(deg, true);
  return [...headOutline(deg), ...inner, ...outer];
}

/** The whole block's. Each layer takes in both cubes, so neither cube's line, ledge or collar crosses the other. */
function blockBevel(deg: number): PathShape[] {
  const [head, foot] = [sides(deg, false), sides(deg + 180, false)];
  return [
    ...headOutline(deg),
    ...flipped(headOutline(deg + 180)),
    ...head.inner,
    ...flipped(foot.inner),
    ...head.outer,
    ...flipped(foot.outer),
  ];
}

/** Uneven patches where the skin has worn through, hand placed: each a loop of points on the head. */
const WORN: Pt[][] = [
  [
    [-5.1, -7.5],
    [-4.3, -7.9],
    [-3.7, -7.1],
    [-3.9, -6.2],
    [-3.5, -5.3],
    [-4.2, -4.5],
    [-5.1, -4.9],
  ],
  [
    [3.6, -5],
    [4.3, -5.7],
    [5.1, -5.4],
    [5.1, -2.5],
    [3.9, -2.4],
    [2.7, -2.4],
    [2.5, -3.2],
    [3.4, -3.7],
  ],
];
/** Flakes of brighter skin that still cling on. */
const FLAKES: Pt[][] = [
  [
    [-1.9, -10.7],
    [-0.4, -11.1],
    [1.3, -10.8],
    [1.7, -10.2],
    [0.2, -10],
    [-1.4, -10.2],
  ],
  [
    [-5.1, -3.6],
    [-3.8, -3.9],
    [-2.3, -3.3],
    [-1.7, -2.6],
    [-3.2, -2.4],
    [-5.1, -2.5],
  ],
  [
    [3.7, -8.2],
    [4.7, -8],
    [5.1, -7],
    [4.4, -6.6],
    [3.8, -7.2],
  ],
];
const PITS: [number, number, number][] = [
  [-2.9, -10.2, 0.2],
  [2.8, -10.4, 0.16],
  [-3, -4, 0.17],
  [4.4, -6.2, 0.18],
  [-1.6, -3.2, 0.14],
  [1.7, -3.3, 0.19],
  [-4.7, -8.2, 0.13],
  [3.2, -9.3, 0.13],
];
const CRACK: Pt[] = [
  [5.15, -4.9],
  [4.1, -4.3],
  [3.8, -3.4],
  [2.6, -3],
  [2.2, -2.4],
];

/** A curved vent either side of the socket, which lights up as the block heats, `grow` wider all round. */
export function bracket(side: 1 | -1, grow = 0): Pt[] {
  const [cx, cy] = SOCKET;
  const arc = (r: number, from: number, to: number) =>
    Array.from({ length: 7 }, (_, i) => {
      const a = ((from + ((to - from) * i) / 6) * Math.PI) / 180;
      return [cx + side * (Math.cos(a) * r - 1.5), cy + Math.sin(a) * r * 0.82] as Pt;
    });
  return [...arc(5.45 + grow, -27, 27), ...arc(4.95 - grow, 24, -24)];
}
/** The channel from the socket down to the seam. */
export const channel = (grow = 0): Pt[] =>
  box(-0.32 - grow, SOCKET[1] + RIM_R - 0.1, 0.32 + grow, -COLLAR + 0.1);

const socketBox = (r: number): Pt[] => {
  const c = r * 0.24;
  const [x, y] = SOCKET;
  return [
    [x - r + c, y - r],
    [x + r - c, y - r],
    [x + r, y - r + c],
    [x + r, y + r - c],
    [x + r - c, y + r],
    [x - r + c, y + r],
    [x - r, y + r - c],
    [x - r, y - r + c],
  ];
};

/** The head's front paint, lit the same at any turn. */
function headFace(): PathShape[] {
  const panel = box(-HALF_W + CHAMFER, -HALF_H + CHAMFER, HALF_W - CHAMFER, -COLLAR - 0.55);
  const w = HALF_W - RECESS;
  return [
    // The whole front out to its edges, under the bevels that `cubeRelief<k>` draws along them.
    area(
      EDGES.flatMap((edge) => edge.slice(0, -1)),
      'line',
    ),
    {
      d: poly(panel),
      fill: {
        type: 'radial',
        cx: SOCKET[0],
        cy: SOCKET[1],
        r: 7,
        stops: [
          { offset: 0, color: 'skinHi' },
          { offset: 0.55, color: 'skin' },
          { offset: 1, color: 'skinLo' },
        ],
      },
    },
    ...FLAKES.map((pts) => area(pts, 'flake')),
    ...WORN.flatMap((pts) => {
      const [cx, cy] = [
        pts.reduce((s, p) => s + p[0], 0) / pts.length,
        pts.reduce((s, p) => s + p[1], 0) / pts.length,
      ];
      const inner = pts.map(([x, y]): Pt => [cx + (x - cx) * 0.78, cy + (y - cy) * 0.84]);
      return [area(pts, 'lip'), area(inner, 'worn')];
    }),
    { d: poly(CRACK, false), stroke: { color: 'crack', width: 0.2 } },
    ...PITS.map(([x, y, r]) => area(disc(x, y, r, 6), 'pit')),
    ...([1, -1] as const).map((side) => area(bracket(side), 'hole')),
    area(channel(), 'hole'),
    area(socketBox(RIM_R + 0.3), 'line'),
    area(box(-w, -COLLAR, w, 0), 'metal'),
    area(box(-w, -0.36, w, 0), 'hole'),
  ];
}

/** A gusset on the head's corner `side`: over the corner, cut across on the slant. */
const gusset = (side: 1 | -1): Pt[] => {
  const [x, y] = [side * HALF_W, -HALF_H];
  const at = (dx: number, dy: number): Pt => [x - side * dx, y + dy];
  return [
    at(CHAMFER, CHAMFER),
    at(PLATE, CHAMFER),
    at(PLATE - 0.1, 1.5),
    at(1.5, PLATE - 0.1),
    at(CHAMFER, PLATE),
  ];
};

/** A domed rivet: its seat, its dome, the shadow on the far side and the glint. */
function rivet(x: number, y: number, r: number, deg: number): PathShape[] {
  const [lx, ly] = turn(LIGHT, -deg);
  const dome = disc(x, y, r);
  return [
    area(disc(x - lx * r * 0.18, y - ly * r * 0.18, r * 1.36), 'line'),
    area(dome, 'metalHi'),
    area(clip(dome, [-lx, -ly], dot([x, y], [-lx, -ly]) + r * 0.05), 'metalLo'),
    area(disc(x + lx * r * 0.38, y + ly * r * 0.38, r * 0.3, 7), 'rim'),
  ];
}

/** What catches the light on the head's front at `deg`. */
function headRelief(deg: number): PathShape[] {
  const toLight = turn(LIGHT, -deg);
  const away: Pt = [-toLight[0], -toLight[1]];
  const shapes: PathShape[] = [];
  const panel = box(-HALF_W + CHAMFER, -HALF_H + CHAMFER, HALF_W - CHAMFER, -COLLAR - 0.55);
  // A crisp shadow over the far part of the panel, and a glancing light along the near corner.
  const span = Math.max(...panel.map((p) => dot([p[0], p[1] + 6.4], away)));
  const mid = dot([0, -6.4], away);
  shapes.push(area(clip(panel, away, mid + span * 0.3), 'shade'));
  shapes.push(area(clip(clip(panel, toLight, -mid + span * 0.32), away, mid - span * 0.62), 'sheen'));
  // Chamfers: a strip along each edge, lit by the way it faces, the outer line taking the chips.
  const inner = box(-HALF_W + CHAMFER, -HALF_H + CHAMFER, HALF_W - CHAMFER, -COLLAR - 0.55);
  NORMALS.forEach((n, i) => {
    const t = tone(n, deg);
    const line = EDGES[i]!;
    shapes.push(area([...line, inner[(i + 1) % 4]!, inner[i]!], `skin${t}`));
    // Bare metal shows along the edge where it is most worn.
    if (i !== 2) {
      const [a, b] = [line[0]!, line.at(-1)!];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const at = (along: number, deep: number): Pt => [
        a[0] + ((b[0] - a[0]) * along) / len - n[0] * deep,
        a[1] + ((b[1] - a[1]) * along) / len - n[1] * deep,
      ];
      const [from, to] = i === 0 ? [4.2, 7.4] : i === 1 ? [4.6, 9.4] : [1.2, 5.6];
      shapes.push(
        area(
          [at(from, 0.12), at(to, 0.12), at(to - 0.8, 0.42), at(from + 0.5, 0.5)],
          `metal${Math.min(TONES, t + 2)}`,
        ),
      );
    }
    if (dot(turn(n, deg), RIM) > 0.2 && dot(n, depthAt(deg)) <= 0) {
      const [a, b] = [line[0]!, line.at(-1)!];
      shapes.push(
        area(
          [a, b, [b[0] - n[0] * 0.24, b[1] - n[1] * 0.24], [a[0] - n[0] * 0.24, a[1] - n[1] * 0.24]],
          'rim',
        ),
      );
    }
  });
  // Gussets.
  for (const side of [1, -1] as const) {
    const plate = gusset(side);
    shapes.push(area(clip(move(plate, away[0] * 0.45, away[1] * 0.45), [0, 1], -HALF_H + CHAMFER), 'lip'));
    shapes.push(area(plate, 'metal'));
    // The slant's own edge.
    const n: Pt = [-side * Math.SQRT1_2, Math.SQRT1_2];
    const [p, q] = [plate[2]!, plate[3]!];
    shapes.push(
      area(
        [p, q, [q[0] - n[0] * 0.34, q[1] - n[1] * 0.34], [p[0] - n[0] * 0.34, p[1] - n[1] * 0.34]],
        `metal${tone(n, deg)}`,
      ),
    );
    // Its bevels over the block's edges.
    const [x, y] = [side * HALF_W, -HALF_H];
    const top: Pt[] = [
      [x, y],
      [x - side * PLATE, y],
      [x - side * PLATE, y + CHAMFER],
      [x - side * CHAMFER, y + CHAMFER],
    ];
    const flank: Pt[] = [
      [x, y],
      [x, y + PLATE],
      [x - side * CHAMFER, y + PLATE],
      [x - side * CHAMFER, y + CHAMFER],
    ];
    shapes.push(
      area(top, `metal${tone([0, -1], deg, 0.06)}`),
      area(flank, `metal${tone([side, 0], deg, 0.06)}`),
    );
    shapes.push(...rivet(x - side * 1.95, y + 1.95, 0.6, deg));
  }
  // The socket's walls face inwards, so the far one from the light is the bright one.
  const [outer, floor] = [
    box(-RIM_R, SOCKET[1] - RIM_R, RIM_R, SOCKET[1] + RIM_R),
    box(-SOCKET_R, SOCKET[1] - SOCKET_R, SOCKET_R, SOCKET[1] + SOCKET_R),
  ];
  NORMALS.forEach((n, i) => {
    const j = (i + 1) % 4;
    shapes.push(area([outer[i]!, outer[j]!, floor[j]!, floor[i]!], `metal${tone([-n[0], -n[1]], deg)}`));
  });
  shapes.push(area(floor, 'hole'));
  // The collar: the cube's shadow on it, its lit lip by the seam, and a rivet at each end.
  const w = HALF_W - RECESS;
  const lip = tone([0, 1], deg);
  shapes.push(area(box(-w, -COLLAR, w, -COLLAR + (toLight[1] < 0 ? 0.42 : 0.2)), 'line'));
  shapes.push(area(box(-w, -0.62, w, -0.36), `metal${lip}`));
  for (const side of [1, -1] as const) shapes.push(...rivet(side * 4.2, -0.86, 0.3, deg));
  return shapes;
}

/** The drawing turned half a lap about the block's middle: the head's becomes the foot's. */
const flipped = (shapes: PathShape[]): PathShape[] =>
  shapes.map((s) => {
    const fill = s.fill;
    return {
      ...s,
      d: s.d.replace(/-?\d+(\.\d+)?/g, (v) => num(-Number(v))),
      ...(typeof fill === 'object' && fill.type === 'radial'
        ? { fill: { ...fill, cx: -fill.cx, cy: -fill.cy } }
        : {}),
    };
  });

/**
 * Every drawing of the block, in its own space: whole (`bevel<k>`, `face`), as the two cubes it parts into
 * (`cubeBevel<k>`, `headFace`, `footFace`), and the light on one cube's front (`cubeRelief<k>`).
 */
export function bodySymbols(): Record<string, PathShape[]> {
  const table: Record<string, PathShape[]> = {};
  const face = headFace();
  lazy(table, 'face', () => [...face, ...flipped(face)]);
  lazy(table, 'headFace', () => face);
  lazy(table, 'footFace', () => flipped(face));
  for (let k = 0; k < ANGLES; k++) {
    const deg = k * ANGLE_STEP;
    lazy(table, `bevel${k}`, () => blockBevel(deg));
    lazy(table, `cubeBevel${k}`, () => headBevel(deg));
    lazy(table, `cubeRelief${k}`, () => headRelief(deg));
  }
  return table;
}
