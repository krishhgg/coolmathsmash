import { ease, samplePose } from '../../../render/rig/sample';
import type { AnimClip, BonePose, Key } from '../../../render/rig/types';
import { SHAKER, moves } from '../moves';
import { RING } from './effects';
import { FORE_ARM, SHAKER_TIP, UPPER_ARM } from './parts';
import {
  AIR,
  STAND,
  aim,
  between,
  feet,
  hands,
  key,
  lerp,
  lerpPose,
  mix,
  pointOf,
  swing,
  type Pose,
  type Pt,
} from './poses';
import { rig } from './rig';
import { lazy, play, type Cue } from './timeline';

/**
 * Papa Louie's move clips, one per move in ../moves.ts with the same name. Smash numbering (frame 1 is the move's
 * first frame) and length = FAF - 1; `active` lists the hit windows each clip is keyed on (a throw's or pummel's
 * impact frame, the Pepper Bomb's release), so the renderer plays it frame for frame and retimes it if the frame
 * data moves. The paddle's face covers the far hitbox through each hit window, keyed from the frame before the
 * first active frame. Strikes are placed on the move's own hitboxes (`box`), so the paddle lands where the move hits.
 */

type Swaps = Record<string, string | null>;

const DEG = Math.PI / 180;
const ARM = UPPER_ARM + FORE_ARM;

/** A move's hitbox centre in rig space (y down): `hit` is the hit window, `id` the box. */
function box(move: string, hit = 0, id = 0): Pt {
  const b = moves[move]!.hits[hit]!.boxes.find((b) => b.id === id)!;
  return [b.x, -b.y];
}

/** The aim angle (0 down, -90 forward, 180 up, 90 back) from one rig point to another. */
export const toward = (from: Pt, to: Pt): number => Math.atan2(from[0] - to[0], to[1] - from[1]) / DEG;

/** The point `d` units from `from` along aim angle `deg`. */
export const ahead = (from: Pt, deg: number, d: number): Pt => [
  from[0] - Math.sin(deg * DEG) * d,
  from[1] + Math.cos(deg * DEG) * d,
];

const mirror = ([x, y]: Pt): Pt => [-x, y];

/** Feet planted with the ankles at x = back and front, the body moved by (x, y) and leaning `rot` degrees forwards. */
export function stance(
  x: number,
  y: number,
  rot: number,
  back: number,
  front: number,
  extra: Pose = {},
): Pose {
  return feet(mix({ body: { x, y, rot } }, extra), [back, -1], [front, -1]);
}

/** Rubber-hose reach: stretches an arm just enough that its wrist gets to `to` with the elbow a little bent. */
function stretchTo(pose: Pose, side: 'F' | 'B', to: Pt): Pose {
  const [x, y] = pointOf(pose, 'arm' + side);
  const s = Math.hypot(to[0] - x, to[1] - y) / (ARM * 0.97);
  return s > 1 ? mix(pose, { ['arm' + side]: { sy: s }, ['fore' + side]: { sy: s } }) : pose;
}

/** Wrists on rig points (null leaves an arm alone), arms stretched where they fall short. */
export function arms(pose: Pose, back: Pt | null, front: Pt | null): Pose {
  let p = pose;
  if (back) p = stretchTo(p, 'B', back);
  if (front) p = stretchTo(p, 'F', front);
  return hands(p, back, front);
}

/** The front wrist at `wrist`, the paddle pointing along `deg`; `back` places the back hand. */
export const grip = (pose: Pose, wrist: Pt, deg: number, back: Pt | null = null): Pose =>
  swing(arms(pose, back, wrist), deg);

/** Both hands on the handle, the back hand just above the front one (the paddle's own two-handed grip). */
export const both = (pose: Pose, wrist: Pt, deg: number): Pose =>
  grip(pose, wrist, deg, ahead(wrist, deg, 0.9));

/** The paddle along `deg` with the point `along` units from the grip on `at` (handle to 3, blade 3.3-8.6). */
export const peel = (pose: Pose, deg: number, at: Pt, along = 6, back: Pt | null = null): Pose =>
  grip(pose, ahead(at, deg, -(along + 0.6)), deg, back);

/** The paddle laid on the line from `near` to `far`, `far` sitting `along` units down it. */
export const lay = (pose: Pose, near: Pt, far: Pt, along: number, back: Pt | null = null): Pose =>
  peel(pose, toward(near, far), far, along, back);

/** The body turned to face backwards, mirrored about the feet's centre (so a pose authored facing right hits behind). */
export const flip = (pose: Pose): Pose =>
  mix(pose, { body: { x: -(pose.body?.x ?? 0), rot: -(pose.body?.rot ?? 0), sx: -1 } });

/**
 * How wide he is drawn on the two frames either side of facing the other way. Any narrower and he reads as a thin line,
 * and a tween across the turn would take him through one, so the frame before it steps.
 */
const SIDE_ON = 0.8;

/** A frame of turning round: the pose squeezed side-on (`sx` < 0 is already facing back). */
function turning(pose: Pose, sx: number): Pose {
  const turned = mix(pose, { body: { sx, rot: (pose.body?.rot ?? 0) * 0.3 } });
  if (!grounded(pose)) return turned;
  const [bx] = pointOf(pose, 'body');
  const k = sx / (pose.body?.sx ?? 1);
  const [b, f] = ankles(pose).map(([x, y]): Pt => [bx + (x - bx) * k, y]);
  return plantFeet(turned, b!, f!, [
    footAim(pose, 'footB') * Math.sign(k),
    footAim(pose, 'footF') * Math.sign(k),
  ]);
}

/** The back hand's prop held up at `at` (the hand points at it), its +y axis along `deg`, scaled by `s`. */
export function propAt(pose: Pose, at: Pt, deg = 0, s: [number, number] = [1, 1]): Pose {
  const w = pointOf(pose, 'handB');
  const p = aim(pose, 'handB', toward(w, at));
  return aim(
    mix(p, { prop: { y: Math.hypot(at[0] - w[0], at[1] - w[1]) - 0.6, sx: s[0], sy: s[1] } }),
    'prop',
    deg,
  );
}

/**
 * A smear on an fx bone, pivoting at `at`: its wide end sits on aim angle `end` (where the paddle is) and it trails a
 * quarter turn back the way the swing came, clockwise (`cw`) or not. At scale 1 it is 9.15 out, as the peel's blade is
 * from the wrist.
 */
export function smear(at: Pt, end: number, cw: boolean, s = 1): BonePose {
  return { x: at[0], y: at[1], rot: end, sx: cw ? s : -s, sy: s };
}

/** Where a bone (or a point in its space) lands for `pose`. */
const at = (pose: Pose, bone: string, x = 0, y = 0): Pt => pointOf(pose, bone, x, y);

/** A strike held from `from` to `to`, linear in and easing out, with its swaps and draw order. */
function strike(from: number, to: number, pose: Pose, swaps: Swaps, z?: Record<string, number>): Key[] {
  return [key(from, pose, { ease: 'linear', swaps, ...(z ? { z } : {}) }), key(to, pose, { ease: 'out' })];
}

/** Back to the clip's own swaps and draw order. */
const done = (frame: number) => key(frame, undefined, { swaps: {}, z: {} });

/**
 * Turns each bone by whole turns where that keeps its direction in rig space within half a turn of the previous
 * posed key, so every limb and the paddle tween the short way round (never a full spin through the floor).
 */
export function unwrap(clip: AnimClip): AnimClip {
  let prev: Record<string, number> | undefined;
  const keys = clip.keys.map((k) => {
    if (!k.pose) return k;
    const pose: Pose = { ...k.pose };
    const world: Record<string, number> = {};
    for (const bone of rig.bones) {
      const parent = bone.parent ? world[bone.parent]! : 0;
      let rot = pose[bone.name]?.rot ?? 0;
      const turns = prev ? Math.round((prev[bone.name]! - parent - rot) / 360) : 0;
      if (turns) {
        rot += 360 * turns;
        pose[bone.name] = { ...pose[bone.name], rot };
      }
      world[bone.name] = parent + rot;
    }
    prev = world;
    return { ...k, pose };
  });
  return { ...clip, keys };
}

const ankles = (pose: Pose): [Pt, Pt] => [pointOf(pose, 'footB'), pointOf(pose, 'footF')];
const footAim = (pose: Pose, foot: string): number => toward(pointOf(pose, foot), pointOf(pose, foot, 0, 1));

/** Both ankles on the floor (standing, crouched or kneeling), not squeezed edge-on. */
const grounded = (pose: Pose): boolean =>
  Math.abs(pose.body?.sx ?? 1) > 0.3 && ankles(pose).every(([, y]) => y > -1.02 && y < -0.4);

/**
 * Puts the ankles on rig points with the shoes along `aims`, through a squeezed or flipped body too (the legs are
 * solved with the body unsqueezed, on the points that the squeeze then carries to the targets).
 */
function plantFeet(pose: Pose, back: Pt, front: Pt, aims: [number, number] = [0, 0]): Pose {
  const s = pose.body?.sx ?? 1;
  const flat = mix(pose, { body: { sx: 1 } });
  const [tx, ty] = pointOf(flat, 'body');
  const r = (pose.body?.rot ?? 0) * DEG;
  const c = Math.cos(r);
  const n = Math.sin(r);
  const unsqueeze = (x: number, y: number): Pt => {
    const lx = (c * x + n * y) / s;
    const ly = -n * x + c * y;
    return [c * lx - n * ly, n * lx + c * ly];
  };
  const to = ([x, y]: Pt): Pt => {
    const [ux, uy] = unsqueeze(x - tx, y - ty);
    return [tx + ux, ty + uy];
  };
  const along = (deg: number): number => {
    const [ux, uy] = unsqueeze(-Math.sin(deg * DEG), Math.cos(deg * DEG));
    return Math.atan2(-ux, uy) / DEG;
  };
  const legs = aim(aim(feet(flat, to(back), to(front)), 'footB', along(aims[0])), 'footF', along(aims[1]));
  return mix(legs, { body: { sx: s } });
}

/**
 * Where a tween runs between two poses with both feet on the floor, re-plants the feet on every in-between frame
 * (following the tween's own easing), so the shoes stay on the floor instead of dipping through it.
 */
export function plant(clip: AnimClip): AnimClip {
  const posed = clip.keys.filter((k) => k.pose);
  const extra: Key[] = [];
  const linear = new Set<Key>();
  for (let i = 0; i + 1 < posed.length; i++) {
    const a = posed[i]!;
    const b = posed[i + 1]!;
    if (a.ease === 'step' || b.frame - a.frame < 2 || !grounded(a.pose!) || !grounded(b.pose!)) continue;
    const [ab, af] = ankles(a.pose!);
    const [bb, bf] = ankles(b.pose!);
    const aims = (pose: Pose): [number, number] => [footAim(pose, 'footB'), footAim(pose, 'footF')];
    const [ma, mb] = [aims(a.pose!), aims(b.pose!)];
    const at = (p: Pt, q: Pt, k: number): Pt => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
    linear.add(a);
    for (let f = a.frame + 1; f < b.frame; f++) {
      const k = ease(a.ease ?? 'inOut', (f - a.frame) / (b.frame - a.frame));
      const pose = plantFeet(lerpPose(a.pose!, b.pose!, k), at(ab, bb, k), at(af, bf, k), [
        lerp(ma[0], mb[0], k),
        lerp(ma[1], mb[1], k),
      ]);
      extra.push(key(f, pose, { ease: 'linear' }));
    }
  }
  const keys = clip.keys.map((k) => (linear.has(k) ? { ...k, ease: 'linear' as const } : k));
  return { ...clip, keys: [...keys, ...extra].sort((x, y) => x.frame - y.frame) };
}

/** The peel tipped towards the floor, so its face shows narrower (pushes and sweeps along the ground). */
export const SLANT: Pose = { paddle: { sx: 0.6 } };
/** The peel lying flat on the floor, seen edge on. */
export const EDGE: Pose = { paddle: { sx: 0.3 } };

export const ANGRY: Swaps = { face: 'faceAngry' };
export const GRIT: Swaps = { face: 'faceAngry', stache: 'stacheGrit' };
export const SHOUT: Swaps = { face: 'faceAngry', stache: 'stacheShout' };

/** Draw orders: the paddle behind his body (wind-ups behind his back). */
export const PADDLE_BEHIND = { paddle: 0.5 };
/** The front arm behind his coat as he reaches far overhead, so that the coat covers the stretched shoulder. */
export const ARM_BEHIND = { armFLine: 16.1, foreFLine: 16.2, armF: 16.3, foreF: 16.4 };
/** The back arm and its prop in front of his body (shaking pepper over the held opponent). */
export const BACK_ARM_FRONT = {
  armBLine: 24.1,
  foreBLine: 24.2,
  armB: 24.3,
  foreB: 24.4,
  prop: 24.45,
  handB: 24.5,
};

// --- Jabs -------------------------------------------------------------------------------------------------

const JAB_WIND = grip(stance(-0.3, 0.45, -6, -1.1, 1.3), [1.0, -6.4], -82, [-2.3, -4.4]);
const JAB_POKE = grip(
  stance(0.6, 0.6, 14, -1.0, 1.5),
  [3.0, -6.9],
  toward([3.0, -6.9], box('jab', 0, 1)),
  [-2.5, -5.6],
);
const JAB_REC = grip(stance(0.3, 0.5, 6, -1.1, 1.4), [2.9, -6.7], -97, [-2.3, -4.6]);

const JAB2_WIND = grip(stance(0.1, 0.55, 2, -1.1, 1.4), [1.6, -6.2], -68, [-1.9, -5.4]);
const JAB2_POKE = grip(
  stance(0.8, 0.65, 16, -0.9, 1.6),
  [3.0, -6.7],
  toward([3.0, -6.7], box('jab2', 0, 1)),
  [-2.2, -6.6],
);
const JAB2_REC = grip(stance(0.4, 0.55, 8, -1.0, 1.5), [3.1, -7.0], -100, [-2.0, -5.0]);

const JAB3_UP = grip(stance(-0.4, 0.35, -10, -1.2, 1.2), [2.5, -10.1], 205, [-2.4, -6.4]);
const JAB3_SLAP = grip(
  stance(0.7, 0.6, 16, -0.9, 1.6),
  [3.6, -7.7],
  toward([3.6, -7.7], box('jab3', 0, 0)),
  [-2.6, -5.8],
);
const JAB3_FOLLOW = grip(stance(0.9, 0.7, 22, -0.9, 1.6), [4.0, -6.6], -64, [-2.5, -6.6]);

// --- Tilts ------------------------------------------------------------------------------------------------

const FT_WIND = grip(stance(-0.5, 0.5, -12, -1.3, 1.0), [-1.9, -7.2], 96, [-2.7, -5.8]);
const FT_MID = mix(grip(stance(0.3, 0.6, 6, -1.1, 1.5), [0.8, -9.0], 0, [-2.4, -5.2]), {
  paddle: { sy: 0.4 },
});
const FT_HIT = peel(stance(1.0, 0.85, 18, -0.9, 1.9), -90, box('ftilt', 0, 0), 8.0, [-2.8, -5.4]);
const FT_FOLLOW = grip(stance(0.8, 0.75, 12, -0.9, 1.8), [4.4, -8.4], -116, [-2.4, -5.4]);

const UT_DIP = grip(stance(-0.2, 0.9, 6, -1.3, 1.3), [3.0, -5.4], -110, [-1.6, -3.4]);
const UT_BASE = arms(stance(0, 0.25, -4, -1.1, 1.3), [-0.5, -10.8], null);
const UT_UP = peel(UT_BASE, -145, box('utilt', 0, 1), 4.6);
const UT_TOSS = peel(
  arms(stance(0, -0.05, -6, -1.0, 1.2, { body: { sy: 1.04, sx: 0.98 } }), [-0.2, -11.2], null),
  -150,
  box('utilt', 3, 1),
  5.2,
);
/** The dough spinning at `pos`: tilted `tilt` degrees, stretched to `s` as it spins out. */
const dough = (pose: Pose, pos: Pt, tilt: number, s: number): Pose =>
  propAt(pose, pos, tilt, [s, 1 + (s - 1) * 0.4]);

const DT_LOW = grip(stance(-0.2, 1.1, 8, -1.3, 1.2), [1.5, -3.3], -90, [-2.4, -3.0]);
const DT_PUSH = lay(
  stance(1.0, 1.3, 30, -1.0, 1.8, SLANT),
  box('dtilt', 0, 1),
  box('dtilt', 0, 0),
  8.0,
  [-1.4, -5.4],
);
const DT_END = grip(stance(0.7, 1.1, 18, -1.1, 1.7, SLANT), [4.2, -3.2], -93, [-1.8, -4.6]);

// --- Dash attack ------------------------------------------------------------------------------------------

const DA_CROUCH = grip(stance(0.4, 1.0, 22, -1.5, 0.9), [0.2, -6.0], 112, [-2.6, -5.2]);
/** Diving flat out, legs kicked up behind, chin up. */
const DIVE: Pose = {
  body: { x: 0, y: 1.6, rot: 72 },
  neck: { rot: -30 },
  thighB: { rot: 30 },
  shinB: { rot: 70 },
  thighF: { rot: 10 },
  shinF: { rot: 50 },
  footB: { rot: 20 },
  footF: { rot: 60 },
  hat: { rot: -12 },
};
/** Pushing off the back foot into the dive, the front knee coming up. */
const DA_LAUNCH = mix(
  grip(feet({ body: { x: 0.8, y: 0.7, rot: 40 } }, [-1.4, -1], [0.6, -1]), [2.8, -4.8], -96, [-2.8, -5.0]),
  { thighF: { rot: -100 }, shinF: { rot: 110 }, footF: { rot: -60 }, hat: { rot: -8 } },
);
const DA_DIVE = peel(DIVE, -112, box('dashAttack', 0, 0), 7, [-3.5, -3.2]);
const SLIDE = mix(DIVE, { body: { x: 0.2, y: 1.7, rot: 80 }, neck: { rot: -40 } });
const DA_SLIDE = peel(SLIDE, -128, box('dashAttack', 1, 0), 5.0, [-3.2, -2.2]);
const DA_SLIDE_END = peel(mix(SLIDE, { body: { x: 0.5 } }), -124, box('dashAttack', 1, 0), 4.6, [-3.0, -2.0]);
const DA_PUSH = grip(
  stance(0.5, 1.4, 50, -1.5, 0.5, { neck: { rot: -25 } }),
  [3.8, -1.4],
  -100,
  [-0.4, -3.8],
);
const DA_RISE = grip(stance(0.6, 1.2, 24, -0.8, 1.5), [3.6, -4.6], -120, [-1.8, -3.6]);

// --- Smashes ----------------------------------------------------------------------------------------------

const FS_WIND = both(stance(-0.3, 0.5, -4, -1.3, 1.1), [-0.6, -6.6], 100);
const FS_COIL = mix(both(stance(-0.9, 1.15, -9, -1.7, 0.8), [-2.5, -6.7], 118), { hat: { rot: -6 } });
const FS_SWING = grip(stance(0.6, 0.6, 8, -1.2, 1.4), [3.2, -9.0], -150, [1.0, -7.6]);
const FS_HIT = lay(
  stance(1.6, 0.6, 24, -0.4, 2.4),
  box('fsmash', 0, 1),
  box('fsmash', 0, 0),
  8.3,
  [-2.2, -6.6],
);
const FS_FOLLOW = grip(
  stance(1.6, 1.26, 36, -0.8, 2.6, { hat: { rot: 12, y: -0.24 }, head: { rot: -7 } }),
  [5.4, -5.4],
  -68,
  [-3, -4.8],
);
const FS_RECOIL = grip(stance(0.3, 0.56, 9, -1.05, 1.75), [3.9, -6.2], -116, [-1.95, -3.9]);

const US_LOW = grip(stance(0.1, 0.9, 10, -1.3, 1.3, SLANT), [2.4, -3.6], -86, [-1.6, -3.4]);
const US_CHARGE = grip(stance(0, 1.3, 16, -1.4, 1.3, SLANT), [2.2, -3.0], -84, [-1.8, -3.2]);
const US_FLIP = grip(stance(0.2, 0.4, 2, -1.1, 1.2), [3.6, -8.6], -125, [-0.4, -5.2]);
const US_TOSS = peel(
  stance(0, 0.05, -12, -0.9, 1.1, { body: { sy: 1.03, sx: 0.98 } }),
  172,
  box('usmash', 0, 0),
  7.0,
  [-1.6, -6.0],
);
const US_FOLLOW = grip(stance(0, 0.2, -8, -1.0, 1.2), [3.4, -10.2], 182, [-2.4, -7.4]);

const DS_CHARGE = both(stance(-0.3, 1.0, -6, -1.5, 1.1, { paddle: { sy: 0.75 } }), [-1.8, -5.4], 75);
const DS_FRONT = lay(
  stance(1.0, 1.4, 30, -1.0, 1.8, SLANT),
  box('dsmash', 0, 1),
  box('dsmash', 0, 0),
  8.0,
  [-1.4, -5.6],
);
/** Mid-sweep: the peel swinging round past his belly, end on to us. */
const DS_MID = mix(grip(stance(0.4, 1.3, 14, -1.3, 1.5), [2.8, -3.8], -70, [-2.2, -4.8]), {
  paddle: { sy: 0.4, sx: 0.8 },
});
/** The peel swinging flat round behind him, pointing at us (so it is drawn short). */
const DS_SWEEP = mix(grip(stance(0.1, 1.15, 4, -1.4, 1.3), [0.2, -5.0], 20, [-2.2, -5.0]), {
  paddle: { sy: 0.25, sx: 0.9 },
});
const DS_FRONT_END = grip(stance(1.0, 1.3, 26, -1.0, 1.8, SLANT), [4.6, -2.8], -84, [-1.6, -5.4]);

// --- Getup attack -----------------------------------------------------------------------------------------

/** Mid-swing up off the floor: the down smash's sweep with the peel not yet as far round, coming from behind him. */
const GU_MID = swing(DS_MID, -40);

/** The back hand laid flat on the floor, fingers forward. */
const palmDown = (pose: Pose): Pose => aim(pose, 'handB', -90);

/** Flat on his belly where he fell, chin up, feet kicked up behind, the peel flat on the floor ahead. */
const PRONE = palmDown(
  grip(
    {
      ...EDGE,
      body: { x: -0.6, y: 1.8, rot: 84 },
      neck: { rot: -25 },
      thighB: { rot: 20 },
      shinB: { rot: 80 },
      thighF: { rot: 10 },
      shinF: { rot: 95 },
      footB: { rot: 30 },
      footF: { rot: 30 },
    },
    [4.6, -0.95],
    -90,
    [2.0, -0.9],
  ),
);
/** Pushing up off the floor onto his knees. */
const GU_PUSH = palmDown(
  grip(stance(-0.2, 1.35, 45, -1.9, -0.2, { ...EDGE, neck: { rot: -20 } }), [3.4, -0.9], -90, [2.2, -1.0]),
);
const GU_CROUCH = grip(
  stance(-0.2, 1.3, 12, -1.3, 1.3, { paddle: { sx: 0.6, sy: 0.75 } }),
  [-0.9, -5.2],
  95,
  [-2.2, -2.8],
);
const GU_FRONT = peel(
  stance(0.8, 1.3, 26, -1.0, 1.7, SLANT),
  -92,
  box('getupAttack', 0, 0),
  7.0,
  [-1.4, -5.0],
);

// --- Aerials ----------------------------------------------------------------------------------------------

/** Glide Spin: arms spread like his glide, the paddle held out flat. */
const SPIN = grip(
  { body: { y: -0.3 }, thighF: { rot: -50 }, shinF: { rot: 70 }, thighB: { rot: 25 }, shinB: { rot: 45 } },
  [3.5, -7.5],
  -90,
  [-4.4, -7.55],
);
/** The peel pulled in before the spin, the back hand still out where it was, so it swings out to the spin. */
const SPIN_TUCK = grip(mix(AIR, { body: { rot: 6 } }), [1.8, -6.8], -150, [-2.6, -5.6]);

const FAIR_WIND = grip(mix(AIR, { body: { rot: -14 } }), [-1.9, -8.3], 125, [-3.2, -6.0]);
const FAIR_OVER = grip(mix(AIR, { body: { rot: 0 } }), [3.4, -9.6], 210, [-2.8, -6.4]);
const FAIR_HIGH = lay(
  mix(AIR, { body: { rot: 6 } }),
  box('fair', 0, 1),
  box('fair', 0, 0),
  7.0,
  [-2.6, -6.4],
);
const FAIR_LOW = lay(
  mix(AIR, { body: { x: 1.0, rot: 26 }, thighF: { rot: -70 }, shinF: { rot: 80 } }),
  box('fair', 1, 1),
  box('fair', 1, 0),
  7.2,
  [-2.6, -9.4],
);
/** The peel where FAIR_HIGH held it, left behind on the chop's smear frame. */
const FAIR_WAKE: BonePose = {
  x: at(FAIR_HIGH, 'paddle')[0],
  y: at(FAIR_HIGH, 'paddle')[1],
  rot: toward(box('fair', 0, 1), box('fair', 0, 0)),
};
const FAIR_FOLLOW = grip(mix(AIR, { body: { x: 0.8, rot: 30 } }), [5.0, -6.0], -20, [-2.4, -9.0]);

const BAIR_WIND = grip(mix(AIR, { body: { rot: 16 }, head: { sx: -1 } }), [2.6, -5.2], -40, [-2.0, -6.4]);
/** `t` of the way into the wind-up, his head `sx` wide as it snaps round to look behind him, never edge-on. */
const bairLook = (t: number, sx: number): Pose => mix(lerpPose(AIR, BAIR_WIND, t), { head: { sx } });
const BAIR_HIT = flip(
  lay(
    mix(AIR, { body: { x: 0.2, rot: 14 } }),
    mirror(box('bair', 0, 1)),
    mirror(box('bair', 0, 0)),
    7.4,
    [-2.4, -5.8],
  ),
);
const BAIR_FOLLOW_FACING = grip(mix(AIR, { body: { x: 0.2, rot: 20 } }), [4.0, -6.2], -55, [-2.2, -6.4]);
const BAIR_FOLLOW = flip(BAIR_FOLLOW_FACING);

const UAIR_COCK = grip(mix(AIR, { body: { rot: 12 } }), [2.9, -5.6], -100, [-2.4, -5.0]);
const UAIR_LEAN = mix(AIR, { body: { rot: -20 }, neck: { rot: -8 } });
const uairArc = (wrist: Pt): Pose => grip(UAIR_LEAN, wrist, toward(wrist, box('uair')), [-2.8, -6.2]);
const UAIR_A = uairArc([2.0, -10.6]);
const UAIR_B = uairArc([3.0, -10.1]);

/** Standing on the box stack: `lift` raises the front (1) or back (-1) knee. */
const STOMP = (lift: number, drop = 0): Pose =>
  grip(
    {
      body: { y: drop },
      thighF: { rot: lift > 0 ? -95 * lift : 0 },
      shinF: { rot: lift > 0 ? 105 * lift : 0 },
      thighB: { rot: lift < 0 ? 85 * lift : 0 },
      shinB: { rot: lift < 0 ? -100 * lift : 0 },
    },
    [3.0, -9.6],
    200,
    [-3.6, -8.4],
  );
const stack = (squash: number, y = 0): BonePose => ({
  x: 0,
  y: 2.55 * 1.15 + y,
  sx: 1.3 * (1 + (1 - squash) * 0.6),
  sy: 1.15 * squash,
});

// --- Grabs and throws -------------------------------------------------------------------------------------

/** Holding the grabbed opponent on the peel (the engine keeps them ~10 units in front, feet on his floor). */
export const HOLD = peel(stance(0.2, 0.45, 4, -1.2, 1.4), -92, [9.6, -6.0], 5.6, [-1.7, -4.5]);

const GRAB_DIP = lay(stance(0.6, 1.2, 24, -1.0, 1.7, SLANT), [6.0, -2.2], [11.0, -1.8], 6.0, [-1.6, -5.2]);
const GRAB_SCOOP = peel(stance(0.5, 0.7, 14, -1.1, 1.6), -110, box('grab'), 5.0, [-1.6, -4.6]);
const DGRAB_DIP = lay(stance(1.2, 1.3, 30, -0.4, 2.3, SLANT), [7.0, -2.2], [12.0, -1.8], 6.0, [-1.2, -5.8]);
const DGRAB_SCOOP = peel(stance(1.2, 1.0, 22, -0.4, 2.3), -110, box('dashGrab'), 5.2, [-1.4, -5.4]);
const PGRAB_SCOOP = peel(stance(1.0, 0.9, 20, -0.6, 2.1), -110, box('pivotGrab'), 5.4, [-1.4, -5.2]);

/** The shaker held up over the opponent, its cap pointing along `cap`. */
const shake = (wrist: Pt, cap: number): Pose =>
  aim(mix(arms(HOLD, wrist, null), { prop: { y: 0.3, sx: 1.25, sy: 1.25 } }), 'prop', cap + 180);
const PM_UP = shake([2.2, -8.0], -105);
const PM_SHAKE = shake([2.8, -7.2], -60);
const PM_UP2 = shake([2.4, -7.8], -100);
const PM_SHAKE2 = shake([2.9, -7.1], -65);
const dust = (pose: Pose, s = 1): BonePose => {
  const [x, y] = at(pose, 'prop', 0, -1.5);
  return { x, y, rot: toward(at(pose, 'prop'), [x, y]), sx: s, sy: s };
};

const FT_LIFT = grip(stance(-0.3, 0.5, -6, -1.3, 1.2), [1.4, -6.8], -100, [-2.0, -5.4]);
const FT_SHOVE = peel(stance(1.2, 0.8, 20, -0.6, 2.2), -90, [14.5, -6.2], 7.6, [-2.6, -5.6]);
const FT_YANK = grip(stance(0.0, 0.6, -8, -1.3, 1.1), [0.8, -6.0], -90, [-2.4, -5.0]);

const BT_SCOOP = both(stance(0.64, 1.25, 26, -1.65, 1.4, { head: { rot: -10 } }), [4.4, -4.25], -84);
const BT_LIFT = both(
  stance(-0.52, 0.22, -17, -1.62, 1.56, { torso: { sy: 1.07 }, hat: { rot: -15, y: -0.22 } }),
  [2.9, -9.2],
  -117,
);
const BT_SETTLE = grip(stance(-0.8, 0.22, -19, -1.62, 1.05), [1.8, -8.6], -144, [-2.5, -7.5]);
const BT_TURNED_FACING = both(stance(0.42, 1.12, 17, -1.62, 2.02), [3.4, -6.2], -101);
const BT_TURNED = flip(BT_TURNED_FACING);
const BT_WIND = flip(
  both(stance(-0.75, 1.22, -19, -1.55, 1.84, { torso: { sy: 0.92 }, hat: { rot: -12 } }), [0.5, -7.45], -148),
);
const BT_SHOVE = flip(
  both(stance(1.3, 0.58, 30, -1.65, 2.32, { head: { rot: -14 }, hat: { rot: 16 } }), [5.1, -5.13], -81),
);
const BT_PRESS = flip(
  peel(stance(1.55, 1.42, 36, -1.65, 2.32, { head: { rot: -13 }, hat: { rot: 18 } }), -71, [12.2, -4], 7),
);
const BT_REC_FACING = grip(stance(0.6, 0.6, 8, -1.0, 1.6), [3.6, -5.6], -100, [-2.0, -4.6]);
const BT_REC = flip(BT_REC_FACING);
/** The brick oven behind him (fx3, behind his body), popped in at scale `s`. */
const OVEN_X = -12.5;
const oven = (s: number, sx = s, sy = s): BonePose => ({ x: OVEN_X, y: 0, sx: sx * 1.8, sy: sy * 1.8 });

const UT_LOWER = grip(stance(0.3, 1.2, 18, -1.2, 1.5), [3.4, -2.6], -88, [-1.8, -4.0]);
const UT_HEAVE = both(stance(0, 0.6, -4, -1.2, 1.2), [3.0, -8.6], -140);
const utSpin = (sx: number, deg: number): Pose =>
  mix(grip(stance(0, 0.3, -8, -1.1, 1.2), [3.2, -10.0], deg, [1.6, -9.6]), { paddle: { sx } });
const UT_FLICK = grip(
  stance(0, -0.1, -10, -0.9, 1.0, { body: { sy: 1.05, sx: 0.97 } }),
  [2.4, -10.8],
  178,
  [-2.4, -9.0],
);

const DT_RAISE = grip(stance(-0.3, 0.4, -10, -1.3, 1.1), [2.8, -9.8], 205, [-2.4, -6.0]);
const DT_SLAM = peel(stance(1.0, 0.9, 22, -0.8, 2.0), -92, [10.5, -5.2], 6.0, [-2.6, -5.0]);
const DT_STOMP_UP = mix(grip(stance(-0.3, 0.4, -14, -1.3, 1.1), [2.8, -9.8], 205, [-2.4, -6.0]), {
  thighF: { rot: -75 },
  shinF: { rot: 70 },
  footF: { rot: -10 },
});
/** The pizza box at the held opponent's feet (fx2), scaled up to fit them. */
const pizzaBox = (s: number, squash = 1): BonePose => ({
  x: 10,
  y: 0,
  sx: 1.9 * s * (2 - squash),
  sy: 1.2 * s * squash,
});

/**
 * Frame `frame` of Peel Propeller: the peel spinning overhead as a rotor while he pedals, coils (24 to 27; the back
 * hand stays out behind him, so the forearm doesn't flip) and springs up on the last hit.
 */
function propeller(frame: number): Key {
  const phase = frame % 4;
  const side = phase < 2 ? 1 : -1;
  const taper = phase % 2 ? 0.68 : 1;
  const finish = frame >= 28;
  const coil = frame >= 24 && !finish;
  const pedal = Math.sin(((frame - 5) * Math.PI) / 7);
  const rise = finish ? 0.62 : coil ? -0.32 : pedal * 0.24;
  const pose = arms(
    mix(AIR, {
      body: {
        x: finish ? -0.7 : 0.35 + pedal * 0.32,
        y: coil ? 0.69 : -0.72 - rise,
        sx: coil ? 1.16 : finish ? 0.83 : 0.94 - pedal * 0.05,
        sy: coil ? 0.83 : finish ? 1.19 : 1.02 + pedal * 0.08,
        rot: finish ? 10 : coil ? -14 : 4 + pedal * 12,
      },
      head: { rot: coil ? 21 : finish ? -20 : -pedal * 14 },
      hat: { rot: coil ? 13 : finish ? -23 : 8 * pedal, y: finish ? -0.29 : 0 },
      thighB: { rot: coil ? 65 : finish ? 16 : 22 + pedal * 27 },
      shinB: { rot: coil ? 49 : finish ? 0 : 34 + pedal * 14 },
      thighF: { rot: coil ? -69 : finish ? -27 : -30 - pedal * 29 },
      shinF: { rot: coil ? 81 : finish ? 1 : 42 - pedal * 18 },
    }),
    finish ? [-3.92, -9.32] : coil ? [-3.2, -5.0] : [-2.45 + pedal * 0.8, -7.1 + pedal],
    [side * 2.2, -16.2 - rise],
  );
  return key(
    frame,
    mix(aim(pose, 'handF', 180), {
      fx1: { x: -side * 4.1 * taper, y: -17 - rise, rot: -side * 90, sx: 0.63, sy: taper },
      fx2: {
        x: 0,
        y: -17 - rise,
        sx: side * (finish ? 2.3 : 1.65 - taper * 0.35),
        sy: finish ? 0.9 : 0.3,
        rot: side * (finish ? 6 : 2),
      },
    }),
    { ease: 'linear', swaps: { ...SHOUT, face: 'faceUp', paddle: null, fx1: 'paddle', fx2: 'rotorTrail' } },
  );
}

/** Where the Pepper Bomb leaves his hand (rig space): the move's spawn point. */
const PEPPER = moves.neutralB!.spawn![0]!;
const PEPPER_AT: Pt = [PEPPER.x, -PEPPER.y];
/** The bomb drawn 2 units across, in his hand and in flight, so it reads near its 2.4-unit hit at match scale. */
export const PEPPER_SCALE = 1.3;
const bomb = (pose: Pose, at: Pt): Pose => propAt(pose, at, 0, [PEPPER_SCALE, PEPPER_SCALE]);

/** Dipping the back hand into the apron pocket for a pepper bomb, the peel kept upright at his side. */
const PB_REACH = mix(grip(stance(-0.1, 0.65, 8, -1.1, 1.3), [2.7, -5.4], -165, [-0.6, -3.7]), {
  prop: { sx: PEPPER_SCALE, sy: PEPPER_SCALE },
});
/** Wound up: leaning back, the bomb cocked up behind his toque, the front arm out ahead for balance. */
const PB_WIND = (() => {
  const p = grip(stance(-0.7, 0.75, -14, -1.6, 1.2, { head: { rot: -6 } }), [3.9, -7.0], -118, [-4.5, -10.2]);
  return bomb(p, [-5.4, -10.9]);
})();
/**
 * The arm whipping over his head, the body coming forward and the peel swinging back over his shoulder. The bomb is
 * already past the front of his toque when it starts drawing over him, so it doesn't jump across the toque.
 */
const PB_WHIP = (() => {
  const p = grip(stance(0.3, 0.55, 6, -1.3, 1.5), [-0.9, -5.8], 120, [2.6, -12.0]);
  return bomb(p, [3.6, -12.8]);
})();
/** The release: the arm out long ahead of him, the bomb on the spawn point, the peel trailing back for balance. */
const PB_RELEASE = (() => {
  const p = grip(stance(0.9, 0.6, 16, -1.2, 1.8), [-1.6, -5.6], 75, [5.3, -9.7]);
  return bomb(p, PEPPER_AT);
})();
/** Following through low and forward, the hand empty. */
const PB_FOLLOW = grip(stance(1.1, 0.85, 22, -1.0, 2.0), [-1.4, -5.6], 80, [5.8, -6.2]);
const PB_FOLLOW_LOW = grip(stance(1.0, 0.8, 18, -1.0, 2.0), [-1.0, -5.6], 88, [5.0, -5.0]);
const PB_SETTLE = grip(stance(0.5, 0.7, 10, -1.1, 1.6), [2.4, -5.4], -165, [3.4, -4.4]);
/** His hand and the bomb over his toque as they whip past it, the arm behind his head so it doesn't cross his face. */
const PB_OVERHEAD_Z = { ...PADDLE_BEHIND, handB: 30.5, prop: 30.6 };
/** Then the arm in front of his body but behind his face, the bomb over his fist so it shows on the release. */
const PB_THROW_Z = { ...BACK_ARM_FRONT, ...PADDLE_BEHIND, prop: 30.6 };
const DEFLECT_WIND = mix(grip(stance(-0.6, 1.08, -15, -2.25, 2.04), [2.45, -5.45], -176, [0.22, -4.92]), {
  paddle: { sx: 0.29 },
});
const DEFLECT_HIT = peel(stance(0.48, 0.67, 15, -2.25, 2.15), -136, box('downB'), 5.25, [0.7, -4.9]);
const DEFLECT_HOLD = peel(stance(0.13, 0.94, 7, -2.1, 2), -149, [6.3, -8.2], 5.1, [0.5, -4.8]);
const PROPELLER_FOLLOW = grip(
  mix(AIR, {
    body: { y: -1.02, rot: 17, sy: 1.08 },
    head: { rot: -16 },
    hat: { rot: -15, y: -0.2 },
    thighF: { rot: -73 },
    shinF: { rot: 51 },
    thighB: { rot: 43 },
    shinB: { rot: 19 },
  }),
  [3.35, -11.2],
  -153,
  [-3.85, -8.38],
);

// --- Parmesan Shaker --------------------------------------------------------------------------------------

/** The shaker's cap on each shot, where the spray comes from (moves.ts SHAKER, rig space). */
const CAP: Pt = [SHAKER.cap.x, -SHAKER.cap.y];
const SHAKER_SCALE = 1.25;
/** From the prop bone to the top of the shaker's chrome cap, scaled. */
const CAP_OUT = SHAKER_TIP * SHAKER_SCALE;
/** From the back wrist to the prop bone along the hand: the bone's 0.6 plus the 0.3 the grip moves it up. */
const GRIP_OUT = 0.9;

/** The back hand holding the shaker out with its cap on `cap`, pointing along aim angle `deg` (-90 forward). */
function shakerOut(pose: Pose, cap: Pt, deg: number): Pose {
  const wrist = ahead(cap, deg, -(CAP_OUT + GRIP_OUT));
  const p = aim(arms(pose, wrist, null), 'handB', deg);
  return aim(mix(p, { prop: { y: 0.3, sx: SHAKER_SCALE, sy: SHAKER_SCALE } }), 'prop', deg + 180);
}

/** Leaning into the shake, the peel held back out of the way at his hip, turned edge on, in the front hand. */
const SH_BODY = (lean: number, dip: number): Pose =>
  grip(stance(0.45, 0.7 + dip, 7 + lean, -1.45, 1.55, { head: { rot: -6 }, ...SLANT }), [0.9, -5.2], 100);
/** Taking the shaker from the apron pocket, the peel still upright. */
const SH_REACH = mix(grip(stance(-0.1, 0.65, 8, -1.1, 1.3), [2.7, -5.4], -165, [-0.6, -3.7]), {
  prop: { sx: SHAKER_SCALE, sy: SHAKER_SCALE },
});
/** Raised up by his toque, cap high, leaning back to wind up. */
const SH_WIND = shakerOut(
  grip(stance(-0.6, 0.6, -10, -1.5, 1.2, { head: { rot: -8 }, ...SLANT }), [0.9, -5.2], 100),
  [1.2, -14.0],
  170,
);
/** Thrust out in front, cap aimed forward and cocked up for the first shake. */
const SH_AIM = shakerOut(SH_BODY(0, 0), [CAP[0] - 0.7, CAP[1] - 0.7], -112);

/**
 * One shake cycle, 5 frames a shot: the snap (phase 0) puts the cap on CAP tipped down as the shot leaves, then it
 * eases back and cocks up again for the next one.
 */
const SHAKE = [
  { back: 0, up: 0, deg: -78, lean: 2, dip: 0.1 },
  { back: 0.15, up: 0.05, deg: -84, lean: 1.5, dip: 0.08 },
  { back: 0.45, up: 0.35, deg: -98, lean: 0.5, dip: 0 },
  { back: 0.65, up: 0.6, deg: -108, lean: 0, dip: -0.05 },
  { back: 0.75, up: 0.7, deg: -112, lean: 0, dip: -0.05 },
];

/** The spray's reach (x its 22.5 units) on frame `f`: a frame ahead of each phase's box, then drifting off. */
function sprayReach(f: number): number {
  const grow: [number, number][] = [
    [14, 0.06],
    [15, 0.16],
    [16, 0.32],
    [17, 0.55],
    [18, 0.7],
    [19, 0.82],
    [20, 0.94],
    [21, 1],
  ];
  return grow.find(([at]) => at === f)?.[1] ?? (f < 14 ? 0 : 1);
}

/** The spray on fx2 from the cap, tipped a little up or down shot by shot like Blizzard's scattered shards. */
function sprayAt(f: number, shot: number): BonePose {
  const reach = sprayReach(f);
  const tilt = shot % 2 ? 3 : -2;
  return { x: CAP[0], y: CAP[1], rot: -90 + tilt, sx: 0.45 + 0.55 * reach, sy: reach };
}

/** The puff of cheese a shake throws out of the cap, on fx1, big on the snap and smaller the frame after. */
const puffAt = (phase: number): BonePose => {
  const s = phase === 0 ? 1.35 : 1.0;
  return { x: CAP[0] + 0.2 + phase * 1.6, y: CAP[1], rot: -90, sx: s, sy: s };
};

const SH_Z = { ...BACK_ARM_FRONT, ...PADDLE_BEHIND };
/** The shaker under the fingers of the back hand, as BACK_ARM_FRONT draws it, before the arm comes in front. */
const SHAKER_IN_FIST = { prop: 4.9 };

/** Frame `f` of the shaking, from the first cocked frame to the last shot's late hit. */
function shakeKey(f: number): Key {
  const since = f - SHAKER.first;
  const shot = Math.max(0, Math.min(SHAKER.shots - 1, Math.floor(since / SHAKER.every)));
  const done = since >= SHAKER.shots * SHAKER.every - SHAKER.every + 2;
  const phase = since < 0 ? 4 : done ? 1 : since % SHAKER.every;
  const c = SHAKE[phase]!;
  const body = SH_BODY(c.lean, c.dip);
  const pose = mix(shakerOut(body, [CAP[0] - c.back, CAP[1] - c.up], c.deg), {
    fx2: sprayAt(f, shot),
    ...(phase < 2 && !done && since >= 0 && { fx1: puffAt(phase) }),
  });
  const puff = phase < 2 && !done && since >= 0;
  const face = phase === 0 && !done ? SHOUT : GRIT;
  return key(f, pose, {
    ease: 'linear',
    swaps: {
      ...face,
      prop: 'shaker',
      handB: 'fist',
      fx2: 'parmesanSpray',
      fx1: puff ? 'parmesanPuff' : null,
    },
    z: SH_Z,
  });
}

/** The last puff drifting off after the late hit: the spray moves on, thins and goes. */
function sprayOff(f: number, pose: Pose): Key {
  const k = (f - 64) / 6;
  return key(
    f,
    mix(pose, {
      fx2: { x: CAP[0] + 9 * k, y: CAP[1] + 0.6 * k, rot: -90, sx: 1 - 0.45 * k, sy: 1 - 0.55 * k },
    }),
    {
      ease: 'linear',
      swaps: { ...GRIT, prop: 'shaker', handB: 'fist', fx2: 'parmesanSpray', fx1: null },
      z: SH_Z,
    },
  );
}

const SH_HOLD = shakerOut(SH_BODY(0.5, 0.05), [CAP[0] - 0.15, CAP[1] - 0.05], -86);
/** Drawn back in front of his belly, cap up, on the way to the apron pocket. */
const SH_PULL = shakerOut(grip(stance(0.2, 0.7, 6, -1.3, 1.4, SLANT), [0.9, -5.2], 100), [2.9, -6.4], 180);

// --- Effects ----------------------------------------------------------------------------------------------

/** The draw order of a smear: over his body and under the front hand's peel, whose blade then leads it. */
export const UNDER_PEEL = 22.9;
/** A sweep's goes round in front of him, peel and hand included, and under his face. */
const UNDER_FACE = 24.6;

/** A clip's pose on `frame`, as it is drawn. */
const onFrame = (clip: AnimClip, frame: number) =>
  samplePose({ rig, clips: { it: clip }, palettes: { default: {} }, height: 0, icon: '' }, 'it', frame, frame)
    .world;

interface Swing {
  /** The first and last frames it is as wide as the blade on. */
  from: number;
  to?: number;
  /** Clockwise (see smear). */
  cw: boolean;
  /** How many frames its streaks take to close up on the blade and go. */
  fade?: number;
  /** A smash's, in the oven's colors. */
  hot?: boolean;
}

/** The smear of a swing in `clip`: on each frame it ends on the peel as that frame draws it, pivoting at the wrist. */
export function swung(clip: AnimClip, { from, to = from + 1, cw, fade = 3, hot = false }: Swing): Cue[] {
  const symbol = hot ? 'swooshHot' : 'swoosh';
  const cues = Array.from({ length: to - from + 1 }, (_, i): Cue => {
    const { paddle: m, handF } = onFrame(clip, from + i);
    return [from + i, symbol, smear([handF!.tx, handF!.ty], Math.atan2(-m!.c, m!.d) / DEG, cw)];
  });
  return [...cues, [to + 1, `${symbol}Fade`], [to + 1 + fade, null]];
}

/**
 * The smear of a level swing in `clip`, a flat ring round him out to the end of the peel on frame `from`, its near side
 * going by in front of him. `floor` sweeps it along the floor.
 */
function swept(clip: AnimClip, from: number, { hot = false, floor = false, fade = 3 } = {}): Cue[] {
  const { paddle, torso } = onFrame(clip, from);
  const [tx, ty] = [paddle!.c * 8.6 + paddle!.tx, paddle!.d * 8.6 + paddle!.ty];
  const r = (tx - torso!.tx) / RING;
  const symbol = floor ? (hot ? 'sweepHot' : 'sweep') : 'spinNear';
  return [
    [from, symbol, { x: torso!.tx, y: floor ? -1.6 * Math.abs(r) : ty - 0.6, sx: r, sy: Math.abs(r) }],
    [from + 2, floor ? `${symbol}Fade` : 'spinFade'],
    [from + 2 + fade, null],
  ];
}

/** A second smear inside a swing's, on each frame in `on`, its widest part on `target`: where the move also hits. */
const inside = (
  clip: AnimClip,
  on: readonly [number, number],
  target: Pt,
  cw: boolean,
  symbol = 'swish',
): Cue[] => [
  ...Array.from({ length: on[1] - on[0] + 1 }, (_, i): Cue => {
    const { handF } = onFrame(clip, on[0] + i);
    const wrist: Pt = [handF!.tx, handF!.ty];
    const d = Math.hypot(target[0] - wrist[0], target[1] - wrist[1]);
    // `swish` is widest 52 degrees round from its +x, where its middle is 8.3 out.
    return [on[0] + i, symbol, smear(wrist, toward(wrist, target) + (cw ? 38 : -38), cw, d / 8.3)];
  }),
  [on[1] + 1, null],
];

/** Flour slapped up off the floor at `x`, thrown forward (or back, `s` < 0), its size |s|. */
const puffed = (from: number, x: number, s: number, step = 2): Cue[] => [
  [from, 'flourDust0', { x, y: 0, sx: s, sy: Math.abs(s) }],
  [from + step, 'flourDust1'],
  [from + 2 * step, 'flourDust2'],
  [from + 3 * step + 1, null],
];

/** Sauce and cheese squirting out of a pizza box squashed at `at`. */
const squirted = (from: number, at: BonePose, step = 2): Cue[] => [
  [from, 'sauceSquirt0', at],
  [from + step, 'sauceSquirt1'],
  [from + 2 * step, 'sauceSquirt2'],
  [from + 3 * step, null],
];

/** What plays over each move, on top of the poses in `clips`. */
const effects: Record<string, (clip: AnimClip) => AnimClip> = {
  jab3: (c) => play(c, 'fx1', UNDER_PEEL, ...swung(c, { from: 4, cw: true })),
  ftilt: (c) => play(c, 'fx1', UNDER_PEEL, ...swept(c, 6)),
  utilt: (c) => {
    // The smear rings the dough and turns over with it every other frame.
    const ring = ([x, y]: Pt, s: number): BonePose => ({
      x,
      y,
      sx: (3.4 * s) / RING,
      sy: 0.45 * Math.abs(s),
    });
    const [low, high] = [box('utilt', 0, 0), box('utilt', 3, 0)];
    return play(
      c,
      'fx2',
      null,
      [5, 'spinNear', ring(low, 1)],
      ...[-1.1, 1.2, -1.25, 1.3].map((s, i): Cue => [7 + 2 * i, 'spinNear', ring(low, s)]),
      [14, 'spinNear', ring(high, -1.55)],
      [16, 'spinNear', ring(high, 1.55)],
      [18, null],
    );
  },
  dtilt: (c) => play(c, 'fx1', UNDER_PEEL, ...puffed(6, 9.4, 0.8)),
  dashAttack: (c) => play(c, 'fx1', UNDER_PEEL, ...puffed(8, 5.5, 0.85), ...puffed(15, 7.5, 0.7)),
  fsmash: (c) =>
    play(
      play(c, 'fx1', UNDER_PEEL, ...swung(c, { from: 12, to: 15, cw: true, hot: true })),
      'fx2',
      null,
      ...puffed(19, 9.4, 0.75),
    ),
  usmash: (c) =>
    play(
      play(c, 'fx1', UNDER_PEEL, ...swung(c, { from: 10, to: 11, cw: false, hot: true, fade: 4 })),
      'fx2',
      UNDER_PEEL,
      ...inside(c, [10, 14], box('usmash', 0, 1), false, 'swishHot'),
    ),
  dsmash: (c) =>
    play(
      play(
        c,
        'fx1',
        UNDER_FACE,
        ...swept(c, 7, { hot: true, floor: true, fade: 2 }),
        ...swept(c, 13, { hot: true, floor: true }),
      ),
      'fx2',
      null,
      ...puffed(8, 10.2, 0.8, 1),
      ...puffed(14, -10.2, -0.8),
    ),
  getupAttack: (c) =>
    play(c, 'fx1', UNDER_FACE, ...swept(c, 16, { floor: true }), ...swept(c, 24, { floor: true })),
  nair: (c) => {
    // The ring turns over with him, so its bright end is always where the blade is.
    const round = (symbol: string): Cue[] => [
      ...[4, 7, 10, 13, 16, 19, 22].map((f, i): Cue => [
        f,
        symbol,
        { x: 0, y: -7.4, sx: i % 2 ? -1 : 1, sy: 1 },
      ]),
      [25, null],
    ];
    return play(play(c, 'fx1', null, ...round('spinNear')), 'fxBack', null, ...round('spinFar'));
  },
  fair: (c) =>
    play(
      play(c, 'fx1', UNDER_PEEL, ...swung(c, { from: 8, to: 12, cw: true })),
      'fx2',
      UNDER_PEEL,
      // The peel left where it was as the chop comes down in one frame, while both of its hits are out.
      [11, 'peelWake', FAIR_WAKE],
      [12, null],
    ),
  bair: (c) => play(c, 'fx1', UNDER_PEEL, ...swung(c, { from: 6, cw: true })),
  uair: (c) =>
    play(
      play(c, 'fx1', UNDER_PEEL, ...swung(c, { from: 4, to: 6, cw: false })),
      'fx2',
      UNDER_PEEL,
      ...inside(c, [4, 8], box('uair', 0, 1), false),
    ),
  dair: (c) => {
    // A squirt of sauce with each stomp, and the lot on the last one.
    const out = (s: number): BonePose => ({ x: 0, y: 2.55 * 1.15, sx: 1.2 * s, sy: s });
    return play(
      c,
      'fx2',
      null,
      ...[8, 11, 14, 17].flatMap((f): Cue[] => [
        [f, 'sauceSquirt0', out(0.72)],
        [f + 1, 'sauceSquirt2'],
        [f + 2, null],
      ]),
      ...squirted(20, out(1.05)),
    );
  },
  downB: (c) => play(c, 'fx1', UNDER_PEEL, ...swung(c, { from: 4, cw: true, fade: 4 })),
  neutralB: (c) => {
    const shoulder = at(PB_RELEASE, 'armB');
    const arc = smear(shoulder, toward(shoulder, at(PB_RELEASE, 'handB')), true, 0.62);
    // Behind his head, so the arc of his hand doesn't cross his face.
    return play(c, 'fx1', 5.5, [14, 'swish', arc], [16, null]);
  },
  fthrow: (c) => play(c, 'fx1', UNDER_PEEL, ...swept(c, 11, { fade: 2 })),
  // The fire leaps up as he shoves them in.
  bthrow: (c) => play(c, 'fxBack', null, [30, 'ovenHot'], [40, 'oven'], [48, null]),
  uthrow: (c) => {
    const round = smear([3.2, -10], -150, true, 0.8);
    return play(
      c,
      'fx1',
      UNDER_PEEL,
      [11, 'swish', round],
      [13, 'swish', smear([3.2, -10], -160, false, 0.8)],
      [15, 'swish', round],
      [17, null],
      ...swung(c, { from: 18, to: 20, cw: false }),
    );
  },
  dthrow: (c) =>
    play(
      play(c, 'fx1', UNDER_PEEL, ...swung(c, { from: 19, to: 21, cw: true })),
      'fxBack',
      null,
      ...squirted(21, { x: 10, y: 0, sx: 1.75, sy: 1.4 }),
    ),
};

const clips: Record<string, AnimClip> = {
  /**
   * Parmesan Shaker: takes the Parmesan shaker from his apron, raises it, thrusts it out and shakes it nine times,
   * a burst of cheese on each shot frame and the spray streaming out over the shots' boxes, then tucks it away.
   */
  sideB: {
    length: 84,
    active: moves.sideB!.hits.map((w) => w.frames),
    swaps: ANGRY,
    keys: [
      key(0, STAND, { ease: 'out' }),
      // The shaker sits in his fist from the moment he takes it, and the peel goes behind him as it comes upright
      // at his side, so neither jumps across his coat as he winds up.
      key(4, SH_REACH, { ease: 'inOut', swaps: { ...ANGRY, prop: 'shaker' }, z: SHAKER_IN_FIST }),
      key(6, undefined, { z: { ...SHAKER_IN_FIST, ...PADDLE_BEHIND } }),
      key(9, SH_WIND, { ease: 'in', swaps: { ...GRIT, prop: 'shaker', handB: 'fist' }, z: SH_Z }),
      key(13, SH_AIM, { ease: 'out', swaps: { ...GRIT, prop: 'shaker', handB: 'fist' } }),
      ...Array.from({ length: 64 - 14 + 1 }, (_, i) => shakeKey(14 + i)),
      ...[66, 68, 70].map((f) => sprayOff(f, lerpPose(SH_HOLD, SH_PULL, (f - 64) / 8))),
      key(71, undefined, { swaps: { ...GRIT, prop: 'shaker', handB: 'fist', fx2: null } }),
      key(72, SH_PULL, { ease: 'inOut' }),
      // The back arm and the shaker stay in front until he puts the shaker away.
      key(77, SH_REACH, { ease: 'inOut', swaps: { ...ANGRY, prop: 'shaker' }, z: BACK_ARM_FRONT }),
      key(79, undefined, { swaps: {}, z: {} }),
      key(84, STAND),
    ],
  },
  upB: {
    length: 45,
    active: [
      [6, 7],
      [10, 11],
      [14, 15],
      [18, 19],
      [22, 23],
      [28, 29],
    ],
    keys: [
      key(0, STAND, { ease: 'out' }),
      key(3, grip(stance(-0.15, 0.94, -13, -1.4, 1.55), [2.4, -5.4], -179), {
        ease: 'in',
        swaps: GRIT,
      }),
      { ...propeller(5), z: ARM_BEHIND },
      ...Array.from({ length: 26 }, (_, i) => propeller(i + 6)),
      key(32, PROPELLER_FOLLOW, { ease: 'out', swaps: GRIT }),
      key(36, undefined, { z: {} }),
      key(38, grip(AIR, [3.3, -6.4], -129), { ease: 'inOut', swaps: {} }),
      key(45, AIR),
    ],
  },
  downB: {
    length: 35,
    active: [[5, 6]],
    keys: [
      key(0, STAND, { ease: 'linear' }),
      key(3, DEFLECT_WIND, { ease: 'in', swaps: GRIT }),
      ...strike(4, 6, DEFLECT_HIT, GRIT),
      key(11, DEFLECT_HOLD, { ease: 'out' }),
      key(20, DEFLECT_HOLD, { ease: 'inOut' }),
      key(27, DEFLECT_WIND, { ease: 'out', swaps: {} }),
      key(35, STAND),
    ],
  },
  /**
   * Pepper Bomb: pulls a pepper bomb from his apron, winds it up behind his toque and lobs it overhand. It sits on
   * the spawn point on frame 13 and the engine's bomb takes over on frame 14.
   */
  neutralB: {
    length: 39,
    active: [[14, 14]],
    swaps: ANGRY,
    keys: [
      key(0, STAND, { ease: 'out' }),
      key(3, PB_REACH, { ease: 'inOut', swaps: { ...ANGRY, prop: 'pepperBomb' } }),
      key(9, PB_WIND, { ease: 'in', swaps: { ...GRIT, prop: 'pepperBomb' } }),
      key(12, PB_WHIP, { ease: 'linear', swaps: { ...SHOUT, prop: 'pepperBomb' }, z: PB_OVERHEAD_Z }),
      key(13, PB_RELEASE, { ease: 'out', z: PB_THROW_Z }),
      key(14, PB_FOLLOW, { ease: 'out', swaps: SHOUT }),
      key(19, PB_FOLLOW_LOW, { ease: 'inOut' }),
      key(26, PB_SETTLE, { ease: 'inOut', swaps: GRIT, z: {} }),
      key(39, STAND, { swaps: {} }),
    ],
  },
  jab: {
    length: 19,
    active: [[4, 5]],
    swaps: ANGRY,
    keys: [
      key(0, STAND, { ease: 'linear' }),
      key(2, JAB_WIND, { ease: 'in', swaps: GRIT }),
      key(3, mix(JAB_POKE, { paddle: { sy: 1.08 } }), { ease: 'linear', swaps: SHOUT }),
      ...strike(4, 5, JAB_POKE, SHOUT),
      key(10, JAB_REC, { ease: 'inOut', swaps: {} }),
      key(19, STAND),
    ],
  },
  jab2: {
    length: 20,
    active: [[4, 5]],
    swaps: ANGRY,
    keys: [
      key(0, JAB_REC, { ease: 'linear' }),
      key(2, JAB2_WIND, { ease: 'in', swaps: GRIT }),
      key(3, mix(JAB2_POKE, { paddle: { sy: 1.08 } }), { ease: 'linear', swaps: SHOUT }),
      ...strike(4, 5, JAB2_POKE, SHOUT),
      key(11, JAB2_REC, { ease: 'inOut', swaps: {} }),
      key(20, STAND),
    ],
  },
  jab3: {
    length: 31,
    active: [[5, 6]],
    swaps: ANGRY,
    keys: [
      key(0, JAB2_REC, { ease: 'in' }),
      key(3, JAB3_UP, { ease: 'in', swaps: GRIT }),
      ...strike(4, 6, JAB3_SLAP, SHOUT),
      key(12, JAB3_FOLLOW, { ease: 'inOut', swaps: GRIT }),
      done(18),
      key(31, STAND),
    ],
  },
  ftilt: {
    length: 30,
    active: [[7, 9]],
    swaps: ANGRY,
    keys: [
      key(0, STAND, { ease: 'linear' }),
      key(1, undefined, { z: PADDLE_BEHIND }),
      key(4, FT_WIND, { ease: 'in', swaps: GRIT }),
      key(5, FT_MID, { ease: 'linear', swaps: GRIT, z: {} }),
      ...strike(6, 9, FT_HIT, SHOUT),
      key(14, FT_FOLLOW, { ease: 'inOut', swaps: GRIT }),
      done(20),
      key(30, STAND),
    ],
  },
  utilt: {
    length: 33,
    active: [
      [6, 7],
      [9, 10],
      [12, 13],
      [15, 17],
    ],
    swaps: { ...ANGRY, prop: 'dough' },
    keys: [
      key(0, STAND, { ease: 'out', swaps: { prop: null } }),
      // The dough goes up overhead, and later comes down, at an even pace: half a turn of the arm in two frames.
      key(3, UT_DIP, { ease: 'linear', swaps: { ...GRIT, prop: 'dough' } }),
      key(5, dough(UT_UP, box('utilt', 0, 0), -10, 1), {
        ease: 'linear',
        swaps: { ...GRIT, face: 'faceUp' },
        z: { prop: 29.5 },
      }),
      key(7, dough(UT_UP, box('utilt', 0, 0), 10, 1.1), { ease: 'linear' }),
      key(9, dough(UT_UP, box('utilt', 0, 0), -8, 1.2), { ease: 'linear' }),
      key(11, dough(UT_UP, box('utilt', 0, 0), 10, 1.25), { ease: 'linear' }),
      key(13, dough(UT_UP, box('utilt', 0, 0), -6, 1.3), { ease: 'linear' }),
      ...strike(14, 17, dough(UT_TOSS, box('utilt', 3, 0), 0, 1.55), {
        ...SHOUT,
        face: 'faceUp',
      }),
      key(18, undefined, { swaps: { face: 'faceUp' } }),
      // It comes down in front of him at arm's length, clear of his face.
      key(21, dough(UT_UP, [2.4, -13.4], 8, 1.35), { ease: 'linear' }),
      key(24, dough(lerpPose(UT_UP, UT_DIP, 0.5), [5.2, -10.4], 14, 1.15), { ease: 'linear' }),
      // The dough stays drawn over him until it's put away, so it doesn't jump behind his coat.
      key(27, UT_DIP, { ease: 'inOut', swaps: {} }),
      key(30, undefined, { swaps: { prop: null }, z: {} }),
      key(33, STAND),
    ],
  },
  dtilt: {
    length: 23,
    active: [[6, 8]],
    swaps: ANGRY,
    keys: [
      key(0, STAND, { ease: 'out' }),
      key(4, DT_LOW, { ease: 'in', swaps: GRIT }),
      key(5, mix(DT_PUSH, { paddle: { sy: 1.06 } }), { ease: 'linear', swaps: SHOUT }),
      ...strike(6, 8, DT_PUSH, SHOUT),
      key(13, DT_END, { ease: 'inOut', swaps: GRIT }),
      done(16),
      key(23, STAND),
    ],
  },
  dashAttack: {
    length: 39,
    active: [
      [8, 11],
      [12, 20],
    ],
    swaps: ANGRY,
    keys: [
      key(0, STAND, { ease: 'linear' }),
      key(4, DA_CROUCH, { ease: 'in', swaps: GRIT }),
      // Already on the way into the dive as he springs, so his legs kick up behind over two frames, not one.
      key(6, between(DA_LAUNCH, DA_DIVE, 0.4), { ease: 'linear', swaps: SHOUT }),
      ...strike(7, 11, DA_DIVE, SHOUT),
      key(12, DA_SLIDE, { ease: 'linear', swaps: GRIT }),
      key(20, DA_SLIDE_END, { ease: 'linear' }),
      key(24, DA_PUSH, { ease: 'inOut', swaps: {} }),
      key(29, DA_RISE, { ease: 'inOut' }),
      key(39, STAND),
    ],
  },
  fsmash: {
    length: 51,
    active: [[15, 17]],
    swaps: ANGRY,
    keys: [
      key(0, STAND, { ease: 'inOut' }),
      key(1, undefined, { z: PADDLE_BEHIND }),
      key(5, FS_WIND, { ease: 'out', swaps: { ...GRIT, handB: 'fist' } }),
      key(10, FS_COIL, { ease: 'linear' }),
      key(12, FS_SWING, { ease: 'linear', swaps: SHOUT, z: {} }),
      ...strike(14, 17, FS_HIT, SHOUT),
      key(18, undefined, { swaps: GRIT }),
      key(20, FS_FOLLOW, { ease: 'out' }),
      key(27, FS_RECOIL, { ease: 'inOut', swaps: {} }),
      key(38, STAND, { ease: 'out' }),
      key(51, STAND),
    ],
  },
  usmash: {
    length: 45,
    active: [[11, 14]],
    swaps: ANGRY,
    keys: [
      key(0, STAND, { ease: 'out' }),
      key(4, US_LOW, { ease: 'inOut', swaps: { ...GRIT, handB: 'fist' } }),
      key(7, US_CHARGE, { ease: 'in' }),
      key(9, US_FLIP, { ease: 'linear', swaps: SHOUT }),
      ...strike(10, 14, US_TOSS, { ...SHOUT, face: 'faceUp' }),
      key(20, US_FOLLOW, { ease: 'inOut', swaps: { ...GRIT, face: 'faceUp' } }),
      done(26),
      key(45, STAND),
    ],
  },
  dsmash: {
    length: 49,
    active: [
      [8, 9],
      [14, 15],
    ],
    swaps: ANGRY,
    keys: [
      key(0, STAND, { ease: 'out' }),
      key(1, undefined, { z: PADDLE_BEHIND }),
      key(4, DS_CHARGE, { ease: 'in', swaps: { ...GRIT, handB: 'fist' } }),
      key(5, DS_SWEEP, { ease: 'linear', swaps: { ...SHOUT, handB: 'fist' } }),
      key(6, DS_MID, { ease: 'linear', swaps: { ...SHOUT, handB: 'fist' }, z: {} }),
      ...strike(7, 9, DS_FRONT, SHOUT),
      key(10, DS_FRONT_END, { ease: 'in', swaps: GRIT }),
      key(11, turning(DS_MID, SIDE_ON), { ease: 'step' }),
      // A third of the way into the lunge as he comes round, so his legs don't spread in one frame.
      key(12, between(turning(DS_MID, -SIDE_ON), flip(DS_FRONT), 0.35), { ease: 'linear' }),
      ...strike(13, 15, flip(DS_FRONT), SHOUT),
      key(21, flip(DS_FRONT_END), { ease: 'inOut', swaps: GRIT }),
      key(26, turning(flip(STAND), -SIDE_ON), { ease: 'step', swaps: {} }),
      key(27, turning(STAND, SIDE_ON), { ease: 'out' }),
      key(31, STAND, { ease: 'inOut' }),
      key(49, STAND),
    ],
  },
  getupAttack: {
    length: 45,
    active: [
      [17, 18],
      [25, 26],
    ],
    swaps: ANGRY,
    keys: [
      key(0, PRONE, { ease: 'inOut', swaps: { face: 'faceWorried' } }),
      key(7, GU_PUSH, { ease: 'inOut', swaps: GRIT }),
      key(13, GU_CROUCH, { ease: 'in', z: PADDLE_BEHIND }),
      key(15, GU_MID, { ease: 'linear', swaps: SHOUT, z: {} }),
      ...strike(16, 18, GU_FRONT, SHOUT),
      key(20, turning(DS_MID, SIDE_ON), { ease: 'step', swaps: GRIT }),
      key(21, turning(DS_MID, -SIDE_ON), { ease: 'linear' }),
      ...strike(24, 26, flip(GU_FRONT), SHOUT),
      key(32, flip(GU_CROUCH), { ease: 'linear', swaps: GRIT }),
      key(35, turning(flip(STAND), -SIDE_ON), { ease: 'step', swaps: {} }),
      key(36, turning(STAND, SIDE_ON), { ease: 'out' }),
      key(39, STAND, { ease: 'inOut' }),
      key(45, STAND),
    ],
  },
  nair: {
    length: 43,
    active: [
      [5, 7],
      [8, 25],
    ],
    swaps: ANGRY,
    keys: [
      key(0, AIR, { ease: 'out' }),
      key(3, SPIN_TUCK, { ease: 'in', swaps: { ...GRIT, hat: 'hatChute' } }),
      ...[4, 7, 10, 13, 16, 19, 22].map((f, i) =>
        key(f, i % 2 ? flip(SPIN) : SPIN, {
          ease: 'step',
          swaps: { ...(i ? GRIT : SHOUT), hat: 'hatChute' },
        }),
      ),
      key(25, flip(SPIN), { ease: 'step', swaps: { ...GRIT, hat: 'hatChute' } }),
      key(27, turning(flip(SPIN), -SIDE_ON), { ease: 'step' }),
      key(28, turning(SPIN, SIDE_ON), { ease: 'out' }),
      key(31, SPIN, { ease: 'inOut' }),
      key(36, AIR, { ease: 'inOut', swaps: {} }),
      key(43, AIR),
    ],
  },
  fair: {
    length: 45,
    active: [
      [10, 11],
      [12, 14],
    ],
    swaps: ANGRY,
    keys: [
      key(0, AIR, { ease: 'out' }),
      key(6, FAIR_WIND, { ease: 'in', swaps: GRIT, z: PADDLE_BEHIND }),
      key(8, FAIR_OVER, { ease: 'linear', swaps: SHOUT, z: {} }),
      ...strike(9, 10, FAIR_HIGH, SHOUT),
      key(11, FAIR_LOW, { ease: 'linear', swaps: SHOUT }),
      key(14, FAIR_LOW, { ease: 'out' }),
      key(20, FAIR_FOLLOW, { ease: 'inOut', swaps: GRIT }),
      done(26),
      key(45, AIR),
    ],
  },
  bair: {
    length: 33,
    active: [[7, 9]],
    swaps: ANGRY,
    keys: [
      key(0, AIR, { ease: 'step' }),
      key(1, bairLook(0.25, SIDE_ON), { ease: 'step', swaps: { ...GRIT, face: 'faceBack' } }),
      key(2, bairLook(0.5, -SIDE_ON), { ease: 'linear' }),
      key(4, BAIR_WIND, { ease: 'step' }),
      // Most of the way into the strike as he turns, so the arm doesn't swing round in the frame he faces back. He
      // keeps looking behind him all the way round.
      key(5, mix(turning(between(BAIR_WIND, BAIR_HIT, 0.85), SIDE_ON), { head: { sx: -1 } }), {
        ease: 'step',
        swaps: GRIT,
      }),
      ...strike(6, 9, BAIR_HIT, SHOUT),
      key(15, BAIR_FOLLOW, { ease: 'inOut', swaps: GRIT }),
      key(18, turning(BAIR_FOLLOW, -SIDE_ON), { ease: 'step', swaps: {} }),
      key(19, turning(between(BAIR_FOLLOW_FACING, AIR, 0.4), SIDE_ON), { ease: 'out' }),
      key(22, AIR, { ease: 'inOut' }),
      key(33, AIR),
    ],
  },
  uair: {
    length: 30,
    active: [[5, 8]],
    swaps: ANGRY,
    keys: [
      key(0, AIR, { ease: 'linear' }),
      key(2, UAIR_COCK, { ease: 'in', swaps: GRIT }),
      key(4, UAIR_A, { ease: 'linear', swaps: { ...SHOUT, face: 'faceUp' } }),
      key(8, UAIR_B, { ease: 'out' }),
      key(9, undefined, { swaps: { ...GRIT, face: 'faceUp' } }),
      key(16, AIR, { ease: 'inOut', swaps: {} }),
      key(30, AIR),
    ],
  },
  dair: {
    length: 45,
    active: [
      [8, 9],
      [11, 12],
      [14, 15],
      [17, 18],
      [20, 21],
    ],
    swaps: { ...ANGRY, fx1: 'boxes' },
    keys: [
      key(0, mix(AIR, { fx1: stack(1, -1) }), { ease: 'linear', swaps: { fx1: null } }),
      key(3, mix(STOMP(0.6), { fx1: { ...stack(1), sx: 0.3, sy: 0.3 } }), { ease: 'outBack', swaps: GRIT }),
      key(6, mix(STOMP(1), { fx1: stack(1) }), { ease: 'in' }),
      key(8, mix(STOMP(0, 0.25), { fx1: stack(0.88) }), { ease: 'out', swaps: SHOUT }),
      key(10, mix(STOMP(-1), { fx1: stack(1) }), { ease: 'in', swaps: GRIT }),
      key(11, mix(STOMP(0, 0.25), { fx1: stack(0.88) }), { ease: 'out', swaps: SHOUT }),
      key(13, mix(STOMP(1), { fx1: stack(1) }), { ease: 'in', swaps: GRIT }),
      key(14, mix(STOMP(0, 0.25), { fx1: stack(0.88) }), { ease: 'out', swaps: SHOUT }),
      key(16, mix(STOMP(-1), { fx1: stack(1) }), { ease: 'in', swaps: GRIT }),
      key(17, mix(STOMP(0, 0.25), { fx1: stack(0.88) }), { ease: 'out', swaps: SHOUT }),
      key(19, mix(STOMP(1), { thighB: { rot: -50 }, shinB: { rot: 70 }, fx1: stack(1) }), {
        ease: 'in',
        swaps: GRIT,
      }),
      key(20, mix(STOMP(0, 0.45), { body: { sy: 0.94, sx: 1.04 }, fx1: stack(0.78) }), {
        ease: 'out',
        swaps: SHOUT,
      }),
      key(22, mix(STOMP(0, 0.2), { fx1: stack(0.9, 1.2) }), { ease: 'in' }),
      key(27, mix(AIR, { fx1: { ...stack(1, 7), rot: 14 } }), { ease: 'inOut', swaps: GRIT }),
      key(28, undefined, { swaps: { fx1: null } }),
      key(45, AIR),
    ],
  },
  grab: {
    length: 36,
    active: [[8, 9]],
    swaps: ANGRY,
    keys: [
      key(0, STAND, { ease: 'out' }),
      key(5, GRAB_DIP, { ease: 'in', swaps: GRIT }),
      ...strike(7, 9, GRAB_SCOOP, SHOUT),
      key(16, GRAB_SCOOP, { ease: 'inOut', swaps: { face: 'faceWorried' } }),
      key(36, STAND),
    ],
  },
  dashGrab: {
    length: 44,
    active: [[10, 11]],
    swaps: ANGRY,
    keys: [
      key(0, grip(stance(0.4, 0.5, 12, -1.0, 1.4), [3.0, -5.8], -150, [-2.4, -4.4]), { ease: 'out' }),
      key(6, DGRAB_DIP, { ease: 'in', swaps: GRIT }),
      ...strike(9, 11, DGRAB_SCOOP, SHOUT),
      key(20, DGRAB_SCOOP, { ease: 'inOut', swaps: { face: 'faceWorried' } }),
      key(44, STAND),
    ],
  },
  pivotGrab: {
    length: 38,
    active: [[11, 12]],
    swaps: ANGRY,
    keys: [
      key(0, flip(STAND), { ease: 'step' }),
      key(2, turning(flip(STAND), -SIDE_ON), { ease: 'step', swaps: GRIT }),
      // Halfway down into the dip as he comes round, so the arms and the paddle don't jump on the turn.
      key(3, turning(between(STAND, GRAB_DIP, 0.5), SIDE_ON), { ease: 'out' }),
      key(8, GRAB_DIP, { ease: 'in' }),
      ...strike(10, 12, PGRAB_SCOOP, SHOUT),
      key(20, PGRAB_SCOOP, { ease: 'inOut', swaps: { face: 'faceWorried' } }),
      key(38, STAND),
    ],
  },
  pummel: {
    length: 6,
    active: [[1, 1]],
    swaps: { ...GRIT, prop: 'shaker', handB: 'fist' },
    keys: [
      key(0, PM_UP, { ease: 'in', z: BACK_ARM_FRONT }),
      key(1, mix(PM_SHAKE, { fx2: dust(PM_SHAKE) }), { ease: 'out', swaps: { ...SHOUT, fx2: 'pepperDust' } }),
      key(2, undefined, { swaps: SHOUT }),
      key(3, PM_UP2, { ease: 'in', swaps: {} }),
      key(4, mix(PM_SHAKE2, { fx2: dust(PM_SHAKE2, 0.8) }), { ease: 'out', swaps: { fx2: 'pepperDust' } }),
      key(5, undefined, { swaps: {} }),
      key(6, PM_UP),
    ],
  },
  fthrow: {
    length: 29,
    active: [[13, 13]],
    swaps: ANGRY,
    keys: [
      key(0, HOLD, { ease: 'inOut' }),
      key(8, FT_LIFT, { ease: 'in', swaps: GRIT }),
      key(11, FT_SHOVE, { ease: 'out', swaps: SHOUT }),
      key(13, FT_SHOVE, { ease: 'linear' }),
      key(17, FT_YANK, { ease: 'out', swaps: GRIT }),
      key(29, STAND, { swaps: {} }),
    ],
  },
  bthrow: {
    length: 51,
    active: [[30, 30]],
    swaps: { ...ANGRY, fxBack: 'oven' },
    keys: [
      key(0, mix(HOLD, { fx3: oven(0) }), { ease: 'inOut', swaps: { fxBack: null } }),
      key(4, mix(BT_SCOOP, { fx3: oven(0) }), { ease: 'in', swaps: GRIT }),
      key(9, mix(BT_LIFT, { fx3: oven(0.25) }), { ease: 'inOut' }),
      key(13, mix(BT_SETTLE, { fx3: oven(1) }), { ease: 'in', swaps: {} }),
      key(15, mix(turning(BT_SETTLE, SIDE_ON), { fx3: oven(1) }), { ease: 'step', swaps: GRIT }),
      // Each turnaround lands partway between the poses either side of it, so no limb jumps on the turn.
      key(16, mix(turning(flip(between(BT_SETTLE, BT_TURNED_FACING, 0.33)), -SIDE_ON), { fx3: oven(1) }), {
        ease: 'linear',
      }),
      key(18, mix(BT_TURNED, { fx3: oven(1) }), { ease: 'inOut' }),
      key(24, mix(BT_WIND, { fx3: oven(1) }), { ease: 'in' }),
      // Most of the shove into the press lands on the throw's frame (30): measured on screen, the back forearm turned
      // 65 degrees on the frame after it.
      key(29, mix(BT_SHOVE, { fx3: oven(1) }), { ease: 'out', swaps: SHOUT }),
      key(31, mix(BT_PRESS, { fx3: oven(1, 1.12, 0.9) }), { ease: 'out' }),
      key(34, mix(BT_PRESS, { fx3: oven(1, 0.95, 1.1) }), { ease: 'linear' }),
      key(37, mix(BT_REC, { fx3: oven(1) }), { ease: 'inOut', swaps: GRIT }),
      key(41, mix(turning(BT_REC, -SIDE_ON), { fx3: oven(1) }), { ease: 'step', swaps: {} }),
      key(42, mix(turning(between(BT_REC_FACING, STAND, 0.5), SIDE_ON), { fx3: oven(1.05) }), {
        ease: 'out',
      }),
      key(44, mix(STAND, { fx3: oven(1.1) }), { ease: 'in' }),
      key(47, mix(STAND, { fx3: oven(0) }), { ease: 'inOut' }),
      key(48, undefined, { swaps: { fxBack: null } }),
      key(51, STAND),
    ],
  },
  uthrow: {
    length: 37,
    active: [[20, 20]],
    swaps: ANGRY,
    keys: [
      key(0, HOLD, { ease: 'inOut' }),
      key(5, UT_LOWER, { ease: 'linear', swaps: GRIT }),
      key(9, UT_HEAVE, { ease: 'out', swaps: { ...GRIT, handB: 'fist' } }),
      // The peel twirls in his fist, thin but never gone as it comes round edge-on.
      key(11, utSpin(1, -150), { ease: 'linear', swaps: { ...GRIT, face: 'faceUp' } }),
      key(12, utSpin(0.35, -155), { ease: 'linear' }),
      key(13, utSpin(-1, -160), { ease: 'linear' }),
      key(14, utSpin(-0.35, -155), { ease: 'linear' }),
      key(15, utSpin(1, -150), { ease: 'linear' }),
      key(16, utSpin(0.35, -155), { ease: 'linear' }),
      key(17, utSpin(-1, -160), { ease: 'in' }),
      key(19, UT_FLICK, { ease: 'out', swaps: { ...SHOUT, face: 'faceUp' } }),
      key(26, US_FOLLOW, { ease: 'inOut', swaps: GRIT }),
      done(30),
      key(37, STAND),
    ],
  },
  dthrow: {
    length: 39,
    active: [[22, 22]],
    swaps: { ...ANGRY, fx2: 'boxes' },
    keys: [
      key(0, mix(HOLD, { fx2: pizzaBox(0) }), { ease: 'inOut', swaps: { fx2: null } }),
      key(5, mix(DT_RAISE, { fx2: pizzaBox(0.2) }), { ease: 'outBack', swaps: GRIT }),
      key(9, mix(DT_RAISE, { fx2: pizzaBox(1) }), { ease: 'inOut' }),
      key(17, mix(DT_STOMP_UP, { fx2: pizzaBox(1) }), { ease: 'in' }),
      key(21, mix(DT_SLAM, { fx2: pizzaBox(1, 0.8) }), { ease: 'out', swaps: SHOUT }),
      key(23, mix(DT_SLAM, { fx2: pizzaBox(1, 1.08) }), { ease: 'inOut' }),
      key(28, mix(DT_END, { fx2: pizzaBox(1) }), { ease: 'in', swaps: GRIT }),
      key(31, mix(STAND, { fx2: pizzaBox(0) }), { ease: 'inOut' }),
      key(32, undefined, { swaps: { fx2: null } }),
      key(39, STAND),
    ],
  },
};

/** The clips by move, each finished the first time it is asked for. */
export const attacks: Record<string, AnimClip> = {};
for (const [name, clip] of Object.entries(clips))
  lazy(attacks, name, () => {
    const posed = unwrap(plant(unwrap(clip)));
    return effects[name]?.(posed) ?? posed;
  });
