import type { Pose } from '../../../render/rig/author';
import type { AnimClip, Key } from '../../../render/rig/types';
import { LEDGE_ATTACK, LEDGE_CLIMB, LEDGE_JUMP, LEDGE_ROLL } from '../../../sim/constants';
import { stats } from '../stats';
import { AIR_READY, HIT, star, trail } from './attacks';
import {
  BACK_ARM_OVER_HEAD,
  BACK_LEG_IN_FRONT,
  CROUCH,
  FISTS,
  GRIT,
  GUARD,
  HEAD_IN_FRONT,
  PALM_B,
  PALM_F,
  RISE,
  SHOUT,
  SMIRK,
  STANCE,
  TUCK,
  feet,
  fist,
  grounded,
  hands,
  key,
  leg,
  mix,
  onFloor,
  shortTurns,
  soles,
  stanceWith,
  stepping,
  tuck,
  type Pt,
} from './poses';

/**
 * Where the hands hold the ledge (rig space): the ledge's top corner while hanging. It matches the engine's hang
 * position, feet width / 2 + 0.5 out from the corner and 0.85 x height below it (src/sim/movement.ts hangPos).
 */
export const LEDGE_GRIP: [number, number] = [5.0, -14.45];
const [GX, GY] = LEDGE_GRIP;

/**
 * Hanging: both arms up over the lip with the fists on the grip, his shoulders pulled in under his jaw, the body
 * slumped against the wall and the boots dangling. `extra` bends it, for the catch and the sway.
 */
function hang(extra: Pose = {}): Pose {
  return hands(
    mix(
      {
        body: { x: -0.5, y: -0.2 },
        neck: { rot: 5 },
        armF: { x: 6.4, y: -1.0, sy: 1.05 },
        armB: { x: 1.1, y: 0.4, sy: 1.2 },
      },
      extra,
    ),
    [GX, GY],
    [GX - 0.3, GY - 0.1],
    1,
    1,
  );
}

/** Boots dangling: the near one hangs lower and back, the far knee a little forward. */
function dangling(extra: Pose = {}): Pose {
  return soles(
    hang(mix({ thighF: { rot: 12 }, shinF: { rot: 26 }, thighB: { rot: -16 }, shinB: { rot: 34 } }, extra)),
    22,
    44,
  );
}

const HANG = dangling();
/** The hang on the breath: the shoulders sink and the head tips back. */
const HANG_SAG = dangling({
  body: { x: -0.7, y: 0.1 },
  neck: { rot: 9 },
  thighF: { rot: 17 },
  shinF: { rot: 18 },
  thighB: { rot: -10 },
});

/** A ledge getup's path (src/sim/actions/ledge.ts): it slides him `distance` past the corner by frame `moveEnd`. */
interface Getup {
  moveEnd: number;
  distance: number;
}
const CLIMB: Getup = { moveEnd: LEDGE_CLIMB.moveEnd, distance: stats.width / 2 + 2 };
const ROLL: Getup = { moveEnd: LEDGE_ROLL.moveEnd, distance: LEDGE_ROLL.distance };
const ATTACK: Getup = { moveEnd: LEDGE_ATTACK.moveEnd, distance: stats.width / 2 + 2 };

/**
 * Where the ledge corner is in rig space `f` frames into a getup. The engine slides him from the hang position
 * along a smoothstep and lifts him to the floor's height by 1/1.6 of the way, so the corner sinks towards his feet
 * and passes behind him.
 */
function corner({ moveEnd, distance }: Getup, f: number): Pt {
  const t = Math.min(1, f / moveEnd);
  const u = t * t * (3 - 2 * t);
  return [GX - (GX + distance) * u, GY * (1 - Math.min(1, 1.6 * u))];
}

/** `pose` stood on a floor `y` units below the rig root (negative: above it), the ledge top while the engine lifts him. */
const atFloor = (pose: Pose, y: number): Pose => mix(pose, { body: { y: (pose.body?.y ?? 0) + y } });

/**
 * Pulling himself up the wall with both fists on corner `c`: `lift` 0 is the hang (`dangling`), 1 has his chest up at
 * the lip and the far knee drawn up under him, ready to plant that boot on top (`mantle`), the near leg still down the
 * wall unless `near` (0 to 1) folds it up too, for the roll. The far shoulder tucks in off the wall as he rises.
 */
function pullUp([cx, cy]: Pt, lift: number, near = 0): Pose {
  const base = mix({
    body: { x: -0.5 + cx - GX - 0.6 * lift, y: -0.2 + cy - GY - 7.5 * lift },
    neck: { rot: 5 - 12 * lift },
    armF: { x: 6.4 * (1 - 0.6 * lift), y: -1.0, sy: 1.05 },
    armB: { x: 1.1 * (1 - lift), y: 0.4, sy: 1.2 - 0.2 * lift },
    thighF: { rot: 12 + 6 * lift - 90 * near },
    shinF: { rot: 26 + 14 * lift + 60 * near },
    thighB: { rot: -16 - 74 * lift },
    shinB: { rot: 34 + 66 * lift },
  });
  // The fists close in over the lip early on, which keeps the far forearm off the wall.
  const over = Math.min(1, 4 * lift);
  const far: Pt = [cx - 0.45 * over, cy - 0.4 * over];
  const by: Pt = [cx - 0.3 - 0.3 * over, cy - 0.1 - 0.3 * over];
  return soles(hands(base, far, by, 1, 1), 22, 44);
}

/**
 * Over the lip at corner `c`: chest leaning in, palms pressed on the ledge top, the far boot planted on it and the
 * near leg still hanging down the wall.
 */
function mantle([cx, cy]: Pt): Pose {
  const base = { body: { x: cx + 0.4, y: cy + 2.5, rot: 24 }, neck: { rot: -12 } };
  const legs = leg(tuck(base, 'B', [cx + 2.6, cy - 0.55], 0), 'F', [cx - 1.3, cy + 2.4], 74);
  return hands(legs, [cx + 3.0, cy - 1.6], [cx + 1.4, cy - 1.4], 1, 1);
}

/** Up on the ledge top: crouched on both boots, the near hand still braced on his knee. */
const CROUCHED = grounded(
  hands(
    mix(feet({ hip: { y: 2.6 }, body: { rot: 16 }, neck: { y: 0.4, rot: -6 } }, [2.8, 0], [-1.8, 0]), {
      footF: { sx: -1 },
    }),
    [5.0, -5.2],
    [1.6, -3.8],
    1,
    1,
  ),
);

/** Keys on every frame from `from` to `to`, each drawing `pose(f)`. */
function each(
  from: number,
  to: number,
  pose: (f: number) => Pose,
  extra: (f: number) => Partial<Key> = () => ({}),
): Key[] {
  return Array.from({ length: to - from + 1 }, (_, i) =>
    key(from + i, pose(from + i), { ease: 'linear', ...extra(from + i) }),
  );
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Tucked on the ledge top at corner `c`'s height, turned `rot` degrees, lifted `hop` units off it and `back` units behind. */
const tuckAt = (c: Pt, rot: number, hop = 0, back = 0): Pose =>
  atFloor(grounded(mix(TUCK, { body: { rot, x: -back } })), c[1] - hop);

/** `keys` from frame `start` to `end` re-keyed by `onFloor`, for the part of a getup after the engine has him on the floor. */
function onFloorFrom(start: number, end: number, keys: Key[]): Key[] {
  const clip = onFloor({
    length: end - start,
    keys: shortTurns(keys.map((k) => ({ ...k, frame: k.frame - start }))),
  });
  return clip.keys.map((k) => ({ ...k, frame: k.frame + start }));
}

/** The ledge attack's hit (src/sim/sharedMoves.ts): the last three frames of its intangibility. */
const HIT_TO = LEDGE_ATTACK.intangible[1];
const HIT_FROM = HIT_TO - 2;

/** The ledge attack's wind-up: weight back, the far fist cocked up by his ear, the near elbow drawn back. */
const PUNCH_WIND = fist(
  fist(
    mix(feet({ body: { rot: -12, x: -0.8 }, hip: { y: 1.4 }, neck: { rot: 6 } }, [3.4, 0], [-2.6, 0]), {
      footF: { sx: -1 },
    }),
    'B',
    [4.4, -12.0],
    1.05,
  ),
  'F',
  [-3.8, -6.6],
  1,
  -1,
);
/** Coiled a little deeper, just before he lets go. */
const PUNCH_COIL = stanceWith(PUNCH_WIND, { body: { rot: -16, x: -1.2 }, hip: { y: 1.7 } });
/** The punch: a low lunge onto the front boot, the far fist driven straight out past the lip at knee height. */
const PUNCH = fist(
  fist(
    mix(feet({ body: { rot: 24, x: 2.6 }, neck: { rot: -14 }, hip: { y: 1.9 } }, [6.4, 0], [-3.0, 0]), {
      footF: { sx: -1 },
    }),
    'B',
    [12.0, -6.0],
    1.45,
  ),
  'F',
  [0.2, -7.4],
  1,
  -1,
);
const PUNCH_HIT = mix(PUNCH, { fx1: star([12.8, -6.0], 1.7), fx3: trail([4.0, -7.2], [13.0, -6.0], 2.3) });

export const ledge: Record<string, AnimClip> = {
  ledgeCatch: {
    length: 19,
    swaps: { ...GRIT, ...FISTS },
    keys: [
      key(
        0,
        dangling({
          thighF: { rot: 36 },
          shinF: { rot: 34 },
          thighB: { rot: -40 },
          shinB: { rot: 44 },
          body: { y: 0.4 },
        }),
        {
          ease: 'outBack',
          z: HEAD_IN_FRONT,
        },
      ),
      key(19, HANG),
    ],
  },

  ledgeHang: {
    length: 60,
    loop: true,
    swaps: { ...SHOUT, ...FISTS },
    keys: [key(0, HANG, { z: HEAD_IN_FRONT }), key(30, HANG_SAG), key(60, HANG)],
  },

  ledgeClimb: {
    length: LEDGE_CLIMB.faf - 1,
    swaps: { ...GRIT, ...FISTS },
    keys: shortTurns([
      key(0, HANG, { ease: 'linear', z: HEAD_IN_FRONT }),
      ...each(1, 10, (f) => pullUp(corner(CLIMB, f), 1 - (1 - f / 10) ** 2)),
      ...each(
        11,
        16,
        (f) => mantle(corner(CLIMB, f)),
        (f) => (f === 11 ? { swaps: { ...GRIT, ...PALM_F, ...PALM_B }, z: BACK_LEG_IN_FRONT } : {}),
      ),
      ...each(
        17,
        18,
        (f) => atFloor(CROUCHED, corner(CLIMB, f)[1]),
        (f) => (f === 17 ? { swaps: { ...GRIT, ...FISTS }, z: {} } : {}),
      ),
      ...onFloorFrom(19, LEDGE_CLIMB.faf - 1, [
        key(19, CROUCHED, { ease: 'inOut' }),
        key(26, mix(CROUCH, { body: { rot: 4 } }), { ease: 'inOut' }),
        key(LEDGE_CLIMB.faf - 1, STANCE, { swaps: { ...GRIT, ...GUARD } }),
      ]),
    ]),
  },

  ledgeRoll: {
    length: LEDGE_ROLL.faf - 1,
    swaps: { ...GRIT, ...FISTS },
    keys: shortTurns([
      key(0, HANG, { ease: 'linear', z: HEAD_IN_FRONT }),
      ...each(1, 6, (f) => pullUp(corner(ROLL, f), smooth(f / 6), smooth(f / 6))),
      key(7, tuckAt(corner(ROLL, 7), -60, -1.4, 3.4), { ease: 'linear', z: {} }),
      key(8, tuckAt(corner(ROLL, 8), -20, 0.8, 1.2), { ease: 'linear' }),
      ...each(9, 33, (f) => tuckAt(corner(ROLL, f), (360 * (f - 9)) / 25)),
      ...onFloorFrom(34, LEDGE_ROLL.faf - 1, [
        key(34, tuckAt([0, 0], 360), { ease: 'out' }),
        key(38, mix(CROUCHED, { body: { rot: 368 } }), { ease: 'inOut' }),
        key(LEDGE_ROLL.faf - 1, mix(STANCE, { body: { rot: 360 } }), { swaps: { ...GRIT, ...GUARD } }),
      ]),
    ]),
  },

  ledgeAttack: {
    length: LEDGE_ATTACK.faf - 1,
    active: [[HIT_FROM, HIT_TO]],
    swaps: { ...GRIT, ...FISTS },
    keys: shortTurns([
      key(0, HANG, { ease: 'linear', z: HEAD_IN_FRONT }),
      ...each(1, 5, (f) => pullUp(corner(ATTACK, f), smooth(f / 5))),
      ...each(
        6,
        10,
        (f) => mantle(corner(ATTACK, f)),
        (f) => (f === 6 ? { swaps: { ...SHOUT, ...PALM_F, ...PALM_B }, z: BACK_LEG_IN_FRONT } : {}),
      ),
      key(11, atFloor(CROUCHED, corner(ATTACK, 11)[1]), {
        ease: 'linear',
        swaps: { ...GRIT, ...FISTS },
        z: {},
      }),
      ...onFloorFrom(12, LEDGE_ATTACK.faf - 1, [
        key(12, CROUCHED, { ease: 'inOut' }),
        key(19, PUNCH_WIND, { ease: 'inOut' }),
        key(21, PUNCH_COIL, { ease: 'linear' }),
        // The far boot steps out low over the floor, so he stays down as he lunges.
        key(HIT_FROM - 2, stepping(PUNCH_COIL, PUNCH, 0.35, 'B'), { ease: 'linear' }),
        key(HIT_FROM - 1, PUNCH_HIT, { ease: 'linear', swaps: { ...HIT, ...SHOUT, ...FISTS } }),
        key(HIT_TO, PUNCH_HIT, { ease: 'out' }),
        key(HIT_TO + 1, undefined, { swaps: { ...SMIRK, ...FISTS } }),
        key(36, stanceWith(PUNCH, { body: { rot: 20, x: 2.1 } }), { ease: 'inOut' }),
        key(LEDGE_ATTACK.faf - 1, STANCE, { swaps: { ...GRIT, ...GUARD } }),
      ]),
    ]),
  },

  ledgeJump: {
    length: 20,
    swaps: { ...GRIT, ...FISTS },
    keys: shortTurns([
      key(0, HANG, { ease: 'in', z: HEAD_IN_FRONT }),
      key(
        4,
        dangling({
          body: { y: -0.2 },
          neck: { rot: -4 },
          thighF: { rot: 40 },
          shinF: { rot: 30 },
          thighB: { rot: -48 },
          shinB: { rot: 52 },
        }),
        {
          ease: 'linear',
          swaps: { ...GRIT, ...FISTS },
        },
      ),
      // He shoves off the lip into the jump clip's first drawing, which takes over after frame 6 (LEDGE_JUMP.rise).
      key(LEDGE_JUMP.rise + 1, RISE, { ease: 'out', swaps: { ...SHOUT, ...FISTS }, z: BACK_ARM_OVER_HEAD }),
      key(20, AIR_READY, { swaps: { ...GRIT, ...FISTS }, z: {} }),
    ]),
  },
};

/** Hands and the grip, for the tests and the levels. */
export const GRIP_TARGETS: [Pt, Pt] = [
  [GX, GY],
  [GX - 0.3, GY - 0.1],
];
