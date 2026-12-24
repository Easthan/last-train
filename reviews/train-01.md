# Train review 01: fresh critic, 24 Dec, 10:31–10:40 AM build

Played `_example`, plus one ride to `_proving` (hills, then Paper Theatre): day, sunset, night, rain, snow; PC, and a shorter phone pass. About 90 pictures. Paths are under `/tmp/critic1/p/`; z is dock space. Only two worlds are built, so sea, deep, space and under were not seen. Sound was judged from code, not heard.

| Job | Score |
|---|---|
| Exterior beauty | 6 |
| Interior beauty | 8 |
| Light matching outside | 8 |
| Glass and reflections | 7.5 |
| Motion and sound | 7 |
| Things to discover | 4 |
| Performance (counts) | 6 |
| Polish | 4 |

**Overall 6.** The saloon, fan glass, rain and Paper Theatre light can sell the game. A train you cannot walk through cannot.

## The 5 weakest things

1. **The sleeper is sealed off at both ends.** `walk/01-door-23-stuck.jpg`, `walk/04-door-23.jpg`. Car 3, z 63.2 and 83.8. The gangway door is central, but the berth partition (x −0.44) and the berth's end-wall collider block everything right of it. I got stuck at z 63.2 going back and z 63.95 coming forward; the far end fails both ways too (83.05, 83.82). z 63.2 also blocks while moving. The garden and tail cannot be reached from the front during a ride. You also look through the door straight into bunk 1 and its bedding.
   *Great:* a real vestibule at each end, about 1.2 m deep, that turns you into the corridor, with a glazed partition hiding the berth. Add a nose-to-tail and back walk to the check.

2. **Between the cars is unfinished.** `ext2/05-offmid.jpg`, `ext2/09-coupling.jpg`, `k/16-carend.jpg`. z 21, 42, 63, 84. The bellows is a flat black slab with a zigzag cut-out edge. Below it, two black blocks float with no coupler joining them. At z 21.5, x −1.5 the saloon's wallpaper shows on the outside corner.
   *Great:* pleated leather catching light, brass hoops, a coupling that visibly links, hoses and chains that swing, closed car ends.

3. **At night the train does not light the world.** `k/18-n-nose.jpg`, `k/19-n-side.jpg`, `k/20-n-plat.jpg`, `w/10-night-lantern.jpg`. The headlamp is a bright disc, but the rails one metre ahead stay black. Glowing windows put nothing on platform or ballast. Inside, the lookout (z 2–9) loses its blue benches completely.
   *Great:* a headlamp beam that shows in rain and snow, warm window shapes sliding over the ground, lamplight along the gold lining, low bench lamps in the lookout.

4. **Too little to discover, and it hardly reacts.** `k/11-tea.jpg` and `k/12-tea-used.jpg`; `k/13-star.jpg` and `k/14-star-used.jpg`. Ten prompts, all in cars 0–2; none in the sleeper or garden. Tea gives a line of text but no cup; the star barely changes. Telescope, chess set, bookshelves, berth map, bear and garden pots do nothing. You cannot sit. There is not one passenger.
   *Great:* a cup you hold, a telescope you look through, seats you sit in, drawers that open, a berth that changes between trips, plants that remember worlds, people with somewhere to go.

5. **The outside is handsome only from the platform.** `ext2/02-nose-low.jpg`, `ext2/03-wheels.jpg`, `ext/08-offside.jpg`. z 0–20, right side. The nose is a tram front with a lamp; its brass "whiskers" read as straw tied to the buffers. Wheels are smooth grey discs with black sticks for spokes. The underframe is plain boxes and thin rods. All five cars share one livery and outline.
   *Great:* one unforgettable face, sculpted brass that grows out of the body, proper spoked wheels with rims and moving rods, a name and crest, a different silhouette per car, a tail worth watching leave.

## Smaller faults

- Black dashes along the ceiling edge in the saloon and sleeper, x ±1.1, z 23–42 and 64–83 (`k/15-trim.jpg`). Much worse on phone: long slashes (`p/04-berth.jpg`, `p/08-ride.jpg`).
- Phone brass breaks into black patches: window rail z 34.8 (`p/05-rain.jpg`), lookout frames z 1–3 (`p/03-lant.jpg`), garden arches (`p/07-gard.jpg`). On PC the same edges are dotted black.
- Dining tables, z 44.6–49.8: plates are outlines on the cloth and cutlery is blue bars (`k/06-settings.jpg`).
- Raindrops are identical white pearls, evenly spread; few streaks (`w/02-rain-close.jpg`).
- Glass lamp shades look like flat cream cut-outs by day (`k/09-conductor.jpg`, z 30 and 33).
- Berth sofas show a pale hole where the cushions meet, z 68.6, 72.4 and 79.4 (`k/02`, `k/05`, `k/04`).
- Berth 1 wall map pokes through the door post, x −0.4, z 65 (`k/01-berth1-room.jpg`).
- Near-identical mountain pictures appear in the saloon, dining car and every berth.
- Engine, z 14.6: the star is a flat disc; its base and floor are a black hole (`int/03-lantern-star.jpg`).
- Snow is a thin white line on the roof edge; sills, steps and buffers stay bare (`w/07-snow-out.jpg`).
- Garden roof wells and end wall are blank white, z 86–100 (`int/19-garden-aft.jpg`).
- Counts: PC views in this near-empty world reach 844k triangles and 231 calls, against a 1.2 M / 300 target. Phone reaches 454k against 400k in the saloon (`p/01-saloon.jpg`), before a real world is added. Cull rooms hidden behind end walls.
- Sound, from code: per-axle rail joints, brakes, door chimes and space hush are excellent. Missing: rain drumming on the roof, a different sound per car, and footsteps that change (always carpet, even on the dining and garden tiles).
