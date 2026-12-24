import type { Pose } from '../../../render/rig/author';
import { flattenPath } from '../../../render/rig/geometry';
import { ease, type Affine } from '../../../render/rig/sample';
import type { AnimClip, Key } from '../../../render/rig/types';
import { rig } from './rig';

/**
 * Her clips sampled frame by frame while the art loads, for motion.ts to work over. It gives the same poses as the
 * renderer's `samplePose`, but fills flat arrays instead of making objects: her clips are 3,000 frames of 28 bones, and
 * the game waits for them.
 */

const BONES = rig.bones.length;
/** Each bone's place in the arrays. */
const BONE = Object.fromEntries(rig.bones.map((b, i) => [b.name, i]));
const PARENT = rig.bones.map((b) => (b.parent ? BONE[b.parent]! : -1));
/** x, y, rot, sx and sy of every bone at rest. */
const REST = new Float64Array(rig.bones.flatMap(({ x, y, rot = 0, sx = 1, sy = 1 }) => [x, y, rot, sx, sy]));
const STILL = new Float64Array(rig.bones.flatMap(() => [0, 0, 0, 1, 1]));
/** The bones the body carries, itself included. */
const CARRIED = rig.bones.reduce<number[]>(
  (all, { name }, i) => (name === 'body' || all.includes(PARENT[i]!) ? [...all, i] : all),
  [],
);

const hulls = new Map<string, Float64Array>();

/** The convex hull of a symbol's paths, as x, y pairs: only it can hold the drawing's lowest point. */
function hull(symbol: string): Float64Array {
  const known = hulls.get(symbol);
  if (known) return known;
  const drawn = rig.symbols[symbol];
  const pts: [number, number][] = [];
  if (Array.isArray(drawn))
    for (const shape of drawn)
      for (const poly of flattenPath(shape.d, 4))
        for (let i = 0; i < poly.length; i += 2) pts.push([poly[i]!, poly[i + 1]!]);
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = (ordered: [number, number][]) => {
    const out: [number, number][] = [];
    for (const p of ordered) {
      while (out.length > 1) {
        const [a, b] = [out[out.length - 2]!, out[out.length - 1]!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out;
  };
  const found = new Float64Array([...half(pts), ...half(pts.reverse())].flat());
  hulls.set(symbol, found);
  return found;
}

/** How far down (rig y) `symbol` reaches when it is drawn through `m`. */
export function depth(symbol: string, m: Affine): number {
  const pts = hull(symbol);
  let low = -Infinity;
  for (let i = 0; i < pts.length; i += 2) low = Math.max(low, m.b * pts[i]! + m.d * pts[i + 1]!);
  return low + m.ty;
}

/** Slots left out when a frame is measured against the floor: the effects, which cross it freely, and the stick. */
const LOOSE = new Set(['fxBack', 'smear1', 'smear2', 'fx1', 'fx2', 'fxUnder', 'cane', 'glowB', 'glowF']);
/** The antennae's bones. They bend out of the floor's way on their own (motion.ts), so she never lies on them. */
const ANTENNAE = new Set(['antB', 'antB2', 'antF', 'antF2'].map((bone) => BONE[bone]!));

export class Frames {
  readonly count: number;
  /** The symbol the face slot shows on each frame. */
  readonly faces: (string | null)[] = [];
  private readonly local: Float64Array;
  private readonly world: Float64Array;
  /** What is drawn on each frame, as [bone, hull] pairs. Frames that share swaps share a list. */
  private readonly drawn: [number, Float64Array][][] = [];

  constructor(clip: AnimClip) {
    this.count = clip.loop ? clip.length : clip.length + 1;
    this.local = new Float64Array(this.count * BONES * 5);
    this.world = new Float64Array(this.count * BONES * 6);
    this.pose(clip);
    this.place();
    this.dress(clip);
  }

  /** Every bone's transform in its parent, tweened between the posed keys. */
  private pose(clip: AnimClip): void {
    const keys = clip.keys.filter((k) => k.pose);
    if (!keys.length) keys.push({ frame: 0, pose: {} });
    const flat = keys.map((k) => {
      const out = STILL.slice();
      for (const [bone, p] of Object.entries(k.pose!)) {
        const at = BONE[bone]! * 5;
        if (p.x !== undefined) out[at] = p.x;
        if (p.y !== undefined) out[at + 1] = p.y;
        if (p.rot !== undefined) out[at + 2] = p.rot;
        if (p.sx !== undefined) out[at + 3] = p.sx;
        if (p.sy !== undefined) out[at + 4] = p.sy;
      }
      return out;
    });
    const last = keys.length - 1;
    const wraps = !!clip.loop && last > 0;
    for (let f = 0, i = 0; f < this.count; f++) {
      while (i < last && keys[i + 1]!.frame <= f) i++;
      let [from, to, u] = [i, i, 0];
      if (f < keys[i]!.frame) {
        const span = keys[0]!.frame + clip.length - keys[last]!.frame;
        if (wraps) [from, to, u] = [last, 0, span > 0 ? (f + clip.length - keys[last]!.frame) / span : 0];
      } else if (i < last) {
        [to, u] = [i + 1, (f - keys[i]!.frame) / (keys[i + 1]!.frame - keys[i]!.frame || 1)];
      } else if (wraps) {
        [to, u] = [0, (f - keys[i]!.frame) / (keys[0]!.frame + clip.length - keys[i]!.frame || 1)];
      }
      const k = to === from ? 0 : ease((keys[from] as Key).ease ?? 'inOut', Math.min(Math.max(u, 0), 1));
      const [a, b] = [flat[from]!, flat[to]!];
      const at = f * BONES * 5;
      for (let j = 0; j < BONES * 5; j++) {
        const v = a[j]! + (b[j]! - a[j]!) * k;
        this.local[at + j] = j % 5 < 3 ? REST[j]! + v : REST[j]! * v;
      }
    }
  }

  /** Every bone's matrix in rig space, as sample.ts `worldTransforms` works them out. */
  private place(): void {
    const { local, world } = this;
    /** What the children of each bone hang from: its matrix, without the scale of a `localScale` bone. */
    const frame = new Float64Array(BONES * 6);
    for (let f = 0; f < this.count; f++)
      for (let i = 0; i < BONES; i++) {
        const [l, w, h, parent] = [(f * BONES + i) * 5, (f * BONES + i) * 6, i * 6, PARENT[i]!];
        const [sx, sy] = [local[l + 3]!, local[l + 4]!];
        const r = (local[l + 2]! * Math.PI) / 180;
        const [cos, sin] = [Math.cos(r), Math.sin(r)];
        let [x, y] = [local[l]!, local[l + 1]!];
        let [a, b, c, d, tx, ty] = [1, 0, 0, 1, 0, 0];
        if (parent >= 0) {
          const p = parent * 6;
          [a, b, c] = [frame[p]!, frame[p + 1]!, frame[p + 2]!];
          [d, tx, ty] = [frame[p + 3]!, frame[p + 4]!, frame[p + 5]!];
          if (rig.bones[parent]!.localScale) {
            x *= local[(f * BONES + parent) * 5 + 3]!;
            y *= local[(f * BONES + parent) * 5 + 4]!;
          }
        }
        const own = rig.bones[i]!.localScale;
        const put = (out: Float64Array, at: number, kx: number, ky: number) => {
          out[at] = (a * cos + c * sin) * kx;
          out[at + 1] = (b * cos + d * sin) * kx;
          out[at + 2] = (c * cos - a * sin) * ky;
          out[at + 3] = (d * cos - b * sin) * ky;
          out[at + 4] = a * x + c * y + tx;
          out[at + 5] = b * x + d * y + ty;
        };
        put(world, w, sx, sy);
        put(frame, h, own ? 1 : sx, own ? 1 : sy);
      }
  }

  /** Which symbols are drawn when, in her own skin. */
  private dress(clip: AnimClip): void {
    const swapping = clip.keys.filter((k) => k.swaps);
    let shown: [number, Float64Array][] | undefined;
    let face: string | null = null;
    for (let f = 0, i = 0; f < this.count; f++) {
      while (i < swapping.length && swapping[i]!.frame <= f) [i, shown] = [i + 1, undefined];
      if (!shown) {
        const swaps = { ...clip.swaps, ...swapping[i - 1]?.swaps };
        shown = [];
        for (const slot of rig.slots) {
          const symbol = swaps[slot.name] !== undefined ? swaps[slot.name]! : slot.symbol;
          if (slot.name === 'face') face = symbol;
          if (symbol && !LOOSE.has(slot.name)) shown.push([BONE[slot.bone]!, hull(symbol)]);
        }
      }
      this.drawn.push(shown);
      this.faces.push(face);
    }
  }

  /** `bone`'s rotation in its parent on frame `f`. */
  rot(f: number, bone: string): number {
    return this.local[(f * BONES + BONE[bone]!) * 5 + 2]!;
  }

  /** Where `bone` starts in its parent on frame `f`. */
  offset(f: number, bone: string): [number, number] {
    const i = (f * BONES + BONE[bone]!) * 5;
    return [this.local[i]!, this.local[i + 1]!];
  }

  /** `bone`'s matrix on frame `f`. */
  at(f: number, bone: string): Affine {
    const i = (f * BONES + BONE[bone]!) * 6;
    const w = this.world;
    return { a: w[i]!, b: w[i + 1]!, c: w[i + 2]!, d: w[i + 3]!, tx: w[i + 4]!, ty: w[i + 5]! };
  }

  /** Moves `bone`, and everything hanging from it, by (x, y) in its parent's space on frame `f`. */
  nudge(f: number, bone: string, x: number, y: number): void {
    const [i, parent] = [BONE[bone]!, rig.bones[BONE[bone]!]!.parent!];
    const { a, b, c, d } = this.at(f, parent);
    this.local[(f * BONES + i) * 5]! += x;
    this.local[(f * BONES + i) * 5 + 1]! += y;
    const moved = new Set<number>();
    for (let j = i; j < BONES; j++) {
      if (j !== i && !moved.has(PARENT[j]!)) continue;
      moved.add(j);
      this.world[(f * BONES + j) * 6 + 4]! += a * x + c * y;
      this.world[(f * BONES + j) * 6 + 5]! += b * x + d * y;
    }
  }

  /**
   * The lowest point (rig y) of her on frame `f`, with the bones `sides` gives -1 drawn mirrored, and her antennae left
   * out unless `whole`.
   */
  lowest(f: number, sides: Record<string, number> = {}, whole = false): number {
    let low = -Infinity;
    for (const [bone, pts] of this.drawn[f]!) {
      if (!whole && ANTENNAE.has(bone)) continue;
      const w = (f * BONES + bone) * 6;
      const side = sides[rig.bones[bone]!.name] ?? 1;
      const [b, d, ty] = [this.world[w + 1]! * side, this.world[w + 3]!, this.world[w + 5]!];
      for (let i = 0; i < pts.length; i += 2) {
        const y = b * pts[i]! + d * pts[i + 1]! + ty;
        if (y > low) low = y;
      }
    }
    return low;
  }

  /**
   * Lifts every frame (through `body`) until her lowest point is clear of the floor and, when she `rests` on it, lowers
   * the ones that float. `sides` holds each frame's mirrored bones.
   */
  standOnFloor(sides: Record<string, number>[], rests: boolean): void {
    for (let f = 0; f < this.count; f++) {
      const sink = this.lowest(f, sides[f], !rests);
      if (sink <= 0 && !rests) continue;
      // An upside-down root (a handstand) lifts the other way.
      const upright = Math.sign(this.local[(f * BONES + BONE.root!) * 5 + 4]!);
      this.local[(f * BONES + BONE.body!) * 5 + 1]! -= sink * upright;
      for (const bone of CARRIED) this.world[(f * BONES + bone) * 6 + 5]! -= sink;
    }
  }

  /** Frame `f` as the offsets of a pose, leaving out the bones at rest. */
  offsets(f: number): Pose {
    const pose: Pose = {};
    for (let i = 0; i < BONES; i++) {
      const [l, r] = [(f * BONES + i) * 5, i * 5];
      const [x, y, rot] = [
        this.local[l]! - REST[r]!,
        this.local[l + 1]! - REST[r + 1]!,
        this.local[l + 2]! - REST[r + 2]!,
      ];
      const [sx, sy] = [this.local[l + 3]! / REST[r + 3]!, this.local[l + 4]! / REST[r + 4]!];
      if (x || y || rot || sx !== 1 || sy !== 1) pose[rig.bones[i]!.name] = { x, y, rot, sx, sy };
    }
    return pose;
  }
}
