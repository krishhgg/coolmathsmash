# Coolmath Smash

Coolmath Smash is a browser platform fighter with Super Smash Bros. Ultimate physics, starring 13 playable fighters from pre-2015 Coolmath Games classics across 12 roster slots and 13 stages. Up to four players can fight locally using two shared keyboard layouts, standard USB or Bluetooth gamepads, or CPU opponents across 9 difficulty levels.

Play online at [https://krishhgg.github.io/coolmathsmash/](https://krishhgg.github.io/coolmathsmash/).

![Fluffy, Johnny Upgrade, Wheely and Bob the Robber fighting on Coolmath Battlefield](docs/screenshot.png)

## Play offline

Unzip `Coolmath-Smash.zip` and open `Coolmath-Smash.html` in Chrome or Edge. The HTML file embeds the code, styles, fonts, and all 87 audio files, so the game runs from disk with no internet connection. `Controls.txt` sits beside it in the ZIP.

To build the offline package from this checkout:

```bash
npm ci
npm run build:offline
```

This writes `dist-offline/Coolmath-Smash.html`, `dist-offline/Controls.txt`, and `dist-offline/Coolmath-Smash.zip`.

## Controls

Two players can share one keyboard. Standard gamepads work in menus and matches, and you can rebind keys or gamepad buttons on the Controls screen. See [docs/controls.md](docs/controls.md) for gamepad mappings and rebinding rules.

| Action             | Player 1       | Player 2                   |
| ------------------ | -------------- | -------------------------- |
| Move               | W A S D        | Arrow keys                 |
| Walk / tilt (hold) | Left Shift     | Right Shift or Numpad 0    |
| Attack             | F              | J or Numpad 1              |
| Special            | G              | K or Numpad 2              |
| Jump               | H, or flick up | L or Numpad 3, or flick up |
| Shield             | R              | U or Numpad 4              |
| Grab               | T              | I or Numpad 5              |
| Pause              | Esc            | Enter or Numpad Enter      |

- Tap left or right to dash. Hold the walk key to walk.
- Press Attack within 4 frames of tapping a direction for a smash attack. Hold the direction first, or hold the walk key, for a tilt attack.
- Flicking up jumps by default. Turn tap jump off in Options if you only want the Jump key to jump.
- Press `J` or `Numpad 1` on the character select screen to add Player 2. Use `R` and `T` to cycle Player 1's costumes, and `U` and `I`, or `Numpad 4` and `Numpad 5`, for Player 2.

## Fighters

There are 12 selectable roster slots and 13 playable fighters in total. Pick Fireboy and press Down + Special during a match to switch to Watergirl and back.

| Fighter             | Original game                          |
| ------------------- | -------------------------------------- |
| Papa Louie          | Papa Louie: When Pizzas Attack! (2006) |
| Fireboy & Watergirl | Fireboy and Watergirl (2009)           |
| Runner              | Run (2008)                             |
| Bob the Robber      | Bob the Robber (2011)                  |
| Snail Bob           | Snail Bob (2010)                       |
| Red Ball            | Red Ball 4 (2013)                      |
| The Duck            | Duck Life (2010)                       |
| Fluffy              | IQ Ball / Catch the Candy (2010)       |
| Raft Wars Kids      | Raft Wars (2007)                       |
| Bloxorz Block       | Bloxorz (2007)                         |
| Johnny Upgrade      | Johnny Upgrade (2012)                  |
| Wheely              | Wheely (2012)                          |

## Stages

There are 13 stages, plus Random on the stage select screen.

Seven stages have finished art: Coolmath Battlefield, Duck Life Course, Papa's Pizzeria, Raft War Lagoon, Construction Site, Truck Convoy, and World's Hardest Stage.

Six stages still have basic platform art: Forest Temple, Run Tunnel, Bloxorz Board, Bob's First Heist, Johnny's Level, and Coolmath Planet.

## Run from source

Requires Node.js 22 or newer, with Node 24 pinned in `.nvmrc`.

```bash
npm ci
npm run dev
```

Vite serves the game at `http://localhost:5173`. Run `npm run build` to build the web bundle into `dist/`, and `npm run preview` to serve it on port 4173.

## Tests and checks

Run the full CI check locally:

```bash
npm run check
```

`npm run check` runs `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`, and `npm run build`. On a shared machine, cap Vitest workers with `VITEST_MAX_WORKERS=2 npm run check`. Run `npm run format` to fix formatting.

To run the Playwright end-to-end suite against `vite preview`:

```bash
npx playwright install chromium
npm run build
npm run e2e
```

Set `PW_PORT` to override the default preview port 4173.

## Documentation

| Document                                               | Contents                                                             |
| ------------------------------------------------------ | -------------------------------------------------------------------- |
| [docs/controls.md](docs/controls.md)                   | Keyboard and gamepad bindings, menu conflict rules, and debug keys   |
| [docs/Controls.txt](docs/Controls.txt)                 | Plain-text controls sheet bundled in the offline ZIP                 |
| [docs/architecture.md](docs/architecture.md)           | Deterministic 60 Hz simulation, game loop, replays, harness, and lab |
| [docs/fighters.md](docs/fighters.md)                   | Fighter directory layout, stats, frame data, and move definitions    |
| [docs/stages.md](docs/stages.md)                       | Stage views, parallax layers, and geometry alignment                 |
| [docs/stage-geometry.md](docs/stage-geometry.md)       | Collision solids, platforms, ledges, moving pieces, and hazards      |
| [docs/art.md](docs/art.md)                             | Vector rigs, animation clips, palettes, and projectiles              |
| [docs/vfx.md](docs/vfx.md)                             | Event-driven combat visual effects                                   |
| [docs/items.md](docs/items.md)                         | Item spawning and the Coolmath Planet Final Smash item               |
| [docs/physics-reference.md](docs/physics-reference.md) | Smash Ultimate v13.0.1 physics formulas and test vectors             |
| [docs/sim-events.md](docs/sim-events.md)               | Per-frame simulation events                                          |
| [docs/hill-climb.md](docs/hill-climb.md)               | Capture harness and scenario runner                                  |

## Credits and attribution

Coolmath Smash is an unofficial, non-commercial video game class project. Every character, name, and original game belongs to its creator, listed on the in-game Credits screen. All character, stage, and UI art, sound effects, and music were created from scratch for this project, and the announcer voice lines were synthesized and processed for it. No art or audio comes from the original games. The interface uses the open-source Lilita One and Nunito fonts under the SIL Open Font License.
