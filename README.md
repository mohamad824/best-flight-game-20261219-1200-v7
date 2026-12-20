[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/mohamad824/best-flight-game-20261219-1200-v7/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/mohamad824/best-flight-game-20261219-1200-v7/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# SOLAIRE COAST — Flight of the Glass Kite

A complete, original, hand-written WebGL flight game. No library, no
network, no build step: serve `game/` with any static server and open
`game/index.html` in desktop Chrome.

## The game

You fly the Glass Kite over a seeded procedural archipelago — glittering
ocean, beaches, pine forests, the lit Glass Capital on its avenue grid,
Ember Cone volcano, Lantern Light lighthouse, Twin Span Bridge, Coral
Harbor cranes and three detailed airfields — with boats, cars, birds and
a rival tour plane moving through it.

**WIN:** fly all 6 missions, break the Tempest Warden, land home.
**LOSE:** hull reaches 0, tanks run dry, or the mission clock expires.

### Six handcrafted missions
1. **First Light Takeoff** — runway roll, rotate, dawn rings.
2. **Harbor Navigation** — trade-wind route, pirate drones.
3. **Crosswind Landing** — gusty approach, put her down at Harbor Strip.
4. **Lantern Night Freight** — night rings, five raiders.
5. **Ember Canyon Rescue** — low flying through a coral squall.
6. **The Tempest Warden** — three-phase storm airship boss (Broadside →
   Shielded Spiral → Burning Charge), then a graded landing at Solaire Field.

Between missions you draft 1 of 3 refits from a pool of 16 (turbocharger,
coral plating, twin cannons, ring magnet, solar sails…), each changing a
real flight, combat or survival number. Six aircraft on the roster, four
modes (Campaign, Flight Lesson, Free Cruise, Combat Sortie), CHAIN score
multiplier with floating popups, and an S/A/B/C/D victory grade.

### Flight model and tools
Smooth arcade pitch/roll/yaw with rotational inertia, airspeed-faded
control authority, angle-of-attack drag and a stall with hysteresis.
Dynamic weather fronts blend in flight across 8 conditions (wind, gusts,
rain, fog, lightning, sun and sky together). Fuel, hull, engine heat and
damage smoke turn each sortie into decisions.

The centre of the frame stays clean for the hero aircraft. Tools live on
the edges only: giant SCORE/CHAIN top-left, mission objective top-right,
round minimap with dashed route bottom-left, compact gear/flaps/throttle/
weather stack and throttle lever on the right, instruments bottom-right.

**Autopilot route assist (T / gamepad Y):** banks to the next gate, holds
the altitude band, trims throttle, flies a lined-up final approach with
gear and flaps, and hands the aircraft back the moment you grab the stick.

### Controls
W/S pitch · A/D roll · Q/E rudder · SHIFT/CTRL throttle · SPACE fire
(lock-on cannon) · T autopilot · G gear · F flaps · B brake · C camera
(chase/cockpit/orbit) · P pause · M mute · mouse-drag steering · gamepad
(left stick flies, triggers throttle, A fire, Y autopilot).

## Structure
30 source files, sim/render separated: `sim-*` modules are pure and
deterministic (seeded RNG, flight model, missions, autopilot, drones,
boss phases, draft, weather, traffic, win/lose); `render-*` modules only
read state (WebGL core, terrain/ocean/city, hero aircraft, rings/boss,
sky/weather, giant HUD, minimap/tools, title roster, draft cards,
victory grade, popups). Screenshots are staged from real game state via
`?shot=cover|title|draft|victory`; `?playtest=win|lose` flies the whole
campaign headlessly on autopilot and reports the result.

## Hand-in
`main.ts` copies `game/` and `screenshots/` to `/output` (or
`MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the kit's vendored
`buildDossier`. It never deletes `/output`; two runs write identical bytes.
