---
name: verify-coolmathsmash
description: 'Launch Coolmath Smash locally, verify the preview server with doctor, drive the browser menus and match controls with Playwright, capture screenshot proof, and tear down without deleting evidence. Use when proving user-facing changes, checking regressions, or running a release check on Coolmath Smash.'
---

# Verify Coolmath Smash

Coolmath Smash is a browser platform fighter built with TypeScript, Vite, and PixiJS 8. The game runs as a 1280x720 browser app at `/` (`index.html`), with a standalone lab view at `/lab.html` for sound tests and visual presets. This skill builds `dist/` and verifies the checkout through `vite preview`.

Read [features/README.md](./features/README.md) before driving a feature. It indexes one recipe file per user-facing feature.

Prerequisites from a fresh checkout: run `npm ci` once, and install Playwright's Chromium binary once with `npx playwright install chromium`.

## Launch

Start a preview server for this checkout on port 4173. The command builds `dist/` automatically when `dist/index.html` is missing or older than `src/`, `public/`, `index.html`, `lab.html`, `vite.config.ts`, or `package-lock.json`.

```bash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs launch
```

Ready means `launch` prints `LAUNCH OK: http://127.0.0.1:4173 ...`, the preview server returns HTTP 200 for `/` matching `dist/index.html`, and the state file `/tmp/verify-coolmathsmash-4173.json` holds the server PID, port, checkout directory, and build hash.

To run two checkouts or two verification runs side by side, give each run its own port through `VERIFY_PORT` or `--port`. Each port gets its own server, `/tmp/verify-coolmathsmash-<port>.json` state file, and `captures/verify-<port>/` evidence directory.

```bash
VERIFY_PORT=4181 .claude/skills/verify-coolmathsmash/scripts/verify.mjs launch
VERIFY_PORT=4182 .claude/skills/verify-coolmathsmash/scripts/verify.mjs launch
```

Always pair every launch with `cleanup` (see Cleanup below), including after a failed run.

## Doctor

Run the read-only health check before driving the app and after any failure:

```bash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs doctor
```

`doctor` checks six things without mutating state:

1. `/tmp/verify-coolmathsmash-4173.json` exists and belongs to this checkout directory.
2. The recorded PID is alive and its command line matches `vite.js preview --port 4173` in this checkout.
3. `dist/index.html` exists and is not older than the source inputs.
4. `GET /` returns HTTP 200 with `<title>Coolmath Smash</title>` and matches `dist/index.html` byte for byte.
5. `GET /lab.html` and `GET /audio/music/menu.mp3` return HTTP 200.
6. Playwright's Chromium binary exists on disk.

`doctor` exits 0 with a `DOCTOR OK` line when ready, and exits 1 naming every failed check otherwise.

## Drive

Run the default end-to-end match loop proof against the verified server:

```bash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario match-loop
```

The default `match-loop` drive runs headless Chromium with software WebGL flags (`--use-angle=swiftshader`, `--enable-unsafe-swiftshader`, `--ignore-gpu-blocklist`, `--disable-gpu-rasterization`) at 1280x720 in a clean browser context. It walks a real player's path using real clicks and key presses:

1. Boot `/?debug&quality=lite` and confirm `body[data-ready="true"]`, `.title-screen`, and a visible `#app canvas`.
2. Press `Enter` into `.main-menu`, then `Enter` on the focused `Smash` tile into `.css-screen`.
3. Click `[data-key="tile:fireboy"]` for Player 1, click `[data-key="panel:1:type"]` to convert the second slot from `CPU` to `Keyboard 2` (`P2`), press `KeyJ` so Player 2 picks a fighter, and confirm `.css-ready` (`Ready to fight`) appears.
4. Press `Enter` into `.ss-screen`, hover `.ss-rule[data-rule="stocks"]` and press `ArrowLeft` twice for `1 Stock · 7:00`, and click `.ss-tile[data-stage="battlefield"]`.
5. Hold the countdown briefly with `window.__smash.setManual(true)` and `step()` so software WebGL does not race `"3"` and `"GO!"`, then call `setManual(false)` so the real loop reads keyboard input.
6. Drive Player 1 right (`KeyD`) and attack (`KeyF`), pause and resume with `Escape` while verifying simulation frames freeze during pause, then hold `ArrowRight` (and `ArrowDown` past the ledge) to run Player 2 off Coolmath Battlefield for a real blast-zone KO and `GAME!` callout.
7. Wait for `.results-screen[data-phase="winner"]` showing `Fireboy`, press `Enter` to `.results-screen[data-phase="cards"]`, press `Enter` on `Rematch` and verify stocks reset with a new seed, then press `Escape` and click `Quit` to return to `.css-screen`.

Other single-feature scenarios share the same command shape:

```bash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario local-multiplayer
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario fighter-select
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario stage-select
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario cpu-items-final-smash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario pause-options-controls
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario audio
```

Pass `--quality full` when you want painted stage backdrops in match screenshots instead of the faster flat `lite` backdrop:

```bash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario match-loop --quality full
```

To drive a specific port or output directory, pass `--port` and `--out`:

```bash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --port 4181 --scenario match-loop --out captures/verify-4181
```

Timing rule for software WebGL: never wait on fixed wall-clock sleeps during gameplay. Poll DOM state or `window.__smash.frame()` while holding keys. Use `window.__smash.setManual(true)` and `step()` only to advance deterministic waits (the 3-2-1 countdown or item lockout), because `step()` passes neutral inputs and bypasses `game.keyboard`. When tight steering needs real key presses under slow SwiftShader frames (as in `cpu-items-final-smash`), hold the sim with `setManual(true)` while inspecting state and sending `page.keyboard` events, then unfreeze (`setManual(false)`) for one animation frame so `FixedLoop` advances 1 to 5 real sim frames through `game.keyboard` before freezing again. Never use `window.__smash.patch()` or `window.__smash.newMatch()` to fake a user-path proof.

## Evidence

Every `drive` run writes numbered 1280x720 PNG screenshots and a `summary.json` report into `captures/verify-4173/` by default, or `captures/verify-<port>/` when `VERIFY_PORT` or `--port` is set, or the path passed to `--out`. The `captures/` directory is gitignored so proof files never dirty `git status`.

Proof standards:

- Drive the real menus, clicks, and key presses, not internal setters or `?harness` shortcuts.
- Capture both the action screen and the resulting state (for example character select, stage select, countdown, live play, pause, KO `GAME!`, results winner, results cards, rematch, and quit back to character select).
- Verify side effects alongside pixels: check `localStorage` (`coolmathsmash.settings.v1` and `coolmathsmash.audio`), sim state read-only (`config.seed`, `config.items`, `fighters[].fighter`, `fighters[].stocks`), zero `pageerror` or `console.error` events, and non-trivial PNG byte sizes.
- On failure, `drive` writes `FAIL-<scenario>.png` and `summary.json` with the exact failing step and error, then exits 1. With `--scenario all`, `drive` keeps going through every remaining scenario after a failure, prints each scenario's pass or fail result at the end, records all results in `summary.json`, and exits 1 if any scenario failed.
- Never delete proof artifacts during cleanup. Confirm the PNGs and `summary.json` remain on disk after `cleanup` exits.

## Cleanup

Stop only the preview server started for your port and remove its `/tmp` state and log files:

```bash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs cleanup
```

For a non-default port:

```bash
VERIFY_PORT=4181 .claude/skills/verify-coolmathsmash/scripts/verify.mjs cleanup
```

`cleanup` checks `/proc/<pid>/cwd` and `/proc/<pid>/cmdline` before sending `SIGTERM` to that exact PID, so it never signals another checkout's server or kills by process name. It leaves `captures/verify-<port>/` untouched and prints how many PNG files remain on disk.

## Helpers

This skill ships one executable Node script at `.claude/skills/verify-coolmathsmash/scripts/verify.mjs` (Node 22+ ESM, uses `@playwright/test` and `vite` from `node_modules`).

Commands:

- `.claude/skills/verify-coolmathsmash/scripts/verify.mjs launch` builds `dist/` if stale and starts `vite preview` detached on `127.0.0.1:4173` (or `VERIFY_PORT` / `--port`). Accepts `--build` and `--no-build`.
- `.claude/skills/verify-coolmathsmash/scripts/verify.mjs doctor` runs the read-only health check against that port and exits 0 or 1.
- `.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario match-loop` runs the Playwright verification scenario (`match-loop`, `local-multiplayer`, `fighter-select`, `stage-select`, `cpu-items-final-smash`, `pause-options-controls`, `audio`, or `all`) and writes PNGs and `summary.json` to `captures/verify-<port>/` (or `--out`). With `--scenario all`, every scenario runs even if an earlier one fails, each result prints at the end, and the command exits 1 if any failed. Accepts `--quality lite` or `--quality full`.
- `.claude/skills/verify-coolmathsmash/scripts/verify.mjs cleanup` stops only the recorded preview server PID, removes `/tmp/verify-coolmathsmash-<port>.json` and `.log`, and keeps the evidence directory intact.

Run a full pass from launch to cleanup in four commands:

```bash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs launch
.claude/skills/verify-coolmathsmash/scripts/verify.mjs doctor
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario match-loop
.claude/skills/verify-coolmathsmash/scripts/verify.mjs cleanup
```
