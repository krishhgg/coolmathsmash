# CPU opponents, items, and Final Smash

Players can fight up to three CPU opponents tuned from Level 1 to Level 9, turn on the Items rule so the Coolmath Planet floats into the match, break the planet to gain a glowing Final Smash charge, and press neutral Special to unleash a fighter's Final Smash.

## Sub-features

- `cpu-level-and-pick` configures CPU difficulty from 1 to 9 (`panel:<slot>:down` and `panel:<slot>:up`), assigns a specific fighter via the CPU token or leaves Random, and renders CPU opponents fighting in live matches.
- `items-rule-enable` turns `Items` to `On` on stage select (`.ss-rule[data-rule="items"]`), setting `config.items = true` and showing the `Items On` badge.
- `planet-spawn` spawns the Coolmath Planet (`item/coolmath-planet`, 40 HP decaying down to 2.5 HP, 1320-frame lifetime) after the 900-frame starting lockout when `Items` is `On`.
- `planet-break-final-ready` cracks and breaks the Coolmath Planet under fighter attacks, setting `finalReady = true` on the breaking fighter and drawing the rainbow aura.
- `final-smash-fire` activates the fighter's `finalSmash` move on neutral Special (`G` for P1, `K` for P2) while `finalReady` is set, consuming the charge with the activation freeze and golden zoom.

## How to get to it (user POV)

- On character select, adjust a CPU panel's level with `−` and `+` (levels 1 to 9), click `+ CPU` to add more CPU opponents up to 4 players, and click the CPU panel portrait (`Choose for CPU`) to pick a specific fighter.
- On stage select, toggle `Items` from `Off` to `On` in the `Rules` box so `Items On` appears in the top rules pill, then start a match.
- Play until the Coolmath Planet floats into the stage, jump and attack it until it breaks (giving your fighter a rainbow glow), then press neutral Special (`G` for P1, `K` for P2) with no direction held to unleash your Final Smash.

## Driving it with Playwright

Preconditions:

- Preview server launched and verified with `.claude/skills/verify-coolmathsmash/scripts/verify.mjs launch` and `.claude/skills/verify-coolmathsmash/scripts/verify.mjs doctor`.
- Clean browser context at 1280x720.

Run the scripted scenario:

```bash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario cpu-items-final-smash
```

- **Configure CPU levels 1 to 9 and fighter token.** Boot `/?debug&quality=lite`, enter `.css-screen`, click `[data-key="tile:fireboy"]`, click `[data-key="panel:1:token"]`, click `[data-key="tile:johnny"]`, click `[data-key="panel:1:up"]` until `.css-level-value` reads `9`, then click `[data-key="panel:1:down"]` back to `1` for the item test so the CPU stays active without relentlessly juggling Player 1 off the planet.
- **Enable Items and launch Battlefield.** Press `Enter` into `.ss-screen`, hover `.ss-rule[data-rule="items"]` and press `ArrowRight` so `.ss-rule-value` reads `On`, and hover `.ss-rule[data-rule="minutes"]` and press `ArrowRight` three times so `.ss-rule-value` reads `No Limit`. Click `.ss-tile[data-stage="battlefield"]`, hold countdown, step to `GO!`, and resume `setManual(false)`. Confirm `config.items === true`.
- **Confirm live CPU behavior.** Record the CPU fighter's initial `pos.x` and `action` and wait under real-time play until the CPU moves by more than 5 units or changes action. Freeze with `setManual(true)` and `render()` before taking `cpu-01-live.png` so the CPU does not close in during screenshot capture.
- **Advance to natural Coolmath Planet spawn.** Step in 30-frame increments (up to 45000 frames) until `entities` contains `item/coolmath-planet`, then step until the planet's HP decays naturally to 4 or below while over the stage (`|x| <= 68`, `y <= 75`, capped at `age = 1140`). That leaves 180 to 240 frames before expiry so Fireboy's neutral air (5% to 8%) breaks it in one hit. Call `window.__smash.render()` and capture `cpu-02-planet-spawned.png`.
- **Break the planet with real keys on frame-gated live ticks.** Keep the sim frozen (`setManual(true)`) while reading state and sending real `KeyA`, `KeyD`, `KeyS` (platform drop), `KeyH` (full hop and double jump), and `KeyF` (neutral air) key events. Then unfreeze (`setManual(false)`) for one animation frame so `FixedLoop` advances 1 to 5 real sim frames through `game.keyboard` and the real CPU before freezing again. Hold `KeyF` across a live tick when neutral air is predicted within hit range so slow software WebGL never drops a zero-hold key press. There is no second-planet retry. If Fireboy fails to break this planet (`fighters[0].finalReady === true`), the scenario exits 1 with the reason. Render and capture `cpu-03-final-ready.png`.
- **Unleash Final Smash.** With no direction held, alternate real `KeyG` presses across frame-gated live ticks until `fighters[0].move` is `"finalSmash"` or `"finalSmashAir"`. Render and capture `cpu-04-final-smash.png`, then restore `setManual(false)`.
- **Proof.** Confirm `cpu-01-live.png`, `cpu-02-planet-spawned.png`, `cpu-03-final-ready.png`, and `cpu-04-final-smash.png` remain in `captures/verify-4173/` after `cleanup`.

## Gotchas

- The Coolmath Planet has a 900-frame starting lockout (15 seconds of match time) followed by 500 to 800 frame item timers with a ramping spawn probability. Stepping through the lockout with `setManual(true)` avoids multi-minute real-time waits under software WebGL while still using the match's real RNG and rules.
- `window.__smash.step()` passes neutral inputs for non-harness ports and skips `game.keyboard`, so real key presses only reach the match through `FixedLoop` while `setManual(false)`. Frame-gating (`setManual(true)` while deciding and pressing keys, `setManual(false)` for one animation frame of 1 to 5 sim frames) keeps steering independent of software WebGL render speed while exercising real keyboard input and the live CPU.
- `KeyboardState` tracks held keys without latching zero-duration taps between frames, so calling `page.keyboard.press('KeyF')` during slow software WebGL drops attacks whenever `keydown` and `keyup` land between two animation frames. Holding `KeyF` across a gated live tick fixes that drop.
- CPUs do not chase the Coolmath Planet, though a CPU that happens to break it and holds `finalReady` uses neutral Special when an opponent enters its Final Smash reach.
- Every selectable fighter plus Watergirl has a `finalSmash` move. Losing a stock while holding `finalReady` clears the charge and starts a 4800-frame lockout.
- When `Items` is `On`, the 1v1 x1.2 damage multiplier is disabled, matching Ultimate.
