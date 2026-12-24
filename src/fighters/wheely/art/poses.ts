import type { Pose } from '../../../render/rig/author';
import type { AnimClip, BonePose, Key } from '../../../render/rig/types';
import { TYRE } from './body';
import type { Pt } from './draw';

/**
 * The words Wheely's clips are written in. A pose is a set of channels that say how the whole car moves, and bake.ts
 * works out each part from them:
 *
 * - `go`: along (x), off the floor (y, up is negative) and tilt (rot > 0 dips the nose). In the air it is about his
 *   middle; on the floor the axle that stays down keeps its place.
 * - `sus`: how far he sinks on his springs (y), and how far the wheels hang in the air (x).
 * - `car`: squash and stretch from the floor. `cab`: the cabin's own lean and stretch. `jaw`: the bumper's drop.
 * - `view`: degrees turned from the parked view (rot), the head's own turn (x), and the bend along his length (y).
 * - `spinB`, `spinF`, `steer`, `legs`: wheels rolled, front wheels turned, and front (x) and back (y) wheels lifted.
 * - `shake`, `thin`, `door`, `hood`, and the effects `fx1` to `fx4` and `prop`.
 */

export type { Pose };

export function key(frame: number, pose?: Pose, extra: Omit<Key, 'frame' | 'pose'> = {}): Key {
  return pose ? { frame, pose, ...extra } : { frame, ...extra };
}

/** Merges poses channel by channel (later wins per field). */
export function mix(...poses: Pose[]): Pose {
  const out: Pose = {};
  for (const p of poses) for (const [name, q] of Object.entries(p)) out[name] = { ...out[name], ...q };
  return out;
}

/** Tilted `rot` degrees, moved along `dx` and `dy` off the floor (up is negative). */
export const tilt = (rot: number, dx = 0, dy = 0): Pose => ({ go: { rot, x: dx, y: dy } });
/** Both axles rolled to `deg` degrees (positive rolls forward). */
export const spin = (deg: number, front = deg): Pose => ({ spinB: { rot: deg }, spinF: { rot: front } });
/** Squash (sy < 1) or stretch from the floor up, keeping his bulk. */
export const squash = (sy: number, sx = 1 + (1 - sy) * 0.6): Pose => ({ car: { sx, sy } });
/** Sunk `dy` on his springs. */
export const sag = (dy: number): Pose => ({ sus: { y: dy } });
/** The wheels hanging `x` on their springs in the air. */
export const hang = (x: number): Pose => ({ sus: { x } });
/** The cabin leaning `rot` degrees over the hull (positive is forward), `sy` tall. */
export const lean = (rot: number, sy = 1, dx = 0): Pose => ({ cab: { rot, sy, x: dx } });
/** The whole car bent along its length: positive lifts both ends, negative arches its back. */
export const bend = (deg: number): Pose => ({ view: { y: deg } });
/** Turned `deg` degrees from the parked view towards the viewer, the head `head` further. */
export const face = (deg: number, head = 0): Pose => ({ view: { rot: deg, x: head } });
/** Only the head turned. */
export const look = (head: number): Pose => ({ view: { x: head } });
/** The bumper dropped `y`. */
export const jaw = (y: number, rot = 0): Pose => ({ jaw: { y, rot } });
export const steer = (rot: number): Pose => ({ steer: { rot } });
export const shake = (y: number, rot: number): Pose => ({ shake: { y, rot } });

/** An effect's place: (x, y), size, turn. */
export const at = (x: number, y: number, s = 1, rot = 0, sy = Math.abs(s)): BonePose => ({
  x,
  y,
  sx: s,
  sy,
  rot,
});
const PINS = { pipe: 1, nose: 2, car: 3, bay: 4 } as const;
/** `pose` with effect `fx` riding on a part of the car, (x, y) from it and turned with him. */
export const pinned = (
  pose: Pose,
  fx: string,
  on: keyof typeof PINS,
  [x, y]: Pt,
  s = 1,
  rot = 0,
  sy = Math.abs(s),
): Pose => mix(pose, { [fx]: at(x, y, s, rot, sy), [`${fx}Pin`]: { x: PINS[on] } });

/** Exhaust smoke (fxBack) just behind the pipe. */
export const smoke = (pose: Pose, s = 0.5): Pose => pinned(pose, 'fx4', 'pipe', [-0.9 * s, -0.1], s);
/** Horn waves (fx1) opening forward from the nose. */
export const honk = (pose: Pose, s: number): Pose => pinned(pose, 'fx1', 'nose', [1.2, -0.6], s);

/** Loop keys rolling the wheels `turns` full turns over `length` frames, on top of `poses` spread evenly. */
export function rolling(length: number, turns: number, poses: Pose[]): Key[] {
  const q = length / poses.length;
  return [
    ...poses.map((p, i) => key(i * q, mix(p, spin((360 * turns * i) / poses.length)), { ease: 'linear' })),
    key(length, mix(poses[0]!, spin(360 * turns)), { ease: 'linear' }),
  ];
}

/** His faces: eyes and mouth together. */
export const mood = (eyes: string, mouth: string) => ({ eyes, mouth });
export const CALM = mood('idle', 'smile');
export const READY = mood('ready', 'smile');
export const FOCUS = mood('focus', 'press');
export const ANGRY = mood('angry', 'grit');
export const SHOUT = mood('shout', 'shout');
/** The shout of a blow, as SHOUT is of a honk or a leap. */
export const ROAR = mood('angry', 'shout');
export const SURPRISED = mood('wide', 'yelp');
export const HURT = mood('wince', 'ouch');
export const DIZZY = mood('dazed', 'daze');
export const UP = mood('up', 'smile');
export const DOWN = mood('down', 'press');
export const BACK = mood('back', 'grit');
export const SCARED = mood('scared', 'ouch');
export const SHUT = mood('shut', 'press');
export const HAPPY = mood('happy', 'grin');
export const WINK = mood('wink', 'grin');
export const SLY = mood('sly', 'smile');

/** The most a wheel drawn with its holes may turn in a frame. They repeat every 72 degrees, so past half that it reads backwards. */
export const PLAIN_TURN = 36;
export const BLUR = { wheelB: 'wheelBlur', wheelF: 'wheelBlur' };
export const DOOR = { door: 'door' };
export const HOOD = { hood: 'hood' };

export const DEG = Math.PI / 180;
/** Degrees a tyre turns rolling `d` units. */
export const roll = (d: number) => d / TYRE.r / DEG;

export const PARK: Pose = {};
/** In the air: the wheels hang on their springs. */
export const AIR = hang(0.55);
export const LOW = mix(squash(0.9), sag(0.5), lean(0, 0.94));
export const SQUAT = mix(squash(0.82), sag(0.6), lean(0, 0.9));

/**
 * A smear (fxSwoosh, fxSwipe) of radius `r` round (cx, cy) with its head at `head` degrees (counter-clockwise from
 * +x), trailing behind a clockwise swing, or a counter-clockwise one (mirrored).
 */
export function trail(cx: number, cy: number, r: number, head: number, clockwise = true): BonePose {
  return clockwise ? at(cx, cy, r, -(head + 20)) : at(cx, cy, r, -(head - 20), -r);
}

const EFFECTS = ['fx1', 'fx2', 'fx3', 'fx4', 'prop'];
/** Effects hold their last keyed place until a later key moves them, so one still showing never drifts back to the origin. */
export function holdEffects(clip: AnimClip): AnimClip {
  let held: Pose = {};
  const keys = clip.keys.map((k) => {
    if (!k.pose) return k;
    const pose = { ...held, ...k.pose };
    for (const fx of EFFECTS) if (k.pose[fx] && !k.pose[`${fx}Pin`]) delete pose[`${fx}Pin`];
    held = Object.fromEntries(
      Object.entries(pose).filter(([name]) => EFFECTS.includes(name.replace('Pin', ''))),
    );
    return { ...k, pose };
  });
  return { ...clip, keys };
}
