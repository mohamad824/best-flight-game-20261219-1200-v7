// Explicit WIN / LOSE contract, stated on the title screen and judged
// at the end with an S/A/B/C/D grade from score, hull, chain and time.
export const WIN_TEXT = 'WIN: fly all 6 missions, break the Tempest Warden, land home';
export const LOSE_TEXT = 'LOSE: hull reaches 0, tanks run dry, or the mission clock expires';
export function gradeRun(stats) {
  const hullFrac = stats.maxHull ? stats.hull / stats.maxHull : 0;
  const points = stats.score / 1500 + hullFrac * 34 + stats.bestChain * 3.2
    + stats.rings * 1.1 + stats.dronesDown * 2.4 + stats.landings * 6 - stats.elapsed * 0.012;
  const grade = points >= 150 ? 'S' : points >= 118 ? 'A' : points >= 86 ? 'B' : points >= 54 ? 'C' : 'D';
  return { grade, points: Math.round(points),
    title: { S: 'ACE OF THE SOLAIRE COAST', A: 'MASTER OF THE TRADE WINDS', B: 'STEADY SKY CAPTAIN',
      C: 'HOME BY LANTERN LIGHT', D: 'ALIVE, AND THAT COUNTS' }[grade] };
}
export function loseReason(state) {
  if (state.aircraft.hull <= 0) return 'HULL LOST — the Glass Kite went down over the archipelago';
  if (state.aircraft.fuel <= 0 && state.aircraft.onGround) return 'TANKS DRY — ditched short of a runway';
  if (state.mission && state.mission.elapsed > state.mission.def.timeLimit) return 'MISSION CLOCK EXPIRED — the front closed in';
  return null;
}
export function runStats(state) {
  return { score: state.board.score, bestChain: state.board.bestChain, rings: state.board.rings,
    dronesDown: state.board.dronesDown, landings: state.board.landings,
    hull: Math.max(0, Math.round(state.aircraft.hull)), maxHull: state.aircraft.maxHull,
    fuel: Math.max(0, Math.round(state.aircraft.fuel)), elapsed: Math.round(state.totalTime),
    missions: state.missionIndex + (state.screen === 'victory' ? 1 : 0), refits: state.ownedRefits.length };
}
