import { pointOf, reach, type Pose } from '../../../render/rig/author';
import { worldTransforms, type BoneTransform } from '../../../render/rig/sample';
import type { Key } from '../../../render/rig/types';
import { ANKLE, BODY_Y, FOOT, HAND, rig } from './rig';

/**
 * Authoring vocabulary for the Runner's clips: IK for her stubby legs and arms, pose mixing, antenna lag and the
 * face swaps. Rig space: y down, feet at the origin, facing right; rot > 0 is clockwise.
 */

export type Pt = readonly [number, number];

/** `deg` taken by whole turns to the nearest of `near`. */
const nearest = (deg: number, near: number) => deg - 360 * Math.round((deg - near) / 360);

/** World rotation (degrees) of every bone in `pose`. */
function worldRot(pose: Pose): Record<string, number> {
  const local: Record<string, BoneTransform> = {};
  for (const bone of rig.bones) {
    const p = pose[bone.name] ?? {};
    local[bone.name] = {
      x: bone.x + (p.x ?? 0),
      y: bone.y + (p.y ?? 0),
      rot: (bone.rot ?? 0) + (p.rot ?? 0),
      sx: (bone.sx ?? 1) * (p.sx ?? 1),
      sy: (bone.sy ?? 1) * (p.sy ?? 1),
    };
  }
  return Object.fromEntries(
    Object.entries(worldTransforms(rig, local)).map(([k, m]) => [k, (Math.atan2(m.b, m.a) * 180) / Math.PI]),
  );
}

/** Turns the feet so their soles meet the world at `back` and `front` degrees (0: flat, toes forward). */
function soles(pose: Pose, back = 0, front = 0): Pose {
  const w = worldRot(pose);
  return {
    ...pose,
    footB: { ...pose.footB, rot: back - (w.shinB ?? 0) },
    footF: { ...pose.footF, rot: front - (w.shinF ?? 0) },
  };
}

/** Plants the soles flat on rig points (the far leg on `back`, the near leg on `front`); knees bend forward. */
function feet(pose: Pose, back: Pt, front: Pt, bendB: 1 | -1 = 1, bendF: 1 | -1 = 1): Pose {
  const p = reach(rig, pose, 'thighB', 'shinB', FOOT, [back[0], back[1] - ANKLE], bendB);
  return soles(reach(rig, p, 'thighF', 'shinF', FOOT, [front[0], front[1] - ANKLE], bendF));
}

/** Puts the hands on rig points; null leaves that arm alone. Elbows bend down by default. */
export function hands(
  pose: Pose,
  back: Pt | null,
  front: Pt | null,
  bendB: 1 | -1 = -1,
  bendF: 1 | -1 = 1,
): Pose {
  let p = pose;
  if (back) p = reach(rig, p, 'armB', 'foreB', HAND, back, bendB);
  if (front) p = reach(rig, p, 'armF', 'foreF', HAND, front, bendF);
  return p;
}

export function key(frame: number, pose?: Pose, extra: Omit<Key, 'frame' | 'pose'> = {}): Key {
  return pose ? { frame, pose, ...extra } : { frame, ...extra };
}

/** Merges poses bone by bone (later wins per field). */
export function mix(...poses: Pose[]): Pose {
  const out: Pose = {};
  for (const p of poses) for (const [bone, bp] of Object.entries(p)) out[bone] = { ...out[bone], ...bp };
  return out;
}

/** Adds rotation to bones on top of a pose (antenna lag, a lean), keeping everything else. */
export function turn(pose: Pose, rots: Record<string, number>): Pose {
  const out: Pose = { ...pose };
  for (const [bone, r] of Object.entries(rots)) out[bone] = { ...out[bone], rot: (out[bone]?.rot ?? 0) + r };
  return out;
}

/** Antennae swung by `back` and `front` degrees from rest: positive trails them backwards when she moves right. */
export function ants(pose: Pose, back: number, front = back): Pose {
  return turn(pose, { antB: -back, antF: -front });
}

/** One pose, written compactly: body offsets, then soles and hands on rig points, then antenna swing. */
export interface Spec {
  x?: number;
  y?: number;
  rot?: number;
  sx?: number;
  sy?: number;
  /** Far sole, near sole (rig points). */
  legs?: [Pt, Pt];
  /** Knee directions for the far and near leg (1: forward). */
  knees?: [1 | -1, 1 | -1];
  /** Far hand, near hand (rig points); null leaves an arm at rest. */
  arms?: [Pt | null, Pt | null];
  elbows?: [1 | -1, 1 | -1];
  /** Where the face sits on the body: its shift and its turn, for looking up out of a lean. */
  look?: [number, number, number];
  /** Antenna swing (back, front), degrees; positive trails them behind her. */
  ant?: [number, number];
  /** Extra bone offsets, applied before the IK (raw limb angles for airborne poses, stretches). */
  raw?: Pose;
}

export function P(s: Spec): Pose {
  let p: Pose = mix(
    { body: { x: s.x ?? 0, y: s.y ?? 0, rot: s.rot ?? 0, sx: s.sx ?? 1, sy: s.sy ?? 1 } },
    s.raw ?? {},
  );
  if (s.legs) p = feet(p, s.legs[0], s.legs[1], ...(s.knees ?? [1, 1]));
  if (s.arms) p = hands(p, s.arms[0], s.arms[1], ...(s.elbows ?? [-1, 1]));
  if (s.look) p = mix(p, { face: { x: s.look[0], y: s.look[1], rot: s.look[2] } });
  if (s.ant) p = ants(p, s.ant[0], s.ant[1]);
  return p;
}

const PARENT = Object.fromEntries(rig.bones.map((b) => [b.name, b.parent]));

/**
 * Turns every part the short way from one posed key to the next (a bone a key leaves out tweens from rest). Each
 * part is measured with the parts it hangs from (its own turn plus its parents'), so a forearm and upper arm that
 * each turn the short way can't add up to the long way round. A lean of the body counts; a turn of the body past
 * 90 degrees (a flip) carries the rest round with it, and `body` keeps its authored angles, so flips still turn as
 * far as they are keyed.
 */
export function shortTurns(keys: Key[]): Key[] {
  const last: Record<string, number> = {};
  let body: number | undefined;
  return keys.map((k) => {
    if (!k.pose) return k;
    const pose = { ...k.pose };
    const now: Record<string, number> = {};
    const turned = pose.body?.rot ?? 0;
    const lean = body === undefined ? 0 : nearest(turned - body, 0);
    now.body = (last.body ?? 0) + (Math.abs(lean) > 90 ? 0 : lean);
    body = turned;
    for (const { name } of rig.bones) {
      if (name === 'root' || name === 'body') continue;
      const parent = PARENT[name];
      const above = parent && parent !== 'root' ? now[parent]! : 0;
      let rot = pose[name]?.rot ?? 0;
      const was = last[name];
      if (was !== undefined) rot = nearest(above + rot, was) - above;
      if (rot !== 0 || pose[name]?.rot !== undefined) pose[name] = { ...pose[name], rot };
      now[name] = above + rot;
    }
    Object.assign(last, now);
    return { ...k, pose };
  });
}

/** `a` moved `t` of the way to `b`, bone by bone, each part turning the short way as `shortTurns` tweens it. */
export function between(a: Pose, b: Pose, t: number): Pose {
  const [ka, kb] = shortTurns([key(0, a), key(1, b)]).map((k) => k.pose!);
  const out: Pose = {};
  const lerp = (u: number, v: number) => u + (v - u) * t;
  for (const bone of new Set([...Object.keys(ka!), ...Object.keys(kb!)])) {
    const [p, q] = [ka![bone] ?? {}, kb![bone] ?? {}];
    out[bone] = {
      x: lerp(p.x ?? 0, q.x ?? 0),
      y: lerp(p.y ?? 0, q.y ?? 0),
      rot: lerp(p.rot ?? 0, q.rot ?? 0),
      sx: lerp(p.sx ?? 1, q.sx ?? 1),
      sy: lerp(p.sy ?? 1, q.sy ?? 1),
    };
  }
  return out;
}

/** The narrowest her body gets while she turns round: less than this and she would blink out for a frame. */
const EDGE_ON = 0.58;

const EFFECTS = new Set(['fxBack', 'smear1', 'smear2', 'fx1', 'fx2', 'fxUnder']);
/** The effects among `swaps`, or everything but them. */
const only = (swaps: Record<string, string | null>, effects: boolean) =>
  Object.fromEntries(Object.entries(swaps).filter(([slot]) => EFFECTS.has(slot) === effects));

/**
 * Turning round on her feet: wherever the body's width changes sign between two posed keys, its tween would pass through
 * nothing. These keys take it a frame at a time instead, narrowing to EDGE_ON and coming out the other side, with the
 * next key's face from the moment she has turned. Its effects wait for the key itself.
 */
export function turnovers(keys: Key[]): Key[] {
  const out: Key[] = [];
  const posed = keys.filter((k) => k.pose);
  for (const k of keys) {
    out.push(k);
    if (!k.pose) continue;
    const next = posed[posed.indexOf(k) + 1];
    const [from, to] = [k.pose.body?.sx ?? 1, next?.pose!.body?.sx ?? 1];
    if (!next || from * to > 0) continue;
    const [first, second] = shortTurns([key(0, k.pose), key(1, next.pose)]).map((s) => s.pose!) as [
      Pose,
      Pose,
    ];
    const span = next.frame - k.frame;
    out[out.length - 1] = { ...k, ease: 'step' };
    let turned = false;
    for (let f = 1; f < span; f++) {
      const t = f / span;
      const pose = between(first, second, t);
      const near = t < 0.5 ? from : to;
      const width = EDGE_ON + (Math.abs(near) - EDGE_ON) * Math.abs(2 * t - 1);
      pose.body = { ...pose.body, sx: Math.sign(near) * width };
      const flips: boolean = !turned && t >= 0.5;
      turned ||= flips;
      const worn = keys.filter((q) => q.swaps && q.frame <= k.frame + f).at(-1)?.swaps ?? {};
      out.push(
        key(k.frame + f, pose, {
          ease: 'step',
          ...(flips && next.swaps && { swaps: { ...only(worn, true), ...only(next.swaps, false) } }),
          ...(flips && next.z && { z: next.z }),
        }),
      );
    }
  }
  return out.sort((a, b) => a.frame - b.frame);
}

/** The parts a somersault takes straight from one pose to the other, whatever the tuck does. */
const CARRIED = ['armB', 'foreB', 'handB', 'armF', 'foreF', 'handF', 'footB', 'footF'];

/** Where her middle is in `pose`, up the screen (rig y). */
const middle = (pose: Pose) => (pose.root?.y ?? 0) + (pose.root?.sy ?? 1) * (BODY_Y + (pose.body?.y ?? 0));

/**
 * Tumbling from her feet to a handstand or back, between key frames `from` and `to` (neither is returned). One of the
 * two poses is drawn upside down (root sy -1), and tweening that would press her flat, so she tucks and goes over
 * head first instead: a quarter turn the right way up, then a quarter turn drawn upside down, her back to the camera
 * where the two meet.
 */
export function somersault(from: number, a: Pose, to: number, b: Pose, tuck: Pose): Key[] {
  const span = to - from;
  const [up, over] = [a.root?.sy ?? 1, b.root?.sy ?? 1];
  return Array.from({ length: span - 1 }, (_, i) => {
    const t = (i + 1) / span;
    const first = t < 0.5;
    const own = first ? a : b;
    const near = nearest(own.body?.rot ?? 0, 0);
    // How far into the tuck and the quarter turn: all the way at the middle.
    const k = 1 - Math.abs(2 * t - 1);
    const flat = { root: {}, body: {} };
    const swung = between({ ...a, ...flat }, { ...b, ...flat }, t);
    const carried = Object.fromEntries(CARRIED.map((bone) => [bone, swung[bone] ?? {}]));
    const limbs = { ...between({ ...own, ...flat }, { ...tuck, ...flat }, k), ...carried };
    const sy = first ? up : over;
    const body = { x: (own.body?.x ?? 0) * (1 - k), rot: near + (76 - near) * k, sx: 1, sy: 1 };
    const height = middle(a) + (middle(b) - middle(a)) * t;
    const pose: Pose = { ...limbs, body, root: { y: height - sy * BODY_Y, sy } };
    return key(from + i + 1, pose, { ease: 'step', swaps: k > 0.45 ? AWAY : {}, z: {} });
  });
}

/**
 * `pose` with one leg lifted to clear the floor by `clear`: its ankle raised (only) as far as that takes, the knee on
 * the side that turns the leg least, the foot at the angle it had.
 */
export function clearLeg(pose: Pose, side: 'B' | 'F', clear = 0.4): Pose {
  const [thigh, shin, foot] = [`thigh${side}`, `shin${side}`, `foot${side}`];
  const [ax, ay] = pointOf(rig, pose, foot);
  const was = worldRot(pose);
  const [one, other] = ([1, -1] as const).map((bend) =>
    reach(rig, pose, thigh, shin, FOOT, [ax, Math.min(ay, -ANKLE - clear)], bend),
  ) as [Pose, Pose];
  const off = (q: Pose) => Math.abs(nearest(worldRot(q)[thigh]! - was[thigh]!, 0));
  const legs = off(one) <= off(other) ? one : other;
  return mix(legs, {
    [foot]: { rot: (pose[foot]?.rot ?? 0) - nearest(worldRot(legs)[shin]! - was[shin]!, 0) },
  });
}

/** An in-between drawing `t` of the way from `a` to `b` with one leg passing over the floor instead of through it. */
export const passing = (a: Pose, b: Pose, t: number, side: 'B' | 'F', clear = 0.4): Pose =>
  clearLeg(between(a, b, t), side, clear);

/** Face swaps. */
export const FACE = { face: 'face' };
export const BLINK = { face: 'faceBlink' };
export const ANGRY = { face: 'faceAngry' };
export const SHOUT = { face: 'faceShout' };
export const HURT = { face: 'faceHurt' };
export const SCARED = { face: 'faceScared' };
export const HAPPY = { face: 'faceHappy' };
export const FRONT = { face: 'faceFront', body: 'bodyFront' };
export const FRONT_HAPPY = { face: 'faceFrontHappy', body: 'bodyFront' };
export const DIZZY = { face: 'faceFrontDizzy', body: 'bodyFront' };
/** Facing away (rolls, the back half of a spin): no face. */
export const AWAY = { face: 'faceBack', body: 'bodyBack', marks: null };

/** Draw order for `slots`, in the order given, just over slot `over` (the rig's slot order is back to front). */
const above = (over: string, slots: string[]): Record<string, number> => {
  const at = rig.slots.findIndex((s) => s.name === over);
  return Object.fromEntries(slots.map((name, i) => [name, at + (i + 1) / (slots.length + 1)]));
};
const pieces = (...bones: string[]) => [...bones.map((b) => `${b}Line`), ...bones];
/** The far arm drawn over everything, for punches, grabs and both hands on a ledge. */
export const FAR_ARM_IN_FRONT = above('handF', pieces('armB', 'foreB', 'handB'));
/** Her near leg drawn over her body, as it swings round in front of her seat. */
export const NEAR_LEG_IN_FRONT = above('hat', pieces('thighF', 'shinF', 'footF'));

/** Her standing pose from the front-view art: feet apart under the body, arms out a little at her sides. */
export const STAND = hands(feet({ body: { y: 0.3 } }, [1.6, 0], [-1.4, 0]), [4.86, -4.3], [-4.78, -4.2]);

/** Knees bent and body sunk, arms tucked. */
export const CROUCH = hands(
  feet({ body: { y: 1.55, sy: 0.9, sx: 1.08, rot: 6 } }, [2.1, 0], [-1.9, 0]),
  [4.8, -2.7],
  [-4.6, -2.6],
);
