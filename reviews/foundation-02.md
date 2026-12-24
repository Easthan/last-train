# Foundation review 02

Independent critic, 24 Dec 2026, on a copy taken at 15:31 UTC. I ran the check on `_example`, the real game (no `?check`) at 1280x720, 390x780 and 780x360 with keys, touch events and a faked pad, and two throwaway worlds. The four real worlds in `worlds/` (hush, long-drove, meguri, thunderfallow) had only a concept and `meta.ts`, so **the style is judged on `_example` and the placeholder carriage only**. There is no graphics card here: nothing below is a frame-rate claim. `npm run play` was read, not run. Mouse look was not measured, because synthetic mouse moves gave no movement under pointer lock.

| Area | Score |
|---|---|
| Controls | 6.5 |
| Movement | 6 |
| Style | 7.5 |
| Loading and memory | 7 |
| Interface | 5 |
| Sound toolkit | 7.5 (read, not listened to) |
| Check script | 6 |
| Documentation | 8.5 |

## The 5 weakest things, in order

### 1. A first-time player is told nothing
**Evidence.** After "Come aboard" there is no line about walking, looking, getting off, or choosing a destination. The control list exists only inside Settings (`src/core/hud.ts:68`, the `'keys'` paragraph in `toggleMenu`). The touch stick is invisible until touched. The map does explain itself ("Board the train to travel", "Choose a station"), but nothing sends anyone to its unlabelled icon. On a 390x780 phone the title and the next 6 seconds show a blank maroon wall: the start yaw of +/-1 (`src/main.ts:16`, the `boardTrain(new Vector3(-0.1, ...))` line) frames the window only on a wide screen.
**Reproduce.** Open `/?world=_example` with cleared storage at 390x780, press the button, wait.
**A fix must achieve.** A new player on touch, keys or pad learns look, walk, get off, and "aboard, open the map to choose where next", each shown when it matters, for the device in use, and gone once done. A returning player sees none of it. In portrait, the title frames a window.

### 2. The check passes worlds that break or hitch in the real game
**Evidence.** I copied `_example` to `zz-mus` and added: a 900 ms blocking loop in `create`; 20,000 new vectors plus 12 ms of work in every `update`; a throw in `music.departure()`; a throw in `onDepart()`. Result: **PASSED**, with no note. `scripts/check.mjs` never departs through travel, never calls `playDeparture` or `onDepart`, and never measures slices or update cost. WORLD.md asks for all of these ("at least every 5 ms", "No per-frame allocation"). Also, the tour is walked at PC quality only (`quality === 'high'` in the tour loop), so ground or solids that differ on phones are never walked.
**Reproduce.** Make those four edits in a copy, then `npm run check -- <id>`.
**A fix must achieve.** Fail on an exception in any instance callback, including music start, update and departure, `onArrive` and `onDepart`. Report the longest unbroken slice of `create` and of chunk builds, and the CPU time and allocation of `update`, with generous limits for shared machines. Walk at least part of the tour in phone quality.

### 3. The body can be trapped, and teleport keeps old momentum
**Evidence, narrow gaps.** On two slabs with a 0.6 m gap, creeping forward at quarter stick drops the player 0.67 m into the gap, where they hang (`grounded=false`). Forward, back and jump then move them 0.00 m. Only sideways works, out of the open end of the gap; a gap closed at both ends would hold them for good. At full walking speed gaps of 0.3 to 0.7 m are crossed. Cause: support is one centre ray (`Physics.ground`, called in `Player.move`, `src/core/player.ts:118-127`), while the capsule starts 0.46 m up and rests on both edges. A steep V (60 degree sides) also never grounds, so jump does nothing; there one can still walk along the bottom.
**Evidence, teleport.** `Player.teleport` (`src/core/player.ts:44`) clears velocity but not `grounded`, `ground`, `carried` or `wasOn`. Teleporting off a lift rising at 12 m/s to a floor at y = 10.05 threw the player up to y = 13.03. Any world with a lift and a teleport can hit this.
**Reproduce.** Two 4x1x4 boxes 0.6 m apart, `LT.step(1/30,{y:.25})` for 2 s; and a `moving` box raised 12 m/s, then `LT.teleport`.
**A fix must achieve.** A capsule resting on edges counts as supported, or is lifted out, so jump or walking always frees it. A body that is wedged and not falling for about a second recovers to `safe`. Teleport leaves no trace of the previous ground.

### 4. Messages cover the things you must press
**Evidence.** The caption is drawn over the interaction prompt at both phone sizes, for 6 s after arrival. At 390x780 the prompt is at y 484-530 and the caption title at 461-497, line at 505-523. At 780x360 they are 223-269 and 228-280. Neither can be read. In portrait, notes run under the map button: "The lamp is lit - 1 of 1" loses its count. Rules: `.prompt`, `.caption`, `.notes` and the portrait rule, `src/core/hud.css:12-19,54`.
**Also.** `findNear` (`src/core/game.ts:137`) never tests for walls: a prompt behind a solid 0.3 m wall is offered and usable from the other side, which spoils hidden rooms and secrets.
**Reproduce.** Call `hud.caption(...)`, `space.interact(...)` and `hud.note(...)` together at each phone size; and put a prompt behind a box.
**A fix must achieve.** No overlap between prompt, caption, notes, buttons and thumb area at 390x780 and 780x360, with long labels. Prompts need a clear line from the eye, with an opt-out for things set inside solids.

### 5. Automatic resolution misreads a capped display, and touch look depends on event rate
**Evidence, resolution.** `Game.adapt` (`src/core/game.ts:158`) judges only the time between frames. Fed a steady 1/30 s (a phone capped to 30 frames a second by its power saver, with an idle GPU), scale falls to 0.498 and stays there; the stated floor is 0.55, but the test comes before the multiply. The picture is blurred for no gain. Every change also rebuilds all render targets.
**Evidence, look.** The `boost` in `Input.touchMove` (`src/core/input.ts:68`) uses pixels per event, not speed. The same 120 px swipe turned 0.96, 1.15 and 1.53 rad at 390x780 when sent in 2, 8 and 20 px events (0.53, 0.64, 0.85 in landscape). Each swipe took a different time, but the formula has no time in it, so a 60 Hz and a 120 Hz screen get different gain from the same thumb.
**Reproduce.** Call `game.adapt(1/30)` 900 times; dispatch the swipes through CDP.
**A fix must achieve.** Lower resolution only if doing so shortens frames; otherwise restore it. Respect the floor. Base look acceleration on pixels per second, so one gesture gives one turn at any event rate.

## Other bugs and limits, briefly
- About 104 KB allocated per frame in `_example` (update plus render, sampled), roughly 6 MB a second at 60. The largest part is three's `getParameters` (32 KB), which suggests materials are being re-resolved each frame; find out why. An `update` alone allocates about 12 KB, though WORLD.md forbids worlds any.
- `_example` peaks at 190 calls on phone, above its own 160 target.
- The cloud shader does about 21 noise lookups per sky pixel on phone and 26 on PC, before stars or aurora.
- Settings always says "Back to the train", even when standing in a world.
- Pad B, natural for "cancel", opens Settings during play.
- Map and Settings buttons float over an empty dark screen before the title; there is no loading sign (title took about 4.5 s here, on a dev server).
- `clampMove` discards any mouse event over 400 px instead of limiting it, so a fast flick on a slow frame can vanish.

## What held up
Jump 1.17 m held and 0.79 m tapped; walking reaches 90% of speed in about 0.2 s; a 48 degree ramp, rotating and sliding floors, a fast lift and a pushing wall all behaved. Pad look is smooth (0.10, 0.80, 2.80 rad/s at 0.3, 0.6, full). A half-written save and one with null fields still reached the title. The check on `_example` passed in 28 s, with chunks and memory freed. Fog melting into the sky, shadows and shafts give even a toy world a coherent look. WORLD.md is clear enough that my test worlds plugged in without help.
