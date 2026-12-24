# Match loop

The match loop takes players from the title screen through the main menu, character select, stage select, 3-2-1-GO! countdown, live match, pause menu, blast-zone KO, results screens, rematch, and quit back to character select.

## Sub-features

- `loop-title-main` boots into the title screen and opens the main menu on any button press or click.
- `loop-css-stage` lets players choose fighters on character select, configure rules and pick a stage on stage select, and start a match.
- `loop-countdown-play` displays the 3, 2, 1, and GO! callouts with the match clock and accepts real movement and attack inputs once GO! begins.
- `loop-pause-resume` opens the pause overlay during a match, freezes simulation frames, and resumes cleanly.
- `loop-ko-results` triggers the GAME! finale on the deciding KO, transitions to the winner screen, and advances to per-player stat cards.
- `loop-rematch-quit` starts a fresh match with a new seed from Rematch and returns to character select through Pause and Quit.

## How to get to it (user POV)

- Open `/` in a browser, press `Enter`, `Space`, or click the title screen, then select `Smash` on the main menu.
- Pick a fighter on character select (and pick for any second human player), then press `Enter` or click the `Ready to fight` banner to enter stage select.
- Choose a stage tile to start the match, press `Escape` (or `Enter` for Keyboard 2) to pause, finish the final stock for results, select `Rematch` to play again, or pause and choose `Quit` to return to character select.

## Driving it with Playwright

Preconditions:

- Preview server launched and verified with `.claude/skills/verify-coolmathsmash/scripts/verify.mjs launch` and `.claude/skills/verify-coolmathsmash/scripts/verify.mjs doctor`.
- Clean browser context at 1280x720 with software WebGL flags (`--use-angle=swiftshader`, `--enable-unsafe-swiftshader`, `--ignore-gpu-blocklist`, `--disable-gpu-rasterization`).

Run the scripted scenario or execute each step directly against `http://127.0.0.1:4173/?debug&quality=lite`:

```bash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario match-loop
```

- **Boot title screen.** Navigate to `/?debug&quality=lite` and wait for `body[data-ready="true"]`, `.title-screen`, and a visible `#app canvas`. `.title-press` reads `Press Start`.
- **Open main menu and character select.** Press `Enter` to show `.main-menu` with `Smash` focused (`.menu-tile.is-focus`), then press `Enter` again to show `.css-screen` with 2 `.css-panel` slots and `.css-ready` hidden.
- **Select fighters.** Click `[data-key="tile:fireboy"]` for Player 1, click `[data-key="panel:1:type"]` to convert the second slot to `Keyboard 2` (`P2`), then press `KeyJ` so Player 2 picks a fighter. `.css-ready` (`Ready to fight`) becomes visible.
- **Configure rules and launch stage.** Press `Enter` to open `.ss-screen`, hover `.ss-rule[data-rule="stocks"]` and press `ArrowLeft` twice so `.ss-pill-text` reads `1 Stock · 7:00`, then click `.ss-tile[data-stage="battlefield"]`. `.match-screen` becomes visible.
- **Hold countdown and advance to GO!.** Call `window.__smash.setManual(true)` to confirm `.callout-slot[data-label="3"] svg` and `.match-clock` (`7:00`), step to frame 180 for `.callout-slot[data-label="GO!"]`, then call `window.__smash.setManual(false)` so the real loop reads keyboard keys.
- **Send real match input.** Hold `KeyD` until Player 1's `pos.x` moves right by more than 25 units, then hold `KeyF` until `fighters[0].move` is non-null.
- **Pause and resume.** Hold `Escape` until `.pause-layer` is visible with `Resume`, `Controls`, `Settings`, `Restart`, and `Quit`. Wait 300 ms and confirm `window.__smash.frame()` stays unchanged. Hold `Escape` until `.pause-layer` hides and confirm `frame()` increases again.
- **Trigger real KO.** Hold `ArrowRight` (and `ArrowDown` once Player 2 passes `x > 82`) so Player 2 runs off Coolmath Battlefield's right edge into the bottom blast zone. `.is-finale svg.callout` (`GAME!`) appears and `fighters[1].stocks` equals `0`.
- **Verify results and rematch.** Wait for `.results-screen[data-phase="winner"]` showing `Fireboy` in `.winner-name`, press `Enter` for `.results-screen[data-phase="cards"]` (2 `.result-card` elements, `.card-art[data-fighter="fireboy"]` visible, `Rematch` focused), then press `Enter` again. `.match-screen` reopens with stocks `[1, 1]` and a new `config.seed`.
- **Quit back to character select.** Hold `Escape` to open `.pause-layer` and click the `Quit` button. `.css-screen` reappears with 2 `.css-panel` slots.
- **Proof.** Confirm PNG screenshots `01-title.png` through `13-quit-css.png` and `summary.json` remain in `captures/verify-4173/` after running `cleanup`.

## Gotchas

- Under software WebGL, the 3-2-1 countdown can skip past `"3"` before the first WebGL frame paints. Hold the sim with `window.__smash.setManual(true)` during the countdown, then release with `setManual(false)` before real gameplay keys.
- `window.__smash.step()` does not read `game.keyboard`. Real keyboard inputs only reach fighters while `setManual(false)` is active.
- Never replace the real KO walk-off with `window.__smash.patch()` in a user-path proof. Lowering Stock to `1` on stage select makes a real walk-off KO finish in a few seconds.
- Results automatically follow `GAME!` after 2600 ms (`RESULTS_AFTER_MS`), so wait for `.results-screen[data-phase="winner"]` rather than clicking during `GAME!`.
