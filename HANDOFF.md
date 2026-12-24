# Handoff

State of The Last Train on 24 December 2026, when work was stopped and what existed was packaged.

## Play it

- Live address, once Pages is on: https://easthan.github.io/last-train/
- Pages is on when **Settings → Pages → Source** says **GitHub Actions**. After switching it on, re-run the newest "Deploy" run under Actions. Every push to `main` deploys.
- On a computer: `npm ci`, then `npm run dev`. `npm run build` writes the finished game to `dist/`.

Come aboard, press M (or the map button) and pick a station. Doors open at the platform. E uses things; the journey can be skipped after its first moments.

## What is in it

Eight stations on the map: Becalmed, The Held Hour, Hush, The Long Drove, Meguri, Somebody Nearly, Tare, Vespertide. A ninth, Morning, appears once all eight have been visited. A five-carriage train, and 17 in-between places that journeys are made from.

All nine pass `npm run check` in full, at phone and PC settings, on this version. Nine rides between them were run from departure to arrival without an error, and every world was arrived at. The built game was opened at phone and PC size. All of this ran in a headless browser without a graphics card: frame rate on a real phone or PC has not been measured.

## Changed while packaging

- Hush: ground lowered where it covered the arriving rails.
- Meguri: straight platform track, a clear cutting on the way out, and a first score (it had no music).
- Somebody, Nearly: a memory leak fixed, and fewer triangles.
- The Held Hour: loading split into smaller steps.
- Vespertide and Hush: wrong heights corrected in the check's walking routes.
- Train: window reflections toned down, which had put a pale haze on every view.
- Morning is revealed by visiting every other station. The passengers who were meant to reveal it were never built.

## Not done

- Passengers, objects and jars of sky carried between worlds: designed, not built.
- Critics scored seven of these worlds 7.1 to 8.0 (about 10:50 AM); none reached the 9 the brief asked for. Meguri and Vespertide were last scored as early skeletons (4.6 and 3.9) and have not been scored since they grew.
- Meguri's summit and ending are missing. Its summit stop is bare ground.
- The train looks unlit from outside at night, carriages are dark in dark worlds, and nameplates are hard to read.
- Most rides last 160 to 200 seconds. If the next world is still loading the train slows and waits, so a slow device waits longer.
- `npm run check -- meguri` can report a leak if a season finishes building between its two counts. The count settles; it is not a leak.

## Not in the game

Unfinished worlds, on their branches: The Perennial `g5dtgq`, The Moored Moon `rqqq2w`, Greatly Missed `yk6xx1`, Thunderfallow `n71ksj` (all `claude/project-thread-…`). Half-finished journey edits are on `xpaewy`. Thirteen more world ideas never got past a concept. Newer work on Hush, Meguri, The Perennial, The Moored Moon, Greatly Missed and Thunderfallow was never pushed and exists only in those sessions' temporary machines.

## Where things are

`WORLD.md` is how to build a world, `DECISIONS.md` is why things are as they are, `reviews/` holds the critics' notes. `npm run ride -- tare hush` rides between two worlds and takes pictures.
