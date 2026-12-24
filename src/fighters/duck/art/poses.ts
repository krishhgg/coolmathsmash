import type { Pose } from '../../../render/rig/author';
import {
  samplePose,
  toLocal,
  worldTransforms,
  type Affine,
  type BoneTransform,
} from '../../../render/rig/sample';
import type { AnimClip, BonePose, Key, Rig } from '../../../render/rig/types';
import { ANKLE, SHIN, THIGH } from './parts';
import { HEAD_X, HEAD_Y, rig } from './rig';
import { WING } from './wings';

/**
 * Authoring vocabulary for the Duck's clips: placing the head, legs and wings on rig points, effect placement and swap
 * sets. Rig space: y down, feet at the origin, facing right; rot > 0 is clockwise (the body leans forwards). finish.ts
 * works out what follows from a pose: the neck, the loose feathers and which side of a wing shows.
 */

export type Pt = readonly [number, number];
export const DEG = 180 / Math.PI;

function locals(pose: Pose, bones = rig.bones): Record<string, BoneTransform> {
  const out: Record<string, BoneTransform> = {};
  for (const bone of bones) {
    const p = pose[bone.name] ?? {};
    out[bone.name] = {
      x: bone.x + (p.x ?? 0),
      y: bone.y + (p.y ?? 0),
      rot: (bone.rot ?? 0) + (p.rot ?? 0),
      sx: (bone.sx ?? 1) * (p.sx ?? 1),
      sy: (bone.sy ?? 1) * (p.sy ?? 1),
    };
  }
  return out;
}

const chains = new Map<string, Rig>();
/** The rig cut down to `names` and the bones they hang from. */
function chain(names: readonly string[]): Rig {
  if (!names.length) return rig;
  const id = names.join();
  let part = chains.get(id);
  if (!part) {
    const wanted = new Set(names);
    // Parents come first in the rig, so going backwards finds a bone's whole chain.
    for (const b of [...rig.bones].reverse()) if (b.parent && wanted.has(b.name)) wanted.add(b.parent);
    chains.set(id, (part = { bones: rig.bones.filter((b) => wanted.has(b.name)), slots: [], symbols: {} }));
  }
  return part;
}

/** Where the named bones are in `pose`, or all of them. */
export function world(pose: Pose, ...names: string[]): Record<string, Affine> {
  const part = chain(names);
  return worldTransforms(part, locals(pose, part.bones));
}

/** World rotation of a bone's frame in degrees (scale and mirroring left out). */
export function angle(m: Affine): number {
  return Math.atan2(m.b, m.a) * DEG;
}

const round = (v: number) => Math.round(v * 1000) / 1000;

/** Merges poses bone by bone (later wins per field). */
export function mix(...poses: Pose[]): Pose {
  const out: Pose = {};
  for (const p of poses) for (const [bone, bp] of Object.entries(p)) out[bone] = { ...out[bone], ...bp };
  return out;
}

export function key(frame: number, pose?: Pose, extra: Omit<Key, 'frame' | 'pose'> = {}): Key {
  return pose ? { frame, pose, ...extra } : { frame, ...extra };
}

/** Rig point of a bone's origin (or of a point in its space) in `pose`. */
export function at(pose: Pose, bone: string, x = 0, y = 0): [number, number] {
  const m = world(pose, bone)[bone]!;
  return [m.a * x + m.c * y + m.tx, m.b * x + m.d * y + m.ty];
}

/**
 * Puts the head's centre on rig point `to`, measured in the belly's frame so the head rides the body, with the beak
 * pointing at world angle `aim` (degrees, 0 = forwards, 90 = down).
 */
export function headAt(pose: Pose, to: Pt, aim: number): Pose {
  const w = world(pose, 'body').body!;
  const tilt = aim - angle(w);
  const sx = Math.hypot(w.a, w.b);
  const sy = Math.hypot(w.c, w.d);
  const frame: Affine = { a: w.a / sx, b: w.b / sx, c: w.c / sy, d: w.d / sy, tx: w.tx, ty: w.ty };
  const [lx, ly] = toLocal(frame, to[0], to[1]);
  const bs = pose.body ?? {};
  return mix(pose, {
    head: { x: round(lx / (bs.sx ?? 1) - HEAD_X), y: round(ly / (bs.sy ?? 1) - HEAD_Y), rot: tilt },
  });
}

/** How far a foot's planted point sits above its sole, so ankles are placed as heights off the floor. */
const HEEL = 0.19;
/** The furthest a leg stretches, as a share of its length. */
const STRETCH = 1.26;
/** From the planted point up to the ankle, for a foot at world angle `toe`. */
const lift = (toe: number): Pt => [
  (ANKLE - HEEL) * Math.sin(toe / DEG),
  -(ANKLE - HEEL) * Math.cos(toe / DEG),
];

/**
 * Plants a leg: the sole goes on rig point `to` (0.19 above the floor is standing on it) with the foot at world angle
 * `toe` (degrees, 0 = flat forwards, 90 = straight down). The knee bends forwards, or back with `bend` -1. A leg that
 * can't reach stretches a little, thinning, and past that the foot comes off its mark.
 */
export function leg(pose: Pose, side: 'B' | 'F', to: Pt, toe = 0, bend: 1 | -1 = 1, most = STRETCH): Pose {
  const w = world(pose, `leg${side}`);
  const hip = w[`leg${side}`]!;
  const [ox, oy] = lift(toe);
  const vx = to[0] + ox - hip.tx;
  const vy = to[1] + oy - hip.ty;
  const whole = THIGH + SHIN;
  const d = Math.min(whole * most, Math.max(0.35, Math.hypot(vx, vy)));
  // Folded tight the leg draws in a little, so a short reach doesn't throw the knee far out.
  const k = Math.max(0.8, d / (whole * 0.985), Math.min(1, 0.62 + (0.38 * d) / 1.7));
  const [a, b] = [THIGH * k, SHIN * k];
  const reach = Math.min(d, a + b - 1e-4);
  const along = Math.atan2(-vx, vy) * DEG;
  const hipTurn =
    Math.acos(Math.min(1, Math.max(-1, (a * a + reach * reach - b * b) / (2 * a * reach)))) * DEG;
  const kneeTurn = Math.acos(Math.min(1, Math.max(-1, (a * a + b * b - reach * reach) / (2 * a * b)))) * DEG;
  const thigh = along - bend * hipTurn;
  const shin = thigh + bend * (180 - kneeTurn);
  const thin = round(k > 1 ? Math.max(0.72, 1 / Math.sqrt(k)) : 1);
  return mix(pose, {
    [`leg${side}`]: { rot: round(thigh - angle(w.body!)), sy: round(k), sx: thin },
    [`shin${side}`]: { rot: round(shin - thigh), sy: round(k), sx: thin },
    [`foot${side}`]: { rot: round(toe - shin) },
  });
}

/** Where a foot stands in `pose`, as `leg` takes it, and its world angle. */
export function footing(pose: Pose, side: 'B' | 'F'): { to: Pt; toe: number } {
  const m = world(pose, `foot${side}`)[`foot${side}`]!;
  const toe = angle(m);
  const [ox, oy] = lift(toe);
  return { to: [m.tx - ox, m.ty - oy], toe };
}

/** Both feet planted on the ground at x positions `back` and `front`. */
export function feet(pose: Pose, back: number, front: number, toeB = 0, toeF = 0): Pose {
  return leg(leg(pose, 'B', [back, -HEEL], toeB), 'F', [front, -HEEL], toeF);
}

/**
 * Points a wing at world angle `to` (degrees: 0 forwards, 90 down, -90 up, 180 back) from its shoulder, stretched along
 * its length by `reach`.
 */
export function wing(pose: Pose, side: 'B' | 'F', to: number, reach = 1, thick = 1): Pose {
  const w = world(pose, 'body');
  return mix(pose, {
    [`wing${side}`]: { rot: round(to + 180 - angle(w.body!)), sx: round(reach), sy: thick },
  });
}

/**
 * Swings an open wing so rig point `to` lies `frac` of the way along it (where the wing is broad), stretching the wing
 * to reach and fattening it by `thick`.
 */
export function wingTo(pose: Pose, side: 'B' | 'F', to: Pt, frac = 0.6, thick = 1): Pose {
  const [sx, sy] = at(pose, `wing${side}`);
  const dx = to[0] - sx;
  const dy = to[1] - sy;
  return wing(pose, side, Math.atan2(dy, dx) * DEG, Math.max(1, Math.hypot(dx, dy) / (WING * frac)), thick);
}

/** Both wings at once: [angle, reach, thickness?] each, or null to leave one alone. */
type W = [number, number, number?];
export const wings = (pose: Pose, f: W | null, b: W | null) => {
  let p = pose;
  if (f) p = wing(p, 'F', f[0], f[1], f[2]);
  if (b) p = wing(p, 'B', b[0], b[1], b[2]);
  return p;
};

/** An effect bone: its symbol centred on rig point (x, y), scaled by `s` and turned by `rot`. */
export function fx(x: number, y: number, s: number, rot = 0, sy = s): BonePose {
  return { x, y, rot, sx: s, sy };
}

/** How far the head goes from its resting place, in units, before the belly loses the head's shadow. */
export const NECK_REACH = 1.3;

/**
 * `clip` with the plain belly (`bodyBare`) on the frames where the head is stretched away from it. The head's shadow is
 * drawn on the belly, so it can't follow, and left there it reads as an orange cap on his back. Frames where the clip
 * picks the belly's drawing itself, or hides it, stay as they are.
 */
export function neckShadow(clip: AnimClip): AnimClip {
  // Most clips never stretch him that far. Between two keys a movement can overshoot by at most a tenth.
  const far = Math.max(...clip.keys.map((k) => Math.hypot(k.pose?.head?.x ?? 0, k.pose?.head?.y ?? 0)));
  if (far * 1.2 <= NECK_REACH) return clip;
  const art = { rig: chain(['head']), clips: { clip }, palettes: { default: {} }, height: 0, icon: '' };
  const keys: Key[] = [];
  const rest = [...clip.keys];
  let swaps: Key['swaps'];
  let bare = false;
  const picked = () => swaps?.body !== undefined || clip.swaps?.body !== undefined;
  const dressed = () => (bare && !picked() ? { ...swaps, body: 'bodyBare' } : (swaps ?? {}));
  const keysTo = (frame: number) => {
    while (rest[0] && rest[0].frame <= frame) {
      const k = rest.shift()!;
      if (k.swaps) swaps = k.swaps;
      keys.push(k.swaps ? { ...k, swaps: dressed() } : k);
    }
  };
  // A loop never shows its last frame: it is frame 0 again.
  const last = clip.loop ? clip.length - 1 : clip.length;
  for (let frame = 0; frame <= last; frame++) {
    keysTo(frame);
    const { x, y } = samplePose(art, 'clip', frame, 0).local.head!;
    const away = Math.hypot(x - HEAD_X, y - HEAD_Y) > NECK_REACH;
    if (away === bare) continue;
    bare = away;
    const key = keys.at(-1);
    if (key?.frame === frame) keys[keys.length - 1] = { ...key, swaps: dressed() };
    else keys.push({ frame, swaps: dressed() });
  }
  // A key there still ends the last movement of the loop.
  keysTo(clip.length);
  return { ...clip, keys };
}

/** Swap sets: faces, wings and feet. */
export const ANGRY = { face: 'faceAngry' };
export const PECK = { face: 'facePeck' };
export const SHOUT = { face: 'faceShout' };
export const HURT = { face: 'faceHurt' };
export const BLINK = { face: 'faceBlink' };
export const DIZZY = { face: 'faceDizzy' };
export const HAPPY = { face: 'faceHappy' };
export const SHOCK = { face: 'faceShock' };
export const STRAIN = { face: 'faceStrain' };
export const PUFF = { face: 'facePuff' };
export const LOOK_UP = { face: 'faceUp' };
export const LOOK_DOWN = { face: 'faceDown' };
export const WINGS = { wingF: 'wingOpen', wingB: 'wingOpen' };
export const CURLED = { wingF: 'wingCurl', wingB: 'wingCurl' };
export const WEB = { footF: 'footWeb', footB: 'footWeb' };
export const WEB_F = { footF: 'footWeb' };

/** Standing his ground: chest out, chin up, feet apart. */
export const STAND: Pose = feet({ body: { rot: -5 }, head: { rot: 3 } }, 0.62, -0.95);

/** Squatting: belly squashed wide, head sunk into it, feet planted a little apart. */
export const CROUCH: Pose = feet(
  { body: { sx: 1.13, sy: 0.82, y: 0.85, rot: 4 }, head: { y: 0.5, x: 0.3, rot: 0 } },
  0.95,
  -1.35,
);

/** In the air: legs hanging loose, toes down. */
export function air(extra: Pose = {}, toeB = 55, toeF = 40): Pose {
  const pose = mix({ body: { sy: 1.02 } }, extra);
  const [hbx, hby] = at(pose, 'legB');
  const [hfx, hfy] = at(pose, 'legF');
  return leg(leg(pose, 'B', [hbx - 0.55, hby + 2.35], toeB), 'F', [hfx - 0.1, hfy + 2.5], toeF);
}

/** Balled up for rolls and spins: knees to the belly, feet flat under it and `closer` to it, head pulled down. */
export function tucked(extra: Pose = {}, closer = 0): Pose {
  const pose = mix({ head: { y: 0.55, x: 0.35, rot: 12 } }, extra);
  const down = angle(world(pose, 'body').body!);
  const [c, s] = [Math.cos(down / DEG), Math.sin(down / DEG)];
  let p = pose;
  for (const [side, x, y] of [
    ['B', 0.35 + closer * 0.45, 1.25 - closer],
    ['F', 0.15 + closer * 0.45, 1.35 - closer],
  ] as const) {
    const [hx, hy] = at(pose, `leg${side}`);
    p = leg(p, side, [hx + x * c - y * s, hy + x * s + y * c], down);
  }
  return p;
}
