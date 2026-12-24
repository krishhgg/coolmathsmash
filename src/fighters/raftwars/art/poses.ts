import { pointOf, reach, type Pose } from '../../../render/rig/author';
import { flattenPath } from '../../../render/rig/geometry';
import { worldTransforms, type Affine, type BoneTransform } from '../../../render/rig/sample';
import type { BonePose, Key, PathShape, Rig } from '../../../render/rig/types';
import { badges } from './badges';
import { shoes } from './big';
import { EDGE, GRIP_FRONT, GRIP_REAR, MUZZLE } from './parts';
import { EDGED, FOOT, HAND, rig } from './rig';

/**
 * Authoring vocabulary for the kids' clips: IK for the big kid's legs and arms, the launcher's aim with both hands
 * on its grips, pose mixing and the swap sets for faces and hands. Rig space: y down, feet at the origin, facing
 * right; rot > 0 is clockwise (leaning forwards).
 */

export type Pt = readonly [number, number];
const DEG = 180 / Math.PI;

const PARENT = Object.fromEntries(rig.bones.map((b) => [b.name, b.parent]));

const chains = new Map<string, Rig>();
/** The rig cut down to `bone` and the bones it hangs from: all it takes to say where that bone is. */
function chain(bone: string): Rig {
  let cut = chains.get(bone);
  if (!cut) {
    const kept = new Set<string>();
    for (let name: string | undefined = bone; name; name = PARENT[name]) kept.add(name);
    cut = { ...rig, bones: rig.bones.filter((b) => kept.has(b.name)) };
    chains.set(bone, cut);
  }
  return cut;
}

function worldOf(pose: Pose, of: Rig = rig): Record<string, Affine> {
  const local: Record<string, BoneTransform> = {};
  for (const bone of of.bones) {
    const p = pose[bone.name] ?? {};
    local[bone.name] = {
      x: bone.x + (p.x ?? 0),
      y: bone.y + (p.y ?? 0),
      rot: (bone.rot ?? 0) + (p.rot ?? 0),
      sx: (bone.sx ?? 1) * (p.sx ?? 1),
      sy: (bone.sy ?? 1) * (p.sy ?? 1),
    };
  }
  return worldTransforms(of, local);
}

/** World rotation of a bone in `pose`, degrees. */
export function rotOf(pose: Pose, bone: string): number {
  const m = worldOf(pose, chain(bone))[bone]!;
  return Math.atan2(m.b, m.a) * DEG;
}

/** Rig point of a bone's origin, or of a point in its space, in `pose`. */
export function at(pose: Pose, bone: string, x = 0, y = 0): [number, number] {
  return pointOf(chain(bone), pose, bone, x, y);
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

/** An effect bone: its symbol centred on rig point (x, y), scaled by `s` (negative: mirrored) and turned by `rot`. */
export function fx(x: number, y: number, s: number, rot = 0, sy = Math.abs(s)): BonePose {
  return { x, y, rot, sx: s, sy };
}

const hulls = new Map<string, number[]>();
/** The corners of the convex outline round some drawings, as x, y pairs: whichever way they turn, one is lowest. */
function hull(names: string): number[] {
  const known = hulls.get(names);
  if (known) return known;
  const pts: [number, number][] = [];
  for (const name of names.split(' '))
    for (const shape of rig.symbols[name] as PathShape[]) {
      // A lamp's glow fades to nothing, so it has no edge to land on.
      if (typeof shape.fill === 'object') continue;
      for (const flat of flattenPath(shape.d, 4))
        for (let i = 0; i < flat.length; i += 2) pts.push([flat[i]!, flat[i + 1]!]);
    }
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = (points: [number, number][]) => {
    const out: [number, number][] = [];
    for (const p of points) {
      while (out.length > 1) {
        const [a, b] = [out.at(-2)!, out.at(-1)!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out;
  };
  const out = [...half(pts), ...half([...pts].reverse())].flat();
  hulls.set(names, out);
  return out;
}

/** The limbs drawn as two slots, `name` for the fill and `nameLine` for the ink. */
const INKED = new Set(
  rig.slots.map((s) => s.name.replace(/Line$/, '')).filter((name, i, all) => all.indexOf(name) !== i),
);
/**
 * Slots left out when a frame is measured against the floor: the effects, which cross it freely, each limb's fill,
 * which its ink goes all the way round, and the pair's outline, which adds EDGE to the parts it goes round.
 */
const UNMEASURED = new Set(
  rig.slots
    .filter((s) => s.decor || /^(hit|rocket)|Edge$/.test(s.name) || INKED.has(s.name))
    .map((s) => s.name),
);

/** The slots a frame is measured by. */
const MEASURED = rig.slots.filter((s) => !UNMEASURED.has(s.name));

/** The lowest point of `names` on the bone at `m`, with the dark line round them if they have one. */
function lowestOf(names: string, m: Affine, edged: boolean): number {
  const pts = hull(names);
  let low = -Infinity;
  for (let i = 0; i < pts.length; i += 2) low = Math.max(low, m.b * pts[i]! + m.d * pts[i + 1]!);
  return low + m.ty + (edged ? EDGE * Math.hypot(m.b, m.d) : 0);
}

function lowestIn(world: Record<string, Affine>, symbols: Record<string, string | null>): number {
  let low = -Infinity;
  for (const { name, bone } of MEASURED) {
    const symbol = symbols[name];
    if (symbol) low = Math.max(low, lowestOf(symbol, world[bone]!, EDGED.has(name)));
  }
  return low;
}

/** Every costume's hat. */
const HATS = Object.keys(badges).join(' ');
/**
 * The lowest point the kids draw (rig y, down positive), from where their bones are and the drawings they show, whichever
 * costume's hat the big kid has on: a head torch reaches further than a plain brim.
 */
export function lowestDrawn(world: Record<string, Affine>, symbols: Record<string, string | null>): number {
  return Math.max(lowestIn(world, symbols), lowestOf(HATS, world.hat!, true));
}

/** The drawing each slot shows until a clip swaps it. */
export const REST = Object.fromEntries(rig.slots.map((s) => [s.name, s.symbol]));
/** The lowest drawn point of `pose` (rig y, down positive), in the rig's own drawings. */
const lowest = (pose: Pose): number => lowestIn(worldOf(pose), REST);

/**
 * Lifts an airborne drawing (through `body`) until nothing hangs below the rig root, the floor they land on, so the
 * kids never sink into a platform in the air and pop up when they touch down.
 */
export function aloft(pose: Pose, clearance = 0): Pose {
  const lift = lowest(pose) + clearance;
  return lift <= 0 ? pose : mix(pose, { body: { y: round((pose.body?.y ?? 0) - lift) } });
}

/** Moves a drawing on the ground (through `body`) up or down until its lowest point rests on the floor. */
export function grounded(pose: Pose): Pose {
  const low = lowest(pose);
  return mix(pose, { body: { y: round((pose.body?.y ?? 0) - low) } });
}

/** Turns one sneaker so its sole meets the world at `deg` degrees (0: flat, toes forward; 90: toes down). */
export function sole(pose: Pose, side: 'B' | 'F', deg: number): Pose {
  const shin = rotOf(pose, `shin${side}`);
  return { ...pose, [`foot${side}`]: { ...pose[`foot${side}`], rot: round(deg - shin) } };
}

/** Puts one ankle on a rig point with its sole at `deg`; `bend` 1 puts the knee forward. */
function leg(pose: Pose, side: 'B' | 'F', ankle: Pt, deg = 0, bend: 1 | -1 = 1): Pose {
  return sole(reach(chain(`shin${side}`), pose, `thigh${side}`, `shin${side}`, FOOT, ankle, bend), side, deg);
}

/** Points round the sneaker, its ink included, in foot space (ankle at the origin). */
const SHOE_PTS: [number, number][] = shoes
  .shoe()
  .flatMap((shape) =>
    flattenPath(shape.d, 4).flatMap((pts) =>
      pts.flatMap((_, i) => (i % 2 ? [] : [[pts[i]!, pts[i + 1]!] as [number, number]])),
    ),
  );

/** How far the lowest point of the sneaker's dark line hangs below the ankle with its sole turned `deg` degrees toes-down. */
function drop(deg: number): number {
  const t = deg / DEG;
  return EDGE + Math.max(...SHOE_PTS.map(([x, y]) => x * Math.sin(t) + y * Math.cos(t)));
}

/** Puts one sneaker's lowest point `lift` above the floor at x, its sole at `deg`; `bend` 1 puts the knee forward. */
export function plant(pose: Pose, side: 'B' | 'F', x: number, lift = 0, deg = 0, bend: 1 | -1 = 1): Pose {
  return leg(pose, side, [x, -lift - drop(deg)], deg, bend);
}

/** Plants both sneakers on rig points (far leg `back`, near leg `front`), soles at `degB` and `degF`. */
export function feet(pose: Pose, back: Pt, front: Pt, degB = 0, degF = 0): Pose {
  return plant(plant(pose, 'B', back[0], -back[1], degB), 'F', front[0], -front[1], degF);
}

/** Puts the hands (fist or mitten centres) on rig points; null leaves an arm alone. Elbows bend back by default. */
export function hands(
  pose: Pose,
  back: Pt | null,
  front: Pt | null,
  bendB: 1 | -1 = -1,
  bendF: 1 | -1 = -1,
): Pose {
  let p = pose;
  if (back) p = reach(chain('foreB'), p, 'armB', 'foreB', HAND, back, bendB);
  if (front) p = reach(chain('foreF'), p, 'armF', 'foreF', HAND, front, bendF);
  return p;
}

/** Both hands on the launcher's grips where it sits in `pose`: the near hand on the trigger, the far on the handle. */
export function grip(pose: Pose, bendB: 1 | -1 = -1, bendF: 1 | -1 = -1): Pose {
  return hands(pose, at(pose, 'gun', ...GRIP_FRONT), at(pose, 'gun', ...GRIP_REAR), bendB, bendF);
}

/**
 * Points the launcher at world angle `deg` (0 forwards, -90 straight up, 90 down, 180 back) and grips it. `dx` and
 * `dy` shift it from its rest spot on the chest.
 */
export function aim(pose: Pose, deg: number, dx = 0, dy = 0, bendB: 1 | -1 = -1, bendF: 1 | -1 = -1): Pose {
  const torso = rotOf(pose, 'torso');
  const p = mix(pose, { gun: { rot: round(deg - torso), x: dx, y: dy } });
  return grip(p, bendB, bendF);
}

/**
 * `pose` with a hand that is on the launcher kept there: `far` on its handle, `near` on its trigger. Between two keys
 * the arm turns and the launcher slides, so on their own they drift apart. Elbows keep the way they bend.
 */
export function keepGrip(pose: Pose, far: boolean, near: boolean): Pose {
  let p = pose;
  for (const [on, arm, fore, point] of [
    [far, 'armB', 'foreB', GRIP_FRONT],
    [near, 'armF', 'foreF', GRIP_REAR],
  ] as const) {
    if (!on) continue;
    const [a, f] = [p[arm]?.rot ?? 0, p[fore]?.rot ?? 0];
    // The launcher and the arms ride on the body, so where the body is and which way it faces make no difference.
    const still = { ...p, root: {}, body: {} };
    const held = reach(
      chain(fore),
      still,
      arm,
      fore,
      HAND,
      at(still, 'gun', ...point),
      nearest(f, 0) < 0 ? -1 : 1,
    );
    p = mix(p, {
      [arm]: { rot: nearest(held[arm]!.rot!, a) },
      [fore]: { rot: nearest(held[fore]!.rot!, f) },
    });
  }
  return p;
}

/** Rig point of the launcher's muzzle in `pose`. */
export function muzzle(pose: Pose): [number, number] {
  return at(pose, 'gun', ...MUZZLE);
}

/** `deg` taken by whole turns to the nearest of `near`. */
const nearest = (deg: number, near: number) => deg - 360 * Math.round((deg - near) / 360);

/**
 * Turns every part the short way from one posed key to the next (a bone a key leaves out tweens from rest). Each
 * part is measured with the parts it hangs from (its own turn plus its parents'), so a forearm and upper arm that
 * each turn the short way can't add up to the long way round, and the launcher can't swing the long way round
 * when the body's angle wraps. A lean of the body counts; a turn of the body past 90 degrees (a roll) carries the
 * rest round with it, and `body` keeps its authored angles, so spins still turn as far as they are keyed.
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
      if (rot !== 0 || pose[name]?.rot !== undefined) pose[name] = { ...pose[name], rot: round(rot) };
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
  const lerp = (u: number, v: number) => round(u + (v - u) * t);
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

/**
 * The one clip left alone when a tween dips a sneaker, a knee, the ring or a hat below the kids' feet: the down air
 * points the launcher straight down past them. Every other frame is lifted clear (life.ts).
 */
export const DIPS = 'dair';

/** Draw orders that move `slots` (in order) just above slot `over`; slot i draws at z = i. */
export function above(over: string, slots: string[]): Record<string, number> {
  const z = rig.slots.findIndex((s) => s.name === over);
  return Object.fromEntries(slots.map((name, i) => [name, z + (i + 1) / 20]));
}

/**
 * Faces: the big kid's (`face`) and his brother's (`broFace`). They share a moment but never a face: when one grits his
 * teeth the other is having the time of his life.
 */
export const GRIN = { face: 'face', broFace: 'broFace' };
export const BLINK = { face: 'faceBlink', broFace: 'broFace' };
export const SMILE = { face: 'faceSmile', broFace: 'broFace' };
export const HAPPY = { face: 'faceHappy', broFace: 'broShout' };
export const SHOUT = { face: 'faceShout', broFace: 'broAwe' };
export const GRIT = { face: 'faceGrit', broFace: 'broCheer' };
export const AIM = { face: 'faceAim', broFace: 'broAwe' };
export const HURT = { face: 'faceHurt', broFace: 'broScared' };
export const SCARED = { face: 'faceScared', broFace: 'broHurt' };
export const DIZZY = { face: 'faceDizzy', broFace: 'broHurt' };
export const LOOK_UP = { face: 'faceUp', broFace: 'broAwe' };

/** The brother behind his goggles (`GOGGLES_DOWN` pulls them over his eyes). */
export const RACING = { broFace: 'broGoggled' };

/** Hands. The rig's defaults are a fist in front and behind; mittens are the open hands. */
export const OPEN_F = { foreF: 'mitten', foreFLine: 'mittenLine' };
export const OPEN_B = { foreB: 'mittenFar', foreBLine: 'mittenFarLine' };
export const OPEN = { ...OPEN_F, ...OPEN_B };

/** The brother's hands: the near one pointing the way, or both open. */
export const POINT = { broArmF: 'broPoint', broArmFLine: 'broPointLine' };
export const WAVE = {
  broArmF: 'broHand',
  broArmFLine: 'broHandLine',
  broArmB: 'broHandFar',
  broArmBLine: 'broHandFarLine',
};
/** Draw order with his far arm in front of his face, for when he hides behind his hands. */
export const HIDING = above('goggles', ['broArmBLine', 'broArmB']);

/** The rocket and the effect symbols switched on by name. */
export const ROCKET = { rocket: 'rocket' };
