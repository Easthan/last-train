# Train review 02

Independent critic, 24 Dec 2026, about 10:52 to 11:05 AM ET. I had not read any earlier review.

Played on PC (1280x720, high) and phone (390x780, low): all five carriages from both ends, seats in every car, 12 of the 15 touch prompts and the telescope, the platform, nose, tail, far side and running gear, in day, night, rain and snow, plus two partial rides toward `_proving` (up to 100 s and about 65 s; neither reached arrival). Sound was judged from `sound.ts`, not heard.

## Scores

| Area | Score |
|---|---|
| Exterior | 7.5 |
| Interiors | 8.5 |
| Light | 7 |
| Glass and weather | 7.5 |
| Motion and sound | 8 |
| Discovery | 7 |
| Performance | 8.5 |
| Polish | 7 |
| **Overall** | **7.5** |

**What is already excellent:** five carriages with separate identities under one ornament language; the fan-glass Saloon; the star engine; the Garden tail; rain drops on the glass; snow on the roof; the sleeper rooms, which each imply an owner. Draw calls were at most 175 on PC and 113 on phone; triangles at most 0.67 M and 0.30 M, inside the WORLD.md budget.

**What holds it back:** night, the outside at close range, and things you use that do not respond.

## The 5 weakest things

Positions are world coordinates while docked at `_example`.

1. **From the platform at night the train looks unlit.**
   Camera [-6,1.25,30] to [0,2.6,40]; also [-3.5,1.25,28] to [-1.5,2.6,33].
   Large warm bars of light lie on the platform, but the windows they should come from show near-black rooms with one small sconce. The livery and roof fall to black, and the brass turns flat orange. From [45,2,20] the same windows glow solid amber, so the train goes dark as you walk up to it.
   *Excellent:* near windows as warm as the far ones, with lit ceiling and walls visible; a warm bounce on the lower panels; a cool rim along the roof; brass that still reads as metal.

2. **The lamps ignore a dark sky, so inside does not match outside.**
   During the ride to `_proving`, about 40 to 60 s in: Dining from [0,1.2,44.5] to [2,2.4,54.5]; Garden from [0,1.2,88.5] to [0,2.6,100.5].
   Outside is starry violet night with lava. Inside, every lamp is off and the ceiling and tablecloths are bright flat lilac-white, like an overcast noon. The lava gives a lovely orange patch on the wall, but the flat fill drowns it.
   *Excellent:* lamps that follow the visible sky, not only the light-strength numbers; much lower fill under a dark sky; lava, lamps and star left to shape the room.

3. **Carriage nameplates cannot be read and break the panelling.**
   Camera [-3.2,1.25,32.9] to [-1.5,1.5,33.9]; seen again from [-6,1.25,30].
   The Saloon plate is a dark box laid over the gold panel lines, cutting them off mid-stroke. The letters are a few broken glints in the same dark tone. This is the one piece of lettering every player walks past.
   *Excellent:* a framed plate that replaces a panel, with solid raised gilt letters legible from 8 m by day and lit at night.

4. **Things you use barely respond, and the teacup is the worst.**
   Tea: [-0.4,1.2,55.6] to [0.6,2.5,55.6]. Piano: [-0.2,1.2,37.5] to [1,2,37.5]. Watering can: [-0.2,1.2,95.8] to [-1.1,1.5,96.28]. Bell: [0,1.2,2.2] to [0,3.4,1.15].
   The cup appears in mid-air with no hand, saucer or steam. It is very large and flat white, covers whatever is at lower right, stays for 75 s, and cannot be drunk or put down. In stills just after use, the piano keys, the watering can and the plants had not visibly changed. The feedback is mostly sound and a line of text.
   *Excellent:* a smaller shaded cup with steam that sways with the train, that you can sip and set down; keys that dip; a bell that swings; a can that tips and a plant that lifts.

5. **Night interiors crush to black and red below the ceiling.**
   Saloon [0,1.2,23.5] to [0,2.5,40.5]; Lantern [0,1.2,2.5] to [0,2.5,19.5]; berth 2 [0.3,1.2,69.5] to [1,2.1,72.5].
   The ceiling is well lit, but the floor edges, chair fronts and panelling lose all detail. Teal goes black, wood goes saturated red, and in the Lantern the blue benches vanish. The lit table lamp hardly touches the armchair beside it. In the windows, the room is reflected only as soft amber dots.
   *Excellent:* visible pools of light from each table lamp and sconce onto seat, wall and carpet; shadows that keep their colour; a faint true reflection of lamps, curtains and seats in the night glass.

## Smaller defects

- **Day glass:** pale vertical streaks and a milky veil wash out the view. Saloon [0,1.2,39.5] to [0,2.5,22.5]; worst in snow, Lantern [0,1.2,2.5] to [0,2.5,19.5].
- **Bar back:** window posts and green curtains show through and above the frosted panel, so the bar looks pushed against ordinary windows. [-0.4,1.2,55.6] to [0.6,2.5,55.6].
- **Bar cups:** full cups of tea are stacked on one another. Sit on the stool at [-0.6,1.2,57.1].
- **Prompt conflicts:** facing the sofa in berths 1 and 2 offers "Study the map" or "Open a book" instead of "Sit down". [0.3,1.2,65.9] to [1,2.2,69.5]; [0.3,1.2,69.5] to [1,2.1,72.5]. Sitting works only from closer in.
- **Seated prompts:** on a bar stool, "Run a finger along the glasses" sits across the view.
- **Prompt through the wall:** "Dim the lamps" is offered from the platform. [-2.6,1.25,30] to [-1.4,2.4,31.4].
- **Sleeper blanket:** the turned-down edge is jagged, with torn-looking corners. [0,1.2,65.5] to [0,2.5,82.5].
- **Sleeper cornice:** dark smudges where the partition meets the ceiling. [-0.75,1.2,66] to [-0.75,2.4,85].
- **Sleeper end room:** the wall for the lost-property shelf is bare. [-0.3,1.2,80.3] to [1.4,2.4,80.35].
- **Garden shelves:** nearly empty flower steps and a bare jar shelf look unfinished on a first visit. [0,1.2,86.5] to [-1.2,2,86.2]; [0,1.2,86.9] to [1.3,2.1,86.9].
- **Garden basin:** the water is flat opaque turquoise, with no ripple or reflection. [0,1.2,97.7] to [1,1.9,98.2].
- **Low-poly edges at close range:** the star cage hoops, samovar body and finial, and porthole rims show straight segments. Star [-0.6,1.2,13.1] to [0.6,2.4,14.7].
- **Thin brass trim** breaks into dashes and dots at a distance. Dining and Saloon window heads, from either end of the car.
- **Between carriages:** the car ends are plain pale slabs beside a small bellows. [-3.5,1.25,21] to [0,2.6,21].
- **Underframe:** nearly black by day, so good wheel and axle-box modelling is lost. [3.2,-0.6,37.5] to [0.8,0.4,38.8].
- **Headlamp:** by day the lens is a flat cream disc with no depth. [-2,0.1,-3] to [0,1.5,0].

## Limits of this review

- Not checked: a full ride through to arrival, frame rate, and the sound by ear.
- Snow was held for only 3 s before the first picture, so frost and roof snow may build further.
- I did not use the star, the wall map or the low whistle. The star and map prompts did appear, but from other positions than the ones I first tried.
- Caption text was not visible in my pictures. The notes were created in the page but had no size on screen, which may be the test harness hiding them. Worth one check in a normal browser.
