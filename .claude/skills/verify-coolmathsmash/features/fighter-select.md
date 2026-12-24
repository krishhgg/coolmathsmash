# Fighter select, costumes, and Fireboy and Watergirl swap

Character select presents all 12 playable fighters plus Random, lets each player choose and cycle unique alternate costumes, lets humans pick fighters for CPU slots, and lets Fireboy transform into Watergirl and back inside a match.

## Sub-features

- `fighter-grid-12` renders all 12 selectable fighters (`Papa Louie`, `Fireboy`, `Runner`, `Bob the Robber`, `Snail Bob`, `Red Ball`, `The Duck`, `Fluffy`, `Raft Wars Kids`, `Bloxorz Block`, `Johnny Upgrade`, `Wheely`) plus `Random`, with zero locked tiles and no standalone `Watergirl` tile.
- `fighter-portrait-framing` frames every fighter portrait (all 12 selectable fighters plus `Watergirl`) by its drawn SVG bounds inside a safe card box on character select (2, 3, and 4 player layouts) and results cards, keeping faces, eyes, and mouths clear of name plates, remove buttons, device pills, and costume arrows at 1280x720. Long fighter names scale down in narrower 4-player cards so every name stays fully visible inside the panel.
- `fighter-panel-mouse-edit` lets mouse clicks edit any player panel's `Player`/`CPU` toggle, `✕` remove button, device pill, and costume arrows (even after Player 2 joins on Keyboard 2 or a gamepad), while keyboard and gamepad hand cursors stay scoped to their own panel and CPU panels.
- `fighter-pick-undo` picks a fighter with confirm (`F`/`J`/`A`/click), places a port coin on the tile, and undoes the pick with back (`G`/`K`/`B`) before a second back press returns to the main menu.
- `fighter-costume-cycle` cycles a fighter's palette swatches with `R`/`T` (P1), `U`/`I` (P2), gamepad `L`/`R`, or the panel prev/next arrows, updating costume-aware panel, HUD, and results portraits (such as Fireboy's flame portrait) while skipping costumes already worn by another slot on the same fighter.
- `fighter-cpu-token` lets a player click a CPU panel portrait (`[data-key="panel:1:token"]`) and then click any roster tile to assign that fighter to the CPU.
- `fighter-fireboy-watergirl-swap` transforms Fireboy into Watergirl on frame 18 of down special (`S + G`) inside a match and swaps back to Fireboy when `S + G` is pressed again, keeping damage, stocks, and costume name.

## How to get to it (user POV)

- Open `Main Menu` and select `Smash` to reach character select.
- Click a portrait tile or move a hand cursor (`WASD` for P1, `Arrow keys` for P2) and press `F` (P1) or `J` (P2) to pick; press `G` (P1) or `K` (P2) to undo.
- Press `R` or `T` (P1), `U` or `I` (P2), or click the `‹` and `›` arrows beside the color swatches on a player panel to change costume.
- Click a CPU panel portrait (`Choose for CPU`), then click a fighter tile to choose that CPU's fighter.
- Click any player panel's `Player`/`CPU` toggle, `✕` remove button, device pill, or `‹`/`›` costume arrows with the mouse to adjust that slot directly, even when two human players are joined.
- Pick `Fireboy`, enter any stage, wait for `GO!`, hold `S`, and press `G` to swap to `Watergirl`. Repeat `S + G` after the animation finishes to swap back to `Fireboy`.

## Driving it with Playwright

Preconditions:

- Preview server launched and verified with `.claude/skills/verify-coolmathsmash/scripts/verify.mjs launch` and `.claude/skills/verify-coolmathsmash/scripts/verify.mjs doctor`.
- Clean browser context at 1280x720.

Run the scripted scenario:

```bash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario fighter-select
```

- **Verify roster tiles.** Open `/?debug&quality=lite` and enter `.css-screen`. Assert `.css-tile.is-locked` count is `0`, every selectable fighter `[data-key="tile:<id>"]` and `[data-key="tile:random"]` exist, and `[data-key="tile:watergirl"]` is absent.
- **Pick and undo.** Click `[data-key="tile:papa-louie"]`, press `KeyG`, and confirm panel 1 `.css-name` returns to `Choose`.
- **Cycle costumes and verify mirror deduplication.** Click `[data-key="tile:fireboy"]`, confirm `.css-panel-portrait[data-fighter="fireboy"]` renders, note the active `.css-swatch.is-on` index and portrait SVG fill on panel 1, press `KeyT`, and confirm both the active swatch and panel portrait fill change while the roster tile stays in default colors. Click `[data-key="panel:1:token"]` then `[data-key="tile:fireboy"]` and confirm panel 2's `.css-swatch.is-on` index differs from panel 1's.
- **Launch match and swap to Watergirl.** Press `Enter`, click `.ss-tile[data-stage="battlefield"]`, hold countdown and step to `GO!`, resume `setManual(false)`, and confirm `fighters[0].fighter === "fireboy"`. Hold `KeyS` for at least 2 simulated frames, then hold `KeyG` until `fighters[0].fighter === "watergirl"`.
- **Swap back to Fireboy.** Wait at least 40 simulated frames (past swap FAF 51), hold `KeyS` for 2 frames, and hold `KeyG` until `fighters[0].fighter === "fireboy"`.
- **Proof.** Confirm `fighter-01-grid-costume.png`, `fighter-02-fireboy.png`, `fighter-03-watergirl.png`, and `fighter-04-swap-back.png` remain in `captures/verify-4173/` after `cleanup`.

## Gotchas

- `watergirl` and `bloxorz-lying` both have `selectable: false` and never appear as tiles on character select. Both are reached only by in-match transforms.
- Pressing `S + G` during the 3-2-1 countdown (frames 0 to 179) does nothing because match inputs stay neutral until `GO!` at frame 180.
- The swap animation runs 51 frames (`faf: 51`), transforming on frame 18 with intangibility on frames 18 to 32. Wait until the fighter is actionable before testing the swap back to Fireboy.
- Costume cycling does nothing while a slot is set to `Random`; pick a concrete fighter first.
