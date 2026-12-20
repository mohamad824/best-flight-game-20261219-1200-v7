// Fuel, hull and failure states: a sortie is decisions. Running dry,
// cooking the engine at full throttle, or flying a smoking hull home
// are all readable on the HUD tools before they end the run.
import { clamp } from './sim-seeded-weather-rng.js';
import { groundAt, runwayAt } from './sim-procedural-archipelago.js';

export function createSystems() {
  return { engineHeat: 0, warning: '', warningTimer: 0, passengers: 0, cargo: '—', failure: null };
}
export function stepSystems(sys, ac, dt) {
  const burn = (0.13 + ac.throttle * ac.throttle * 0.62) / ac.mods.tank;
  if (!ac.onGround || ac.throttle > 0.05) ac.fuel = Math.max(0, ac.fuel - burn * dt);
  sys.engineHeat = clamp(sys.engineHeat + (ac.throttle > 0.92 ? dt * 0.05 : -dt * 0.09), 0, 1);
  if (sys.engineHeat > 0.85) { ac.hull -= dt * 1.6; sys.warning = 'ENGINE OVERHEAT — THROTTLE BACK'; }
  else if (ac.fuel <= 0) sys.warning = 'TANKS DRY — GLIDE TO A RUNWAY';
  else if (ac.fuel < ac.maxFuel * 0.18) sys.warning = 'LOW FUEL';
  else if (ac.stalled) sys.warning = 'STALL — NOSE DOWN, GAIN SPEED';
  else if (ac.hull < ac.maxHull * 0.3) sys.warning = 'HULL CRITICAL';
  else sys.warning = '';
  ac.smoke = ac.hull < ac.maxHull * 0.45 ? 1 - ac.hull / (ac.maxHull * 0.45) : 0;
  if (ac.fuel <= 0) ac.throttle = Math.max(0, ac.throttle - dt * 0.8);
  return sys;
}
export function damageAircraft(ac, amount) {
  const dealt = amount * ac.mods.armor;
  ac.hull = Math.max(0, ac.hull - dealt);
  return dealt;
}
// Returns a landing verdict when the aircraft meets the ground.
export function groundContact(ac) {
  const ground = groundAt(ac.x, ac.z);
  if (ac.y > ground + 3.2) { ac.onGround = false; return null; }
  const runway = runwayAt(ac.x, ac.z);
  const sinkRate = Math.sin(ac.pitch) * ac.speed;
  ac.y = ground + 3.2;
  if (!ac.onGround) {
    ac.onGround = true;
    if (runway && ac.gear && ac.speed < 98 && sinkRate > -30 && Math.abs(ac.roll) < 0.55) {
      return { kind: 'landing', runway, quality: ac.speed < 68 && sinkRate > -13 ? 'GREASED' : 'FIRM' };
    }
    if (ac.speed < 118 && sinkRate > -38 && Math.abs(ac.roll) < 0.8) return { kind: 'rough-landing', runway };
    return { kind: 'crash', runway, sinkRate };
  }
  if (ac.speed < 4) ac.pitch *= 0.9;
  return null;
}
