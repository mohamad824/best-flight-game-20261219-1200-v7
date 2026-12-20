// Between-mission refit draft: pick 1 of 3 from a pool of 16 named
// refits. Every refit changes a real flight, combat or survival number.
import { mulberry32 } from './sim-seeded-weather-rng.js';

export const REFIT_POOL = [
  { id: 'turbo', icon: '▲', name: 'TURBOCHARGER', detail: '+14% thrust & top speed', apply: (ac) => { ac.mods.thrust *= 1.14; } },
  { id: 'plating', icon: '⬢', name: 'CORAL PLATING', detail: '+30 hull, hits hurt less', apply: (ac) => { ac.maxHull += 30; ac.hull += 30; ac.mods.armor *= 0.82; } },
  { id: 'tank', icon: '◆', name: 'LONG-RANGE TANK', detail: '+45% fuel capacity', apply: (ac) => { ac.maxFuel *= 1.45; ac.fuel = ac.maxFuel; } },
  { id: 'grip', icon: '✦', name: 'VORTEX WINGLETS', detail: '+18% control authority', apply: (ac) => { ac.mods.grip *= 1.18; } },
  { id: 'cannon', icon: '✚', name: 'TWIN CANNONS', detail: 'Cannon damage ×2', apply: (ac) => { ac.mods.cannon *= 2; } },
  { id: 'magnet', icon: '◎', name: 'RING MAGNET', detail: 'Rings count from 35% farther', apply: (ac) => { ac.mods.magnet *= 1.35; } },
  { id: 'patch', icon: '♥', name: 'FIELD PATCH CREW', detail: 'Repair 55 hull now', apply: (ac) => { ac.hull = Math.min(ac.maxHull, ac.hull + 55); } },
  { id: 'refuel', icon: '⛽', name: 'HARBOR REFUEL', detail: 'Full tanks + 20 reserve', apply: (ac) => { ac.maxFuel += 20; ac.fuel = ac.maxFuel; } },
  { id: 'flaps', icon: '≋', name: 'BARN-DOOR FLAPS', detail: 'Slower, safer landings', apply: (ac) => { ac.mods.grip *= 1.08; ac.mods.thrust *= 1.04; } },
  { id: 'gyro', icon: '⟳', name: 'GYRO STABILISER', detail: 'Gusts and stall bite softer', apply: (ac) => { ac.mods.grip *= 1.12; } },
  { id: 'scope', icon: '⌖', name: 'LOCK-ON SCOPE', detail: 'Cannon homes harder', apply: (ac) => { ac.mods.cannon *= 1.5; } },
  { id: 'sails', icon: '☀', name: 'SOLAR SAILS', detail: 'Fuel sips 30% slower', apply: (ac) => { ac.mods.tank *= 1.4; } },
  { id: 'ram', icon: '⚡', name: 'STORM RAM INTAKE', detail: '+10% thrust in weather', apply: (ac) => { ac.mods.thrust *= 1.1; } },
  { id: 'keel', icon: '⚓', name: 'RESCUE KEEL', detail: 'Hard landings forgive +25', apply: (ac) => { ac.mods.armor *= 0.88; ac.maxHull += 12; } },
  { id: 'beacon', icon: '✉', name: 'ATC BEACON', detail: 'Autopilot trims tighter', apply: (ac) => { ac.mods.grip *= 1.06; ac.mods.magnet *= 1.15; } },
  { id: 'ace', icon: '★', name: 'ACE TRIM', detail: 'Everything +6%', apply: (ac) => { ac.mods.thrust *= 1.06; ac.mods.grip *= 1.06; ac.mods.cannon *= 1.25; } },
];
export function draftChoices(seed, ownedIds) {
  const rng = mulberry32(seed);
  const pool = REFIT_POOL.filter((r) => !ownedIds.includes(r.id) || ['patch', 'refuel'].includes(r.id));
  const choices = [];
  while (choices.length < 3 && pool.length) {
    const i = Math.floor(rng() * pool.length);
    choices.push(pool.splice(i, 1)[0]);
  }
  return choices;
}
export function applyRefit(ac, refit, owned) {
  refit.apply(ac);
  owned.push(refit.id);
  return refit;
}
