// Deterministic demo states for screenshots (?shot=cover|title|draft|
// victory) and headless playtests (?playtest=win|lose). These stage the
// real game state — same sim, same renderer, no mockups or overlays.
import { spawnDrones } from './sim-drones-combat-lockon.js';
import { draftChoices, applyRefit, REFIT_POOL } from './sim-draft-refits-16.js';
import { award, penaltyPopup } from './sim-chain-score-popups.js';
import { toggleAutopilot } from './sim-autopilot-route-assist.js';

export function stageShot(name, api) {
  const s = api.state;
  s.frozen = true; s.shotName = name; s.time = 12.34;
  if (name === 'title') {
    s.rosterIndex = 1; s.modeIndex = 0; s.screen = 'title';
    api.parkAircraft(); api.setWeather('golden', true);
    s.aircraft.yaw = 0.35;
  } else if (name === 'cover') {
    // Climax frame: Warden finale, hero plane huge and banking in the
    // centre, boss + rings + capital coast ahead, giant HUD at edges.
    api.newCampaign();
    api.startMission(5, true);
    const ac = s.aircraft;
    Object.assign(ac, { x: 230, y: 435, z: 470, yaw: -0.36, pitch: 0.06, roll: -0.38,
      speed: 132, throttle: 0.86, gear: false, hull: 88, fuel: 74 });
    s.mission.gates.forEach((g) => { g.done = true; });
    // One golden ring hangs ahead as the route marker into the arena.
    Object.assign(s.mission.gates[0], { x: 430, y: 480, z: 20, r: 105, done: false, label: 'ARENA' });
    s.mission.gateIndex = s.mission.gates.length; s.mission.phase = 'boss';
    s.boss.x = 525; s.boss.y = 518; s.boss.z = -135; s.boss.yaw = 2.8;
    s.boss.hp = 21; s.boss.phase = 2; s.boss.shield = 1;
    s.drones = spawnDrones(3, { x: 520, y: 500, z: -160 }, 777);
    s.drones[0].x = 90; s.drones[0].y = 465; s.drones[0].z = 40; s.drones[0].yaw = 2.6;
    s.drones[1].x = 820; s.drones[1].y = 560; s.drones[1].z = -60; s.drones[1].yaw = -2.4;
    s.drones[2].x = 350; s.drones[2].y = 590; s.drones[2].z = -190; s.drones[2].yaw = 3.0;
    s.board.score = 184250; s.board.chain = 9; s.board.bestChain = 11; s.board.chainTimer = 7;
    s.board.rings = 27; s.board.dronesDown = 12; s.board.landings = 2;
    s.ownedRefits = ['turbo', 'plating', 'cannon', 'magnet'];
    s.lockTarget = s.boss;
    if (!s.autopilot.engaged) toggleAutopilot(s.autopilot);
    s.autopilot.eta = 6; s.autopilot.mode = 'ROUTE ASSIST';
    api.setWeather('golden', true);
    award(s.board, 450, 'WARDEN HIT', { x: 260, y: 470, z: 60 });
    s.atcLine = 'WARDEN PHASE 2: SHIELDED SPIRAL'; s.atcTimer = 9;
    s.screen = 'flying';
  } else if (name === 'draft') {
    api.newCampaign();
    api.startMission(2, true);
    const ac = s.aircraft;
    Object.assign(ac, { x: -900, y: 360, z: -1250, yaw: 2.5, pitch: 0.04, roll: 0.3,
      speed: 104, throttle: 0.7, gear: false, hull: 96, fuel: 82 });
    s.board.score = 96400; s.board.chain = 6; s.board.bestChain = 8; s.board.rings = 16;
    s.ownedRefits = ['turbo', 'magnet', 'patch'];
    for (const id of s.ownedRefits) REFIT_POOL.find((r) => r.id === id)?.apply(ac);
    s.draft = draftChoices(424242, s.ownedRefits);
    // Force a photogenic, varied hand: cannon, plating, tank.
    s.draft = ['cannon', 'plating', 'tank'].map((id) => REFIT_POOL.find((r) => r.id === id));
    s.missionIndex = 2;
    api.setWeather('trade', true);
    s.screen = 'draft';
  } else if (name === 'victory') {
    api.newCampaign();
    api.startMission(5, true);
    const ac = s.aircraft;
    Object.assign(ac, { x: 0, y: 17.4, z: 760, yaw: 0.3, pitch: 0, roll: 0,
      speed: 0, throttle: 0, gear: true, hull: 94, fuel: 61, onGround: true });
    s.board.score = 225500; s.board.chain = 8; s.board.bestChain = 12;
    s.board.rings = 28; s.board.dronesDown = 12; s.board.landings = 3;
    s.ownedRefits = ['turbo', 'plating', 'cannon', 'magnet', 'tank'];
    s.totalTime = 302; s.missionIndex = 5;
    api.setWeather('golden', true);
    s.screen = 'victory';
  }
  api.render();
  document.title = `SOLAIRE SHOT ${name} READY`;
}

export function runPlaytest(kind, api) {
  const s = api.state;
  const log = [];
  if (kind === 'win') {
    api.newCampaign();
    if (!s.autopilot.engaged) toggleAutopilot(s.autopilot);
    let guard = 0;
    while (s.screen !== 'victory' && s.screen !== 'lose' && guard < 60 * 60 * 14) {
      if (s.screen === 'draft') {
        const pick = s.draft[guard % 3];
        applyRefit(s.aircraft, pick, s.ownedRefits);
        log.push(`draft after mission ${s.missionIndex + 1}: ${pick.name} score=${s.board.score}`);
        api.startMission(s.missionIndex + 1);
        if (!s.autopilot.engaged) toggleAutopilot(s.autopilot);
      }
      s.autoFire = true; // hold the cannon trigger, as a player would
      api.step(1 / 30);
      guard++;
      if (guard % 1800 === 0 || (s.mission.phase === 'landing' && guard % 300 === 0)) log.push(`t=${Math.round(guard / 30)}s mission=${s.missionIndex + 1} phase=${s.mission.phase} gate=${s.mission.gateIndex} score=${s.board.score} hull=${Math.round(s.aircraft.hull)} fuel=${Math.round(s.aircraft.fuel)} spd=${Math.round(s.aircraft.speed)} yaw=${s.aircraft.yaw.toFixed(2)} roll=${s.aircraft.roll.toFixed(2)} pos=${Math.round(s.aircraft.x)},${Math.round(s.aircraft.y)},${Math.round(s.aircraft.z)} drones=${s.drones.filter((d) => d.alive).map((d) => `${d.name}@${Math.round(d.x)},${Math.round(d.y)},${Math.round(d.z)}`).join(' ')} boss=${s.boss ? Math.round(s.boss.hp) : '-'}`);
    }
    log.push(`RESULT screen=${s.screen} score=${s.board.score} rings=${s.board.rings} drones=${s.board.dronesDown} landings=${s.board.landings} hull=${Math.round(s.aircraft.hull)} simSeconds=${Math.round(guard / 30)} reason=${s.loseReason || '-'}`);
  } else if (kind === 'lose') {
    api.newCampaign();
    api.startMission(1, true);
    s.aircraft.hull = 6;
    Object.assign(s.aircraft, { x: -1380, y: 330, z: 420, pitch: -0.85, speed: 140, throttle: 1 });
    let guard = 0;
    while (s.screen !== 'lose' && guard < 60 * 30) { api.step(1 / 30); guard++; }
    log.push(`RESULT screen=${s.screen} reason=${s.loseReason} hull=${Math.round(s.aircraft.hull)} simSeconds=${Math.round(guard / 30)}`);
  }
  document.title = `PLAYTEST ${kind}: ${log[log.length - 1] || 'no result'}`;
  document.body.dataset.playtest = log.join('\n');
  console.log(log.join('\n'));
  api.render();
}
