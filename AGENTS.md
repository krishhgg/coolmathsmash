# Agent guide

Coolmath Smash is a browser platform fighter (TypeScript, Vite, PixiJS 8). Read this before changing anything.

## Commands

- `npm ci` installs dependencies; `npx playwright install chromium` once for e2e.
- `npm run dev` starts the dev server on :5173.
- `npm run check` runs lint, format check, typecheck, unit tests and build (what CI runs). Vitest uses all cores but one unless `VITEST_MAX_WORKERS` caps it; on a shared machine run `VITEST_MAX_WORKERS=2 npm run check`.
- `npm run e2e` runs the Playwright suite against `vite preview` (run `npm run build` first). Set `PW_PORT` (default 4173) to run it beside another checkout.
- `npm run format` fixes formatting.

## Rules

- The simulation must stay deterministic: no `Math.random`, no wall-clock time, no iteration over unordered sources inside `src/sim`. Sim code takes `sin`, `cos`, `atan2`, `hypot` and the like from `src/sim/math.ts`, never `Math`, because engines round those differently.
- Ship every change as a small PR with screenshots or GIFs in the body.

## Verification

Use `.claude/skills/verify-coolmathsmash/SKILL.md` to launch the game, drive it through real menus and keys, and capture screenshots as proof.

Run `node scripts/verify-solid-stage.ts` (described in `.claude/skills/verify-solid-stage/SKILL.md`) after changing stage collision (`src/sim/movement.ts`, `src/sim/movingStage.ts`, `src/sim/stage.ts`, `src/sim/context.ts`), a stage's `geometry.ts` or a fighter's box size. It checks on generated matches that no fighter ends up inside solid ground. Follow pstack's `maintain-formal-verification-skill` before such a PR is ready.

Upkeep rules for both skills:

- When a PR adds, changes, or removes a user-facing feature, update the skill and its feature map in the same PR.
- When a verification step fails or goes stale, find out whether the skill or the game is wrong and fix that one.
- After a group of related PRs or before a release, run a full audit with pstack's `maintain-verification-skill`.
- Never weaken a check to make it pass.
