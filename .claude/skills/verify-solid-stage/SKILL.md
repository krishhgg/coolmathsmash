---
name: verify-solid-stage
description: Verify that Coolmath Smash stage collision keeps fighters outside solid stage pieces. Use after changing src/sim/movement.ts, src/sim/movingStage.ts, src/sim/stage.ts, src/sim/context.ts, stage geometries under src/stages/*/geometry.ts, or fighter collision box dimensions.
---

# Verify solid-stage containment

## Property and harm

**Property.** When a fighter starts a frame under stage physics outside a solid stage piece, `stepMatch` never leaves its feet inside that solid, and while airborne or hit by a moving solid never leaves its collision-box center inside it, by more than 0.02 units while that solid stays present.

**Harm.** A fighter that slips inside a solid floor or wall falls through the stage to a self-destruct KO, or clips back out through solid ground from underneath.

## Tool choice

Coolmath Smash is written in TypeScript and has no mainstream code-level verifier for floating-point polygon collision in TypeScript. This check runs the real simulation (`createMatch`, `stepMatch`, `posedStage`) on seeded generated inputs instead of a hand-written copy of the physics. Every case is reproducible from the printed seed using `nextRandom` from `src/engine/rng.ts`, and `src/sim` uses neither `Math.random` nor wall-clock time.

## When to run this check

Run this check whenever a change touches any of the covered files below, adds or edits a stage polygon or moving solid, or changes a fighter's `width`, `height`, or custom collision logic.

### Covered files and functions

- `src/sim/movement.ts`: `airMove`, `groundMove`, `collide`, `pushOut`, `pushOffCorner`, `connectedFloor`, `meetsEnd`, `joinedFloor`, `ecb`, `crossing`, `pushApart`, `shove`
- `src/sim/movingStage.ts`: `advanceStage`, `followStage`, `sweepSolid`, `ride`, `risesThroughFeet`, `standOn`, `popOut`, `insideSolid`
- `src/sim/stage.ts`: `compileStage`, `floorY`, `edgeMinX`, `edgeMaxX`
- `src/sim/context.ts`: `compiledStage`, `posedStage`
- `src/stages/*/geometry.ts` and `src/stages/testbed.ts`: solid polygons and solid `motion` definitions

**Last confirmed commit:** `0d312d1beb8fdc112728cffd48c082335910c03e` (`0d312d1`).

Diff the covered files from the last confirmed commit to `HEAD` before trusting a pass:

```bash
git log --oneline 0d312d1..HEAD -- src/sim/movement.ts src/sim/movingStage.ts src/sim/stage.ts src/sim/context.ts src/stages
```

## How to run

Run the full check in one command (single worker, finishes in about a minute):

```bash
node scripts/verify-solid-stage.ts
```

It prints the seed, case counts by family, worst interior depth seen, and elapsed time. It exits `0` on a pass and `1` on any counterexample.

Useful options:

- Replay one failing case with its full step-by-step trace:
  `node scripts/verify-solid-stage.ts --seed 1 --case moving-solid#76`
- Run with another seed or a larger sample:
  `node scripts/verify-solid-stage.ts --seed 2 --scale 1`
- Run the unit tests for the geometry helpers (under 2 seconds):
  `npx vitest run scripts/lib/solidStageGeometry.test.ts --maxWorkers=2`

## Bounds and assumptions

At default `--seed 1 --scale 1`, the check runs 1,776 generated cases (about 62,800 simulated frames) across all 13 playable stages in `src/stages/registry.ts` plus `src/stages/testbed.ts` (14 stages total) and all 14 fighter shapes in `allFighters()` (including `bloxorz-lying`):

- `slope-join` (420 attempts, 18 frames each): discovers every solid floor-to-floor join on every stage and tests diagonal falls past slope corners, shallow rises into slopes, tumble knockback, and side specials.
- `corner-sweep` (1,200 attempts, 18 frames each): discovers every convex solid corner on every stage and tests corner drift, high-speed balloon-knockback tumble (up to 13 units per frame), directional air dodges, fast falls, and aerial or special dives.
- `moving-solid` (140 attempts, 160 frames each): tests every stage whose solids have `motion` (`raft-wars-water` and `testbed`) across motion phases with hazards on, including standing, walking, jumping, and falling near crushers, elevators, and bobbing solids.
- `match-fuzz` (3 two-player matches per stage, 42 matches, 300 frames each): runs real matches from stage spawns with randomized movement, jumps, attacks, specials, shields, and grabs, with hazards alternating on and off.

Penetration tolerance is `0.02` game units (`PENETRATION_TOLERANCE` in `scripts/lib/solidStageCheck.ts`), well above the engine's `EPS = 0.001` boundary allowance.

While a fighter is grounded (`f.ground !== null`), `groundMove` intentionally does not collide with stationary walls (`docs/stage-geometry.md`), so the collision-box center check on grounded frames inspects only solids that moved on that frame (`dx !== 0 || dy !== 0`). The feet check always inspects every present solid.

## What is left out

- Actions with `physics: 'none'` and scripted ledge getups while `f.ledge >= 0` (`ledgeClimb`, `ledgeRoll`, `ledgeAttack`, `ledgeJump` frames 1 to 6, `grabbed`, `respawn`, `ko`, `out`), because `stepFighter` and `followStage` skip stage collision for them.
- Solids that reappear on a schedule (`StageGeometry` `schedule`) around a fighter already occupying that space, which let the fighter fall out by design (`docs/stage-geometry.md`).
- Entity stage collision (`src/sim/entities/step.ts`) and one-way platforms (`StageGeometry.platforms`, `EntityDef.platform`).
- Single-frame full tunneling across a solid thinner than one frame's displacement where both start and end positions lie outside the solid.
- Unsampled seeds, input timings, or ad-hoc test stages not registered in `STAGES` or `testbed`.
- Action-lock and status-duration rules (such as Stun Gun paralysis immunity or rapid-jab ledge locks); this check covers solid-stage containment only.

## Status at commit `0d312d1`

On `0d312d1`, all 13 playable stages have 0 failures across `slope-join`, `corner-sweep`, `moving-solid` (`raft-wars-water`), and `match-fuzz`. On `testbed`, `moving-solid` reports 2 real failures at seed 1 (`moving-solid#76`, `moving-solid#112`), both of which drop the fighter through `testbed`'s main floor (`solid #0`) to a bottom-blast-zone KO:

1. `src/sim/movingStage.ts` (`followStage`, line 185): when `testbed`'s descending crusher pushes an airborne fighter's feet below `solid #0`'s floor (`y = 0`), `followStage` checks `insideSolid` only at the collision-box center (`f.pos.y + box[1].y / 2`, still above `y = 0`), so `popOut` never runs (`moving-solid#76`).
2. `src/sim/movement.ts` (`collide`, lines 348 to 414): solid floor checks run before `pushOut` and `pushOffCorner`. Jumping into the corner of `testbed`'s stationary overhanging crusher pushes the fighter's feet down to `y = -0.005` (past `-EPS = -0.001`) while returning `null`, so `crossing` misses the floor on the next frame (`moving-solid#112`).

Do not weaken this check or remove `testbed` to hide those failures. Once those two bugs are fixed in `src/sim`, `node scripts/verify-solid-stage.ts` should exit `0`.

## Reading a failure: real bug vs check mistake

1. Replay the case directly using the printed command (`node scripts/verify-solid-stage.ts --seed <n> --case <id>`).
2. Check the precondition on the frame before the breach:
   - Was the fighter under stage physics (`f.ledge < 0 && actionDef(f).physics !== 'none'`)?
   - Was the solid present on both the previous frame and the breach frame (not a newly reappearing scheduled solid)?
   - Did the case start with the fighter's collision box strictly outside every solid (`ecbOverlapsSolids`)?
     If a newly added action deliberately teleports `f.pos` without stage physics, or if `ecb()` changed shape in `src/sim/movement.ts` without updating `ecbDiamond` in `scripts/lib/solidStageGeometry.ts`, the failure is drift in the check. Fix the check to match the code.
3. Otherwise, step through `collide` (`src/sim/movement.ts`) and `followStage` (`src/sim/movingStage.ts`) on the breach frame and check the `aftermath` line. If a fighter that started outside under stage physics entered a solid (especially if it falls through the stage to a KO or gets stuck inside), it is a real simulation bug. Report the counterexample and fix the simulation rather than loosening the check.

## Updating the check for intended changes

- **New stages or fighters.** `scripts/lib/solidStageCheck.ts` discovers `STAGES` and `allFighters()` automatically. Run `node scripts/verify-solid-stage.ts` across several seeds (`--seed 1`, `--seed 2`, `--seed 3`) and confirm the printed stage and fighter counts increased.
- **Intended physics or ECB changes.** Cite the doc or test evidence for the intentional change, update `scripts/lib/solidStageGeometry.ts`, `scripts/lib/solidStageCheck.ts`, and `scripts/lib/solidStageGeometry.test.ts` to match the new code before rerunning, and verify the updated check still catches a scratch break of a real guard (such as disabling `joinedFloor` or `pushOffCorner` in `src/sim/movement.ts`).
- **Moving the sync commit.** After merges or refactors to the covered files, diff from the `Last confirmed commit` above, update the check and this document for any intentional changes, rerun `node scripts/verify-solid-stage.ts`, verify that a scratch break still fails, and only then move `Last confirmed commit` to the new commit hash.
