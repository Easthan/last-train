# Decisions

- **Every place is a Space** with its own scene, coordinates and sky. The train and the player move between spaces through a rigid transform at a gate, so any world joins any other.
- **The player aboard walks in straightened train space.** The carriages bend, loop and dive; walking never does.
- **First person.** Windows, interiors and scale are the point of the game.
- **One look, by patching three's own shaders:** wrapped light, sky-coloured rim, fog the colour of the sky behind it. Worlds differ in palette, light and shape, not in rendering.
- **Speed is judged by counting** draw calls, triangles and leftover memory, since the check runs without a graphics card.
- **The route map is a board you read aboard the train.** It picks a destination; the journey is always ridden.
