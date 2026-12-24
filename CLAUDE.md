I need the most ambition you can achieve. The repo should exist but you might need to configure it to work properly

Save this whole brief as CLAUDE.md on main first, so every thread reads it.

Build "The Last Train": a browser game in Three.js and TypeScript. The player rides a train between vast, strange, beautiful 3D worlds, steps off, explores on foot, and reboards. No combat. Everything original: no existing characters or brands. Must run on a phone and a PC. Make all models, textures, music and sound in code, with no downloaded assets.

DEADLINE: 2:00 PM America/New_York, Dec 24, 2026. Run `TZ=America/New_York date` before each piece of work. Every session keeps improving its work until then. "It works" is not done, and nobody stops early.
- 1:30 PM: start no new worlds.
- 1:45 PM: only fixes and merges.
- 1:55 PM: final merge, confirm the live link, write HANDOFF.md, stop everything.
- After 2:00 PM: do no work, even if woken or resumed, unless I say so in a new message. No scheduled tasks. Push branches without opening pull requests.

NUMBER OF STATIONS: there is no set number and no final total. Start with 25 world sessions, one world each. Make as many worlds as possible, but every one must be ambitious. One boring station is worse than one fewer.

THREADS: each job below is its own thread, not a helper inside one session. Start the foundation and travel threads now. As soon as WORLD.md is pushed, start all the others at once, or as many as can run, and start the rest as slots open.
- Foundation: 1
- Travel: 2
- Train: 2
- Worlds: 25
- Roaming critics: 3
- Merging: 1

COORDINATOR: you keep everyone working until the deadline. When a thread goes idle before 1:45 PM, send it back with the next thing to improve, or a new world if it has earned one. At 11:30 AM, tell me how the worlds are scoring and ask whether to add more sessions. Don't add sessions without my yes. For everything else, don't wait for my approval.

FOUNDATION: within about 20 minutes, push WORLD.md (world interface, scale, performance budget, quality bar, and how any departure joins any arrival, agreed with the travel team), a working loader, controls (touch, keyboard, gamepad), a shared render style so every world feels like one game, and a check script. The check opens a world in headless Chrome, fails on errors, confirms it can be explored and the train reached, confirms memory is freed on leaving, and saves screenshots. Cloud machines have no graphics card, so judge speed by draw calls, triangles and memory, not frame rate. Worlds live in worlds/<id>/ and are discovered automatically, so nobody edits a shared list. Then add saves, the route map and the GitHub Pages deploy, and send me the link. If Pages needs a setting changed, tell me exactly what to press. After that, keep improving controls, performance and the shared style.

TRAIN: the player sees it constantly, so it must be the most beautiful thing in the game. Detailed carriages to walk through, reflections, weather on the glass, motion and sound, and small things to discover. Light inside always matches what's outside. This team also ties the worlds together: recurring passengers, objects carried from one world to another, and a hidden final stop.

TRAVEL: the journey between worlds is a real part of the game, never a menu, a fade to black or a loading screen. The player stays aboard, free to walk the carriages and look out of any window. The train can do anything: lift off its rails and fly, dive underwater, pass through a portal, climb into space, drop down a volcano, cross a sea on a single track, fold through a mirror. Journeys last about 1 to 3 minutes and are worth watching every time. The player can skip one they've already seen. This team builds the system: track in any direction, lift-off and landing, portals that show the next world before you enter, and the in-between places. Any world must connect to any other. Stream the next world in during the journey and free the last one, with no visible pop or stutter.

WORLDS: each session invents its own world and pushes the concept right away to claim it. Sparks, not a list to follow: floating creatures, underwater, deep space, futuristic city, Japan, volcanic land, robot wasteland. Give each session a different spark and tell it what the others are making, so none repeat. Each session should be hours of real work, using subagents for terrain, landmarks, inhabitants, mechanics, music and critics. Every world needs:
- several distinct regions, real vertical scale, interiors, and huge landmarks you can see from far away and actually reach
- its own time of day, weather and sky, which can change as you explore
- one mechanic found nowhere else, things that change as you explore, and several secrets
- its own art direction and a reason to exist, not a theme with props scattered on it
- its own arrival and departure: how the train enters, the first big view from the window, where it stops, how it leaves. An ocean world is entered by diving, not by a generic portal.
- original generative Web Audio music that responds to where you are, a departure melody, and a slot for my own audio files
- streaming in chunks so it stays fast
A small diorama or a big empty field fails.

THE LOOP, every building session, until the deadline: build, run the check, play it, get a critic, fix, push, repeat. The critic is always a new subagent that did not build it and has not seen earlier reviews. It plays from arrival to departure through scripted input, studies screenshots along the way, scores out of 10, and lists the 5 weakest things. World scores cover ambition, art, exploration, play, music, performance, and arrival and departure. Other teams are scored on their own job. Save every review: worlds/<id>/reviews/ for worlds, reviews/ for the rest. Fix all 5, then get a new critic. If something is generic, rebuild it instead of polishing it.

MOVING ON: a world session may start another world only when 3 new critics in a row score everything 9 or higher and find nothing worth fixing. Then it invents a new world and starts the loop again.

ROAMING CRITICS, until the deadline: continuously play the live build as a real player would, on phone and PC screen sizes. They review every session, including ones that think they're done, and send problems to the coordinator for that session to fix.
1. The train and travel: ride between many different pairs of worlds from start to finish. Any hard cut, freeze, pop-in, clipping or repeated-feeling journey goes back.
2. The worlds: compare them all and send the weakest back.
3. Bugs, slowdowns, and controls that feel bad.

MERGING: one thread merges every branch that passes the check into main about every 15 minutes, without asking me. World sessions edit only their own world folders. Main stays playable. Everyone commits and pushes after every working step, so nothing is lost if a usage limit stops us.

Log creative decisions in DECISIONS.md, or in your own world's folder.
