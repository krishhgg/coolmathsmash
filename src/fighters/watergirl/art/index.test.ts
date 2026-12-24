import { describe, expect, it } from 'vitest';
import { flattenPath, poseBounds, shapesContain, slotsCovering } from '../../../render/rig/geometry';
import { resolveSymbol, samplePose } from '../../../render/rig/sample';
import type { PathShape } from '../../../render/rig/types';
import { SINK } from '../../../render/rig/swingChecks';
import { moveClipFrame } from '../../../render/rig/timing';
import {
  AIR_DODGE_NEUTRAL,
  GETUP_ROLL,
  GETUP_STAND,
  ROLL_BACK,
  ROLL_FORWARD,
  SPOT_DODGE,
  TECH_IN_PLACE,
  TECH_ROLL,
} from '../../../sim/constants';
import { art as fireboy } from '../../fireboy/art';
import { getFighter } from '../../registry';
import { WAVE, WAVE_BOXES } from '../finalSmashData';
import { moves } from '../moves';
import { art } from '.';

/** Canonical clip lengths (loops: any length). */
const LENGTHS: Record<string, number | 'loop' | 'hold'> = {
  idle: 'loop',
  walk: 'loop',
  dash: 10,
  run: 'loop',
  runBrake: 14,
  turn: 8,
  crouch: 'hold',
  jumpSquat: 3,
  jump: 40,
  doubleJump: 30,
  fall: 'loop',
  land: 4,
  shield: 'hold',
  spotDodge: SPOT_DODGE.faf - 1,
  rollForward: ROLL_FORWARD.faf - 1,
  rollBack: ROLL_BACK.faf - 1,
  airDodge: AIR_DODGE_NEUTRAL.faf - 1,
  ledgeCatch: 19,
  ledgeHang: 'loop',
  ledgeClimb: 34,
  ledgeRoll: 45,
  ledgeJump: 20,
  ledgeAttack: 55,
  hitstun: 20,
  tumble: 'loop',
  helpless: 'loop',
  down: 'loop',
  getupStand: GETUP_STAND.faf - 1,
  getupRoll: GETUP_ROLL.faf - 1,
  techInPlace: TECH_IN_PLACE.faf - 1,
  techRoll: TECH_ROLL.faf - 1,
  dizzy: 'loop',
  grabHold: 'loop',
  grabbed: 'loop',
  taunt: 60,
};

describe('watergirl art', () => {
  it('has every canonical clip with its length', () => {
    for (const [name, len] of Object.entries(LENGTHS)) {
      const clip = art.clips[name];
      expect(clip, name).toBeDefined();
      if (len === 'loop') expect(clip!.loop, name).toBe(true);
      else if (typeof len === 'number') expect(clip!.length, name).toBe(len);
      else expect(clip!.loop, name).toBeFalsy();
    }
    for (const name of Object.keys(moves)) expect(art.clips[name]?.active, name).toBeDefined();
  });

  it('only references bones, slots and symbols that exist, with keys in order inside the clip', () => {
    const bones = new Set(art.rig.bones.map((b) => b.name));
    const slots = new Set(art.rig.slots.map((s) => s.name));
    for (const [name, clip] of Object.entries(art.clips)) {
      let last = -Infinity;
      for (const key of clip.keys) {
        expect(key.frame, name).toBeGreaterThanOrEqual(last);
        expect(key.frame, name).toBeLessThanOrEqual(clip.length);
        last = key.frame;
        for (const bone of Object.keys(key.pose ?? {}))
          expect(bones.has(bone), `${name}: bone ${bone}`).toBe(true);
        for (const [slot, sym] of Object.entries({ ...clip.swaps, ...key.swaps })) {
          expect(slots.has(slot), `${name}: slot ${slot}`).toBe(true);
          if (sym !== null) expect(art.rig.symbols[sym], `${name}: symbol ${sym}`).toBeDefined();
        }
      }
      for (let f = 0; f <= clip.length; f++)
        expect(() => samplePose(art, name, f, f), `${name}@${f}`).not.toThrow();
    }
  });

  it("reaches into every hitbox's inner half with a drawn part during the move's active frames", () => {
    const misses: string[] = [];
    for (const [name, move] of Object.entries(moves)) {
      const clip = art.clips[name]!;
      for (const { frames, boxes } of move.hits)
        for (let f = frames[0]; f <= frames[1]; f++) {
          const pose = samplePose(art, name, moveClipFrame(clip, f, move), f);
          for (const { x, y, radius } of boxes) {
            const probes = [
              [0, 0],
              ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [Math.cos(i * 0.785), Math.sin(i * 0.785)]),
            ];
            const hit = probes.some(
              ([dx, dy]) => slotsCovering(art, pose, x + dx! * radius * 0.5, -y - dy! * radius * 0.5).length,
            );
            if (!hit) misses.push(`${name}@${f} (${x}, ${y})`);
          }
        }
    }
    expect(misses).toEqual([]);
  });

  it('stands about 15 units tall and 8 wide, feet on the ground', () => {
    expect(art.height).toBe(15);
    const [x0, y0, x1, y1] = poseBounds(art, samplePose(art, 'idle', 0, 0));
    expect(y1).toBeCloseTo(0, 1);
    expect(-y0).toBeGreaterThan(14.5);
    expect(-y0).toBeLessThan(15.5);
    expect(x1 - x0).toBeGreaterThan(7.5);
    expect(x1 - x0).toBeLessThan(9);
  });

  it("keeps the hair and the fringe inside her head's outline in every view", () => {
    for (const view of ['headFront', 'headSide', 'headUp', 'headDown']) {
      const [head, ...rest] = art.rig.symbols[view] as PathShape[];
      const edge = flattenPath(head!.d, 24)[0]!;
      const ink = head!.stroke!.width / 2;
      // All but the hair tie, the last shape, which stands on top of her head.
      for (const [i, shape] of rest.slice(0, -1).entries())
        for (const p of flattenPath(shape.d, 24))
          for (let j = 0; j < p.length; j += 2) {
            const [x, y] = [p[j]!, p[j + 1]!];
            if (shapesContain([head!], x, y)) continue;
            let out = Infinity;
            for (let k = 0; k < edge.length; k += 2) {
              const [ax, ay] = [edge[k]!, edge[k + 1]!];
              const [bx, by] = [edge[(k + 2) % edge.length]! - ax, edge[(k + 3) % edge.length]! - ay];
              const along = ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1);
              const t = Math.min(1, Math.max(0, along));
              out = Math.min(out, Math.hypot(ax + t * bx - x, ay + t * by - y));
            }
            expect(
              out + (shape.stroke?.width ?? 0) / 2,
              `${view} shape ${i + 1} at (${x}, ${y})`,
            ).toBeLessThan(ink + 0.03);
          }
    }
  });

  it('pours a wave down the ponytail on the match clock in every view', () => {
    for (const hair of ['hairFront', 'hairSide', 'hairFloat', 'hairDown']) {
      const names = Array.from({ length: 40 }, (_, i) => resolveSymbol(art.rig.symbols, hair, i)!);
      expect(new Set(names).size, hair).toBe(8);
      expect(resolveSymbol(art.rig.symbols, hair, 40), hair).toBe(names[0]);
      const outlines = [...new Set(names)].map((n) => (art.rig.symbols[n] as PathShape[])[0]!.d);
      expect(new Set(outlines).size, hair).toBe(8);
    }
  });

  it('turns the ponytail with her head on every frame of every clip, and blows it up as she falls', () => {
    const drawn = (symbol: string | null) => symbol?.replace(/\d+$/, '');
    const views: Record<string, string> = {
      headFront: 'hairFront',
      headSide: 'hairSide',
      headUp: 'hairFront',
      headDown: 'hairDown',
    };
    for (const [name, clip] of Object.entries(art.clips))
      for (let f = 0; f <= clip.length; f++) {
        const { head, hair } = samplePose(art, name, f, f).symbols;
        const falling = (name === 'fall' || name === 'helpless') && head === 'headFront';
        expect(drawn(hair!), `${name}@${f}`).toBe(falling ? 'hairFloat' : views[head!]);
      }
  });

  it('keeps her head and every step of the ponytail above the floor on knockdown, get-ups and rolls', () => {
    const slots = art.rig.slots.filter((s) => ['hair', 'head'].includes(s.name));
    const head = { ...art, rig: { ...art.rig, slots } };
    const clips = ['down', 'getupStand', 'getupAttack', 'getupRoll', 'getupRollBack', 'techInPlace'];
    for (const clip of [...clips, 'techRoll', 'techRollBack', 'rollForward', 'rollBack'])
      for (let f = 0; f <= art.clips[clip]!.length; f += 0.25)
        for (let clock = 0; clock < 40; clock += 5) {
          const pose = samplePose(art, clip, f, clock);
          expect(poseBounds(head, pose)[3], `${clip}@${f} ${pose.symbols.hair}`).toBeLessThan(SINK);
        }
  });

  it("wears Fireboy's costumes under the same names, each with a portrait in its own colours", () => {
    const keys = Object.keys(art.palettes.default).sort();
    expect(Object.keys(art.palettes)).toEqual(Object.keys(fireboy.palettes));
    expect(art.icon).toBe(art.costumeIcons?.default);
    for (const [name, palette] of Object.entries(art.palettes)) {
      expect(Object.keys(palette).sort()).toEqual(keys);
      for (const c of Object.values(palette)) expect(c).toMatch(/^#[0-9a-f]{6}$/);
      const icon = art.costumeIcons?.[name];
      expect(icon).toMatch(/^<svg [^>]*viewBox="[-\d. ]+"/);
      for (const colour of ['water', 'hair', 'foam', 'iris']) expect(icon, name).toContain(palette[colour]);
      expect(icon, name).not.toContain('#ff00ff');
    }
  });

  it("draws Tidal Wave's wave on its boxes: on every frame it is out, facing both ways, its front and top within 1.5 units of theirs", () => {
    const prop = art.projectiles!.wave!;
    /** A unit and a half: the foam stands half a unit out, and the lip rocks by 0.3 between drawings. */
    const NEAR = 1.5;
    const misses: string[] = [];
    for (let age = 1; age <= WAVE.lifetime; age++) {
      // As the renderer draws it (src/render/entities.ts): the loop on the entity's age, x mirrored by its facing.
      const name = resolveSymbol(prop.symbols, prop.symbol, age)!;
      const shapes = prop.symbols[name] as PathShape[];
      for (const facing of [1, -1] as const) {
        const boxes = WAVE_BOXES.map((b) => ({ x: b.x * facing, y: b.y, r: b.radius }));
        let [front, top] = [-Infinity, -Infinity];
        for (const shape of shapes) {
          // The drawing is y down round the entity's centre, the boxes y up. A stroke reaches half its width out.
          const ink = (shape.stroke?.width ?? 0) / 2;
          for (const p of flattenPath(shape.d))
            for (let i = 0; i < p.length; i += 2) {
              const [x, y] = [p[i]! * prop.scale * facing, -p[i + 1]! * prop.scale];
              const out = Math.min(...boxes.map((b) => Math.hypot(x - b.x, y - b.y) - b.r)) + ink;
              if (out > NEAR)
                misses.push(
                  `${name} facing ${facing} (${x.toFixed(1)}, ${y.toFixed(1)}) by ${out.toFixed(2)}`,
                );
              front = Math.max(front, x * facing + ink);
              top = Math.max(top, y + ink);
            }
        }
        const boxFront = Math.max(...boxes.map((b) => b.x * facing + b.r));
        const boxTop = Math.max(...boxes.map((b) => b.y + b.r));
        expect(Math.abs(front - boxFront), `${name} front, facing ${facing}`).toBeLessThanOrEqual(NEAR);
        expect(Math.abs(top - boxTop), `${name} top, facing ${facing}`).toBeLessThanOrEqual(NEAR);
      }
    }
    expect(misses).toEqual([]);
  });

  it('is the art the game draws for her, so swapping in shows it', () => {
    expect(getFighter('watergirl').art).toBe(art);
  });
});
