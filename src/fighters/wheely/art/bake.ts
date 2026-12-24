import { flattenPath } from '../../../render/rig/geometry';
import { ease, toLocal, type Affine } from '../../../render/rig/sample';
import type { AnimClip, BonePose, Key } from '../../../render/rig/types';
import { AXLE, CABIN, TRACK, TYRE, cabinRim, hullRim, pipeEnd } from './body';
import { rad, type Pt } from './draw';
import { GAZE, NOSE } from './face';
import { BAY, HINGE } from './gadgets';
import { lashCorners } from './wear';
import { MIDDLE, flat, hull, type V3, type View } from './model';
import { PLAIN_TURN } from './poses';
import { BODY, EYE_YAWS, REACHES, rig } from './rig';
import {
  BENDS,
  HEAD,
  HEADS,
  PITCHES,
  TREADS,
  YAW,
  cabinName,
  eyesName,
  hullName,
  jawName,
  level,
  mouthName,
  nearest,
  nearestYaw,
  tyreName,
  wingsName,
} from './views';

/**
 * Turns an authored clip into one key a frame for the rig.
 *
 * An authored pose (poses.ts) says how the car as a whole moves: its tilt, its turn, how far it sinks on its springs. The
 * baker picks the drawing for that turn and tilt, sets the car on the floor by whichever part is lowest, reaches each of
 * the four wheels down to the floor on its own spring, and lets the cabin and the bumper lag behind the hull. So a wheel
 * can't float or sink in a grounded clip, and every clip gets follow-through.
 */

/** How a clip meets the floor: standing on it, off it, or placed by hand (the ledge clips). */
export type Footing = 'ground' | 'air' | 'free';

type Channels = Record<string, BonePose>;
type Names = Record<string, string | null | undefined>;

/** Each effect slot and the channel that places it. */
const EFFECTS = [
  ['fx1', 'fx1'],
  ['fx2', 'fx2'],
  ['fx3', 'fx3'],
  ['fxBack', 'fx4'],
  ['prop', 'prop'],
] as const;

/** What sort of effect a drawing is: every stage of a cloud is the same sort. */
const kind = (name: string) =>
  name
    .replace('fxSmoke', 'fxPuff')
    .replace(/^fxDust$/, 'fxPuffDust')
    .replace(/\d$/, '');

/** How far on a cloud is. One that goes back to an earlier stage is a new cloud, starting where it comes out. */
const stage = (name: string) => Number(/\d$/.exec(name)?.[0] ?? 0);

/** Everything the channels hold at time `t`. A loop is read up to its last key rather than wrapped. */
function channelsAt(clip: AnimClip, posed: Key[], t: number): Channels {
  let i = posed.length - 1;
  while (i > 0 && posed[i]!.frame > t) i--;
  const a = posed[i]!;
  let b = posed[i + 1];
  let u = 0;
  if (b) u = (t - a.frame) / (b.frame - a.frame || 1);
  else if (clip.loop && posed.length > 1 && a.frame < clip.length) {
    b = posed[0]!;
    u = (t - a.frame) / (clip.length - a.frame);
  }
  if (!b || t < a.frame) return a.pose ?? {};
  const k = ease(a.ease ?? 'inOut', Math.min(1, Math.max(0, u)));
  const [p, q] = [a.pose ?? {}, b.pose ?? {}];
  const out: Channels = {};
  // An effect slides on while its cloud grows or it fades out. When another effect takes its slot at the next key, or it
  // is pinned to another part of the car, it stays where it is until then.
  const still = new Set<string>();
  if (EFFECTS.some(([, fx]) => p[fx])) {
    const [now, then] = [namesFor(clip, a.frame), namesFor(clip, b.frame)];
    for (const [slot, fx] of EFFECTS) {
      const [from, to] = [now[slot], then[slot]];
      const other = !!from && !!to && (kind(from) !== kind(to) || stage(from) > stage(to));
      if (other || !q[fx] || p[`${fx}Pin`]?.x !== q[`${fx}Pin`]?.x) still.add(fx).add(`${fx}Pin`);
    }
  }
  for (const name of new Set([...Object.keys(p), ...Object.keys(q)])) {
    if (still.has(name)) {
      if (p[name]) out[name] = p[name];
      continue;
    }
    const [m, n] = [p[name] ?? {}, q[name] ?? {}];
    const mid = (key: 'x' | 'y' | 'rot' | 'sx' | 'sy', rest: number) =>
      (m[key] ?? rest) + ((n[key] ?? rest) - (m[key] ?? rest)) * k;
    out[name] = { x: mid('x', 0), y: mid('y', 0), rot: mid('rot', 0), sx: mid('sx', 1), sy: mid('sy', 1) };
  }
  return out;
}

const WHEELS = [
  { name: 'B2', x: AXLE.back, z: -TRACK + TYRE.wide, front: false, near: false },
  { name: 'F2', x: AXLE.front, z: -TRACK + TYRE.wide, front: true, near: false },
  { name: 'B', x: AXLE.back, z: TRACK, front: false, near: true },
  { name: 'F', x: AXLE.front, z: TRACK, front: true, near: true },
] as const;

const RIMS = new Map<string, Pt[]>();
/** The outermost points of something, worked out once: whichever is lowest carries him when his wheels don't. */
function rim(name: string, points: () => Pt[]): Pt[] {
  let found = RIMS.get(name);
  if (!found) RIMS.set(name, (found = hull(points()).map(([x, y]): Pt => [x, y])));
  return found;
}
/** The outermost points of a drawing, or of every drawing in a loop, in its bone's space. */
const rimOf = (name: string): Pt[] =>
  rim(name, () => {
    const drawn = rig.symbols[name]!;
    if (!Array.isArray(drawn)) return [...new Set(drawn.loop)].flatMap(rimOf);
    return drawn.flatMap(({ d }) =>
      flattenPath(d, 4).flatMap((p) =>
        Array.from({ length: p.length / 2 }, (_, i): Pt => [p[2 * i]!, p[2 * i + 1]!]),
      ),
    );
  });
/** The hull's and the cabin's come from the model: drawing every view a clip needs before it starts would stall a match. */
const fromBody = (points: Pt[]) => points.map(([x, y]): Pt => [x, y + MIDDLE]);
const rimOfHull = (view: View) => rim(hullName(view), () => fromBody(hullRim(view)));
const rimOfCabin = (view: View) => rim(cabinName(view), () => fromBody(cabinRim(view)));

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** A weight on a damped spring, one step a frame. */
class Spring {
  private v = 0;
  at: number;
  constructor(
    from: number,
    private readonly stiff: number,
    private readonly damp: number,
    private readonly room: number,
  ) {
    this.at = from;
  }
  step(target: number, push = 0): number {
    this.v += (target - this.at) * this.stiff - this.v * this.damp + push;
    this.at = clamp(this.at + this.v, target - this.room, target + this.room);
    return this.at;
  }
}

/** How far a wheel can drop on its spring, and how far it can be pushed up. */
const DROP = 1.25;
const PRESS = 0.75;

interface Solved {
  pose: Channels;
  swaps: Record<string, string | null>;
  /** Each near wheel's turn on screen. */
  turns: [number, number];
}

const MOUNT_REST = new Map<number, number[]>();
/** How far each wheel's place on the floor is from its mount in the drawing, for a turn of `yaw`. */
function mountRest(yaw: number): number[] {
  let rest = MOUNT_REST.get(yaw);
  if (!rest)
    MOUNT_REST.set(yaw, (rest = WHEELS.map((w) => -TYRE.r - flat([w.x, TYRE.r, w.z], level(yaw))[1])));
  return rest;
}

const slopeOf = (deg: number) => deg - 360 * Math.round(deg / 360);
/** Drawings that lie on the floor, in perspective, and so cross its line. */
const FLAT = new Set(['fxRing', 'fxBoom', 'fxSkid']);
/**
 * An effect on a grounded clip, kept off the floor line: lifted clear of it, or for fire (`squeeze`), which has to stay
 * on its pipe, flattened against it.
 */
function floored(name: string, p: BonePose, squeeze = false): BonePose {
  if (FLAT.has(name)) return p;
  const [c, s, sx, sy] = [Math.cos(rad(p.rot ?? 0)), Math.sin(rad(p.rot ?? 0)), p.sx ?? 1, p.sy ?? 1];
  const deep = Math.max(...rimOf(name).map(([x, y]) => x * sx * s + y * sy * c));
  const room = 0.12 - (p.y ?? 0);
  if (deep <= room) return p;
  return squeeze && room > 0.4 && Math.abs(slopeOf(p.rot ?? 0)) < 1
    ? { ...p, sy: (sy * room) / deep }
    : { ...p, y: 0.12 - deep };
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;

export function bake(clip: AnimClip, footing: Footing, autoBlur = true): AnimClip {
  const posed = clip.keys.filter((k) => k.pose);
  const last = clip.length;
  const frames = Array.from({ length: last + 1 }, (_, f) => channelsAt(clip, posed, f));
  const get = (c: Channels, name: string, key: 'x' | 'y' | 'rot', rest = 0) => c[name]?.[key] ?? rest;
  // A clip that turns right over keeps one drawing and turns it; the rest use the nose-up drawings.
  const flips = frames.some((c) => Math.abs(get(c, 'go', 'rot')) > 60);
  const first = frames[0]!;
  const springs = {
    lean: new Spring(get(first, 'cab', 'rot'), 0.2, 0.36, 9),
    tall: new Spring(first.cab?.sy ?? 1, 0.24, 0.4, 0.12),
    jaw: new Spring(get(first, 'jaw', 'y'), 0.3, 0.42, 0.4),
    drop: WHEELS.map((w, i) => new Spring(0.35 + 0.04 * i, 0.3 - 0.03 * i, w.front ? 0.34 : 0.4, 0.8)),
  };
  let before: { rot: number; x: number; y: number }[] = [];
  const solve = (f: number): Solved => {
    const c = frames[f]!;
    const heading = ((((YAW + get(c, 'view', 'rot') + 180) % 360) + 360) % 360) - 180;
    const mirror = Math.abs(heading) > 90 ? -1 : 1;
    const yaw = nearestYaw(mirror > 0 ? heading : Math.sign(heading) * 180 - heading);
    const rot = get(c, 'go', 'rot');
    const tilted = !flips && yaw === YAW;
    const pitch = tilted ? nearest(PITCHES, -rot * mirror) : 0;
    const bend = tilted ? nearest(BENDS, get(c, 'view', 'y')) : 0;
    const view: View = { yaw, pitch, bend };
    const turn = rot + mirror * pitch;
    /** The same turn within half a turn of level, so a car that has flipped right over counts as standing. */
    const slope = slopeOf(turn);
    const thin = c.thin ?? {};
    const [sx, sy] = [(thin.sx ?? 1) * mirror, thin.sy ?? 1];
    const [cos, sin] = [Math.cos(rad(turn)), Math.sin(rad(turn))];
    /** A point drawn on the car, turned with it, from the body bone. */
    const swung = ([x, y]: Pt, down = 0): Pt => {
      const [u, v] = [x * sx, (y + MIDDLE + down) * sy];
      return [u * cos - v * sin, u * sin + v * cos];
    };
    const rest = mountRest(yaw);
    const mounts = WHEELS.map((w, i) => swung(flat([w.x, TYRE.r, w.z], view), rest[i]));

    const headYaw = nearest(HEADS, Math.abs(yaw) === 90 ? yaw : yaw + HEAD + get(c, 'view', 'x'));
    const cabinView: View = { yaw: headYaw, pitch: headYaw === YAW + HEAD ? pitch : 0, bend: 0 };
    const spare = cabinView.pitch - pitch;
    const on = (p: V3, v: View): Pt => {
      const [x, y] = flat(p, v);
      return [x, y + MIDDLE];
    };
    const lip = on(NOSE, view);
    const brow = -(pitch + bend * 0.95);

    // Where the body goes.
    const [dx, dy] = [get(c, 'go', 'x'), get(c, 'go', 'y')];
    const sag = get(c, 'sus', 'y');
    let [bx, by] = [dx, dy];
    if (footing === 'ground') {
      const byWheels = -TYRE.r + sag - Math.max(...mounts.map((p) => p[1])) - BODY[1];
      const low = (points: Pt[], x = 0, y = 0, deg = 0) => {
        const [lc, ls] = [Math.cos(rad(deg)), Math.sin(rad(deg))];
        return Math.max(
          ...points.map(([u, v]) => swung([x + u * lc - v * ls, y + u * ls + v * lc - MIDDLE])[1]),
        );
      };
      const lows = [low(rimOfHull(view))];
      if (yaw > 8)
        lows.push(
          low(
            rimOf(jawName(yaw)),
            lip[0] + get(c, 'jaw', 'x'),
            lip[1] + Math.min(0.1, get(c, 'jaw', 'y')),
            brow,
          ),
        );
      if (Math.abs(slope) > 40) {
        lows.push(low(rimOfCabin(cabinView), 0, 0, spare));
        if (EYE_YAWS.includes(headYaw))
          lows.push(low(rimOf(eyesName('calm', headYaw)), ...on(GAZE, cabinView), -cabinView.pitch));
        const hung = swung([0, -MIDDLE], 0.9)[1];
        lows.push(...mounts.map((p) => p[1] + hung + TYRE.r));
      }
      const byBody = -Math.max(...lows) - 0.02 - BODY[1];
      by = Math.min(byWheels, byBody) + dy;
      // A tilt turns about the axle that stays down, which keeps its place.
      const up = -slopeOf(rot) * mirror;
      const [i, j] = up > 0 ? [0, 2] : [1, 3];
      const parked = WHEELS.map((w) => flat([w.x, TYRE.r, w.z], level(yaw))[0]);
      const [was, is] = [parked[i]! + parked[j]!, mounts[i]![0] + mounts[j]![0]];
      bx += ((was * sx - is) / 2) * (1 - smooth(45, 85, Math.abs(slope)));
    }
    const m: Affine = {
      a: cos * sx,
      b: sin * sx,
      c: -sin * sy,
      d: cos * sy,
      tx: BODY[0] + bx,
      ty: BODY[1] + by,
    };

    // What the springs feel: how the body sped up since the last two frames.
    const now = { rot, x: bx, y: by };
    const [p1, p2] = [before[0] ?? now, before[1] ?? before[0] ?? now];
    const jolt = (key: 'rot' | 'x' | 'y') =>
      key === 'rot'
        ? clamp(slopeOf(now.rot - p1.rot) - slopeOf(p1.rot - p2.rot), -8, 8)
        : clamp(now[key] - 2 * p1[key] + p2[key], -1.2, 1.2);
    before = [now, p1];
    // The lean is kept as it looks on screen, so it carries on when he turns past the viewer and his drawing mirrors.
    const push = -jolt('x') * 5.5 - jolt('rot') * 0.34;
    const lean = mirror * springs.lean.step(mirror * get(c, 'cab', 'rot'), clamp(push, -3, 3));
    const tall = springs.tall.step(c.cab?.sy ?? 1, clamp(jolt('y') * 0.06, -0.05, 0.05));
    const jaw = springs.jaw.step(
      get(c, 'jaw', 'y'),
      clamp(-jolt('y') * 0.16 + jolt('rot') * 0.02, -0.12, 0.12),
    );

    const pose: Channels = {
      car: { sx: c.car?.sx ?? 1, sy: c.car?.sy ?? 1 },
      body: { x: bx, y: by, rot: turn, sx, sy },
      shell: { y: get(c, 'shake', 'y'), rot: get(c, 'shake', 'rot') },
    };
    // The cabin leans about the middle of its base.
    const [px, py] = flat([CABIN.cx, 5.6, 0], view);
    const tip = lean + spare;
    const [lc, ls] = [Math.cos(rad(tip)), Math.sin(rad(tip))];
    const wide = (c.cab?.sx ?? 1) * (1 + (1 - tall) * 0.5);
    const [qx, qy] = [px * wide, (py + MIDDLE) * tall];
    pose.cabin = {
      x: px - (qx * lc - qy * ls) + get(c, 'cab', 'x'),
      y: py + MIDDLE - (qx * ls + qy * lc) + get(c, 'cab', 'y'),
      rot: tip,
      sx: wide,
      sy: tall,
    };
    const gaze = on(GAZE, cabinView);
    pose.eyes = { x: gaze[0], y: gaze[1], rot: -cabinView.pitch };
    const roof = on([CABIN.cx, 10.3, 0], cabinView);
    pose.wear = { x: roof[0], y: roof[1], rot: -cabinView.pitch };
    // A long load shows less of its length the further he turns.
    const length = Math.max(0.3, Math.cos(rad(headYaw)) / Math.cos(rad(YAW + HEAD)));
    pose.load = { ...pose.wear, rot: pose.wear.rot! - 16 * (1 - length), sx: length };
    // On his roof, what is on the rack folds away into the room there is under him.
    if (footing === 'ground' && Math.abs(slope) > 60) {
      const [wx, wy] = [roof[0] - px, roof[1] - py - MIDDLE];
      const [cx, cy] = [px + wx * wide * lc - wy * tall * ls, py + MIDDLE + wx * wide * ls + wy * tall * lc];
      const room = -(BODY[1] + by + swung([cx, cy - MIDDLE])[1]);
      const deep = Math.max(
        ...['wear/bow', 'wear/dial', 'wear/board'].flatMap((name) =>
          rimOf(name).map(([x, y]) => (x * mirror * sin + y * cos) * 1.05),
        ),
      );
      const k = clamp(room / deep, 0.02, 1);
      pose.wear = { ...pose.wear, sx: k, sy: k };
      pose.load = { ...pose.load, sx: length * k, sy: k };
    }
    pose.mouth = { x: lip[0], y: lip[1], rot: brow };
    pose.jaw = { x: lip[0] + get(c, 'jaw', 'x'), y: lip[1] + jaw, rot: brow + get(c, 'jaw', 'rot') };

    if (footing === 'ground' && yaw > 8 && Math.abs(slope) < 60) {
      const [jc, js] = [Math.cos(rad(pose.jaw.rot!)), Math.sin(rad(pose.jaw.rot!))];
      const bottom =
        BODY[1] +
        by +
        Math.max(
          ...rimOf(jawName(yaw)).map(
            ([u, v]) => swung([pose.jaw!.x! + u * jc - v * js, pose.jaw!.y! + u * js + v * jc - MIDDLE])[1],
          ),
        );
      pose.jaw.y! -= Math.max(0, bottom);
    }

    // The wheels, each reaching for the floor on its own spring.
    const upright = -slope * (1 - smooth(12, 45, Math.abs(slope)));
    WHEELS.forEach((w, i) => {
      const [mx, my] = mounts[i]!;
      const y0 = BODY[1] + by + my;
      const drop = springs.drop[i]!.step(get(c, 'sus', 'x', 0.35), clamp(-jolt('y') * 0.35, -0.2, 0.2));
      const hang = footing === 'free' ? get(c, 'sus', 'x') : drop;
      let at: Pt;
      if (footing === 'ground' && Math.abs(slope) < 50) {
        const y = clamp(-TYRE.r, y0 - PRESS, y0 + DROP);
        at = [BODY[0] + bx + mx, Math.min(-TYRE.r, y)];
      } else {
        const [ex, ey] = swung([0, -MIDDLE], hang);
        at = [BODY[0] + bx + mx + ex, y0 + ey];
      }
      if (footing === 'free' && w.name === 'B2') {
        // On a ledge the far back tyre would be drawn inside the wall, so it tucks in behind the near one.
        const k = 0.75 * smooth(4, 22, Math.abs(slope));
        const [tx, ty] = [mounts[2]![0] - mx, mounts[2]![1] - my];
        at = [at[0] + tx * k, at[1] + ty * k];
      }
      const [x, y] = toLocal(m, at[0], at[1]);
      pose[`wheel${w.name}`] = { x, y, rot: footing === 'ground' ? mirror * upright : 0 };
    });
    const steer = get(c, 'steer', 'rot');
    const swaps = namesFor(clip, f);
    const out: Record<string, string | null> = {
      hull: hullName(view),
      wings: wingsName(view),
      cabin: cabinName(cabinView),
    };
    const turns: number[] = [];
    for (const w of WHEELS) {
      const wheelYaw = w.front ? nearestYaw(yaw + steer) : yaw;
      const deg = get(c, w.front ? 'spinF' : 'spinB', 'rot');
      const spin = (n: number) => get(frames[clamp(n, 0, last)]!, w.front ? 'spinF' : 'spinB', 'rot');
      // A clip may ask for a blur, but not on a wheel that has all but stopped.
      const rate = Math.max(Math.abs(spin(f) - spin(f - 1)), Math.abs(spin(f + 1) - spin(f)));
      const blurred = swaps[w.front ? 'wheelF' : 'wheelB'] === 'wheelBlur' && rate > PLAIN_TURN / 2;
      // The tread creeps round only while he rolls along the floor. Changing any drawing makes Pixi go through the whole
      // scene again, so it isn't worth doing in the air, where nobody can see it.
      const rolls = footing === 'ground' && !flips && rate > 1;
      const tread = rolls ? Math.floor(((((deg / 24) % 1) + 1) % 1) * TREADS) % TREADS : 0;
      out[`tyre${w.name}`] = tyreName(wheelYaw, blurred ? 'blur' : tread);
      if (!w.near) continue;
      pose[`hub${w.name}`] = { sx: Math.max(0.12, Math.cos(rad(wheelYaw))) / Math.cos(rad(YAW)) };
      pose[`spin${w.name}`] = { rot: deg };
      out[`wheel${w.name}`] = blurred ? 'wheelBlur' : 'wheel';
      turns.push(deg + turn + (pose[`wheel${w.name}`]!.rot ?? 0));
    }

    // The face, in the turn his head has.
    // He only blinks with his head at rest. Turned, he keeps the same look without the blink.
    const rests = headYaw === YAW + HEAD;
    const named = swaps.eyes ?? 'idle';
    const look = rests ? named : named.replace('idle', 'calm').replace('ready', 'focus');
    const seen = EYE_YAWS.includes(headYaw);
    out.eyes = seen ? eyesName(look, headYaw) : null;
    // Lashes for the costume that has them: a pair blinking in time with a calm face, or one at the corner of each eye.
    const blinks = look === 'idle' || look === 'ready';
    if (!blinks) out.lashIdle = null;
    const corners = seen && !blinks ? lashCorners(look, headYaw) : null;
    for (const [i, eye] of (['lashFar', 'lashNear'] as const).entries()) {
      if (corners) pose[eye] = corners[i]!;
      else out[eye] = null;
    }
    const nose = yaw > 8 ? yaw : null;
    out.mouth = nose ? mouthName(swaps.mouth ?? 'smile', nose) : null;
    out.jaw = nose ? jawName(nose) : null;
    if (swaps.door) {
      const reach = nearest(REACHES, get(c, 'door', 'x'));
      out.door = `door/${reach}`;
      out.doorGap = 'doorGap';
      const [hx, hy] = HINGE;
      pose.door = {
        x: hx,
        y: hy + MIDDLE + get(c, 'door', 'y'),
        rot: get(c, 'door', 'rot') - slope,
        sx: reach ? clamp(get(c, 'door', 'x') / reach, 0.9, 1.1) : 1,
      };
    }
    if (swaps.hood) {
      out.hood = 'hood';
      out.hoodBay = 'hoodBay';
      pose.hood = {
        x: BAY[0] - 1.0 + get(c, 'hood', 'x'),
        y: BAY[1] + MIDDLE - 0.4 + get(c, 'hood', 'y'),
        rot: get(c, 'hood', 'rot'),
        sx: c.hood?.sx ?? 1,
        sy: c.hood?.sy ?? 1,
      };
    }
    if (swaps.brake) out.brake = swaps.brake;

    // Effects stay where they are put, or ride on a part of the car.
    const car = pose.car!;
    for (const [slotName, fx] of EFFECTS) {
      const name = swaps[slotName];
      if (name === undefined) continue;
      out[slotName] = name;
      const p = c[fx];
      if (!name || !p) continue;
      const pin = Math.round(get(c, `${fx}Pin`, 'x'));
      if (!pin) {
        pose[fx] = footing === 'ground' ? floored(name, p) : p;
        continue;
      }
      const at: Pt =
        pin === 1 ? flat(pipeEnd(view), view) : pin === 2 ? flat(NOSE, view) : pin === 4 ? BAY : [0, 0];
      const [ox, oy] = [p.x ?? 0, p.y ?? 0];
      const [u, v] = [ox * mirror, oy];
      const [rc, rs] = [Math.cos(rad(rot)), Math.sin(rad(rot))];
      const [sxp, syp] = pin === 3 ? swung([ox, oy]) : swung(at);
      const [ex, ey] = pin === 3 ? [0, 0] : [u * rc - v * rs, u * rs + v * rc];
      // Fire from a pipe pointing at the floor blasts back along it.
      const level = footing === 'ground' && pin === 1 && slopeOf(rot) < 0;
      const placed = {
        x: (BODY[0] + bx + sxp + ex) * (car.sx ?? 1),
        y: (BODY[1] + by + syp + ey) * (car.sy ?? 1),
        rot: level ? 0 : rot + mirror * (p.rot ?? 0),
        sx: mirror * (p.sx ?? 1),
        sy: p.sy ?? 1,
      };
      pose[fx] = footing === 'ground' ? floored(name, placed, pin === 1) : placed;
    }
    return { pose, swaps: out, turns: turns as [number, number] };
  };

  // A loop runs round twice first, so its springs come back to where they started.
  if (clip.loop) for (let k = 0; k < 2 * last; k++) solve(k % last);
  const solved = frames.map((_, f) => (clip.loop && f === last ? null : solve(f)));
  if (clip.loop) {
    const [start, end] = [solved[0]!, solve(last)];
    const pose = { ...start.pose };
    for (const w of ['B', 'F']) pose[`spin${w}`] = end.pose[`spin${w}`]!;
    if (flips) pose.body = { ...pose.body, rot: end.pose.body!.rot };
    solved[last] = { ...start, pose, turns: end.turns };
  }
  if (autoBlur) blurFast(solved as Solved[], !!clip.loop);
  const keys = (solved as Solved[]).map(({ pose, swaps }, f): Key => {
    const tidy: Channels = {};
    for (const [name, p] of Object.entries(pose)) {
      const q: BonePose = {};
      if (p.x) q.x = r3(p.x);
      if (p.y) q.y = r3(p.y);
      if (p.rot) q.rot = r3(p.rot);
      if ((p.sx ?? 1) !== 1) q.sx = r3(p.sx!);
      if ((p.sy ?? 1) !== 1) q.sy = r3(p.sy!);
      tidy[name] = q;
    }
    return { frame: f, pose: tidy, ease: 'linear', swaps };
  });
  return {
    length: clip.length,
    ...(clip.loop && { loop: true }),
    ...(clip.active && { active: clip.active }),
    keys,
  };
}

/** The names a clip gives its slots on frame `f`: the last key that sets any, over the clip's own. */
function namesFor(clip: AnimClip, f: number): Names {
  let swaps: Key['swaps'];
  for (const k of clip.keys) {
    if (k.frame > f) break;
    if (k.swaps) swaps = k.swaps;
  }
  return { ...clip.swaps, ...swaps };
}

/** Draws a wheel blurred on any frame it turns more than PLAIN_TURN degrees. */
function blurFast(solved: Solved[], loop: boolean): void {
  const last = solved.length - 1;
  const fast = solved.map(({ turns }, f) =>
    turns.map((deg, i) => {
      const was =
        loop && f === 0
          ? solved[last - 1]!.turns[i]! - (solved[last]!.turns[i]! - turns[i]!)
          : (solved[f - 1]?.turns[i] ?? deg);
      let d = deg - was;
      if (loop && (f === 0 || f === last)) d -= 360 * Math.round(d / 360);
      return Math.abs(d) > PLAIN_TURN;
    }),
  );
  solved.forEach((s, f) =>
    (['B', 'F'] as const).forEach((w, i) => {
      if (!fast[f]![i] || s.swaps[`wheel${w}`] !== 'wheel') return;
      s.swaps = { ...s.swaps, [`wheel${w}`]: 'wheelBlur' };
      for (const t of [w, `${w}2`]) s.swaps[`tyre${t}`] = s.swaps[`tyre${t}`]!.replace(/[^/]+$/, 'blur');
    }),
  );
}
