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
- **Enable Items and launch Battlefield.** Press `Enter` into `.ss-screen`, hover `.ss-rule[data-rule="items"]` and press `ArrowRight` so `.ss-rule-value` reads `On`, and click `.ss-tile[data-stage="battlefield"]`. Hold countdown, step to `GO!`, and resume `setManual(false)`. Confirm `config.items === true`.
- **Confirm live CPU behavior.** Record the CPU fighter's initial `pos.x` and `action` and wait under real-time play until the CPU moves by more than 5 units or changes action.
- **Advance to natural Coolmath Planet spawn.** Call `window.__smash.setManual(true)` and step in 30-frame increments until `entities` contains `item/coolmath-planet`, then step until the planet's HP decays to 6 or below over the main deck (`age < 1080`). Call `window.__smash.render()` and capture `cpu-02-planet-spawned.png`.
- **Break the planet with real keys.** Resume `window.__smash.setManual(false)` and steer Fireboy toward the planet using real `KeyA`, `KeyD`, `KeyH` (full hop and double jump), and `KeyF` (attack) presses until `fighters[0].finalReady === true`. Capture `cpu-03-final-ready.png`.
- **Unleash Final Smash.** With no direction held, press `KeyG` until `fighters[0].move` is `"finalSmash"` or `"finalSmashAir"`. Capture `cpu-04-final-smash.png`.
- **Proof.** Confirm `cpu-01-live.png`, `cpu-02-planet-spawned.png`, `cpu-03-final-ready.png`, and `cpu-04-final-smash.png` remain in `captures/verify-4173/` after `cleanup`.

## Gotchas

- The Coolmath Planet has a 900-frame starting lockout (15 seconds of match time) followed by 500 to 800 frame item timers with a ramping spawn probability. Stepping through the lockout with `setManual(true)` avoids multi-minute real-time waits under software WebGL while still using the match's real RNG and rules.
- CPUs do not chase the Coolmath Planet, though a CPU that happens to break it and holds `finalReady` uses neutral Special when an opponent enters its Final Smash reach.
- Every selectable fighter plus Watergirl has a `finalSmash` move. Losing a stock while holding `finalReady` clears the charge and starts a 4800-frame lockout.
- When `Items` is `On`, the 1v1 x1.2 damage multiplier is disabled, matching Ultimate.
