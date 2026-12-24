# Coolmath Smash verification map

This directory is the maintained source for verifying the user-facing behavior of Coolmath Smash. Read this index before driving the game, then follow the matching feature file as the recipe.

## Baseline preconditions

- Install dependencies with `npm ci` and Chromium with `npx playwright install chromium`.
- Launch the checkout preview server with `.claude/skills/verify-coolmathsmash/scripts/verify.mjs launch` (set `VERIFY_PORT` or `--port` to run beside another checkout).
- Run `.claude/skills/verify-coolmathsmash/scripts/verify.mjs doctor` and require `DOCTOR OK` before driving any feature.
- Start each browser drive in a fresh Playwright context at 1280x720 with clean `localStorage`.
- Never drive a preview server that was not launched by this verification run.

## Driving conventions

- Prefer stable `data-key`, `data-stage`, `data-rule`, `data-option`, `data-tab`, `data-phase`, and ARIA button roles over pixel coordinates.
- Wait two animation frames after menu key presses because `App.tick` polls menu input once per animation frame.
- Use `window.__smash.setManual(true)` and `step(n)` only on `/?debug` to hold or advance deterministic wait phases (the 3-2-1 countdown or item spawn lockout) under slow software WebGL. Resume `setManual(false)` before sending real gameplay key presses.
- Never use `window.__smash.patch()` or `window.__smash.newMatch()` to bypass menus or fake a user-path proof.
- Run `.claude/skills/verify-coolmathsmash/scripts/verify.mjs cleanup` after every drive, pass or fail. Keep proof screenshots and `summary.json` in `captures/verify-<port>/`.

## Proof and skip reporting

- Capture both the user action screen and the resulting state, not only the final screen.
- Check side effects alongside screenshots: `localStorage` keys (`coolmathsmash.settings.v1`, `coolmathsmash.audio`), zero `pageerror` or `console.error` logs, and non-blank PNG outputs.
- Record the scenario name, step timings, and screenshot paths in `summary.json`.
- Report an unreachable path with the attempted step and the unmet precondition (such as no physical gamepad or headless fullscreen unavailability). Do not report a skipped path as verified through a different route.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It then uses four H2 sections in this order:

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with Playwright` starts with `Preconditions:` and pairs each user action with exact selectors, keys, or commands and the observable result.
4. `Gotchas` lists traps that can invalidate or slow down a verification run.

## Features

- [Match loop](./match-loop.md) covers the full path from title through main menu, character select, stage select, countdown, live match, pause, KO, results, rematch, and quit.
- [Local multiplayer](./local-multiplayer.md) covers adding a second keyboard player via the CPU toggle or `J`, joining a gamepad, cycling devices, up to 4 players, and independent in-match control.
- [Fighter select, costumes, and Fireboy and Watergirl swap](./fighter-select.md) covers the 12-fighter grid plus Random, pick and undo, costume cycling and mirror deduplication, CPU token picks, and the `S + G` in-match transform.
- [Stage select](./stage-select.md) covers all 13 stages plus Random, focus preview updates, Stock/Time/Items rules, and rule persistence.
- [CPU opponents, items, and Final Smash](./cpu-items-final-smash.md) covers CPU levels 1 to 9, toggling Items On, spawning and breaking the Coolmath Planet, and unleashing a Final Smash.
- [Pause, options, and controls](./pause-options-controls.md) covers the in-match pause overlay, Options volumes, tap jump, fullscreen, reset confirmation, and Controls rebinding with conflict protection.
- [Audio](./audio.md) covers Web Audio unlock, menu and stage music, SFX and announcer loading, persisted volume settings, and the Sound Test lab scene.
