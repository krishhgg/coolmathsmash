/**
 * Property checker for Coolmath Smash's solid-stage containment invariant:
 *
 * When a fighter starts a step under stage physics (not hanging on a ledge and not in a `physics: 'none'` action)
 * with a probe outside a present solid piece, `stepMatch` never leaves its feet inside that solid, and while
 * airborne or hit by a moving solid never leaves its collision-box center inside it, beyond `PENETRATION_TOLERANCE`.
 *
 * Runs the real simulation (`createMatch`, `stepMatch`, `posedStage`) across every registered stage plus `testbed`
 * and every fighter shape, driven by a single printed PRNG seed (`src/engine/rng.ts`). No copied physics logic, no
 * `Math.random`, no wall-clock dependence.
 */

import { nextRandom } from '../../src/engine/rng';
import { allFighters, getFighter } from '../../src/fighters/registry';
import { Btn, neutralInput, type InputFrame } from '../../src/input/types';
import { actionDef } from '../../src/sim/actions/registry';
import { posedStage } from '../../src/sim/context';
import type { FighterState } from '../../src/sim/fighter';
import { createMatch, stepMatch, type MatchState } from '../../src/sim/match';
import type { CompiledStage } from '../../src/sim/stage';
import { registerStage, STAGES } from '../../src/stages/registry';
import { testbed } from '../../src/stages/testbed';
import {
  ecbOverlapsSolids,
  findConvexCorners,
  findFloorJoins,
  solidPenetration,
  type Penetration,
} from './solidStageGeometry';

registerStage(testbed);

/** Penetration past the solid boundary (in game units) that counts as entering the solid interior. */
export const PENETRATION_TOLERANCE = 0.02;

export type CaseFamily = 'slope-join' | 'corner-sweep' | 'moving-solid' | 'match-fuzz';

export interface CheckOptions {
  seed: number;
  scale?: number;
  onlyCase?: string;
  maxFailures?: number;
}

export interface TraceRow {
  frame: number;
  stageFrame: number;
  input: string;
  action: string;
  move: string | null;
  ground: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kbx: number;
  kby: number;
  breach?: string;
}

export interface FailureReport {
  caseId: string;
  family: CaseFamily;
  stage: string;
  hazards: boolean;
  fighters: string[];
  port: number;
  setup: string;
  breachFrame: number;
  probe: 'feet' | 'ecb-center';
  solid: number;
  depth: number;
  trace: TraceRow[];
  aftermath: string;
}

export interface FamilySummary {
  family: CaseFamily;
  cases: number;
  frames: number;
  failures: number;
}

export interface CheckResult {
  seed: number;
  scale: number;
  totalCases: number;
  totalFrames: number;
  stagesCovered: string[];
  fightersCovered: string[];
  families: FamilySummary[];
  worstDepth: number;
  failures: FailureReport[];
  totalFailureCount: number;
  pass: boolean;
}

interface Rng {
  rng: number;
}

const mk = (x = 0, y = 0, buttons = 0, cx = 0, cy = 0): InputFrame => ({ x, y, cx, cy, buttons });

function pick<T>(rng: Rng, list: readonly T[]): T {
  return list[Math.floor(nextRandom(rng) * list.length)]!;
}

function range(rng: Rng, lo: number, hi: number): number {
  return lo + nextRandom(rng) * (hi - lo);
}

function deriveRng(seed: number, saltA: number, saltB: number): Rng {
  const r: Rng = {
    rng:
      (Math.imul(seed | 0, 0x27d4eb2d) ^
        Math.imul(saltA + 1, 0x9e3779b1) ^
        Math.imul(saltB + 1, 0x85ebca6b)) |
      0,
  };
  nextRandom(r);
  return r;
}

/** True when `src/sim/movement.ts` and `src/sim/movingStage.ts` govern this fighter's position. */
function underStagePhysics(f: FighterState): boolean {
  return f.ledge < 0 && actionDef(f).physics !== 'none';
}

interface CleanMasks {
  feet: boolean[];
  center: boolean[];
}

/**
 * Computes per-probe preconditions on `stage`: which solids were present and did not already contain the
 * fighter's feet (or collision-box center) deeper than `PENETRATION_TOLERANCE`.
 */
function cleanProbeMasks(stage: CompiledStage, f: FighterState): CleanMasks {
  const ecbH = getFighter(f.fighter).stats.height * 0.75;
  const feet: boolean[] = [];
  const center: boolean[] = [];
  for (let s = 0; s < stage.geo.solids.length; s++) {
    if (!stage.present.solids[s]) {
      feet.push(false);
      center.push(false);
      continue;
    }
    const one = [stage.geo.solids[s]!];
    const on = [true];
    const fPen = solidPenetration(one, on, f.pos.x, f.pos.y);
    const cPen = solidPenetration(one, on, f.pos.x, f.pos.y + ecbH / 2);
    feet.push(!fPen || fPen.depth <= PENETRATION_TOLERANCE);
    center.push(!cPen || cPen.depth <= PENETRATION_TOLERANCE);
  }
  return { feet, center };
}

/**
 * Returns whether feet or collision-box center strictly entered a solid allowed by `clean`.
 * Grounded movement (`groundMove`) intentionally does not collide with stationary overhanging walls
 * (`docs/stage-geometry.md`), so while grounded we check the ECB center only against solids that moved this frame,
 * while always checking the feet against every present solid.
 */
function checkFighterInside(
  m: MatchState,
  stage: CompiledStage,
  f: FighterState,
  clean?: CleanMasks,
): { probe: 'feet' | 'ecb-center'; hit: Penetration } | null {
  const feet = solidPenetration(stage.geo.solids, stage.present.solids, f.pos.x, f.pos.y, clean?.feet);
  if (feet && feet.depth > PENETRATION_TOLERANCE) return { probe: 'feet', hit: feet };
  const ecbH = getFighter(f.fighter).stats.height * 0.75;
  const centerMask =
    f.ground === null
      ? stage.present.solids
      : stage.present.solids.map((on, i) => {
          const piece = m.stage.solids[i];
          return on && piece !== undefined && (piece.dx !== 0 || piece.dy !== 0);
        });
  const center = solidPenetration(stage.geo.solids, centerMask, f.pos.x, f.pos.y + ecbH / 2, clean?.center);
  if (center && center.depth > PENETRATION_TOLERANCE) return { probe: 'ecb-center', hit: center };
  return null;
}

/** Measures the deepest inside-solid depth (even below tolerance) to track near-misses. */
function maxDepthFor(m: MatchState, stage: CompiledStage, f: FighterState, clean?: CleanMasks): number {
  const feet = solidPenetration(stage.geo.solids, stage.present.solids, f.pos.x, f.pos.y, clean?.feet);
  const ecbH = getFighter(f.fighter).stats.height * 0.75;
  const centerMask =
    f.ground === null
      ? stage.present.solids
      : stage.present.solids.map((on, i) => {
          const piece = m.stage.solids[i];
          return on && piece !== undefined && (piece.dx !== 0 || piece.dy !== 0);
        });
  const center = solidPenetration(stage.geo.solids, centerMask, f.pos.x, f.pos.y + ecbH / 2, clean?.center);
  return Math.max(feet?.depth ?? 0, center?.depth ?? 0);
}

function formatInput(i: InputFrame): string {
  const parts: string[] = [];
  if (i.x !== 0 || i.y !== 0) parts.push(`stick(${i.x},${i.y})`);
  if (i.cx !== 0 || i.cy !== 0) parts.push(`c(${i.cx},${i.cy})`);
  if (i.buttons & Btn.Attack) parts.push('attack');
  if (i.buttons & Btn.Special) parts.push('special');
  if (i.buttons & Btn.Jump) parts.push('jump');
  if (i.buttons & Btn.Shield) parts.push('shield');
  if (i.buttons & Btn.Grab) parts.push('grab');
  return parts.length ? parts.join('+') : 'neutral';
}

function formatGround(f: FighterState): string {
  if (!f.ground) return 'air';
  return `${f.ground.kind}#${f.ground.index}`;
}

function snapshotRow(m: MatchState, f: FighterState, inp: InputFrame, breach?: string): TraceRow {
  return {
    frame: m.frame,
    stageFrame: m.stageFrame,
    input: formatInput(inp),
    action: f.action,
    move: f.move,
    ground: formatGround(f),
    x: f.pos.x,
    y: f.pos.y,
    vx: f.vel.x,
    vy: f.vel.y,
    kbx: f.kb.x,
    kby: f.kb.y,
    ...(breach !== undefined && { breach }),
  };
}

/** Steps up to 120 neutral frames after a breach to show whether the fighter falls through to a KO or stays trapped. */
function observeAftermath(m: MatchState, port: number): string {
  const f = m.fighters[port]!;
  const startStocks = f.stocks;
  const neutral = m.players.map(() => neutralInput());
  for (let i = 0; i < 120; i++) {
    stepMatch(m, neutral);
    if (f.action === 'ko' || f.stocks < startStocks) {
      return `KO'd after ${i + 1} more neutral frames at (${f.pos.x.toFixed(2)}, ${f.pos.y.toFixed(2)})`;
    }
  }
  const st = posedStage(m);
  const still = checkFighterInside(m, st, f);
  if (still) {
    return `still inside solid #${still.hit.solid} (depth ${still.hit.depth.toFixed(3)} u) after 120 neutral frames at (${f.pos.x.toFixed(2)}, ${f.pos.y.toFixed(2)})`;
  }
  return `emerged to (${f.pos.x.toFixed(2)}, ${f.pos.y.toFixed(2)}) (${f.action}, ${formatGround(f)}) after 120 neutral frames`;
}

function placeCleanAir(
  rng: Rng,
  stage: CompiledStage,
  fighterId: string,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  attempts = 35,
): { x: number; y: number } | null {
  const stats = getFighter(fighterId).stats;
  for (let a = 0; a < attempts; a++) {
    const px = centerX + range(rng, -radiusX, radiusX);
    const py = centerY + range(rng, -radiusY, radiusY);
    if (!ecbOverlapsSolids(stage.geo.solids, stage.present.solids, px, py, stats.width, stats.height)) {
      return { x: px, y: py };
    }
  }
  return null;
}

/**
 * Steps a single-fighter scenario for `steps` frames while tracking the inductive containment invariant.
 * Returns the number of frames stepped, worst penetration depth seen, and a failure report if breached.
 */
function runSingleFighterCase(params: {
  caseId: string;
  family: CaseFamily;
  m: MatchState;
  setup: string;
  steps: number;
  inputAt: (step: number, f: FighterState) => InputFrame;
}): { frames: number; worstDepth: number; failure: FailureReport | null } {
  const { caseId, family, m, setup, steps, inputAt } = params;
  const f = m.fighters[0]!;
  const ring: TraceRow[] = [snapshotRow(m, f, neutralInput())];
  let worstDepth = 0;
  let stepped = 0;

  for (let step = 0; step < steps; step++) {
    const prevStage = posedStage(m);
    const wasPhysics = underStagePhysics(f);
    const prevClean = wasPhysics ? cleanProbeMasks(prevStage, f) : null;
    const inp = inputAt(step, f);
    stepMatch(m, [inp]);
    stepped++;
    const nowStage = posedStage(m);
    const nowPhysics = underStagePhysics(f);
    if (prevClean && nowPhysics) {
      const depth = maxDepthFor(m, nowStage, f, prevClean);
      if (depth > worstDepth) worstDepth = depth;
      const violation = checkFighterInside(m, nowStage, f, prevClean);
      if (violation) {
        const breachFrame = m.frame;
        const breach = `${violation.probe} inside solid #${violation.hit.solid} by ${violation.hit.depth.toFixed(3)} u`;
        ring.push(snapshotRow(m, f, inp, breach));
        const trace = ring.slice(-8);
        const aftermath = observeAftermath(m, 0);
        return {
          frames: stepped,
          worstDepth,
          failure: {
            caseId,
            family,
            stage: m.config.stage,
            hazards: m.config.hazards !== false,
            fighters: m.fighters.map((p) => p.fighter),
            port: 0,
            setup,
            breachFrame,
            probe: violation.probe,
            solid: violation.hit.solid,
            depth: violation.hit.depth,
            trace,
            aftermath,
          },
        };
      }
    }
    ring.push(snapshotRow(m, f, inp));
    if (ring.length > 10) ring.shift();
    if (f.action === 'ko' || f.action === 'out') break;
  }
  return { frames: stepped, worstDepth, failure: null };
}

/**
 * Runs all four case families from `opts.seed` and returns structured pass/fail results.
 * Every stage in `STAGES` (including `testbed`) and every fighter in `allFighters()` is exercised.
 */
export function runSolidStageCheck(opts: CheckOptions): CheckResult {
  const seed = opts.seed | 0;
  const scale = opts.scale ?? 1;
  const onlyCase = opts.onlyCase;
  const maxFailures = opts.maxFailures ?? 3;

  const stageIds = Object.keys(STAGES).sort();
  const allFighterIds = Object.keys(allFighters()).sort();
  const playableFighters = allFighterIds.filter((id) => id !== 'bloxorz-lying');

  const failures: FailureReport[] = [];
  let totalFailureCount = 0;
  let worstDepth = 0;
  const summaries: Record<CaseFamily, FamilySummary> = {
    'slope-join': { family: 'slope-join', cases: 0, frames: 0, failures: 0 },
    'corner-sweep': { family: 'corner-sweep', cases: 0, frames: 0, failures: 0 },
    'moving-solid': { family: 'moving-solid', cases: 0, frames: 0, failures: 0 },
    'match-fuzz': { family: 'match-fuzz', cases: 0, frames: 0, failures: 0 },
  };

  const record = (family: CaseFamily, frames: number, depth: number, failure: FailureReport | null) => {
    summaries[family].cases++;
    summaries[family].frames += frames;
    if (depth > worstDepth) worstDepth = depth;
    if (failure) {
      summaries[family].failures++;
      totalFailureCount++;
      if (failures.length < maxFailures) failures.push(failure);
    }
  };

  // Discover geometric features automatically across all registered stages.
  const floorJoins: { stageId: string; x: number; y: number; sloped: boolean }[] = [];
  const corners: { stageId: string; x: number; y: number; nx: number; ny: number }[] = [];
  const movingStages: string[] = [];

  for (const stageId of stageIds) {
    const m0 = createMatch({
      seed: 1,
      stage: stageId,
      stocks: 99,
      hazards: true,
      ports: [{ fighter: 'fireboy' }],
    });
    const st0 = posedStage(m0);
    for (const j of findFloorJoins(st0.edges, st0.present.solids)) {
      floorJoins.push({ stageId, x: j.x, y: j.y, sloped: j.sloped });
    }
    for (const c of findConvexCorners(st0.edges, st0.present.solids)) {
      corners.push({ stageId, x: c.x, y: c.y, nx: c.normalX, ny: c.normalY });
    }
    if (st0.geo.solids.some((s) => s.motion !== undefined)) {
      movingStages.push(stageId);
    }
  }

  // Family 1: floor joins and slopes (catches #347 slope-corner slip-through and #344 rising into a slope).
  const slopeCount = Math.max(1, Math.round(420 * scale));
  for (let idx = 0; idx < slopeCount && floorJoins.length > 0; idx++) {
    const caseId = `slope-join#${idx + 1}`;
    if (onlyCase !== undefined && onlyCase !== caseId) continue;
    const caseRng = deriveRng(seed, 1, idx);
    const join = floorJoins[idx % floorJoins.length]!;
    const fighter = pick(caseRng, allFighterIds);
    const mode = idx % 3; // 0: downward/diagonal past join (#347), 1: shallow rise into slope (#344), 2: special/tumble
    const m = createMatch({
      seed: ((seed ^ Math.imul(idx + 1, 0x9e3779b1)) >>> 0) + 1,
      stage: join.stageId,
      stocks: 99,
      hazards: false,
      ports: [{ fighter }],
    });
    const st = posedStage(m);
    const dxOff = range(caseRng, -3.5, 3.5);
    const dyOff = range(caseRng, 0.05, 3.2);
    const start = placeCleanAir(caseRng, st, fighter, join.x + dxOff * 0.5, join.y + dyOff, 2.5, 1.5, 25);
    if (!start) continue;
    const vx =
      mode === 0
        ? range(caseRng, -3.2, 3.2)
        : mode === 1
          ? (join.x < 0 ? -1 : 1) * range(caseRng, 0.6, 2.8)
          : range(caseRng, -4.5, 4.5);
    const vy =
      mode === 0
        ? range(caseRng, -4.0, -0.3)
        : mode === 1
          ? range(caseRng, 0.05, 1.1)
          : range(caseRng, -3.5, 1.5);
    const useTumble = mode === 2 && nextRandom(caseRng) < 0.5;
    const useSideB = mode === 2 && !useTumble && fighter !== 'bloxorz-lying';
    const kbX = useTumble ? range(caseRng, -6, 6) : 0;
    const kbY = useTumble ? range(caseRng, -6, 2) : 0;
    const stickX = vx >= 0 ? 100 : -100;

    const f = m.fighters[0]!;
    f.pos = { x: start.x, y: start.y };
    f.prevPos = { x: start.x, y: start.y };
    f.ground = null;
    f.ledge = -1;
    f.facing = vx >= 0 ? 1 : -1;
    f.action = useTumble ? 'tumble' : 'fall';
    f.actionFrame = 1;
    f.hitstun = useTumble ? 35 : 0;
    f.speedUpFaf = useTumble ? 36 : 0;
    f.vel = { x: vx, y: vy };
    f.kb = { x: kbX, y: kbY };

    const setup = `${fighter} on ${join.stageId} near floor join (${join.x.toFixed(1)}, ${join.y.toFixed(1)}) at (${start.x.toFixed(3)}, ${start.y.toFixed(3)}), vel=(${vx.toFixed(3)}, ${vy.toFixed(3)}), kb=(${kbX.toFixed(2)}, ${kbY.toFixed(2)}), action=${f.action}${useSideB ? ', input=sideB' : ''}`;
    const res = runSingleFighterCase({
      caseId,
      family: 'slope-join',
      m,
      setup,
      steps: 18,
      inputAt: (step) => {
        if (useSideB && step === 0) return mk(stickX, 0, Btn.Special);
        if (mode === 1) return mk(stickX, 0, 0);
        return neutralInput();
      },
    });
    record('slope-join', res.frames, res.worstDepth, res.failure);
  }

  // Family 2: convex corners, walls, undersides, high-speed tumble, air dodges and specials (catches #338 and wall/ceiling leaks).
  const cornerCount = Math.max(1, Math.round(1200 * scale));
  for (let idx = 0; idx < cornerCount && corners.length > 0; idx++) {
    const caseId = `corner-sweep#${idx + 1}`;
    if (onlyCase !== undefined && onlyCase !== caseId) continue;
    const caseRng = deriveRng(seed, 2, idx);
    const corner = corners[idx % corners.length]!;
    const fighter = pick(caseRng, allFighterIds);
    const hazards = idx % 2 === 0;
    const m = createMatch({
      seed: ((seed ^ Math.imul(idx + 10_001, 0x9e3779b1)) >>> 0) + 1,
      stage: corner.stageId,
      stocks: 99,
      hazards,
      ports: [{ fighter }],
    });
    const st = posedStage(m);
    const start = placeCleanAir(
      caseRng,
      st,
      fighter,
      corner.x + corner.nx * 5,
      corner.y + corner.ny * 5,
      8,
      8,
      30,
    );
    if (!start) continue;
    const mode = idx % 4; // 0: rising/drifting into corner (#338), 1: high-speed balloon tumble, 2: directional air dodge, 3: fast-fall / special
    const speed = mode === 1 ? range(caseRng, 2, 13) : range(caseRng, 0.8, 4.2);
    const jitterX = range(caseRng, -2.5, 2.5);
    const jitterY = range(caseRng, -2.5, 2.5);
    const spKind = Math.floor(nextRandom(caseRng) * 4);

    const tx = corner.x + jitterX;
    const ty = corner.y + jitterY;
    const dx = tx - start.x;
    const dy = ty - start.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;

    const f = m.fighters[0]!;
    f.pos = { x: start.x, y: start.y };
    f.prevPos = { x: start.x, y: start.y };
    f.ground = null;
    f.ledge = -1;
    f.ledgeLock = 999; // Keep focus on corner/wall collision instead of snapping to ledge hang.
    f.facing = ux >= 0 ? 1 : -1;
    f.actionFrame = 1;
    if (mode === 1) {
      f.action = 'tumble';
      f.hitstun = 50;
      f.speedUpFaf = 51;
      f.vel = { x: 0, y: 0 };
      f.kb = { x: ux * speed, y: uy * speed };
    } else {
      f.action = 'fall';
      f.fastFalling = mode === 3 && uy < -0.2;
      f.vel = { x: ux * speed, y: uy * speed };
      f.kb = { x: 0, y: 0 };
    }

    const sx = Math.round(ux * 100);
    const sy = Math.round(uy * 100);
    const modeLabel =
      mode === 0
        ? 'corner-drift'
        : mode === 1
          ? 'balloon-tumble'
          : mode === 2
            ? 'air-dodge'
            : 'fastfall-special';
    const setup = `${fighter} on ${corner.stageId} (${modeLabel}) near corner (${corner.x.toFixed(1)}, ${corner.y.toFixed(1)}) at (${start.x.toFixed(3)}, ${start.y.toFixed(3)}), vel=(${f.vel.x.toFixed(3)}, ${f.vel.y.toFixed(3)}), kb=(${f.kb.x.toFixed(2)}, ${f.kb.y.toFixed(2)})`;
    const res = runSingleFighterCase({
      caseId,
      family: 'corner-sweep',
      m,
      setup,
      steps: 18,
      inputAt: (step) => {
        if (mode === 2 && step === 0) return mk(sx, sy, Btn.Shield);
        if (mode === 3 && step === 0 && fighter !== 'bloxorz-lying') {
          if (spKind === 0) return mk(sx, 0, Btn.Special);
          if (spKind === 1) return mk(0, 100, Btn.Special);
          if (spKind === 2) return mk(0, -100, Btn.Special);
          return mk(0, 0, 0, 0, -100); // dair
        }
        if (mode === 0) return mk(sx, 0, 0);
        return neutralInput();
      },
    });
    record('corner-sweep', res.frames, res.worstDepth, res.failure);
  }

  // Family 3: moving solids and crushers (catches broken sweepSolid / popOut in src/sim/movingStage.ts).
  const movingCount = Math.max(1, Math.round(140 * scale));
  for (let idx = 0; idx < movingCount && movingStages.length > 0; idx++) {
    const caseId = `moving-solid#${idx + 1}`;
    if (onlyCase !== undefined && onlyCase !== caseId) continue;
    const caseRng = deriveRng(seed, 3, idx);
    const stageId = movingStages[idx % movingStages.length]!;
    const fighter = pick(caseRng, playableFighters);
    const startPhase = Math.floor(range(caseRng, 0, 180));
    const slot = idx % 5;
    const walkDir = nextRandom(caseRng) < 0.5 ? -100 : 100;
    const jumpEvery = 20 + Math.floor(range(caseRng, 0, 35));
    const xJitter = range(caseRng, -8, 8);

    const m = createMatch({
      seed: ((seed ^ Math.imul(idx + 20_001, 0x9e3779b1)) >>> 0) + 1,
      stage: stageId,
      stocks: 99,
      hazards: true,
      ports: [{ fighter }],
    });
    // Advance stage to the chosen motion phase with the fighter safely parked below the top blast zone.
    const f = m.fighters[0]!;
    const parkY = Math.min(120, posedStage(m).geo.blastZones.top - 40);
    for (let k = 0; k < startPhase; k++) {
      f.pos = { x: 0, y: parkY };
      f.prevPos = { x: 0, y: parkY };
      f.vel = { x: 0, y: 0 };
      f.ground = null;
      f.action = 'fall';
      stepMatch(m, [neutralInput()]);
    }
    const st = posedStage(m);
    const stats = getFighter(fighter).stats;
    // Derive anchors from a moving solid's posed bounding box so future moving-solid stages work automatically.
    const movingSolids = st.geo.solids
      .map((s, i) => ({ s, i }))
      .filter(({ s, i }) => s.motion !== undefined && st.present.solids[i]);
    if (movingSolids.length === 0) continue;
    const chosen = movingSolids[Math.floor(idx / movingStages.length) % movingSolids.length]!;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [px, py] of chosen.s.points) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const anchors =
      stageId === 'testbed' && chosen.i === 2
        ? [
            { x: midX + xJitter, y: 0.2 }, // under the descending crusher (solid 2)
            { x: maxX + xJitter * 0.5, y: 0.2 }, // right rim of the crusher
            { x: minX - 2 + xJitter * 0.5, y: 0.2 }, // left rim of the crusher
            { x: midX + xJitter, y: maxY + 3 }, // above the crusher
            { x: midX, y: 0.2 }, // dead center under the crusher
          ]
        : [
            { x: minX + 3 + xJitter * 0.4, y: maxY + 3 },
            { x: midX + xJitter * 2, y: maxY + 3 },
            { x: maxX - 3 + xJitter * 0.4, y: maxY + 3 },
            { x: minX - stats.width / 2 - 1, y: midY },
            { x: maxX + stats.width / 2 + 1, y: midY },
          ];
    const anchor = anchors[slot % anchors.length]!;
    const placed = ecbOverlapsSolids(
      st.geo.solids,
      st.present.solids,
      anchor.x,
      anchor.y,
      stats.width,
      stats.height,
    )
      ? placeCleanAir(caseRng, st, fighter, anchor.x, anchor.y + 8, 8, 8, 25)
      : anchor;
    if (!placed) continue;

    f.pos = { x: placed.x, y: placed.y };
    f.prevPos = { x: placed.x, y: placed.y };
    f.vel = { x: 0, y: 0 };
    f.kb = { x: 0, y: 0 };
    f.ground = null;
    f.ledge = -1;
    f.action = 'fall';
    f.actionFrame = 1;

    const stayStillUnderCrusher = stageId === 'testbed' && chosen.i === 2 && slot === 4;
    const setup = `${fighter} on ${stageId} (hazards=on, phase=${startPhase}) at (${placed.x.toFixed(2)}, ${placed.y.toFixed(2)})${stayStillUnderCrusher ? ', standing still under crusher' : `, walk=${walkDir}, jumpEvery=${jumpEvery}`}`;
    const res = runSingleFighterCase({
      caseId,
      family: 'moving-solid',
      m,
      setup,
      steps: 160,
      inputAt: (step) => {
        if (stayStillUnderCrusher) return neutralInput();
        const move = step % 40 < 18 ? walkDir : 0;
        const btn = step > 10 && step % jumpEvery === 0 ? Btn.Jump : 0;
        return mk(move, 0, btn);
      },
    });
    record('moving-solid', res.frames, res.worstDepth, res.failure);
  }

  // Family 4: chaotic 2-player matches from real spawns across all stages (catches pushApart, combat launches, grounded transitions).
  const perStageMatches = Math.max(1, Math.round(3 * scale));
  let matchIndex = 0;
  for (const stageId of stageIds) {
    for (let t = 0; t < perStageMatches; t++) {
      matchIndex++;
      const caseId = `match-fuzz#${matchIndex}`;
      if (onlyCase !== undefined && onlyCase !== caseId) continue;
      const caseRng = deriveRng(seed, 4, matchIndex - 1);
      const f0 = pick(caseRng, playableFighters);
      const f1 = pick(caseRng, playableFighters);
      const hazards = matchIndex % 2 === 0;
      const matchSeed = seed + matchIndex * 1009;

      const m = createMatch({
        seed: matchSeed,
        stage: stageId,
        stocks: 99,
        hazards,
        ports: [{ fighter: f0 }, { fighter: f1 }],
      });
      const mrng: Rng = { rng: matchSeed ^ 0x51a7c3 };
      const inputs: [InputFrame, InputFrame] = [neutralInput(), neutralInput()];
      const holdLeft: [number, number] = [0, 0];
      const rings: [TraceRow[], TraceRow[]] = [
        [snapshotRow(m, m.fighters[0]!, neutralInput())],
        [snapshotRow(m, m.fighters[1]!, neutralInput())],
      ];
      let stepped = 0;
      let matchWorst = 0;
      let matchFailure: FailureReport | null = null;

      for (let frame = 0; frame < 300; frame++) {
        const prevStage = posedStage(m);
        const prevClean = m.fighters.map((f) =>
          underStagePhysics(f) ? cleanProbeMasks(prevStage, f) : null,
        );
        for (let p = 0; p < 2; p++) {
          if (holdLeft[p]! <= 0) {
            holdLeft[p] = 1 + Math.floor(nextRandom(mrng) * 16);
            const r = nextRandom(mrng);
            const toward = m.fighters[1 - p]!.pos.x >= m.fighters[p]!.pos.x ? 100 : -100;
            const sx =
              r < 0.42 ? toward : r < 0.65 ? -toward : r < 0.8 ? 0 : Math.round(range(mrng, -100, 100));
            const sy = nextRandom(mrng) < 0.25 ? 100 : nextRandom(mrng) < 0.5 ? -100 : 0;
            let btn = 0;
            const br = nextRandom(mrng);
            if (br < 0.24) btn |= Btn.Attack;
            else if (br < 0.48) btn |= Btn.Special;
            else if (br < 0.62) btn |= Btn.Jump;
            else if (br < 0.74) btn |= Btn.Shield;
            else if (br < 0.84) btn |= Btn.Grab;
            inputs[p] = mk(sx, sy, btn);
          }
          holdLeft[p]!--;
        }
        stepMatch(m, inputs);
        stepped++;
        const nowStage = posedStage(m);
        for (let p = 0; p < 2; p++) {
          const f = m.fighters[p]!;
          const cleanMask = prevClean[p];
          if (cleanMask && underStagePhysics(f)) {
            const d = maxDepthFor(m, nowStage, f, cleanMask);
            if (d > matchWorst) matchWorst = d;
            const violation = checkFighterInside(m, nowStage, f, cleanMask);
            if (violation) {
              const breachFrame = m.frame;
              const breach = `${violation.probe} inside solid #${violation.hit.solid} by ${violation.hit.depth.toFixed(3)} u`;
              rings[p]!.push(snapshotRow(m, f, inputs[p]!, breach));
              const aftermath = observeAftermath(m, p);
              matchFailure = {
                caseId,
                family: 'match-fuzz',
                stage: stageId,
                hazards,
                fighters: [f0, f1],
                port: p,
                setup: `2p match on ${stageId} (hazards=${hazards ? 'on' : 'off'}, matchSeed=${matchSeed}): P0=${f0} vs P1=${f1} from stage spawns`,
                breachFrame,
                probe: violation.probe,
                solid: violation.hit.solid,
                depth: violation.hit.depth,
                trace: rings[p]!.slice(-8),
                aftermath,
              };
              break;
            }
          }
          rings[p]!.push(snapshotRow(m, f, inputs[p]!));
          if (rings[p]!.length > 10) rings[p]!.shift();
        }
        if (matchFailure) break;
      }
      record('match-fuzz', stepped, matchWorst, matchFailure);
    }
  }

  const familyList: FamilySummary[] = [
    summaries['slope-join'],
    summaries['corner-sweep'],
    summaries['moving-solid'],
    summaries['match-fuzz'],
  ];
  const totalCases = familyList.reduce((acc, s) => acc + s.cases, 0);
  const totalFrames = familyList.reduce((acc, s) => acc + s.frames, 0);

  return {
    seed,
    scale,
    totalCases,
    totalFrames,
    stagesCovered: stageIds,
    fightersCovered: allFighterIds,
    families: familyList,
    worstDepth,
    failures,
    totalFailureCount,
    pass: totalFailureCount === 0 && totalCases > 0,
  };
}

/** Formats the check summary and any replayable counterexample traces in plain text. */
export function formatReport(res: CheckResult): string {
  const lines: string[] = [];
  const status = res.pass ? 'PASS' : 'FAIL';
  lines.push(
    `solid-stage check: ${status} (seed=${res.seed}, cases=${res.totalCases}, frames=${res.totalFrames}, stages=${res.stagesCovered.length}, fighters=${res.fightersCovered.length}, tolerance=${PENETRATION_TOLERANCE} u)`,
  );
  for (const fam of res.families) {
    lines.push(
      `  ${fam.family.padEnd(13)} ${String(fam.cases).padStart(5)} cases  ${String(fam.frames).padStart(7)} frames  ${fam.failures} failures`,
    );
  }
  lines.push(`  worst interior depth seen: ${res.worstDepth.toFixed(4)} u`);

  if (!res.pass && res.totalFailureCount === 0) {
    lines.push('');
    lines.push('No matching cases were generated.');
  } else if (!res.pass) {
    lines.push('');
    lines.push(
      `Showing ${res.failures.length} of ${res.totalFailureCount} failing case${res.totalFailureCount === 1 ? '' : 's'}:`,
    );
    for (const f of res.failures) {
      lines.push('');
      lines.push(
        `FAIL ${f.caseId}: P${f.port} (${f.fighters[f.port]!}) ${f.probe} entered solid #${f.solid} by ${f.depth.toFixed(3)} u on ${f.stage} (frame ${f.breachFrame})`,
      );
      lines.push(`  setup: ${f.setup}`);
      const scaleArg = res.scale === 1 ? '' : ` --scale ${res.scale}`;
      lines.push(
        `  replay: node scripts/verify-solid-stage.ts --seed ${res.seed}${scaleArg} --case ${f.caseId}`,
      );
      lines.push('  steps:');
      for (const row of f.trace) {
        const movePart = row.move ? `/${row.move}` : '';
        const breachPart = row.breach ? `  <-- ${row.breach}` : '';
        lines.push(
          `    f${String(row.frame).padStart(3)} (stage ${row.stageFrame}) | in=${row.input} | ${row.action}${movePart} (${row.ground}) | pos=(${row.x.toFixed(3)}, ${row.y.toFixed(3)}) vel=(${row.vx.toFixed(2)}, ${row.vy.toFixed(2)}) kb=(${row.kbx.toFixed(2)}, ${row.kby.toFixed(2)})${breachPart}`,
        );
      }
      lines.push(`  aftermath: ${f.aftermath}`);
    }
  }
  return lines.join('\n');
}
