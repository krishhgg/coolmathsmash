import { retimeClip } from '../../../render/rig/timing';
import type { AnimClip, Key } from '../../../render/rig/types';
import { stats, TURN_FLIP, TURN_FRAMES } from '../stats';
import { attacks } from './attacks';
import { bake, type Footing } from './bake';
import { AXLE, TRACK, TYRE } from './body';
import type { Pt } from './draw';
import { fullThrottle } from './finalSmash';
import { lazy } from './lazy';
import { flat } from './model';
import {
  AIR,
  ANGRY,
  BACK,
  BLUR,
  CALM,
  DEG,
  DIZZY,
  DOOR,
  DOWN,
  FOCUS,
  HAPPY,
  HURT,
  LOW,
  PARK,
  READY,
  SCARED,
  SHOUT,
  SHUT,
  SLY,
  SQUAT,
  SURPRISED,
  UP,
  WINK,
  at,
  bend,
  face,
  hang,
  holdEffects,
  honk,
  jaw,
  key,
  lean,
  look,
  mix,
  mood,
  pinned,
  roll,
  rolling,
  sag,
  spin,
  squash,
  steer,
  tilt,
  type Pose,
} from './poses';
import { revUp } from './revUp';
import { YAW, level } from './views';

/** Where the back tyres throw dust, and where the front ones lay rubber. */
const REAR = -6.4;
const FRONT = 5.4;

// ---------------------------------------------------------------- ledges

/**
 * Where the front tyre hooks the ledge (rig space): the ledge's top corner while hanging. It matches the engine's
 * hang position: width / 2 + 0.5 out from the corner and 0.85 x height below it (src/sim/movement.ts hangPos).
 */
export const LEDGE_GRIP: [number, number] = [stats.width / 2 + 0.5, -stats.height * 0.85];
const [GX, GY] = LEDGE_GRIP;
/** How far onto the stage the climb and attack getups set his origin (src/sim/actions/ledge.ts). */
const GETUP = stats.width / 2 + 2;
/** On a ledge he is seen nearly side on, so both front tyres sit together, with his head turned to the viewer. */
const SIDE = 18;
const SIDE_ON = face(SIDE - YAW, YAW - SIDE);
const WHEEL: Pt = flat([AXLE.front, TYRE.r, TRACK], level(SIDE));
const BASE = WHEEL[0] - flat([AXLE.back, TYRE.r, TRACK], level(SIDE))[0];
const TALL = 5.2;

const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * The ledge corner in rig space `f` frames into a getup: the engine slides the origin from the hang position to
 * `dist` past the corner by `moveEnd`, rising 1.6 times as fast (src/sim/actions/ledge.ts). Keying the car against
 * the corner keeps it fixed in the world while the origin moves under it.
 */
function corner(f: number, moveEnd: number, dist: number): Pt {
  const t = smooth(Math.min(1, f / moveEnd));
  return [GX - (GX + dist) * t, GY * (1 - Math.min(1, 1.6 * t))];
}

/** The front tyre's centre relative to the corner while hanging: just inside the wall, its tread over the lip. */
const HOOK: Pt = [-0.5, -1.75];
/** How far his body is held off his wheels while he hangs and crawls over the lip, clear of the wall. */
const REACH = 0.85;
const OVER = 1.5;
/** How far past the corner the front tyre is when the car comes level (the rear tyre at the top of the wall). */
const LEVEL = BASE - TYRE.r - 0.05;

/** The car tilted `rot` with its near front tyre's centre at rig point `w`, its body `out` off its wheels. */
function hooked([x, y]: Pt, rot: number, extra: Pose = {}, out = REACH): Pose {
  const [c, s] = [Math.cos(rot * DEG), Math.sin(rot * DEG)];
  const [vx, vy] = [WHEEL[0], -TYRE.r + TALL + out];
  return mix(
    SIDE_ON,
    hang(out),
    { go: { rot, x: x - (vx * c - vy * s), y: y + TALL - (vx * s + vy * c) } },
    extra,
  );
}

/**
 * Climbing the corner at rig point `c`: the front tyre is `u` past it on the stage top and the rear tyre rolls up
 * the wall, so the car comes level at `LEVEL` and drives on from there.
 */
function crawl(c: Pt, u: number, extra: Pose = {}, out = REACH): Pose {
  const cos = Math.min(1, (u + TYRE.r + 0.05) / BASE);
  const lift = lerp(HOOK[1], -TYRE.r, Math.min(1, Math.max(0, (u - HOOK[0]) / 2)));
  return hooked([c[0] + u, c[1] + lift], -Math.acos(cos) / DEG, mix(spin(roll(u - HOOK[0])), extra), out);
}

const HANG = crawl([GX, GY], HOOK[0]);

/** A getup's crawl: hold the hang until `start`, come level by `levelAt`, drive to rest `dist` on by `moveEnd`. */
function climb(moveEnd: number, dist: number, start: number, levelAt: number, step = 2): Key[] {
  const end = WHEEL[0] + dist;
  const u = (f: number) =>
    f <= start
      ? HOOK[0]
      : f <= levelAt
        ? lerp(HOOK[0], LEVEL, smooth((f - start) / (levelAt - start)))
        : lerp(LEVEL, end, 1 - (1 - (f - levelAt) / (moveEnd - levelAt)) ** 2);
  /** His body rises off its wheels to clear the lip, and settles as he drives on. */
  const out = (f: number) =>
    f <= levelAt
      ? lerp(REACH, OVER, smooth(Math.min(1, Math.max(0, (f - start) / (0.6 * (levelAt - start))))))
      : OVER * (1 - smooth((f - levelAt) / (moveEnd - levelAt)));
  const keys: Key[] = [];
  for (let f = 0; f <= moveEnd; f += step)
    keys.push(key(f, crawl(corner(f, moveEnd, dist), u(f), {}, out(f)), { ease: 'linear' }));
  return keys;
}
/** The tyres' turn once a getup's crawl has driven to rest `dist` past the corner. */
const DRIVEN = roll(WHEEL[0] + GETUP - HOOK[0]);

/** A body pose relative to the ledge corner `c`, so it stays put in the world while the origin moves. */
const nearCorner = (c: Pt, x: number, y: number, rot: number, extra: Pose = {}): Pose =>
  mix(SIDE_ON, hang(0), { go: { x: c[0] + x, y: c[1] + y, rot } }, extra);

/** Ledge roll: crawl half way up, spring off the lip in a forward somersault and land 25 units in. */
function ledgeRollKeys(): Key[] {
  const [moveEnd, dist, up, land] = [40, 25, 12, 34];
  const keys: Key[] = [];
  const u = (f: number) => lerp(HOOK[0], 2.5, smooth(Math.min(1, Math.max(0, (f - 2) / (up - 2)))));
  for (let f = 0; f <= up; f += 2)
    keys.push(
      key(f, crawl(corner(f, moveEnd, dist), u(f), {}, lerp(REACH, OVER, f / up)), { ease: 'linear' }),
    );
  const from = crawl([0, 0], 2.5, {}, OVER).go!;
  const turn = roll(2.5 - HOOK[0]);
  for (let f = up + 2; f <= land; f += 2) {
    const s = (f - up) / (land - up);
    const x = lerp(from.x!, dist, s);
    const y = lerp(from.y!, 0, s) - 8.5 * Math.sin(Math.PI * s);
    const extra = mix(spin(turn + 420 * s), hang(OVER * (1 - s)));
    keys.push(
      key(f, nearCorner(corner(f, moveEnd, dist), x, y, lerp(from.rot!, 360, s), extra), { ease: 'linear' }),
    );
  }
  for (const [f, low] of [
    [36, 0.86],
    [38, 0.95],
    [40, 1.02],
  ] as const)
    keys.push(
      key(f, nearCorner(corner(f, moveEnd, dist), dist, 0, 360, mix(squash(low), spin(turn + 420))), {
        ease: 'out',
      }),
    );
  keys.push(key(45, mix(hang(0), { go: { rot: 360 } }, spin(turn + 420))));
  return keys;
}

/**
 * Ledge jump: the origin rises to 1 over the stage, width / 2 in from the corner, in 6 frames (src/sim/actions/ledge.ts).
 * The car rises up the wall before it swings in, so it clears the corner the engine moves him straight across.
 */
function ledgeJumpKeys(): Key[] {
  const top = mix(SIDE_ON, AIR, tilt(-12), spin(roll(5)));
  const c = (f: number): Pt => {
    const t = smooth(Math.min(1, f / 6));
    return [GX - (GX + stats.width / 2) * t, GY + (1 - GY) * t];
  };
  const [x0, y0, r0] = [HANG.go!.x! - GX, HANG.go!.y! - GY, HANG.go!.rot!];
  const [c6x, c6y] = c(6);
  const [x1, y1, r1] = [top.go!.x! - c6x, top.go!.y! - c6y, top.go!.rot!];
  const keys: Key[] = [];
  for (let f = 0; f <= 6; f++) {
    const s = smooth(f / 6);
    const [over, up] = [s ** 3, 1 - (1 - s) ** 2];
    keys.push(
      key(
        f,
        nearCorner(
          c(f),
          lerp(x0, x1, over),
          lerp(y0, y1, up),
          lerp(r0, r1, up),
          mix(hang(lerp(REACH, 0.55, s)), spin(roll(5) * s)),
        ),
        { ease: 'linear' },
      ),
    );
  }
  keys.push(key(20, mix(AIR, tilt(-3), spin(roll(5)))));
  return keys;
}

// ---------------------------------------------------------------- clips

/** Brake dust and rubber under the front tyres. */
const brakes = (s: number, along = 0): Pose => ({
  fx1: at(FRONT + along, -0.1, 0.5 + 0.6 * s),
  fx2: at(FRONT + 2.6 + along + s, -0.8 - 0.6 * s, 0.45 + 0.5 * s),
});
/** Dust thrown back off the rear tyres, the stones flying behind him. */
const spray = (s: number, dx = 0): Pose => ({ fx1: at(REAR - 0.4 - dx, -0.05, -s, 0, s) });
const SHIELD = mix(squash(0.86, 1.05), sag(0.55), lean(4, 0.9), tilt(1), jaw(-0.05));
/** A flip `rot` degrees round, `extra` clear of the floor. */
const flip = (rot: number, extra = 0, dx = 0): Pose => tilt(rot, dx, -extra);
const ROOF = mix(tilt(180), hang(0.2));

/** The clips as written: their poses are channels (poses.ts), which bake.ts turns into the rig's bones. */
export const authored: Record<string, AnimClip> = {
  /** Ticking over: he breathes on his springs, glances about, and the exhaust puffs. */
  idle: {
    length: 60,
    loop: true,
    swaps: CALM,
    keys: [
      key(0, mix(sag(0), pinned({}, 'fx4', 'pipe', [-0.6, 0.05], 0.4)), {
        ease: 'inOut',
        swaps: { fxBack: 'fxPuff0' },
      }),
      key(8, undefined, { swaps: { fxBack: 'fxPuff1' } }),
      key(
        15,
        mix(
          sag(0.16),
          squash(0.985),
          lean(1.2, 0.975),
          jaw(0.04),
          pinned({}, 'fx4', 'pipe', [-1.6, -0.7], 0.5),
        ),
        { ease: 'inOut', swaps: { fxBack: 'fxPuff2' } },
      ),
      key(22, undefined, { swaps: { fxBack: 'fxPuff3' } }),
      key(28, undefined, { swaps: { fxBack: 'fxPuff4' } }),
      key(
        30,
        mix(sag(-0.06), squash(1.008), lean(-0.6, 1.02), pinned({}, 'fx4', 'pipe', [-2.5, -1.6], 0.55)),
        { ease: 'inOut' },
      ),
      key(34, undefined, { swaps: { fxBack: null } }),
      key(45, mix(sag(0.14), squash(0.988), lean(0.8, 0.98))),
    ],
  },
  /** Rolling at walking pace: a tyre turns once every 14 frames, 0.9 units each. He sways over the bumps. */
  walk: {
    length: 14,
    loop: true,
    swaps: CALM,
    keys: rolling(14, 1, [
      mix(sag(0.12), tilt(-0.8), lean(1.5, 0.98)),
      mix(sag(-0.05), tilt(0.4), lean(-0.5, 1.01)),
      mix(sag(0.1), tilt(0.9), lean(-1.2, 0.985)),
      mix(sag(-0.06), tilt(-0.2), lean(0.6, 1.01)),
    ]),
  },
  /** Digs in, spins his wheels, then the tyres bite and the nose comes up. */
  dash: {
    length: 10,
    swaps: { ...ANGRY, ...BLUR, fx1: 'fxGravel', fxBack: 'fxDust' },
    keys: [
      key(0, mix(SQUAT, tilt(-3, -0.7), { fx1: at(REAR, 0, -0.5, 0, 0.5), fx4: at(REAR - 1, -0.8, 0.5) }), {
        ease: 'out',
      }),
      key(
        2,
        mix(SQUAT, tilt(-7, -0.8), lean(-6, 0.94), spin(300), {
          fx1: at(REAR - 0.5, 0, -0.9, 0, 1),
          fx4: at(REAR - 1.6, -1, 0.85),
        }),
        { ease: 'out' },
      ),
      key(
        5,
        mix(tilt(-15, 0.4), bend(6), squash(1.03, 1.05), lean(-7), jaw(0.2), spin(300 + roll(9)), {
          fx1: at(REAR - 1.2, 0, -1.15, 0, 1.1),
          fx4: at(REAR - 2.6, -1.2, 1.15),
        }),
        { ease: 'inOut' },
      ),
      key(
        10,
        mix(tilt(-5, 0.2), sag(0.15), lean(-2), spin(300 + roll(20)), {
          fx1: at(REAR - 2.2, 0, -1.1, 0, 0.7),
          fx4: at(REAR - 4, -1.6, 1.0),
        }),
      ),
    ],
  },
  /** Flat out, 2.5 units a frame: long and low, the springs drumming. */
  run: {
    length: 10,
    loop: true,
    swaps: { ...READY, ...BLUR, fx3: 'fxSpeed', fxBack: 'fxDust' },
    keys: rolling(10, 2, [
      mix(tilt(-3.5), sag(0.2), squash(0.965, 1.045), lean(-4, 0.97), {
        fx3: at(-8.6, 0),
        fx4: at(REAR - 2.4, -0.9, 0.7),
      }),
      mix(tilt(-1.5), sag(-0.02), squash(0.985, 1.03), lean(-2.5, 1.0), {
        fx3: at(-8.9, 0.1),
        fx4: at(REAR - 3.1, -1.3, 0.85),
      }),
      mix(tilt(-2.6), sag(0.16), squash(0.97, 1.04), lean(-3.6, 0.98), {
        fx3: at(-8.7, 0),
        fx4: at(REAR - 2.2, -0.8, 0.65),
      }),
      mix(tilt(-1), sag(0), squash(0.985, 1.03), lean(-2.4, 1.0), {
        fx3: at(-9, 0.1),
        fx4: at(REAR - 2.9, -1.2, 0.8),
      }),
    ]),
  },
  /** Stamps on the brakes: tail up, nose down, tyres smoking. */
  runBrake: {
    length: 14,
    swaps: { ...SURPRISED, brake: 'brakeGlow', fx1: 'fxSkid', fx2: 'fxPuffDust2' },
    keys: [
      key(0, mix(tilt(5, 0.2), sag(0.2), lean(5), brakes(0)), { ease: 'out' }),
      key(
        4,
        mix(
          tilt(12, 0.7),
          bend(-6),
          sag(0.35),
          lean(9, 0.95),
          squash(0.97),
          jaw(-0.1),
          steer(18),
          brakes(0.8),
        ),
        { ease: 'inOut' },
      ),
      key(7, mix(tilt(9, 0.6), sag(0.3), lean(5, 0.97), steer(18), brakes(1.1))),
      key(8, undefined, { swaps: { ...FOCUS, brake: 'brakeGlow', fx1: 'fxSkid', fx2: 'fxPuffDust3' } }),
      key(10, mix(tilt(-3), sag(-0.05), lean(-4, 1.03), brakes(1.4)), { ease: 'inOut' }),
      key(12, undefined, { swaps: { ...CALM, fx1: null, fx2: null, brake: null } }),
      key(14, PARK),
    ],
  },
  /**
   * The three-point turn (src/fighters/wheely/actions.ts): he stamps on the brakes still facing the old way, whips round
   * through the viewer as the engine faces him the new way on TURN_FLIP, then spins his tyres and pulls away.
   */
  turn: {
    length: TURN_FRAMES - 1,
    swaps: SURPRISED,
    keys: [
      key(0, mix(tilt(5, 0.2), sag(0.2), lean(5), brakes(0)), {
        ease: 'out',
        swaps: { ...SURPRISED, brake: 'brakeGlow', fx1: 'fxSkid', fx2: 'fxPuffDust2' },
      }),
      key(4, mix(tilt(9, 0.6), sag(0.3), lean(8, 0.96), steer(18), brakes(0.9)), { ease: 'inOut' }),
      key(
        7,
        mix(tilt(3, 0.3), sag(0.1), lean(2), face(18, 18), steer(18), { thin: { sx: 0.96 } }, brakes(1.3)),
        { ease: 'in', swaps: { ...ANGRY, fx1: 'fxSkid', fx2: 'fxPuffDust3' } },
      ),
      key(TURN_FLIP - 1, mix(face(54), sag(-0.2), { thin: { sx: 0.47, sy: 1.08 }, fx2: at(0, -0.9, 1.1) }), {
        ease: 'linear',
        swaps: { ...ANGRY, ...BLUR, fx2: 'fxPuffDust3' },
      }),
      key(TURN_FLIP, mix(face(54), sag(-0.2), { thin: { sx: 0.47, sy: 1.08 }, fx2: at(0, -0.9, 1.2) }), {
        ease: 'out',
        swaps: { ...ANGRY, ...BLUR, fx2: 'fxPuffDust4' },
      }),
      key(
        TURN_FLIP + 2,
        mix(SQUAT, face(18), tilt(-4, -0.6), lean(-5, 0.92), spin(240), { thin: { sx: 1.03 } }, spray(0.7), {
          fx4: at(REAR - 1.4, -0.8, 0.6),
        }),
        { ease: 'inOut', swaps: { ...ANGRY, ...BLUR, fx1: 'fxGravel', fxBack: 'fxDust' } },
      ),
      key(
        TURN_FLIP + 3,
        mix(tilt(-8, -0.4), sag(0.3), lean(-6), spin(330), spray(0.9), { fx4: at(REAR - 2, -1, 0.8) }),
        { ease: 'inOut' },
      ),
      key(
        TURN_FRAMES - 1,
        mix(tilt(-4), sag(0.05), lean(-2), spin(620), spray(1, 1), { fx4: at(REAR - 3, -1.3, 0.95) }),
      ),
    ],
  },
  /** Right down on his springs, watching. */
  crouch: {
    length: 6,
    swaps: SLY,
    keys: [
      key(0, PARK, { ease: 'out' }),
      key(3, mix(squash(0.8), sag(0.7), lean(2, 0.86)), { ease: 'inOut' }),
      key(6, LOW),
    ],
  },
  jumpSquat: {
    length: 3,
    swaps: FOCUS,
    keys: [key(0, PARK, { ease: 'out' }), key(3, mix(squash(0.74), sag(0.7), lean(0, 0.84)))],
  },
  /** Springs off his wheels, which trail below him. */
  jump: {
    length: 40,
    swaps: CALM,
    keys: [
      key(0, mix(hang(0.95), squash(1.14, 0.92), tilt(-14, 0, 0.2), bend(-6), lean(4, 1.06)), {
        ease: 'out',
        swaps: { ...SHOUT, eyes: 'up' },
      }),
      key(5, mix(hang(0.8), squash(1.06, 0.96), tilt(-12), lean(2, 1.03)), { ease: 'inOut', swaps: UP }),
      key(16, mix(hang(0.2), tilt(-7), spin(40), lean(-1)), { ease: 'inOut' }),
      key(26, mix(hang(0.45), tilt(-1), spin(80), lean(-1.5, 1.02)), { ease: 'inOut', swaps: CALM }),
      key(40, mix(AIR, tilt(4), spin(120))),
    ],
  },
  /** A backflip off a bang from the exhaust. */
  doubleJump: {
    length: 30,
    swaps: SHOUT,
    keys: [
      key(0, mix(hang(0.1), squash(0.94), tilt(2), { fx4: at(-2, 0.8, 0.7) }), {
        ease: 'out',
        swaps: { ...SHOUT, fxBack: 'fxPuff1' },
      }),
      key(3, mix(hang(0.9), squash(1.06, 0.95), tilt(-40), { fx4: at(-1.6, 1.4, 1.05) }), {
        ease: 'linear',
        swaps: { ...SHOUT, fxBack: 'fxPuff2' },
      }),
      key(8, mix(hang(0.2), tilt(-165), spin(120), { fx4: at(-1.6, 2, 1.25) }), {
        ease: 'linear',
        swaps: { ...SHUT, fxBack: 'fxPuff3' },
      }),
      key(13, mix(hang(0.1), tilt(-290), spin(240), { fx4: at(-1.6, 2.5, 1.35) }), {
        ease: 'out',
        swaps: { ...SHUT, fxBack: 'fxPuff4' },
      }),
      key(16, undefined, { swaps: { ...CALM, fxBack: null } }),
      key(21, mix(hang(0.8), tilt(-364), spin(300), squash(1.02)), { ease: 'inOut' }),
      key(30, mix(AIR, tilt(-357), spin(330))),
    ],
  },
  /** Nose dipping, wheels hanging and idly turning, eyes on the landing. */
  fall: {
    length: 40,
    loop: true,
    swaps: DOWN,
    keys: rolling(40, 1, [
      mix(hang(0.6), tilt(4), lean(-2, 1.02)),
      mix(hang(0.75), tilt(7), lean(-3, 1.03)),
      mix(hang(0.6), tilt(5), lean(-1.5, 1.01)),
      mix(hang(0.7), tilt(3), lean(-2.4, 1.02)),
    ]),
  },
  land: {
    length: 4,
    swaps: CALM,
    keys: [
      key(
        0,
        mix(squash(0.72), sag(0.75), lean(0, 0.82), jaw(0.1), {
          fx1: at(REAR - 1.2, -0.5, 0.55),
          fx2: at(FRONT + 2.4, -0.5, 0.55),
        }),
        { ease: 'out', swaps: { ...SHUT, fx1: 'fxPuffDust2', fx2: 'fxPuffDust2' } },
      ),
      key(
        2,
        mix(squash(0.9), sag(0.3), lean(0, 0.95), {
          fx1: at(REAR - 2.2, -0.9, 0.8),
          fx2: at(FRONT + 3.4, -0.9, 0.8),
        }),
        { ease: 'out', swaps: { ...CALM, fx1: 'fxPuffDust3', fx2: 'fxPuffDust3' } },
      ),
      key(4, PARK, { swaps: CALM }),
    ],
  },
  /** Braced low behind the bubble the engine draws, teeth set. */
  shield: {
    length: 6,
    swaps: ANGRY,
    keys: [key(0, PARK, { ease: 'out' }), key(6, SHIELD)],
  },
  shieldDrop: {
    length: 11,
    swaps: FOCUS,
    keys: [
      key(0, SHIELD, { ease: 'out' }),
      key(5, mix(squash(1.03), sag(-0.1), lean(-2, 1.03)), { ease: 'inOut', swaps: CALM }),
      key(11, PARK),
    ],
  },
  shieldBreak: {
    length: 40,
    swaps: HURT,
    keys: [
      key(0, mix(squash(1.1, 0.92), hang(0.8), tilt(-25)), { ease: 'out' }),
      key(6, mix(flip(-90, 1.5), hang(0.8)), { ease: 'linear' }),
      key(12, mix(flip(-180, 2.5), hang(0.6)), { ease: 'linear' }),
      key(18, mix(flip(-270, 1.5), hang(0.8)), { ease: 'out' }),
      key(24, mix(flip(-360), squash(0.74), sag(0.7), lean(0, 0.84)), { ease: 'out', swaps: DIZZY }),
      key(32, mix(flip(-360), sag(-0.1), lean(4)), { ease: 'inOut' }),
      key(40, mix(tilt(-363), lean(-4))),
    ],
  },
  /** Rocking on his springs with stars over the roof. */
  dizzy: {
    length: 60,
    loop: true,
    swaps: { ...DIZZY, fx1: 'fxStars' },
    keys: [
      key(0, mix(tilt(-4), sag(0.25), lean(-7), jaw(0.35, 4), { fx1: at(-1.8, -12.9, 1, -12) })),
      key(15, mix(sag(0.05), lean(0, 1.02), jaw(0.25), { fx1: at(-0.4, -13.2, 1, 0) })),
      key(30, mix(tilt(4), sag(0.25), lean(7), jaw(0.35, -4), { fx1: at(1.4, -12.9, 1, 12) })),
      key(45, mix(sag(0.05), lean(0, 1.02), jaw(0.25), { fx1: at(-0.4, -13.2, 1, 0) })),
    ],
  },
  /** Drops flat on his springs with everything shut, then pops back up. */
  spotDodge: {
    length: 25,
    swaps: CALM,
    keys: [
      key(0, PARK, { ease: 'out' }),
      key(3, mix(squash(0.62, 1.12), sag(0.75), lean(0, 0.8)), { ease: 'inOut', swaps: SHUT }),
      key(8, mix(squash(0.66, 1.1), sag(0.75), lean(3, 0.82)), { ease: 'inOut' }),
      key(16, mix(squash(0.66, 1.1), sag(0.75), lean(-3, 0.82)), { ease: 'outBack' }),
      key(18, undefined, { swaps: SLY }),
      key(21, mix(squash(1.06, 0.97), sag(-0.15), lean(0, 1.06)), { ease: 'inOut' }),
      key(25, PARK),
    ],
  },
  /** Wheelspin forward and a handbrake turn through the viewer: the engine faces him back the other way when it ends. */
  rollForward: {
    length: 29,
    swaps: FOCUS,
    keys: [
      key(0, PARK, { ease: 'out' }),
      key(3, mix(SQUAT, tilt(-5, -0.4), lean(-5, 0.92), spin(200), spray(0.7)), {
        ease: 'in',
        swaps: { ...ANGRY, ...BLUR, fx1: 'fxGravel' },
      }),
      key(8, mix(tilt(-7), sag(0.1), lean(-5), spin(roll(16)), spray(1.1, 0.8)), { ease: 'linear' }),
      key(
        12,
        mix(tilt(3), sag(0.3), lean(7), face(20, 9), steer(18), spin(roll(22)), {
          fx1: at(3, -0.1, 0.9),
          fx2: at(-5.4, -0.9, 0.9),
        }),
        { ease: 'linear', swaps: { ...SURPRISED, fx1: 'fxSkid', fx2: 'fxPuffDust2' } },
      ),
      key(
        15,
        mix(sag(0.35), lean(3), face(54), spin(roll(24)), {
          fx1: at(3, -0.1, 1.1),
          fx2: at(-6.4, -1.1, 1.2),
        }),
        { ease: 'linear', swaps: { ...SHOUT, fx1: 'fxSkid', fx2: 'fxPuffDust3' } },
      ),
      key(
        18,
        mix(sag(0.3), lean(-4), face(90), spin(roll(26)), {
          fx1: at(3, -0.1, 1.2),
          fx2: at(-9.4, -1.5, 1.3),
        }),
        { ease: 'out', swaps: { ...FOCUS, fx1: 'fxSkid', fx2: 'fxPuffDust4' } },
      ),
      key(
        21,
        mix(squash(0.92), sag(0.3), lean(-6, 0.95), face(108), spin(roll(27)), {
          fx1: at(3, -0.1, 1.2),
          fx2: at(-10.6, -1.9, 1.35),
        }),
        { ease: 'inOut' },
      ),
      key(23, undefined, { swaps: CALM }),
      key(25, mix(sag(-0.08), lean(3, 1.03), face(108), spin(roll(27))), { ease: 'inOut' }),
      key(29, mix(face(108), spin(roll(27)))),
    ],
  },
  /** Reversing out fast, looking over his shoulder. */
  rollBack: {
    length: 34,
    swaps: BACK,
    keys: [
      key(0, PARK, { ease: 'out' }),
      key(3, mix(SQUAT, tilt(4, 0.3), lean(5, 0.92), look(18)), { ease: 'in', swaps: { ...BACK, ...BLUR } }),
      key(9, mix(tilt(7), sag(0.15), lean(7), look(36), spin(-roll(14))), { ease: 'linear' }),
      key(
        18,
        mix(tilt(4), lean(5), look(36), spin(-roll(27)), {
          fx1: at(REAR, -0.1, -0.8, 0, 0.8),
          fx2: at(REAR - 2, -0.8, 0.8),
        }),
        { ease: 'out', swaps: { ...BACK, brake: 'brakeGlow', fx1: 'fxSkid', fx2: 'fxPuffDust2' } },
      ),
      key(
        22,
        mix(tilt(-6), sag(0.3), lean(-8, 0.97), look(18), spin(-roll(29)), {
          fx1: at(REAR, -0.1, -1.1, 0, 1),
          fx2: at(REAR - 2.6, -1.2, 1.1),
        }),
        { ease: 'inOut' },
      ),
      key(26, undefined, { swaps: CALM }),
      key(28, mix(tilt(1.5), sag(-0.05), lean(2), spin(-roll(29))), { ease: 'inOut' }),
      key(34, spin(-roll(29))),
    ],
  },
  /** Twirls right round in mid-air like a coin, eyes shut. */
  airDodge: {
    length: 49,
    swaps: CALM,
    keys: [
      key(0, AIR, { ease: 'out' }),
      key(3, mix(hang(0.1), tilt(-6), face(-18), squash(0.95)), { ease: 'linear', swaps: SHUT }),
      key(24, mix(hang(0.1), tilt(-6), face(360), squash(1.02)), { ease: 'out' }),
      key(29, mix(hang(0.9), tilt(2), face(366), squash(1.03)), { ease: 'inOut', swaps: CALM }),
      key(36, mix(AIR, tilt(4), face(360)), { ease: 'inOut' }),
      key(49, mix(AIR, tilt(3), face(360))),
    ],
  },
  /** Swings in nose first and hooks the front tyre over the corner. */
  ledgeCatch: {
    length: 19,
    swaps: SURPRISED,
    keys: [
      key(0, hooked([GX + HOOK[0], GY + HOOK[1] - 0.4], -48, lean(6)), { ease: 'outBack' }),
      key(10, undefined, { swaps: ANGRY }),
      key(12, mix(crawl([GX, GY], HOOK[0]), lean(-4)), { ease: 'inOut' }),
      key(19, HANG),
    ],
  },
  /** Nose up against the wall, teeth gritted, the back tyres scrabbling at it. */
  ledgeHang: {
    length: 60,
    loop: true,
    swaps: { ...ANGRY },
    keys: [
      key(0, mix(HANG, lean(-3), spin(0, 0))),
      key(15, mix(crawl([GX, GY], HOOK[0] + 0.08), lean(1), { spinB: { rot: 130 }, spinF: { rot: 6 } })),
      key(30, mix(crawl([GX, GY], HOOK[0] + 0.12), lean(3), { spinB: { rot: 180 }, spinF: { rot: 12 } })),
      key(45, mix(crawl([GX, GY], HOOK[0] + 0.05), lean(0), { spinB: { rot: 310 }, spinF: { rot: 6 } })),
      key(60, mix(HANG, lean(-3), spin(360, 0))),
    ],
  },
  ledgeClimb: {
    length: 34,
    swaps: ANGRY,
    keys: [
      ...climb(30, GETUP, 3, 17),
      key(22, undefined, { swaps: FOCUS }),
      key(34, mix(hang(0), spin(DRIVEN)), { swaps: CALM }),
    ].sort((a, b) => a.frame - b.frame),
  },
  ledgeRoll: {
    length: 45,
    swaps: ANGRY,
    keys: [
      ...ledgeRollKeys(),
      key(12, undefined, { swaps: SHUT }),
      key(34, undefined, { swaps: FOCUS }),
      key(42, undefined, { swaps: CALM }),
    ].sort((a, b) => a.frame - b.frame),
  },
  ledgeJump: {
    length: 20,
    swaps: UP,
    keys: ledgeJumpKeys(),
  },
  /** Climbs up quickly and rams forward with the bumper. */
  ledgeAttack: {
    length: 55,
    swaps: ANGRY,
    keys: [
      ...climb(20, GETUP, 1, 10),
      key(24, mix(hang(0), squash(0.84), tilt(0, -1.4), lean(-7, 0.92), spin(DRIVEN + 10)), { ease: 'in' }),
      key(
        27,
        mix(
          hang(0),
          squash(0.97, 1.1),
          tilt(0, 1.8),
          lean(8),
          jaw(0.3),
          spin(DRIVEN + 400),
          spray(1.1, 1),
          pinned({}, 'fx3', 'car', [-8.6, 0], 0.9),
        ),
        { ease: 'out', swaps: { ...SHOUT, ...BLUR, fx1: 'fxGravel', fx3: 'fxSpeed' } },
      ),
      key(
        31,
        mix(
          hang(0),
          squash(0.98, 1.05),
          tilt(0, 1.6),
          lean(3),
          spin(DRIVEN + 460),
          spray(1, 2.5),
          pinned({}, 'fx3', 'car', [-8.4, 0], 0.6),
        ),
        { ease: 'inOut' },
      ),
      key(33, mix(hang(0), tilt(0, 1.4), spin(DRIVEN + 470)), { ease: 'inOut', swaps: ANGRY }),
      key(44, mix(hang(0), tilt(0, 0.2), lean(-2), spin(DRIVEN + 440)), { ease: 'inOut', swaps: CALM }),
      key(55, mix(hang(0), spin(DRIVEN + 440))),
    ].sort((a, b) => a.frame - b.frame),
  },
  /** Knocked back on his heels, eyes screwed up, bumper rattling. */
  hitstun: {
    length: 20,
    swaps: HURT,
    keys: [
      key(0, mix(tilt(-20, 0, -0.1), hang(0.9), bend(-12), squash(0.96, 1.02), lean(-9, 0.95), jaw(0.5, 6)), {
        ease: 'out',
      }),
      key(
        4,
        mix(
          tilt(-32, 0, -0.3),
          hang(0.9),
          bend(-6),
          squash(1.03, 0.98),
          lean(7, 1.04),
          jaw(0.35, -4),
          steer(18),
        ),
        { ease: 'inOut' },
      ),
      key(10, mix(tilt(-26, 0, -0.2), hang(0.7), lean(-4), jaw(0.3)), { ease: 'inOut' }),
      key(20, mix(tilt(-12), hang(0.6), lean(2), jaw(0.15))),
    ],
  },
  /** Spinning end over end, wheels flapping. */
  tumble: {
    length: 30,
    loop: true,
    swaps: DIZZY,
    keys: [0, 1, 2, 3, 4].map((i) =>
      key(
        i * 7.5,
        mix(
          hang(i % 2 ? 1.1 : 0.5),
          tilt(-90 * i),
          lean(i % 2 ? 6 : -6),
          jaw(0.4, i % 2 ? 8 : -4),
          spin(-90 * i, 90 * i),
        ),
        { ease: 'linear' },
      ),
    ),
  },
  /** Out of jumps: nose down, eyes wide, the engine smoking. */
  helpless: {
    length: 32,
    loop: true,
    swaps: { ...SCARED, fx1: 'fxSmoke' },
    keys: [
      key(0, pinned(mix(hang(0.9), tilt(17), lean(-4, 1.03), jaw(0.25)), 'fx1', 'nose', [-1.6, -5.2], 0.7)),
      key(16, pinned(mix(hang(0.7), tilt(12), lean(-6, 1.05), jaw(0.4)), 'fx1', 'nose', [-1.8, -5.8], 0.85)),
    ],
  },
  /** On his roof, rocking on the rack, wheels turning in the air. */
  down: {
    length: 40,
    loop: true,
    swaps: DIZZY,
    keys: [
      key(0, mix(ROOF, jaw(-0.2), spin(0)), { ease: 'inOut' }),
      key(10, mix(ROOF, tilt(182.5), jaw(-0.2), spin(-90, -60)), { ease: 'inOut' }),
      key(20, mix(ROOF, jaw(-0.2), spin(-180, -170)), { ease: 'inOut' }),
      key(30, mix(ROOF, tilt(177.5), jaw(-0.2), spin(-270, -290)), { ease: 'inOut' }),
      key(40, mix(ROOF, jaw(-0.2), spin(-360))),
    ],
  },
  /** Rocks back, then flips over onto his wheels. */
  getupStand: {
    length: 29,
    swaps: HURT,
    keys: [
      key(0, ROOF, { ease: 'in' }),
      key(5, mix(tilt(170, -0.4), hang(0.5), spin(90)), { ease: 'in' }),
      key(10, mix(flip(240, 0.6), hang(0.5), spin(300)), { ease: 'linear', swaps: SHOUT }),
      key(14, mix(flip(300, 1.4), hang(0.8), spin(400)), { ease: 'linear' }),
      key(18, mix(flip(360), squash(0.76), sag(0.7), lean(0, 0.86), spin(480)), {
        ease: 'out',
        swaps: ANGRY,
      }),
      key(23, mix(tilt(360), squash(1.04), sag(-0.15), lean(0, 1.05), spin(480)), {
        ease: 'inOut',
        swaps: CALM,
      }),
      key(29, mix(tilt(360), spin(480))),
    ],
  },
  /**
   * A getup roll away from his facing: getupRoll mirrored, on the same frames, rocking forward and flipping
   * backwards onto his wheels. Rotations count down from -180, the roof pose measured the other way round.
   */
  getupRollBack: {
    length: 35,
    swaps: HURT,
    keys: [
      key(0, mix(ROOF, tilt(-180)), { ease: 'in' }),
      key(6, mix(tilt(-170, 0.4), hang(0.5), spin(-90)), { ease: 'in' }),
      key(12, mix(flip(-240, 0.6), hang(0.5), spin(-300)), { ease: 'linear', swaps: SHOUT }),
      key(17, mix(flip(-300, 1.4), hang(0.8), spin(-400)), { ease: 'linear' }),
      key(22, mix(flip(-360), squash(0.76), sag(0.7), lean(0, 0.86), spin(-480)), {
        ease: 'out',
        swaps: ANGRY,
      }),
      key(28, mix(tilt(-360), squash(1.04), sag(-0.15), lean(0, 1.05), spin(-480)), {
        ease: 'inOut',
        swaps: CALM,
      }),
      key(35, mix(tilt(-360), spin(-480))),
    ],
  },
  /** Hits the floor and bounces straight back onto his wheels. */
  techInPlace: {
    length: 26,
    swaps: SHUT,
    keys: [
      key(
        0,
        mix(squash(0.7), sag(0.75), tilt(-10), lean(-5, 0.84), {
          fx1: at(REAR - 1, -0.6, 0.6),
          fx2: at(FRONT + 2.4, -0.6, 0.6),
        }),
        { ease: 'out', swaps: { ...SHUT, fx1: 'fxPuffDust2', fx2: 'fxPuffDust2' } },
      ),
      key(
        5,
        mix(squash(0.9), sag(0.3), lean(3, 0.94), {
          fx1: at(REAR - 2.6, -1.1, 1),
          fx2: at(FRONT + 3.8, -1.1, 1),
        }),
        { ease: 'inOut' },
      ),
      key(6, undefined, { swaps: { ...ANGRY, fx1: 'fxPuffDust4', fx2: 'fxPuffDust4' } }),
      key(9, undefined, { swaps: ANGRY }),
      key(13, mix(squash(1.05, 0.97), sag(-0.15), lean(0, 1.05)), { ease: 'inOut' }),
      key(20, undefined, { swaps: CALM }),
      key(26, PARK),
    ],
  },
  /** A barrel roll along the floor. */
  techRoll: {
    length: 40,
    swaps: SHUT,
    keys: [
      key(0, mix(squash(0.8), sag(0.6), tilt(-12)), { ease: 'out' }),
      key(5, flip(70), { ease: 'linear' }),
      key(19, flip(322), { ease: 'linear' }),
      key(23, mix(flip(360), squash(0.78), sag(0.7), lean(0, 0.88)), { ease: 'out', swaps: ANGRY }),
      key(29, mix(tilt(360), squash(1.03), sag(-0.1), lean(0, 1.04)), { ease: 'inOut', swaps: CALM }),
      key(40, tilt(360)),
    ],
  },
  /** The door out on its folding arm, cupped round the foe against his nose. */
  grabHold: {
    length: 30,
    loop: true,
    swaps: { ...ANGRY, ...DOOR },
    keys: [
      key(0, mix(sag(0.2), tilt(3, 0.7), lean(4, 0.97), { door: { x: 8.3 } })),
      key(15, mix(sag(0.32), tilt(2, 0.6), lean(5.5, 0.96), { door: { x: 8.45, y: 0.1 } })),
    ],
  },
  /** Lifted off his wheels, which spin uselessly. */
  grabbed: {
    length: 20,
    loop: true,
    swaps: SCARED,
    keys: [
      key(0, mix(tilt(-11, 0, -1.3), hang(0.9), lean(4), jaw(0.3), spin(0))),
      key(10, mix(tilt(-5, 0, -1.6), hang(1.0), lean(-4), jaw(0.15), spin(-200, -160))),
      key(20, mix(tilt(-11, 0, -1.3), hang(0.9), lean(4), jaw(0.3), spin(-360))),
    ],
  },
  /** Rears up on his back wheels and honks twice, drops, swings round to the viewer and winks. */
  taunt: {
    length: 60,
    swaps: CALM,
    keys: [
      key(0, PARK, { ease: 'out' }),
      key(5, mix(SQUAT, tilt(3), lean(5, 0.88)), { ease: 'out', swaps: SHUT }),
      key(12, honk(mix(tilt(-24), lean(-4, 1.04), jaw(0.35), spin(0, 120)), 0.7), {
        ease: 'outBack',
        swaps: { ...SHOUT, fx1: 'fxHonk' },
      }),
      key(18, honk(mix(tilt(-28), lean(3), jaw(0.5), spin(0, 260)), 1.15), { ease: 'in' }),
      key(20, undefined, { swaps: { ...SHOUT } }),
      key(23, honk(mix(tilt(-23), lean(-3), jaw(0.1), spin(0, 340)), 0.7), {
        ease: 'out',
        swaps: { ...SHOUT, fx1: 'fxHonk' },
      }),
      key(30, honk(mix(tilt(-29), lean(4, 1.03), jaw(0.5), spin(0, 500)), 1.2), { ease: 'in' }),
      key(33, undefined, { swaps: HAPPY }),
      key(38, mix(tilt(-12), lean(-3), spin(0, 620)), { ease: 'in' }),
      key(
        42,
        mix(SQUAT, face(36), lean(0, 0.88), spin(0, 720), {
          fx1: at(REAR, -0.6, 0.8),
          fx2: at(FRONT + 2, -0.6, 0.8),
        }),
        { ease: 'out', swaps: { ...HAPPY, fx1: 'fxPuffDust3', fx2: 'fxPuffDust3' } },
      ),
      key(46, mix(sag(-0.12), face(54), lean(0, 1.05), spin(0, 720)), { ease: 'inOut', swaps: HAPPY }),
      key(47, undefined, { swaps: mood('calm', 'grin') }),
      key(50, mix(sag(0.05), face(54), lean(3, 1), spin(0, 720)), { ease: 'inOut', swaps: WINK }),
      key(54, mix(sag(0.1), face(54), lean(0, 0.98), spin(0, 720)), { ease: 'inOut', swaps: WINK }),
      key(57, undefined, { swaps: mood('calm', 'grin') }),
      key(60, spin(0, 720), { swaps: CALM }),
    ],
  },
  ...attacks,
  ...revUp,
  ...fullThrottle,
  respawn: {
    length: 60,
    loop: true,
    swaps: CALM,
    keys: [
      key(0, sag(0)),
      key(15, mix(sag(0.14), lean(1, 0.98))),
      key(30, sag(0)),
      key(45, mix(sag(0.14), lean(-1, 0.98))),
    ],
  },
};

const FOOTING: Record<string, Footing> = {
  ...Object.fromEntries(
    [
      'jump',
      'doubleJump',
      'fall',
      'airDodge',
      'tumble',
      'helpless',
      'nair',
      'fair',
      'bair',
      'uair',
      'dair',
      'upB',
    ].map((c) => [c, 'air' as const]),
  ),
  ...Object.fromEntries(
    ['ledgeCatch', 'ledgeHang', 'ledgeClimb', 'ledgeRoll', 'ledgeJump', 'ledgeAttack'].map((c) => [
      c,
      'free' as const,
    ]),
  ),
};
const footing = (name: string): Footing => FOOTING[name] ?? (/Air/.test(name) ? 'air' : 'ground');

/** Clips made from another clip with its frames moved. */
const RETIMED: Record<string, [string, number, [number, number][]?]> = {
  /** The same flip, spread over the getup roll's 35 frames while the sim slides him sideways. */
  getupRoll: ['getupStand', 35],
  /** A tech roll away from the facing: the back roll with its frames moved onto the tech roll's travel. */
  techRollBack: [
    'rollBack',
    40,
    [
      [4, 4],
      [20, 30],
    ],
  ],
  /**
   * The air dodge on the neutral dodge's 52 frames (AIR_DODGE_NEUTRAL): keys inside the intangible window (3 to 29)
   * stay put and only the recovery after it stretches. A directional dodge plays the same clip over its own length.
   */
  airDodge: ['airDodge', 52, [[29, 29]]],
};

const table = (autoBlur: boolean): Record<string, AnimClip> => {
  const out: Record<string, AnimClip> = {};
  for (const name of [...Object.keys(authored), 'getupRoll', 'techRollBack'])
    lazy(out, name, () => {
      const [from, length, knots] = RETIMED[name] ?? [name];
      const held = holdEffects(authored[from]!);
      return bake(length ? retimeClip(held, length, knots) : held, footing(from), autoBlur);
    });
  return out;
};
/** Every clip, baked, before the wheels that turn too fast to read are drawn blurred. */
export const timed = table(false);
/** Every clip. */
export const clips = table(true);
