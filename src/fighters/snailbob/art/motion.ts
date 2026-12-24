import type { Pose } from '../../../render/rig/author';
import { poseBounds } from '../../../render/rig/geometry';
import { samplePose, type Affine, type RigPose } from '../../../render/rig/sample';
import type { AnimClip, FighterArt, Key } from '../../../render/rig/types';
import { rig } from './rig';

/**
 * What happens to a clip after it is keyed: his weight kept on the floor, his shell and eyestalks trailing the rest of
 * him, the light held on the upper left of his shell, and dust that opens and thins out. Most of these bake a key on
 * every frame, so clips.ts runs them on a clip the first time it plays.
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
/** The rig without its effects. */
const HIM: FighterArt = {
  ...asArt({ length: 0, keys: [] }),
  rig: { ...rig, slots: rig.slots.filter((s) => CARRIED.has(s.bone)) },
};
/** How far down the lowest thing he is made of reaches in `pose` (y down, the floor at 0), effects left out. */
const lowest = (pose: RigPose): number => poseBounds(HIM, pose)[3];

/** A sampled pose back as the offsets from rest that a key holds. */
const offsets = (p: RigPose): Pose =>
  Object.fromEntries(
    rig.bones.map(({ name, x, y, rot = 0, sx = 1, sy = 1 }) => {
      const b = p.local[name]!;
      return [name, { x: b.x - x, y: b.y - y, rot: b.rot - rot, sx: b.sx / sx, sy: b.sy / sy }];
    }),
  );

/** `clip` with a key on every frame, each frame's pose passed through `change` and its swaps through `dress`. */
function baked(
  clip: AnimClip,
  change: (pose: Pose, frame: number, sampled: RigPose) => Pose,
  dress: (swaps: Key['swaps'], frame: number) => Key['swaps'] = (swaps) => swaps,
): AnimClip {
  const art = asArt(clip);
  const keys: Key[] = [];
  for (let f = 0; f <= clip.length - (clip.loop ? 1 : 0); f++) {
    const p = samplePose(art, 'c', f, f);
    let swaps: Key['swaps'];
    let z: Key['z'];
    let ease: Key['ease'] = 'linear';
    for (const k of clip.keys) {
      if (k.frame > f) break;
      if (k.pose) ease = k.ease === 'step' ? 'step' : 'linear';
      if (k.swaps) swaps = k.swaps;
      if (k.z) z = k.z;
    }
    swaps = dress(swaps, f);
    keys.push({
      frame: f,
      pose: change(offsets(p), f, p),
      ease,
      ...(swaps ? { swaps } : {}),
      ...(z ? { z } : {}),
    });
  }
  return { ...clip, keys };
}

/** Frames of a clip, inclusive. */
export type Span = readonly [number, number];
const within = (spans: readonly Span[], f: number) => spans.some(([a, b]) => f >= a && f <= b);

const FOOT_OUT = { foot: 'foot', footLine: 'footLine' };
/** How far the shell sits off the floor once his foot is out under it. */
const FOOT_ROOM = 1.45;
/**
 * His foot squeezes out from under the shell as the shell rises off the floor, over the last frames before he is out.
 * The keys only bring the foot in once he is, which left the shell in the air until then.
 */
export function emerging(clip: AnimClip): AnimClip {
  const art = asArt(clip);
  if (clip.loop) return clip;
  const frames = Array.from({ length: clip.length + 1 }, (_, f) => samplePose(art, 'c', f, f));
  /** The gap between his sole and the shell above it. */
  const room = (p: RigPose) => p.world.foot!.ty - lowest(p);
  const upright = ({ c, d }: Affine) => d > 0.95 * Math.hypot(c, d);
  /** Frames until his foot is out, on those where the shell sits still, the right way up, with room under it. */
  const left = frames.map((p, f) => {
    const n = frames.slice(f, f + 6).findIndex((q) => q.symbols.foot);
    const still = p.symbols.lip === 'lipPeek' && upright(p.world.shell!) && upright(p.world.foot!);
    return n > 0 && still && room(p) > 0.2 && room(p) < FOOT_ROOM * 1.25 ? n : 0;
  });
  if (!left.some(Boolean)) return clip;
  return baked(
    clip,
    (pose, f, p) => {
      if (!left[f]) return pose;
      const { x, sx, sy, ...foot } = pose.foot!;
      const tall = Math.min(1, room(p) / FOOT_ROOM);
      const under = { x: Math.min(x!, 0), sx: sx! * (1 - 0.09 * left[f]), sy: sy! * tall };
      return { ...pose, foot: { ...foot, ...under } };
    },
    (swaps, f) => (left[f] ? { ...swaps, ...FOOT_OUT } : swaps),
  );
}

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

/** 1 while he faces ahead, -1 while the clip has him mirrored, where a bone's turns run the other way. */
const facing = ({ world: { body } }: RigPose) => (body!.a * body!.d - body!.b * body!.c < 0 ? -1 : 1);

/**
 * The stalks, and with `shell` the shell too, follow their keyed turns on springs instead of holding them exactly:
 * they start late, overshoot and settle, and a jerk of his head or body throws them the other way. On the frames in
 * `exact` they are where the clip puts them, for strikes they land themselves. A loop runs twice and keeps the second
 * time round, so it closes. The springs start over whenever he comes out of the shell or flips to face the other way.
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
    const way = facing(p);
    /** Whether his head was out and faced this way `k` frames ago. */
    const steady = (k: number) => !!step(k).symbols.head && facing(step(k)) === way;
    const fresh = i === 0 || !steady(1);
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
      was.v += (want - was.at) * s.pull - was.v * s.damp - (steady(2) ? way * jerk * s.throw : 0);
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

type Light = NonNullable<Key['swaps']>;
/** His shell as drawn, turned back on its edge, upside down and tipped forward, each lit from the screen's upper left. */
const UPRIGHT: Light = {};
const HUNG: Light = { shell: 'shellHung', gloss: 'glossHung' };
const OVER: Light = { shell: 'shellOver', gloss: 'glossOver' };
const TIPPED: Light = { shell: 'shellTipped', gloss: null };
/** The same with the gloss left hidden. */
const BARE = new Map([HUNG, OVER, TIPPED].map((light) => [light, { shell: light.shell! }] as const));
/** The drawing whose light fits a shell turned `turn` degrees. Each limit is about half way between two drawings. */
const fitting = (turn: number): Light => {
  if (turn > 135 || turn < -110) return OVER;
  return turn > 45 ? TIPPED : turn < -39 ? HUNG : UPRIGHT;
};
/**
 * Swaps in the drawing of the shell whose light fits the way it is turned, so the light stays where it is while he
 * hangs or plunges. No pose changes. A spin hides the gloss and its shell keeps one drawing, unless `partWay` says that
 * the clip hides the gloss but only turns the shell part of the way round.
 */
export function lit(clip: AnimClip, partWay = false): AnimClip {
  const art = asArt(clip);
  const lightAt = (f: number) => {
    const pose = samplePose(art, 'c', f, f);
    const { c, d } = pose.world.shell!;
    const light = fitting((Math.atan2(-c * facing(pose), d) * 180) / Math.PI);
    if (pose.symbols.gloss === 'gloss') return light;
    return partWay ? (BARE.get(light) ?? UPRIGHT) : UPRIGHT;
  };
  const whole = Array.from({ length: clip.length + (clip.loop ? 0 : 1) }, (_, f) => f);
  const frames = [...new Set([...clip.keys.map((k) => k.frame), ...whole])].sort((a, b) => a - b);
  let own: Key['swaps'];
  let light = UPRIGHT;
  return {
    ...clip,
    keys: frames.flatMap((f): Key[] => {
      const keys = clip.keys.filter((k) => k.frame === f);
      const swapped = keys.some((k) => k.swaps);
      for (const k of keys) own = k.swaps ?? own;
      const was = light;
      light = lightAt(f);
      if (light === was && (light === UPRIGHT || !swapped)) return keys;
      return [...keys.slice(0, -1), { ...(keys.at(-1) ?? { frame: f }), swaps: { ...own, ...light } }];
    }),
  };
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
