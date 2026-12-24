import type { Pose } from '../../../render/rig/author';
import { toLocal, type Affine } from '../../../render/rig/sample';
import type { AnimClip, BonePose } from '../../../render/rig/types';
import { ANTENNA, BODY_RX, BODY_RY, HALO } from './body';
import { CANE_TIP } from './costume';
import { FRONT, SIDE } from './face';
import { Frames, depth } from './frames';
import { key } from './poses';
import { rig } from './rig';

/**
 * Follow-through for the antennae, worked out once for each clip, the first time it plays. An antenna is two springs: the
 * stalk is pulled to the angle the clip's poses give it and thrown by every push and turn of the body, and its upper
 * half is thrown by the stalk in turn, so the tip lags, whips past and settles. The same pass sets how bright the tips
 * glow from the face she wears: blazing on a shout, out when she's hurt.
 * The Pastafarian's stick hangs from the hand here too, whatever the arm does, limbs keep their shaded side away from the
 * light as they swing, and hands roll over to keep the thumb up.
 */

/** Spring stiffness and damping per frame, for the stalk and for the whip above the bend. */
const STALK = { k: 0.16, c: 0.3 };
const WHIP = { k: 0.13, c: 0.2 };
/** Degrees of kick per unit of the root's acceleration, per degree of the body's, and the most a bend can reach. */
const PUSH = { stalk: 7, whip: 9 };
const TURN = { stalk: 0.45, whip: 0.6 };
const REACH = { stalk: 34, whip: 46 };
/** The most either half may turn in a frame. */
const STEP = 26;
/** How far a tip (or the end of the Bunny's ear) reaches past its bone. */
const TIP = 1.85;

const HOT = new Set(['faceShout', 'faceHappy', 'faceFrontHappy']);
const OUT = new Set(['faceHurt', 'faceScared', 'faceFrontDizzy']);
/** The glow bone's scale for each mood (its rest scale is 1): a thin rim at rest, wide on a shout. */
const glowFor = (face: string | null | undefined) =>
  HOT.has(face ?? '') ? 1 : OUT.has(face ?? '') ? 0 : 0.56;

const clamp = (v: number, most: number) => Math.max(-most, Math.min(most, v));
const short = (deg: number) => deg - 360 * Math.round(deg / 360);
const SIDES = ['B', 'F'] as const;
const REST = Object.fromEntries(rig.bones.map((b) => [b.name, b]));

interface Spring {
  at: number;
  v: number;
}

/** One frame of a damped spring towards `to`, thrown by `kick`. */
function spring(s: Spring, to: number, kick: number, { k, c }: typeof STALK, reach: number): void {
  s.v = clamp((s.v + (to - s.at) * k + kick) * (1 - c), STEP);
  s.at = to + clamp(s.at + s.v - to, reach);
}

/** Limb segments are the same on both sides but for their shading, so mirroring one moves only its shadow. */
const LIMBS = ['armB', 'foreB', 'armF', 'foreF', 'thighB', 'shinB', 'thighF', 'shinF'];
const HANDS = ['handB', 'handF'];

/**
 * Which way round each limb and hand is drawn on every frame (1, or -1 mirrored), and the frames one turns over on. A
 * limb keeps its shaded side away from the light and a hand its thumb up, or forward when the arm hangs straight; both
 * wait until the arm has clearly swung past before they turn.
 */
function facings(frames: Frames, loop: boolean): { sides: Record<string, number>[]; turning: boolean[] } {
  const last: Record<string, number> = {};
  const turning: boolean[] = [];
  const sides: Record<string, number>[] = [];
  // A loop starts as its last frame left her.
  for (let i = 0; i < frames.count * (loop ? 2 : 1); i++) {
    const f = i % frames.count;
    const out: Record<string, number> = {};
    turning[f] = false;
    const place = (bone: string, toward: [number, number], margin: number) => {
      const w = frames.at(f, bone);
      const cos = (w.a * toward[0] + w.b * toward[1]) / (Math.hypot(w.a, w.b) || 1);
      const now = last[bone] && Math.abs(cos) <= margin ? last[bone] : cos < 0 ? -1 : 1;
      if (last[bone] && last[bone] !== now) turning[f] = true;
      out[bone] = last[bone] = now;
    };
    // Shade falls to the lower right, and it is drawn on a limb's +x side; so is a hand's thumb.
    for (const bone of LIMBS) place(bone, [0.62, 0.79], 0.2);
    for (const bone of HANDS) place(bone, [0.25, -1], 0.25);
    sides[f] = out;
  }
  return { sides, turning };
}

/** Half the width of an arm and its outline. */
const ARM = 0.95;
/** The furthest a shoulder slides to get out of the way, and the most it slides in a frame. */
const SLIDE = 4;
const EASE = 1.1;

/** How near the arm on `side` comes to the middle of her eye on frame `f`: under 1, it covers some of it. */
function overEye(frames: Frames, f: number, side: 'B' | 'F', x: number, y: number): number {
  const eye = frames.faces[f]!.startsWith('faceFront') ? FRONT : SIDE;
  const face = frames.at(f, 'face');
  const body = frames.at(f, 'body');
  const [dx, dy] = [body.a * x + body.c * y, body.b * x + body.d * y];
  const points = [`arm${side}`, `fore${side}`, `hand${side}`].map((bone) => {
    const { tx, ty } = frames.at(f, bone);
    const [u, v] = toLocal(face, tx + dx, ty + dy);
    return [(u - eye.x) / (eye.rx + ARM), (v - eye.y) / (eye.ry + ARM)] as const;
  });
  let near = Infinity;
  for (let i = 0; i < 2; i++) {
    const [[ax, ay], [bx, by]] = [points[i]!, points[i + 1]!];
    const [ex, ey] = [bx - ax, by - ay];
    const t = Math.min(1, Math.max(0, -(ax * ex + ay * ey) / (ex * ex + ey * ey || 1)));
    near = Math.min(near, Math.hypot(ax + ex * t, ay + ey * t));
  }
  return near;
}

/**
 * The eye does the acting, so no arm may hide it: wherever one drawn over the face would, its shoulder slides down her
 * front until the arm passes under the eye, or up towards the crown when that is nearer, but never off her. It eases into
 * the slide and out of it. Hands on a ledge (`gripping`) stay put until they let go, when the far arm drops back behind.
 */
function clearEye(clip: AnimClip, frames: Frames, gripping: boolean): void {
  const { count } = frames;
  const orders = clip.keys.filter((k) => k.z);
  for (const side of SIDES) {
    let way = 0;
    const holds: boolean[] = [];
    const slides: number[] = [];
    const slideAt = (f: number): number => {
      const face = frames.faces[f];
      const farInFront = orders.filter((k) => k.frame <= f).at(-1)?.z?.armB !== undefined;
      holds[f] = gripping && farInFront;
      const inFront = gripping ? side === 'F' && !farInFront : side === 'F' || farInFront;
      if (!face || face === 'faceBack' || !inFront || overEye(frames, f, side, 0, 0) >= 1) {
        way = 0;
        return 0;
      }
      const [x, y] = frames.offset(f, `arm${side}`);
      // Its round end still overlaps her from just past her outline. One posed further out may go a little further.
      const edge = Math.max(1.2, Math.hypot(x / BODY_RX, y / BODY_RY) + 0.3);
      const slide = (dir: number) => {
        let by = 0;
        while (by < SLIDE && overEye(frames, f, side, 0, dir * by) < 1) {
          if (Math.hypot(x / BODY_RX, (y + dir * by) / BODY_RY) > edge) return { by, clear: false };
          by += 0.1;
        }
        return { by, clear: by < SLIDE };
      };
      const [down, up] = [slide(1), slide(-1)];
      way ||= up.clear && (!down.clear || up.by < down.by) ? -1 : 1;
      return way * (way > 0 ? down : up).by;
    };
    // A loop starts as its last frame left her.
    for (let i = 0; i < count * (clip.loop ? 2 : 1); i++) slides[i % count] = slideAt(i % count);
    /** The most a shoulder can have slid since the hand let go of the ledge. */
    let free = SLIDE;
    for (let f = 0; f < count; f++) {
      free = holds[f] ? 0 : free + EASE;
      let [low, high] = [0, 0];
      for (let near = -4; near <= 4; near++) {
        const g = clip.loop ? (f + near + count) % count : f + near;
        const spread = EASE * Math.abs(near);
        low = Math.min(low, (slides[g] ?? 0) + spread);
        high = Math.max(high, (slides[g] ?? 0) - spread);
      }
      const by = clamp(low + high, free);
      if (by) frames.nudge(f, `arm${side}`, 0, by);
    }
  }
}

/** What the costumes wear on her head, by the bone that carries it. */
const HEADWEAR = { crest: 'crest', hat: 'colander', antB: 'earLow', antF: 'earLow' };

/** The matrix of a bone at (x, y) in the space of `m`, turned `rot` degrees. */
function hung(m: Affine, { x, y }: { x: number; y: number }, rot: number): Affine {
  const [c, s] = [Math.cos((rot * Math.PI) / 180), Math.sin((rot * Math.PI) / 180)];
  return {
    a: m.a * c + m.c * s,
    b: m.b * c + m.d * s,
    c: m.c * c - m.a * s,
    d: m.d * c - m.b * s,
    tx: m.a * x + m.c * y + m.tx,
    ty: m.b * x + m.d * y + m.ty,
  };
}

/**
 * The offset that keeps `symbol`, drawn through `m`, out of the floor: pushed straight up by as much as it would sink, so
 * the colander is shoved down over her eye, and the crest and the roots of the ears fold away behind her.
 */
function pushed(body: Affine, m: Affine, symbol: string): BonePose | undefined {
  const sink = depth(symbol, m);
  if (sink <= 0) return undefined;
  const [x0, y0] = toLocal(body, 0, 0);
  const [x, y] = toLocal(body, 0, -sink);
  return { x: x - x0, y: y - y0 };
}

/**
 * What holds her up in a clip: the floor is under her from frame `landed` on, `floored` ones are lifted out of the
 * floor, `resting` ones lie or roll on it all the way through, and in `gripping` ones she hangs by her hands.
 */
export interface Footing {
  landed: number;
  floored: boolean;
  resting: boolean;
  gripping: boolean;
}

/**
 * `clip` keyed on every frame with its antennae swinging. From `landed` on the tips stay above the floor. `floored` lifts
 * the whole of her wherever a tween between two planted poses would dip a foot into it, and `resting` sets her down too.
 * Swaps, draw orders and step keys stay on their frames.
 */
export function followThrough(clip: AnimClip, { landed, floored, resting, gripping }: Footing): AnimClip {
  const frames = new Frames(clip);
  clearEye(clip, frames, gripping);
  const { sides, turning } = facings(frames, !!clip.loop);
  if (floored || resting) frames.standOnFloor(sides, resting, landed);
  const { count, faces } = frames;
  const bodies = Array.from({ length: count }, (_, f) => frames.at(f, 'body'));
  const facing = (m: Affine) => Math.sign(m.a * m.d - m.b * m.c);
  const lean = (m: Affine) => (Math.atan2(m.b, m.a) * 180) / Math.PI;
  const state = Object.fromEntries(
    SIDES.map((s) => [
      s,
      { stalk: { at: frames.rot(0, `ant${s}`), v: 0 }, whip: { at: 0, v: 0 }, vx: 0, vy: 0, turn: 0 },
    ]),
  );
  let glow = glowFor(faces[0]);
  /** The stick's angle on screen: it hangs near upright, swinging out a third as far as the arm that holds it. */
  const stick: Spring = { at: NaN, v: 0 };
  const baked: Record<string, number>[] = [];
  // A loop runs round until its antennae repeat themselves.
  const laps = clip.loop ? 3 : 1;
  for (let i = 0; i < count * laps; i++) {
    const f = i % count;
    const before = i ? (f + count - 1) % count : 0;
    const [body, was] = [bodies[f]!, bodies[before]!];
    const flipped = facing(body) !== facing(was);
    const turned = flipped ? 0 : short(lean(body) - lean(was)) * facing(body);
    // A body that turns right over in a frame has cut to a new drawing: nothing is thrown.
    const cut = flipped || Math.abs(turned) > 75;
    const out: Record<string, number> = {};
    const lit = glowFor(faces[f]);
    const grounded = f >= landed;
    glow += (lit - glow) * (lit > glow ? 0.55 : 0.2);
    for (const side of SIDES) {
      const s = state[side]!;
      const [m, p] = [frames.at(f, `ant${side}`), frames.at(before, `ant${side}`)];
      const [vx, vy] = cut ? [s.vx, s.vy] : [m.tx - p.tx, m.ty - p.ty];
      const [ax, ay] = [vx - s.vx, vy - s.vy];
      const spin = cut ? 0 : turned - s.turn;
      [s.vx, s.vy, s.turn] = [vx, vy, cut ? 0 : turned];
      // The push across the stalk, in the antenna's own space.
      const len = Math.hypot(m.a, m.b) || 1;
      const push = clamp(-(ax * m.a + ay * m.b) / len, 3);
      const target = frames.rot(f, `ant${side}`);
      const speed = s.stalk.v;
      spring(s.stalk, target, push * PUSH.stalk * 0.5 - spin * TURN.stalk, STALK, REACH.stalk);
      const rest = REST[`ant${side}2`]!.rot ?? 0;
      const drag = clamp((target - (REST[`ant${side}`]!.rot ?? 0)) * 0.35, 24);
      spring(
        s.whip,
        rest + drag,
        push * PUSH.whip * 0.5 - spin * TURN.whip - (s.stalk.v - speed) * 0.7,
        WHIP,
        REACH.whip,
      );
      let [stalk, whip] = [s.stalk.at, s.whip.at];
      const base = REST[`ant${side}`]!;
      const tip = (a: number, b: number): number => {
        const [ra, rb] = [(a * Math.PI) / 180, ((a + b) * Math.PI) / 180];
        const x = base.x + ANTENNA.low * Math.sin(ra) + ANTENNA.high * Math.sin(rb);
        const y = base.y - ANTENNA.low * Math.cos(ra) - ANTENNA.high * Math.cos(rb);
        return body.b * x + body.d * y + body.ty;
      };
      let y = tip(stalk, whip);
      if (grounded && y > -TIP) {
        // Lift the tip clear of the floor the way that bends it least.
        const from = [stalk, whip] as const;
        for (let bend = 1; bend <= 150 && y > -TIP; bend++)
          for (const way of [1, -1]) {
            const [a, b] = [from[0] + way * bend * 0.6, from[1] + way * bend * 0.4];
            const at = tip(a, b);
            if (at < y) [stalk, whip, y] = [a, b, at];
            if (y <= -TIP) break;
          }
      }
      out[`ant${side}`] = stalk;
      out[`ant${side}2`] = whip;
      const breathe = clip.loop ? 1 + 0.08 * Math.sin((2 * Math.PI * f) / count) : 1;
      const room = grounded ? Math.max(0, (-y - 0.05) / HALO) : Infinity;
      out[`glow${side}`] = Math.min(glow * breathe, room);
    }
    const arm = frames.at(f, 'foreB');
    const hand = frames.at(f, 'handB').ty;
    const mirror = Math.sign(arm.a * arm.d - arm.b * arm.c) || 1;
    // The way down the forearm: the stick is drawn along it, and a flipped body doesn't turn that round.
    const held = (Math.atan2(-arm.c, arm.d) * 180) / Math.PI;
    const hang = clamp(short(held), 120) / 3;
    if (Number.isNaN(stick.at)) stick.at = hang;
    spring(stick, hang, 0, { k: 0.2, c: 0.35 }, 60);
    // Its foot rests on the floor, pushed out on the side it is already on as the hand comes down.
    const clear = (Math.acos(clamp(-(hand + 0.4) / CANE_TIP, 1)) * 180) / Math.PI;
    if (grounded && Math.abs(stick.at) < clear) [stick.at, stick.v] = [stick.at < 0 ? -clear : clear, 0];
    out.cane = mirror * (stick.at - held);
    baked[f] = out;
  }
  /** The swaps in force, and whether the smears are being kept hidden. */
  let worn = clip.swaps ?? {};
  let spent = false;
  let cane = 0;
  const keys = bodies.map((body, f) => {
    const pose = frames.offsets(f);
    const b = baked[f]!;
    for (const bone of [...LIMBS, ...HANDS])
      if (sides[f]![bone] !== 1) pose[bone] = { ...pose[bone], sx: (pose[bone]?.sx ?? 1) * sides[f]![bone]! };
    for (const side of SIDES) {
      for (const bone of [`ant${side}`, `ant${side}2`])
        pose[bone] = { ...pose[bone], rot: b[bone]! - (REST[bone]!.rot ?? 0) };
      const size = b[`glow${side}`]!;
      pose[`glow${side}`] = { sx: size, sy: size };
    }
    // Only a head near the floor can push anything into it.
    if (f >= landed && Math.max(frames.at(f, 'antB').ty, frames.at(f, 'antF').ty) > -8)
      for (const [bone, symbol] of Object.entries(HEADWEAR)) {
        const m = bone in b ? hung(body, REST[bone]!, b[bone]!) : frames.at(f, bone);
        const push = pushed(body, m, symbol);
        if (push) pose[bone] = { ...pose[bone], ...push };
      }
    // The turn nearest the last frame's, so the stick never tweens the long way round.
    cane += short(b.cane! - cane);
    pose.cane = { rot: cane };
    const authored = clip.keys.filter((k) => k.frame === f).reverse();
    let swaps = authored.find((k) => k.swaps)?.swaps;
    if (swaps) [worn, spent] = [swaps, false];
    // A smear lasts one frame past its hit: any longer and it shrinks away on its own in mid-air.
    const over =
      !!clip.active?.some(([, end]) => f > end + 1) &&
      !clip.active.some(([a, b]) => f >= a - 2 && f <= b + 1);
    if (over && !spent && (worn.smear1 || worn.smear2))
      [swaps, spent] = [{ ...worn, smear1: null, smear2: null }, true];
    const z = authored.find((k) => k.z)?.z;
    // A limb about to turn its shadow over is held for the frame, so it can't tween through nothing.
    const step = authored.find((k) => k.pose)?.ease === 'step' || turning[(f + 1) % count];
    return key(f, pose, { ease: step ? 'step' : 'linear', ...(swaps && { swaps }), ...(z && { z }) });
  });
  return { ...clip, keys };
}

/**
 * A smash held at frame `hold` of its own `clip` for up to `length` frames: she stays in its crouch and shakes harder as
 * the charge builds, while her antennae buzz and their tips flare up.
 */
export function charging(clip: AnimClip, hold: number, length: number): AnimClip {
  const from = clip.keys.find((k) => k.frame === hold)!;
  const swaps = clip.keys.filter((k) => k.swaps && k.frame <= hold).at(-1)?.swaps ?? {};
  const wave = (f: number, period: number) => Math.sin((2 * Math.PI * f) / period);
  const keys = Array.from({ length: length + 1 }, (_, f) => {
    const t = f / length;
    const pose: Pose = { ...from.pose };
    const grow = (bone: string, by: BonePose) => {
      const p = pose[bone] ?? {};
      pose[bone] = {
        ...p,
        x: (p.x ?? 0) + (by.x ?? 0),
        rot: (p.rot ?? 0) + (by.rot ?? 0),
        sx: (p.sx ?? 1) * (by.sx ?? 1),
        sy: (p.sy ?? 1) * (by.sy ?? 1),
      };
    };
    const swell = Math.min(1, f / 10);
    const shake = 0.05 + 0.13 * t;
    grow('body', { x: shake * wave(f, 4), sx: 1 + 0.02 * swell + 0.012 * wave(f, 12) });
    for (const [side, way] of [
      ['B', 1],
      ['F', -1],
    ] as const) {
      grow(`ant${side}`, { rot: way * swell * (2 + 5 * t) * wave(f, 6) });
      grow(`ant${side}2`, { rot: way * swell * (3 + 8 * t) * wave(f + 2, 6) });
      const flare = 1 + 0.75 * t + 0.12 * wave(f, 8);
      grow(`glow${side}`, { sx: flare, sy: flare });
    }
    return key(f, pose, { ease: 'linear', ...(f === 0 && { swaps }) });
  });
  return { length, swaps: clip.swaps, keys };
}
