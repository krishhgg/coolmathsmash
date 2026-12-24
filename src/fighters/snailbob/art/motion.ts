import type { Pose } from '../../../render/rig/author';
import { flattenPath } from '../../../render/rig/geometry';
import { samplePose, type RigPose } from '../../../render/rig/sample';
import type { AnimClip, FighterArt, Key } from '../../../render/rig/types';
import { rig } from './rig';

/**
 * What happens to a clip after it is keyed: his weight kept on the floor, his shell and eyestalks trailing the rest of
 * him, and dust that opens and thins out. Each one bakes a key on every frame, so clips.ts runs them on a clip the
 * first time it plays.
 */

const asArt = (clip: AnimClip): FighterArt => ({
  rig,
  clips: { c: clip },
  palettes: { default: {} },
  height: 0,
  icon: '',
});

/** Bones the body carries: everything but the free effect bones. */
const CARRIED = new Set(
  rig.bones
    .filter(function carried(b): boolean {
      return b.name === 'body' || (!!b.parent && carried(rig.bones.find((p) => p.name === b.parent)!));
    })
    .map((b) => b.name),
);
const HIS_SLOTS = rig.slots.filter((s) => CARRIED.has(s.bone));

const HULLS = new Map<string, readonly number[]>();
/** The convex hull of a drawing, as x, y pairs: the only points of it that can be its lowest, however it is turned. */
function hull(name: string): readonly number[] {
  const known = HULLS.get(name);
  if (known) return known;
  const shapes = rig.symbols[name];
  const pts: [number, number][] = [];
  for (const { d } of Array.isArray(shapes) ? shapes : [])
    for (const p of flattenPath(d, 4)) for (let i = 0; i < p.length; i += 2) pts.push([p[i]!, p[i + 1]!]);
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const side = (from: readonly [number, number][]) => {
    const out: [number, number][] = [];
    for (const p of from) {
      while (out.length > 1) {
        const [a, b] = [out.at(-2)!, out.at(-1)!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out;
  };
  const points = [...side(pts), ...side([...pts].reverse())].flat();
  HULLS.set(name, points);
  return points;
}
/** How far down the lowest thing he is made of reaches in `pose` (y down, the floor at 0), effects left out. */
function lowest(pose: RigPose): number {
  let low = -Infinity;
  for (const slot of HIS_SLOTS) {
    const name = pose.symbols[slot.name];
    if (!name) continue;
    const { b, d, ty } = pose.world[slot.bone]!;
    const pts = hull(name);
    for (let i = 0; i < pts.length; i += 2) low = Math.max(low, b * pts[i]! + d * pts[i + 1]! + ty);
  }
  return low;
}

/** A sampled pose back as the offsets from rest that a key holds. */
const offsets = (p: RigPose): Pose =>
  Object.fromEntries(
    rig.bones.map(({ name, x, y, rot = 0, sx = 1, sy = 1 }) => {
      const b = p.local[name]!;
      return [name, { x: b.x - x, y: b.y - y, rot: b.rot - rot, sx: b.sx / sx, sy: b.sy / sy }];
    }),
  );

/** `clip` with a key on every frame, each frame's pose passed through `change`. */
function baked(clip: AnimClip, change: (pose: Pose, frame: number, sampled: RigPose) => Pose): AnimClip {
  const art = asArt(clip);
  const keys: Key[] = [];
  for (let f = 0; f <= clip.length - (clip.loop ? 1 : 0); f++) {
    const p = samplePose(art, 'c', f, f);
    let swaps: Key['swaps'];
    let z: Key['z'];
    for (const k of clip.keys) {
      if (k.frame > f) break;
      if (k.swaps) swaps = k.swaps;
      if (k.z) z = k.z;
    }
    keys.push({
      frame: f,
      pose: change(offsets(p), f, p),
      ease: 'linear',
      ...(swaps ? { swaps } : {}),
      ...(z ? { z } : {}),
    });
  }
  return { ...clip, keys };
}

/** Frames of a clip, inclusive. */
export type Span = readonly [number, number];
const within = (spans: readonly Span[], f: number) => spans.some(([a, b]) => f >= a && f <= b);

/**
 * Moves him up or down so the lowest thing he is made of rests on the floor, on every frame outside `aloft` (where he
 * has left it on purpose) from `from` on. On those frames he is only lifted, never lowered. His poses squash and stretch about his
 * middle, which pulled his foot off the floor or pushed it through. Effects stay where they are.
 */
export function planted(clip: AnimClip, aloft: readonly Span[] = [], from = 0): AnimClip {
  return baked(clip, (pose, f, sampled) => {
    if (f < from) return pose;
    const low = lowest(sampled);
    if (low <= 0 && within(aloft, f)) return pose;
    return { ...pose, body: { ...pose.body, y: pose.body!.y! - low } };
  });
}

/** One trailing turn: how hard it is pulled to its pose, how fast it settles, and how far his own speed throws it. */
interface Spring {
  pull: number;
  damp: number;
  throw: number;
}
const LOWER: Spring = { pull: 0.4, damp: 0.52, throw: 7 };
const UPPER: Spring = { pull: 0.3, damp: 0.42, throw: 9 };
const SHELL: Spring = { pull: 0.36, damp: 0.5, throw: 3.2 };
const STALKS: [string, Spring][] = [
  ['stalkB1', LOWER],
  ['stalkB2', UPPER],
  ['stalkF1', { ...LOWER, pull: 0.45 }],
  ['stalkF2', { ...UPPER, pull: 0.34 }],
];
/** Degrees a trailing part may lag its pose, so a hard stop never folds a stalk over. */
const MAX_LAG = 26;
const clamp = (v: number, by: number) => Math.max(-by, Math.min(by, v));

/**
 * The stalks, and with `shell` the shell too, follow their keyed turns on springs instead of holding them exactly:
 * they start late, overshoot and settle, and a jerk of his head or body throws them the other way. On the frames in
 * `exact` they are where the clip puts them, for strikes they land themselves. A loop runs twice and keeps the second
 * time round, so it closes. The springs start over whenever he comes out of the shell.
 */
export function trailing(
  clip: AnimClip,
  { shell = false, exact = [] }: { shell?: boolean; exact?: readonly Span[] } = {},
): AnimClip {
  const art = asArt(clip);
  const parts: [string, Spring, string][] = [
    ...STALKS.map(([bone, s]) => [bone, s, 'head'] as [string, Spring, string]),
    ...(shell ? [['shell', SHELL, 'neck'] as [string, Spring, string]] : []),
  ];
  const count = clip.loop ? clip.length : clip.length + 1;
  const frames = Array.from({ length: count }, (_, f) => samplePose(art, 'c', f, f));
  const lag: Record<string, number>[] = frames.map(() => ({}));
  const state: Record<string, { at: number; v: number }> = {};
  for (let i = 0; i < count * (clip.loop ? 2 : 1); i++) {
    const f = i % count;
    const p = frames[f]!;
    const step = (k: number) => frames[clip.loop ? (f - k + count) % count : Math.max(0, f - k)]!;
    const fresh = i === 0 || !step(1).symbols.head;
    for (const [bone, s, on] of parts) {
      const want = p.local[bone]!.rot;
      const was = state[bone];
      if (!was || fresh || within(exact, f)) {
        state[bone] = { at: want, v: 0 };
        lag[f]![bone] = 0;
        continue;
      }
      const x = (q: RigPose) => q.world[on]!.tx;
      const jerk = clamp(x(p) - 2 * x(step(1)) + x(step(2)), 1.2);
      was.v += (want - was.at) * s.pull - was.v * s.damp - (step(2).symbols.head ? jerk * s.throw : 0);
      was.at = want + clamp(was.at + was.v - want, MAX_LAG);
      lag[f]![bone] = was.at - want;
    }
  }
  return baked(clip, (pose, f) => {
    const out = { ...pose };
    for (const [bone, by] of Object.entries(lag[f]!)) out[bone] = { ...out[bone], rot: out[bone]!.rot! + by };
    return out;
  });
}

/**
 * Dust on `slot` ages: from each frame in `stages` on, wherever the clip shows a puff there, it shows that stage of it
 * (fx.ts: `dust` bursts, `dust2` billows, `dust3` opens and `dust4` is the last wisps).
 */
export function aging(clip: AnimClip, slot: string, stages: readonly [number, string][]): AnimClip {
  const stageOn = (f: number) => stages.filter(([at]) => at <= f).at(-1)?.[1] ?? 'dust';
  const puff = (swaps: Key['swaps'], f: number): Key['swaps'] =>
    swaps?.[slot]?.startsWith('dust') ? { ...swaps, [slot]: stageOn(f) } : swaps;
  const frames = [...new Set([...clip.keys.map((k) => k.frame), ...stages.map(([f]) => f)])].sort(
    (a, b) => a - b,
  );
  let shown = clip.swaps;
  return {
    ...clip,
    keys: frames.flatMap((f): Key[] => {
      const own = clip.keys.filter((k) => k.frame === f);
      for (const k of own) if (k.swaps) shown = { ...clip.swaps, ...k.swaps };
      const swaps = puff(shown, f);
      if (!own.length) return swaps === shown ? [] : [{ frame: f, swaps: swaps! }];
      return own.map((k, i) => (i === own.length - 1 && swaps !== shown ? { ...k, swaps: swaps! } : k));
    }),
  };
}
