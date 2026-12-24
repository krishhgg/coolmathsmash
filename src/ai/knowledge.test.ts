import { describe, expect, it } from 'vitest';
import { STUN_GUN } from '../fighters/bob-the-robber/entities';
import { allFighters, getFighter, registerFighter } from '../fighters/registry';
import { defineFighter } from '../fighters/types';
import type { HitboxDef, MoveDef } from '../fighters/types';
import { Btn, neutralInput } from '../input/types';
import { createMatch, stepMatch } from '../sim/match';
import { STAGES } from '../stages/registry';
import { hintsFor } from './hints';
import { createCpu } from './index';
import { AERIALS, DASH_INPUTS, GROUND_MOVES, SPECIALS } from './inputs';
import { airStarts, groundStart, knowledge, warmKnowledge, type MoveProbe } from './knowledge';
import { drill } from './testing/recovery';
import { staticStage } from './stage';
import { marioReference } from '../sim/testing/reference';

const STAGE = 'battlefield';

/** Every hitbox the move's hits put out. */
const boxesOf = (m: MoveDef): HitboxDef[] => m.hits.flatMap((h) => h.boxes);

/** Every hitbox the probe saw come out. */
const seen = (p: MoveProbe): HitboxDef[] => p.active.flatMap((a) => a.boxes.map((b) => b.box));

/** The move `name` of `fighter`, which must exist. */
const moveOf = (fighter: string, name: string): MoveDef => getFighter(fighter).moves![name]!;

describe('air probes of specials with an air variant', () => {
  it('play the variant the engine plays, for every fighter', () => {
    const variants = Object.values(allFighters()).flatMap((def) =>
      SPECIALS.flatMap((name) => {
        const air = def.moves?.[name]?.air;
        return air ? [{ fighter: def.id, name, air }] : [];
      }),
    );
    expect(variants.length).toBeGreaterThanOrEqual(5);
    for (const { fighter, name, air } of variants) {
      const p = knowledge(fighter, STAGE).air[name];
      const v = moveOf(fighter, air);
      expect(p, `${fighter} ${name} in the air`).toBeDefined();
      expect(p!.plays).toBe(air);
      expect(p!.def).toBe(v);
      if (!v.hits.length) continue;
      expect(p!.first, `${fighter} ${air}`).toBe(Math.min(...v.hits.map((h) => h.frames[0])) - 1);
      expect(seen(p!).every((b) => boxesOf(v).includes(b))).toBe(true);
    }
  });

  it.each([
    ['runner', 'neutralB', 'neutralBAir'],
    ['runner', 'downB', 'downBAir'],
    ['redball', 'sideB', 'sideBAir'],
  ])("give %s's air %s the hitboxes of %s, not the grounded move's", (fighter, name, air) => {
    const k = knowledge(fighter, STAGE);
    const p = k.air[name]!;
    const v = moveOf(fighter, air);
    expect(p.first).toBe(v.hits[0]!.frames[0] - 1);
    expect(p.last).toBe(Math.max(...v.hits.map((h) => h.frames[1])) - 1);
    expect(seen(p).length).toBeGreaterThan(0);
    expect(seen(p).every((b) => boxesOf(v).includes(b))).toBe(true);
    expect(seen(p).some((b) => boxesOf(moveOf(fighter, name)).includes(b))).toBe(false);
    expect(k.ground[name]!.plays).toBe(name);
  });

  it("put out Runner's spike, Red Ball's air vine and Runner's 4% kick", () => {
    const runner = knowledge('runner', STAGE);
    expect(seen(runner.air.downB!).every((b) => b.angle === 270)).toBe(true);
    expect(seen(runner.ground.downB!).every((b) => b.angle === 25)).toBe(true);
    expect(runner.air.neutralB!.damage).toBe(4);
    expect(runner.ground.neutralB!.damage).toBe(8);
    const redball = knowledge('redball', STAGE);
    expect(Math.min(...seen(redball.air.sideB!).map((b) => b.bkb))).toBe(40);
    expect(Math.min(...seen(redball.ground.sideB!).map((b) => b.bkb))).toBe(50);
  });

  it("fire Bob the Robber's Stun Gun and Johnny's Laser Gun on their air frames", () => {
    const bob = knowledge('bob-the-robber', STAGE).air.neutralB!;
    expect(bob.plays).toBe('neutralBAir');
    expect(bob.spawns.map((s) => [s.kind, s.t])).toEqual([['bob-the-robber/stunShot', STUN_GUN.shot - 1]]);
    expect(bob.shot).not.toBeNull();
    const johnny = knowledge('johnny', STAGE);
    const laser = (name: string) => moveOf('johnny', name).spawn![0]!;
    expect(johnny.air.neutralB!.spawns[0]!.t).toBe(laser('neutralBAir').frame - 1);
    expect(johnny.ground.neutralB!.spawns[0]!.t).toBe(laser('neutralB').frame - 1);
    expect(johnny.air.neutralB!.spawns[0]!.t).toBeLessThan(johnny.ground.neutralB!.spawns[0]!.t);
    expect(johnny.air.neutralB!.shot).not.toBeNull();
  });
});

describe('CPUs and air variants', () => {
  it("lash a Red Ball with no jumps left back to Battlefield's ledge with his air Tongue Lash", () => {
    // 40 units out from the right ledge at its height: the up special gets back from here too, but the tether is
    // the quicker way, and a level 9 CPU takes it.
    const m = drill(STAGE, 120, 0, 'redball');
    const f = m.fighters[0]!;
    f.jumpsUsed = getFighter('redball').stats.jumps;
    const cpu = createCpu({ port: 0, level: 9, seed: 5 });
    const path: string[] = [];
    for (let i = 0; i < 600 && f.action !== 'ledgeHang' && f.stocks === 3; i++) {
      stepMatch(m, [cpu.input(m), neutralInput()]);
      const at = `${f.action}${f.move ? `:${f.move}` : ''}`;
      if (path.at(-1) !== at) path.push(at);
    }
    expect(f.stocks).toBe(3);
    expect(path).toEqual(['aerial:sideBAir', 'tetherPull:sideBAir', 'ledgeCatch', 'ledgeHang']);
  });

  // Whether one match calls for it depends on how that match plays. Since recovery plans double jump before their
  // special (src/ai/recovery.ts), Red Ball uses no special at all in seed 1's match, and since directional air dodges
  // slide as far as Ultimate's, he can win a match without it. So the seeds of src/ai/bench.ts play from seed 2 until
  // both fighters have used it.
  it('play their air side specials in level 9 matches, Red Ball against Runner', () => {
    const uses = [0, 0];
    for (let seed = 2; seed <= 4 && uses.includes(0); seed++) {
      const m = createMatch({
        seed,
        stage: STAGE,
        stocks: 3,
        ports: [{ fighter: 'redball' }, { fighter: 'runner' }],
      });
      const cpus = [0, 1].map((port) => createCpu({ port, level: 9, seed: seed * 7919 + port }));
      while (m.frame < 8 * 60 * 60 && m.fighters.every((f) => f.stocks > 0)) {
        stepMatch(
          m,
          cpus.map((c) => c.input(m)),
        );
        for (const e of m.events) if (e.type === 'move' && e.move === 'sideBAir') uses[e.port]!++;
      }
    }
    expect(uses[0]).toBeGreaterThan(0);
    expect(uses[1]).toBeGreaterThan(0);
  }, 120_000);
});

describe('ground probes', () => {
  // The ground probe stood the fighter at the stage's middle, keeping its footing from where it spawned. Bloxorz
  // Platform's middle is a 16-wide hole and its spawn is on the left board, so every probe there ended 8 left, at the
  // hole's edge, and dash moves fell in. Run Tunnel's spawn is on its left block, so probes there snapped 48 left.
  it('stand on the floor under the middle, or 1 in from the near end of the nearest floor ahead', () => {
    const at = (stage: string) => {
      const info = staticStage(stage);
      const g = groundStart(info)!;
      const e = info.c.edges[g.edge]!;
      return { x: g.x, floor: [e.a.x, e.b.x].sort((a, b) => a - b) };
    };
    expect(at('battlefield')).toEqual({ x: 0, floor: [-80, 80] });
    // Bloxorz Platform's right board runs from 8 to 88: 79 units ahead, Battlefield's middle has 80.
    expect(at('bloxorz-platform')).toEqual({ x: 9, floor: [8, 88] });
    // Run Tunnel's middle block, -32 to 32; Forest Temple's dip, 10 wide and 6 down.
    expect(at('run-tunnel')).toEqual({ x: 0, floor: [-32, 32] });
    expect(at('forest-temple')).toEqual({ x: 0, floor: [-5, 5] });
  });

  it('know every ground move a fighter has, on every stage, unless it carries the fighter out', () => {
    const missing: string[] = [];
    for (const [id, def] of Object.entries(allFighters())) {
      const avoid = new Set(hintsFor(id).avoid ?? []);
      for (const stage of Object.keys(STAGES)) {
        const k = knowledge(id, stage);
        for (const name of [...GROUND_MOVES, ...Object.keys(DASH_INPUTS)])
          if (def.moves?.[name] && !avoid.has(name) && !k.ground[name])
            missing.push(`${id} ${name} on ${stage}`);
      }
    }
    // Wheely's Ramp Jump drifts out of the blast zone in its helpless fall from any stage's middle, which drops a ground
    // move (#326). Bob the Robber's up special carries him 34 units ahead, off Run Tunnel's 64-wide middle block.
    expect(missing.sort()).toEqual([
      'bob-the-robber upB on run-tunnel',
      ...Object.keys(STAGES)
        .map((stage) => `wheely upB on ${stage}`)
        .sort(),
    ]);
  }, 60_000);

  it("end where Battlefield's do on Bloxorz Platform's board: a jab in place, a dash attack 18 ahead", () => {
    const blox = knowledge('fireboy', 'bloxorz-platform').ground;
    const bf = knowledge('fireboy', 'battlefield').ground;
    const end = (p: MoveProbe | undefined) =>
      p && [p.busy, p.endDx, p.endDy, p.endsGrounded, p.first, p.last];
    expect(end(blox.jab)).toEqual(end(bf.jab));
    expect(end(blox.dashAttack)).toEqual(end(bf.dashAttack));
    expect(end(blox.dashGrab)).toEqual(end(bf.dashGrab));
    expect(blox.dashAttack!.endDx).toBeCloseTo(18.05, 2);
  });
});

describe('air probes of moves that end in a helpless fall', () => {
  // The air probe starts every move above the stage's middle. A helpless fall after a move drifts on with its speed,
  // and from there Wheely's Ramp Jump, which carries him 65 units sideways, falls out past the side. Before, that KO
  // dropped the move, so his CPU never knew it had an up special in the air. On smaller stages the same happened to
  // Bloxorz's, Fireboy's and Johnny's on Bloxorz Platform and Duck's on Coolmath Planet, Run Tunnel and World's
  // Hardest Game.
  it('know every aerial and special a fighter has in the air, on every stage, unless the move itself KOs it', () => {
    const missing: string[] = [];
    for (const [id, def] of Object.entries(allFighters())) {
      const avoid = new Set(hintsFor(id).avoid ?? []);
      for (const stage of Object.keys(STAGES)) {
        const k = knowledge(id, stage);
        for (const name of [...AERIALS, ...SPECIALS]) {
          if (def.moves?.[name] && !avoid.has(name) && !k.air[name])
            missing.push(`${id} ${name} on ${stage}`);
        }
      }
    }
    // Down specials that plunge through the hole in Bloxorz Platform's middle, and Fluffy's up special, which rises past
    // the top on the three stages whose top blast zone is 180, are probed from the next start (airStarts).
    expect(missing).toEqual([]);
  }, 60_000);

  it('start air probes 100 above the middle, then over the nearest solid floor, then 50 above it', () => {
    expect(airStarts(staticStage('battlefield'))).toEqual([
      { x: 0, y: 100 },
      { x: 0, y: 50 },
    ]);
    expect(airStarts(staticStage('coolmath-planet'))).toEqual([
      { x: 0, y: 100 },
      { x: 0, y: 50 },
    ]);
    // Bloxorz Platform's middle is a 16-wide hole between two 80-wide boards: the right one, ahead of the probe, at 48.
    expect(airStarts(staticStage('bloxorz-platform'))).toEqual([
      { x: 0, y: 100 },
      { x: 48, y: 100 },
      { x: 48, y: 50 },
    ]);
  });

  it.each([
    ['bloxorz', 'downB', 'bloxorz-platform'],
    ['bloxorz-lying', 'downB', 'bloxorz-platform'],
    ['runner', 'downB', 'bloxorz-platform'],
    ['snailbob', 'downB', 'bloxorz-platform'],
    ['fluffy', 'upB', 'coolmath-planet'],
    ['fluffy', 'upB', 'run-tunnel'],
    ['fluffy', 'upB', 'worlds-hardest-game'],
  ] as const)("keep %s's air %s on %s, probed where the move plays out and lands", (id, move, stage) => {
    const p = knowledge(id, stage).air[move];
    expect(p).toBeDefined();
    expect(p!.endsGrounded).toBe(true);
    // Each lands from a later start: on the right board's bridge tile (y 26) from 100 up, or on the floor from 50 up.
    expect(p!.endDy).toBe(move === 'downB' ? -74 : -50);
  });

  it('still drop an air move that carries its user out of the blast zone from every start', () => {
    // A test fighter whose up special rises 8 units a frame for 60 frames: out of the top from any of the starts.
    const rocket = defineFighter({
      ...marioReference,
      id: 'test-probe-rocket',
      selectable: false,
      moves: {
        ...marioReference.moves,
        upB: {
          kind: 'other',
          faf: 61,
          hits: [],
          script({ f }) {
            f.vel.y = 8;
          },
        },
      },
    });
    registerFighter(rocket);
    for (const stage of ['battlefield', 'bloxorz-platform', 'coolmath-planet'])
      expect(knowledge(rocket.id, stage).air.upB, stage).toBeUndefined();
  });

  it("keep Wheely's Ramp Jump in the air: where it carries him, and helpless after it", () => {
    const k = knowledge('wheely', STAGE);
    const p = k.air.upB!;
    expect(p.plays).toBe('upB');
    expect(p.helpless).toBe(true);
    expect(p.endsGrounded).toBe(false);
    expect(p.endDx).toBeGreaterThan(55);
    expect(p.endDy).toBeGreaterThan(55);
    // On the ground the CPU's attacks trust the probe to land them safely, so a fall out of the blast zone after the
    // move still drops it there.
    expect(k.ground.upB).toBeUndefined();
  });

  // 60 units beside either ledge, 20 and 50 under it, with the double jump left (src/ai/testing/recovery.ts). Before,
  // a level 9 Wheely was KO'd from all four on every seed. From 50 under he needs Ramp Jump; from 20 under, now that
  // recovery plans double jump before their special (src/ai/recovery.ts), a double jump alone gets him back on some
  // seeds.
  it.each([
    [-140, -20, false],
    [-140, -50, true],
    [140, -20, false],
    [140, -50, true],
  ])(
    'a level 9 Wheely gets back to the stage from (%d, %d) on every seed, with Ramp Jump: %s',
    (x, y, needs) => {
      const ends: string[] = [];
      for (let seed = 1; seed <= 5; seed++) {
        const m = drill(STAGE, x, y, 'wheely');
        const f = m.fighters[0]!;
        const cpu = createCpu({ port: 0, level: 9, seed });
        let ramp = false;
        let end = 'stuck';
        for (let i = 0; i < 600; i++) {
          stepMatch(m, [cpu.input(m), neutralInput()]);
          if (f.move === 'upB') ramp = true;
          if (f.stocks < 3) end = 'ko';
          else if (f.ground !== null || f.action === 'ledgeHang') end = 'back';
          if (end !== 'stuck') break;
        }
        ends.push(`seed ${seed}: ${end}${ramp ? ' with Ramp Jump' : ''}`);
      }
      const back = ends.map((e) => e.replace(' with Ramp Jump', ''));
      expect(back).toEqual([1, 2, 3, 4, 5].map((seed) => `seed ${seed}: back`));
      if (needs) expect(ends).toEqual(back.map((e) => `${e} with Ramp Jump`));
      else expect(ends.some((e) => e.endsWith('with Ramp Jump'))).toBe(true);
    },
    60_000,
  );
});

describe('a recovery that carries the CPU back over the stage', () => {
  // Wheely and Johnny as they were on frame 4983 of the seed 1 level 9 match in src/ai/bench.ts before #326, patched
  // into a new match: Wheely 0.6 units past Battlefield's right edge, falling with his double jump left, and Johnny in
  // his double jump above the stage. There Wheely Ramp Jumped on the next frame and self-destructed on frame 5156. On
  // these CPU seeds he Ramp Jumps too, which carries him back over the stage at 2 units a frame and leaves him
  // helpless. The CPU used to drop its recovery plan once there was stage under him and give no input over the middle,
  // so he drifted off the left side; the plan steers that fall, as the planner checked it.
  it.each([11, 24, 31, 76])(
    'keeps steering the helpless fall after Ramp Jump onto the stage (CPU seed %d)',
    (seed) => {
      const m = createMatch({
        seed: 1,
        stage: STAGE,
        stocks: 3,
        ports: [{ fighter: 'wheely' }, { fighter: 'johnny' }],
      });
      for (let i = 0; i < 30; i++) stepMatch(m, [neutralInput(), neutralInput()]);
      const [w, j] = m.fighters;
      Object.assign(w!, {
        pos: { x: 80.64, y: 23.71 },
        prevPos: { x: 80.26, y: 24.39 },
        vel: { x: 0.381, y: -0.802 },
        ground: null,
        action: 'fall',
        actionFrame: 6,
        facing: 1,
        jumpsUsed: 1,
        airFrames: 27,
        damage: 48.7,
      });
      Object.assign(j!, {
        pos: { x: 62.59, y: 64.38 },
        prevPos: { x: 62.84, y: 64.45 },
        vel: { x: -0.252, y: -0.068 },
        ground: null,
        action: 'doubleJump',
        actionFrame: 25,
        facing: -1,
        jumpsUsed: 2,
        damage: 62.8,
      });
      const cpu = createCpu({ port: 0, level: 9, seed });
      let ramp = false;
      let end = 'stuck';
      for (let i = 0; i < 400 && end === 'stuck'; i++) {
        stepMatch(m, [cpu.input(m), neutralInput()]);
        if (w!.move === 'upB') ramp = true;
        if (w!.stocks < 3) end = 'ko';
        else if (w!.ground !== null || w!.action === 'ledgeHang') end = 'back';
      }
      expect(ramp).toBe(true);
      expect(end).toBe('back');
      expect(Math.abs(w!.pos.x)).toBeLessThan(30);
    },
    60_000,
  );
});

describe('move probes made ahead of the match', () => {
  it('cover every fighter and every form it turns into, and are the knowledge the CPU then reads', () => {
    const warm = warmKnowledge(['bloxorz', 'fireboy'], STAGE);
    expect(warm.map((k) => k.id)).toEqual(['bloxorz', 'bloxorz-lying', 'fireboy', 'watergirl']);
    for (const k of warm) expect(knowledge(k.id, STAGE)).toBe(k);
  });

  it('name the forms a match really turns fighters into: Bloxorz tipping over, Fireboy swapping to Watergirl', () => {
    // Bloxorz walks by tipping end over end, which makes it bloxorz-lying; Fireboy's down special swaps in Watergirl.
    for (const [fighter, input] of [
      ['bloxorz', { ...neutralInput(), x: 100 }],
      ['fireboy', { ...neutralInput(), y: -100, buttons: Btn.Special }],
    ] as const) {
      const m = createMatch({ seed: 1, stage: STAGE, stocks: 3, ports: [{ fighter }] });
      for (let i = 0; i < 40; i++) stepMatch(m, [neutralInput()]);
      const seen = new Set<string>();
      for (let i = 0; i < 90; i++) {
        stepMatch(m, [i < 30 ? input : neutralInput()]);
        seen.add(m.fighters[0]!.fighter);
      }
      const ids = warmKnowledge([fighter], STAGE).map((k) => k.id);
      expect(seen.size, fighter).toBeGreaterThan(1);
      for (const id of seen) expect(ids, fighter).toContain(id);
    }
  });
});
