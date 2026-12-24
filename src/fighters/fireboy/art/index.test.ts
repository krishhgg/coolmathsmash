import { describe, expect, it } from 'vitest';
import { flattenPath, poseBounds, shapesContain, slotsCovering } from '../../../render/rig/geometry';
import { resolveSymbol, samplePose, toLocal } from '../../../render/rig/sample';
import { largestLoop, strays } from '../../../render/rig/shadeChecks';
import { moveClipFrame } from '../../../render/rig/timing';
import {
  AIR_DODGE_NEUTRAL,
  GETUP_ROLL,
  GETUP_STAND,
  GRAB,
  ROLL_BACK,
  ROLL_FORWARD,
  SPOT_DODGE,
  TECH_IN_PLACE,
  TECH_ROLL,
} from '../../../sim/constants';
import { moves } from '../moves';
import type { PathShape } from '../../../render/rig/types';
import { HEAD_R } from './rig';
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
  grabRelease: GRAB.releaseLag,
  taunt: 60,
};

/**
 * How far below the floor (rig y 0) a drawn part may reach in a grounded clip. Tweening between the planted
 * stand and crouch dips the feet by up to 0.19.
 */
const FLOOR = 0.2;

describe('fireboy art', () => {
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

  it('keeps the chin on the neck in every clip, over the shadow drawn on the torso', () => {
    // The shadow covers the torso up to its top, so no light shows over it when the chin lifts.
    const fill = art.rig.symbols.torso as PathShape[];
    for (let x = -0.6; x <= 0.6; x += 0.1)
      for (let y = -2; y < -1.2; y += 0.05)
        if (shapesContain([fill[1]!], x, y))
          expect(shapesContain([fill.at(-1)!], x, y), `shadow at ${x}, ${y}`).toBe(true);
    for (const [name, clip] of Object.entries(art.clips))
      for (let f = 0; f <= clip.length; f += 0.5) {
        const { world, symbols, z } = samplePose(art, name, f, 0);
        if (!symbols.head || !symbols.torso) continue;
        // With the head behind it nothing shades the torso.
        expect(symbols.torso, `${name}@${f}`).toBe(z.head! < z.torso! ? 'torsoBare' : 'torso');
        const { c, d, tx, ty } = world.head!;
        const [x, y] = toLocal(world.torso!, c * HEAD_R + tx, d * HEAD_R + ty);
        expect(Math.abs(x), `${name}@${f}`).toBeLessThan(0.25);
        // The torso's round top is at -1.96. In rolls the head sinks into the body.
        expect(y, `${name}@${f}`).toBeGreaterThan(-1.7);
      }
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

  it('keeps every drawn part on or above the floor through both rolls', () => {
    for (const name of ['rollForward', 'rollBack'])
      for (let f = 0; f <= art.clips[name]!.length; f++)
        expect(poseBounds(art, samplePose(art, name, f, f))[3], `${name}@${f}`).toBeLessThan(FLOOR);
  });

  it('flickers on the match clock and keeps the flame colours inside the outline', () => {
    for (const head of ['headFront', 'headSide', 'headDown', 'headUp']) {
      const at = (frame: number) => resolveSymbol(art.rig.symbols, head, frame)!;
      const frames = [0, 4, 8, 12, 16].map(at);
      expect(at(3)).toBe(at(0));
      expect(at(20)).toBe(at(0));
      const outlines = new Set<string>();
      for (const name of frames) {
        const shapes = art.rig.symbols[name];
        if (!Array.isArray(shapes)) throw new Error(`missing flame drawing ${name}`);
        const [outline, ...colours] = shapes;
        outlines.add(outline!.d);
        for (const colour of colours) {
          const points = flattenPath(colour.d).flat();
          for (let i = 0; i < points.length; i += 2)
            expect(shapesContain([outline!], points[i]!, points[i + 1]!), name).toBe(true);
          expect(strays(colour.d, outline!.d), `${name}, ${JSON.stringify(colour.fill)}`).toBeLessThan(0.005);
          expect(largestLoop(colour.d), `${name}, ${JSON.stringify(colour.fill)}`).toBeLessThan(0.01);
        }
      }
      expect(outlines.size).toBe(5);
    }
  });

  it('keeps every flame phase above the stage on knockdown and get-up', () => {
    const head = { ...art, rig: { ...art.rig, slots: art.rig.slots.filter((s) => s.bone === 'head') } };
    for (const clip of ['down', 'getupStand', 'getupAttack'])
      for (let f = 0; f <= art.clips[clip]!.length; f += 0.25)
        for (const clock of [0, 4, 8, 12, 16]) {
          const pose = samplePose(art, clip, f, clock);
          expect(poseBounds(head, pose)[3], `${clip}@${f} ${pose.symbols.head}`).toBeLessThan(FLOOR);
        }
  });

  it('has costumes with the same colour keys, an icon and a fireball', () => {
    const keys = Object.keys(art.palettes.default).sort();
    expect(Object.keys(art.palettes)).toEqual(['default', 'light', 'ice', 'crystal', 'twin']);
    expect(art.icon).toBe(art.costumeIcons?.default);
    for (const [name, palette] of Object.entries(art.palettes)) {
      const icon = art.costumeIcons?.[name];
      expect(icon).toContain(palette.fire);
      expect(icon).toContain(palette.eye);
      expect(icon).not.toContain('#ff00ff');
      expect(Object.keys(palette).sort()).toEqual(keys);
      for (const c of Object.values(palette)) expect(c).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(art.icon).toMatch(/^<svg [^>]*viewBox="[-\d. ]+"/);
    expect(art.icon.length).toBeGreaterThan(1000);
    expect(art.projectiles?.fireball).toBeDefined();
  });
});
