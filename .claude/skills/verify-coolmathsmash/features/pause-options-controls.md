# Pause, options, and controls

Players can pause any active match to resume, open Controls or Settings over the frozen match, restart the same seed, or quit to character select. They can adjust volume, mute, tap jump, and fullscreen in Options with a confirmed reset, and rebind Keyboard 1, Keyboard 2, and Gamepad controls with menu-safety checks.

## Sub-features

- `pause-overlay` opens `.pause-layer` on `Escape` (Keyboard 1), `Enter` (Keyboard 2), `Start` (gamepad), or a rebound Pause key, stops simulation frames, shows current prompt bindings in `.pause-tip`, and lists `Resume`, `Controls`, `Settings`, `Restart`, and `Quit`.
- `pause-subscreens` opens the existing `Controls` (`.controls-screen.is-overlay`) and `Options` (`.options-screen.is-overlay`, titled `Settings` from pause and `Options` from the main menu) screens over the frozen match without leaving the match or changing stage music. Going back returns to `.pause-layer` with focus on the item that opened the page. Volume and mute apply at once; rebound keys and tap jump apply on resume for every player while keeping the paused frame and clock unchanged.
- `options-controls` edits Master, Music, Sound effects, and Voices in 10% steps plus Mute, Tap jump, and Fullscreen, saving `tapJump` to `coolmathsmash.settings.v1` and audio sliders to `coolmathsmash.audio`.
- `options-reset-confirm` opens a confirmation dialog (`.opt-dialog`, focusing `Cancel` first) before resetting every control, option, and volume to defaults.
- `controls-rebind-tabs` switches across `Keyboard 1`, `Keyboard 2`, and `Gamepad` tabs (`.ctl-tab[data-tab="kb1"|"kb2"|"pad"]` or `R`/`T`), captures a new key or button per action row (`.ctl-row[data-key="<action>"]`), and cancels capture on `Escape` or after 6 seconds.
- `controls-conflict-safety` moves colliding keys across both keyboard halves with a `.ctl-notice` message, refuses menu-breaking bindings (`Enter`, `NumpadEnter`, `Escape`, `Backspace` only on Pause; `Space` only on Attack; gamepad `A` not on Pause and Pause keeping at least one button), and resets the active tab via `.ctl-reset`.

## How to get to it (user POV)

- From the main menu, choose `Options` (`.tile-options`) to adjust sound sliders, Mute, Tap jump, Fullscreen, or `Reset all settings`.
- From the main menu, choose `Controls` (`.tile-controls`) to view and rebind `Keyboard 1`, `Keyboard 2`, or `Gamepad` actions, or reset a tab to defaults.
- During any match, press `Escape` (or your rebound Pause key) to open the pause menu and choose `Resume`, `Controls`, `Settings`, `Restart`, or `Quit`.

## Driving it with Playwright

Preconditions:

- Preview server launched and verified with `.claude/skills/verify-coolmathsmash/scripts/verify.mjs launch` and `.claude/skills/verify-coolmathsmash/scripts/verify.mjs doctor`.
- Clean browser context at 1280x720 with empty `localStorage`.

Run the scripted scenario:

```bash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario pause-options-controls
```

- **Adjust Options and confirm persistence.** Boot `/?debug&quality=lite`, open `.main-menu`, and click `.tile-options`. Confirm `.options-screen .header-plate` reads `Options`. Press `ArrowLeft` twice on focused `master` (`.opt-row[data-option="master"]` reads `60%`), click `.opt-row[data-option="tapJump"]` (`Off`), and confirm `localStorage["coolmathsmash.settings.v1"]` stores `tapJump: false`.
- **Confirm Reset all settings.** Click `.opt-row[data-option="reset"]`, verify `.opt-dialog` appears, click `.opt-btn.is-danger` (`Reset`), and verify Master volume returns to `80%` and Tap jump returns to `On`. Press `Escape` to return to `.main-menu`.
- **Rebind and test conflict refusal in Controls.** Click `.tile-controls`, click `.ctl-row[data-key="attack"]`, wait for `.is-capturing`, and press `KeyQ`. Confirm the Attack chip reads `Q`. Click the Attack row again and press `Enter`; confirm `.ctl-notice` reports that `Enter` is a menu key and refuses the rebind.
- **Switch tabs and reset Keyboard 1.** Click `.ctl-tab[data-tab="kb2"]`, `.ctl-tab[data-tab="pad"]`, and `.ctl-tab[data-tab="kb1"]`, then click `.ctl-reset` and verify Attack returns to `F`. Press `Escape` back to `.main-menu`.
- **Verify Pause overlays, live settings, Restart, and Quit in a match.** Enter `Smash`, pick Fireboy, launch Coolmath Battlefield, advance past `GO!`, record `config.seed`, and hold `Escape` until `.pause-layer` opens with `Resume`, `Controls`, `Settings`, `Restart`, and `Quit`. Record `window.__smash.hash()`, `frame()`, and `.match-clock`. Open `Settings` (`.options-screen.is-overlay`), confirm `.header-plate` reads `Settings`, lower `music` to `50%`, press `Escape`, and verify focus returns to `Settings`. Open `Controls` (`.controls-screen.is-overlay`), start capturing `Attack`, press `Escape` to confirm capture cancels without leaving Controls, then rebind `Attack` to `KeyQ` and press `Escape` to return with focus on `Controls`. Resume with `setManual(true)` held and confirm `hash()`, `frame()`, and `.match-clock` match the paused moment, then unfreeze and confirm `KeyQ` triggers Attack. Pause again, toggle `Tap jump` off in `Settings`, resume, and verify every player has `tapJump: false`. Pause, click `Restart`, and confirm `frame()` drops below 180 with the same `config.seed`. Pause again and click `Quit`; confirm `.css-screen` returns.
- **Proof.** Confirm `poc-01-options.png`, `poc-02-controls.png`, `poc-03-pause.png`, `poc-04-pause-settings.png`, and `poc-05-pause-controls.png` remain in `captures/verify-4173/` after `cleanup`.

## Gotchas

- Menu input reads once per animation frame (`requestAnimationFrame`). Wait two animation frames between consecutive arrow presses in Options or Controls so rapid keys are not coalesced.
- Pressing `Escape` while a Controls row has `.is-capturing` cancels capture without leaving the Controls screen. Pressing `Escape` outside capture leaves back to the main menu.
- `Fullscreen` in Options can show `Not available` or fail without an interactive gesture in headless Chromium. Report fullscreen as unavailable in headless environments instead of weakening the check.
- Always use a fresh browser context (or reset settings before finishing) so rebinds saved in `localStorage` do not affect later runs.
