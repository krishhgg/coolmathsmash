import type { Pose } from '../../../render/rig/author';
import type { Take } from './finish';
import {
  ANGRY,
  BLINK,
  CROUCH,
  DIZZY,
  LOOK_DOWN,
  LOOK_UP,
  PECK,
  PUFF,
  SHOUT,
  STAND,
  STRAIN,
  WEB,
  WEB_F,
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
  type Pt,
} from './poses';
import { Z } from './rig';

/**
 * The Duck's attacks. The head is his weapon (pecks, headbutts, the Running Ram), the wings slap, sweep and flap, and
 * the webbed feet kick and stomp. Clips follow `moves.ts`: frame 1 is the move's first frame, `length` = FAF - 1, and
 * each strike is keyed so the beak, head, wing or foot covers every hitbox centre through the hit's active frames
 * (index.test.ts checks it).
 */

interface Strike {
  /** Belly lean (deg, + forwards), shift forwards and drop, in rig units. */
  lean?: number;
  shift?: number;
  drop?: number;
  /** Squash of the belly: sx, sy. */
  squash?: [number, number];
  /** Head centre (rig point) and the beak's world angle (0 = forwards, 90 = down). */
  head?: Pt;
  aim?: number;
  /** Where his feet stand, trailing (near) and leading (far) x; null leaves the legs hanging. */
  feet?: [number, number] | null;
  /** Their angles, toes down past 0. */
  toes?: [number, number];
  /** How far the head may reach from the belly before it drags the belly along (default NECK). */
  neck?: number;
  extra?: Pose;
}

/** Farthest the head's centre may get from the belly's before a lunge carries the belly along behind it. */
const NECK = 4.1;

/** A pose for a strike: body lean and lunge, feet planted, head placed with the beak aimed. */
export function strike(s: Strike): Pose {
  const [sx, sy] = s.squash ?? [1, 1];
  const body = { rot: s.lean ?? 0, x: s.shift ?? 0, y: s.drop ?? 0, sx, sy };
  if (s.head) {
    const [bx, by] = at({ body }, 'body');
    const dx = s.head[0] - bx;
    const dy = s.head[1] - by;
    const d = Math.hypot(dx, dy);
    const neck = s.neck ?? NECK;
    if (d > neck) {
      body.x += dx * (1 - neck / d);
      body.y += dy * (1 - neck / d);
    }
  }
  let pose = mix({ body }, s.extra ?? {});
  if (s.feet === null) pose = air(pose);
  else {
    const [near, far] = s.feet ?? [-0.95, 0.62];
    pose = feet(pose, far, near, s.toes?.[1], s.toes?.[0]);
  }
  return s.head ? headAt(pose, s.head, s.aim ?? 0) : pose;
}

/** Head pulled back for a peck or a headbutt. */
const COCK: Pose = strike({ lean: -13, shift: -0.35, drop: 0.1, head: [-0.75, -7.75], aim: -14 });
/** Standing easy after a blow, still leaning in. */
const EASY: Pose = strike({ lean: 4, shift: 0.25, drop: 0.12, head: [1.2, -7.6], aim: 4 });
/** Chest thrown out as he straightens up, a little past standing. */
const PROUD: Pose = mix(STAND, { body: { rot: -8, sy: 1.015 }, head: { rot: 4 } });

/** A smear or a splash behind him, on the fx3 slot, at (x, y) with y up like the hitboxes. */
const back = (x: number, y: number, s: number, rot = 0, sy = s): Pose => ({ fx3: fx(x, -y, s, rot, sy) });
const SMEAR = { fxBack: 'fxSwoosh' };
const LUNGED = { fxBack: 'fxLunge' };
/** Big Headbutt's wake of water. */
const WAKE = { fxBack: 'fxWake' };
/** The front effect slots, with y up. */
const front = (x: number, y: number, s: number, rot = 0): Pose => ({ fx1: fx(x, -y, s, rot) });
const front2 = (x: number, y: number, s: number, rot = 0): Pose => ({ fx2: fx(x, -y, s, rot) });
/** A splash or a cloud of dust resting on the floor. */
const splashY = (s: number) => 1.25 * s;
const puffY = (s: number) => 0.98 * s;

/** Lifts one foot off the floor to (dx, dy) from its hip, toes at world angle `toe`. */
function lift(pose: Pose, side: 'B' | 'F', dx: number, dy: number, toe: number): Pose {
  const [hx, hy] = at(pose, `leg${side}`);
  return leg(pose, side, [hx + dx, hy + dy], toe);
}
/** Both legs swung from the hips by (dx, dy), feet at world angle `toe`: trailing behind a dive or a slide. */
function trail(pose: Pose, dx: number, dy: number, toe: number): Pose {
  const [bx, by] = at(pose, 'legB');
  const [hx, hy] = at(pose, 'legF');
  return leg(leg(pose, 'B', [bx + dx - 0.25, by + dy - 0.15], toe - 8), 'F', [hx + dx, hy + dy + 0.15], toe);
}

/** Jab 1: a short, high neck snap; the belly stays upright. */
const PECK1 = strike({ lean: 6, shift: 0.35, head: [4.15, -7.55], aim: 24, neck: 4.7 });
/** Jab 2: the recoil loads a longer peck, the near leg kicked up behind. */
const PECK2 = lift(
  strike({ lean: 24, shift: 1.2, head: [4.85, -6.6], aim: -6, feet: [-1.4, 1.5] }),
  'F',
  -1.9,
  1.1,
  120,
);
/** Jab 3: a step in that slaps the near wing across. */
const SLAP = strike({ lean: 15, shift: 1.15, head: [2.7, -7.4], aim: 2, feet: [-1.7, 1.9], toes: [26, 0] });

/** Utilt: up on his toes, head thrown back while both wings clap over it at (f) and (b). */
const clap = (f: Pt, b: Pt, stretch: number): Pose =>
  wingTo(
    wingTo(
      strike({
        lean: -5,
        drop: -0.35 * stretch,
        squash: [1 - 0.05 * stretch, 1 + 0.07 * stretch],
        head: [1.9, -8.75],
        aim: -42,
        toes: [30 * stretch, 24 * stretch],
      }),
      'F',
      f,
      0.7,
      1.2,
    ),
    'B',
    b,
    0.7,
    1.15,
  );

/** Dsmash: squatting low with both wings swept out flat along the floor, past `reach` on each side. */
const SWEPT = strike({ drop: 1.35, squash: [1.17, 0.8], head: [0.7, -6.2], aim: 2, feet: [-1.7, 1.4] });
const sweep = (reach: number, high: number): Pose =>
  wingTo(wingTo(SWEPT, 'B', [reach, -high], 0.74, 1.25), 'F', [-reach, -high], 0.74, 1.25);

/** Ftilt: the battering-ram headbutt, forehead first, off his near leg, wings swept back. */
const butt = (k: number): Pose =>
  wings(
    strike({
      lean: 33,
      shift: 1.9 + k * 0.1,
      head: [6.65 + k * 0.15, -6.45],
      aim: -10,
      feet: [-2.7, 2.1],
      toes: [44, 0],
      squash: [1.08 - k * 0.04, 0.95 + k * 0.03],
    }),
    [184, 1.08],
    [200, 1],
  );

/** Fsmash: the big headbutt. He rears right back with a foot off the floor, cheeks full, then throws himself in. */
const wind = (k: number): Pose =>
  wings(
    lift(
      strike({
        lean: -24 - k * 5,
        shift: -1.0 - k * 0.25,
        drop: 0.35 + k * 0.1,
        squash: [1.04 + k * 0.03, 0.94 - k * 0.03],
        head: [-2.15 - k * 0.35, -7.75 + k * 0.1],
        aim: -30 - k * 8,
        feet: [-1.25, 1.1],
      }),
      'B',
      1.5 + k * 0.1,
      1.15 - k * 0.15,
      -20,
    ),
    [205 + k * 10, 1.0],
    [228 + k * 8, 1.0],
  );
const LUNGE = wings(
  strike({
    lean: 22,
    shift: 1.9,
    head: [5.5, -6.95],
    aim: -8,
    squash: [1.18, 0.9],
    feet: [-2.2, 1.9],
    toes: [40, -8],
  }),
  [190, 1.1],
  [204, 1.05],
);
const slam = (k: number): Pose =>
  wings(
    strike({
      extra: { head: { sx: 1.16 - k * 0.04, sy: 1.12 - k * 0.02 } },
      lean: 38,
      shift: 3.4,
      head: [9.0 + k * 0.2, -6.35],
      aim: -5,
      feet: [-3.4, 3.3],
      toes: [58, 0],
      squash: [1.17 - k * 0.05, 0.89 + k * 0.03],
    }),
    [181, 1.16],
    [195, 1.1],
  );

/** Dtilt: a low peck at their toes, tail up. */
const LOW = wings(
  strike({
    lean: 42,
    shift: 0.75,
    drop: 0.95,
    head: [5.0, -2.95],
    aim: 23,
    feet: [-1.9, 1.5],
    squash: [1.06, 0.95],
  }),
  [206, 1.0],
  [222, 0.95],
);

/** Dash attack: flat out in the air, head first. */
const ram = (lean: number, flutter: number): Pose =>
  wings(
    trail(
      strike({ lean, shift: 1.3, drop: 0.25, squash: [1.12, 0.92], head: [5.55, -5.6], aim: -4, feet: null }),
      -2.15,
      -0.1,
      172,
    ),
    [180 + flutter, 1.1],
    [196 - flutter, 1.04],
  );

/** Feet a size up, for the frames they hit on. */
const BIG_FEET: Pose = { footB: { sx: 1.22, sy: 1.22 }, footF: { sx: 1.22, sy: 1.22 } };

/** Bair: the body tipped forwards so both webbed feet kick out behind, at (bx, by) and (nx, ny). */
function kick(lean: number, bx: number, by: number, nx: number, ny: number): Pose {
  const pose: Pose = {
    body: { rot: lean, x: -0.5, sx: 0.96, sy: 1.08 },
    head: { rot: 14 - lean, x: 0.2, y: -0.1 },
    ...BIG_FEET,
  };
  return wings(leg(leg(pose, 'B', [bx, by], 176, -1, 1.8), 'F', [nx, ny], 170, -1, 1.8), [34, 1.05], [2, 1]);
}

/** Dair: the near webbed foot stamped down to `low` (rig y) with its toes at world angle `toe`, the other tucked up. */
function stomp(low: number, toe: number, lean = -8, big = 1.25): Pose {
  const pose: Pose = {
    body: { rot: lean, sy: 1.05, sx: 0.97 },
    head: { rot: 10, y: 0.05 },
    footF: { sx: big, sy: big },
  };
  const [hx] = at(pose, 'legF');
  const [bx, by] = at(pose, 'legB');
  return leg(leg(pose, 'B', [bx + 0.55, by + 0.95], 8), 'F', [hx + 0.75, low], toe, 1, 1.6);
}

/** Dthrow: the near foot stamped flat on the floor at `x`, toes spread, the other foot under him. */
function stamp(x: number, squash: number): Pose {
  const pose: Pose = {
    body: { rot: 12, sy: 1 - 0.1 * squash, sx: 1 + 0.08 * squash, y: 0.15 + 0.4 * squash, x: 0.3 },
    head: { rot: 12, y: 0.15, x: 0.2 },
  };
  return wings(leg(leg(pose, 'B', [-0.5, -0.19], 0), 'F', [x, -0.19], -14), [206, 1.05], [224, 1]);
}

/** A beak grab: a lunge on frames from-to with the head on `head`, then the bite held shut on nothing, and up. */
const grabbing =
  (length: number, from: number, to: number, head: Pt): Take =>
  () => {
    const bite = wings(
      strike({ lean: 14, shift: 0.5, head, aim: 7, feet: [-1.9, 1.6], toes: [28, 0], neck: 4.9 }),
      [192, 1],
      [208, 0.95],
    );
    return [
      {
        length,
        active: [[from + 1, to]],
        swaps: { ...ANGRY, ...WINGS },
        keys: [
          key(0, STAND, { ease: 'out' }),
          key(from - 3, wings(COCK, [196, 0.95], [210, 0.9]), { ease: 'in', swaps: { ...PECK, ...WINGS } }),
          key(from - 1, undefined, { swaps: { ...SHOUT, ...WINGS } }),
          key(from, bite, { ease: 'linear', swaps: { ...PECK, ...WINGS } }),
          key(to, bite, { ease: 'out' }),
          key(to + 1, undefined, { swaps: { ...STRAIN, ...WINGS } }),
          key(
            to + 6,
            wings(
              strike({ lean: 16, shift: 0.7, drop: 0.2, head: [3.4, -6.4], aim: 14, feet: [-1.7, 1.6] }),
              [186, 0.95],
              [198, 0.9],
            ),
          ),
          key(to + 11, EASY, { swaps: ANGRY }),
          key(length - 6, PROUD, { swaps: {} }),
          key(length, STAND),
        ],
      },
      { floor: 'feet' },
    ];
  };

/** The getup attack's peck along the floor. */
const GROUND_PECK: Pose = wings(
  strike({ lean: 34, shift: 0.5, drop: 1.0, head: [5.1, -3.35], aim: 5, feet: [-2.0, 1.1] }),
  [190, 1.05],
  [206, 1],
);

/**
 * Dive Ram (downB): neck pulled back and wings raised for the stall, then beak first, steeply down and forwards with
 * the wings swept back and the feet trailing. Landing turns it into a belly-flop slide along the floor.
 */
const poise = (k: number): Pose =>
  wings(
    trail(
      strike({
        lean: -22 - k * 6,
        shift: -0.4,
        drop: -0.5,
        head: [-1.6 - k * 0.3, -8.1],
        aim: -34 - k * 8,
        feet: null,
      }),
      0.1,
      1.8,
      50,
    ),
    [222 + k * 8, 1.1],
    [246 + k * 8, 1.05],
  );
const dive = (flutter: number, lines: number): Pose =>
  mix(
    wings(
      trail(
        strike({
          lean: 68 + flutter * 0.2,
          shift: 1.8,
          drop: -1.4,
          squash: [1.1, 0.93],
          head: [4.0, -3.0],
          aim: 58,
          feet: null,
        }),
        -2.05 + flutter * 0.03,
        -0.85 - flutter * 0.03,
        200 + flutter,
      ),
      [232 + flutter, 1.14],
      [246 - flutter, 1.06],
    ),
    back(1.6, 6.6, lines, 58),
  );
const slide = (lines: number, spray: number): Pose =>
  mix(
    wings(
      trail(
        strike({
          lean: 14,
          shift: 1.0,
          drop: 2.05,
          squash: [1.24, 0.74],
          head: [4.85, -2.95],
          aim: 2,
          feet: null,
        }),
        -2.2,
        -0.1,
        182,
      ),
      [196, 1.08],
      [212, 1.02],
    ),
    back(-3.6, 2.4, lines),
    { fx1: fx(9.9, -splashY(spray * 0.8), spray * 0.8), fx2: fx(-4.2, -puffY(spray * 0.8), spray * 0.8) },
  );

/** Nair: balled up with the head pulled into the belly and the legs folded, turned `rot` about the belly. */
const ball = (rot: number): Pose =>
  tucked({ body: { rot, sx: 1.05, sy: 1.05 }, head: { y: 1.7, x: -0.6, rot: 0 } });
/** The spin's streaks round the ball and the feathers it throws off, turned with it and grown by `s`. */
const ring = (rot: number, s: number): Pose => ({
  fx3: fx(-0.3, -4.7, 5.6 * s, rot * 0.92),
  fx1: fx(-0.3, -4.7, 0.98 * s, rot * 0.8 + 40),
});

/** Usmash: launched off the floor, beak to the sky, both wings beaten up into a V with tips at `f` and `b`. */
const takeoff = (f: Pt, b: Pt, high = 0): Pose =>
  wingTo(
    wingTo(
      trail(
        strike({
          shift: 0.15,
          drop: -1.75 - high,
          squash: [0.88, 1.17],
          head: [0.45, -10.75 - high],
          aim: -80,
          feet: null,
        }),
        -0.25,
        2.5,
        82,
      ),
      'F',
      f,
      0.72,
      1.12,
    ),
    'B',
    b,
    0.72,
    1.12,
  );

/**
 * Running Ram (sideB), Skull Bash's crouch and launch: squatting low with the head down and forwards to ram, wings
 * raised and back, feet dug in (BRACE). The charge itself plays `sideBCharge`, with the feathers fluffed up behind
 * him and a glow that grows with the charge. On release he springs off both feet and flies flat out headfirst with
 * the wings swept back, belly-flops into a slide as the ram dies, then rocks back up onto his feet. A hit or a
 * shield bounces him straight to frame 75, the rock back up.
 */
const brace = (quiver = 0, sink = 0): Pose =>
  wings(
    strike({
      lean: 26 + quiver * 0.3,
      shift: -0.8 - sink * 0.2,
      drop: 1.25 + sink * 0.2,
      squash: [1.15 + sink * 0.03, 0.83 - sink * 0.03],
      head: [2.8 - sink * 0.2, -4.2 - quiver * 0.03 + sink * 0.1],
      aim: 14,
      feet: [-2.3, 1.1],
    }),
    [212 + quiver, 1.0],
    [232 - quiver, 1.0],
  );
const BRACE = brace();
/** The ruffled feathers on the fx1 bone, centred on and squashed with the belly in `pose`, grown by `s`. */
const fluff = (pose: Pose, s: number): Pose => {
  const [x, y] = at(pose, 'body');
  const b = pose.body ?? {};
  return { fx1: fx(x, y, (b.sx ?? 1) * s, b.rot ?? 0, (b.sy ?? 1) * s) };
};
/** The ruffle draws behind the belly's outline, so only the tufts' tips show round his back. */
const FLUFF_BEHIND = { fx1: Z.bodyLine! - 0.5 };
/** Flying flat out, legs trailing from the hips by `legs` (dx, dy, toe) and fluttering with the wings. */
const fly = (flutter: number, lines: number, legs: [number, number, number] = [-2.25, 0.15, 186]): Pose =>
  mix(
    wings(
      trail(
        strike({
          lean: 72,
          shift: 1.5,
          drop: 0.15,
          squash: [1.16, 0.9],
          head: [5.85, -5.3],
          aim: 4,
          feet: null,
        }),
        legs[0] + flutter * 0.02,
        legs[1] - flutter * 0.03,
        legs[2] + flutter,
      ),
      [184 + flutter, 1.14],
      [198 - flutter, 1.06],
    ),
    back(-3.0, 4.9, lines),
  );

/** Flight Training's climb: wings from `top` of the beat to the `bottom`, the belly stretching on each downstroke. */
const climb = (beat: 'top' | 'down' | 'low' | 'up', lines: number): Pose => {
  const [f, b, sy, y, toes] = {
    top: [232, 256, 0.92, 0.1, 40],
    down: [172, 186, 1.03, -0.1, 62],
    low: [106, 86, 1.13, -0.45, 88],
    up: [164, 176, 1.0, -0.1, 70],
  }[beat] as [number, number, number, number, number];
  return mix(
    wings(
      air({ body: { rot: 2, sx: 2 - sy - 0.02, sy, y }, head: { rot: -18, y: 0.1 } }, toes + 8, toes),
      [f, 1.24, 1.1],
      [b, 1.18, 1.05],
    ),
    { fx3: fx(-0.4, -0.4, lines, -90, 1.0) },
  );
};
/** The first pose of the helpless clip, so the climb hands over to it without a jump. */
const SPENT = wings(air({ body: { rot: -4 }, head: { rot: 10, y: 0.1 } }, 40, 40), [212, 0.98], [318, 1.12]);

export const attacks: Record<string, Take> = {
  jab: () => [
    {
      length: 17,
      active: [[3, 4]],
      swaps: ANGRY,
      keys: [
        key(0, COCK, { ease: 'in' }),
        key(2, mix(PECK1, back(3.4, 7.4, 0.55, 10)), { ease: 'linear', swaps: { ...PECK, ...LUNGED } }),
        key(4, strike({ lean: 7, shift: 0.4, head: [4.2, -7.55], aim: 26, neck: 4.7 }), {
          ease: 'out',
          swaps: PECK,
        }),
        key(5, undefined, { swaps: ANGRY }),
        key(9, EASY),
        key(14, PROUD),
        key(17, STAND),
      ],
    },
    { floor: 'feet' },
  ],
  jab2: () => [
    {
      length: 19,
      active: [[3, 4]],
      swaps: ANGRY,
      keys: [
        key(0, strike({ lean: 2, shift: -0.1, drop: 0.35, head: [0.2, -6.9], aim: 12, feet: [-1.1, 0.9] }), {
          ease: 'in',
        }),
        key(2, mix(PECK2, back(3.6, 6.7, 0.7)), { ease: 'linear', swaps: { ...SHOUT, ...LUNGED } }),
        key(4, PECK2, { ease: 'out', swaps: PECK }),
        key(6, undefined, { swaps: ANGRY }),
        key(11, EASY),
        key(16, PROUD),
        key(19, STAND),
      ],
    },
    { floor: 'feet' },
  ],
  /** The wing slap that ends the pecks: a full swing across, and the look on his face after it. */
  jab3: () => [
    {
      length: 30,
      active: [[4, 5]],
      swaps: { ...ANGRY, ...WINGS },
      keys: [
        key(
          0,
          wings(strike({ lean: -14, shift: -0.2, head: [-0.5, -7.9], aim: -10 }), [214, 1.05], [200, 0.9]),
          { ease: 'in' },
        ),
        key(1, wings(strike({ lean: -12, shift: 0, head: [0, -7.9], aim: -8 }), [248, 1.1], [200, 0.9]), {
          ease: 'in',
        }),
        key(
          3,
          mix(
            wingTo(wing(SLAP, 'B', 196, 0.95), 'F', [6.5, -6.4], 0.66, 1.25),
            back(0.6, 6.2, 7.4, -34, 6.4),
          ),
          {
            ease: 'linear',
            swaps: { ...SHOUT, ...WINGS, ...SMEAR },
          },
        ),
        key(
          5,
          mix(
            wingTo(wing(SLAP, 'B', 200, 0.95), 'F', [6.55, -4.7], 0.66, 1.2),
            back(0.6, 6.0, 7.6, -14, 6.4),
          ),
          {
            ease: 'out',
          },
        ),
        key(6, undefined, { swaps: { ...SHOUT, ...WINGS } }),
        key(9, wing(wing(SLAP, 'B', 200, 0.95), 'F', 58, 1.1), { swaps: { ...ANGRY, ...WINGS } }),
        key(
          17,
          wings(
            strike({ lean: 6, shift: 0.5, head: [1.2, -7.6], aim: 0, feet: [-1.2, 1.1] }),
            [112, 0.95],
            [186, 0.9],
          ),
        ),
        key(23, wing(PROUD, 'F', 158, 0.9)),
        key(24, undefined, { swaps: {} }),
        key(30, STAND),
      ],
    },
    { floor: 'feet' },
  ],
  ftilt: () => [
    {
      length: 29,
      active: [[7, 9]],
      swaps: { ...ANGRY, ...WINGS },
      keys: [
        key(0, STAND, { ease: 'out' }),
        key(
          4,
          wings(
            strike({ lean: -18, shift: -0.6, drop: 0.25, head: [-1.4, -7.6], aim: -20, feet: [-1.3, 0.8] }),
            [208, 1],
            [224, 0.95],
          ),
          {
            ease: 'in',
          },
        ),
        key(6, mix(butt(0), back(5.8, 6.5, 1.25, 0, 1.3)), {
          ease: 'linear',
          swaps: { ...SHOUT, ...WINGS, ...LUNGED },
        }),
        key(8, mix(butt(1), back(6.6, 6.5, 1.2, 0, 1.15)), { ease: 'linear' }),
        key(9, mix(butt(0.8), back(6.8, 6.5, 1.0, 0, 0.9)), { ease: 'out' }),
        key(10, undefined, { swaps: { ...ANGRY, ...WINGS } }),
        key(
          15,
          wings(
            strike({ lean: 14, shift: 1.0, head: [3.6, -7.0], aim: 4, feet: [-1.9, 1.5] }),
            [186, 1],
            [198, 0.95],
          ),
        ),
        key(20, wings(EASY, [178, 0.95], [184, 0.9])),
        key(22, undefined, { swaps: ANGRY }),
        key(25, PROUD, { swaps: {} }),
        key(29, STAND),
      ],
    },
    { floor: 'feet' },
  ],
  utilt: () => [
    {
      length: 25,
      active: [[5, 10]],
      swaps: { ...LOOK_UP, ...WINGS },
      keys: [
        key(
          0,
          wings(
            strike({ lean: 4, drop: 0.5, squash: [1.09, 0.89], head: [0.9, -6.9], aim: -6 }),
            [160, 1.0],
            [176, 1.0],
          ),
          {
            ease: 'in',
          },
        ),
        key(2, wings(strike({ lean: 2, drop: 0.2, head: [1.2, -7.6], aim: -20 }), [212, 1.15], [226, 1.1]), {
          ease: 'linear',
        }),
        key(4, mix(clap([-1.6, -11.9], [3.0, -11.6], 1), back(-0.2, 7.6, 6.6, -84, 7.0)), {
          ease: 'linear',
          swaps: { ...SHOUT, ...WINGS, ...SMEAR },
        }),
        key(
          7,
          mix(
            clap([-0.9, -12.3], [1.5, -12.4], 1.1),
            back(0, 7.9, 6.7, -74, 7.0),
            front(-1.9, 12.6, 0.8, -140),
            front2(2.6, 12.4, 0.75, -30),
          ),
        ),
        key(8, undefined, { swaps: { ...SHOUT, ...WINGS, fx1: 'fxFeather', fx2: 'fxFeather' } }),
        key(
          10,
          mix(
            clap([-1.2, -12.1], [2.0, -12.2], 0.9),
            front(-3.0, 12.2, 0.8, -190),
            front2(3.8, 12.0, 0.75, 20),
          ),
          { ease: 'out' },
        ),
        key(12, undefined, { swaps: { ...LOOK_UP, ...WINGS, fx1: 'fxFeather', fx2: 'fxFeather' } }),
        key(
          17,
          mix(wings(PROUD, [214, 1.05], [230, 1.0]), front(-4.0, 10, 0.5, -290), front2(4.8, 10, 0.5, 110)),
        ),
        key(19, undefined, { swaps: WINGS }),
        key(21, wings(PROUD, [184, 0.95], [190, 0.9])),
        key(22, undefined, { swaps: {} }),
        key(25, STAND),
      ],
    },
    { floor: 'feet' },
  ],
  dtilt: () => [
    {
      length: 21,
      active: [[4, 6]],
      swaps: { ...ANGRY, ...WINGS },
      keys: [
        key(
          0,
          wings(
            strike({ lean: 12, shift: -0.3, drop: 0.7, squash: [1.08, 0.9], head: [0.9, -6.3], aim: 4 }),
            [196, 1],
            [208, 0.95],
          ),
          {
            ease: 'in',
          },
        ),
        key(3, mix(LOW, back(8.1, 2.5, 0.85, 6)), {
          ease: 'linear',
          swaps: { ...PECK, ...WINGS, ...LUNGED },
        }),
        key(5, undefined, { swaps: { ...PECK, ...WINGS } }),
        key(6, mix(LOW, { head: { x: LOW.head!.x! + 0.08 } }), { ease: 'out' }),
        key(8, undefined, { swaps: { ...ANGRY, ...WINGS } }),
        key(
          13,
          wings(
            strike({ lean: 18, drop: 0.55, head: [2.6, -5.8], aim: 8, feet: [-1.5, 1.2] }),
            [190, 0.95],
            [198, 0.9],
          ),
        ),
        key(16, undefined, { swaps: ANGRY }),
        key(18, PROUD, { swaps: {} }),
        key(21, STAND),
      ],
    },
    { floor: 'feet' },
  ],
  /** Hurdle Run: a dive off the run, head first, skidding down onto his heels. */
  dashAttack: () => [
    {
      length: 39,
      active: [
        [7, 10],
        [11, 20],
      ],
      swaps: { ...ANGRY, ...WINGS },
      keys: [
        key(
          0,
          wings(
            strike({
              lean: 26,
              shift: 0.5,
              drop: 0.45,
              head: [2.8, -6.3],
              aim: 0,
              feet: [-2.6, 0.6],
              toes: [50, 0],
            }),
            [188, 1],
            [200, 0.95],
          ),
          {
            ease: 'linear',
          },
        ),
        key(
          4,
          mix(
            wings(
              strike({
                lean: 36,
                shift: 0.1,
                drop: 1.05,
                squash: [1.15, 0.84],
                head: [2.9, -4.9],
                aim: 6,
                feet: [-2.5, -1.3],
                toes: [46, 40],
              }),
              [204, 1],
              [222, 0.95],
            ),
            front(-2.6, splashY(0.4), 0.4),
          ),
          { ease: 'in', swaps: { ...STRAIN, ...WINGS, fx1: 'fxSplash' } },
        ),
        key(6, mix(ram(66, 0), back(5.0, 5.6, 1.4, 0, 1.35), front(-3.6, splashY(0.9), 0.9)), {
          ease: 'linear',
          swaps: { ...SHOUT, ...WINGS, ...LUNGED, fx1: 'fxSplash' },
        }),
        key(10, mix(ram(70, 8), back(-1.0, 5.4, 1.1), front(-5.0, 1.7, 0.9)), {
          ease: 'linear',
          swaps: { ...SHOUT, ...WINGS, fxBack: 'fxSpeed', fx1: 'fxSplashEnd' },
        }),
        key(12, undefined, { swaps: { ...ANGRY, ...WINGS, fxBack: 'fxSpeed' } }),
        key(15, mix(ram(68, -6), back(-1.4, 5.4, 1.0), front(-6, 1.2, 0.4)), { ease: 'linear' }),
        key(20, mix(ram(62, 4), back(-2.4, 5.2, 0.6), front(2.2, puffY(0.3), 0.3)), { ease: 'linear' }),
        key(21, undefined, { swaps: { ...STRAIN, ...WINGS, fx1: 'fxPuff' } }),
        key(
          26,
          mix(
            wings(
              strike({
                lean: -18,
                shift: -0.3,
                drop: 0.4,
                head: [0.2, -7.4],
                aim: -10,
                feet: [0.7, 2.3],
                toes: [-16, -22],
              }),
              [16, 1],
              [-34, 0.95],
            ),
            front(3.2, puffY(0.95), 0.95),
          ),
          { ease: 'out' },
        ),
        key(
          31,
          mix(
            wings(
              strike({
                lean: -10,
                drop: 0.15,
                head: [-0.1, -7.8],
                aim: -6,
                feet: [-0.2, 1.5],
                toes: [0, -10],
              }),
              [96, 0.95],
              [84, 0.9],
            ),
            front(4.2, 0.9, 0.5),
          ),
        ),
        key(35, undefined, { swaps: ANGRY }),
        key(39, mix(STAND, front(4.6, 1.0, 0.2))),
      ],
    },
    { floor: 'feet', wind: (f) => [Math.max(0, 2.2 - f * 0.08), 0] },
  ],
  fsmash: () => [
    {
      length: 47,
      active: [[14, 16]],
      swaps: { ...ANGRY, ...WINGS },
      keys: [
        key(0, STAND, { ease: 'out' }),
        key(
          4,
          wings(
            strike({ lean: -10, shift: -0.4, drop: 0.2, head: [-0.8, -7.9], aim: -14 }),
            [190, 1],
            [204, 0.95],
          ),
          { ease: 'inOut' },
        ),
        key(6, undefined, { swaps: { ...PUFF, ...WINGS } }),
        key(9, wind(0), { ease: 'inOut' }),
        key(11, wind(1), { ease: 'in' }),
        key(12, mix(LUNGE, back(4.6, 7.0, 1.3, 0, 1.3)), {
          ease: 'linear',
          swaps: { ...SHOUT, ...WINGS, ...WAKE },
        }),
        // The star bursts off the tip of his beak, inside the front hitbox.
        key(13, mix(slam(0), back(8.6, 6.4, 1.7, 0, 1.4), front(13.7, 6.1, 1.0, -20)), {
          ease: 'linear',
          swaps: { ...SHOUT, ...WINGS, ...WAKE, fx1: 'fxStar' },
        }),
        key(14, mix(slam(0.3), back(8.9, 6.4, 1.65, 0, 1.34), front(13.8, 6.1, 1.5)), { ease: 'linear' }),
        key(16, mix(slam(1), back(9.4, 6.4, 1.55, 0, 1.2), front(14.0, 6.1, 1.15, 16)), { ease: 'out' }),
        // The wake breaks into drops and a feather settles after him.
        key(17, mix(slam(0.9), back(0.6, 7.2, 1.7), front(0.4, 9.6, 1.05, 30)), {
          ease: 'out',
          swaps: { ...ANGRY, ...WINGS, fxBack: 'fxSplashEnd', fx1: 'fxFeather' },
        }),
        key(
          21,
          mix(
            wings(
              strike({ lean: 26, shift: 2.6, head: [7.0, -6.6], aim: 6, feet: [-2.8, 2.7], toes: [46, 0] }),
              [186, 1.05],
              [198, 1],
            ),
            back(-1.2, 5.4, 1.5),
            front(-2.6, 9.2, 1.05, -8),
          ),
          { ease: 'inOut' },
        ),
        key(23, undefined, { swaps: { ...ANGRY, ...WINGS, fx1: 'fxFeather' } }),
        key(
          30,
          mix(
            wings(
              strike({ lean: 10, shift: 1.0, drop: 0.15, head: [2.9, -7.4], aim: 6, feet: [-1.6, 1.5] }),
              [180, 0.95],
              [188, 0.9],
            ),
            front(-4.6, 1.1, 1.0, 24),
          ),
          { ease: 'inOut', swaps: { ...ANGRY, ...WINGS } },
        ),
        key(35, undefined, { swaps: ANGRY }),
        key(40, PROUD, { swaps: {} }),
        key(47, STAND),
      ],
    },
    { floor: 'feet' },
  ],
  /** Takeoff: sunk right down, then up off the floor with everything he has. */
  usmash: () => [
    {
      length: 43,
      active: [[10, 13]],
      swaps: { ...STRAIN, ...WINGS },
      keys: [
        key(0, wings(STAND, [184, 1.0], [190, 1.0]), { ease: 'out' }),
        key(
          6,
          wings(
            strike({ drop: 1.35, squash: [1.2, 0.73], head: [0.7, -6.1], aim: 10, feet: [-1.6, 1.2] }),
            [142, 1.08],
            [128, 1.04],
          ),
          {
            ease: 'in',
          },
        ),
        key(
          8,
          mix(
            wings(
              strike({
                drop: -0.4,
                squash: [0.94, 1.1],
                head: [0.6, -9.2],
                aim: -50,
                feet: [-0.9, 0.6],
                toes: [44, 36],
              }),
              [226, 1.2],
              [226, 1.14],
            ),
            back(-0.2, 7.4, 6.2, -100, 7.0),
            front(0, splashY(0.6), 0.6),
          ),
          { ease: 'linear', swaps: { ...SHOUT, ...WINGS, ...SMEAR, fx1: 'fxSplash' } },
        ),
        key(
          9,
          mix(
            takeoff([-3.7, -12.3], [3.7, -12.6]),
            back(0, 8.6, 6.9, -84, 7.4),
            front(0, splashY(1.05), 1.05),
          ),
          { ease: 'linear' },
        ),
        key(12, undefined, { swaps: { ...SHOUT, ...WINGS, ...SMEAR, fx1: 'fxSplashEnd' } }),
        key(
          13,
          mix(
            takeoff([-3.3, -12.8], [3.4, -13.0], 0.12),
            back(0, 8.9, 7.1, -76, 7.4),
            front(0, 2.4, 1.15),
            front2(3.6, 14.2, 1.05, 40),
          ),
          { ease: 'out' },
        ),
        key(14, undefined, { swaps: { ...SHOUT, ...WINGS, fx1: 'fxSplashEnd', fx2: 'fxFeather' } }),
        key(
          23,
          mix(
            wings(
              trail(
                strike({ drop: -0.7, squash: [0.98, 1.03], head: [0.5, -8.9], aim: -14, feet: null }),
                -0.2,
                2.35,
                34,
              ),
              [214, 1.05],
              [232, 1.0],
            ),
            front(0, 1.2, 0.3),
            front2(7.0, 9.4, 1.0, 130),
          ),
        ),
        key(24, undefined, { swaps: { ...ANGRY, ...WINGS, fx2: 'fxFeather' } }),
        key(
          29,
          mix(
            wings(mix(CROUCH, { body: { sy: 0.86 } }), [192, 1.0], [208, 1.0]),
            front2(7.6, 3.6, 0.85, 190),
          ),
          { ease: 'out' },
        ),
        key(34, undefined, { swaps: { ...ANGRY, ...WINGS } }),
        key(37, wings(PROUD, [178, 0.9], [184, 0.9])),
        key(38, undefined, { swaps: {} }),
        key(43, STAND),
      ],
    },
    { floor: 'lift', loose: false },
  ],
  /** Wing Sweep: both wings scythe out along the floor and throw water up on each side. */
  dsmash: () => [
    {
      length: 41,
      active: [[7, 8]],
      swaps: { ...STRAIN, ...WINGS },
      keys: [
        key(0, wings(STAND, [214, 1.0], [246, 1.0]), { ease: 'out' }),
        key(
          3,
          wings(
            strike({ lean: -4, drop: -0.1, squash: [0.95, 1.06], head: [0.1, -8.0], aim: -10 }),
            [246, 1.15],
            [286, 1.12],
          ),
          { ease: 'in' },
        ),
        key(6, mix(sweep(8.3, 2.2), front(8.6, splashY(0.7), 0.7), front2(-8.6, splashY(0.7), 0.7)), {
          ease: 'linear',
          swaps: { ...SHOUT, ...WINGS, fx1: 'fxSplash', fx2: 'fxSplash' },
        }),
        key(8, mix(sweep(8.7, 1.75), front(9.6, splashY(1.35), 1.35), front2(-9.6, splashY(1.35), 1.35)), {
          ease: 'out',
        }),
        key(11, undefined, { swaps: { ...SHOUT, ...WINGS, fx1: 'fxSplashEnd', fx2: 'fxSplashEnd' } }),
        key(13, mix(wings(SWEPT, [182, 1.3], [-2, 1.3]), front(10.6, 2.6, 1.4), front2(-10.6, 2.6, 1.4)), {
          ease: 'inOut',
        }),
        key(16, undefined, { swaps: { ...ANGRY, ...WINGS, fx1: 'fxSplashEnd', fx2: 'fxSplashEnd' } }),
        key(
          20,
          mix(
            wings(
              strike({ drop: 0.9, squash: [1.1, 0.88], head: [0.7, -6.7], aim: 2, feet: [-1.5, 1.2] }),
              [160, 1.05],
              [40, 1.0],
            ),
            front(11, 1.4, 0.4),
            front2(-11, 1.4, 0.4),
          ),
        ),
        key(21, undefined, { swaps: { ...ANGRY, ...WINGS } }),
        key(29, wings(EASY, [150, 0.9], [110, 0.9])),
        key(33, undefined, { swaps: {} }),
        key(36, PROUD),
        key(41, STAND),
      ],
    },
    { floor: 'feet' },
  ],
  /** Feather Spin: rolled up tight, whirling, shedding feathers and water. */
  nair: () => [
    {
      length: 39,
      active: [
        [4, 6],
        [7, 22],
      ],
      swaps: ANGRY,
      keys: [
        key(0, wings(air({ body: { sy: 0.94, sx: 1.05, rot: -14 } }), [196, 1], [214, 1]), { ease: 'in' }),
        key(2, mix(ball(34), ring(34, 0.55)), {
          ease: 'linear',
          swaps: { ...STRAIN, fxBack: 'fxSpin', fx1: 'fxFeathers' },
        }),
        key(4, mix(ball(120), ring(120, 0.95)), { ease: 'linear' }),
        key(9, mix(ball(320), ring(320, 1.04)), { ease: 'linear' }),
        key(15, mix(ball(520), ring(520, 1.0)), { ease: 'linear' }),
        key(22, mix(ball(690), ring(690, 1.02)), { ease: 'out' }),
        key(23, undefined, { swaps: { ...ANGRY, ...WINGS, fx1: 'fxFeathers' } }),
        key(
          28,
          mix(
            wings(
              air({ body: { rot: 728, sy: 1.08, sx: 0.95 }, head: { rot: -6 } }, 20, 34),
              [206, 1.1],
              [228, 1.05],
            ),
            { fx1: fx(-0.3, -4.2, 1.4, 660) },
          ),
          {
            ease: 'out',
          },
        ),
        key(30, undefined, { swaps: { ...ANGRY, ...WINGS } }),
        key(39, wings(air({ body: { rot: 722 }, head: { rot: 4 } }, 34, 20), [214, 1.04], [236, 1])),
      ],
    },
    { loose: true },
  ],
  /** Dive Header: snaps forwards at the waist, forehead first. */
  fair: () => [
    {
      length: 37,
      active: [[9, 12]],
      swaps: { ...ANGRY, ...WINGS },
      keys: [
        key(0, wings(air({ body: { rot: -10 }, head: { rot: -8 } }), [200, 1], [220, 1]), { ease: 'out' }),
        key(
          5,
          wings(
            trail(strike({ lean: -30, shift: -0.4, feet: null, head: [-1.7, -7.7], aim: -30 }), 0.9, 1.9, 6),
            [226, 1.08],
            [250, 1.02],
          ),
          {
            ease: 'in',
            swaps: { ...PUFF, ...WINGS },
          },
        ),
        key(
          8,
          mix(
            wings(
              trail(
                strike({
                  lean: 70,
                  shift: 0.8,
                  feet: null,
                  head: [6.0, -4.1],
                  aim: 34,
                  squash: [1.08, 0.95],
                }),
                -1.9,
                0.35,
                150,
              ),
              [212, 1.1],
              [228, 1.04],
            ),
            back(0.9, 6.6, 6.2, -24, 5.6),
          ),
          { ease: 'linear', swaps: { ...SHOUT, ...SMEAR, ...WINGS } },
        ),
        key(
          12,
          mix(
            wings(
              trail(strike({ lean: 76, shift: 0.9, feet: null, head: [6.1, -4.0], aim: 38 }), -2.0, 0.1, 166),
              [220, 1.1],
              [236, 1.04],
            ),
            back(0.9, 6.2, 6.4, -4, 5.2),
          ),
          { ease: 'out' },
        ),
        key(13, undefined, { swaps: { ...ANGRY, ...WINGS } }),
        key(
          20,
          wings(
            trail(strike({ lean: 44, shift: 0.5, feet: null, head: [4.4, -6.0], aim: 12 }), -1.2, 1.5, 100),
            [206, 1.05],
            [224, 1],
          ),
        ),
        key(28, wings(air({ body: { rot: 10 }, head: { rot: -4 } }), [204, 1.02], [226, 0.98]), {
          swaps: WINGS,
        }),
        key(37, wings(air({ body: { rot: 2 }, head: { rot: 4 } }, 34, 20), [214, 1.04], [236, 1])),
      ],
    },
    { loose: true },
  ],
  /** Web Kick: a mule kick with both feet, toes spread. */
  bair: () => [
    {
      length: 35,
      active: [
        [8, 10],
        [11, 15],
      ],
      swaps: { ...ANGRY, ...WINGS },
      keys: [
        key(0, wings(air({ body: { rot: 12 } }), [150, 1], [130, 1]), { ease: 'out' }),
        key(
          5,
          wings(
            tucked({ body: { rot: 40, sx: 1.05, sy: 0.95, x: 0.5 }, head: { y: 0.8, x: -0.1, rot: -18 } }),
            [96, 0.95],
            [70, 0.9],
          ),
          {
            ease: 'in',
            swaps: { ...STRAIN, ...WINGS, ...WEB },
          },
        ),
        key(7, mix(kick(74, -7.35, -4.35, -7.1, -3.1), back(-5.2, 3.9, 1.05, 180, 0.95)), {
          ease: 'linear',
          swaps: { ...SHOUT, ...WINGS, ...WEB, ...LUNGED },
        }),
        key(10, mix(kick(77, -7.55, -4.35, -7.3, -3.1), back(-6.0, 3.9, 0.9, 180, 0.6)), { ease: 'linear' }),
        key(11, undefined, { swaps: { ...ANGRY, ...WINGS, ...WEB } }),
        key(15, kick(70, -6.75, -4.3, -6.65, -3.2), { ease: 'out' }),
        key(
          21,
          wings(
            trail({ body: { rot: 40, x: 0.5 }, head: { rot: -30 } }, -1.8, 1.4, 110),
            [80, 1],
            [56, 0.95],
          ),
        ),
        key(22, undefined, { swaps: { ...ANGRY, ...WINGS } }),
        key(29, wings(air({ body: { rot: 10 } }), [160, 1], [150, 1]), { swaps: WINGS }),
        key(35, wings(air({ body: { rot: 2 }, head: { rot: 4 } }, 34, 20), [214, 1.04], [236, 1])),
      ],
    },
    { loose: true },
  ],
  /** Beak Snap: neck coiled right down, then the beak snapped shut at the sky. */
  uair: () => {
    const snap = (k: number): Pose =>
      wings(
        strike({
          lean: -10,
          drop: -0.1 * k,
          squash: [0.92, 1.12],
          feet: null,
          head: [0.65, -9.75 - k * 0.1],
          aim: -80 + k * 2,
        }),
        [128, 1.12],
        [96, 1.06],
      );
    return [
      {
        length: 31,
        active: [[5, 8]],
        swaps: { ...LOOK_UP, ...WINGS },
        keys: [
          key(
            0,
            wings(
              air({ body: { sy: 0.92, sx: 1.07, y: 0.2 }, head: { y: 0.75, rot: -16 } }, 40, 20),
              [200, 1.0],
              [222, 1.0],
            ),
            { ease: 'in' },
          ),
          key(2, undefined, { swaps: { ...SHOUT, ...WINGS } }),
          key(4, mix(snap(0), back(0.6, 9.6, 0.9, -84, 0.85)), {
            ease: 'linear',
            swaps: { ...SHOUT, ...WINGS, ...LUNGED },
          }),
          key(5, undefined, { swaps: { ...PECK, ...WINGS, ...LUNGED } }),
          key(8, mix(snap(1), back(0.6, 10.2, 0.8, -82, 0.5)), { ease: 'out' }),
          key(9, undefined, { swaps: { ...ANGRY, ...WINGS } }),
          key(
            17,
            wings(air({ body: { rot: -4 }, head: { rot: -20, y: 0.1 } }, 50, 40), [176, 1.0], [182, 1.0]),
          ),
          key(22, undefined, { swaps: WINGS }),
          key(31, wings(air({ body: { rot: 2 }, head: { rot: 4 } }, 34, 20), [214, 1.04], [236, 1])),
        ],
      },
      { loose: true },
    ];
  },
  /** Foot Stomp: the knee hauled right up, then a big webbed foot straight down. */
  dair: () => [
    {
      length: 45,
      active: [
        [12, 14],
        [15, 20],
      ],
      swaps: { ...ANGRY, ...WINGS },
      keys: [
        key(0, wings(air(), [196, 1], [214, 1]), { ease: 'out' }),
        key(8, wings(stomp(-2.9, -34, -16), [226, 1.05], [262, 1.0]), {
          ease: 'in',
          swaps: { ...STRAIN, ...WINGS, ...WEB_F },
        }),
        key(11, mix(wings(stomp(0.55, 58), [236, 1.12], [286, 1.06]), back(1.2, 2.6, 0.95, 90, 0.8)), {
          ease: 'linear',
          swaps: { ...SHOUT, ...WINGS, ...WEB_F, ...LUNGED },
        }),
        key(
          14,
          mix(
            wings(stomp(0.6, 60), [238, 1.12], [288, 1.06]),
            back(1.2, 1.8, 0.8, 90, 0.5),
            front(1.2, -0.6, 0.5),
          ),
          { ease: 'linear' },
        ),
        key(15, undefined, { swaps: { ...LOOK_DOWN, ...WINGS, ...WEB_F, fx1: 'fxSplashEnd' } }),
        key(20, mix(wings(stomp(0.45, 62), [232, 1.08], [278, 1.03]), front(1.2, -1.2, 1.25)), {
          ease: 'out',
        }),
        key(22, undefined, { swaps: { ...ANGRY, ...WINGS } }),
        key(33, wings(air({ body: { rot: -4 }, head: { rot: 4 } }), [208, 1.02], [236, 1]), { swaps: WINGS }),
        key(45, wings(air({ body: { rot: 2 }, head: { rot: 4 } }, 34, 20), [214, 1.04], [236, 1])),
      ],
    },
    { loose: true },
  ],
  grab: grabbing(33, 6, 8, [4.5, -5.95]),
  dashGrab: grabbing(41, 9, 11, [5.2, -5.9]),
  pivotGrab: grabbing(36, 10, 12, [5.7, -5.9]),
  pummel: () => [
    {
      length: 6,
      active: [[1, 1]],
      swaps: { ...ANGRY, ...WINGS },
      keys: [
        key(
          0,
          wings(
            strike({ lean: 16, shift: 0.5, head: [3.7, -6.3], aim: 18, feet: [-1.7, 1.05] }),
            [186, 1],
            [206, 0.95],
          ),
          {
            ease: 'out',
            swaps: { ...PECK, ...WINGS },
          },
        ),
        key(
          3,
          wings(
            strike({ lean: 2, shift: 0.1, head: [2.5, -6.9], aim: 0, feet: [-1.7, 1.05] }),
            [196, 1],
            [214, 0.95],
          ),
          {
            ease: 'inOut',
            swaps: { ...ANGRY, ...WINGS },
          },
        ),
        key(
          6,
          wings(
            strike({ lean: 8, shift: 0.3, head: [3.0, -6.5], aim: 10, feet: [-1.7, 1.05] }),
            [180, 1],
            [210, 0.95],
          ),
        ),
      ],
    },
    { floor: 'feet' },
  ],
  /** Head Toss: hauled back over his shoulder, then flung with the whole neck. */
  fthrow: () => [
    {
      length: 29,
      active: [[12, 12]],
      swaps: { ...STRAIN, ...WINGS },
      keys: [
        key(
          0,
          wings(
            strike({ lean: 8, shift: 0.3, head: [3.0, -6.5], aim: 10, feet: [-1.7, 1.05] }),
            [180, 1],
            [210, 0.95],
          ),
          { ease: 'inOut' },
        ),
        key(
          8,
          wings(
            strike({
              lean: -22,
              shift: -0.7,
              drop: 0.3,
              head: [-1.4, -8.1],
              aim: -32,
              feet: [-1.6, 1.1],
              toes: [0, -14],
            }),
            [216, 1.05],
            [242, 1],
          ),
          {
            ease: 'in',
          },
        ),
        key(
          12,
          mix(
            wings(
              strike({ lean: 28, shift: 1.4, head: [6.0, -6.9], aim: -8, feet: [-2.2, 1.9], toes: [42, 0] }),
              [188, 1.1],
              [204, 1.05],
            ),
            back(0.4, 6.2, 6.6, -40, 6.0),
          ),
          {
            ease: 'out',
            swaps: { ...SHOUT, ...WINGS, ...SMEAR },
          },
        ),
        key(14, undefined, { swaps: { ...SHOUT, ...WINGS } }),
        key(
          18,
          wings(
            strike({ lean: 18, shift: 1.0, head: [4.4, -7.2], aim: 4, feet: [-1.9, 1.7], toes: [20, 0] }),
            [184, 1],
            [196, 0.95],
          ),
          {
            swaps: { ...ANGRY, ...WINGS },
          },
        ),
        key(24, PROUD, { swaps: {} }),
        key(29, STAND),
      ],
    },
    { floor: 'feet' },
  ],
  /** Wing Fling: spins on his heel and slings them behind him with a wing. */
  bthrow: () => [
    {
      length: 41,
      active: [[22, 22]],
      swaps: { ...STRAIN, ...WINGS },
      keys: [
        key(
          0,
          wings(
            strike({ lean: 8, shift: 0.3, head: [3.0, -6.5], aim: 10, feet: [-1.7, 1.05] }),
            [180, 1],
            [210, 0.95],
          ),
          { ease: 'inOut' },
        ),
        key(7, wings(strike({ lean: -8, drop: 0.3, head: [1.6, -7.2], aim: -4 }), [150, 1.05], [120, 1])),
        key(
          11,
          mix(wings(strike({ drop: 0.4, squash: [1.04, 0.94] }), [112, 1.1], [96, 1.0]), {
            base: { sx: 0.45 },
          }),
          {
            ease: 'linear',
            swaps: { ...BLINK, ...WINGS },
          },
        ),
        key(
          12,
          mix(wings(strike({ drop: 0.4, squash: [1.04, 0.94] }), [112, 1.1], [96, 1.0]), {
            base: { sx: -0.45 },
          }),
          { ease: 'out' },
        ),
        key(
          17,
          mix(
            wings(
              strike({ lean: -14, shift: -0.4, drop: 0.35, head: [-0.8, -7.6], aim: -12, feet: [-1.4, 1.0] }),
              [218, 1.15],
              [196, 1.0],
            ),
            { base: { sx: -1 } },
          ),
          {
            ease: 'in',
            swaps: { ...STRAIN, ...WINGS },
          },
        ),
        key(
          22,
          mix(
            wings(
              strike({ lean: 18, shift: 0.9, head: [2.8, -7.2], aim: 0, feet: [-1.9, 1.8], toes: [36, 0] }),
              [-14, 1.5, 1.15],
              [204, 1.0],
            ),
            { base: { sx: -1 } },
            { fx3: { x: 0.4, y: -6.6, rot: 32, sx: -6.6, sy: 6.6 } },
          ),
          { ease: 'out', swaps: { ...SHOUT, ...WINGS, ...SMEAR } },
        ),
        key(24, undefined, { swaps: { ...SHOUT, ...WINGS } }),
        key(
          29,
          mix(
            wings(
              strike({ lean: 12, shift: 0.7, head: [2.2, -7.4], aim: 4, feet: [-1.6, 1.5] }),
              [46, 1.05],
              [192, 0.95],
            ),
            { base: { sx: -1 } },
          ),
          {
            swaps: { ...ANGRY, ...WINGS },
          },
        ),
        key(34, mix(wings(PROUD, [150, 0.9], [184, 0.9]), { base: { sx: -1 } })),
        // A hop back round to the way the engine has him facing.
        key(36, mix(wings(PROUD, [170, 0.95], [184, 0.9]), { base: { sx: -0.45, y: -0.35 } }), {
          ease: 'linear',
          swaps: { ...BLINK, ...WINGS },
        }),
        key(37, mix(wings(PROUD, [178, 0.95], [184, 0.9]), { base: { sx: 0.45, y: -0.35 } }), {
          ease: 'out',
        }),
        key(39, PROUD, { swaps: {} }),
        key(41, STAND),
      ],
    },
    { floor: 'feet' },
  ],
  /** Carry & Drop: flaps up with them in his beak, tosses them higher, and drops back down. */
  uthrow: () => {
    const up = (y: number, f: number, b: number, sy: number, aim: number, toes: number): Pose =>
      mix(
        wings(
          air({ body: { sy, sx: 2 - sy, rot: -4 }, head: { rot: aim } }, toes + 10, toes),
          [f, 1.22, 1.08],
          [b, 1.16, 1.04],
        ),
        { base: { y } },
      );
    return [
      {
        length: 45,
        active: [[24, 24]],
        swaps: { ...STRAIN, ...WINGS },
        keys: [
          key(
            0,
            wings(
              strike({ lean: 8, shift: 0.3, head: [3.0, -6.5], aim: 10, feet: [-1.7, 1.05] }),
              [180, 1],
              [210, 0.95],
            ),
            { ease: 'inOut' },
          ),
          key(
            6,
            wings(
              strike({ drop: 1.0, squash: [1.14, 0.83], head: [2.4, -5.8], aim: -26, feet: [-1.5, 1.2] }),
              [210, 1.1],
              [226, 1.05],
            ),
            { ease: 'linear' },
          ),
          key(10, up(-2.0, 106, 88, 1.1, -34, 84), { ease: 'inOut' }),
          key(15, up(-3.2, 222, 238, 0.95, -28, 40), { ease: 'linear' }),
          key(19, up(-4.6, 104, 86, 1.1, -30, 84), { ease: 'inOut' }),
          key(22, up(-5.0, 176, 176, 0.95, -20, 46), { ease: 'linear' }),
          key(24, mix(up(-5.4, 132, 116, 1.12, -66, 80), { fx3: fx(0.6, -15, 0.85, -84, 0.7) }), {
            ease: 'out',
            swaps: { ...SHOUT, ...WINGS, ...LUNGED },
          }),
          key(26, undefined, { swaps: { ...LOOK_UP, ...WINGS } }),
          key(33, up(-3.0, 214, 236, 1.0, -8, 30), { ease: 'linear' }),
          key(38, wings(mix(CROUCH, { body: { sy: 0.76, sx: 1.17, y: 1.15 } }), [196, 1], [212, 0.95]), {
            ease: 'out',
            swaps: { ...ANGRY, ...WINGS },
          }),
          key(42, wings(PROUD, [180, 0.92], [184, 0.9]), { swaps: {} }),
          key(45, STAND),
        ],
      },
      { floor: 'feet' },
    ];
  },
  /** Double Stomp: jumps on them, twice. */
  dthrow: () => {
    const rear = (x: number, y: number): Pose =>
      mix(wings(stomp(-2.7, -30, -12), [230, 1.08], [262, 1.02]), { base: { x, y } });
    return [
      {
        length: 37,
        active: [[20, 20]],
        swaps: { ...ANGRY, ...WINGS },
        keys: [
          key(
            0,
            wings(
              strike({ lean: 8, shift: 0.3, head: [3.0, -6.5], aim: 10, feet: [-1.7, 1.05] }),
              [180, 1],
              [210, 0.95],
            ),
            { ease: 'inOut' },
          ),
          key(6, rear(1.2, -1.6), { ease: 'linear', swaps: { ...STRAIN, ...WINGS, ...WEB_F } }),
          key(9, mix(stamp(1.4, 0.8), { base: { x: 1.2 } }, front(3.6, puffY(0.6), 0.6)), {
            ease: 'out',
            swaps: { ...SHOUT, ...WINGS, ...WEB_F, fx1: 'fxPuff' },
          }),
          key(11, mix(stamp(1.4, 0.4), { base: { x: 1.2 } }, front(4.4, 1.1, 0.8)), { ease: 'inOut' }),
          key(13, undefined, { swaps: { ...STRAIN, ...WINGS, ...WEB_F } }),
          key(16, mix(rear(1.4, -2.3), front(4.8, 1.2, 0)), { ease: 'linear' }),
          key(
            20,
            mix(
              stamp(1.6, 1.1),
              { base: { x: 1.4 } },
              front(4.2, splashY(1.1), 1.1),
              front2(-1.4, puffY(0.8), 0.8),
            ),
            {
              ease: 'out',
              swaps: { ...SHOUT, ...WINGS, ...WEB_F, fx1: 'fxSplash', fx2: 'fxPuff' },
            },
          ),
          key(23, undefined, { swaps: { ...ANGRY, ...WINGS, ...WEB_F, fx1: 'fxSplashEnd', fx2: 'fxPuff' } }),
          key(26, mix(stamp(1.6, 0.4), { base: { x: 1.3 } }, front(5.0, 2.2, 1.0), front2(-2.4, 1.2, 0.5))),
          key(28, undefined, { swaps: ANGRY }),
          key(32, mix(PROUD, { base: { x: 0.4 } }), { swaps: {} }),
          key(37, STAND),
        ],
      },
      { floor: 'feet' },
    ];
  },
  getupAttack: () => [
    {
      length: 45,
      active: [
        [17, 18],
        [25, 26],
      ],
      swaps: { ...STRAIN, ...WINGS },
      keys: [
        key(0, wings(mix(CROUCH, { base: { rot: -40, x: 1.6, y: -0.2 } }), [150, 1.0], [210, 1.0]), {
          ease: 'inOut',
        }),
        key(
          10,
          wings(
            strike({
              lean: -14,
              shift: -0.3,
              drop: 0.9,
              squash: [1.08, 0.9],
              head: [-0.9, -6.6],
              aim: -12,
              feet: [-1.4, 0.8],
            }),
            [204, 1.0],
            [220, 1.0],
          ),
          {
            ease: 'in',
            swaps: { ...ANGRY, ...WINGS },
          },
        ),
        key(16, mix(GROUND_PECK, back(4.0, 3.4, 0.85)), {
          ease: 'linear',
          swaps: { ...PECK, ...WINGS, ...LUNGED },
        }),
        key(18, GROUND_PECK, { ease: 'inOut', swaps: { ...ANGRY, ...WINGS } }),
        key(
          20,
          mix(
            wings(
              strike({ drop: 0.9, squash: [1.08, 0.9], head: [0.3, -6.6], aim: 0, feet: [-1.0, 0.8] }),
              [200, 1.0],
              [210, 1.0],
            ),
            { base: { sx: 0.45 } },
          ),
          {
            ease: 'linear',
          },
        ),
        key(
          21,
          mix(
            wings(
              strike({ drop: 0.9, squash: [1.08, 0.9], head: [0.3, -6.6], aim: 0, feet: [-1.0, 0.8] }),
              [200, 1.0],
              [210, 1.0],
            ),
            { base: { sx: -0.45 } },
          ),
          {
            ease: 'linear',
          },
        ),
        key(
          24,
          mix(GROUND_PECK, { base: { sx: -1 }, fx3: { x: -4.0, y: -3.4, rot: 0, sx: -0.85, sy: 0.85 } }),
          {
            ease: 'linear',
            swaps: { ...PECK, ...WINGS, ...LUNGED },
          },
        ),
        key(26, mix(GROUND_PECK, { base: { sx: -1 } }), { ease: 'inOut', swaps: { ...ANGRY, ...WINGS } }),
        key(32, mix(wings(CROUCH, [186, 1], [196, 0.95]), { base: { sx: -1 } }), { ease: 'in' }),
        key(35, mix(CROUCH, { base: { sx: -0.45 }, body: { sy: 0.92, sx: 1.04, y: 0.4 } }), {
          ease: 'step',
          swaps: BLINK,
        }),
        key(36, mix(CROUCH, { base: { sx: 0.45 }, body: { sy: 0.96, sx: 1.02, y: 0.2 } }), { ease: 'out' }),
        key(40, PROUD, { swaps: {} }),
        key(45, STAND),
      ],
    },
    { floor: 'lift' },
  ],
  /** Up over the lip (clips.ts adds the climb) and into them with a wing slap. */
  ledgeAttack: () => [
    {
      length: 55,
      swaps: { ...STRAIN, ...WINGS },
      keys: [
        key(12, wings(mix(CROUCH, { body: { rot: 8 } }), [204, 1.0], [220, 1.0]), {
          ease: 'out',
          swaps: { ...ANGRY, ...WINGS },
        }),
        key(
          16,
          wings(
            strike({ lean: -16, shift: -0.3, head: [-0.8, -7.8], aim: -14, feet: [-1.3, 0.9] }),
            [240, 1.1],
            [226, 1.0],
          ),
          { ease: 'linear' },
        ),
        key(
          19,
          mix(
            wings(
              strike({ lean: 22, shift: 1.6, head: [5.7, -7.2], aim: 2, feet: [-2.2, 2.0], toes: [38, 0] }),
              [356, 1.5, 1.1],
              [204, 1.0],
            ),
            back(1.6, 6.4, 6.6, -34, 5.8),
          ),
          { ease: 'linear', swaps: { ...SHOUT, ...WINGS, ...SMEAR } },
        ),
        key(
          24,
          wings(
            strike({ lean: 18, shift: 1.4, head: [5.3, -7.2], aim: 6, feet: [-2.1, 1.9], toes: [30, 0] }),
            [394, 1.3],
            [200, 1.0],
          ),
          {
            ease: 'inOut',
            swaps: { ...ANGRY, ...WINGS },
          },
        ),
        key(
          36,
          wings(
            strike({ lean: 8, shift: 0.6, drop: 0.2, head: [1.8, -7.4], aim: 4, feet: [-1.4, 1.2] }),
            [488, 0.95],
            [190, 0.95],
          ),
        ),
        key(42, undefined, { swaps: ANGRY }),
        key(47, PROUD, { swaps: {} }),
        key(55, STAND),
      ],
    },
  ],
  /** Seeds: cheeks filled, then spat out one, two, three. */
  neutralB: () => {
    const load = strike({ lean: -12, shift: -0.3, head: [-0.5, -7.75], aim: -12 });
    return [
      {
        length: 32,
        swaps: ANGRY,
        keys: [
          key(0, STAND, { ease: 'out' }),
          key(3, undefined, { swaps: PUFF }),
          key(8, load, { ease: 'in' }),
          ...[10, 15, 20].flatMap((frame) => [
            key(
              frame,
              mix(
                strike({ lean: 14, shift: 0.3, head: [3.0, -6.75], aim: 2, squash: [1.05, 0.97] }),
                front2(7.2, 6.5, 0.5),
              ),
              {
                ease: 'out',
                swaps: { ...SHOUT, fx2: 'fxQuack' },
              },
            ),
            key(
              frame + 3,
              mix(
                strike({ lean: -6, shift: -0.1, head: [0.5, -7.4], aim: -4, squash: [0.98, 1.02] }),
                front2(8.6, 6.5, 0.75),
              ),
              { ease: 'in', swaps: PUFF },
            ),
          ]),
          key(25, undefined, { swaps: ANGRY }),
          key(28, PROUD, { swaps: {} }),
          key(32, STAND),
        ],
      },
      { floor: 'feet' },
    ];
  },
  /** Flight Training: a beat every eight frames all the way up, water and feathers falling away below. */
  upB: () => [
    {
      length: 51,
      swaps: { ...LOOK_UP, ...WINGS },
      keys: [
        key(0, STAND, { ease: 'out' }),
        key(
          3,
          mix(
            wings(mix(CROUCH, { head: { rot: -14 } }), [222, 1.15], [240, 1.1]),
            front(-0.3, splashY(0.5), 0.5),
          ),
          {
            ease: 'linear',
            swaps: { ...STRAIN, ...WINGS, fx1: 'fxSplash' },
          },
        ),
        key(6, mix(climb('low', 0.6), front(-0.3, -1.6, 1.2)), {
          ease: 'linear',
          swaps: { ...SHOUT, ...WINGS, fxBack: 'fxSpeed', fx1: 'fxSplash' },
        }),
        key(9, undefined, { swaps: { ...SHOUT, ...WINGS, fxBack: 'fxSpeed', fx1: 'fxSplashEnd' } }),
        ...[10, 18, 26, 34].flatMap((f, i) => [
          key(f, mix(climb('top', 1.25), i ? front(-2.6, 3.8, 0.5, -30) : front(-0.3, -9, 1.0)), {
            ease: 'linear',
            swaps: {
              ...LOOK_UP,
              ...WINGS,
              fxBack: 'fxSpeed',
              ...(i ? { fx1: 'fxFeather' } : { fx1: 'fxSplashEnd' }),
            },
          }),
          key(f + 1, undefined, {
            swaps: { ...LOOK_UP, ...WINGS, fxBack: 'fxSpeed', ...(i && { fx1: 'fxFeather' }) },
          }),
          key(f + 4, mix(climb('low', 1.0), front(-3.4, -1.5, 0.95, 60 + i * 20)), { ease: 'linear' }),
          // Gone before the next beat throws a new one.
          key(f + 5, undefined, { swaps: { ...LOOK_UP, ...WINGS, fxBack: 'fxSpeed' } }),
        ]),
        key(42, mix(climb('top', 0.7), front(-3.6, -4, 0.5, 200)), {
          ease: 'inOut',
          swaps: { ...LOOK_UP, ...WINGS },
        }),
        key(
          47,
          wings(
            air({ body: { rot: 2, sy: 1.03 }, head: { rot: 14, y: 0.25 } }, 70, 60),
            [236, 1.0],
            [268, 0.96],
          ),
          {
            ease: 'linear',
            swaps: { ...LOOK_DOWN, ...WINGS },
          },
        ),
        key(50, undefined, { swaps: { ...DIZZY, ...WINGS } }),
        key(51, SPENT),
      ],
    },
    { loose: true, wind: (f) => [0, f < 4 || f > 44 ? 0 : -2.65 + (f - 4) * 0.02] },
  ],
  downB: () => [
    {
      length: 71,
      active: [
        [10, 44],
        [45, 58],
      ],
      swaps: { ...ANGRY, ...WINGS },
      keys: [
        key(0, STAND, { ease: 'out' }),
        key(3, poise(0), { ease: 'out', swaps: { ...LOOK_DOWN, ...WINGS } }),
        key(6, poise(1), { ease: 'linear', swaps: { ...ANGRY, ...WINGS } }),
        key(
          7,
          wings(
            trail(
              strike({ lean: -6, shift: 0.3, drop: -1.0, head: [0.9, -8.3], aim: -8, feet: null }),
              -0.7,
              1.7,
              95,
            ),
            [230, 1.1],
            [252, 1.05],
          ),
          {
            ease: 'linear',
          },
        ),
        key(
          8,
          wings(
            trail(
              strike({ lean: 34, shift: 1.2, drop: -1.2, head: [3.3, -6.2], aim: 24, feet: null }),
              -1.75,
              0.55,
              150,
            ),
            [230, 1.1],
            [250, 1.05],
          ),
          {
            ease: 'linear',
          },
        ),
        key(9, dive(-4, 0.9), { ease: 'linear', swaps: { ...SHOUT, ...WINGS, ...WEB, fxBack: 'fxSpeed' } }),
        ...[12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42].map((f, i) =>
          key(f, dive(i % 2 ? -11 : 11, i % 2 ? 1.0 : 1.3)),
        ),
        key(44, dive(0, 1.2), { ease: 'linear' }),
        key(
          45,
          mix(
            wings(
              trail(
                strike({
                  lean: 46,
                  shift: 1.6,
                  drop: 0.3,
                  squash: [1.2, 0.84],
                  head: [4.6, -3.1],
                  aim: 28,
                  feet: null,
                }),
                -1.9,
                -1.0,
                206,
              ),
              [214, 1.1],
              [230, 1.05],
            ),
            back(-0.6, 5.4, 1.2, 30),
            { fx1: fx(9.0, -splashY(0.6), 0.6), fx2: fx(-2.4, -puffY(0.4), 0.4) },
          ),
          {
            ease: 'linear',
            swaps: { ...SHOUT, ...WINGS, ...WEB, fxBack: 'fxSpeed', fx1: 'fxSplash', fx2: 'fxPuff' },
          },
        ),
        key(47, mix(slide(1.3, 1.3), { body: { sy: 0.62, sx: 1.38, y: 2.7 } }), { ease: 'out' }),
        key(50, mix(slide(1.2, 1.15), { body: { sy: 0.82, sx: 1.16, y: 1.8 } }), { ease: 'inOut' }),
        key(54, slide(1.0, 1.1), {
          ease: 'inOut',
          swaps: { ...ANGRY, ...WINGS, ...WEB, fxBack: 'fxSpeed', fx1: 'fxSplash', fx2: 'fxPuff' },
        }),
        key(58, slide(0.6, 0.8), { ease: 'out' }),
        key(59, undefined, { swaps: { ...ANGRY, ...WINGS, fx1: 'fxSplashEnd', fx2: 'fxPuff' } }),
        // His feet swing round behind him while the belly is still low, so his toes don't lift him.
        key(
          61,
          mix(
            wings(
              trail(
                strike({
                  lean: 10,
                  shift: 0.6,
                  drop: 1.5,
                  squash: [1.2, 0.78],
                  head: [3.6, -4.6],
                  aim: 0,
                  feet: null,
                }),
                -2.0,
                -0.9,
                90,
              ),
              [192, 1.04],
              [206, 1.0],
            ),
            front(10.2, 1.4, 0.45),
            front2(-4.4, 0.6, 0.4),
          ),
          { ease: 'linear' },
        ),
        key(
          62,
          mix(
            wings(
              trail(
                strike({
                  lean: 10,
                  shift: 0.45,
                  drop: 1.3,
                  squash: [1.18, 0.79],
                  head: [3.0, -5.0],
                  aim: 0,
                  feet: null,
                }),
                -1.7,
                0.1,
                48,
              ),
              [190, 1.03],
              [203, 1.0],
            ),
            front(10.3, 1.4, 0.4),
            front2(-4.5, 0.6, 0.33),
          ),
          { ease: 'linear' },
        ),
        key(
          64,
          mix(
            wings(mix(CROUCH, { body: { rot: 8 } }), [186, 1.0], [198, 1.0]),
            front(10.4, 1.4, 0.3),
            front2(-4.6, 0.6, 0.2),
          ),
          { ease: 'inOut' },
        ),
        key(65, undefined, { swaps: { ...BLINK } }),
        key(68, mix(PROUD, { head: { rot: -4 } }), { swaps: {} }),
        key(71, STAND),
      ],
    },
    {
      floor: 'lift',
      wind: (f) => (f < 9 ? [0, 0] : f < 45 ? [1.5, 2.6] : [Math.max(0, 2.4 - (f - 45) * 0.12), 0]),
    },
  ],
  sideB: () => [
    {
      length: 96,
      active: [
        [18, 25],
        [26, 52],
      ],
      swaps: { ...ANGRY, ...WINGS },
      keys: [
        key(0, STAND, { ease: 'out' }),
        key(4, wings(mix(CROUCH, { head: { rot: 8 } }), [196, 1], [214, 1]), { ease: 'inOut' }),
        key(9, mix(BRACE, fluff(BRACE, 0.85)), {
          ease: 'inOut',
          swaps: { ...STRAIN, ...WINGS, fx1: 'fxRuffle' },
          z: FLUFF_BEHIND,
        }),
        key(13, mix(BRACE, fluff(BRACE, 0.9)), { ease: 'in' }),
        key(
          15,
          mix(
            wings(
              strike({
                lean: 32,
                shift: -1.0,
                drop: 1.4,
                squash: [1.24, 0.74],
                head: [2.5, -3.6],
                aim: 10,
                feet: [-2.4, 1.1],
              }),
              [222, 1.05],
              [240, 1.0],
            ),
            front2(-2.8, splashY(0.5), 0.5),
          ),
          { ease: 'out', swaps: { ...ANGRY, ...WINGS, fx2: 'fxSplash' }, z: {} },
        ),
        key(
          16,
          mix(
            wings(
              strike({
                lean: 50,
                shift: 0.6,
                drop: 0.35,
                squash: [0.94, 1.1],
                head: [4.6, -5.5],
                aim: -2,
                feet: [-3.0, -0.6],
                toes: [60, 50],
              }),
              [200, 1.1],
              [214, 1.05],
            ),
            front2(-3.4, splashY(1.0), 1.0),
          ),
          { ease: 'linear', swaps: { ...SHOUT, ...WINGS, fx2: 'fxSplash' } },
        ),
        // Off the floor: the legs swing back halfway, trailing from frame 19.
        key(17, mix(fly(0, 0.9, [-1.9, 1.2, 120]), front2(-4.6, splashY(1.4), 1.4)), {
          ease: 'linear',
          swaps: { ...SHOUT, ...WINGS, ...WEB, fxBack: 'fxSpeed', fx2: 'fxSplash' },
        }),
        ...[19, 22, 25, 28, 31, 34, 37, 40, 43, 46, 49].map((f, i) =>
          key(f, mix(fly(i % 2 ? -8 : 8, i % 2 ? 1.05 : 1.3), i ? {} : front2(-7, 2.2, 1.2)), {
            ...(i === 0 && { swaps: { ...SHOUT, ...WINGS, ...WEB, fxBack: 'fxSpeed', fx2: 'fxSplashEnd' } }),
            ...(i === 1 && { swaps: { ...SHOUT, ...WINGS, ...WEB, fxBack: 'fxSpeed' } }),
            ...(i === 3 && { swaps: { ...ANGRY, ...WINGS, ...WEB, fxBack: 'fxSpeed' } }),
          }),
        ),
        key(52, fly(0, 1.2), { ease: 'linear' }),
        key(53, mix(slide(1.3, 0.8), { body: { sy: 0.68, sx: 1.32, y: 2.5, rot: 18 } }), {
          ease: 'out',
          swaps: { ...BLINK, ...WINGS, ...WEB, fx1: 'fxSplashEnd', fx2: 'fxPuff' },
        }),
        key(57, mix(slide(1.2, 1.2), { body: { sy: 0.8, sx: 1.18, y: 1.8 } }), { ease: 'inOut' }),
        key(64, slide(0.9, 1.0), {
          ease: 'inOut',
          swaps: { ...STRAIN, ...WINGS, ...WEB, fx2: 'fxPuff' },
        }),
        key(70, slide(0.5, 0.7), {
          ease: 'inOut',
          swaps: { ...STRAIN, ...WINGS, ...WEB, fx2: 'fxPuff' },
        }),
        key(
          72,
          mix(
            wings(
              trail(
                strike({
                  lean: 24,
                  shift: 0.6,
                  drop: 0.7,
                  squash: [1.12, 0.88],
                  head: [3.7, -4.9],
                  aim: 2,
                  feet: null,
                }),
                -1.9,
                0.4,
                150,
              ),
              [198, 1.05],
              [214, 1],
            ),
            front(10, 1.2, 0.5),
            front2(-4.2, 0.6, 0.4),
          ),
          { ease: 'linear', swaps: { ...STRAIN, ...WINGS } },
        ),
        // He hops up onto his feet, legs folded behind him until he is off the floor.
        key(
          73,
          mix(
            wings(
              trail(
                strike({
                  lean: 10,
                  shift: 0.4,
                  drop: 0.2,
                  squash: [1.08, 0.92],
                  head: [2.9, -5.9],
                  aim: -2,
                  feet: null,
                }),
                -1.3,
                0.2,
                105,
              ),
              [200, 1.03],
              [218, 1],
            ),
            front(10.1, 1.2, 0.4),
            front2(-4.3, 0.6, 0.3),
          ),
          { ease: 'linear' },
        ),
        key(
          76,
          wings(
            tucked({ body: { rot: -24, sx: 1.06, sy: 0.96, y: -0.45 }, head: { rot: 4 } }),
            [204, 1],
            [226, 0.95],
          ),
          {
            ease: 'out',
            swaps: { ...BLINK, ...WINGS },
          },
        ),
        key(79, undefined, { swaps: { ...ANGRY, ...WINGS } }),
        key(84, wings(mix(CROUCH, { body: { rot: -6 } }), [184, 1], [196, 0.95]), { ease: 'inOut' }),
        key(87, undefined, { swaps: {} }),
        key(90, PROUD, { ease: 'inOut' }),
        key(96, STAND),
      ],
    },
    { floor: 'lift', wind: (f) => (f < 17 ? [0, 0] : [Math.max(0, 3 - Math.max(0, f - 50) * 0.15), 0]) },
  ],
  /**
   * Running Ram's charge, one clip frame per charge frame (80 for a full charge): the renderer plays it while the move
   * waits on its charge frame. He quivers in the crouch, the feathers stay fluffed up and the glow behind him swells
   * and brightens, flashing a star at the beak once it is full.
   */
  sideBCharge: () => [
    {
      length: 80,
      swaps: { ...STRAIN, ...WINGS, fx1: 'fxRuffle', fxBack: 'fxGlow1' },
      keys: [
        ...Array.from({ length: 20 }, (_, i) => {
          const f = i * 4;
          const level = f / 80;
          const pose = brace((i % 2 ? 1 : -1) * (2 + 5 * level), level);
          const glow = f >= 52 ? 'fxGlow3' : f >= 28 ? 'fxGlow2' : 'fxGlow1';
          return key(f, mix(pose, fluff(pose, 0.9 + 0.32 * level), back(0.6, 4.6, 4 + 5.5 * level)), {
            ease: 'inOut',
            swaps: { ...(f >= 52 ? ANGRY : STRAIN), ...WINGS, fx1: 'fxRuffle', fxBack: glow },
            ...(i === 0 && { z: FLUFF_BEHIND }),
          });
        }),
        key(80, mix(brace(0, 1), fluff(brace(0, 1), 1.22), back(0.6, 4.6, 9.5), front2(7.0, 4.4, 1.0)), {
          swaps: { ...SHOUT, ...WINGS, fx1: 'fxRuffle', fxBack: 'fxGlow3', fx2: 'fxStar' },
        }),
      ],
    },
    { floor: 'lift' },
  ],
};
