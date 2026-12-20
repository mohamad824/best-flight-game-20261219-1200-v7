// Exactly six handcrafted missions: takeoff, navigation, crosswind
// landing, night freight, canyon rescue, and the Warden finale that ends
// with a graded landing back home. Gates are flown in order; the HUD
// objective line always names the current goal and what winning takes.
const gate = (x, y, z, r = 95, label = 'RING') => ({ x, y, z, r, label, done: false });
export const MISSIONS = [
  { id: 1, name: 'FIRST LIGHT TAKEOFF', kind: 'TAKEOFF', weather: 'dawn', timeLimit: 300,
    brief: 'Roll down Solaire Field, rotate at 75 kt, climb through the dawn rings.',
    goal: 'TAKE OFF + 4 RINGS', start: { x: 0, y: 17, z: 1010, yaw: 0, speed: 0, throttle: 0, onGround: true },
    gates: [gate(0, 150, 180), gate(-260, 240, -260), gate(180, 330, -760), gate(620, 300, -420)],
    drones: 0, landing: null },
  { id: 2, name: 'HARBOR NAVIGATION', kind: 'NAVIGATION', weather: 'trade', timeLimit: 430,
    brief: 'Thread the trade-wind route past Lantern Light. Pirate drones guard the harbour mouth.',
    goal: '6 RINGS + SPLASH 3 DRONES', start: { x: 620, y: 320, z: -420, yaw: 2.2, speed: 105, throttle: 0.72, gear: false },
    gates: [gate(60, 300, -820), gate(-620, 260, -420), gate(-1080, 300, -760), gate(-1520, 340, -1250), gate(-980, 420, -1620), gate(-420, 380, -1180)],
    drones: 3, landing: null },
  { id: 3, name: 'CROSSWIND LANDING', kind: 'LANDING', weather: 'cross', timeLimit: 430,
    brief: 'Gusts off the coral. Fly the approach rings, then put her down on Harbor Strip under 150 kt.',
    goal: '4 APPROACH RINGS + LAND HARBOR', start: { x: -420, y: 390, z: -1180, yaw: 2.6, speed: 98, throttle: 0.62, gear: false },
    gates: [gate(-900, 340, -260), gate(-1380, 270, -60), gate(-1520, 180, -240), gate(-1520, 100, -430, 80, 'FINAL')],
    drones: 0, landing: 'harbor' },
  { id: 4, name: 'LANTERN NIGHT FREIGHT', kind: 'FREIGHT', weather: 'night', timeLimit: 360,
    brief: 'Medicine crates for Summit Strip, flown by lantern light. Five raiders want the cargo.',
    goal: '6 NIGHT RINGS + SPLASH 5 DRONES', start: { x: -1520, y: 190, z: -620, yaw: -1.2, speed: 102, throttle: 0.7, gear: false },
    gates: [gate(-760, 340, -1080), gate(0, 430, -1320), gate(760, 460, -1580), gate(1320, 500, -1560), gate(1580, 430, -1180), gate(1120, 380, -700)],
    drones: 5, landing: null },
  { id: 5, name: 'EMBER CANYON RESCUE', kind: 'RESCUE', weather: 'squall', timeLimit: 360,
    brief: 'A survey crew is trapped on Ember Cone. Fly low through the squall and mark the rescue ring.',
    goal: '6 LOW RINGS + RESCUE MARK', start: { x: 1120, y: 390, z: -700, yaw: 1.9, speed: 108, throttle: 0.74, gear: false },
    gates: [gate(420, 300, -260), gate(-240, 260, 60), gate(-900, 340, 260), gate(-1380, 470, 420, 85, 'RESCUE'), gate(-980, 380, -160), gate(-380, 340, -760)],
    drones: 4, landing: null },
  { id: 6, name: 'THE TEMPEST WARDEN', kind: 'BOSS FINALE', weather: 'storm', timeLimit: 430,
    brief: 'The Warden airship is seeding the tempest. Break its three phases, then land at Solaire Field.',
    goal: 'BREAK THE WARDEN + LAND SOLAIRE', start: { x: -380, y: 360, z: -760, yaw: 0.15, speed: 112, throttle: 0.78, gear: false },
    gates: [gate(-160, 420, -1420), gate(0, 480, -1960, 110, 'ARENA')],
    drones: 0, boss: true, landing: 'solaire' },
];
export function createMissionRun(index) {
  const def = MISSIONS[index];
  return { def, index, gateIndex: 0, gates: def.gates.map((g) => ({ ...g, done: false })),
    dronesDown: 0, bossDown: false, landed: false, elapsed: 0, phase: 'gates' };
}
export function currentTarget(run, boss) {
  if (run.phase === 'gates') return run.gates[run.gateIndex] || null;
  if (run.phase === 'boss' && boss) return { x: boss.x, y: boss.y, z: boss.z, r: 150, label: 'WARDEN' };
  if (run.phase === 'landing') {
    const ap = run.def.landing === 'harbor' ? { x: -1520, y: 16, z: -760 } : { x: 0, y: 20, z: 760 };
    return { ...ap, r: 120, label: 'RUNWAY' };
  }
  return null;
}
export function objectiveLine(run, boss) {
  const d = run.def;
  if (run.phase === 'gates') return `${d.goal} — RING ${run.gateIndex + 1}/${run.gates.length}`;
  if (run.phase === 'drones') return `SPLASH DRONES ${run.dronesDown}/${d.drones} — SPACE TO FIRE`;
  if (run.phase === 'boss') return boss ? `WARDEN PHASE ${boss.phase}/3 — HULL ${Math.ceil(boss.hp)}` : d.goal;
  if (run.phase === 'landing') return `LAND ${d.landing === 'harbor' ? 'HARBOR STRIP' : 'SOLAIRE FIELD'} — GEAR DOWN, UNDER 150 KT`;
  return d.goal;
}
export function advanceMissionPhase(run) {
  if (run.phase === 'gates' && run.gateIndex >= run.gates.length) {
    run.phase = run.def.boss ? 'boss' : (run.def.drones > run.dronesDown ? 'drones' : (run.def.landing ? 'landing' : 'done'));
  } else if (run.phase === 'drones' && run.dronesDown >= run.def.drones) {
    run.phase = run.def.landing ? 'landing' : 'done';
  } else if (run.phase === 'boss' && run.bossDown) {
    run.phase = run.def.landing ? 'landing' : 'done';
  } else if (run.phase === 'landing' && run.landed) run.phase = 'done';
  return run.phase;
}
export const MODES = [
  { id: 'campaign', name: 'CAMPAIGN — 6 MISSIONS', detail: 'Takeoff to Warden finale, refit draft between sorties' },
  { id: 'lesson', name: 'FLIGHT LESSON', detail: 'Gentle rings, instructor calls, no enemies' },
  { id: 'cruise', name: 'FREE CRUISE', detail: 'The whole archipelago, weather fronts, no timer' },
  { id: 'combat', name: 'COMBAT SORTIE', detail: 'Drone waves over the capital, chain score attack' },
];
