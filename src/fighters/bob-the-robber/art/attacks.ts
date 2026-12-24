import { pointOf, type Pose } from '../../../render/rig/author';
import type { AnimClip, Key } from '../../../render/rig/types';
import {
  AIR,
  ANGRY,
  BACK_ARM_IN_FRONT,
  BATON,
  CROUCH,
  DOWN,
  EMPTY_HANDED,
  FRONT_ARM_OVER_HEAD,
  GRIN,
  OPEN_HANDS,
  HURT,
  READY,
  SACK,
  SACK_IN_FRONT,
  SHOUT,
  SIDE,
  TUCK,
  aim,
  armTo,
  between,
  continuous,
  feet,
  floor,
  floorContact,
  fx,
  hands,
  key,
  mix,
  type Pt,
} from './poses';
import { BATON_TIP, FORESHORTENING } from './props';
import { rig } from './rig';

/**
 * Attack clips, keyed on Bob's frame data in `../moves.ts` and `../specials.ts`: frame 1 is the move's first
 * frame, the clip ends at FAF - 1, and `active` repeats the move's hit windows (or its throw or pummel frame), so
 * the renderer's retiming (`src/render/rig/timing.ts`) plays them frame for frame. On every active frame the
 * baton, the sack, a hand, the hook or the swing's smear reaches into each hitbox (`index.test.ts` checks).
 */

/** Holds the night-stick in the front fist at `wrist`, pointing `deg` (0 forward, -90 up, 90 down). */
export const swing = (pose: Pose, wrist: Pt, deg: number, bend: 1 | -1 = 1): Pose =>
  aim(hands(pose, null, wrist, bend), 'baton', deg);

/** Stretches the front arm so the wrist reaches `wrist` from where the shoulder is in `pose`. */
export function reachF(pose: Pose, wrist: Pt, slack = 1): Pose {
  const [sx, sy] = pointOf(rig, pose, 'armF');
  const k = Math.max(1, (Math.hypot(wrist[0] - sx, wrist[1] - sy) * slack) / 2.68);
  return mix(pose, { armF: { sy: k }, foreF: { sy: k } });
}

/** Stretches the back arm the same way, for the sack. */
export function reachB(pose: Pose, wrist: Pt): Pose {
  const [sx, sy] = pointOf(rig, pose, 'armB');
  const k = Math.max(1, Math.hypot(wrist[0] - sx, wrist[1] - sy) / 2.68);
  return mix(pose, { armB: { sy: k }, foreB: { sy: k } });
}

/**
 * A swing smear on the `fxS` bone: pivot, leading edge angle, radius; `back` mirrors it for upward swings, and
 * `squash` flattens it across the swing for a sweep round the body along the floor.
 */
const smearAt = (pivot: Pt, deg: number, radius: number, back = false, squash = 1) => ({
  fxS: fx(pivot[0], pivot[1], deg, radius, (back ? -radius : radius) * squash),
});

/**
 * A smear from the grip's shoulder that reaches the baton's tip in `pose`: the arc a Flash animator draws behind
 * a swing, trailing back from the leading edge.
 */
export function trail(pose: Pose, back = false, extra = 0.3, squash = 1): Pose {
  const pivot = pointOf(rig, pose, 'armF');
  const [tx, ty] = pointOf(rig, pose, 'baton', BATON_TIP, 0);
  const deg = (Math.atan2(ty - pivot[1], tx - pivot[0]) * 180) / Math.PI;
  return mix(pose, smearAt(pivot, deg, Math.hypot(tx - pivot[0], ty - pivot[1]) + extra, back, squash));
}

/** The streak of a straight poke, from the baton's tip in `pose`. */
const poke = (pose: Pose): Pose => {
  const [x0, y0] = pointOf(rig, pose, 'baton', 0, 0);
  const [x, y] = pointOf(rig, pose, 'baton', 7.9, 0);
  return mix(pose, { fxS: fx(x, y, (Math.atan2(y - y0, x - x0) * 180) / Math.PI) });
};

export const STANCE = feet(
  { body: { rot: 6 }, hip: { y: 0.45 }, neck: { rot: -4 } },
  floor(-1.8),
  floor(1.8),
);
export const LUNGE = feet(
  { body: { rot: 14, x: 1.0 }, hip: { y: 0.8 }, neck: { rot: -8 } },
  floor(-2.6),
  floor(2.6),
  false,
  [30, 0],
);
/** Crouched low over the front foot, the back shoe on tiptoe with its toe resting on the floor. */
const LOW = feet(
  { body: { rot: 22, x: 0.6 }, hip: { y: 1.7 }, neck: { rot: -14, y: 0.2 } },
  floor(-2.4, -0.86),
  floor(2.2),
  false,
  [35, 0],
);
export const BATON_READY = swing(STANCE, [3.3, -5.1], -58);

/**
 * STANCE turned or shifted by `lean`, with the feet planted again. Mixing a body turn into a stance after its feet
 * were solved swings the legs with the body and sinks a shoe into the floor.
 */
export const stanceWith = (lean: Pose) => feet(mix(STANCE, lean), floor(-1.8), floor(1.8));

/** How far to lift the ankle of a shoe pitched 30 degrees onto tiptoe so its toe rests on the floor. */
const TIPTOE = 0.75;

/**
 * LUNGE turned or shifted by `lean`, front foot planted again and the back foot on tiptoe at `back`, where the
 * stretched back leg still reaches.
 */
export const lungeWith = (lean: Pose, back: number) =>
  feet(mix(LUNGE, lean), floor(back, -TIPTOE), floor(2.6), false, [30, 0]);

/** LOW turned or shifted by `lean`, with the feet planted again. */
const lowWith = (lean: Pose) => feet(mix(LOW, lean), floor(-2.4, -0.86), floor(2.2), false, [35, 0]);

/** READY turned or shifted by `lean`, with the feet planted again. */
const readyWith = (lean: Pose) => feet(mix(READY, lean), floor(-1.6), floor(1.5));

/**
 * CROUCH turned or shifted by `lean`, with the feet planted again and both knees bent forward as in his stances.
 * CROUCH bows the back knee out, so a tween from a stance flips that leg through straight and sinks the shoe.
 */
export const crouchWith = (lean: Pose) => feet(mix(CROUCH, lean), floor(-1.5), floor(1.6));

/**
 * Adds a spin to keys made with the baton held still: `spin` gives the degrees it adds on each of its keys, and
 * every key after the last of them keeps `wound`, the whole turns it leaves, so the baton carries on round instead
 * of unwinding. `continuous` would fold each half turn back the short way, so the spin goes on after it.
 */
const spun = (keys: Key[], spin: Record<number, number>, wound: number): Key[] => {
  const end = Math.max(...Object.keys(spin).map(Number));
  return keys.map((k) => {
    const deg = spin[k.frame] ?? (k.frame > end ? wound : 0);
    return k.pose && deg ? { ...k, pose: mix(k.pose, { baton: { rot: k.pose.baton!.rot! + deg } }) } : k;
  });
};

/** The opponent held by the collar at the front fist, the body turned or shifted by `lean`. */
const holdWith = (lean: Pose) =>
  hands(
    feet(mix({ body: { rot: 6 }, hip: { y: 0.45 } }, lean), floor(-1.8), floor(1.6)),
    [0.6, -5.4],
    [4.6, -7.2],
    -1,
  );
const HOLD = holdWith({});

/**
 * Upright poses for turning edge-on to the camera. Squashing a leaning body across tips one foot down through the
 * floor and lifts the other off it; squashing an upright one leaves both feet where they are.
 */
const UPRIGHT = { body: { rot: 0 } };

export const strikeKey = (
  frame: number,
  pose: Pose,
  swaps: Key['swaps'],
  extra: Omit<Key, 'frame' | 'pose' | 'swaps'> = {},
) => key(frame, pose, { ease: 'linear', swaps, ...extra });

/** His face stays clear of the arm going up beside it: he leans away from it, and the shoulder comes out with it. */
export const CLEAR = { neck: { x: -0.7, rot: -4 }, armF: { x: 0.7, y: -0.3 } };

// Jab: poke, second poke, overhead bonk ----------------------------------------------------------------------

const JAB_BACK = swing(STANCE, [2.3, -5.0], -16);
const JAB_POKE = swing(stanceWith({ body: { rot: 4, x: 0.6 } }), [4.9, -6.3], -10);
/** A short pull back under the first poke, elbow dropped, for the second poke to come up from. */
const JAB2_WIND = swing(STANCE, [3.2, -5.2], 20, -1);
const JAB2_POKE = swing(stanceWith({ body: { rot: 5, x: 0.8 } }), [4.9, -5.9], -6, -1);
const JAB3_UP = reachF(swing(stanceWith({ body: { rot: -6 }, ...CLEAR }), [3.7, -11.1], -120), [3.7, -11.1]);
const JAB3_BONK = reachF(swing(lungeWith({ body: { rot: 18, x: 0.9 } }, -2.6), [5.8, -7.8], 12), [5.8, -7.8]);

// Tilts ----------------------------------------------------------------------------------------------------

const FTILT_BACK = swing(stanceWith({ body: { rot: -4 } }), [-0.2, -6.2], -165);
const FTILT_HIT = reachF(swing(lungeWith({ body: { rot: 6 } }, -2.6), [5.2, -6.4], -8), [5.2, -6.4]);
const FTILT_FOLLOW = swing(lungeWith({ body: { rot: 12 } }, -2.2), [3.4, -6.0], 50);

const UTILT_UP = (deg: number) =>
  reachF(swing(stanceWith({ body: { rot: -6 }, ...CLEAR }), [3.8, -11.9], deg), [3.8, -11.9]);
const UTILT_FINISH = reachF(
  swing(stanceWith({ body: { rot: -8 }, ...CLEAR }), [3.8, -11.3], -84),
  [3.8, -11.3],
);
/** Holding the finish with the fist forward of his hat, so the baton is clear of his head as it goes behind it. */
const UTILT_REST = trail(
  reachF(swing(stanceWith({ body: { rot: -8 }, ...CLEAR }), [4.8, -10.2], -75), [4.8, -10.2]),
  true,
);
/** The twirl's blur over his head, at `size`. */
const TWIRL = (size: number) => ({ fx4: fx(3.5, -12.0, 0, size) });
/** Degrees the twirl adds to the baton on its keys: it spins counterclockwise, a half turn every two frames. */
const UTILT_SPIN: Record<number, number> = { 5: -90, 7: -270, 9: -450, 11: -630, 13: -810 };
/** Whole turns the baton keeps after the twirl, so the finishing stroke carries on round and nothing unwinds. */
const UTILT_WOUND = -1080;

const DTILT_BACK = swing(LOW, [1.0, -3.0], 166, -1);
/** Halfway round the sweep the baton points at the viewer: its bone is shortened, and `batonShort` is drawn for that. */
const DTILT_MID = mix(swing(LOW, [2.4, -2.9], 80, -1), { baton: { sx: FORESHORTENING } });
const FORESHORTENED = { ...ANGRY, ...BATON, baton: 'batonShort' };
const DTILT_HIT = swing(LOW, [3.6, -2.5], 6, -1);
const DTILT_SWEEP = trail(DTILT_HIT, true, 0.3, 0.25);

// Dash attack: the loot sack swung forward out of the run -----------------------------------------------------

/** Skidding low out of the run: back shoe on tiptoe, front heel down, both resting on the floor. */
const SLIDE = feet(
  { body: { rot: 18, x: 1.2 }, hip: { y: 1.3 }, neck: { rot: -10 } },
  floor(-2.8, -0.95),
  floor(2.8, -0.11),
  false,
  [40, -15],
);
/** SLIDE turned or shifted by `lean`, with the feet planted again. */
const slideWith = (lean: Pose) =>
  feet(mix(SLIDE, lean), floor(-2.8, -0.95), floor(2.8, -0.11), false, [40, -15]);
const DASH_WIND = aim(hands(SLIDE, [-2.6, -7.4], [2.4, -5.4]), 'sackH', 130);
/** The sack dropped down behind him, for the heave to come up from. Straight from his shoulder, it went through him. */
const DASH_LOW = aim(hands(hands(SLIDE, [-1.0, -2.6], null, -1), null, [2.4, -5.0]), 'sackH', 160);
/** SLIDE with his back shoulder thrown forward, the whole body behind the sack. */
const HEAVE = mix(SLIDE, { armB: { x: 2.3, y: 0.3 } });
const DASH_HIT = aim(
  hands(hands(reachB(HEAVE, [5.9, -5.6]), [5.9, -5.6], null, -1), null, [2.6, -4.4]),
  'sackH',
  -84,
);
const DASH_LATE = aim(
  hands(hands(reachB(HEAVE, [5.7, -5.2]), [5.7, -5.2], null, -1), null, [2.6, -4.4]),
  'sackH',
  -66,
);
/** Standing out of the slide, back foot still back, for the swing over his head. */
const RISEN = feet(STANCE, floor(-2.4), floor(1.8));
/** The arm flung forward and up, sack and all, clear of his face on its way over. */
const RAISED = mix(RISEN, { armB: { x: 2.0 } });
const DASH_UP = aim(hands(reachB(RAISED, [6.4, -9.0]), [6.4, -9.0], null, -1), 'sackH', -100);
/** The sack held up over his hat. */
const DASH_OVER = aim(
  reachB(hands(mix(RISEN, { armB: { x: 0 } }), [0.4, -13.6], null), [0.4, -13.6]),
  'sackH',
  -140,
);
/**
 * The sack come down over his head and hanging behind it from his raised back hand, clear of his head and body, so
 * it can go behind his back without jumping.
 */
const DASH_SLUNG = aim(hands(RISEN, [-4.4, -6.6], null), 'sackH', 80);

// Smashes ----------------------------------------------------------------------------------------------------

/** Coiled back over his rear foot, the baton stretched out behind him and his free hand out in front to aim. */
const FSMASH_WIND = hands(
  reachF(
    swing(
      stanceWith({ body: { rot: -13, x: -0.7 }, hip: { y: 0.75 }, neck: { rot: 9 } }),
      [-2.4, -5.7],
      -158,
    ),
    [-2.4, -5.7],
  ),
  [2.6, -5.6],
  null,
  -1,
);
/** On the way there his fist passes low across his chest, under his chin, with the baton behind his head. */
const FSMASH_PASS = swing(stanceWith({ body: { rot: -4, x: -0.3 }, hip: { y: 0.6 } }), [0.9, -4.2], -112, -1);
/** Baton straight up over the head; the back hand has let go and swings forward with the stroke. */
const FSMASH_TOP = aim(
  reachF(swing(stanceWith({ body: { rot: 2 }, ...CLEAR }), [3.6, -11.2], -90), [3.6, -11.2]),
  'armB',
  -80,
);
const FSMASH_HIT = reachF(swing(lungeWith({ body: { rot: 8, x: 1.6 } }, -1.6), [6.2, -6.9], -8), [6.2, -6.9]);
/** The stroke carries on down until the tip nearly touches the floor in front of him. */
const FSMASH_FOLLOW = reachF(
  swing(lungeWith({ body: { rot: 16, x: 1.4 } }, -2.2), [6.0, -5.0], 34),
  [6.0, -5.0],
);

/** Crouched for the spin, the baton forward and low with its tip clear of the floor. */
const USMASH_LOW = swing(crouchWith({ body: { rot: 4 } }), [2.6, -3.6], 20);
const USMASH_HAND: Pt = [4.0, -12.2];
const USMASH_UP = (deg: number) =>
  reachF(swing(stanceWith({ body: { rot: -7 }, hip: { y: 0.2 }, ...CLEAR }), USMASH_HAND, deg), USMASH_HAND);
const ROTOR = { fx4: fx(USMASH_HAND[0] - 0.6, USMASH_HAND[1] - 0.4, 0, 6.8) };
/**
 * Degrees the rotor adds to the baton on its keys: counterclockwise, 92 a frame from the moment it is up, which leaves
 * it pointing forward for the last blow to sweep up from. Faster than half a turn a frame, the eye reads a spin as
 * going backwards.
 */
const USMASH_SPIN: Record<number, number> = { 10: -92, 12: -276, 14: -460, 16: -644, 18: -828, 20: -1012 };
/** Whole turns the baton keeps after the spin, so the last blow carries on round instead of unwinding. */
const USMASH_WOUND = -1080;

const DSMASH_HIT = swing(lowWith({ body: { rot: 26 } }), [3.6, -2.2], 4, -1);
const DSMASH_WIND = swing(lowWith({ body: { rot: 10 } }), [1.4, -4.6], -40, -1);

// Aerials ----------------------------------------------------------------------------------------------------

const NAIR_POSE = swing(
  mix(AIR, { thighF: { rot: -70 }, shinF: { rot: 90 }, thighB: { rot: -40 }, shinB: { rot: 80 } }),
  [4.0, -7.4],
  0,
);
const SPIN = { fx4: fx(0, -6.4, 0, 9.4) };

const FAIR_UP = reachF(swing(mix(AIR, CLEAR), [3.8, -11.3], -125), [3.8, -11.3]);
const FAIR_HIT = reachF(swing(mix(AIR, { body: { rot: 12 } }), [5.2, -9.4], 35), [5.2, -9.4]);
const FAIR_FOLLOW = swing(mix(AIR, { body: { rot: 14 } }), [3.8, -6.0], 85);

/** Back air: Bob twists round (body mirrored) and swings behind him. */
const turned = (pose: Pose): Pose => {
  const out = mix(pose, { body: { sx: -1, x: -(pose.body?.x ?? 0), rot: -(pose.body?.rot ?? 0) } });
  for (const bone of ['fx1', 'fx2', 'fx3', 'fx4', 'fxS']) {
    const p = pose[bone];
    if (p) out[bone] = { ...p, x: -(p.x ?? 0), rot: -(p.rot ?? 0), sx: -(p.sx ?? 1) };
  }
  return out;
};
const BAIR_WIND = swing(AIR, [-0.6, -8.0], -160);
const BAIR_HIT = reachF(swing(mix(AIR, { body: { rot: 8 } }), [4.6, -7.6], 0), [4.6, -7.6]);

const UAIR_FRONT = reachF(swing(mix(AIR, CLEAR), [4.2, -8.2], -20), [4.2, -8.2]);
const UAIR_TOP = (deg: number) =>
  reachF(swing(mix(AIR, { body: { rot: -6 }, ...CLEAR }), [3.9, -11.5], deg), [3.9, -11.5]);

const DAIR_TUCK = mix(TUCK, { hip: { y: -1.0 }, thighF: { rot: -110 }, thighB: { rot: -85 } });
/** His back shoulder thrown forward under the sack's weight. */
const DAIR_HEAVE = mix(DAIR_TUCK, { armB: { x: 2.0 } });
/** The sack brought up in front of him, then heaved over his hat. */
const DAIR_LIFT = aim(
  hands(hands(reachB(DAIR_HEAVE, [5.6, -8.2]), [5.6, -8.2], null, -1), null, [1.6, -5.4]),
  'sackH',
  -28,
);
const DAIR_UP = aim(
  reachB(hands(mix(DAIR_TUCK, { body: { rot: -8 } }), [0.4, -14.6], [2.2, -6.0]), [0.4, -14.6]),
  'sackH',
  -84,
);
/** Pitched down after the sack, his legs left behind. */
const DAIR_FALL = mix(AIR, {
  body: { rot: 20, y: 1.0 },
  hip: { y: -1.0 },
  neck: { rot: -14 },
  thighF: { rot: -34 },
  shinF: { rot: 96 },
  thighB: { rot: 26 },
  shinB: { rot: 74 },
});
/**
 * The sack slammed down under him with his shoulder behind it, clear of his body, so it can come in front of him for
 * the hit without jumping across it. Held at his belly, it covered his body on both sides of the swap.
 */
const DAIR_HIT = aim(
  reachB(hands(mix(DAIR_FALL, { armB: { x: 2.2, y: 0.6 } }), [2.2, -0.9], [4.6, -6.2], -1), [2.2, -0.9]),
  'sackH',
  90,
);

/** The baton held up beside his cap over a foe he has turned round to. */
const BONK_UP = (deg: number) =>
  reachF(swing(stanceWith({ body: { rot: -5 }, ...CLEAR }), [3.6, -11.2], deg), [3.6, -11.2]);

// Grabs and throws --------------------------------------------------------------------------------------------

const reachBoth = (pose: Pose, f: Pt, b: Pt): Pose => {
  const [sx, sy] = pointOf(rig, pose, 'armB');
  const k = Math.max(1, Math.hypot(b[0] - sx, b[1] - sy) / 2.68);
  return hands(reachF(mix(pose, { armB: { sy: k }, foreB: { sy: k } }), f), b, f, -1);
};

/** Both fists drawn back to his shoulders for the grab. */
const GRAB_WIND = hands(stanceWith({ body: { rot: -4 } }), [0.0, -7.2], [1.6, -7.6]);
const GRAB_REACH = reachBoth(lungeWith({ body: { rot: 16 } }, -2.6), [6.0, -7.4], [5.2, -6.8]);
const PIVOT_REACH = reachBoth(lungeWith({ body: { rot: 18, x: 1.4 } }, -2.2), [6.8, -7.4], [6.2, -6.8]);
const FTHROW = reachBoth(lungeWith({ body: { rot: 18, x: 1.4 } }, -2.2), [6.2, -7.8], [5.6, -6.4]);
/** Standing tall under the throw, his body stretched 4% upwards. */
const UTHROW_REACH = stanceWith({ body: { rot: -6, sy: 1.04 } });

// Specials ---------------------------------------------------------------------------------------------------

const HOOK_DIR = -66;
/** The hook `dist` out from his fist towards `dir`, on its rope. */
const hookAt = (pose: Pose, dist: number, dir = HOOK_DIR): Pose => {
  const [hx, hy] = pointOf(rig, pose, 'handF', 0, 0.6);
  const r = (dir * Math.PI) / 180;
  const tip: Pt = [hx + Math.cos(r) * dist, hy + Math.sin(r) * dist];
  return mix(pose, {
    fx1: fx(tip[0], tip[1], dir),
    fx2: fx(hx, hy, dir, Math.max(0.01, dist - 0.8), 1),
  });
};
/** The rope comes out of his fist, not over it. */
const HAND_OVER_ROPE = { ...FRONT_ARM_OVER_HEAD, handF: rig.slots.findIndex((s) => s.name === 'fx2') + 0.5 };
const HOOK_THROW = reachF(
  hands(mix(AIR, { body: { rot: -10 }, ...CLEAR }), [-1.0, -6.0], [4.2, -10.6]),
  [4.2, -10.6],
);
/** Winding up for the throw: the hook in his fist, low behind his front hip. */
const HOOK_LOW = (lean: number, hand: Pt) => hands(mix(AIR, { body: { rot: lean } }), [-1.0, -6.0], hand, -1);
const HOOK_BACK = HOOK_LOW(8, [-1.6, -5.0]);
/** The throw `t` of the way from there to its release, his arm pointing `upper` and `fore`. */
const HOOK_SWING = (t: number, upper: number, fore: number) =>
  armTo(between(HOOK_BACK, HOOK_THROW, t), upper, fore);
const ZIP = reachF(
  hands(
    mix(AIR, { body: { rot: -22, sy: 1.06 }, thighF: { rot: 10 }, thighB: { rot: 20 }, ...CLEAR }),
    [-1.6, -6.6],
    [3.6, -11.6],
  ),
  [3.6, -11.6],
);

/** Baton Twirl Rush: the fist out in front of his chest, high enough that the spinning baton clears the floor. */
const RUSH_HAND: Pt = [5.6, -7.4];
const TWIRL_POSE = (deg: number) =>
  reachF(
    swing(
      feet(
        { body: { rot: 8, x: 1.0 }, hip: { y: 0.6 }, neck: { rot: -6 } },
        floor(-2.6, -0.86),
        floor(2.4),
        false,
        [35, 0],
      ),
      RUSH_HAND,
      deg,
    ),
    RUSH_HAND,
  );
/** The twirl's blur over the fist. */
const RUSH_BLUR = { fx4: fx(RUSH_HAND[0], RUSH_HAND[1], 0, 6.4) };
/**
 * Degrees the twirl adds to the baton on its keys: clockwise, 80 a frame while it hits, slowing to 50 a frame
 * after its last hit (21-22).
 */
const RUSH_SPIN: Record<number, number> = { 8: 240, 11: 480, 14: 720, 17: 960, 20: 1200, 22: 1300 };
/** Whole turns the baton keeps after the twirl, so it carries on round into the bonk instead of unwinding. */
const RUSH_WOUND = 1440;
/** Up behind his head for the bonk, 118 degrees short of it: the bonk lands on the next frame. */
const RUSH_UP = reachF(swing(stanceWith({ body: { rot: -6 }, ...CLEAR }), [3.9, -11.0], -100), [3.9, -11.0]);

/**
 * The ledge attack's low baton sweep once Bob is up on the stage, from frame `from` (`clips.ts` draws the climb
 * before it). The engine's ledge attack has no hitbox yet; the swing lands on frame 22, its last intangible frame.
 */
export const ledgeSweep = (from: number, start: Pose = swing(LOW, [2.2, -3.6], -30, -1)): Key[] => [
  key(from, aim(start, 'baton', -30), { ease: 'out', swaps: { ...ANGRY, ...BATON } }),
  // Held back until the sweep: tweened over three frames, the baton would swing down through the floor.
  key(18, DTILT_BACK, { ease: 'step' }),
  key(21, DTILT_MID, { ease: 'step', swaps: FORESHORTENED }),
  strikeKey(22, DTILT_SWEEP, { ...SHOUT, ...BATON, smear: 'smear90' }),
  key(25, DTILT_SWEEP, { ease: 'out' }),
  key(31, swing(LOW, [3.0, -2.8], 22, -1), { ease: 'inOut', swaps: { ...ANGRY, ...BATON } }),
  // The baton is put away on the last frame; aimed up, it rises with the fist instead of dipping into the floor.
  key(55, aim(READY, 'baton', -60), { swaps: EMPTY_HANDED }),
];

/** How long a smash can be held (SMASH_CHARGE_FRAMES in src/sim/actions/charge.ts). */
const HELD = 60;

/**
 * A smash held at `pose`, frame for frame on the charge: he sinks his head into his shoulders and winds back a little
 * further, and shakes harder the longer he holds it. Only what is above his hips moves, so his feet stay planted.
 */
function held(pose: Pose, back: number, swaps: Record<string, string | null>, z?: Key['z']): AnimClip {
  const add = (bone: string, by: { x?: number; y?: number; rot?: number }) => {
    const p = pose[bone] ?? {};
    return {
      [bone]: { x: (p.x ?? 0) + (by.x ?? 0), y: (p.y ?? 0) + (by.y ?? 0), rot: (p.rot ?? 0) + (by.rot ?? 0) },
    };
  };
  return {
    length: HELD,
    swaps,
    keys: Array.from({ length: HELD / 2 + 1 }, (_, i) => {
      const t = i / (HELD / 2);
      const shake = (i % 2 ? 1 : -1) * (i ? 0.25 + t * 0.75 : 0);
      const wound = Math.min(1, i / 8);
      return key(
        2 * i,
        mix(
          pose,
          add('torso', { rot: back * wound + shake * 1.1 }),
          add('neck', { y: 0.24 * wound, rot: -back * wound - shake * 1.5 }),
          add('armF', { rot: shake * 1.4 }),
          add('baton', { rot: -shake * 3 }),
        ),
        { ease: 'linear', ...(!i && z && { z }) },
      );
    }),
  };
}

export const attacks: Record<string, AnimClip> = {
  fsmashCharge: held(FSMASH_WIND, -4, { ...ANGRY, ...BATON, handB: 'fist' }),
  usmashCharge: held(USMASH_LOW, 4, { ...ANGRY, ...BATON }, FRONT_ARM_OVER_HEAD),
  dsmashCharge: held(DSMASH_WIND, -3, { ...ANGRY, ...BATON }),
  jab: {
    length: 19,
    active: [[4, 5]],
    swaps: { ...ANGRY, ...BATON },
    keys: continuous(
      [
        key(0, BATON_READY, { ease: 'out' }),
        key(2, JAB_BACK, { ease: 'in' }),
        strikeKey(4, poke(JAB_POKE), { ...SHOUT, ...BATON, smear: 'poke' }),
        key(5, poke(JAB_POKE), { ease: 'inOut' }),
        key(10, swing(STANCE, [2.8, -6.8], -20), { ease: 'inOut', swaps: { ...ANGRY, ...BATON } }),
        key(19, BATON_READY),
      ],
      { onScreen: true },
    ),
  },
  jab2: {
    length: 19,
    active: [[3, 4]],
    swaps: { ...ANGRY, ...BATON },
    keys: continuous(
      [
        key(0, JAB_POKE, { ease: 'out' }),
        key(1, JAB2_WIND, { ease: 'in' }),
        strikeKey(3, poke(JAB2_POKE), { ...SHOUT, ...BATON, smear: 'poke' }),
        key(4, poke(JAB2_POKE), { ease: 'inOut' }),
        key(9, swing(STANCE, [2.8, -6.2], 20, -1), { ease: 'inOut', swaps: { ...ANGRY, ...BATON } }),
        key(19, BATON_READY),
      ],
      { onScreen: true },
    ),
  },
  jab3: {
    length: 32,
    active: [[6, 7]],
    swaps: { ...ANGRY, ...BATON },
    keys: continuous(
      [
        key(0, JAB2_POKE, { ease: 'out', z: FRONT_ARM_OVER_HEAD }),
        key(4, JAB3_UP, { ease: 'in' }),
        strikeKey(6, trail(JAB3_BONK), { ...SHOUT, ...BATON, smear: 'smear90' }),
        key(7, trail(JAB3_BONK), { ease: 'out' }),
        // Follow through low and forward, clear of his head.
        key(11, swing(lungeWith({ body: { rot: 20, x: 0.9 } }, -2.6), [5.2, -5.0], 30), {
          ease: 'inOut',
          swaps: { ...ANGRY, ...BATON },
        }),
        key(32, BATON_READY),
      ],
      { onScreen: true },
    ),
  },
  ftilt: {
    length: 29,
    active: [[6, 8]],
    swaps: { ...ANGRY, ...BATON },
    keys: continuous(
      [
        key(0, BATON_READY, { ease: 'linear' }),
        key(4, FTILT_BACK, { ease: 'in' }),
        strikeKey(6, trail(FTILT_HIT), { ...SHOUT, ...BATON, smear: 'smear90' }),
        key(8, trail(FTILT_HIT), { ease: 'out' }),
        key(13, FTILT_FOLLOW, { ease: 'inOut', swaps: { ...ANGRY, ...BATON } }),
        key(29, BATON_READY),
      ],
      { onScreen: true },
    ),
  },
  utilt: {
    length: 33,
    active: [
      [6, 7],
      [9, 10],
      [12, 13],
      [15, 17],
    ],
    swaps: { ...ANGRY, ...BATON },
    keys: spun(
      continuous(
        [
          key(0, BATON_READY, { ease: 'linear', z: FRONT_ARM_OVER_HEAD }),
          key(4, mix(UTILT_UP(-180), TWIRL(5.6)), {
            ease: 'linear',
            swaps: { ...SHOUT, ...BATON, fxBack: 'twirlBack' },
          }),
          ...[5, 7, 9, 11, 13].map((f) => key(f, mix(UTILT_UP(-180), TWIRL(5.6)), { ease: 'linear' })),
          strikeKey(15, trail(UTILT_FINISH, true), { ...SHOUT, ...BATON, smear: 'smear90' }),
          key(17, trail(UTILT_FINISH, true), { ease: 'out' }),
          key(21, UTILT_REST, { ease: 'inOut', swaps: { ...ANGRY, ...BATON }, z: {} }),
          key(33, BATON_READY),
        ],
        { onScreen: true },
      ),
      UTILT_SPIN,
      UTILT_WOUND,
    ),
  },
  dtilt: {
    length: 23,
    active: [[6, 7]],
    swaps: { ...ANGRY, ...BATON },
    keys: continuous(
      [
        key(0, BATON_READY, { ease: 'inOut' }),
        key(4, DTILT_BACK, { ease: 'step' }),
        key(5, DTILT_MID, { ease: 'step', swaps: FORESHORTENED }),
        strikeKey(6, DTILT_SWEEP, { ...SHOUT, ...BATON, smear: 'smear90' }),
        key(7, DTILT_SWEEP, { ease: 'out' }),
        key(11, swing(LOW, [3.0, -2.8], 22, -1), { ease: 'inOut', swaps: { ...ANGRY, ...BATON } }),
        key(23, BATON_READY),
      ],
      { onScreen: true },
    ),
  },
  dashAttack: {
    length: 39,
    active: [
      [9, 12],
      [13, 20],
    ],
    swaps: { ...ANGRY, ...SACK },
    keys: continuous(
      [
        key(0, DASH_WIND, { ease: 'out' }),
        key(6, aim(DASH_WIND, 'sackH', 150), { ease: 'linear' }),
        key(8, DASH_LOW, { ease: 'linear' }),
        strikeKey(9, DASH_HIT, { ...SHOUT, ...SACK }, { z: { ...BACK_ARM_IN_FRONT, ...SACK_IN_FRONT } }),
        key(12, DASH_HIT, { ease: 'linear' }),
        key(20, DASH_LATE, { ease: 'inOut', swaps: { ...GRIN, ...SACK } }),
        key(22, DASH_UP, { ease: 'linear' }),
        key(24, DASH_OVER, { ease: 'inOut' }),
        key(28, DASH_SLUNG, { ease: 'inOut', z: {} }),
        key(39, aim(READY, 'sackH', 130), { swaps: EMPTY_HANDED }),
      ],
      { onScreen: true },
    ),
  },
  fsmash: {
    length: 49,
    active: [[13, 15]],
    swaps: { ...ANGRY, ...BATON, handB: 'fist' },
    keys: continuous([
      // The baton goes back over his shoulder and comes up again behind his head, so his face shows all the way.
      key(0, BATON_READY, { ease: 'linear' }),
      key(4, FSMASH_PASS, { ease: 'out' }),
      key(8, FSMASH_WIND, { ease: 'inOut' }),
      key(9, FSMASH_WIND, { ease: 'in' }),
      key(11, FSMASH_TOP, { ease: 'linear', swaps: { ...SHOUT, ...BATON, handB: 'fist' } }),
      strikeKey(13, trail(FSMASH_HIT, false, 0.6), { ...SHOUT, ...BATON, handB: 'fist', smear: 'smear150' }),
      key(15, trail(FSMASH_HIT, false, 0.6), { ease: 'out' }),
      key(21, FSMASH_FOLLOW, { ease: 'inOut', swaps: { ...ANGRY, ...BATON, handB: 'fist' } }),
      key(49, BATON_READY),
    ]),
  },
  usmash: floorContact(
    {
      length: 51,
      active: [
        [10, 11],
        [13, 14],
        [16, 17],
        [19, 20],
        [23, 25],
      ],
      swaps: { ...ANGRY, ...BATON },
      keys: spun(
        continuous(
          [
            // The baton goes up in front of his face, so it is over his head from the start.
            key(0, BATON_READY, { ease: 'out', z: FRONT_ARM_OVER_HEAD }),
            key(6, USMASH_LOW, { ease: 'in' }),
            // Up round the side of his face, not across it.
            key(8, swing(stanceWith({ body: { rot: -2 }, hip: { y: 0.4 }, ...CLEAR }), [4.8, -6.6], -30), {
              ease: 'linear',
            }),
            // The rotor blur shows from here, so it is placed over his fist here too, not left at his feet.
            key(9, mix(USMASH_UP(-60), ROTOR), {
              ease: 'linear',
              swaps: { ...SHOUT, ...BATON, fxBack: 'twirlBack' },
            }),
            ...[10, 12, 14, 16, 18, 20].map((f) => key(f, mix(USMASH_UP(-60), ROTOR), { ease: 'linear' })),
            key(21, USMASH_UP(-10), { ease: 'in', swaps: { ...SHOUT, ...BATON } }),
            strikeKey(23, trail(USMASH_UP(-90), true), { ...SHOUT, ...BATON, smear: 'smear90' }),
            key(25, trail(USMASH_UP(-90), true), { ease: 'out' }),
            // The smear stays over his head until this key puts it away. Tweened toward its rest at his feet, it slid
            // through the floor on 26-28.
            key(30, trail(USMASH_UP(-80), true), { ease: 'inOut', swaps: { ...ANGRY, ...BATON } }),
            key(40, swing(STANCE, [3.6, -5.6], -56), { ease: 'inOut' }),
            key(51, BATON_READY),
          ],
          { onScreen: true },
        ),
        USMASH_SPIN,
        USMASH_WOUND,
      ),
    },
    false,
  ),
  dsmash: floorContact(
    {
      length: 47,
      active: [
        [7, 8],
        [15, 16],
      ],
      swaps: { ...ANGRY, ...BATON },
      keys: continuous(
        [
          key(0, BATON_READY, { ease: 'out' }),
          key(4, DSMASH_WIND, { ease: 'in' }),
          strikeKey(7, trail(DSMASH_HIT), { ...SHOUT, ...BATON, smear: 'smear90' }),
          key(8, trail(DSMASH_HIT), { ease: 'inOut' }),
          // Evenly round the turn, winding only halfway back: measured on screen through the flip, the eased arm
          // swung 67 degrees in one frame into the full wind-up and 128 out of it.
          key(10, DSMASH_HIT, { ease: 'linear', swaps: { ...ANGRY, ...BATON } }),
          key(13, mix(between(DSMASH_HIT, DSMASH_WIND, 0.5), { body: { sx: -0.2 } }), { ease: 'linear' }),
          strikeKey(15, turned(trail(DSMASH_HIT)), { ...SHOUT, ...BATON, smear: 'smear90' }),
          key(16, turned(trail(DSMASH_HIT)), { ease: 'inOut' }),
          key(20, turned(DSMASH_HIT), { ease: 'inOut', swaps: { ...ANGRY, ...BATON } }),
          key(30, mix(BATON_READY, { body: { sx: -0.2 } }), { ease: 'out' }),
          key(36, BATON_READY),
          key(47, BATON_READY),
        ],
        { onScreen: true },
      ),
    },
    false,
  ),
  getupAttack: floorContact(
    {
      length: 45,
      active: [
        [17, 18],
        [25, 26],
      ],
      swaps: { ...HURT, ...BATON },
      keys: continuous(
        [
          // From the pose he lies in when down, baton in hand.
          key(0, aim(DOWN, 'baton', -45), { ease: 'out' }),
          key(10, DSMASH_WIND, { ease: 'in', swaps: { ...ANGRY, ...BATON } }),
          strikeKey(17, trail(swing(LOW, [4.0, -3.2], 10, -1)), { ...SHOUT, ...BATON, smear: 'smear90' }),
          // Evenly into the turn: eased, the forearm would swing 96 degrees in one frame.
          key(18, trail(swing(LOW, [4.0, -3.2], 10, -1)), { ease: 'linear' }),
          // Evenly out of the turn: eased, the forearm swung 73 degrees in its first frame, measured on screen.
          key(21, mix(DSMASH_WIND, { body: { sx: -0.2 } }), {
            ease: 'linear',
            swaps: { ...ANGRY, ...BATON },
          }),
          strikeKey(25, turned(trail(swing(LOW, [4.0, -3.2], 10, -1))), {
            ...SHOUT,
            ...BATON,
            smear: 'smear90',
          }),
          key(26, turned(trail(swing(LOW, [4.0, -3.2], 10, -1))), { ease: 'inOut' }),
          key(32, turned(BATON_READY), { ease: 'inOut', swaps: { ...ANGRY, ...BATON } }),
          key(38, mix(BATON_READY, { body: { sx: -0.2 } }), { ease: 'out' }),
          key(45, BATON_READY, { swaps: EMPTY_HANDED }),
        ],
        { onScreen: true },
      ),
    },
    false,
  ),
  nair: {
    length: 39,
    active: [
      [5, 8],
      [9, 22],
    ],
    swaps: { ...ANGRY, ...BATON },
    keys: [
      key(0, swing(AIR, [2.4, -6.2], -60), { ease: 'in' }),
      key(4, mix(NAIR_POSE, SPIN), { ease: 'linear', swaps: { ...SHOUT, ...BATON, fxBack: 'twirl' } }),
      key(5, mix(NAIR_POSE, SPIN), { ease: 'linear' }),
      key(9, mix(NAIR_POSE, SPIN, { body: { rot: 360 } }), { ease: 'linear' }),
      key(15, mix(NAIR_POSE, SPIN, { body: { rot: 720 } }), { ease: 'linear' }),
      key(22, mix(NAIR_POSE, SPIN, { body: { rot: 1080 } }), { ease: 'out', swaps: { ...ANGRY, ...BATON } }),
      key(23, undefined, { swaps: { ...ANGRY, ...BATON, fxBack: null } }),
      key(30, mix(swing(AIR, [2.6, -6.4], -40), { body: { rot: 1080 } }), { ease: 'inOut' }),
      key(39, mix(AIR, { body: { rot: 1080 } }), { swaps: EMPTY_HANDED }),
    ],
  },
  fair: {
    length: 35,
    active: [[7, 9]],
    swaps: { ...ANGRY, ...BATON },
    keys: continuous(
      [
        // Evenly into the wind-up: eased, the forearm would turn 62 degrees in the first frame.
        key(0, swing(AIR, [3.0, -5.7], -50), { ease: 'linear', z: FRONT_ARM_OVER_HEAD }),
        key(4, FAIR_UP, { ease: 'in' }),
        strikeKey(7, trail(FAIR_HIT), { ...SHOUT, ...BATON, smear: 'smear90' }),
        key(9, trail(FAIR_HIT), { ease: 'out' }),
        key(14, FAIR_FOLLOW, { ease: 'inOut', swaps: { ...ANGRY, ...BATON } }),
        // Back under his head once the baton is put away.
        key(35, AIR, { swaps: EMPTY_HANDED, z: {} }),
      ],
      { onScreen: true },
    ),
  },
  bair: {
    length: 37,
    active: [[9, 11]],
    swaps: { ...ANGRY, ...BATON },
    keys: continuous(
      [
        // Evenly into the wind-up: eased, the forearm would turn 63 degrees in the first frame.
        key(0, swing(AIR, [2.4, -6.4], -50), { ease: 'linear' }),
        key(5, turned(BAIR_WIND), { ease: 'in' }),
        strikeKey(9, turned(trail(BAIR_HIT)), { ...SHOUT, ...BATON, smear: 'smear90' }),
        key(11, turned(trail(BAIR_HIT)), { ease: 'out' }),
        key(17, turned(swing(AIR, [3.4, -6.4], 40)), { ease: 'inOut', swaps: { ...ANGRY, ...BATON } }),
        key(26, mix(AIR, { body: { sx: -0.2 } }), { ease: 'out' }),
        key(37, AIR, { swaps: EMPTY_HANDED }),
      ],
      { onScreen: true },
    ),
  },
  uair: {
    length: 33,
    active: [[6, 9]],
    swaps: { ...ANGRY, ...BATON },
    keys: continuous(
      [
        key(0, swing(AIR, [3.0, -5.7], -40), { ease: 'linear', z: FRONT_ARM_OVER_HEAD }),
        key(3, UAIR_FRONT, { ease: 'in' }),
        strikeKey(6, trail(UAIR_TOP(-106), true), { ...SHOUT, ...BATON, smear: 'smear90' }),
        key(9, trail(UAIR_TOP(-118), true), { ease: 'out' }),
        key(14, UAIR_TOP(-150), { ease: 'inOut', swaps: { ...ANGRY, ...BATON } }),
        key(22, swing(AIR, [4.0, -7.2], -70), { ease: 'inOut' }),
        // Back under his head at the end: the baton covers it until frame 28.
        key(33, AIR, { swaps: EMPTY_HANDED, z: {} }),
      ],
      { onScreen: true },
    ),
  },
  dair: {
    length: 49,
    active: [
      [14, 16],
      [17, 22],
    ],
    swaps: { ...ANGRY, ...SACK, handF: 'fist' },
    keys: continuous(
      [
        // The sack is in front of him from the start, so it never has to jump across him.
        key(0, aim(reachB(hands(AIR, [2.8, -4.8], [1.6, -5.4]), [2.8, -4.8]), 'sackH', 62), {
          ease: 'linear',
          z: { ...BACK_ARM_IN_FRONT, ...SACK_IN_FRONT },
        }),
        key(4, DAIR_LIFT, { ease: 'linear' }),
        key(8, DAIR_UP, { ease: 'inOut' }),
        key(11, DAIR_UP, { ease: 'in' }),
        strikeKey(14, DAIR_HIT, { ...SHOUT, ...SACK, handF: 'fist' }),
        key(16, DAIR_HIT, { ease: 'linear' }),
        key(22, aim(DAIR_HIT, 'sackH', 8), { ease: 'inOut', swaps: { ...GRIN, ...SACK, handF: 'fist' } }),
        // Brought back up in front of him, hanging below his chin: at his chest, it covered his face.
        key(34, aim(hands(AIR, [0.8, -4.6], [2.0, -6.4]), 'sackH', 70), { ease: 'inOut' }),
        // Back behind him at the end, where the sack is clear of his body.
        key(49, AIR, { swaps: EMPTY_HANDED, z: {} }),
      ],
      { onScreen: true },
    ),
  },
  grab: floorContact(
    {
      length: 35,
      active: [[7, 8]],
      swaps: SIDE,
      keys: continuous(
        [
          // Evenly into the wind-up: eased, the forearms would fold 73 degrees in one frame.
          key(0, READY, { ease: 'linear' }),
          key(4, GRAB_WIND, { ease: 'in' }),
          strikeKey(7, GRAB_REACH, ANGRY),
          key(8, GRAB_REACH, { ease: 'inOut' }),
          key(16, hands(STANCE, [1.0, -6.4], [3.0, -6.8]), { ease: 'inOut', swaps: SIDE }),
          key(35, READY),
        ],
        { onScreen: true },
      ),
    },
    false,
  ),
  dashGrab: floorContact(
    {
      length: 43,
      active: [[10, 11]],
      swaps: SIDE,
      keys: continuous(
        [
          key(0, readyWith({ body: { rot: 12 } }), { ease: 'out' }),
          key(6, hands(slideWith({ body: { rot: 4 } }), [0.0, -7.2], [1.6, -7.6]), { ease: 'in' }),
          strikeKey(10, reachBoth(slideWith({ body: { rot: 22, x: 1.6 } }), [6.6, -7.4], [6.0, -6.8]), ANGRY),
          key(11, reachBoth(slideWith({ body: { rot: 22, x: 1.6 } }), [6.6, -7.4], [6.0, -6.8]), {
            ease: 'inOut',
          }),
          key(20, hands(STANCE, [1.0, -6.4], [3.0, -6.8]), { ease: 'inOut', swaps: SIDE }),
          key(43, READY),
        ],
        { onScreen: true },
      ),
    },
    false,
  ),
  pivotGrab: floorContact(
    {
      length: 38,
      active: [[11, 12]],
      swaps: SIDE,
      keys: continuous(
        [
          // Still facing the way he was, leaning into it. He draws his fists back evenly as he turns: in the two
          // frames after the turn, they would fold 125 degrees in one.
          key(0, turned(readyWith({ body: { rot: -10 } })), { ease: 'linear' }),
          key(5, mix(hands(stanceWith(UPRIGHT), [0.0, -7.2], [1.6, -7.6]), { body: { sx: -0.15 } }), {
            ease: 'out',
            swaps: { ...SIDE, face: 'face3qWide' },
          }),
          key(7, GRAB_WIND, { ease: 'in', swaps: SIDE }),
          strikeKey(11, PIVOT_REACH, ANGRY),
          key(12, PIVOT_REACH, { ease: 'inOut' }),
          key(20, hands(STANCE, [1.0, -6.4], [3.0, -6.8]), { ease: 'inOut', swaps: SIDE }),
          key(38, READY),
        ],
        { onScreen: true },
      ),
    },
    false,
  ),
  grabHold: {
    length: 30,
    loop: true,
    swaps: { ...GRIN, handF: 'fist', handB: 'fist' },
    keys: [key(0, HOLD), key(15, mix(HOLD, { hip: { y: 0.55 }, neck: { rot: -3 } })), key(30, HOLD)],
  },
  pummel: {
    length: 6,
    active: [[1, 1]],
    swaps: { ...GRIN, handF: 'fist', handB: 'handOpen' },
    keys: [
      key(0, HOLD, { ease: 'out', z: BACK_ARM_IN_FRONT }),
      key(1, hands(HOLD, [4.4, -5.0], null, -1), { ease: 'inOut' }),
      key(3, hands(HOLD, [4.0, -4.6], null, -1), { ease: 'inOut' }),
      key(6, HOLD),
    ],
  },
  fthrow: floorContact(
    {
      length: 29,
      active: [[12, 12]],
      swaps: { ...ANGRY, handF: 'fist', handB: 'fist' },
      keys: continuous(
        [
          key(0, HOLD, { ease: 'out' }),
          key(8, hands(stanceWith({ body: { rot: -6, x: -0.4 } }), [1.6, -6.8], [2.6, -7.0], -1), {
            ease: 'in',
          }),
          strikeKey(12, FTHROW, { ...SHOUT, handF: 'handOpen', handB: 'handOpen' }),
          key(16, FTHROW, { ease: 'inOut' }),
          key(29, READY, { swaps: EMPTY_HANDED }),
        ],
        { onScreen: true },
      ),
    },
    false,
  ),
  bthrow: floorContact(
    {
      length: 43,
      active: [[22, 22]],
      swaps: { ...ANGRY, handB: 'fist', handF: 'fist' },
      keys: continuous(
        [
          key(0, HOLD, { ease: 'out' }),
          key(8, mix(holdWith(UPRIGHT), { body: { sx: 0.2 } }), { ease: 'in' }),
          key(12, turned(BONK_UP(-120)), {
            ease: 'inOut',
            swaps: { ...ANGRY, ...BATON },
            z: FRONT_ARM_OVER_HEAD,
          }),
          key(18, turned(BONK_UP(-132)), { ease: 'in' }),
          strikeKey(22, turned(trail(JAB3_BONK)), { ...SHOUT, ...BATON, smear: 'smear90' }),
          key(24, turned(trail(JAB3_BONK)), { ease: 'out' }),
          key(30, turned(swing(lungeWith({ body: { rot: 16 } }, -2.6), [5.0, -5.2], 34)), {
            ease: 'inOut',
            swaps: { ...GRIN, ...BATON },
          }),
          key(38, mix(swing(stanceWith(UPRIGHT), [2.6, -5.8], -60), { body: { sx: -0.2 } }), {
            ease: 'linear',
          }),
          // The baton is put away on the last frame; aimed up, it rises with the fist instead of dipping into the
          // floor.
          key(43, aim(READY, 'baton', -60), { swaps: EMPTY_HANDED, z: {} }),
        ],
        { onScreen: true },
      ),
    },
    false,
  ),
  uthrow: floorContact(
    {
      length: 37,
      active: [[16, 16]],
      swaps: { ...ANGRY, handF: 'fist', handB: 'fist' },
      keys: continuous(
        [
          key(0, HOLD, { ease: 'out' }),
          key(8, hands(crouchWith({ body: { rot: 4 } }), [2.6, -4.4], [3.6, -4.6], -1), { ease: 'in' }),
          strikeKey(
            16,
            reachBoth(UTHROW_REACH, [4.3, -11.8], [-3.6, -11.6]),
            { ...SHOUT, ...OPEN_HANDS },
            { z: FRONT_ARM_OVER_HEAD },
          ),
          key(20, reachBoth(UTHROW_REACH, [4.3, -12.1], [-3.6, -11.9]), { ease: 'inOut' }),
          key(28, hands(STANCE, [-3.8, -7.2], [4.2, -7.8]), {
            ease: 'inOut',
            swaps: { ...GRIN, ...OPEN_HANDS },
            z: {},
          }),
          key(37, READY, { swaps: EMPTY_HANDED }),
        ],
        { onScreen: true },
      ),
    },
    false,
  ),
  dthrow: floorContact(
    {
      length: 37,
      active: [[18, 18]],
      swaps: { ...ANGRY, handF: 'fist', handB: 'fist' },
      keys: continuous(
        [
          key(0, HOLD, { ease: 'out' }),
          key(10, reachBoth(stanceWith({ body: { rot: -4 } }), [4.7, -10.8], [-3.8, -10.2]), {
            ease: 'in',
            z: FRONT_ARM_OVER_HEAD,
          }),
          strikeKey(
            18,
            hands(lowWith({ body: { rot: 30 } }), [4.2, -1.8], [5.0, -1.6], -1),
            { ...SHOUT, ...OPEN_HANDS },
            { z: {} },
          ),
          key(22, hands(lowWith({ body: { rot: 28 } }), [4.2, -1.6], [5.0, -1.4], -1), {
            ease: 'inOut',
            swaps: { ...GRIN, ...OPEN_HANDS },
          }),
          key(37, READY, { swaps: EMPTY_HANDED }),
        ],
        { onScreen: true },
      ),
    },
    false,
  ),
  sideB: floorContact(
    {
      length: 49,
      active: [
        [8, 9],
        [11, 12],
        [14, 15],
        [17, 18],
        [20, 21],
        [25, 27],
      ],
      swaps: { ...ANGRY, ...BATON },
      keys: spun(
        continuous(
          [
            key(0, BATON_READY, { ease: 'out' }),
            key(5, mix(TWIRL_POSE(-90), RUSH_BLUR), {
              ease: 'linear',
              swaps: { ...SHOUT, ...BATON, fxBack: 'twirl' },
            }),
            ...[8, 11, 14, 17, 20].map((f) => key(f, mix(TWIRL_POSE(-90), RUSH_BLUR), { ease: 'linear' })),
            key(22, mix(TWIRL_POSE(-90), RUSH_BLUR), { ease: 'out', swaps: { ...SHOUT, ...BATON } }),
            key(24, RUSH_UP, { ease: 'in' }),
            strikeKey(25, trail(JAB3_BONK), { ...SHOUT, ...BATON, smear: 'smear90' }),
            key(27, trail(JAB3_BONK), { ease: 'out' }),
            key(34, swing(lungeWith({ body: { rot: 20, x: 0.9 } }, -2.6), [5.2, -5.2], 34), {
              ease: 'inOut',
              swaps: { ...GRIN, ...BATON },
            }),
            key(49, BATON_READY),
          ],
          { onScreen: true },
        ),
        RUSH_SPIN,
        RUSH_WOUND,
      ),
    },
    false,
  ),
  upB: {
    length: 45,
    active: [
      [10, 11],
      [12, 13],
    ],
    swaps: { ...ANGRY, handF: 'fist', fx1: 'hook' },
    keys: continuous(
      [
        key(0, hookAt(HOOK_LOW(6, [-0.6, -4.6]), 0.8, 110), { ease: 'in' }),
        key(6, hookAt(HOOK_BACK, 0.8, 125), { ease: 'linear' }),
        // Underhand: out low in front of him with the hook in his fist, then up past his face.
        key(7, hookAt(HOOK_SWING(0.33, 120, 115), 0.8, 75), { ease: 'linear' }),
        key(8, hookAt(HOOK_SWING(0.67, 40, 8), 0.8, 5), { ease: 'linear' }),
        key(9, hookAt(HOOK_THROW, 1.2), {
          ease: 'linear',
          swaps: { ...SHOUT, handF: 'handOpen', fx1: 'hook', fx2: 'rope' },
          z: HAND_OVER_ROPE,
        }),
        key(12, hookAt(HOOK_THROW, 14), { ease: 'linear' }),
        key(14, hookAt(HOOK_THROW, 20), { ease: 'out' }),
        key(16, hookAt(ZIP, 20), { ease: 'in', swaps: { ...GRIN, handF: 'fist', fx1: 'hook', fx2: 'rope' } }),
        key(30, hookAt(ZIP, 2.5), { ease: 'out' }),
        key(32, undefined, { swaps: { ...EMPTY_HANDED, fx1: null }, z: {} }),
        key(45, mix(AIR, { body: { rot: 0 } })),
      ],
      { onScreen: true },
    ),
  },
};
