# Stage select

Stage select lists Random and all 13 playable stages, previews the focused stage on the left, edits match rules for stocks, time, and items, and launches the chosen stage.

## Sub-features

- `stage-all-13` lists `Random` first followed by all 13 stages: `battlefield` (`Coolmath Battlefield`), `bloxorz-platform` (`Bloxorz Board`), `bob-the-robber-level-1` (`Bob's First Heist`), `coolmath-planet` (`Coolmath Planet`), `duck-life-world` (`Duck Life Course`), `forest-temple` (`Forest Temple`), `johnny-upgrade-boss` (`Johnny's Level`), `papas-pizzeria` (`Papa's Pizzeria`), `raft-wars-water` (`Raft War Lagoon`), `run-tunnel` (`Run Tunnel`), `snail-bob-construction` (`Construction Site`), `wheely-trucks` (`Truck Convoy`), and `worlds-hardest-game` (`World's Hardest Stage`).
- `stage-preview` updates `.ss-preview-name` and `.ss-preview-art` whenever keyboard focus or pointer hover moves across tiles.
- `stage-rules` edits `Stock` (`1`, `2`, `3`, `4`, `5`, `Infinite`), `Time` (`No Limit`, `2:00`, `3:00`, `4:00`, `5:00`, `6:00`, `7:00`, `8:00`, `10:00`), and `Items` (`Off`, `On`), updating `.ss-pill-text` and `.ss-pill-badge` (`Items On`).
- `stage-rules-persist` keeps changed rules on the character select `.header-plate` after backing out and reopening stage select.
- `stage-launch` opens `.match-screen` on the selected stage (or a seed-resolved stage when choosing `Random`).

## How to get to it (user POV)

- Open `Main Menu`, select `Smash`, pick at least one human fighter so `Ready to fight` shows, and press `Enter` (or click `Ready to fight`).
- Move across stage tiles with `WASD`, `Arrow keys`, or the mouse, and confirm with `F`, `J`, `Enter`, or click to start the match.
- Move focus down to the `Rules` rows (or click the left and right arrows on `Stock`, `Time`, or `Items`) to change rules.
- Click the top-left red back tab (`.back-tab`) or press `G`, `K`, or `Escape` to return to character select.

## Driving it with Playwright

Preconditions:

- Preview server launched and verified with `.claude/skills/verify-coolmathsmash/scripts/verify.mjs launch` and `.claude/skills/verify-coolmathsmash/scripts/verify.mjs doctor`.
- Clean browser context at 1280x720.

Run the scripted scenario:

```bash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario stage-select
```

- **Open release stage select without `?debug`.** Boot `/?quality=lite` (no `?debug`), enter character select, click `[data-key="tile:fireboy"]`, and press `Enter`. `.ss-screen` becomes visible.
- **Verify all 13 stages plus Random.** Query all `.ss-tile` elements and assert count equals `14`, tile 0 has `data-stage="random"`, and all 13 release stage IDs and `.ss-tile-name` labels match the registry list.
- **Check live stage preview.** Hover `.ss-tile[data-stage="wheely-trucks"]`, `.ss-tile[data-stage="papas-pizzeria"]`, and `.ss-tile[data-stage="worlds-hardest-game"]`. `.ss-preview-name` updates to `Truck Convoy`, `Papa's Pizzeria`, and `World's Hardest Stage`.
- **Change rules and verify persistence.** Hover `.ss-rule[data-rule="stocks"]` and press `ArrowRight`, then hover `.ss-rule[data-rule="items"]` and press `ArrowRight`. `.ss-pill-text` reads `4 Stock · 7:00` and `.ss-pill-badge` (`Items On`) becomes visible. Click `.ss-screen .back-tab`, confirm `.css-screen .header-plate` reads `4 Stock · 7:00`, and press `Enter` to return to stage select.
- **Launch a stage.** Click `.ss-tile[data-stage="wheely-trucks"]`. `.match-screen` becomes visible without errors.
- **Proof.** Confirm `stage-01-grid.png`, `stage-02-rules.png`, and `stage-03-match-loaded.png` remain in `captures/verify-4173/` after `cleanup`.

## Gotchas

- Opening `/?debug` installs the test harness, which registers two extra test stages (`testbed` and `hazard-testbed`), raising the tile count from 14 to 16. Verify the release stage count without `?debug`.
- Seven stages ship custom `view.ts` art (`battlefield`, `duck-life-world`, `papas-pizzeria`, `raft-wars-water`, `snail-bob-construction`, `wheely-trucks`, `worlds-hardest-game`), while the other six currently draw flat collision geometry placeholders. All 13 are playable and selectable.
- While focus sits on a Rules row (`.ss-rule.is-focus`), pressing `Enter` or `F` steps that rule value forward instead of launching a match, and the footer hint changes from `Choose stage` to `Change rule`.
- Focused rule arrows (`.ss-rule.is-focus .ss-arrow`) run an infinite horizontal nudge animation (`ss-nudge-left` and `ss-nudge-right`), which causes Playwright's actionability stability check to time out on a second `.click()`. Focus or hover the `.ss-rule` row and press `ArrowLeft` or `ArrowRight` instead.
