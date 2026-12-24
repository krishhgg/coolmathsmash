# Audio

Audio initializes Web Audio on normal game boot, unlocks on the first key press or click, plays menu and per-stage music tracks, plays sound effects and announcer calls with music ducking, persists volume and mute settings, and provides a standalone Sound Test scene in the lab.

## Sub-features

- `audio-unlock-load` initializes `AudioEngine` on `/` (not `/?harness`), unlocks `AudioContext` on the first `keydown`, `pointerdown`, or `touchend`, and fetches every audio asset under `/audio/` with HTTP 200 and zero `audio:` console warnings.
- `audio-music-tracks` plays the `menu` track across menu screens and crossfades to each stage's own track when a match starts (14 tracks in `src/audio/music.json`: `menu` plus all 13 stages).
- `audio-options-persist` saves Master (`0.8` default), Music (`0.7`), Sound effects (`0.9`), Voices (`1.0`), and Mute (`false`) to `localStorage` under `coolmathsmash.audio`.
- `audio-sound-test` loads `/lab.html?scene=sound` with 34 `[data-sound]` SFX buttons, 27 `[data-announce]` announcer and fighter-name buttons, a 14-track `select[data-music]` selector, channel sliders, mute toggle, pan slider, and stereo level meter.

## How to get to it (user POV)

- Open `/` and press any key or click on the title screen to unlock audio; move through menus, pick fighters (triggering announcer fighter names), and start a match to hear stage music and fight SFX.
- Open `Main Menu` and select `Options` to change Master, Music, Sound effects, Voices, or Mute.
- Open `/lab.html?scene=sound`, click anywhere on the page to unlock Web Audio, and click any sound button, announcer line, or music track to audition it.

## Driving it with Playwright

Preconditions:

- Preview server launched and verified with `.claude/skills/verify-coolmathsmash/scripts/verify.mjs launch` and `.claude/skills/verify-coolmathsmash/scripts/verify.mjs doctor` (confirming `/audio/music/menu.mp3` returns HTTP 200).
- Clean browser context at 1280x720.

Run the scripted scenario:

```bash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario audio
```

- **Verify normal boot and Options audio persistence.** Listen for `console` messages starting with `audio:` and HTTP responses under `/audio/` with status >= 400. Open `/` (without `?harness`), press `Enter` to unlock audio and enter `.main-menu`, click `.tile-options`, lower `music` (`0.7` to `0.5`), and toggle `muted` (`On`). Confirm `localStorage["coolmathsmash.audio"]` stores `music: 0.5` and `muted: true`, then reset settings to defaults.
- **Open Sound Test lab scene.** Navigate to `/lab.html?scene=sound` and wait for `body[data-ready="true"]`. Assert `[data-sound]` count equals `34` and `[data-announce]` count equals `27`.
- **Unlock and play from the sound bank.** Click the page (`640, 700`) to unlock `AudioContext`, poll `window.__lab.call("play", "hit-heavy", 0.5)` until it returns `true`, and assert `window.__lab.call("missing")` returns `[]` (every file in `SOUNDS` decoded cleanly).
- **Exercise announcer and music controls.** Click `[data-announce="winner"]` and select `battlefield` in `select[data-music]`. Assert zero `audio:` console warnings and zero failed `/audio/` responses.
- **Proof.** Confirm `audio-01-sound-test.png` and `summary.json` remain in `captures/verify-4173/` after `cleanup`.

## Gotchas

- Opening `/?harness` skips `audio.init(window)` completely (`src/main.ts`), so audio stays uninitialized there. Always test audio on `/`, `/?debug`, or `/lab.html?scene=sound`.
- `AudioEngine` sets `dropWhileSuspended: true`, so sounds triggered before the first user gesture return `null`. Click or press a key before asserting playback.
- Headless Chromium has no audible speakers. Prove audio behavior through decoded bank completeness (`missing === []`), `play(...) === true`, zero failed `/audio/*` network fetches, zero `audio:` console warnings, and persisted `coolmathsmash.audio` storage values.
