import { curve, rad, type Node, type Pt } from './draw';

/**
 * A small solid model of the car. Each panel is a rounded box in the car's own space, turned to a view and flattened
 * to path data. Reflections, shadows and perspective come from the panel's real normals, so the paint stays right from
 * the side, from the front and in a wheelie, and one set of measurements makes every drawing.
 *
 * Car space: X forward, Y up from the floor, Z towards the side the viewer sees. The floor between the wheels is the
 * origin.
 */
export type V3 = readonly [number, number, number];

export interface View {
  /** Degrees the nose is turned towards the viewer: 0 is a side view, 90 head-on, below 0 shows the tail. */
  readonly yaw: number;
  /** Degrees the nose is up. */
  readonly pitch: number;
  /** How far the car bends along its length, in degrees at each end. Positive lifts both ends. */
  readonly bend: number;
}

/** The middle of the car, which pitches and flips turn about. */
export const MIDDLE = 5.2;
/** How far above the floor line the viewer looks from, as a slope. It fades out at the floor, so all four tyres share it. */
const LOOK_DOWN = 0.17;
const LENGTH = 8;

/** A view's turn, nose-up angle and bend, worked out once and kept for the points that follow. */
interface Lens {
  view: View;
  k: number;
  cp: number;
  sp: number;
  cy: number;
  sy: number;
}
let lens: Lens | null = null;
function lensFor(view: View): Lens {
  if (lens?.view === view) return lens;
  const [p, y] = [rad(view.pitch), rad(view.yaw)];
  lens = {
    view,
    k: rad(view.bend) / LENGTH,
    cp: Math.cos(p),
    sp: Math.sin(p),
    cy: Math.cos(y),
    sy: Math.sin(y),
  };
  return lens;
}

/** A point as the viewer sees it: right, up, and towards the viewer. */
export function see([X, Y, Z]: V3, view: View): V3 {
  const { k, cp, sp, cy, sy } = lensFor(view);
  let [x, y] = [X, Y];
  if (k) {
    const [sin, cos] = [Math.sin(k * X), Math.cos(k * X)];
    x = sin / k - (Y - 2) * sin;
    y = 2 + (1 - cos) / k + (Y - 2) * cos;
  }
  if (view.pitch) {
    const [u, v] = [x, y - MIDDLE];
    x = u * cp - v * sp;
    y = MIDDLE + u * sp + v * cp;
  }
  const near = x * sy + Z * cy;
  const t = Math.max(0, Math.min(1, (y - 0.5) / 5));
  return [x * cy - Z * sy, y - near * LOOK_DOWN * t * t * (3 - 2 * t), near];
}

/** Rig-space position (y down) of a point on the car. */
export function flat(p: V3, view: View): Pt {
  const [x, y] = see(p, view);
  return [x, -y];
}

/** One rounded box. */
export interface Panel {
  /** Half length, width and height, and the middle. */
  a: number;
  b: number;
  h: number;
  cx: number;
  cy: number;
  cz?: number;
  /** Squareness seen from above and from the front: 2 is round, 4 nearly square. */
  p: number;
  n: number;
  /** Length and width at a height (-1 bottom to 1 top), as a share of `a` and `b`. */
  taper?: (up: number) => number;
  /** How far forward a height (-1 to 1) sits. */
  rake?: (up: number) => number;
  /** Moves finished points. */
  warp?: (p: V3) => V3;
}

const pow = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;

function build(panel: Panel, lx: number, up: number, lz: number): V3 {
  const k = panel.taper?.(up) ?? 1;
  const p: V3 = [
    panel.cx + panel.a * k * lx + (panel.rake?.(up) ?? 0),
    panel.cy + panel.h * up,
    (panel.cz ?? 0) + panel.b * k * lz,
  ];
  return panel.warp ? panel.warp(p) : p;
}

/** The point on the panel's side wall (the near one, or the far one) at (X, Y). */
export function onSide(panel: Panel, X: number, Y: number, side: 1 | -1 = 1): V3 {
  const up = Math.max(-1, Math.min(1, (Y - panel.cy) / panel.h));
  const k = panel.taper?.(up) ?? 1;
  const lx = (X - panel.cx - (panel.rake?.(up) ?? 0)) / (panel.a * k);
  const room = (1 - Math.abs(up) ** panel.n) ** (panel.p / panel.n) - Math.abs(lx) ** panel.p;
  return build(panel, lx, up, side * Math.max(0, room) ** (1 / panel.p));
}

/** The point on the panel's front (or back) at (Z, Y). */
export function onFront(panel: Panel, Z: number, Y: number, end: 1 | -1 = 1): V3 {
  const up = Math.max(-1, Math.min(1, (Y - panel.cy) / panel.h));
  const k = panel.taper?.(up) ?? 1;
  const lz = (Z - (panel.cz ?? 0)) / (panel.b * k);
  const room = (1 - Math.abs(up) ** panel.n) ** (panel.p / panel.n) - Math.abs(lz) ** panel.p;
  return build(panel, end * Math.max(0, room) ** (1 / panel.p), up, lz);
}

/** The point on top of the panel at (X, Z), both as shares of its half length and width. */
export function onTop(panel: Panel, lx: number, lz: number): V3 {
  const flatPart = (Math.abs(lx) ** panel.p + Math.abs(lz) ** panel.p) ** (panel.n / panel.p);
  return build(panel, lx, Math.max(0, 1 - flatPart) ** (1 / panel.n), lz);
}

/** A panel's surface as the viewer sees it, on a grid. */
export interface Skin {
  w: number;
  h: number;
  /** Rig-space position (y down) of each grid point. */
  x: Float64Array;
  y: Float64Array;
  /** The way it faces: right, up, towards the viewer. */
  nx: Float64Array;
  ny: Float64Array;
  nz: Float64Array;
}

/** The grid's directions, shared by every panel of the same squareness: [across, along] shares per column or row. */
const tables = new Map<string, Float64Array>();
function table(key: string, count: number, make: (i: number) => number): Float64Array {
  let t = tables.get(key);
  if (!t) tables.set(key, (t = Float64Array.from({ length: count }, (_, i) => make(i))));
  return t;
}

export function skin(panel: Panel, view: View, w = 49, h = 25): Skin {
  const m = w * h;
  const s: Skin = {
    w,
    h,
    x: new Float64Array(m),
    y: new Float64Array(m),
    nx: new Float64Array(m),
    ny: new Float64Array(m),
    nz: new Float64Array(m),
  };
  // The seam runs down the middle of the far side, which no view shows.
  const lon = (i: number) => 2 * Math.PI * (i / (w - 1)) - Math.PI / 2;
  const lat = (j: number) => Math.PI * (j / (h - 1) - 0.5);
  const cos = table(`c${w} ${panel.p}`, w, (i) => pow(Math.cos(lon(i)), 2 / panel.p));
  const sin = table(`s${w} ${panel.p}`, w, (i) => pow(Math.sin(lon(i)), 2 / panel.p));
  const ring = table(`r${h} ${panel.n}`, h, (j) => Math.abs(Math.cos(lat(j))) ** (2 / panel.n));
  const rise = table(`u${h} ${panel.n}`, h, (j) => pow(Math.sin(lat(j)), 2 / panel.n));
  const deep = new Float64Array(m);
  const cz = panel.cz ?? 0;
  for (let j = 0; j < h; j++) {
    const up = rise[j]!;
    const k = (panel.taper?.(up) ?? 1) * ring[j]!;
    const [x0, y0] = [panel.cx + (panel.rake?.(up) ?? 0), panel.cy + panel.h * up];
    for (let i = 0; i < w; i++) {
      const p: V3 = [x0 + panel.a * k * cos[i]!, y0, cz + panel.b * k * sin[i]!];
      const q = see(panel.warp ? panel.warp(p) : p, view);
      const n = j * w + i;
      s.x[n] = q[0];
      s.y[n] = -q[1];
      deep[n] = q[2];
    }
  }
  const { x, y } = s;
  for (let j = 0; j < h; j++) {
    const row = Math.max(1, Math.min(h - 2, j)) * w;
    for (let i = 0; i < w; i++) {
      // The two ways along the surface: round the panel, and up it.
      const a = row + (i ? i - 1 : w - 2);
      const b = row + (i < w - 1 ? i + 1 : 1);
      const [c, d] = [row - w + i, row + w + i];
      const ux = x[b]! - x[a]!;
      const uy = y[a]! - y[b]!;
      const uz = deep[b]! - deep[a]!;
      const vx = x[d]! - x[c]!;
      const vy = y[c]! - y[d]!;
      const vz = deep[d]! - deep[c]!;
      const nx = vy * uz - vz * uy;
      const ny = vz * ux - vx * uz;
      const nz = vx * uy - vy * ux;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      const n = j * w + i;
      s.nx[n] = nx / len;
      s.ny[n] = ny / len;
      s.nz[n] = nz / len;
    }
  }
  return s;
}

const ends = (list: readonly Pt[]) => {
  const [a, b] = [list[0]!, list.at(-1)!];
  return Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6 ? list.slice(0, -1) : list;
};

/** A closed outline with its points `gap` apart, sharp turns kept. */
function even(loop: readonly Pt[], gap: number): Node[] {
  const pts = ends(loop).filter((p, i, all) => {
    const q = all[(i + 1) % all.length]!;
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4;
  });
  const m = pts.length;
  if (m < 3) return [];
  const len = pts.map((p, i) => Math.hypot(pts[(i + 1) % m]![0] - p[0], pts[(i + 1) % m]![1] - p[1]));
  const total = len.reduce((a, b) => a + b, 0);
  const count = Math.max(8, Math.round(total / gap));
  const out: Pt[] = [];
  for (let k = 0, e = 0, before = 0; k < count; k++) {
    const at = (k / count) * total;
    while (e < m - 1 && before + len[e]! < at) before += len[e++]!;
    const t = (at - before) / len[e]!;
    const [a, b] = [pts[e]!, pts[(e + 1) % m]!];
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out.map((p, i): Node => {
    const [a, b] = [out[(i - 1 + count) % count]!, out[(i + 1) % count]!];
    const [ux, uy, vx, vy] = [p[0] - a[0], p[1] - a[1], b[0] - p[0], b[1] - p[1]];
    const turn = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1);
    return turn < 0.35 ? [p[0], p[1], 1] : p;
  });
}

const area = (pts: readonly Pt[]) => {
  let s = 0;
  pts.forEach(([x, y], i) => {
    const q = pts[(i + 1) % pts.length]!;
    s += x * q[1] - q[0] * y;
  });
  return Math.abs(s / 2);
};

/**
 * The parts of a skin where `field` is above 0 and the surface faces the viewer, as path data (marching squares on the
 * grid, then smoothed). Pieces under `least` square units are dropped.
 */
export function where(s: Skin, field: (k: number) => number, gap = 0.4, least = 0.06): string {
  const [W, H] = [s.w + 2, s.h + 2];
  const v = new Float64Array(W * H).fill(-1);
  for (let j = 0; j < s.h; j++)
    for (let i = 0; i < s.w; i++) {
      const k = j * s.w + i;
      v[(j + 1) * W + i + 1] = Math.min(field(k), s.nz[k]! * 2);
    }
  const real = (k: number) => {
    const i = Math.max(0, Math.min(s.w - 1, (k % W) - 1));
    const j = Math.max(0, Math.min(s.h - 1, Math.floor(k / W) - 1));
    return j * s.w + i;
  };
  // Edge ids: 2k runs right from grid point k, 2k + 1 runs down from it.
  const next = new Int32Array(2 * W * H).fill(-1);
  const starts: number[] = [];
  const go = (from: number, to: number) => {
    next[from] = to;
    starts.push(from);
  };
  for (let j = 0; j < H - 1; j++)
    for (let i = 0; i < W - 1; i++) {
      const k = j * W + i;
      const on =
        (v[k]! > 0 ? 1 : 0) | (v[k + 1]! > 0 ? 2 : 0) | (v[k + W + 1]! > 0 ? 4 : 0) | (v[k + W]! > 0 ? 8 : 0);
      if (on === 0 || on === 15) continue;
      const [top, right, bottom, left] = [2 * k, 2 * (k + 1) + 1, 2 * (k + W), 2 * k + 1];
      switch (on) {
        case 1:
          go(left, top);
          break;
        case 2:
          go(top, right);
          break;
        case 3:
          go(left, right);
          break;
        case 4:
          go(right, bottom);
          break;
        case 5:
          go(left, top);
          go(right, bottom);
          break;
        case 6:
          go(top, bottom);
          break;
        case 7:
          go(left, bottom);
          break;
        case 8:
          go(bottom, left);
          break;
        case 9:
          go(bottom, top);
          break;
        case 10:
          go(top, right);
          go(bottom, left);
          break;
        case 11:
          go(bottom, right);
          break;
        case 12:
          go(right, left);
          break;
        case 13:
          go(right, top);
          break;
        case 14:
          go(top, left);
          break;
      }
    }
  const point = (e: number): Pt => {
    const k = e >> 1;
    const q = e & 1 ? k + W : k + 1;
    const t = v[k]! / (v[k]! - v[q]!);
    const [a, b] = [real(k), real(q)];
    return [s.x[a]! + (s.x[b]! - s.x[a]!) * t, s.y[a]! + (s.y[b]! - s.y[a]!) * t];
  };
  let d = '';
  for (const start of starts) {
    const loop: Pt[] = [];
    for (let e = start; next[e]! >= 0;) {
      loop.push(point(e));
      const to = next[e]!;
      next[e] = -1;
      e = to;
    }
    if (loop.length > 3 && area(loop) > least) d += curve(even(loop, gap));
  }
  return d;
}

/** The outline round a set of points: their convex hull, with its points `gap` apart. */
export function hull(points: readonly Pt[], gap = 0.55): Node[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: readonly Pt[]) => {
    const out: Pt[] = [];
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = [out.at(-2)!, out.at(-1)!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return even([...half(pts), ...half(pts.reverse())], gap);
}

/** The panel's outline as the viewer sees it. */
export const outline = (s: Skin, gap?: number): Node[] =>
  hull(
    // Only points near the turn of the surface can be on the edge.
    Array.from(s.x, (x, k): Pt => [x, s.y[k]!]).filter((_, k) => Math.abs(s.nz[k]!) < 0.45),
    gap,
  );

/** An outline grown into an ink line: `thin` towards the key light, `thick` on the shaded side, as `inked` weights it. */
export function grow(shape: readonly Node[], thin: number, thick: number): Node[] {
  const m = shape.length;
  let turn = 0;
  shape.forEach(([x, y], i) => {
    const q = shape[(i + 1) % m]!;
    turn += x * q[1] - q[0] * y;
  });
  return shape.map(([x, y], i): Node => {
    const [a, b] = [shape[(i - 1 + m) % m]!, shape[(i + 1) % m]!];
    const len = (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) * Math.sign(turn);
    const [nx, ny] = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
    const w = thin + (thick - thin) * (0.5 + 0.5 * (nx * 0.616 + ny * 0.788));
    return [x + nx * w, y + ny * w];
  });
}

/** `nodes` with `steps` points along each curve between them, corners kept, ready to lay over a curved panel. */
function finer(nodes: readonly Node[], closed = true, steps = 4): Node[] {
  const m = nodes.length;
  const at = (i: number) => nodes[closed ? (i + m) % m : Math.max(0, Math.min(m - 1, i))]!;
  const out: Node[] = [];
  for (let i = 0; i < (closed ? m : m - 1); i++) {
    const [a, b, p, q] = [at(i), at(i + 1), at(i - 1), at(i + 2)];
    const c1 = a[2] ? a : [a[0] + (b[0] - p[0]) / 6, a[1] + (b[1] - p[1]) / 6];
    const c2 = b[2] ? b : [b[0] - (q[0] - a[0]) / 6, b[1] - (q[1] - a[1]) / 6];
    out.push(a);
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      const [w0, w1, w2, w3] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      out.push([
        w0 * a[0] + w1 * c1[0] + w2 * c2[0] + w3 * b[0],
        w0 * a[1] + w1 * c1[1] + w2 * c2[1] + w3 * b[1],
      ]);
    }
  }
  if (!closed) out.push(at(m - 1));
  return out;
}

/** A place on the car for a flat drawing: its two coordinates to a point on a panel. */
export type Lay = (u: number, v: number) => V3;

/**
 * `nodes` drawn on the car by `lay` and seen in `view`. Points that face away are left out, so a drawing that runs round
 * a corner stops at the edge. Null when under three points are left (two for an open line).
 */
export function laid(nodes: readonly Node[], lay: Lay, view: View, closed = true, steps = 3): Node[] | null {
  const E = 0.05;
  /** Whether the car faces the viewer at (u, v), seen at `p`. */
  const facing = (u: number, v: number, p: V3) => {
    const [q, r] = [see(lay(u + E, v), view), see(lay(u, v + E), view)];
    return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 1e-5;
  };
  // Drawings all in sight, as most are, need no test between their nodes.
  const all = nodes.every(([u, v]) => facing(u, v, see(lay(u, v), view)));
  const out: Node[] = [];
  for (const [u, v, corner] of finer(nodes, closed, steps)) {
    const p = see(lay(u, v), view);
    if (all || facing(u, v, p)) out.push(corner ? [p[0], -p[1], 1] : [p[0], -p[1]]);
  }
  return out.length >= (closed ? 3 : 2) ? out : null;
}
