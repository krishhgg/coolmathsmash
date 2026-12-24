import { describe, expect, it } from 'vitest';
import { flattenPath, poseBounds, shapesBounds, slotsCovering } from '../../../render/rig/geometry';
import { samplePose, type Affine } from '../../../render/rig/sample';
import { KEY_LIGHT } from '../../../render/rig/shade';
import { largestLoop, strays } from '../../../render/rig/shadeChecks';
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
import { moveClipFrame } from '../../../render/rig/timing';
import type { PathShape, RadialGradient } from '../../../render/rig/types';
import { CRATE_RADIUS, entities } from '../entities';
import { SPIN_REV_FRAME, SPIN_ROLL, moves } from '../moves';
import { stats } from '../stats';
import { art } from '.';

/** Canonical clips (docs/art.md) and the engine's own action names, with their lengths (loops: any length). */
const LENGTHS: Record<string, number | 'loop' | 'hold'> = {
  idle: 'loop',
  walk: 'loop',
  dash: stats.dashFrames,
  run: 'loop',
  runBrake: 14,
  turn: 12,
  crouch: 'hold',
  jumpSquat: stats.jumpSquat,
  jump: 40,
  doubleJump: 30,
  fall: 'loop',
  land: 4,
  taunt: 60,
  helpless: 'loop',
  shield: 'hold',
  shieldDrop: 11,
  shieldBreak: 40,
  dizzy: 'loop',
  spotDodge: SPOT_DODGE.faf - 1,
  rollForward: ROLL_FORWARD.faf - 1,
  rollBack: ROLL_BACK.faf - 1,
  airDodge: AIR_DODGE_NEUTRAL.faf - 1,
  ledgeCatch: 19,
  ledgeHang: 'loop',
  ledgeClimb: 33,
  ledgeRoll: 45,
  ledgeJump: 20,
  ledgeAttack: 55,
  hitstun: 20,
  tumble: 'loop',
  down: 'loop',
  downBound: 26,
  getupStand: GETUP_STAND.faf - 1,
  techInPlace: TECH_IN_PLACE.faf - 1,
  techRoll: TECH_ROLL.faf - 1,
  getupRoll: GETUP_ROLL.faf - 1,
  respawn: 'loop',
  grabbed: 'loop',
  grabHold: 'loop',
};

/**
 * Every move but Rocket Hover, which has no hit or spawn to key its clip to and is checked in its own test below.
 * Crate Drop keys its spawn frame as its active window, as Fireboy's fireball does.
 */
const drawnMoves = Object.entries(moves).filter(([name]) => name !== 'upB');

describe('snail bob art', () => {
  it('has every canonical clip, and a clip with active windows for every standard move', () => {
    for (const [name, len] of Object.entries(LENGTHS)) {
      const clip = art.clips[name];
      expect(clip, name).toBeDefined();
      if (len === 'loop') expect(clip!.loop, name).toBe(true);
      else if (typeof len === 'number') expect(clip!.length, name).toBe(len);
      else expect(clip!.loop, name).toBeFalsy();
    }
    for (const [name] of drawnMoves) expect(art.clips[name]?.active, name).toBeDefined();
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

  it('never draws the face or the arms without the head, nor an eye without its stalk', () => {
    const loose: string[] = [];
    for (const [name, clip] of Object.entries(art.clips))
      for (let f = 0; f <= clip.length; f++) {
        const { symbols } = samplePose(art, name, f, f);
        const needs: [string, string][] = [
          ['eyeF', 'stalkF2'],
          ['eyeB', 'stalkB2'],
          ['mouth', 'head'],
          ['stalkF1', 'head'],
          ['stalkB1', 'head'],
          ['foreF', 'neck'],
          ['foreB', 'neck'],
        ];
        for (const [part, host] of needs)
          if (symbols[part] && !symbols[host]) loose.push(`${name}@${f}: ${part} without ${host}`);
      }
    expect(loose).toEqual([]);
  });

  it("reaches into every hitbox's inner half with a drawn part during the move's active frames", () => {
    const misses: string[] = [];
    for (const [name, move] of drawnMoves) {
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

  it("shows Rocket Hover's booster and flame for the whole hover, past the clip's end, and in no other clip", () => {
    expect(art.clips.upB!.length).toBe(moves.upB!.faf - 1);
    for (const f of [2, 5, 12, 24, 60, 143]) {
      const { symbols } = samplePose(art, 'upB', moveClipFrame(art.clips.upB!, f, moves.upB), f);
      expect(symbols.rocket, `upB@${f}`).toBe('rocket');
      expect(symbols.flame, `upB@${f}`).toMatch(/^flame\d$/);
    }
    const flames = new Set([24, 25, 26, 27].map((g) => samplePose(art, 'upB', 24, g).symbols.flame));
    expect(flames.size).toBeGreaterThan(1);
    for (const [name, clip] of Object.entries(art.clips)) {
      if (name === 'upB') continue;
      for (let f = 0; f <= clip.length; f++) {
        const { symbols } = samplePose(art, name, f, f);
        expect([symbols.rocket, symbols.flame], `${name}@${f}`).toEqual([null, null]);
      }
    }
  });

  it('keeps Shell Spin and Crate Drop on the floor: the shell rolls on its rim and the foot stays planted', () => {
    const off: string[] = [];
    for (const name of ['sideB', 'neutralB']) {
      const clip = art.clips[name]!;
      for (let f = 0; f <= clip.length; f++)
        for (const g of [0, 1, 2, 3]) {
          const bottom = poseBounds(art, samplePose(art, name, f, f + g))[3];
          if (Math.abs(bottom) > 0.3) off.push(`${name}@${f}: ${bottom.toFixed(2)}`);
        }
    }
    expect(off).toEqual([]);
  });

  it("revs Shell Spin on the move's rev frame and keeps it spinning while Special holds that frame", () => {
    const clip = art.clips.sideB!;
    expect(clip.length).toBe(moves.sideB!.faf - 1);
    expect(clip.active).toEqual([SPIN_ROLL]);
    const rev = moveClipFrame(clip, SPIN_REV_FRAME, moves.sideB);
    expect(clip.keys.some((k) => k.frame === rev && k.pose)).toBe(true);
    const held = Array.from({ length: 8 }, (_, g) => samplePose(art, 'sideB', rev, 600 + g).symbols);
    expect(new Set(held.map((s) => s.spiral)).size).toBe(4);
    expect(new Set(held.map((s) => s.fx1)).size).toBe(3);
    expect(samplePose(art, 'sideB', SPIN_ROLL[0], SPIN_ROLL[0]).symbols.spiral).toBe('spiral');
    expect(samplePose(art, 'sideB', clip.length, clip.length).symbols.head).toBe('head');
  });

  it('presses the remote as the crate spawns, and shows the remote in no other clip but the Final Smash, which it calls', () => {
    const clip = art.clips.neutralB!;
    const spawn = moves.neutralB!.spawn![0]!.frame;
    expect(clip.length).toBe(moves.neutralB!.faf - 1);
    expect(clip.active).toEqual([[spawn, spawn]]);
    const pressed = samplePose(art, 'neutralB', spawn, spawn).symbols;
    expect([pressed.fx1, pressed.fx2]).toEqual(['remotePressed', expect.stringMatching(/^signal\d$/)]);
    expect(samplePose(art, 'neutralB', clip.length, clip.length).symbols.fx1).toBeNull();
    const remotes = new Set(['remote', 'remotePressed']);
    for (const [name, c] of Object.entries(art.clips)) {
      if (name === 'neutralB' || name === 'finalSmash' || name === 'finalSmashCinematic') continue;
      for (let f = 0; f <= c.length; f++)
        expect(remotes.has(samplePose(art, name, f, f).symbols.fx1 ?? ''), `${name}@${f}`).toBe(false);
    }
  });

  it("draws the crate for both of Crate Drop's entities, filling the entity's body", () => {
    const props = art.projectiles!;
    expect(Object.keys(props).sort()).toEqual(['crate', 'crateFall']);
    for (const name of Object.keys(props)) expect(entities[name], name).toBeDefined();
    for (const prop of Object.values(props)) {
      expect(prop.scale).toBe(1);
      const [x0, y0, x1, y1] = shapesBounds(prop.symbols[prop.symbol] as PathShape[]);
      for (const [edge, want] of [
        [x0, -CRATE_RADIUS],
        [y0, -CRATE_RADIUS],
        [x1, CRATE_RADIUS],
        [y1, CRATE_RADIUS],
      ])
        expect(edge).toBeCloseTo(want!, 2);
    }
    expect(props.crate!.preview!.neutralB!.y).toBe(CRATE_RADIUS);
  });

  it('stands 13 units tall and about 12 wide, feet on the ground', () => {
    expect(art.height).toBe(stats.height);
    const [x0, y0, x1, y1] = poseBounds(art, samplePose(art, 'idle', 0, 0));
    expect(y1).toBeCloseTo(0, 1);
    expect(-y0).toBeGreaterThan(12.5);
    expect(-y0).toBeLessThan(13.5);
    expect(x1 - x0).toBeGreaterThan(stats.width - 0.5);
    expect(x1 - x0).toBeLessThan(stats.width + 1.5);
  });

  // motion.ts keeps his lowest point on the floor by the drawn parts, so shading past a form would lift him off it.
  it('keeps the shading of every part inside its form, with no strip that folds over itself', () => {
    const of = (name: string) => art.rig.symbols[name] as PathShape[];
    const shells = ['shell', 'shellHung', 'shellOver', 'shellTipped'];
    const feet = ['foot', 'foot1', 'foot2', 'foot3'];
    const rest = ['lip', 'neck', 'head', 'stalkLow', 'stalkHigh', 'eye', 'eyeWide', 'upperArm'];
    // The first shape of a part is its whole form. The fist and the open hand are made of more than one, and the gloss is
    // a symbol of its own that lies on the shell.
    const parts = [
      ...[...shells, ...feet, ...rest].map((name) => [name, [of(name)[0]!.d], of(name).slice(1)] as const),
      ...['fist', 'hand'].map(
        (name) => [name, of(`${name}Line`).flatMap(({ d }) => d.split(/(?=M)/)), of(name).slice(1)] as const,
      ),
      ...['gloss', 'glossHung', 'glossOver'].map((name) => [name, [of('shell')[0]!.d], of(name)] as const),
    ];
    for (const [name, forms, shading] of parts)
      for (const { d, fill, stroke } of shading) {
        if (!fill || stroke) continue;
        const label = `${name}, ${JSON.stringify(fill)}`;
        expect(Math.min(...forms.map((form) => strays(d, form))), label).toBeLessThan(0.01);
        expect(largestLoop(d), label).toBeLessThan(0.01);
        const [box, whole] = [shapesBounds([{ d }]), shapesBounds(forms.map((form) => ({ d: form })))];
        expect(box[3], label).toBeLessThanOrEqual(whole[3]);
      }
  });

  it('lights him from the upper left in every costume, with more than one tone on each part', () => {
    const middle = (shapes: readonly PathShape[]) => {
      const [x0, y0, x1, y1] = shapesBounds([...shapes]);
      return [(x0 + x1) / 2, (y0 + y1) / 2] as const;
    };
    const of = (name: string) => art.rig.symbols[name] as PathShape[];
    const lit = (name: string) => of(name)[1]!;
    for (const [name, light] of [
      ['shell', of('gloss')],
      ['shell', [lit('shell')]],
      ['neck', [lit('neck')]],
      ['head', [lit('head')]],
      ['eye', [lit('eye')]],
      ['eyeWide', [lit('eyeWide')]],
    ] as const) {
      const [x, y] = middle(light);
      const [cx, cy] = middle([of(name)[0]!]);
      expect(x, name).toBeLessThan(cx);
      expect(y, name).toBeLessThan(cy);
    }
    // The stalks stand up, so their light is only to the left.
    for (const name of ['stalkLow', 'stalkHigh'])
      expect(middle([lit(name)])[0], name).toBeLessThan(middle([of(name)[0]!])[0]);
    const bright = (c: string) =>
      [0.2126, 0.7152, 0.0722].reduce(
        (sum, k, i) => sum + k * parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16),
        0,
      );
    for (const [costume, p] of Object.entries(art.palettes))
      for (const tones of [
        ['bodyHi', 'body', 'bodySh'],
        ['shellHi', 'shell', 'shellLo'],
        ['lipHi', 'lip'],
        ['spiralHi', 'spiral'],
        ['eye', 'eyeLo'],
      ])
        for (let i = 1; i < tones.length; i++)
          expect(
            bright(p[tones[i - 1]!]!) - bright(p[tones[i]!]!),
            `${costume}, ${tones.join(' ')}`,
          ).toBeGreaterThan(10);
  });

  /** How many degrees the way from a bone's origin to its point (x, y) is off the light, on the screen. */
  const offLight = ({ a, b, c, d }: Affine, [x, y]: readonly [number, number]) => {
    // Facing back, he is mirrored, light and all.
    const ahead = Math.sign(a * d - b * c);
    const angle = (Math.atan2(b * x + d * y, ahead * (a * x + c * y)) * 180) / Math.PI;
    return Math.abs(((angle - KEY_LIGHT + 540) % 360) - 180);
  };
  const halves = (length: number) => Array.from({ length: 2 * length + 1 }, (_, i) => i / 2);

  it('keeps the light on the upper left of his shell, hanging, sliding and upside down too', () => {
    const shown = new Set<string>();
    const off: string[] = [];
    for (const [name, clip] of Object.entries(art.clips)) {
      // The light turns with him as he tumbles, and with a shell that spins right round.
      if (name === 'tumble') continue;
      const slides = name === 'dashAttack' || name === 'dair';
      for (const f of halves(clip.length)) {
        const { symbols, world } = samplePose(art, name, f, f);
        if (!symbols.shell || (!symbols.gloss && !slides)) continue;
        shown.add(symbols.shell);
        const { cx, cy } = (art.rig.symbols[symbols.shell] as PathShape[])[1]!.fill as RadialGradient;
        const lights = [[cx, cy] as const];
        if (symbols.gloss) {
          expect(symbols.shell, `${name}@${f}`).toBe(symbols.gloss.replace('gloss', 'shell'));
          for (const mark of art.rig.symbols[symbols.gloss] as PathShape[]) {
            const [x0, y0, x1, y1] = shapesBounds([mark]);
            lights.push([(x0 + x1) / 2, (y0 + y1) / 2]);
          }
        }
        const from = Math.max(...lights.map((at) => offLight(world.shell!, at)));
        // A drawing is only swapped on a whole frame, so half a frame later a quick turn has taken it further round.
        if (from > (Number.isInteger(f) ? 62 : 85)) off.push(`${name}@${f}: ${from.toFixed()} degrees`);
      }
    }
    expect(off).toEqual([]);
    expect([...shown].sort()).toEqual(['shell', 'shellHung', 'shellOver', 'shellTipped']);
  });

  it('lights his arms from the upper left as he reaches forward and up', () => {
    const slots = art.rig.slots.filter(({ name }) => /^(arm|fore)[BF]$/.test(name));
    let [shown, lit] = [0, 0];
    for (const [name, clip] of Object.entries(art.clips))
      for (const f of halves(clip.length)) {
        const { symbols, world } = samplePose(art, name, f, f);
        for (const slot of slots) {
          const arm = art.rig.symbols[symbols[slot.name] ?? ''] as PathShape[] | undefined;
          if (!arm) continue;
          // The way the lit part lies from the middle of the whole one.
          const [whole, light] = [shapesBounds([arm[0]!]), shapesBounds([arm[1]!])];
          const side = Math.sign(light[0] + light[2] - whole[0] - whole[2]);
          shown++;
          if (offLight(world[slot.bone]!, [side, 0]) < 90) lit++;
        }
      }
    expect(shown).toBeGreaterThan(1000);
    expect(lit / shown).toBeGreaterThan(0.9);
  });

  it('has costumes with the same colour keys, an icon and a ledge grip', () => {
    const keys = Object.keys(art.palettes.default).sort();
    expect(Object.keys(art.palettes).length).toBeGreaterThanOrEqual(5);
    for (const palette of Object.values(art.palettes)) {
      expect(Object.keys(palette).sort()).toEqual(keys);
      for (const c of Object.values(palette)) expect(c).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(art.icon).toMatch(/^<svg [^>]*viewBox="[-\d. ]+"/);
    expect(art.icon.length).toBeGreaterThan(1000);
    expect(art.ledgeGrip![0]).toBeCloseTo(stats.width / 2 + 0.5);
    expect(art.ledgeGrip![1]).toBeCloseTo(-stats.height * 0.85);
  });

  it('draws the icon in viewBox coordinates, centred, with no transform for the HUD to drop', () => {
    expect(art.icon).not.toContain('transform');
    const [vx, vy, size] = /viewBox="([^"]+)"/.exec(art.icon)![1]!.split(' ').map(Number) as [
      number,
      number,
      number,
    ];
    const points = [...art.icon.matchAll(/ d="([^"]+)"/g)].flatMap((m) => flattenPath(m[1]!).flat());
    const xs = points.filter((_, i) => i % 2 === 0);
    const ys = points.filter((_, i) => i % 2 === 1);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    expect(x0).toBeGreaterThan(vx);
    expect(y0).toBeGreaterThan(vy);
    expect(x1).toBeLessThan(vx + size);
    expect(y1).toBeLessThan(vy + size);
    expect(Math.abs((x0 + x1) / 2 - (vx + size / 2))).toBeLessThan(size * 0.02);
    expect(Math.abs((y0 + y1) / 2 - (vy + size / 2))).toBeLessThan(size * 0.02);
  });
});
