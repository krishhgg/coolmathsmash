import type { Pose } from '../../../render/rig/author';
import { retimeClip } from '../../../render/rig/timing';
import type { AnimClip, Key } from '../../../render/rig/types';
import { LEDGE_ATTACK, LEDGE_CLIMB } from '../../../sim/constants';
import { attacks } from './attacks';
import { finalSmash } from './finalSmash';
import { finish, type Take } from './finish';
import { lazy } from './lazy';
import {
  ANGRY,
  BLINK,
  CROUCH,
  CURLED,
  DIZZY,
  HAPPY,
  HURT,
  LOOK_DOWN,
  LOOK_UP,
  SHOCK,
  SHOUT,
  STAND,
  STRAIN,
  WINGS,
  air,
  at,
  feet,
  fx,
  headAt,
  key,
  leg,
  mix,
  tucked,
  wing,
  wingTo,
  wings,
} from './poses';
import { BODY_X, BODY_Y } from './rig';

/**
 * Where the ledge's top corner sits while hanging (rig space). It matches the engine's hang position: half the
 * width plus 0.5 out from the corner and 0.85 of the height below it. The Duck hangs with his far wing hooked over the
 * lip and his chin up beside it.
 */
export const LEDGE_GRIP: [number, number] = [4.5, -9.35];
const [GX, GY] = LEDGE_GRIP;

/**
 * How far below the floor the fighter's origin still is `frame` frames into a ledge getup: the engine lifts the
 * origin from the hang position to the floor with a smoothstep that finishes rising at 1/1.6 of `moveEnd`.
 */
function belowFloor(frame: number, moveEnd: number): number {
  const t = Math.min(1, frame / moveEnd);
  return -GY * (1 - Math.min(1, 1.6 * t * t * (3 - 2 * t)));
}

/**
 * Hanging from the corner at (hx, hy): belly flat against the wall, chin on the lip, the far wing hooked over onto the
 * floor and the near wing and feet dangling.
 */
function hang(hx: number, hy: number, extra: Pose = {}): Pose {
  let pose = mix({ body: { x: hx - 3.75 - BODY_X, y: hy + 3.9 - BODY_Y, rot: -6 } }, extra);
  pose = headAt(pose, [hx - 3.1, hy + 0.5], -10);
  pose = wingTo(wing(pose, 'F', 112, 0.95), 'B', [hx + 1.6, hy - 0.35], 0.92, 1.05);
  return air(pose, 75, 62);
}
const HANG = hang(GX, GY);

/** The hang swaying by `rot` with the feet paddling at the wall, the near foot `kick` forwards of hanging. */
function paddle(rot: number, kick: number): Pose {
  const pose = hang(GX, GY, { body: { rot: -6 + rot, sy: 1 + Math.abs(rot) * 0.008 } });
  const [bx, by] = at(pose, 'legB');
  const [hx, hy] = at(pose, 'legF');
  return leg(
    leg(pose, 'B', [bx - 0.3 - kick * 0.8, by + 2.1], 62 - kick * 30),
    'F',
    [hx + 0.1 + kick, hy + 2.2 - Math.abs(kick) * 0.3],
    48 + kick * 38,
  );
}

/** Mid pull-up `frame` frames into a getup: the wing stays on the corner, which sinks as the engine lifts him. */
function pull(frame: number, moveEnd: number, progress: number): Pose {
  return hang(GX - 1.6 * progress, -belowFloor(frame, moveEnd), { body: { rot: -6 + 16 * progress } });
}

/** A foot's path through a stride: how far ahead it lands, where it leaves the floor and how high it swings. */
interface Gait {
  front: number;
  back: number;
  up: number;
  /** The share of the stride it spends on the floor. */
  down: number;
  /** How far the toes trail as it swings. */
  trail: number;
}
/** The foot `t` (0 to 1) through its stride: x, height off the floor and toe angle. */
function stride(t: number, { front, back, up, down, trail }: Gait): [number, number, number] {
  if (t < down) {
    const s = t / down;
    const push = Math.max(0, (s - 0.62) / 0.38);
    return [front + (back - front) * s, 0.55 * push * push, -16 * Math.max(0, 1 - s * 4) + 42 * push * push];
  }
  const s = (t - down) / (1 - down);
  const x = back + (front - back) * (s * s * (3 - 2 * s));
  const height = 0.55 * (1 - s) ** 2 + up * Math.sin(Math.PI * Math.min(1, s * 1.02) ** 0.85);
  return [x, Math.max(0, height), 42 + (trail - 42) * Math.sin(Math.PI * Math.min(1, s * 1.5)) - 58 * s * s];
}

/** A walk or a run: `steps` keys round the loop, `body` giving the pose of everything but the legs at `t`. */
function gait(length: number, steps: number, how: Gait, body: (t: number) => Pose): AnimClip {
  const keys: Key[] = Array.from({ length: steps }, (_, i) => {
    const t = i / steps;
    let pose = body(t);
    for (const [side, late] of [
      ['F', 0],
      ['B', 0.5],
    ] as const) {
      const [x, lift, toe] = stride((t + late) % 1, how);
      pose = leg(pose, side, [x, -0.19 - lift], toe);
    }
    return key((i * length) / steps, pose, { ease: 'linear' });
  });
  return { length, loop: true, keys };
}

const { cos, sin, PI } = Math;
const wave = (t: number, times = 1, late = 0) => sin(2 * PI * (times * t - late));

/** Walk: a swagger. Chest out, rocking from foot to foot, fists swinging. */
const WALK: Gait = { front: 1.35, back: -1.75, up: 0.75, down: 0.56, trail: 46 };
const walkBody = (t: number): Pose =>
  wings(
    {
      body: {
        rot: -3 + 3.5 * wave(t, 1, 0.05),
        y: 0.02 - 0.2 * cos(4 * PI * (t - 0.05)),
        sy: 1 - 0.025 * cos(4 * PI * t),
      },
      head: { rot: 3 - 3 * wave(t, 1, 0.12), x: 0.12 + 0.18 * wave(t, 2, 0.1), y: 0.05 * wave(t, 2) },
    },
    [112 + 34 * wave(t, 1, 0.02), 0.86, 0.95],
    [104 - 34 * wave(t, 1, 0.02), 0.84, 0.92],
  );

/**
 * Run, after Duck Life's running training: leaning in, legs whirling under the belly in long strides, wings swept back
 * like a jet's and the head held level.
 */
const RUN: Gait = { front: 2.05, back: -2.7, up: 1.6, down: 0.36, trail: 80 };
const runBody = (t: number): Pose => {
  const bounce = cos(4 * PI * (t - 0.09));
  return wings(
    {
      body: {
        rot: 20 + 2 * wave(t),
        y: -0.38 + 0.52 * bounce,
        sx: 1.02 + 0.03 * bounce,
        sy: 0.99 - 0.045 * bounce,
      },
      head: { rot: -19 - 2 * wave(t), x: 0.55, y: 0.18 * cos(4 * PI * (t - 0.17)) },
    },
    [186 + 9 * wave(t, 2, 0.1), 1.02, 0.9],
    [198 + 9 * wave(t, 2, 0.3), 0.98, 0.85],
  );
};
const running = (t: number) => gait(1, 8, RUN, runBody).keys[Math.round(t * 8) % 8]!.pose!;

/** Rising out of a jump: stretched tall, wings thrust down, legs trailing. */
const RISE = wings(
  air({ body: { rot: 6, sx: 0.93, sy: 1.09 }, head: { rot: -14, y: -0.1 } }, 84, 72),
  [118, 1.05],
  [104, 1],
);
/** The top of a jump: round again, knees up, wings spread to hang there. */
const APEX = (() => {
  const pose = mix({ body: { rot: 2, sx: 1.02, sy: 0.99 }, head: { rot: 0 } });
  const [bx, by] = at(pose, 'legB');
  const [hx, hy] = at(pose, 'legF');
  return wings(
    leg(leg(pose, 'B', [bx + 0.35, by + 1.75], 22), 'F', [hx - 0.75, hy + 2.05], 58),
    [196, 1.06],
    [214, 1],
  );
})();
/** Falling: wings up in the wind, feet reaching down for the ground. */
const falling = (f: number, b: number, sway: number): Pose =>
  wings(
    air(
      { body: { rot: 2 + sway, sx: 0.98, sy: 1.03 }, head: { rot: 4 - sway, y: 0.06 } },
      34 + sway * 3,
      20 - sway * 3,
    ),
    [f, 1.04],
    [b, 1],
  );
const FALL = falling(214, 236, 0);

/** Flap poses in the air: front and back wing angles. */
const flap = (front: number, back: number, extra: Pose = {}, toes: [number, number] = [70, 55]) =>
  wings(air(extra, ...toes), [front, 1.18, 1.08], [back, 1.14, 1.04]);

/** Lying on his back after a knockdown, wings flung out and feet in the air. */
const lying = (kick: number, breath: number): Pose => {
  const pose: Pose = {
    base: { rot: -86, x: 3.3, y: -2.95 },
    body: { sx: 1 + breath * 0.03, sy: 1 - breath * 0.02 },
    head: { rot: -14 - breath * 3, y: 0.25, x: -0.35 },
  };
  return wings(
    leg(
      leg(pose, 'B', [1.75 + kick * 0.3, -5.5], -118 - kick * 10),
      'F',
      [1.95 - kick * 0.3, -4.7],
      -92 + kick * 12,
    ),
    [24 + kick * 4, 0.95],
    [-128, 0.9],
  );
};

/** Recoiling from a hit: bent backwards round it, wings and feet flung forwards. */
const recoil = (rot: number, reach: number): Pose => {
  const pose: Pose = {
    body: { rot, x: -0.5, sx: 0.96, sy: 1.05 },
    head: { rot: -rot * 0.2 - 14, x: -0.55, y: 0.2 },
  };
  const [bx, by] = at(pose, 'legB');
  const [hx, hy] = at(pose, 'legF');
  return wings(
    leg(leg(pose, 'B', [bx + 1.9 * reach, by + 1.5], -34), 'F', [hx + 2.1 * reach, hy + 0.7], -58),
    [34 - 16 * reach, 1.12],
    [-38 - 10 * reach, 1.05],
  );
};

/** Tumbling: spread out and spinning, the body turned `deg` about its middle. */
const tumble = (deg: number, kick: number): Pose => {
  const pose: Pose = { body: { rot: deg }, head: { rot: -16 + kick * 6 } };
  const r = (deg * PI) / 180;
  const out = (bone: string, x: number, y: number): [number, number] => {
    const [hx, hy] = at(pose, bone);
    return [hx + x * cos(r) - y * sin(r), hy + x * sin(r) + y * cos(r)];
  };
  return wings(
    leg(
      leg(pose, 'B', out('legB', 0.95 + kick * 0.5, 2.6), deg + 26),
      'F',
      out('legF', -0.55 - kick * 0.5, 2.7),
      deg + 74,
    ),
    [deg - 160 + kick * 12, 1.08],
    [deg - 34 - kick * 12, 1.14],
  );
};

/** A roll: balled up with the near wing wrapped over, the belly spun `deg` about its middle. */
const ball = (deg: number): Pose =>
  tucked({ body: { rot: deg, y: 1.35, sx: 1.03, sy: 0.99 }, wingF: { rot: -10 } }, 0.45);

/** Shield: hunkered down behind both wings, which cross in front of him. */
const guard = (push: number): Pose =>
  wings(
    feet(
      { body: { sx: 1.09, sy: 0.87, y: 0.55, x: -0.25, rot: -6 }, head: { x: -0.25, y: 0.55, rot: 12 } },
      1.0,
      -1.55,
    ),
    [2 - push, 1.08, 1.1],
    [-50 - push, 1.12, 1.08],
  );
const GUARD = guard(0);

/** Holding a grabbed fighter in his beak, wings out for balance, straining. */
const hold = (heave: number): Pose =>
  wings(
    headAt(
      feet({ body: { rot: 7 - heave * 3, y: 0.15 + heave * 0.08, sy: 0.98 - heave * 0.02 } }, 1.05, -1.7),
      [3.0 - heave * 0.12, -6.5 + heave * 0.1],
      10 + heave * 4,
    ),
    [176 + heave * 9, 1.0],
    [214 - heave * 9, 0.95],
  );

/** Held by someone: dangling by the scruff, kicking and flapping. */
const held = (kick: number): Pose => {
  const pose: Pose = { body: { rot: -10 + kick * 3 }, head: { rot: -10 - kick * 5, x: -0.2 } };
  const [bx, by] = at(pose, 'legB');
  const [hx, hy] = at(pose, 'legF');
  return wings(
    leg(
      leg(pose, 'B', [bx + 0.4 + kick * 0.9, by + 2.0], 30 - kick * 30),
      'F',
      [hx - 0.1 - kick * 0.9, hy + 2.1],
      45 + kick * 30,
    ),
    [208 + kick * 16, 1.04],
    [316 - kick * 16, 1.14],
  );
};

/** Showing off: wings curled up like a strongman's, chest pumped by `pump`. */
const flex = (pump: number): Pose =>
  wings(
    feet(
      {
        body: { rot: -9 - pump * 3, sx: 1 + pump * 0.05, sy: 1.02 + pump * 0.03, y: -0.05 },
        head: { rot: 0 - pump * 7, y: 0.1 },
      },
      1.0,
      -1.35,
      0,
      0,
    ),
    [206 + pump * 12, 1.1 + pump * 0.08, 1.05 + pump * 0.18],
    [326 - pump * 14, 1.3 + pump * 0.08, 1.05 + pump * 0.18],
  );
/** Pointing straight at whoever he is calling out. */
const callOut = (push: number): Pose =>
  wing(
    headAt(
      feet({ body: { rot: 10 + push * 4, x: 0.35 + push * 0.2 } }, 1.7, -1.7),
      [1.2 + push * 0.2, -7.75],
      -2 - push * 4,
    ),
    'F',
    -4 + push * 4,
    1.42 + push * 0.12,
  );

/** Splashes and dust he kicks up, resting on the floor: at x, `s` big. */
const splashAt = (x: number, s: number) => fx(x, -1.25 * s, s);
const puffAt = (x: number, s: number) => fx(x, -0.98 * s, s);

const takes: Record<string, Take> = {
  /** Chest out, breathing slowly, tapping a foot while he waits for someone worth his time. */
  idle: () => {
    const breathe = (k: number, extra: Pose = {}, tap = 0): Pose => {
      const pose = mix(
        {
          body: { rot: -5 + k * 0.8, sx: 1 + 0.03 * k, sy: 1 - 0.035 * k, y: 0.05 * k },
          head: { rot: 3 + k, y: 0.16 * k },
          wingF: { rot: -4 * k },
        },
        extra,
      );
      return leg(leg(pose, 'B', [0.62, -0.19], -26 * tap), 'F', [-0.95, -0.19], 0);
    };
    return [
      {
        length: 120,
        loop: true,
        keys: [
          key(0, STAND),
          key(16, breathe(-0.6)),
          key(34, breathe(1)),
          key(41, undefined, { swaps: BLINK }),
          key(45, undefined, { swaps: {} }),
          key(52, breathe(-0.3, { head: { rot: -4 } })),
          key(60, breathe(-0.7, { head: { rot: -7 } }), { ease: 'out' }),
          key(64, breathe(-0.4, { head: { rot: -7 } }, 1), { ease: 'in' }),
          key(67, breathe(-0.2, { head: { rot: -6 } })),
          key(73, breathe(0, { head: { rot: -7 } }), { ease: 'out' }),
          key(77, breathe(0.2, { head: { rot: -7 } }, 1), { ease: 'in' }),
          key(80, breathe(0.4, { head: { rot: -6 } })),
          key(92, breathe(1)),
          key(98, undefined, { swaps: BLINK }),
          key(102, undefined, { swaps: {} }),
          key(108, breathe(0.2)),
        ],
      },
      { floor: 'feet' },
    ];
  },
  walk: () => [
    { ...gait(32, 16, WALK, walkBody), swaps: CURLED },
    { floor: 'feet', wind: [1.0, 0] },
  ],
  /** Off like a shot, throwing up water from his back foot. */
  dash: () => [
    {
      length: 10,
      swaps: { ...ANGRY, ...WINGS },
      keys: [
        key(
          0,
          mix(
            wings(
              feet(
                {
                  body: { rot: 24, x: 0.2, y: 0.55, sx: 1.08, sy: 0.88 },
                  head: { rot: -20, x: 0.4, y: 0.2 },
                },
                1.5,
                -2.5,
                0,
                34,
              ),
              [160, 0.9],
              [176, 0.86],
            ),
            { fx1: splashAt(-3.0, 0.55) },
          ),
          { ease: 'out', swaps: { ...ANGRY, ...WINGS, fx1: 'fxSplash' } },
        ),
        key(3, mix(running(0.5), { body: { rot: 29, sx: 1.1, sy: 0.92 }, fx1: splashAt(-4.0, 1.0) }), {
          ease: 'linear',
        }),
        key(5, undefined, { swaps: { ...ANGRY, ...WINGS, fx1: 'fxSplashEnd' } }),
        key(6, mix(running(0.75), { body: { rot: 25 }, fx1: fx(-5.0, -1.6, 0.9) }), { ease: 'linear' }),
        key(10, mix(running(0), { fx1: fx(-6.0, -1.2, 0.35) })),
      ],
    },
    { floor: 'feet', wind: [2, 0] },
  ],
  run: () => [
    { ...gait(16, 8, RUN, runBody), swaps: { ...ANGRY, ...WINGS } },
    { floor: 'feet', wind: [2, 0] },
  ],
  /** Heels dug in, leaning back, wings thrown forwards to stop himself. */
  runBrake: () => {
    const skid = (k: number): Pose =>
      wings(
        feet(
          { body: { rot: -20 * k, x: -0.3 * k, y: 0.35 * k }, head: { rot: 16 * k, x: 0.2 * k } },
          0.62 + 1.6 * k,
          -0.95 + 1.5 * k,
          -24 * k,
          -18 * k,
        ),
        [180 - 158 * k, 1.05],
        [180 - 196 * k, 1.0],
      );
    return [
      {
        length: 14,
        swaps: { ...STRAIN, ...WINGS, fx1: 'fxPuff', fx2: 'fxPuff' },
        keys: [
          key(0, mix(skid(1), { fx1: puffAt(2.6, 0.5), fx2: puffAt(0.4, 0.35) }), { ease: 'out' }),
          key(5, mix(skid(1.08), { fx1: puffAt(3.9, 0.95), fx2: puffAt(1.2, 0.7) }), { ease: 'out' }),
          key(9, mix(skid(0.6), { fx1: puffAt(4.7, 0.6), fx2: puffAt(1.8, 0.45) })),
          key(11, undefined, { swaps: { ...WINGS, fx1: 'fxPuff', fx2: 'fxPuff' } }),
          key(12, mix(skid(0.12), { fx1: puffAt(5.0, 0.25), fx2: puffAt(2.0, 0.2) })),
          key(13, undefined, { swaps: {} }),
          key(14, STAND),
        ],
      },
      { floor: 'feet', wind: (f) => [Math.max(0, 1.6 - f * 0.16), 0] },
    ];
  },
  /** A hop round on his toes. */
  turn: () => [
    {
      length: 8,
      keys: [
        key(0, mix(STAND, { base: { sx: -1 } }), { ease: 'in' }),
        key(3, mix(CROUCH, { base: { sx: -0.45 }, body: { sy: 0.94, sx: 1, y: 0.3 } }), {
          ease: 'step',
          swaps: BLINK,
        }),
        key(4, mix(STAND, { base: { sx: 0.45 }, body: { sy: 1.05, y: -0.2 } }), { ease: 'out' }),
        key(6, mix(STAND, { base: { sx: 1 }, body: { rot: -8, sy: 1.03 } }), { swaps: {} }),
        key(8, STAND),
      ],
    },
    { floor: 'feet' },
  ],
  crouch: () => [
    {
      length: 6,
      keys: [
        key(0, STAND, { ease: 'out' }),
        key(4, mix(CROUCH, { body: { sy: 0.78, sx: 1.17, y: 1.05 } })),
        key(6, CROUCH),
      ],
    },
    { floor: 'feet' },
  ],
  jumpSquat: () => [
    {
      length: 3,
      swaps: WINGS,
      keys: [
        key(0, STAND, { ease: 'out' }),
        key(3, wings(mix(CROUCH, { body: { sy: 0.74, sx: 1.18, y: 1.2, rot: 8 } }), [212, 1.05], [228, 1])),
      ],
    },
    { floor: 'feet' },
  ],
  jump: () => [
    {
      length: 40,
      swaps: WINGS,
      keys: [
        key(0, wings(RISE, [150, 1.08], [138, 1.02]), {
          ease: 'out',
          swaps: { ...LOOK_UP, ...WINGS, fx1: 'fxSplash' },
        }),
        key(3, mix(RISE, { fx1: fx(-0.4, 3.2, 0.9) }), { ease: 'linear' }),
        key(4, undefined, { swaps: { ...LOOK_UP, ...WINGS, fx1: 'fxSplashEnd' } }),
        key(10, mix(RISE, { body: { sx: 0.97, sy: 1.05 }, fx1: fx(-0.4, 12, 0.8) })),
        key(11, undefined, { swaps: { ...LOOK_UP, ...WINGS } }),
        key(24, APEX),
        key(26, undefined, { swaps: WINGS }),
        key(40, FALL),
      ],
    },
    { loose: true, wind: (f) => [0, -2.4 + f * 0.09] },
  ],
  /** Duck Life's flying flap: two beats of both wings, throwing off feathers. */
  doubleJump: () => {
    const up = (s: number): Pose =>
      flap(
        224,
        238,
        { body: { rot: 4, sx: 1.04, sy: 0.94 }, head: { rot: -10 }, wingF: { sy: s } },
        [30, 46],
      );
    const down = (s: number): Pose =>
      flap(
        104,
        84,
        { body: { rot: 6, sx: 0.93, sy: 1.1, y: -0.2 * s }, head: { rot: -14, y: -0.1 } },
        [84, 74],
      );
    return [
      {
        length: 30,
        swaps: { ...LOOK_UP, ...WINGS },
        keys: [
          key(0, flap(196, 214, { body: { sy: 0.92, sx: 1.06 } }, [40, 30]), { ease: 'out' }),
          key(2, up(1), { ease: 'linear', swaps: { ...SHOUT, ...WINGS } }),
          key(6, mix(down(1), { fx1: fx(-2.6, -1.6, 0.8, 20), fx2: fx(1.6, -1.0, 0.7, -30) }), {
            ease: 'inOut',
            swaps: { ...SHOUT, ...WINGS, fx1: 'fxFeather', fx2: 'fxFeather' },
          }),
          key(12, mix(up(1), { fx1: fx(-3.6, 1.4, 0.75, 75), fx2: fx(2.6, 1.8, 0.65, -80) }), {
            ease: 'linear',
            swaps: { ...LOOK_UP, ...WINGS, fx1: 'fxFeather', fx2: 'fxFeather' },
          }),
          key(16, mix(down(0.6), { fx1: fx(-4.2, 3.4, 0.6, 130), fx2: fx(3.3, 3.6, 0.5, -140) }), {
            ease: 'inOut',
          }),
          key(22, mix(APEX, { fx1: fx(-4.4, 5.6, 0, 170), fx2: fx(3.7, 5.6, 0, -180) })),
          key(23, undefined, { swaps: WINGS }),
          key(30, FALL),
        ],
      },
      { loose: true, wind: (f) => [0, -1.8 + f * 0.09] },
    ];
  },
  fall: () => [
    {
      length: 24,
      loop: true,
      swaps: WINGS,
      keys: [key(0, FALL), key(8, falling(202, 224, 2)), key(16, falling(224, 246, -1))],
    },
    { loose: true, wind: [0, 1.2] },
  ],
  helpless: () => {
    const flail = (k: number): Pose =>
      wings(
        air({ body: { rot: -4 + 10 * k }, head: { rot: 10 - 14 * k, y: 0.1 } }, 40 + 30 * k, 40 - 30 * k),
        [212 + 14 * k, 0.98],
        [318 - 16 * k, 1.12],
      );
    return [
      {
        length: 32,
        loop: true,
        swaps: { ...DIZZY, ...WINGS, fx2: 'fxSweat' },
        keys: [
          key(0, mix(flail(0), { fx2: fx(2.6, -10.2, 0.5) })),
          key(8, mix(flail(0.7), { fx2: fx(3.2, -11.6, 0.95, 10) })),
          key(16, mix(flail(1), { fx2: fx(3.5, -12.8, 0, 14) })),
          key(24, mix(flail(0.3), { fx2: fx(2.4, -10.0, 0) })),
        ],
      },
      { loose: true, wind: [0, 1.2] },
    ];
  },
  /** Down flat with a splash, toes spread. */
  land: () => [
    {
      length: 4,
      swaps: { ...WINGS, fx1: 'fxSplash', fx2: 'fxSplash' },
      keys: [
        key(
          0,
          mix(wings(mix(CROUCH, { body: { sy: 0.74, sx: 1.2, y: 1.2 } }), [204, 1.02], [222, 0.98]), {
            fx1: splashAt(-3.4, 0.45),
            fx2: splashAt(2.9, 0.45),
          }),
          { ease: 'out' },
        ),
        key(
          2,
          mix(wings(CROUCH, [190, 1], [206, 0.95]), { fx1: splashAt(-4.2, 0.75), fx2: splashAt(3.7, 0.75) }),
          {
            swaps: { ...WINGS, fx1: 'fxSplash', fx2: 'fxSplash' },
          },
        ),
        key(4, mix(STAND, { fx1: splashAt(-4.6, 0.3), fx2: splashAt(4.1, 0.3) })),
      ],
    },
    { floor: 'feet' },
  ],
  shield: () => [
    {
      length: 6,
      swaps: { ...ANGRY, ...WINGS },
      keys: [key(0, wings(STAND, [60, 0.8], [-10, 0.8]), { ease: 'out' }), key(4, guard(7)), key(6, GUARD)],
    },
    { floor: 'feet' },
  ],
  shieldDrop: () => [
    {
      length: 11,
      swaps: { ...ANGRY, ...WINGS },
      keys: [
        key(0, GUARD, { ease: 'inOut' }),
        key(5, wings(STAND, [100, 1], [60, 1])),
        key(8, undefined, { swaps: {} }),
        key(9, mix(STAND, { body: { rot: -9, sy: 1.02 } })),
        key(11, STAND),
      ],
    },
    { floor: 'feet' },
  ],
  shieldBreak: () => [
    {
      length: 40,
      swaps: { ...SHOCK, ...WINGS },
      keys: [
        key(0, GUARD, { ease: 'out' }),
        key(
          5,
          mix(recoil(-24, 1), { body: { y: -2.6 }, fx1: fx(-2, -9, 0.6, 0), fx2: fx(3.2, -7, 0.6, 60) }),
          {
            ease: 'out',
            swaps: { ...SHOCK, ...WINGS, fx1: 'fxFeather', fx2: 'fxFeather' },
          },
        ),
        key(
          10,
          mix(wings(recoil(-14, 0.6), [110, 1.05], [-10, 1.05]), {
            body: { y: -3.4 },
            fx1: fx(-3.4, -10, 0.8, 60),
            fx2: fx(4.6, -7.6, 0.8, 130),
          }),
        ),
        key(
          16,
          mix(held(0.6), {
            body: { y: -3.0, rot: -10 },
            fx1: fx(-4.4, -10, 0.9, 120),
            fx2: fx(5.4, -7.4, 0.9, 200),
          }),
        ),
        key(
          28,
          mix(held(-0.6), {
            body: { y: -1.2, rot: 2 },
            fx1: fx(-5.6, -6.6, 0.5, 220),
            fx2: fx(6.4, -4, 0.5, 320),
          }),
          {
            swaps: { ...DIZZY, ...WINGS, fx1: 'fxFeather', fx2: 'fxFeather' },
          },
        ),
        key(32, undefined, { swaps: { ...DIZZY, ...WINGS } }),
        key(40, wings(feet({ body: { rot: 7 }, head: { rot: 10 } }, 1.0, -1.4), [118, 0.95], [102, 0.9])),
      ],
    },
    { loose: true },
  ],
  /** Seeing stars, wings hanging, swaying on his feet. */
  dizzy: () => {
    const sway = (k: number, nod: number): Pose =>
      mix(
        wings(
          feet(
            { body: { rot: 9 * k, x: 0.35 * k, y: 0.12 }, head: { rot: 13 * k + nod, y: 0.12, x: 0.1 } },
            1.0,
            -1.4,
          ),
          [112 - 12 * k, 0.95],
          [92 - 12 * k, 0.9],
        ),
        { fx2: fx(0.4 + 2.0 * k, -11.35 + 0.25 * Math.abs(k), 1, 6 * k) },
      );
    return [
      {
        length: 60,
        loop: true,
        swaps: { ...DIZZY, ...WINGS, fx2: 'fxDaze' },
        keys: [key(0, sway(-1, 0)), key(15, sway(0, 7)), key(30, sway(1, 0)), key(45, sway(0, 7))],
      },
      { floor: 'feet' },
    ];
  },
  /** Flat to the floor with his wings over his head, and up again as if nothing happened. */
  spotDodge: () => {
    const duck = (k: number): Pose =>
      wings(
        feet(
          {
            body: { sx: 1 + 0.2 * k, sy: 1 - 0.3 * k, y: 1.55 * k, x: -0.5 * k, rot: 6 * k },
            head: { x: -0.1 * k, y: 1.55 * k, rot: 8 * k },
          },
          0.62 + 0.7 * k,
          -0.95 - 1.0 * k,
        ),
        [180 + 118 * k, 0.92],
        [180 + 104 * k, 0.88],
      );
    return [
      {
        length: 25,
        swaps: { ...BLINK, ...WINGS },
        keys: [
          key(0, STAND, { ease: 'out' }),
          key(4, duck(1.08), { ease: 'inOut' }),
          key(8, duck(0.96)),
          key(14, duck(1.02)),
          key(17, duck(1), { ease: 'inOut' }),
          key(19, undefined, { swaps: WINGS }),
          key(22, mix(duck(-0.05), { body: { rot: -9 } }), { swaps: {} }),
          key(25, STAND),
        ],
      },
      { floor: 'feet' },
    ];
  },
  rollForward: () => [
    {
      length: 29,
      swaps: STRAIN,
      keys: [
        key(0, CROUCH, { ease: 'in', swaps: ANGRY }),
        key(4, ball(90), { ease: 'linear', swaps: BLINK }),
        key(10, ball(205), { ease: 'linear' }),
        key(16, ball(300), { ease: 'linear' }),
        key(21, ball(372), { ease: 'out', swaps: ANGRY }),
        key(25, mix(CROUCH, { body: { rot: 362 } }), { ease: 'out', swaps: {} }),
        key(29, mix(STAND, { body: { rot: 355 } })),
      ],
    },
    { floor: 'lift', wind: (f) => (f > 3 && f < 23 ? [1.4, 0] : [0, 0]) },
  ],
  rollBack: () => [ROLL_BACK(), { floor: 'lift', wind: (f) => (f > 3 && f < 23 ? [-1.4, 0] : [0, 0]) }],
  airDodge: () => [AIR_DODGE(), { loose: true }],
  ledgeCatch: () => [
    {
      length: 19,
      swaps: { ...STRAIN, ...WINGS },
      keys: [
        key(0, hang(GX, GY + 1.6, { body: { rot: -18, sy: 1.1 } }), { ease: 'out' }),
        key(5, hang(GX, GY, { body: { rot: -2, sy: 0.97 } })),
        key(12, hang(GX, GY, { body: { rot: -9, sy: 1.02 } })),
        key(19, HANG),
      ],
    },
    { loose: true },
  ],
  ledgeHang: () => [
    {
      length: 60,
      loop: true,
      swaps: { ...ANGRY, ...WINGS },
      keys: [
        key(0, paddle(0, 0)),
        key(10, paddle(-2, 0.7)),
        key(20, paddle(-3.5, -0.6)),
        key(30, paddle(-1, 0.6)),
        key(34, undefined, { swaps: { ...BLINK, ...WINGS } }),
        key(38, undefined, { swaps: { ...STRAIN, ...WINGS } }),
        key(40, paddle(2, -0.6)),
        key(50, paddle(1, 0.5)),
        key(56, undefined, { swaps: { ...ANGRY, ...WINGS } }),
      ],
    },
    { loose: true },
  ],
  ledgeClimb: () => [
    {
      length: 34,
      swaps: { ...STRAIN, ...WINGS },
      keys: [
        key(0, HANG, { ease: 'linear' }),
        key(6, pull(6, 30, 0.45), { ease: 'linear' }),
        key(12, pull(12, 30, 1), { ease: 'linear' }),
        key(16, wings(tucked({ base: { y: 1.2, x: 0.6 }, body: { rot: 34 } }), [186, 1], [200, 1]), {
          ease: 'out',
          swaps: { ...SHOUT, ...WINGS },
        }),
        key(
          21,
          wings(mix(CROUCH, { base: { y: -0.8 }, body: { rot: 14, sy: 0.8, sx: 1.14 } }), [204, 1], [220, 1]),
          {
            ease: 'out',
            swaps: { ...ANGRY, ...WINGS },
          },
        ),
        key(26, wings(mix(CROUCH, { body: { rot: 6, sy: 0.88, sx: 1.08 } }), [184, 1], [190, 0.95]), {
          ease: 'inOut',
        }),
        key(28, undefined, { swaps: {} }),
        key(31, mix(STAND, { body: { rot: -9, sy: 1.02 } })),
        key(34, STAND),
      ],
    },
    { floor: 'feet', from: LEDGE_CLIMB.moveEnd },
  ],
  ledgeRoll: () => [
    {
      length: 45,
      swaps: { ...STRAIN, ...WINGS },
      keys: [
        key(0, HANG, { ease: 'linear' }),
        key(6, pull(6, 40, 0.6), { ease: 'linear' }),
        key(10, mix(ball(120), { base: { y: -belowFloor(10, 40) } }), { ease: 'linear', swaps: BLINK }),
        key(18, mix(ball(260), { base: { y: -belowFloor(18, 40) } }), { ease: 'linear' }),
        key(26, mix(ball(400), { base: { y: -belowFloor(26, 40) } }), { ease: 'linear' }),
        key(34, ball(560), { ease: 'linear' }),
        key(39, mix(CROUCH, { body: { rot: 720 } }), { ease: 'out', swaps: ANGRY }),
        key(41, undefined, { swaps: {} }),
        key(45, mix(STAND, { body: { rot: 715 } })),
      ],
    },
    // The engine has him level with the stage by frame 24.
    { floor: 'lift', from: 24 },
  ],
  ledgeJump: () => [
    {
      length: 20,
      swaps: { ...SHOUT, ...WINGS },
      keys: [
        key(0, HANG, { ease: 'linear' }),
        key(3, wings(mix(CROUCH, { body: { rot: -6 } }), [210, 1.1], [224, 1.05]), { ease: 'linear' }),
        key(7, wings(RISE, [104, 1.18], [86, 1.12]), { ease: 'out' }),
        key(12, undefined, { swaps: { ...LOOK_UP, ...WINGS } }),
        key(20, RISE),
      ],
    },
    { loose: true, wind: (f) => [0, f < 3 ? 0 : -2.2 + f * 0.05] },
  ],
  /** Bent double by the blow, feathers knocked off him. */
  hitstun: () => [
    {
      length: 20,
      swaps: { ...HURT, ...WINGS, fx1: 'fxFeather', fx2: 'fxFeather' },
      keys: [
        key(0, mix(recoil(-30, 1.15), { fx1: fx(-1.6, -8.4, 0.7, -140), fx2: fx(1.8, -4.6, 0.55, 40) }), {
          ease: 'out',
        }),
        key(4, mix(recoil(-34, 1.05), { fx1: fx(-0.4, -11.2, 1.05, -60), fx2: fx(4.4, -5.4, 0.9, 130) }), {
          ease: 'out',
        }),
        key(13, mix(recoil(-20, 0.7), { fx1: fx(1.2, -10.4, 0.8, 80), fx2: fx(6.4, -3.0, 0.6, 260) })),
        key(
          16,
          mix(wings(recoil(-10, 0.3), [112, 1.05], [40, 1]), {
            fx1: fx(1.6, -9.6, 0.5, 110),
            fx2: fx(6.7, -2.0, 0.4, 285),
          }),
        ),
        key(17, undefined, { swaps: { ...HURT, ...WINGS } }),
        key(20, mix(falling(196, 300, 0), { fx1: fx(1.8, -9, 0.2, 130), fx2: fx(6.8, -1.4, 0.2, 300) })),
      ],
    },
    { loose: true, wind: (f) => [-2 * (1 - f / 24), -0.8] },
  ],
  tumble: () => [
    {
      length: 30,
      loop: true,
      swaps: { ...HURT, ...WINGS },
      keys: [
        key(0, tumble(0, 1), { ease: 'linear' }),
        key(7.5, tumble(-90, -1), { ease: 'linear' }),
        key(15, tumble(-180, 1), { ease: 'linear' }),
        key(22.5, tumble(-270, -1), { ease: 'linear' }),
        key(30, tumble(-360, 1)),
      ],
    },
    { loose: true, wind: [-1.2, -0.4] },
  ],
  down: () => [
    {
      length: 40,
      loop: true,
      swaps: { ...DIZZY, ...WINGS },
      keys: [key(0, lying(0, 0)), key(10, lying(0.6, 0.6)), key(20, lying(0, 1)), key(30, lying(-0.6, 0.4))],
    },
    { floor: 'lift', loose: true },
  ],
  /** Rocks up off his back, shakes it off and puffs his chest out again. */
  getupStand: () => [
    {
      length: 29,
      swaps: { ...DIZZY, ...WINGS },
      keys: [
        key(0, lying(0, 0), { ease: 'in' }),
        key(4, mix(lying(0.8, 0), { base: { rot: -98 } }), { ease: 'in', swaps: { ...STRAIN, ...WINGS } }),
        key(
          12,
          wings(mix(CROUCH, { base: { rot: -14, x: 0.8, y: -0.3 }, head: { rot: 14 } }), [150, 1], [170, 1]),
          {
            ease: 'out',
            swaps: { ...ANGRY, ...WINGS },
          },
        ),
        key(17, wings(mix(CROUCH, { body: { rot: 12 }, head: { rot: -6 } }), [184, 1], [196, 0.95])),
        key(20, undefined, { swaps: ANGRY }),
        key(23, mix(STAND, { body: { rot: -11, sy: 1.04, sx: 0.98 }, head: { rot: 2, y: -0.1 } }), {
          swaps: {},
        }),
        key(29, STAND),
      ],
    },
    { floor: 'lift' },
  ],
  techInPlace: () => [
    {
      length: 26,
      swaps: STRAIN,
      keys: [
        key(0, mix(ball(-70), { fx1: puffAt(-1.5, 0.9) }), {
          ease: 'out',
          swaps: { ...BLINK, fx1: 'fxPuff' },
        }),
        key(
          7,
          wings(
            mix(CROUCH, { body: { sy: 0.74, sx: 1.17, y: 1.2 }, fx1: puffAt(-2, 0) }),
            [196, 1.1],
            [214, 1.05],
          ),
          {
            ease: 'out',
            swaps: { ...ANGRY, ...WINGS },
          },
        ),
        key(13, wings(mix(STAND, { body: { sy: 1.05, sx: 0.97, rot: -8 } }), [-122, 1.1], [-104, 1.05]), {
          swaps: { ...SHOUT, ...WINGS },
        }),
        key(20, wings(STAND, [-172, 0.95], [-170, 0.9])),
        key(21, undefined, { swaps: {} }),
        key(26, STAND),
      ],
    },
    { floor: 'lift' },
  ],
  techRoll: () => [TECH_ROLL(), { floor: 'lift', wind: (f) => (f < 28 ? [1.2, 0] : [0, 0]) }],
  /** The tech roll on the getup roll's timeline: the sim's travel ends on frame 28 instead of 30, 35 frames in all. */
  getupRoll: () => [
    retimeClip(TECH_ROLL(), 35, [
      [4, 4],
      [30, 28],
    ]),
    { floor: 'lift', wind: (f) => (f < 26 ? [1.2, 0] : [0, 0]) },
  ],
  /** Tech and getup rolls away from the facing: the back roll with its frames moved onto each action's travel. */
  techRollBack: () => [
    retimeClip(ROLL_BACK(), 40, [
      [4, 4],
      [20, 30],
    ]),
    { floor: 'lift', wind: (f) => (f < 28 ? [-1.2, 0] : [0, 0]) },
  ],
  getupRollBack: () => [
    retimeClip(ROLL_BACK(), 35, [
      [4, 4],
      [20, 28],
    ]),
    { floor: 'lift', wind: (f) => (f < 26 ? [-1.2, 0] : [0, 0]) },
  ],
  grabHold: () => [
    {
      length: 30,
      loop: true,
      swaps: { ...ANGRY, ...WINGS },
      keys: [key(0, hold(0)), key(8, hold(1)), key(15, hold(0.1)), key(23, hold(0.8))],
    },
    { floor: 'feet' },
  ],
  grabbed: () => [
    {
      length: 20,
      loop: true,
      swaps: { ...HURT, ...WINGS },
      keys: [key(0, held(-1)), key(5, held(0.2)), key(10, held(1)), key(15, held(-0.2))],
    },
    { loose: true },
  ],
  /** Flexes twice at the crowd, then points a wing at whoever is next and quacks. */
  taunt: () => [
    {
      length: 60,
      keys: [
        key(0, STAND, { ease: 'out' }),
        key(5, wings(mix(CROUCH, { body: { rot: 8 } }), [150, 0.9], [130, 0.9]), {
          ease: 'out',
          swaps: { ...HAPPY, ...CURLED },
        }),
        key(11, flex(1), { ease: 'inOut' }),
        key(16, flex(0)),
        key(21, flex(1.1), { swaps: { ...CURLED } }),
        key(27, flex(0.2), { ease: 'in' }),
        key(29, wing(mix(CROUCH, { body: { rot: -10, sy: 0.9, sx: 1.06, y: 0.5 } }), 'F', 196, 0.95), {
          ease: 'in',
          swaps: { ...ANGRY, wingF: 'wingCurl' },
        }),
        key(32, wing(mix(callOut(0.2), { body: { rot: 2 } }), 'F', 124, 1.0), {
          ease: 'linear',
          swaps: { ...SHOUT, wingF: 'wingCurl' },
        }),
        key(35, mix(callOut(1), { fx2: fx(7.2, -7.4, 0.5) }), {
          ease: 'out',
          swaps: { ...SHOUT, wingF: 'wingPoint', fx2: 'fxQuack' },
        }),
        key(39, mix(callOut(0.4), { fx2: fx(8.2, -7.4, 1.1) })),
        key(43, mix(callOut(0.6), { fx2: fx(9.2, -7.4, 1.2) }), { swaps: { ...ANGRY, wingF: 'wingPoint' } }),
        key(50, callOut(0.3), { ease: 'inOut', swaps: { wingF: 'wingPoint' } }),
        key(55, wing(STAND, 'F', 150, 0.9), { swaps: {} }),
        key(60, STAND),
      ],
    },
    { floor: 'feet' },
  ],
  respawn: () => [
    {
      length: 60,
      swaps: { ...SHOUT, ...WINGS },
      keys: [
        key(0, flap(222, 244), { ease: 'inOut' }),
        key(7, flap(110, 88, { body: { sy: 1.06, sx: 0.96 } })),
        key(14, flap(222, 244), { swaps: { ...LOOK_DOWN, ...WINGS } }),
        key(21, flap(110, 88, { body: { sy: 1.05, sx: 0.96 } })),
        key(28, flap(214, 232), { ease: 'in' }),
        key(33, wings(mix(CROUCH, { body: { rot: 4 } }), [190, 1], [206, 0.95]), {
          ease: 'out',
          swaps: WINGS,
        }),
        key(40, wings(mix(STAND, { body: { rot: -10, sy: 1.04 } }), [184, 0.95], [184, 0.9]), {
          swaps: WINGS,
        }),
        key(43, undefined, { swaps: {} }),
        key(60, STAND),
      ],
    },
  ],
};

/** The back roll, shared by the rolls away from his facing. */
function ROLL_BACK(): AnimClip {
  return {
    length: 34,
    keys: [
      key(0, CROUCH, { ease: 'linear', swaps: STRAIN }),
      key(4, ball(-80), { ease: 'linear', swaps: BLINK }),
      key(10, ball(-200), { ease: 'linear' }),
      key(16, ball(-300), { ease: 'linear' }),
      key(22, ball(-374), { ease: 'out', swaps: ANGRY }),
      key(27, mix(CROUCH, { body: { rot: -358 } }), { ease: 'out', swaps: {} }),
      key(34, mix(STAND, { body: { rot: -365 } })),
    ],
  };
}
function TECH_ROLL(): AnimClip {
  return {
    length: 40,
    keys: [
      key(0, ball(-70), { ease: 'linear', swaps: BLINK }),
      key(8, ball(60), { ease: 'linear' }),
      key(16, ball(190), { ease: 'linear' }),
      key(24, ball(310), { ease: 'out', swaps: ANGRY }),
      key(29, mix(CROUCH, { body: { rot: 364 } }), { ease: 'out' }),
      key(32, undefined, { swaps: {} }),
      key(40, mix(STAND, { body: { rot: 355 } })),
    ],
  };
}
/**
 * The air dodge on the neutral dodge's 52 frames (AIR_DODGE_NEUTRAL): keys inside the intangible window (3 to 29) stay
 * put and only the recovery after it stretches. A directional dodge plays the same clip over its own length.
 */
function AIR_DODGE(): AnimClip {
  const wrap = (rot: number, k: number): Pose =>
    wings(tucked({ body: { rot } }), [rot + 118 + k, 0.84], [rot + 104 - k, 0.84]);
  return retimeClip(
    {
      length: 49,
      swaps: { ...BLINK, ...WINGS },
      keys: [
        key(0, APEX, { ease: 'linear' }),
        key(4, wrap(-24, 0), { ease: 'inOut' }),
        key(16, wrap(-14, 6)),
        key(29, wrap(-20, 0), { ease: 'inOut' }),
        key(35, undefined, { swaps: WINGS }),
        key(49, FALL),
      ],
    },
    52,
    [[29, 29]],
  );
}

Object.assign(takes, attacks, finalSmash);
takes.ledgeAttack = () => {
  const [clip] = attacks.ledgeAttack!();
  const { moveEnd } = LEDGE_ATTACK;
  return [
    {
      ...clip,
      keys: [
        key(0, HANG, { ease: 'linear' }),
        key(4, pull(4, moveEnd, 0.4), { ease: 'linear' }),
        key(8, pull(8, moveEnd, 1), { ease: 'linear' }),
        ...clip.keys,
      ],
    },
    { floor: 'feet', from: moveEnd },
  ];
};

/** Every clip, worked out the first time it plays. */
export const clips: Record<string, AnimClip> = {};
for (const [name, take] of Object.entries(takes)) lazy(clips, name, () => finish(...take()));
