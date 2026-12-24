# Foundation review 01

Independent critic, 24 Dec 2026, from a copy of the working tree taken at 10:09 ET. Method: read `src/core` and `scripts`; ran the check on `_example`; two throwaway worlds (`lab`: stairs, slopes, ceilings, movers, a planet, water, a cave; `labb`: deliberately broken); real key and touch events at 1280x720, 390x780 and 844x390. No graphics card, so nothing here is a frame-rate claim. `npm run play` and a complete ride between two worlds were not run.

| Area | Score |
|---|---|
| Controls | 6 |
| Movement | 5 |
| Style | 7 |
| Loading and memory | 6 |
| Interface | 7 |
| Check script | 5 |
| Documentation | 7 |

**Holds up:** 0.3 m stairs; slopes climb at 50° and stop at 55° even when jump-spammed; low ceilings block; riding a lift and a slider; a full lap of a 20 m planet; falling out returns to safe ground; secrets and world data survive a reload; walk + look and walk + jump on two thumbs. Simulation is cheap: 0.07 ms mean update with 632 colliders, one ray and one resolve a frame, and no update over 6 ms while running at 30 m/s through `_example`. `_example` passes the check in 13 s.

## The 5 weakest things, in order

### 1. Anything under terrain throws the player up to the surface
- **Evidence:** floor at y 1.5 under terrain at y 25. Standing is fine. Jump: player at y 26.1 within 0.3 s. Dropped from y 6: 25.8 after 0.3 s. Swimming or flying at y 8: 25.
- **Reproduce:** `ctx.stream.terrain` with height 25, a solid box floor at 1.5 beneath it, teleport onto the floor, press jump.
- **Where:** `src/core/physics.ts:110-113`. `ground()` accepts terrain up to 40 m overhead unless the short downward ray finds a floor. In the air that ray is only 0.03 m below the feet, so it finds none. `hole` avoids it, but a hole also removes the hill above, so a tunnel or sea cave under a hill cannot be made with it.
- **A fix must:** let the player jump, fall, swim and fly in a space under terrain without being lifted, and still rescue someone who has really sunk through the ground.

### 2. The check passes worlds that are plainly broken
- **Evidence:** `labb` gets PASSED with all of these at once: a solid wall across the arrival track and another across the departure; a chunk that leaks a mesh on every visit; an interactable whose `use()` throws; a 64 MB array held forever and a `setInterval` never cleared; a tour stop hanging in empty air at y 5; and a "walked to" stop 3.7 m above where the player stood.
- **Where:** `scripts/check.mjs:46` compares only geometry and texture counts after a complete unload, so growth while playing is hidden (five trips in and out of one region: 281, 282, 283, 284, 285 geometries). `check.mjs:37` allows a 6 m fall. `src/core/debug.ts:25` accepts 4 m of height error. `check.mjs:41` teleports to the first stop before "walk back aboard", so a first stop on the platform proves nothing about the world.
- **Also unchecked:** the phone pass teleports and never walks; no interactable is ever used.
- **A fix must:** fail `labb` for each fault separately: sweep the track for solids, stream regions in and out several times and compare counts, compare JS heap after forced collection, use every interactable, tighten height to about 1.5 m, and walk back from the last stop. WORLD.md line 88 says the check "fails on anything left behind"; make that true or narrow it.

### 3. Player state leaks between worlds and sticks after gravity changes
- **Evidence (a):** docked in `lab`, `loadWorld('labb')`, whose `create` sets `tuning.jump = 20` and `killY = -5000`. The player still in `lab` changed from 6.2 / -200 to 20 / -5000. Docking at `labb` through the debug API then resets them, so `labb` never gets its own values there. A `gravityField` set in `create` goes through the same shared player.
- **Evidence (b):** walk the planet, then set `gravityField = null`. Two seconds later up is still (0, -0.99, 0.1), so the player stays upside down. `teleport` does not clear it.
- **Where:** `src/core/game.ts:73` (create runs mid-journey) and `:114` (reset); `src/core/player.ts:57` turns the body only while a field is set; `:41` teleport.
- **A fix must:** hold each world's player settings with that world and apply them when the player steps into it; ease up back to +Y when the field is removed. WORLD.md line 55 must say when to set them.

### 4. Moving platforms drop you when you jump
- **Evidence:** on a slider moving about 6 m/s, one jump landed the player 5.4 m behind, off the 6 m platform's centre. On a spinning platform the body is carried but the view does not turn (yaw change 0 after 1.5 s at 1 rad/s). With `frozen` on (documented in code for "riding, sitting") the platform left without the player: 7.4 m apart after 2 s.
- **Where:** `src/core/player.ts:65` applies the platform's movement only while grounded and never passes it on as velocity; `:62` returns before that line when frozen.
- **A fix must:** keep platform velocity through a jump, carry a frozen rider, and turn yaw with a turning platform. Rideable things are likely in many of the 25 worlds.

### 5. Menus and diving are incomplete on every device but the mouse
- **Gamepad:** B opens Settings, but the d-pad and A changed nothing. `src/core/hud.ts:49`: `steer()` works only for the map.
- **Keyboard:** after clicking a slider, Escape no longer closes Settings (`src/core/input.ts:32` ignores all keys from an INPUT). Tab in Settings opens the map and never moves focus (`input.ts:85`, and Tab's default is cancelled).
- **Touch:** no dive button, so going straight down means looking down and pushing forward. `pressed.alt` has no on-screen button either (`ui:alt` is never sent).
- **Ctrl to dive** (`input.ts:79`) with W is Ctrl+W, which closes the tab in desktop browsers. From reading, not tested.
- **A fix must:** let every setting be changed and closed by keyboard and by pad; show a dive button on touch while swimming or flying; drop Ctrl.

## Other real bugs, briefly

- **The backup save is never used when the main save is damaged.** `src/core/save.ts:13`: one `try` surrounds the loop, so the parse error skips `-old`. Truncating the main save with a good backup present gave empty secrets; from reading, the next flush then copies the damaged text over the backup. Small fix, total loss of progress.
- `Physics.raycast` ignores `addHeight` terrain (returned null straight down onto it). WORLD.md does not say so.
- `src/core/input.ts:37`: losing focus mid-drag leaves the touch stick drawn on screen.
- `src/core/stream.ts:82`: `pending` is overwritten by each terrain, so with two terrains `settle()` can finish early. From reading.
- `src/core/stream.ts:85`: a chunk still building when the world is disposed never runs its `onFree` callbacks. From reading.
- `moving: true` on an `InstancedMesh` is silently static (`physics.add` passes no object). From reading; undocumented.
- Jump height varies with frame time: 1.29 m at 20 fps, 1.15 m at 144 fps. Gaps tuned on one machine may fail on another.
- The title says it resolves on the first touch, but on a phone only the button works.
- Style: tone, fog into sky and shadows are coherent across the example's day and dusk zones. In the 390-wide walking shot, thin dark lines cross the grass in the middle distance; I did not find the cause.
- Phone landscape: Settings is 451 px tall in a 390 px view, so "Back to the train" is cut off until scrolled. The arrival caption covers the walking stick in portrait.
- WORLD.md is otherwise clear and quick to build from. It should add: `ctx.add` / `interact` / `onTick` inside a region builder are not freed with the chunk, only `c.group`, `c.solid` and `c.onFree` are.
