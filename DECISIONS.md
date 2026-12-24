# Decisions

- **Every place is a Space** with its own scene, coordinates and sky. The train and the player move between spaces through a rigid transform at a gate, so any world joins any other.
- **The player aboard walks in straightened train space.** The carriages bend, loop and dive; walking never does.
- **First person.** Windows, interiors and scale are the point of the game.
- **One look, by patching three's own shaders:** wrapped light, sky-coloured rim, fog the colour of the sky behind it. Worlds differ in palette, light and shape, not in rendering.
- **Speed is judged by counting** draw calls, triangles and leftover memory, since the check runs without a graphics card.
- **The route map is a board you read aboard the train.** It picks a destination; the journey is always ridden.
- **Doorways are live, not painted.** The next place is drawn through the gate, train and all, and gates are cut by depth so worlds need to do nothing for it.
- **A whole ride is at most about three minutes.** Slow approaches are run faster, and the places in between are chosen to fit the time the two worlds leave over.
- **A late world never means a wait at a wall.** The train takes the last stretch ever more slowly until the line ahead is ready.
- **Water can't come through the carriage walls.** Near a surface the train is drawn by itself, after the world outside.
