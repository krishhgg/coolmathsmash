import { pointOf, type Pose } from '../../../render/rig/author';
import type { Key } from '../../../render/rig/types';
import { R, TONGUE } from './parts';
import { rig } from './rig';

/**
 * Authoring vocabulary for Red Ball's clips. Rig space: y down, his bottom at the origin, facing right; rot > 0
 * is clockwise, so a positive `spin` rolls him forwards.
 *
 * He is rubber full of air, so his volume never changes: every squash and stretch below takes a shape (`sx` wide by `sy`
 * tall) and keeps only its proportions, scaled so that the two multiply to 1. `puffed` is the one exception.
 */

export type Pt = readonly [number, number];
export type { Pose };

export function key(frame: number, pose?: Pose, extra: Omit<Key, 'frame' | 'pose'> = {}): Key {
  return pose ? { frame, pose, ...extra } : { frame, ...extra };
}

/** Merges poses bone by bone (later wins per field). */
export function mix(...poses: Pose[]): Pose {
  const out: Pose = {};
  for (const p of poses) for (const [bone, bp] of Object.entries(p)) out[bone] = { ...out[bone], ...bp };
  return out;
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;
/** `sx` by `sy` at constant volume. */
const even = (sx: number, sy: number): [number, number] => {
  const k = Math.sqrt(sx / sy);
  return [round3(k), round3(1 / k)];
};

/** Squash (sx > 1, sy < 1) or stretch about the floor under him, his bottom planted; `x` slides, `lift` hops. */
export function ground(sx = 1, sy = 1, x = 0, lift = 0): Pose {
  const [w, h] = even(sx, sy);
  return { base: { sx: w, sy: h, x, y: -lift } };
}

/** Squash or stretch about his centre, for the air; `x` and `y` move the ball off the base. */
export function body(sx = 1, sy = 1, x = 0, y = 0): Pose {
  const [w, h] = even(sx, sy);
  return { core: { sx: w, sy: h, x, y } };
}

/**
 * `body` on the floor: a stretch about his centre would push his bottom through the floor, so a stretched ball
 * (sy > 1) is lifted by as much and stays standing on it. A squash still lifts his bottom off the floor, as `body`.
 */
export function stood(sx = 1, sy = 1, x = 0): Pose {
  const h = even(sx, sy)[1];
  return body(sx, sy, x, -Math.max(0, h - 1) * R);
}

/** Stretched `k` times along the line at `deg` (rig space, 0 = forwards, 90 = down), moved by `x` and `y`. */
export const along = (deg: number, k: number, x = 0, y = 0): Pose => ({
  aim: { rot: deg, sx: round3(k), sy: round3(1 / k), x, y },
  core: { rot: -deg },
});

/** Pumped up bigger than he is, standing on the floor: about to spit. */
export const puffed = (k: number, x = 0): Pose => ({ core: { sx: k, sy: k, x, y: -(k - 1) * R } });

/** Turns the face: rolling, spinning and leaning (degrees, > 0 rolls forwards). */
export const roll = (deg: number): Pose => ({ spin: { rot: deg } });

/** Slides the face across the ball (turning towards or away), `sx` < 1 foreshortens it. */
export const look = (x: number, y = 0, sx = 1, sy = 1): Pose => ({ face: { x, y, sx, sy } });

/** Lets the features lag behind the ball: the brow and the mouth moved up (< 0) or down, the eyes swollen or pinched. */
export const drag = (brow: number, mouth = 0, eyes = 1): Pose => ({
  brow: { y: brow },
  mouth: { y: mouth },
  eyes: { sy: eyes, y: (1 - eyes) * -0.6 },
});

type Fx = 'fx1' | 'fx2' | 'fx3' | 'fx4' | 'smear';

/** Effect bone pose: the bone's symbol at rig point (x, y), scaled by `s` (`sy` apart), turned by `rot`. */
export const fx = (bone: Fx, x: number, y: number, s = 1, rot = 0, sy = s): Pose => ({
  [bone]: { x, y, rot, sx: s, sy },
});

/** Degrees the face turns per unit rolled along the floor: a ball of radius 5.25 rolls without slipping. */
export const DEG_PER_UNIT = 180 / (Math.PI * 5.25);

/**
 * Sticks the tongue out of `pose`'s mouth to rig point `to`, so the round tip's centre lands on it. Works out the
 * angle and stretch from wherever the face is.
 */
export function lick(pose: Pose, to: Pt): Pose {
  const [mx, my] = pointOf(rig, pose, 'tongue');
  const [fx0, fy0] = pointOf(rig, pose, 'face');
  const [fx1, fy1] = pointOf(rig, pose, 'face', 1, 0);
  const faceAngle = Math.atan2(fy1 - fy0, fx1 - fx0);
  const faceScale = Math.hypot(fx1 - fx0, fy1 - fy0);
  const angle = Math.atan2(to[1] - my, to[0] - mx);
  const dist = Math.hypot(to[0] - mx, to[1] - my) / faceScale;
  const rot = Math.round(((angle - faceAngle) * 18000) / Math.PI) / 100;
  return mix(pose, { tongue: { rot, sx: Math.max(0.12, (dist - 0.35) / TONGUE) } });
}

/**
 * `lick` for a long tongue out of a squashed or stretched ball: the ball's uneven scale bends the tongue off the
 * line `lick` aims along, which shows at Tongue Lash's length, so this re-aims four times until the tip's centre
 * lands on `to`.
 */
export function lickAt(pose: Pose, to: Pt): Pose {
  let aim: Pt = to;
  let out = lick(pose, aim);
  for (let i = 0; i < 4; i++) {
    const [x, y] = pointOf(rig, out, 'tongueTip', 0.35, 0);
    aim = [aim[0] + to[0] - x, aim[1] + to[1] - y];
    out = lick(pose, aim);
  }
  return out;
}

/** A tongue pulled back into the mouth (still drawn, tiny). */
export const TONGUE_IN: Pose = { tongue: { sx: 0.12 } };

/** Pressed flat onto the floor: the body with a foot, for a deep squash. */
export const BUN = { ballLine: 'bunLine', ballFill: 'bunFill', ballShade: 'bunShade' };

const face = (eyes: string, brow: string | null, mouth: string | null) => ({ eyes, brow, mouth });
/** His signature look: brow down, eyes on the opponent, sideways smirk. */
export const DETERMINED = face('eyesDetermined', 'browAngry', 'mouthSmirk');
export const DETERMINED_UP = face('eyesDeterminedUp', 'browAngry', 'mouthSmirk');
export const DETERMINED_DOWN = face('eyesDeterminedDown', 'browAngry', 'mouthSmirk');
export const GRIT = face('eyesDetermined', 'browAngry', 'mouthGrit');
export const GRIT_UP = face('eyesDeterminedUp', 'browAngry', 'mouthGrit');
export const GRIT_DOWN = face('eyesDeterminedDown', 'browAngry', 'mouthGrit');
/** Winding up something big. */
export const FURY = face('eyesFurious', 'browFurious', 'mouthGrit');
/** The hit itself. */
export const ROAR = face('eyesFurious', 'browFurious', 'mouthRoar');
export const ROAR_UP = face('eyesDeterminedUp', 'browFurious', 'mouthRoar');
export const SMILE = face('eyesOpen', 'browHappy', 'mouthSmile');
export const HAPPY = face('eyesOpen', 'browHappy', 'mouthHappy');
export const GRIN = face('eyesShut', 'browHappy', 'mouthHappy');
export const WHEE = face('eyesUp', 'browHappy', 'mouthWhee');
/** He won, and he knew he would. */
export const WINNER = face('eyesWink', 'browCocky', 'mouthGrin');
export const COCKY = face('eyesOpen', 'browCocky', 'mouthGrin');
export const HURT = face('eyesHurt', 'browWorried', 'mouthHurt');
export const SHOCK = face('eyesWide', 'browRaised', 'mouthOpen');
export const DIZZY = face('eyesDizzy', 'browWorried', 'mouthFrown');
export const DAZED = face('eyesDazed', 'browWorried', 'mouthFrown');
export const WORRY = face('eyesOpen', 'browWorried', 'mouthFrown');
export const FLINCH = face('eyesHurt', 'browAngry', 'mouthStrain');
/** Pulling with everything he has. */
export const STRAIN = face('eyesStrain', 'browAngry', 'mouthStrain');
/** Hanging by his teeth: the bite is his mouth. */
export const HOLD_ON = face('eyesStrain', 'browAngry', null);
export const PUFF = face('eyesHurt', 'browAngry', 'mouthPuffed');
export const SPIT = face('eyesHurt', 'browAngry', 'mouthSpit');
export const BLINK = { eyes: 'eyesBlink' };

const TONGUE_OUT = { tongue: 'tongue', tongueTip: 'tongueTip' };
/** Tongue out, eyes on the target. */
export const LICK_AIM = { ...face('eyesDetermined', 'browAngry', 'mouthLick'), ...TONGUE_OUT };
/** Tongue out, eyes shut with glee. */
export const LICK = { ...face('eyesShut', 'browHappy', 'mouthLick'), ...TONGUE_OUT };
/** Mouth open, tongue back in. */
export const MOUTH_OPEN = {
  ...face('eyesDetermined', 'browAngry', 'mouthLick'),
  tongue: null,
  tongueTip: null,
};
