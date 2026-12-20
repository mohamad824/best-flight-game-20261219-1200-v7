// SOLAIRE COAST main loop: owns game state, screens (title / flying /
// draft / victory / lose), mission flow, combat resolution, camera that
// never fights the pilot, and the render order. Sim modules decide what
// happens; render modules only read state.
import { createRenderer, perspective, lookAt, multiply, modelMatrix, identity } from './render-webgl-core-shaders.js';
import { buildWorldMesh } from './render-3d-terrain-ocean-city.js';
import { buildAircraftMesh, buildDroneMesh } from './render-3d-hero-aircraft.js';
import { buildRingMesh, buildBossMesh, buildBoltsMesh, buildTrafficMesh } from './render-3d-rings-runway-boss.js';
import { buildSkyMesh, sunDirectionFor } from './render-3d-clouds-weather-particles.js';
import { drawHud } from './render-hud-giant-score-instruments.js';
import { drawMinimap, drawTools } from './render-minimap-route-tools.js';
import { drawPopups } from './render-popups-damage-score.js';
import { drawTitle } from './render-title-roster-modes.js';
import { drawDraft } from './render-draft-refit-cards.js';
import { drawVictory, drawLose } from './render-victory-lose-grade.js';
import { AIRCRAFT_ROSTER, createAircraft, stepFlight, forwardVector } from './sim-flight-model-inertia-stall.js';
import { MISSIONS, MODES, createMissionRun, currentTarget, advanceMissionPhase } from './sim-six-missions-takeoff-landing.js';
import { createAutopilot, toggleAutopilot, autopilotInput, pilotOverride } from './sim-autopilot-route-assist.js';
import { spawnDrones, stepDrones, lockOnTarget, fireCannon, stepBolts, boltHits } from './sim-drones-combat-lockon.js';
import { createBoss, stepBoss, damageBoss, BOSS_PHASES } from './sim-boss-tempest-warden-phases.js';
import { createScoreBoard, award, penaltyPopup, breakChain, stepScoreBoard } from './sim-chain-score-popups.js';
import { draftChoices, applyRefit } from './sim-draft-refits-16.js';
import { createSystems, stepSystems, damageAircraft, groundContact } from './sim-fuel-hull-failures.js';
import { createWeather, setWeather, stepWeather, sampleWeather } from './sim-weather-fronts-dynamic.js';
import { createTraffic, stepTraffic } from './sim-traffic-boats-birds.js';
import { loseReason } from './sim-win-lose-grade.js';
import { createInput } from './input-keyboard-mouse-gamepad.js';
import { createAudio } from './audio-engine-wind-music.js';
import { clamp, dist3 } from './sim-seeded-weather-rng.js';
import { groundAt, runwayAt } from './sim-procedural-archipelago.js';
import { stageShot, runPlaytest } from './shots-demo-states.js';

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const hud = hudCanvas.getContext('2d');
const renderer = createRenderer(glCanvas);
const worldMesh = buildWorldMesh();
const input = createInput(hudCanvas);
const audio = createAudio();
addEventListener('pointerdown', () => audio.unlock(), { once: true });
addEventListener('keydown', () => audio.unlock(), { once: true });

const state = {
  screen: 'title', rosterIndex: 1, modeIndex: 0, mode: 'campaign',
  missionIndex: 0, mission: createMissionRun(0), aircraft: null,
  board: createScoreBoard(), drones: [], boss: null, bolts: [],
  weather: createWeather('golden'), weatherNow: null, autopilot: createAutopilot(),
  systems: createSystems(), traffic: createTraffic(), ownedRefits: [], draft: [],
  input: { pitch: 0, roll: 0, rudder: 0, throttleDelta: 0, fire: false, brake: false },
  lockTarget: null, atcLine: '', atcTimer: 0, paused: false, cameraMode: 0,
  time: 0, totalTime: 0, fireCooldown: 0, shake: 0, frozen: false, shotName: null,
  loseReason: '', cam: { x: -260, y: 190, z: 1250, yaw: 0.4, pitch: -0.08, fov: 62 },
  camPos: [-260, 190, 1250], tookOff: false, alarmTimer: 0,
};
state.weatherNow = sampleWeather(state.weather);
function parkAircraft() {
  const spec = AIRCRAFT_ROSTER[state.rosterIndex];
  state.aircraft = createAircraft(spec, { x: 0, y: 17.4, z: 980, yaw: 0.12, speed: 0, onGround: true });
}
parkAircraft();

function atc(line) { state.atcLine = line; state.atcTimer = 6; audio.atc(); }
function startMission(index, freshAircraft = false) {
  state.missionIndex = index;
  state.mission = createMissionRun(index);
  const def = state.mission.def;
  if (freshAircraft || !state.aircraft) {
    state.aircraft = createAircraft(AIRCRAFT_ROSTER[state.rosterIndex], def.start);
  } else {
    const keep = state.aircraft;
    const fresh = createAircraft(keep.spec, def.start);
    fresh.hull = keep.hull; fresh.maxHull = keep.maxHull;
    fresh.fuel = keep.fuel; fresh.maxFuel = keep.maxFuel; fresh.mods = keep.mods;
    state.aircraft = fresh;
  }
  state.drones = def.drones ? spawnDrones(def.drones, def.gates[def.gates.length - 1], 1000 + index * 777) : [];
  state.boss = def.boss ? createBoss() : null;
  state.bolts = []; state.tookOff = !def.start.onGround; state.paused = false;
  state.approachAligned = false;
  setWeather(state.weather, def.weather, state.frozen);
  state.weatherNow = sampleWeather(state.weather);
  state.screen = 'flying';
  atc(`SOLAIRE TOWER: ${def.name} — ${def.goal}`);
  snapCamera();
}
function newCampaign() {
  state.board = createScoreBoard(); state.ownedRefits = []; state.totalTime = 0;
  state.autopilot = createAutopilot(); state.systems = createSystems();
  state.mode = MODES[state.modeIndex].id;
  const first = state.mode === 'combat' ? 3 : state.mode === 'cruise' ? 1 : 0;
  startMission(first, true);
  if (state.mode === 'lesson') { state.drones = []; atc('INSTRUCTOR: gentle rings ahead — T for autopilot any time'); }
  if (state.mode === 'cruise') atc('FREE CRUISE: the archipelago is yours, no clock');
}
function completeMission() {
  const ac = state.aircraft;
  award(state.board, 900, 'MISSION COMPLETE', ac);
  ac.fuel = Math.min(ac.maxFuel, ac.fuel + 58); // ground crew between sorties
  ac.hull = Math.min(ac.maxHull, ac.hull + 18);
  audio.draft();
  if (state.mode !== 'campaign' || state.missionIndex >= 5) {
    state.screen = 'victory'; audio.victory();
    setWeather(state.weather, 'golden');
  } else {
    state.draft = draftChoices(6000 + state.missionIndex * 131 + state.board.score, state.ownedRefits);
    state.screen = 'draft';
  }
}
function lose(reason) {
  state.loseReason = reason; state.screen = 'lose'; audio.splash();
}
function autopilotTarget() {
  const t = currentTarget(state.mission, state.boss);
  if (t && state.mission.phase === 'landing') {
    // Fly a proper final: line up south of the threshold, ride a glide
    // slope down to the touchdown zone, go around if we overfly it.
    const ac = state.aircraft;
    const range = Math.hypot(t.x - ac.x, t.z - ac.z);
    const finalPoint = { x: t.x, y: t.y + 135, z: t.z + 640, r: 110, label: 'FINAL' };
    if (ac.z < t.z - 180 && !ac.onGround) state.approachAligned = false; // go around
    if (!state.approachAligned) {
      const toFinal = Math.hypot(finalPoint.x - ac.x, finalPoint.z - ac.z);
      if (toFinal < 230 && Math.abs(ac.yaw) < 0.65) state.approachAligned = true;
      else return finalPoint;
    }
    return { ...t, y: t.y - 9 + clamp(range * 0.075, 0, 90) };
  }
  if (t) return t;
  const alive = state.drones.filter((d) => d.alive)
    .sort((a, b) => dist3(a, state.aircraft) - dist3(b, state.aircraft))[0];
  if (!alive) return null;
  // Lead the drone: aim where it will be, not where it is.
  const lead = clamp(dist3(alive, state.aircraft) / 260, 0, 2.2);
  return { x: alive.x - Math.sin(alive.yaw) * alive.speed * lead,
    y: Math.min(alive.y, state.aircraft.y + 30),
    z: alive.z - Math.cos(alive.yaw) * alive.speed * lead, r: 90, label: alive.name };
}

function step(dt) {
  state.time += dt;
  state.traffic = stepTraffic(state.traffic, dt, state.time);
  if (state.screen !== 'flying' || state.paused) {
    state.weatherNow = stepWeather(state.weather, dt, state.time, false);
    return;
  }
  state.totalTime += dt;
  state.mission.elapsed += dt;
  state.atcTimer = Math.max(0, state.atcTimer - dt);
  state.weatherNow = stepWeather(state.weather, dt, state.time, state.mode === 'cruise');
  const ac = state.aircraft;
  const manual = input.sample(dt);
  state.input = manual;
  if (pilotOverride(state.autopilot, manual)) atc('AUTOPILOT OFF — you have the aircraft');
  const target = autopilotTarget();
  const auto = autopilotInput(state.autopilot, ac, target, dt);
  const controls = auto ? { ...auto, fire: manual.fire || !!state.autoFire } : manual;
  if (auto && state.mission.phase === 'landing') { ac.gear = true; ac.flaps = Math.max(ac.flaps, 0.6); }
  stepFlight(ac, controls, dt, { windX: state.weatherNow.windX, windZ: state.weatherNow.windZ,
    gust: state.weatherNow.gust, time: state.time });
  // Ground contact: landings, rough arrivals and crashes read as such.
  state.contactTimer = Math.max(0, (state.contactTimer || 0) - dt);
  const contact = state.contactTimer > 0 ? (groundContact(ac), null) : groundContact(ac);
  if (contact) state.contactTimer = 1.6;
  if (!state.tookOff && !ac.onGround && ac.speed > 40) {
    state.tookOff = true; award(state.board, 300, 'AIRBORNE!', ac); atc('TOWER: airborne, climb approved');
  }
  if (contact) {
    if (contact.kind === 'landing' || contact.kind === 'rough-landing') {
      if (contact.kind === 'rough-landing') {
        damageAircraft(ac, 8); breakChain(state.board, ac); state.shake = 0.7;
        penaltyPopup(state.board, 'ROUGH LANDING −8 HULL', ac); audio.hit();
        if (state.mission.phase === 'landing' && contact.runway && contact.runway.id === state.mission.def.landing) {
          state.mission.landed = true; advanceMissionPhase(state.mission);
        }
      } else {
        award(state.board, contact.quality === 'GREASED' ? 650 : 420, `${contact.quality} LANDING`, ac);
        state.board.landings++; audio.ring();
      }
      if (state.mission.phase === 'landing' && contact.runway && contact.runway.id === state.mission.def.landing) {
        state.mission.landed = true; advanceMissionPhase(state.mission);
      }
    } else if (contact.kind === 'crash' && ac.speed > 26) {
      damageAircraft(ac, 34); breakChain(state.board, ac); state.shake = 1.2;
      penaltyPopup(state.board, 'CRASH −34 HULL', ac); audio.hit();
      ac.speed *= 0.32; ac.pitch = Math.max(ac.pitch, -0.05);
    }
  }
  // Touchdown zone: gear down, slow, low over the correct runway = landed.
  if (state.mission.phase === 'landing' && ac.gear && ac.speed < 90) {
    const strip = runwayAt(ac.x, ac.z);
    if (strip && strip.id === state.mission.def.landing && ac.y < groundAt(ac.x, ac.z) + 26) {
      state.board.landings++;
      award(state.board, ac.speed < 66 ? 650 : 420, ac.speed < 66 ? 'GREASED LANDING' : 'FIRM LANDING', ac);
      audio.ring(); state.mission.landed = true; advanceMissionPhase(state.mission);
    }
  }
  if (ac.onGround && state.mission.phase === 'landing' && ac.speed < 5) {
    const t = currentTarget(state.mission, state.boss);
    if (t && Math.hypot(ac.x - t.x, ac.z - t.z) < 340) { state.mission.landed = true; advanceMissionPhase(state.mission); }
  }
  // Gates.
  if (state.mission.phase === 'gates') {
    const gate = state.mission.gates[state.mission.gateIndex];
    if (gate && dist3(ac, gate) < gate.r * ac.mods.magnet) {
      gate.done = true; state.mission.gateIndex++; state.board.rings++;
      award(state.board, 250, `${gate.label} RING`, gate); audio.ring();
      atc(`RING ${state.mission.gateIndex}/${state.mission.gates.length} — chain ×${state.board.chain}`);
      advanceMissionPhase(state.mission);
      if (state.mission.phase === 'boss') atc('WARDEN AHEAD — break all three phases!');
      if (state.mission.phase === 'landing') atc('FINAL APPROACH — gear down, under 150 kt');
    }
  }
  // Combat.
  state.lockTarget = lockOnTarget(state.drones, ac)
    || (state.boss && state.boss.alive && state.mission.phase === 'boss' && dist3(ac, state.boss) < 1250 ? state.boss : null);
  state.fireCooldown -= dt;
  if (controls.fire && state.fireCooldown <= 0 && !ac.onGround) {
    state.fireCooldown = 0.16;
    fireCannon(ac, state.lockTarget, state.bolts); audio.fire();
  }
  stepDrones(state.drones, ac, dt, state.time, state.bolts);
  if (state.boss) stepBoss(state.boss, ac, dt, state.time, state.bolts);
  state.bolts = stepBolts(state.bolts, dt);
  for (const ev of boltHits(state.bolts, state.drones, state.boss, ac)) {
    if (ev.kind === 'drone-hit') award(state.board, 60, `HIT ${ev.drone.name}`, ev.drone);
    if (ev.kind === 'drone-down') {
      state.board.dronesDown++; state.mission.dronesDown++;
      award(state.board, 450, `${ev.drone.name} SPLASHED`, ev.drone); audio.splash();
      advanceMissionPhase(state.mission);
    }
    if (ev.kind === 'boss-hit') {
      const res = damageBoss(state.boss, ev.damage);
      award(state.board, 70, 'WARDEN HIT', state.boss);
      if (res.phaseChanged) {
        award(state.board, 800, `PHASE ${res.phase} BROKEN`, state.boss);
        atc(`WARDEN PHASE ${res.phase}: ${BOSS_PHASES[res.phase - 1].name} — ${BOSS_PHASES[res.phase - 1].detail}`);
        setWeather(state.weather, res.phase === 3 ? 'storm' : 'squall');
      }
      if (res.died) {
        state.mission.bossDown = true;
        award(state.board, 3000, 'TEMPEST WARDEN DOWN!', state.boss); audio.splash();
        setWeather(state.weather, 'golden');
        advanceMissionPhase(state.mission);
        atc('TOWER: the tempest is broken — bring her home to Solaire Field');
      }
    }
    if (ev.kind === 'player-hit') {
      const dealt = damageAircraft(ac, ev.damage);
      breakChain(state.board, ac); state.shake = Math.max(state.shake, 0.55);
      penaltyPopup(state.board, `−${Math.round(dealt)} HULL`, ac); audio.hit();
    }
  }
  stepSystems(state.systems, ac, dt);
  stepScoreBoard(state.board, dt);
  if (state.systems.warning) {
    state.alarmTimer -= dt;
    if (state.alarmTimer <= 0) { state.alarmTimer = 1.1; audio.alarm(); }
  }
  state.shake = Math.max(0, state.shake - dt * 1.8);
  audio.update(ac, true, dt);
  const reason = state.mode === 'cruise' && ac.hull > 0 ? null : loseReason(state);
  if (reason) { lose(reason); return; }
  if (state.mission.phase === 'done') completeMission();
}

function handlePresses() {
  for (const code of input.takePressed()) {
    audio.unlock();
    if (code === 'KeyM') { atc(audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON'); continue; }
    if (state.screen === 'title') {
      if (code === 'ArrowLeft' || code === 'KeyA') { state.rosterIndex = (state.rosterIndex + 5) % 6; parkAircraft(); }
      if (code === 'ArrowRight' || code === 'KeyD') { state.rosterIndex = (state.rosterIndex + 1) % 6; parkAircraft(); }
      if (code === 'ArrowUp' || code === 'KeyW') state.modeIndex = (state.modeIndex + 3) % 4;
      if (code === 'ArrowDown' || code === 'KeyS') state.modeIndex = (state.modeIndex + 1) % 4;
      if (code === 'Enter' || code === 'Space') newCampaign();
    } else if (state.screen === 'flying') {
      if (code === 'KeyT') atc(toggleAutopilot(state.autopilot) ? 'AUTOPILOT ROUTE ASSIST ENGAGED' : 'AUTOPILOT OFF');
      if (code === 'KeyG' && !state.aircraft.onGround) { state.aircraft.gear = !state.aircraft.gear; atc(`GEAR ${state.aircraft.gear ? 'DOWN' : 'UP'}`); }
      if (code === 'KeyF') { state.aircraft.flaps = state.aircraft.flaps >= 1 ? 0 : state.aircraft.flaps + 0.5; atc(`FLAPS ${Math.round(state.aircraft.flaps * 100)}%`); }
      if (code === 'KeyC') { state.cameraMode = (state.cameraMode + 1) % 3; atc(['CHASE CAM', 'COCKPIT CAM', 'ORBIT CAM'][state.cameraMode]); }
      if (code === 'KeyP' || code === 'Escape') state.paused = !state.paused;
      if (code === 'KeyR' && state.paused) newCampaign();
    } else if (state.screen === 'draft') {
      const pick = ['Digit1', 'Digit2', 'Digit3'].indexOf(code);
      if (pick >= 0 && state.draft[pick]) {
        applyRefit(state.aircraft, state.draft[pick], state.ownedRefits);
        startMission(state.missionIndex + 1);
        atc(`REFIT FITTED: ${state.draft[pick].name}`);
      }
    } else if (state.screen === 'victory') {
      if (code === 'Enter' || code === 'KeyR') { state.screen = 'title'; parkAircraft(); }
    } else if (state.screen === 'lose') {
      if (code === 'KeyR' || code === 'Enter') newCampaign();
    }
  }
}

function snapCamera() {
  const ac = state.aircraft, f = forwardVector(ac);
  state.camPos = [ac.x - f.x * 74, ac.y + 24, ac.z - f.z * 74];
}
function updateCamera(dt) {
  const ac = state.aircraft;
  let desired, look;
  if (state.screen === 'title' || state.screen === 'victory' || state.screen === 'lose') {
    const a = state.frozen ? 0.62 : state.time * 0.07 + 0.62;
    desired = [ac.x + Math.sin(a) * 118, ac.y + 42, ac.z + Math.cos(a) * 118];
    look = [ac.x, ac.y + 8, ac.z - 160];
  } else if (state.cameraMode === 1) {
    const f = forwardVector(ac);
    desired = [ac.x + f.x * 6, ac.y + 5.5, ac.z + f.z * 6];
    look = [ac.x + f.x * 300, ac.y + 5 + f.y * 300, ac.z + f.z * 300];
    state.camPos = desired;
  } else if (state.cameraMode === 2) {
    const a = state.time * 0.16;
    desired = [ac.x + Math.sin(a) * 130, ac.y + 44, ac.z + Math.cos(a) * 130];
    look = [ac.x, ac.y + 4, ac.z];
  } else {
    const f = forwardVector(ac);
    const dist = state.shotName === 'cover' ? 58 : 76;
    desired = [ac.x - f.x * dist + Math.sin(ac.yaw) * 0, ac.y + 23 - f.y * 30, ac.z - f.z * dist];
    look = [ac.x + f.x * 190, ac.y + 6 + f.y * 120, ac.z + f.z * 190];
  }
  if (state.cameraMode !== 1 || state.screen !== 'flying') {
    const k = state.frozen ? 1 : Math.min(1, dt * 3.2);
    state.camPos = state.camPos.map((v, i) => v + (desired[i] - v) * k);
  }
  const shakeAmp = state.shake * 2.4;
  const eye = [state.camPos[0] + Math.sin(state.time * 47) * shakeAmp,
    state.camPos[1] + Math.cos(state.time * 53) * shakeAmp, state.camPos[2]];
  state.cam = { x: eye[0], y: eye[1], z: eye[2],
    yaw: Math.atan2(-(look[0] - eye[0]), -(look[2] - eye[2])),
    pitch: Math.atan2(look[1] - eye[1], Math.hypot(look[0] - eye[0], look[2] - eye[2])),
    fov: 62 + clamp(state.aircraft.speed - 110, 0, 60) * 0.09 };
  return { eye, look };
}

function render() {
  const W = innerWidth, H = innerHeight;
  const dpr = Math.min(1.6, devicePixelRatio || 1);
  for (const c of [glCanvas, hudCanvas]) {
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    }
  }
  const { eye, look } = updateCamera(1 / 60);
  const wx = state.weatherNow;
  const sunDir = sunDirectionFor(wx, state.time);
  const env = { sunDir, sun: wx.sun, sky: wx.sky, horizon: wx.horizon, cam: eye,
    fog: wx.fog, time: state.time, flash: wx.lightning || 0 };
  const viewProj = multiply(perspective(state.cam.fov, W / H, 1.5, 14000),
    lookAt(eye, look, [Math.sin(state.aircraft.roll) * -0.24, 1, 0]));
  renderer.clear(wx.sky, wx.horizon);
  renderer.draw(buildSkyMesh({ ...wx, sunDir }, state.time, eye), identity(), viewProj, env);
  renderer.draw(worldMesh, identity(), viewProj, env);
  if (state.screen !== 'title') {
    state.mission.gates.forEach((gate, i) => {
      if (gate.done && state.mission.phase !== 'gates') return;
      const next = (state.mission.phase === 'gates' && i === state.mission.gateIndex) || gate.label === 'ARENA';
      const yaw = Math.atan2(-(gate.x - state.aircraft.x), -(gate.z - state.aircraft.z)) + Math.PI / 2;
      renderer.draw(buildRingMesh(gate, next, state.time),
        modelMatrix(gate.x, gate.y, gate.z, yaw + Math.PI / 2), viewProj, env);
    });
  }
  for (const d of state.drones) if (d.alive)
    renderer.draw(buildDroneMesh(d, state.time), modelMatrix(d.x, d.y, d.z, d.yaw, 0, d.bank * 0.7), viewProj, env);
  if (state.boss && state.boss.alive)
    renderer.draw(buildBossMesh(state.boss, state.time),
      modelMatrix(state.boss.x, state.boss.y, state.boss.z, state.boss.yaw), viewProj, env);
  renderer.draw(buildTrafficMesh(state.traffic, state.time), identity(), viewProj, env);
  const rival = state.traffic.rival;
  renderer.draw(buildAircraftMesh({ spec: AIRCRAFT_ROSTER[4], gear: false, flaps: 0, propAngle: state.time * 30, smoke: 0 }, {}, state.time),
    modelMatrix(rival.x, rival.y, rival.z, rival.yaw, 0, 0.42, 0.9), viewProj, env);
  if (state.bolts.length) renderer.draw(buildBoltsMesh(state.bolts), identity(), viewProj, env);
  const ac = state.aircraft;
  if (!(state.screen === 'flying' && state.cameraMode === 1))
    renderer.draw(buildAircraftMesh(ac, state.input, state.time),
      modelMatrix(ac.x, ac.y, ac.z, ac.yaw, ac.pitch, ac.roll, state.shotName === 'cover' ? 1.22 : 1.08), viewProj, env);
  // 2D HUD layer.
  hud.setTransform(dpr, 0, 0, dpr, 0, 0);
  hud.clearRect(0, 0, W, H);
  if (state.screen === 'flying') {
    drawPopups(hud, state, state.cam, W, H);
    drawHud(hud, state, W, H);
    drawMinimap(hud, state, W, H);
    drawTools(hud, state, W, H);
  } else if (state.screen === 'title') drawTitle(hud, state, W, H);
  else if (state.screen === 'draft') drawDraft(hud, state, W, H);
  else if (state.screen === 'victory') drawVictory(hud, state, W, H);
  else if (state.screen === 'lose') drawLose(hud, state, W, H);
}

const api = { state, startMission, newCampaign, step, render, parkAircraft, atc,
  setWeather: (id, instant) => { setWeather(state.weather, id, instant); state.weatherNow = sampleWeather(state.weather); } };
window.__SOLAIRE__ = api;
const params = new URLSearchParams(location.search);
if (params.get('shot')) stageShot(params.get('shot'), api);
if (params.get('playtest')) runPlaytest(params.get('playtest'), api);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  handlePresses();
  if (!state.frozen) step(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
