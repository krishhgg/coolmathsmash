import type { Pose } from '../../../render/rig/author';
import { flattenPath } from '../../../render/rig/geometry';
import { clipTime, ease } from '../../../render/rig/sample';
import type { AnimClip, Key } from '../../../render/rig/types';
import { rig } from './rig';

/**
 * Johnny's clips are measured and re-keyed on every frame while the art loads, thousands of drawings, so those passes
 * sample them here into flat, reused arrays instead of through `samplePose`, which builds a new object per bone. The
 * numbers are the same as src/render/rig/sample.ts gives.
 */

const COUNT = rig.bones.length;
/** Each bone's place in the arrays. */
export const BONE: Record<string, number> = Object.fromEntries(rig.bones.map((b, i) => [b.name, i]));
const PARENT = rig.bones.map((b) => (b.parent ? BONE[b.parent]! : -1));
const LOCAL_SCALE = rig.bones.map((b) => !!b.localScale);

/** A drawing's bones: x, y, turn (degrees) and the two scales of each, rest included. */
export type Local = Float64Array;
/** The same bones as matrices to rig space: a, b, c, d, tx, ty of each. */
export type World = Float64Array;
export const LOCAL = 5;
export const WORLD = 6;

const REST = new Float64Array(COUNT * LOCAL);
rig.bones.forEach((b, i) => REST.set([b.x, b.y, b.rot ?? 0, b.sx ?? 1, b.sy ?? 1], i * LOCAL));

export function localOf(pose: Pose): Local {
  const out = REST.slice();
  for (const name in pose) {
    const p = pose[name]!;
    const i = BONE[name]! * LOCAL;
    out[i]! += p.x ?? 0;
    out[i + 1]! += p.y ?? 0;
    out[i + 2]! += p.rot ?? 0;
    out[i + 3]! *= p.sx ?? 1;
    out[i + 4]! *= p.sy ?? 1;
  }
  return out;
}

/** `local` as a pose: the offsets of the bones that are moved from rest. */
export function poseOf(local: Local): Pose {
  const pose: Pose = {};
  for (let b = 0; b < COUNT; b++) {
    const i = b * LOCAL;
    const [x, y, rot] = [local[i]! - REST[i]!, local[i + 1]! - REST[i + 1]!, local[i + 2]! - REST[i + 2]!];
    const [sx, sy] = [local[i + 3]! / REST[i + 3]!, local[i + 4]! / REST[i + 4]!];
    if (x || y || rot || sx !== 1 || sy !== 1) pose[rig.bones[b]!.name] = { x, y, rot, sx, sy };
  }
  return pose;
}

const FRAME = new Float64Array(COUNT * WORLD);

/** Every bone's matrix, parents first, into `out`. A bone with `localScale` keeps its scale from its children. */
export function worldFrom(local: Local, out: World = new Float64Array(COUNT * WORLD)): World {
  for (let b = 0; b < COUNT; b++) {
    const [i, o, up] = [b * LOCAL, b * WORLD, PARENT[b]!];
    const r = (local[i + 2]! * Math.PI) / 180;
    const [cos, sin, sx, sy] = [Math.cos(r), Math.sin(r), local[i + 3]!, local[i + 4]!];
    let [x, y] = [local[i]!, local[i + 1]!];
    let [a, c, tx, e, d, ty] = [1, 0, 0, 0, 1, 0];
    if (up >= 0) {
      if (LOCAL_SCALE[up]) {
        x *= local[up * LOCAL + 3]!;
        y *= local[up * LOCAL + 4]!;
      }
      const u = up * WORLD;
      a = FRAME[u]!;
      e = FRAME[u + 1]!;
      c = FRAME[u + 2]!;
      d = FRAME[u + 3]!;
      tx = FRAME[u + 4]!;
      ty = FRAME[u + 5]!;
    }
    const [ba, bb, bc, bd] = [a * cos + c * sin, e * cos + d * sin, c * cos - a * sin, d * cos - e * sin];
    out[o] = ba * sx;
    out[o + 1] = bb * sx;
    out[o + 2] = bc * sy;
    out[o + 3] = bd * sy;
    out[o + 4] = a * x + c * y + tx;
    out[o + 5] = e * x + d * y + ty;
    const keep = LOCAL_SCALE[b];
    FRAME[o] = keep ? ba : out[o];
    FRAME[o + 1] = keep ? bb : out[o + 1]!;
    FRAME[o + 2] = keep ? bc : out[o + 2]!;
    FRAME[o + 3] = keep ? bd : out[o + 3]!;
    FRAME[o + 4] = out[o + 4]!;
    FRAME[o + 5] = out[o + 5]!;
  }
  return out;
}

/** A clip read frame by frame, as `samplePose` would. */
export class Reel {
  private readonly posed: Key[];
  private readonly locals: Local[];

  constructor(private readonly clip: AnimClip) {
    this.posed = clip.keys.filter((k) => k.pose);
    this.locals = this.posed.map((k) => localOf(k.pose!));
  }

  /** Every bone on `frame`, in a new array. */
  local(frame: number): Local {
    const { clip, posed, locals } = this;
    const last = posed.length - 1;
    if (last < 0) return REST.slice();
    const t = clipTime(clip, frame);
    let i = last;
    while (i > 0 && posed[i]!.frame > t) i--;
    let next = i + 1;
    let u: number;
    const loops = clip.loop && last > 0;
    const round = posed[0]!.frame + clip.length;
    if (t < posed[i]!.frame) {
      if (!loops) return locals[i]!.slice();
      [i, next] = [last, 0];
      const span = round - posed[last]!.frame;
      u = span > 0 ? (t + clip.length - posed[last]!.frame) / span : 0;
    } else if (next <= last) {
      u = (t - posed[i]!.frame) / (posed[next]!.frame - posed[i]!.frame || 1);
    } else {
      if (!loops) return locals[i]!.slice();
      next = 0;
      u = (t - posed[i]!.frame) / (round - posed[i]!.frame || 1);
    }
    const out = locals[i]!.slice();
    const k = ease(posed[i]!.ease ?? 'inOut', Math.min(Math.max(u, 0), 1));
    const to = locals[next]!;
    if (k) for (let j = 0; j < out.length; j++) out[j] = out[j]! + (to[j]! - out[j]!) * k;
    return out;
  }

  /** What `slot` wears on `frame`; the swaps of the last key that has any replace the ones before. */
  worn(frame: number): Record<string, string | null> {
    const t = clipTime(this.clip, frame);
    let swaps: Key['swaps'];
    for (const key of this.clip.keys) {
      if (key.frame > t) break;
      if (key.swaps) swaps = key.swaps;
    }
    return { ...this.clip.swaps, ...swaps };
  }
}

// ---------------------------------------------------------------------------------------------------------
// How low he reaches.

/** The corners of the convex hull round a symbol's paths, as x, y pairs: whatever way it is turned, one is its lowest point. */
const HULLS = new Map<string, Float64Array>();
function hullOf(name: string): Float64Array {
  const known = HULLS.get(name);
  if (known) return known;
  const symbol = rig.symbols[name];
  const pts: [number, number][] = [];
  // His outer edges are all ink, so the outlines hold every corner but those of the glows and other gradients.
  for (const { d, fill } of Array.isArray(symbol) ? symbol : [])
    for (const path of typeof fill !== 'string' || /^ink$|Line$/.test(fill) ? flattenPath(d) : [])
      for (let i = 0; i < path.length; i += 2) pts.push([path[i]!, path[i + 1]!]);
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = (points: [number, number][]) => {
    const out: [number, number][] = [];
    for (const c of points) {
      while (out.length > 1) {
        const [p, q] = [out[out.length - 2]!, out[out.length - 1]!];
        if ((q[0] - p[0]) * (c[1] - p[1]) - (q[1] - p[1]) * (c[0] - p[0]) > 0) break;
        out.pop();
      }
      out.push(c);
    }
    return out;
  };
  const hull = Float64Array.from([...half(pts), ...half(pts.reverse())].flat());
  HULLS.set(name, hull);
  return hull;
}

/** A slot to measure: its name, its bone and what it wears at rest. */
export interface Measured {
  name: string;
  bone: number;
  symbol: string | null;
}

/**
 * The slots of these names, for measuring. A limb's fill, the hair's and the brows are left out: they lie inside an
 * outline that is measured. A hand reaches past its forearm's outline, so it stays in.
 */
export const measured = (pattern: RegExp): Measured[] =>
  rig.slots
    .filter(
      (s) => pattern.test(s.name) && !/^(fx|jet)|^(arm|thigh|shin)[BF]$|^(hair|curl|brow)$/.test(s.name),
    )
    .map((s) => ({ name: s.name, bone: BONE[s.bone]! * WORLD, symbol: s.symbol }));

/** All of him, effects left out. */
export const BODY = measured(/./);

/** The lowest point `slots` reach in rig y (down), as `poseBounds` measures it. */
export function lowestOf(
  world: World,
  slots: readonly Measured[],
  worn: Record<string, string | null> = {},
): number {
  let low = -Infinity;
  for (const slot of slots) {
    const swap = worn[slot.name];
    const name = swap !== undefined ? swap : slot.symbol;
    if (!name) continue;
    const [b, d, ty] = [world[slot.bone + 1]!, world[slot.bone + 3]!, world[slot.bone + 5]!];
    const hull = hullOf(name);
    for (let i = 0; i < hull.length; i += 2) {
      const y = b * hull[i]! + d * hull[i + 1]! + ty;
      if (y > low) low = y;
    }
  }
  return low;
}
