# Local multiplayer

Local multiplayer lets up to four players share one browser session using two halves of a keyboard, standard gamepads, or a mix of human players and CPUs.

## Sub-features

- `mp-convert-cpu` converts the default second CPU slot into Player 2 (`Keyboard 2`) by clicking its `CPU` button, after which Player 2 picks with `J`.
- `mp-join-kb2` joins `Keyboard 2` directly when Player 2 presses `J` or `Numpad1` on character select, inserting `P2` ahead of existing CPUs.
- `mp-join-gamepad` joins a connected standard-mapping gamepad as the next human port ahead of CPUs when `A` (button 0) is pressed.
- `mp-device-cycle` cycles a human slot's assigned controller across unused devices (`Keyboard 1`, `Keyboard 2`, `Gamepad 1` through `Gamepad 4`).
- `mp-four-players` supports up to four player panels through `+ CPU` (`.css-add`) and per-panel remove (`✕`, `.css-remove`).
- `mp-independent-control` drives Player 1 (`WASD` + `F/G/H/R/T/E`) and Player 2 (`Arrow keys` + `J/K/L/U/I/O`) independently inside a match.

## How to get to it (user POV)

- Open `Main Menu` and select `Smash` to reach character select.
- For two players on one keyboard in a 1v1, click the `CPU` button on the second panel (`[data-key="panel:1:type"]`), then Player 2 presses `J` (or moves with arrow keys and presses `J`) to pick a fighter.
- To add Player 2 while keeping the CPU in a 3-player match, Player 2 presses `J` (or `Numpad 1`) directly on character select. Click `✕` on the CPU panel if you want a 1v1 afterward.
- Connect a standard gamepad and press `A` on character select to join as the next human slot.
- Click `+ CPU` to add slots up to four players, or click a human slot's device pill (`Keyboard 2`, `Gamepad 1`, etc.) to switch its controller.

## Driving it with Playwright

Preconditions:

- Preview server launched and verified with `.claude/skills/verify-coolmathsmash/scripts/verify.mjs launch` and `.claude/skills/verify-coolmathsmash/scripts/verify.mjs doctor`.
- Clean browser context at 1280x720.

Run the scripted scenario:

```bash
.claude/skills/verify-coolmathsmash/scripts/verify.mjs drive --scenario local-multiplayer
```

- **Cycle controller device.** Before joining Player 2, click `[data-key="panel:0:device"]` and verify the label cycles through unused devices (`Keyboard 2`, `Gamepad 1` to `Gamepad 4`) and back to `Keyboard 1`.
- **Join Keyboard 2 directly with `J`.** On `.css-screen`, press `KeyJ`. `.css-panel` grows from 2 to 3 panels, `.css-plate-label` reads `P1`, `P2`, `CPU`, panel 2 shows `Keyboard 2`, two `.css-hand` cursors (`P1`, `P2`) appear, and `.css-ready` stays hidden until both humans pick.
- **Test four-player cap and removal.** Click `.css-add` once. `.css-panel` reaches 4 and `.css-add` disappears. Click `.css-remove` on panels 4 and 3 to return to 2 human panels (`P1` and `P2`).
- **Convert CPU path (1v1 shortcut).** On a fresh 2-slot character select (`P1` and `CPU`), click `[data-key="panel:1:type"]`. Panel 2 becomes `P2` with `Keyboard 2` and fighter `Choose`, and pressing `KeyJ` picks the fighter under Player 2's hand (also covered in `match-loop`).
- **Verify independent match controls.** Pick Fireboy for Player 1, press `KeyJ` for Player 2, advance through stage select to Coolmath Battlefield, release manual mode at `GO!`, and hold `KeyD` and `ArrowLeft` together. Player 1's `pos.x` increases by more than 15 units while Player 2's `pos.x` decreases by more than 15 units.
- **Proof.** Confirm `mp-01-join-j.png`, `mp-02-four-players.png`, `mp-03-ready-2p.png`, and `mp-04-match-2p.png` exist in `captures/verify-4173/` after `cleanup`.

## Gotchas

- Slots always sort humans before CPUs (`humansFirst`). Pressing `J` before clicking the `CPU` button inserts `P2` at slot 2 and shifts the CPU (with its level, pick, and costume) to slot 3.
- Clicking `[data-key="panel:1:type"]` replaces the CPU slot in place with `Keyboard 2`, so the next `KeyJ` press picks a fighter rather than inserting a third slot.
- When all four slots are occupied and a new human joins, the CPU in slot 4 leaves automatically; if all four slots are already human, extra join presses play an error sound and do nothing.
- Physical gamepads cannot be plugged in during headless Chromium runs. Gamepad joining requires stubbing `navigator.getGamepads` (as `e2e/css.spec.ts` tests) and should be reported as stubbed rather than hardware-verified.
- Mouse clicks on character select act for `mouseSlot()` (the first human on a keyboard) and `canEdit` restricts human-panel edits to that panel's own actor. Clicking Player 2's panel controls (`panel:1:device`, `panel:1:type`, `panel:1:remove`) with the mouse while Player 1 is on `Keyboard 1` does nothing; use Player 2's own keys or cycle Player 1's device while Player 1 is the sole human.
