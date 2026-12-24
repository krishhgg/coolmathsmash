import { describe, expect, it } from 'vitest';
import { Btn, neutralInput } from '../input/types';
import { spawnEntity } from '../sim/entities/entities';
import { createMatch, stepMatch, type MatchState } from '../sim/match';
import { LASER } from '../fighters/johnny/entities';
import { registerStage } from '../stages/registry';
import { stage as runTunnel } from '../stages/run-tunnel/geometry';
import { createCpu } from './index';
import { press } from './inputs';
import { knowledge } from './knowledge';
import { run, soloMatch, type Driver } from './look';
import { seenShots, shotHit, shotThreat, type ForeseenShot } from './shots';

const STAGE = 'battlefield';

/** Port 0 a Fireboy at x -40 facing right, port 1 a Fireboy at x 40 facing left, standing on Battlefield. */
function duel(): MatchState {
  const m = createMatch({
    seed: 1,
    stage: STAGE,
    stocks: 3,
    ports: [{ fighter: 'fireboy' }, { fighter: 'fireboy' }],
  });
  for (let i = 0; i < 30; i++) stepMatch(m, [neutralInput(), neutralInput()]);
  Object.assign(m.fighters[0]!, { pos: { x: -40, y: 0 }, prevPos: { x: -40, y: 0 }, facing: 1 });
  Object.assign(m.fighters[1]!, { pos: { x: 40, y: 0 }, prevPos: { x: 40, y: 0 }, facing: -1 });
  return m;
}

/** Port 1's Fireball, put out in front of it heading left as its neutral special puts one out, `ahead` frames ago. */
function incoming(m: MatchState, ahead: number): void {
  const s = knowledge('fireboy', STAGE).ground.neutralB!.spawns[0]!;
  const f = m.fighters[1]!;
  const e = spawnEntity(m, {
    kind: s.kind,
    owner: 1,
    pos: { x: f.pos.x - s.ox - s.vx * ahead, y: f.pos.y + s.oy },
  });
  Object.assign(e, {
    age: 1 + ahead,
    vel: { x: -s.vx, y: s.vy },
    facing: -1,
    lifetime: s.lifetime,
    data: { ...s.data },
  });
}

function fireball(m: MatchState) {
  const [me, opp] = m.fighters;
  const p = knowledge('fireboy', STAGE).ground.neutralB!;
  const path = run(soloMatch(m, opp!), 110);
  return shotHit(m, me!, p, 0, 1, (s) => ({ x: me!.pos.x + s.dx, y: me!.pos.y + s.dy }), {
    path,
    errX: 0,
    seen: seenShots(m, me!, 0),
  });
}

/** Shots `opp` spawns over `frames` frames in a solo look-ahead, as `Cpu.foresee` records them at lag 0. */
function foreseen(m: MatchState, oppPort: number, frames: number, drive?: Driver): ForeseenShot[] {
  const opp = m.fighters[oppPort]!;
  const solo = soloMatch(m, opp);
  solo.nextEntityId = m.nextEntityId;
  const shots: ForeseenShot[] = [];
  const seen = new Set<number>();
  run(solo, frames, drive, (_f, t) => {
    for (const e of solo.entities) {
      if (e.owner !== 0 || e.dead || e.id < m.nextEntityId || seen.has(e.id)) continue;
      seen.add(e.id);
      shots.push({ t, e: { ...structuredClone(e), owner: opp.port } });
    }
    return false;
  });
  return shots;
}

describe("CPUs and their opponent's shots", () => {
  it("count a Fireball that would clank with the opponent's coming the other way as no hit, as the match has it", () => {
    expect(fireball(duel())).not.toBeNull();

    const m = duel();
    incoming(m, 10);
    expect(fireball(m)).toBeNull();
    // In the match the two Fireballs clank and the other Fireboy is never hit.
    const clanks: number[] = [];
    let struck = false;
    for (let i = 0; i < 110; i++) {
      stepMatch(m, [i === 0 ? press({ buttons: Btn.Special }) : neutralInput(), neutralInput()]);
      for (const e of m.events) if (e.type === 'entityDestroy' && e.reason === 'clank') clanks.push(e.id);
      struck ||= m.events.some((e) => e.type === 'hit' && e.victim === 1);
    }
    expect(clanks).toHaveLength(2);
    expect(struck).toBe(false);
  });

  it("count a Fireball as a hit when its own Fireball already out clanks the opponent's first, as the match has it", () => {
    // Port 0's Fireball just out at x -34 heads right, port 1's at x -4 heads left: they meet first, and a new
    // Fireball from port 0 then flies clear.
    const m = duel();
    const s = knowledge('fireboy', STAGE).ground.neutralB!.spawns[0]!;
    for (const [owner, x, dir] of [
      [0, -34, 1],
      [1, -4, -1],
    ] as const) {
      const e = spawnEntity(m, { kind: s.kind, owner, pos: { x, y: s.oy } });
      Object.assign(e, { age: 1, vel: { x: s.vx * dir, y: s.vy }, facing: dir, lifetime: s.lifetime });
    }
    const hit = fireball(m);
    expect(hit).not.toBeNull();
    // In the match the first two clank, and the new Fireball hits port 1 on the frame the CPU predicted.
    let clankAt = -1;
    let hitAt = -1;
    for (let i = 0; i < 110 && hitAt < 0; i++) {
      stepMatch(m, [i === 0 ? press({ buttons: Btn.Special }) : neutralInput(), neutralInput()]);
      if (clankAt < 0 && m.events.some((e) => e.type === 'entityDestroy' && e.reason === 'clank'))
        clankAt = i;
      if (m.events.some((e) => e.type === 'hit' && e.victim === 1)) hitAt = i;
    }
    expect(clankAt).toBeGreaterThanOrEqual(0);
    expect(clankAt).toBeLessThan(hitAt);
    expect(hitAt).toBe(hit!.t);
  });

  it("see the opponent's Fireball coming as a threat, on the frame it would hit", () => {
    expect(shotThreat(duel(), duel().fighters[0]!, [], [], 36)).toBeNull();
    // Port 1 fires; 40 frames later its Fireball is about 40 units from port 0.
    const m = duel();
    for (let i = 0; i < 40; i++)
      stepMatch(m, [neutralInput(), i === 0 ? press({ buttons: Btn.Special }) : neutralInput()]);
    expect(m.entities.filter((e) => e.owner === 1)).toHaveLength(1);
    const threat = shotThreat(m, m.fighters[0]!, seenShots(m, m.fighters[0]!, 0), [], 36);
    expect(threat).not.toBeNull();
    // Played out in the match with port 0 standing still, the Fireball hits it on that frame.
    let hitAt = -1;
    for (let t = 0; t < 36 && hitAt < 0; t++) {
      stepMatch(m, [neutralInput(), neutralInput()]);
      if (m.events.some((e) => e.type === 'hit' && e.victim === 0)) hitAt = t;
    }
    expect(hitAt).toBe(threat!.t);
  });

  it("see Johnny's upgraded laser as a threat until it reaches the CPU, and its burst after", () => {
    // The bolt bursts on the first fighter it hits (src/fighters/johnny/upgrade.ts), so it must fly on in the CPU's
    // copy of the match as it does in the match.
    const m = createMatch({
      seed: 1,
      stage: STAGE,
      stocks: 3,
      ports: [{ fighter: 'fireboy' }, { fighter: 'johnny' }],
    });
    for (let i = 0; i < 30; i++) stepMatch(m, [neutralInput(), neutralInput()]);
    Object.assign(m.fighters[0]!, { pos: { x: -40, y: 0 }, prevPos: { x: -40, y: 0 }, facing: 1 });
    Object.assign(m.fighters[1]!, { pos: { x: 40, y: 0 }, prevPos: { x: 40, y: 0 }, facing: -1 });
    const e = spawnEntity(m, { kind: 'johnny/megaLaser', owner: 1, pos: { x: 30.6, y: 9.6 } });
    Object.assign(e, { age: 1, vel: { x: -LASER.speed, y: 0 }, facing: -1 });
    const me = m.fighters[0]!;
    const threat = shotThreat(m, me, seenShots(m, me, 0), [], 36);
    expect(threat).not.toBeNull();
    let hitAt = -1;
    for (let t = 0; t < 36 && hitAt < 0; t++) {
      stepMatch(m, [neutralInput(), neutralInput()]);
      if (m.events.some((x) => x.type === 'hit' && x.victim === 0)) hitAt = t;
    }
    expect(hitAt).toBe(threat!.t);
    expect(threat!.until).toBeGreaterThan(threat!.t);
  });

  it("see an opponent's shot as a threat when it crosses the opponent's own raft, as the match has it", () => {
    // A shot passes over its own fighter's Duck Raft in the match. In the CPU's copy the raft has to stay that
    // fighter's too, or the shot is used up on it.
    const m = createMatch({
      seed: 1,
      stage: STAGE,
      stocks: 3,
      ports: [{ fighter: 'fireboy' }, { fighter: 'raftwars' }],
    });
    for (let i = 0; i < 30; i++) stepMatch(m, [neutralInput(), neutralInput()]);
    Object.assign(m.fighters[0]!, { pos: { x: -40, y: 0 }, prevPos: { x: -40, y: 0 }, facing: 1 });
    Object.assign(m.fighters[1]!, { pos: { x: 40, y: 0 }, prevPos: { x: 40, y: 0 }, facing: -1 });
    spawnEntity(m, { kind: 'raftwars/duckRaft', owner: 1, pos: { x: -20, y: 5 } });
    const s = knowledge('raftwars', STAGE).ground.ftilt!.spawns[0]!;
    const shot = spawnEntity(m, { kind: s.kind, owner: 1, pos: { x: 0, y: 5 } });
    Object.assign(shot, { age: 1, vel: { x: -s.vx, y: s.vy }, facing: -1, lifetime: s.lifetime });
    const me = m.fighters[0]!;
    const threat = shotThreat(m, me, seenShots(m, me, 0), [], 36);
    expect(threat).not.toBeNull();
    let hitAt = -1;
    for (let t = 0; t < 36 && hitAt < 0; t++) {
      stepMatch(m, [neutralInput(), neutralInput()]);
      if (m.events.some((e) => e.type === 'hit' && e.victim === 0)) hitAt = t;
    }
    expect(hitAt).toBe(threat!.t);
  });

  it("see no threat in two opponents' shots that clank with each other first (three players)", () => {
    // Port 0 at x -60; port 1's Fireball heads for it from x -15, close enough to hit it within the CPU's 36 frames of
    // look-ahead, and port 2's comes the other way from x -45: the two meet at about x -30. In the CPU's copy each
    // opponent's shots need an owner of their own, or they pass through each other there.
    const m = createMatch({
      seed: 1,
      stage: STAGE,
      stocks: 3,
      ports: [{ fighter: 'fireboy' }, { fighter: 'fireboy' }, { fighter: 'fireboy' }],
    });
    const idle = () => m.fighters.map(() => neutralInput());
    for (let i = 0; i < 30; i++) stepMatch(m, idle());
    for (const [port, x, facing] of [
      [0, -60, 1],
      [1, 50, -1],
      [2, 70, -1],
    ] as const) {
      Object.assign(m.fighters[port]!, { pos: { x, y: 0 }, prevPos: { x, y: 0 }, facing });
    }
    const s = knowledge('fireboy', STAGE).ground.neutralB!.spawns[0]!;
    const fire = (owner: number, x: number, dir: 1 | -1) => {
      const e = spawnEntity(m, { kind: s.kind, owner, pos: { x, y: s.oy } });
      Object.assign(e, { age: 1, vel: { x: s.vx * dir, y: s.vy }, facing: dir, lifetime: s.lifetime });
    };
    const me = m.fighters[0]!;
    fire(1, -15, -1);
    expect(shotThreat(m, me, seenShots(m, me, 0), [], 36)).not.toBeNull();
    fire(2, -45, 1);
    expect(shotThreat(m, me, seenShots(m, me, 0), [], 36)).toBeNull();
    let clanks = 0;
    let struck = false;
    for (let t = 0; t < 50; t++) {
      stepMatch(m, idle());
      clanks += m.events.filter((x) => x.type === 'entityDestroy' && x.reason === 'clank').length;
      struck ||= m.events.some((x) => x.type === 'hit' && x.victim === 0);
    }
    expect([clanks, struck]).toEqual([2, false]);
  });

  it('see no threat in a shot that its own shot already out meets and clanks first', () => {
    // Port 0 has just fired; port 1's Fireball is 36 units off and would hit port 0 on its own.
    const m = duel();
    const s = knowledge('fireboy', STAGE).ground.neutralB!.spawns[0]!;
    for (const [owner, x, dir] of [
      [0, -34, 1],
      [1, -4, -1],
    ] as const) {
      const e = spawnEntity(m, { kind: s.kind, owner, pos: { x, y: s.oy } });
      Object.assign(e, { age: 1, vel: { x: s.vx * dir, y: s.vy }, facing: dir, lifetime: s.lifetime });
    }
    const me = m.fighters[0]!;
    expect(shotThreat(m, me, seenShots(m, me, 0), [], 36)).toBeNull();
    const alone = duel();
    const lone = spawnEntity(alone, { kind: s.kind, owner: 1, pos: { x: -4, y: s.oy } });
    Object.assign(lone, { age: 1, vel: { x: -s.vx, y: s.vy }, facing: -1, lifetime: s.lifetime });
    expect(
      shotThreat(alone, alone.fighters[0]!, seenShots(alone, alone.fighters[0]!, 0), [], 36),
    ).not.toBeNull();
    // In the match the two clank and port 0 is never hit.
    let clanks = 0;
    let struck = false;
    for (let t = 0; t < 40; t++) {
      stepMatch(m, [neutralInput(), neutralInput()]);
      clanks += m.events.filter((x) => x.type === 'entityDestroy' && x.reason === 'clank').length;
      struck ||= m.events.some((x) => x.type === 'hit' && x.victim === 0);
    }
    expect([clanks, struck]).toEqual([2, false]);
  });

  it('see a predicted shot that appears already touching the CPU on its spawn frame, as the match has it', () => {
    // Fireboy at x 10 facing left spawns a Fireball at x 4 (radius 2.4), already inside port 0's hurtbox at x 0
    // (radius 4). Before resolving appearance-frame contacts, shotThreat reported the hit a frame late.
    const fb = duel();
    Object.assign(fb.fighters[0]!, { pos: { x: 0, y: 0 }, prevPos: { x: 0, y: 0 }, facing: 1 });
    Object.assign(fb.fighters[1]!, { pos: { x: 10, y: 0 }, prevPos: { x: 10, y: 0 }, facing: -1 });
    for (let i = 0; i < 10; i++)
      stepMatch(fb, [neutralInput(), i === 0 ? press({ buttons: Btn.Special }) : neutralInput()]);
    const fbComing = foreseen(fb, 1, 20);
    expect(fbComing).toHaveLength(1);
    const fbThreat = shotThreat(fb, fb.fighters[0]!, [], fbComing, 36);
    let fbHitAt = -1;
    for (let t = 0; t < 20 && fbHitAt < 0; t++) {
      stepMatch(fb, [neutralInput(), neutralInput()]);
      if (fb.events.some((e) => e.type === 'hit' && e.victim === 0 && e.entity !== undefined)) fbHitAt = t;
    }
    expect(fbHitAt).toBe(fbComing[0]!.t);
    expect(fbThreat?.t).toBe(fbHitAt);

    // Johnny at x 8 facing left spawns a Laser at x -0.5 (radius 1.44, speed 4.6) inside Runner's hurtbox at x 0
    // (radius 3.5). On the next frame the laser moves to x -5.1 and misses, so resolving a frame late missed it
    // altogether.
    const lz = createMatch({
      seed: 1,
      stage: STAGE,
      stocks: 3,
      ports: [{ fighter: 'runner' }, { fighter: 'johnny' }],
    });
    for (let i = 0; i < 30; i++) stepMatch(lz, [neutralInput(), neutralInput()]);
    Object.assign(lz.fighters[0]!, { pos: { x: 0, y: 0 }, prevPos: { x: 0, y: 0 }, facing: 1 });
    Object.assign(lz.fighters[1]!, { pos: { x: 8, y: 0 }, prevPos: { x: 8, y: 0 }, facing: -1 });
    for (let i = 0; i < 3; i++)
      stepMatch(lz, [neutralInput(), i === 0 ? press({ buttons: Btn.Special }) : neutralInput()]);
    const lzComing = foreseen(lz, 1, 15);
    expect(lzComing).toHaveLength(1);
    const lzThreat = shotThreat(lz, lz.fighters[0]!, [], lzComing, 36);
    let lzHitAt = -1;
    for (let t = 0; t < 15 && lzHitAt < 0; t++) {
      stepMatch(lz, [neutralInput(), neutralInput()]);
      if (lz.events.some((e) => e.type === 'hit' && e.victim === 0 && e.entity !== undefined)) lzHitAt = t;
    }
    expect(lzHitAt).toBe(lzComing[0]!.t);
    expect(lzThreat?.t).toBe(lzHitAt);
  });

  it('clank a shot on its first frame against a seen or foreseen shot, as the match has it', () => {
    // Two Fireboys at x -5 and x 5 fire on the same frame: port 0's Fireball spawns at x 1 (overlapping port 1 at
    // x 5) and port 1's spawns at x -1 (overlapping port 0 at x -5). Both Fireballs also overlap each other on their
    // spawn frame, so in the real match they clank before resolveHits and neither fighter is hit.
    const both = duel();
    Object.assign(both.fighters[0]!, { pos: { x: -5, y: 0 }, prevPos: { x: -5, y: 0 }, facing: 1 });
    Object.assign(both.fighters[1]!, { pos: { x: 5, y: 0 }, prevPos: { x: 5, y: 0 }, facing: -1 });
    const fireOn0: Driver = (t) => (t === 0 ? press({ buttons: Btn.Special }) : neutralInput());
    const oppPath = run(soloMatch(both, both.fighters[1]!), 40, fireOn0);
    const oppComing = foreseen(both, 1, 40, fireOn0);
    expect(oppComing).toHaveLength(1);
    const p = knowledge('fireboy', STAGE).ground.neutralB!;
    const me0 = both.fighters[0]!;
    const hitBoth = shotHit(both, me0, p, 0, 1, (s) => ({ x: me0.pos.x + s.dx, y: me0.pos.y + s.dy }), {
      path: oppPath,
      errX: 0,
      shots: oppComing,
    });
    expect(hitBoth).toBeNull();
    let clankAt = -1;
    let clanks = 0;
    let struck = false;
    for (let t = 0; t < 30; t++) {
      const inp = t === 0 ? press({ buttons: Btn.Special }) : neutralInput();
      stepMatch(both, [inp, inp]);
      const c = both.events.filter((e) => e.type === 'entityDestroy' && e.reason === 'clank').length;
      if (c > 0 && clankAt < 0) clankAt = t;
      clanks += c;
      struck ||= both.events.some((e) => e.type === 'hit');
    }
    expect([clankAt, clanks, struck]).toEqual([oppComing[0]!.t, 2, false]);

    // Same spawn point against an already-flying seen shot (a charged Stun Gun shot, 6%, zero gravity) arriving at
    // (1, 8) on frame 16, the exact frame port 0's Fireball spawns there.
    const vsSeen = duel();
    Object.assign(vsSeen.fighters[0]!, { pos: { x: -5, y: 0 }, prevPos: { x: -5, y: 0 }, facing: 1 });
    Object.assign(vsSeen.fighters[1]!, { pos: { x: 5, y: 0 }, prevPos: { x: 5, y: 0 }, facing: -1 });
    const arrive = spawnEntity(vsSeen, {
      kind: 'bob-the-robber/stunShotFull',
      owner: 1,
      pos: { x: 1 + 1.8 * 16, y: 8 },
    });
    Object.assign(arrive, { age: 1, vel: { x: -1.8, y: 0 }, facing: -1, lifetime: 48 });
    const hitSeen = fireball(vsSeen);
    expect(hitSeen).toBeNull();
    let seenClankAt = -1;
    let seenClanks = 0;
    let seenStruck = false;
    for (let t = 0; t < 30; t++) {
      stepMatch(vsSeen, [t === 0 ? press({ buttons: Btn.Special }) : neutralInput(), neutralInput()]);
      const c = vsSeen.events.filter((e) => e.type === 'entityDestroy' && e.reason === 'clank').length;
      if (c > 0 && seenClankAt < 0) seenClankAt = t;
      seenClanks += c;
      seenStruck ||= vsSeen.events.some((e) => e.type === 'hit' && e.victim === 1);
    }
    expect([seenClankAt, seenClanks, seenStruck]).toEqual([16, 2, false]);

    // Defensive side: port 1's foreseen Fireball spawns on frame 0 at (-1, 8) overlapping port 0 at x -5, while
    // port 0's own shot arrives at (-1, 8) on that same frame and clanks it first.
    const def = duel();
    Object.assign(def.fighters[0]!, { pos: { x: -5, y: 0 }, prevPos: { x: -5, y: 0 }, facing: 1 });
    Object.assign(def.fighters[1]!, { pos: { x: 5, y: 0 }, prevPos: { x: 5, y: 0 }, facing: -1 });
    for (let i = 0; i < 16; i++)
      stepMatch(def, [neutralInput(), i === 0 ? press({ buttons: Btn.Special }) : neutralInput()]);
    const defComing = foreseen(def, 1, 10);
    expect(defComing).toHaveLength(1);
    expect(defComing[0]!.t).toBe(0);
    expect(shotThreat(def, def.fighters[0]!, [], defComing, 36)?.t).toBe(0);
    const guard = spawnEntity(def, {
      kind: 'bob-the-robber/stunShotFull',
      owner: 0,
      pos: { x: -1 - 1.8, y: 8 },
    });
    Object.assign(guard, { age: 1, vel: { x: 1.8, y: 0 }, facing: 1, lifetime: 48 });
    expect(shotThreat(def, def.fighters[0]!, [], defComing, 36)).toBeNull();
    stepMatch(def, [neutralInput(), neutralInput()]);
    expect(def.events.filter((e) => e.type === 'entityDestroy' && e.reason === 'clank')).toHaveLength(2);
    expect(def.events.some((e) => e.type === 'hit' && e.victim === 0)).toBe(false);
  });

  it('see an incoming shot as a threat while shielding or in shieldstun, instead of dropping shield into it', () => {
    // Port 0 shielding at x -14 with an incoming Fireball arriving in 2 frames: feeding neutral in shotThreat drops
    // shield into its parry window, which still must count as a threat so the CPU holds shield instead of grabbing.
    const m = duel();
    Object.assign(m.fighters[0]!, {
      pos: { x: -14, y: 0 },
      prevPos: { x: -14, y: 0 },
      facing: 1,
      action: 'shield',
      actionFrame: 6,
      parryFrom: 0,
    });
    Object.assign(m.fighters[1]!, {
      pos: { x: 0, y: 0 },
      prevPos: { x: 0, y: 0 },
      facing: 1,
      action: 'attack',
      move: 'fsmash',
      actionFrame: 24,
    });
    const s = knowledge('fireboy', STAGE).ground.neutralB!.spawns[0]!;
    const ball = spawnEntity(m, { kind: s.kind, owner: 1, pos: { x: -4.5, y: 8 } });
    Object.assign(ball, { age: 10, vel: { x: -s.vx, y: s.vy }, facing: -1, lifetime: s.lifetime });
    const me = m.fighters[0]!;
    const threat = shotThreat(m, me, seenShots(m, me, 8), [], 36);
    expect(threat).toEqual({ t: 2, until: 2 });

    // Same in shieldStun with a shot arriving on frame 0: shieldHit must count too.
    const stunned = structuredClone(m);
    Object.assign(stunned.fighters[0]!, { action: 'shieldStun', actionFrame: 1, hitstun: 5 });
    stunned.entities[0]!.pos.x = -8;
    expect(
      shotThreat(stunned, stunned.fighters[0]!, seenShots(stunned, stunned.fighters[0]!, 8), [], 36),
    ).toEqual({ t: 0, until: 0 });
  });

  it('keep seeing a secondary burst (laserBurst, grenadeBurst) through reaction lag', () => {
    const m = createMatch({
      seed: 1,
      stage: STAGE,
      stocks: 3,
      ports: [{ fighter: 'fireboy' }, { fighter: 'raftwars' }],
    });
    for (let i = 0; i < 30; i++) stepMatch(m, [neutralInput(), neutralInput()]);
    Object.assign(m.fighters[0]!, { pos: { x: -14, y: 0 }, prevPos: { x: -14, y: 0 }, facing: 1 });
    Object.assign(m.fighters[1]!, { pos: { x: 40, y: 0 }, prevPos: { x: 40, y: 0 }, facing: -1 });
    // Grenade on its fuse bursts into grenadeBurst (age 1, lifetime 3); with lag 8 it must remain visible.
    const g = spawnEntity(m, { kind: 'raftwars/grenade', owner: 1, pos: { x: -14, y: 2 } });
    Object.assign(g, { age: 90, vel: { x: 0, y: 0 }, facing: -1 });
    m.fighters[0]!.intangible = 2;
    stepMatch(m, [neutralInput(), neutralInput()]);
    expect(m.entities.map((e) => [e.kind, e.age])).toEqual([['raftwars/grenadeBurst', 1]]);
    const me = m.fighters[0]!;
    const seen = seenShots(m, me, 8);
    expect(seen).toHaveLength(1);
    const threat = shotThreat(m, me, seen, [], 36);
    let hitAt = -1;
    for (let t = 0; t < 5 && hitAt < 0; t++) {
      stepMatch(m, [neutralInput(), neutralInput()]);
      if (m.events.some((e) => e.type === 'hit' && e.victim === 0 && e.entity !== undefined)) hitAt = t;
    }
    expect(threat?.t).toBe(hitAt);
  });

  it('respect live entity caps in shotHit when an existing shot clanks before the new one spawns', () => {
    // Fluffy's candy has max: 1. Her existing candy clanks with Fireboy's Fireball on frame 0, freeing the cap before
    // sideB spawns a new candy on frame 13.
    const m = createMatch({
      seed: 1,
      stage: STAGE,
      stocks: 3,
      ports: [{ fighter: 'fluffy' }, { fighter: 'fireboy' }],
    });
    for (let i = 0; i < 30; i++) stepMatch(m, [neutralInput(), neutralInput()]);
    Object.assign(m.fighters[0]!, { pos: { x: -25, y: 0 }, prevPos: { x: -25, y: 0 }, facing: 1 });
    Object.assign(m.fighters[1]!, { pos: { x: 25, y: 0 }, prevPos: { x: 25, y: 0 }, facing: -1 });
    const cs = knowledge('fluffy', STAGE).ground.sideB!.spawns[0]!;
    const fs = knowledge('fireboy', STAGE).ground.neutralB!.spawns[0]!;
    const candy = spawnEntity(m, { kind: cs.kind, owner: 0, pos: { x: -10, y: 8 } });
    Object.assign(candy, { age: 5, vel: { x: cs.vx, y: 0 }, facing: 1, lifetime: cs.lifetime });
    const fb = spawnEntity(m, { kind: fs.kind, owner: 1, pos: { x: -2, y: 8 } });
    Object.assign(fb, { age: 5, vel: { x: -fs.vx, y: 0 }, facing: -1, lifetime: fs.lifetime });
    const [me, opp] = m.fighters;
    const p = knowledge('fluffy', STAGE).ground.sideB!;
    const path = run(soloMatch(m, opp!), 60);
    const hit = shotHit(m, me!, p, 0, 1, (s) => ({ x: me!.pos.x + s.dx, y: me!.pos.y + s.dy }), {
      path,
      errX: 0,
      seen: seenShots(m, me!, 0),
    });
    expect(hit).not.toBeNull();
    let clankAt = -1;
    let hitAt = -1;
    for (let t = 0; t < 60 && hitAt < 0; t++) {
      stepMatch(m, [t === 0 ? press({ x: 100, buttons: Btn.Special }) : neutralInput(), neutralInput()]);
      if (clankAt < 0 && m.events.some((e) => e.type === 'entityDestroy' && e.reason === 'clank'))
        clankAt = t;
      if (m.events.some((e) => e.type === 'hit' && e.victim === 1 && e.entity !== undefined)) hitAt = t;
    }
    expect(clankAt).toBe(0);
    expect(hitAt).toBe(hit!.t);
  });

  it('keep a foreseen shot that clanks with an existing friendly shot on its spawn frame, so a second shot is still seen', () => {
    // Port 0 has an existing Fireball M1 that meets port 1's spawning Fireball O1 at t = 0, while port 1's older seen
    // Fireball O_seen heads for port 0. If foresee drops O1 on the spawn-frame clank, M1 falsely survives to clank
    // O_seen and port 0 doesn't defend against O_seen.
    const m = duel();
    Object.assign(m.fighters[0]!, { pos: { x: -12, y: 0 }, prevPos: { x: -12, y: 0 }, facing: 1 });
    Object.assign(m.fighters[1]!, { pos: { x: 10, y: 0 }, prevPos: { x: 10, y: 0 }, facing: -1 });
    const cpu = createCpu({ port: 0, level: 9, seed: 1 });
    // Feed 16 frames of history with port 1 starting neutralB on frame 0 so O1 spawns on the next frame (t = 0).
    for (let i = 0; i < 16; i++) {
      cpu.input(m);
      stepMatch(m, [neutralInput(), i === 0 ? press({ buttons: Btn.Special }) : neutralInput()]);
    }
    const s = knowledge('fireboy', STAGE).ground.neutralB!.spawns[0]!;
    const m1 = spawnEntity(m, { kind: s.kind, owner: 0, pos: { x: 2.6, y: 7.8 } });
    Object.assign(m1, { age: 17, vel: { x: s.vx, y: s.vy }, facing: 1, lifetime: s.lifetime });
    const oSeen = spawnEntity(m, { kind: s.kind, owner: 1, pos: { x: 11, y: 7.8 } });
    Object.assign(oSeen, { age: 17, vel: { x: -s.vx, y: s.vy }, facing: -1, lifetime: s.lifetime });
    // Run the CPU for 15 frames against neutral port 1: M1 clanks O1 at t = 0, and port 0 defends against O_seen
    // instead of standing still and taking a direct hit at t = 12.
    let directHit = false;
    let firstClanks = 0;
    for (let t = 0; t < 15; t++) {
      stepMatch(m, [cpu.input(m), neutralInput()]);
      if (t === 0)
        firstClanks = m.events.filter((e) => e.type === 'entityDestroy' && e.reason === 'clank').length;
      directHit ||= m.events.some((e) => e.type === 'hit' && e.victim === 0 && e.entity !== undefined);
    }
    expect(firstClanks).toBe(2);
    expect(directHit).toBe(false);
  });
});

/**
 * Run Tunnel with port 1 starting on the middle floor: two Fireboys end up either side of the right-hand gap, which
 * neither crosses on foot, with only their Fireballs to reach each other. (Port 1's spawn is where the knowledge
 * probe settles, so it stands on the floor it then probes from.)
 */
registerStage({
  ...runTunnel,
  id: 'run-tunnel-middle-start',
  spawns: [
    [-10, 0, 1],
    [64, 0, -1],
    [-20, 0, 1],
    [20, 0, -1],
  ],
});

/** The longest stretch, in frames, of clanks each less than 2 s after the last, in a level 9 CPU match. */
function longestClankRun(fighters: string[], seed: number, frames: number): number {
  const m = createMatch({
    seed,
    stage: 'run-tunnel-middle-start',
    stocks: 3,
    ports: fighters.map((fighter) => ({ fighter })),
  });
  const cpus = fighters.map((_, port) => createCpu({ port, level: 9, seed: seed * 7919 + port }));
  let longest = 0;
  let start = -1;
  let last = -Infinity;
  while (m.frame < frames) {
    stepMatch(
      m,
      cpus.map((c) => c.input(m)),
    );
    if (!m.events.some((e) => e.type === 'entityDestroy' && e.reason === 'clank')) continue;
    if (m.frame - last >= 120) start = m.frame;
    last = m.frame;
    longest = Math.max(longest, last - start);
  }
  return longest;
}

describe('level 9 CPUs with shots either side of a gap', () => {
  // Before, the right-hand Fireboy fired into each of the other's Fireballs 10 frames after it came out, 21 times
  // from frame 103 to frame 1104: a 1000-frame run of clanks.
  it("don't trade Fireballs that clank in the middle (Fireboy mirror, seed 1)", () => {
    expect(longestClankRun(['fireboy', 'fireboy'], 1, 60 * 60)).toBeLessThan(180);
  }, 60_000);

  // Before, Fireboy's Fireball (5.5%) and Bob the Robber's Stun Gun (4%), within 9% of each other, clanked 16 times
  // from frame 1238 to frame 2037.
  it("don't trade Fireballs and Stun Gun shots that clank (Fireboy against Bob the Robber, seed 1)", () => {
    expect(longestClankRun(['fireboy', 'bob-the-robber'], 1, 60 * 60)).toBeLessThan(180);
  }, 60_000);
});
