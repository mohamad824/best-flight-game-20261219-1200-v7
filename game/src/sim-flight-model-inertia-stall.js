// Arcade flight model with real feel: rotational inertia on pitch, roll
// and yaw, control authority that fades with airspeed, angle-of-attack
// drag, and a stall with hysteresis (it bites, then lets go only once
// speed is honestly back). Pure sim: no DOM, no canvas.
import { clamp, wrapAngle } from './sim-seeded-weather-rng.js';

export const AIRCRAFT_ROSTER = [
  { id: 'kite', name: 'GLASS KITE', role: 'Trainer · forgiving', color: [1, 0.45, 0.08], accent: [0.05, 0.75, 0.95], speed: 0.82, agility: 0.9, hull: 100, fuel: 100 },
  { id: 'solaire', name: 'SOLAIRE GT', role: 'Tourer · balanced', color: [1, 0.78, 0.1], accent: [0.85, 0.1, 0.25], speed: 1, agility: 1, hull: 110, fuel: 115 },
  { id: 'harrier', name: 'CORAL HARRIER', role: 'Interceptor · fast', color: [0.95, 0.16, 0.3], accent: [1, 0.9, 0.2], speed: 1.22, agility: 1.12, hull: 92, fuel: 92 },
  { id: 'albatross', name: 'ALBATROSS CARGO', role: 'Freighter · sturdy', color: [0.1, 0.65, 0.9], accent: [1, 1, 1], speed: 0.88, agility: 0.78, hull: 150, fuel: 150 },
  { id: 'ember', name: 'EMBER DART', role: 'Racer · twitchy', color: [0.55, 0.1, 0.95], accent: [1, 0.55, 0.05], speed: 1.3, agility: 1.28, hull: 80, fuel: 84 },
  { id: 'warden', name: 'WARDEN KEEPER', role: 'Rescue · all-weather', color: [0.08, 0.8, 0.45], accent: [1, 0.85, 0.1], speed: 0.96, agility: 1.02, hull: 128, fuel: 128 },
];
export function createAircraft(spec, start) {
  return {
    spec, x: start.x, y: start.y, z: start.z,
    yaw: start.yaw || 0, pitch: start.pitch || 0, roll: 0,
    yawRate: 0, pitchRate: 0, rollRate: 0,
    speed: start.speed || 0, throttle: start.throttle || 0,
    gear: start.gear !== false, flaps: 0, brake: false,
    hull: spec.hull, maxHull: spec.hull, fuel: spec.fuel, maxFuel: spec.fuel,
    stalled: false, aoa: 0, gForce: 1, onGround: !!start.onGround,
    mods: { thrust: 1, armor: 1, tank: 1, grip: 1, cannon: 1, magnet: 1 },
    propAngle: 0, smoke: 0,
  };
}
export function forwardVector(ac) {
  const cp = Math.cos(ac.pitch);
  return { x: -Math.sin(ac.yaw) * cp, y: Math.sin(ac.pitch), z: -Math.cos(ac.yaw) * cp };
}
export function headingDegrees(ac) {
  return ((Math.atan2(-Math.sin(ac.yaw), -Math.cos(ac.yaw)) * 180 / Math.PI) + 360) % 360;
}
// input: {pitch -1..1 climb+, roll -1..1 right+, rudder, throttleDelta, brake}
export function stepFlight(ac, input, dt, env = {}) {
  const windX = env.windX || 0, windZ = env.windZ || 0, gust = env.gust || 0;
  ac.throttle = clamp(ac.throttle + (input.throttleDelta || 0) * dt * 0.55, 0, 1);
  if (input.throttleSet !== undefined) ac.throttle = clamp(input.throttleSet, 0, 1);
  const authority = clamp(ac.speed / 62, 0.12, 1.15) * ac.spec.agility * ac.mods.grip;
  const stallFactor = ac.stalled ? 0.35 : 1;
  // Rotational inertia: rates chase the stick, they do not snap to it.
  const chase = (rate, target, response) => rate + (target - rate) * Math.min(1, response * dt);
  ac.pitchRate = chase(ac.pitchRate, (input.pitch || 0) * 0.92 * authority * stallFactor, 3.4);
  ac.rollRate = chase(ac.rollRate, (input.roll || 0) * 2.15 * authority * stallFactor, 4.2);
  const coordinatedTurn = -Math.sin(ac.roll) * clamp(ac.speed / 95, 0, 1.25) * 0.62;
  ac.yawRate = chase(ac.yawRate, coordinatedTurn - (input.rudder || 0) * 0.34 * authority, 2.6);
  if (!ac.onGround || ac.speed > 34) {
    ac.pitch = clamp(ac.pitch + ac.pitchRate * dt, -1.25, 1.25);
    ac.roll = wrapAngle(ac.roll + ac.rollRate * dt);
    ac.yaw = wrapAngle(ac.yaw + ac.yawRate * dt);
  } else {
    ac.roll *= Math.max(0, 1 - dt * 6);
    ac.pitch = clamp(ac.pitch + ac.pitchRate * dt * clamp((ac.speed - 26) / 22, 0, 1), -0.06, 0.5);
    ac.yaw = wrapAngle(ac.yaw - (input.rudder || 0) * dt * clamp(ac.speed / 40, 0.15, 0.8));
  }
  // Self-levelling tendency when the stick is released: friendly, not fake.
  if (Math.abs(input.roll || 0) < 0.05 && !ac.stalled) ac.roll *= Math.max(0, 1 - dt * 0.55);
  ac.aoa = clamp(ac.pitchRate * 14 + Math.max(0, 0.32 - ac.speed / 210), -4, 24);
  // Stall with hysteresis: enter under 36 (or high AoA slow), exit over 50.
  if (!ac.onGround && !ac.stalled && (ac.speed < 36 || (ac.speed < 52 && ac.aoa > 17))) ac.stalled = true;
  if (ac.stalled && ac.speed > 52 && ac.aoa < 12) ac.stalled = false;
  if (ac.stalled) { ac.pitch = clamp(ac.pitch - dt * 0.85, -0.9, 1.25); ac.roll += Math.sin(env.time * 7) * dt * 0.5; }
  const maxSpeed = 168 * ac.spec.speed * ac.mods.thrust;
  const thrust = ac.throttle * 46 * ac.spec.speed * ac.mods.thrust;
  const drag = 0.0016 * ac.speed * ac.speed + (ac.gear ? 2.2 : 0) + ac.flaps * 3.4
    + Math.abs(Math.sin(ac.roll)) * 2.6 + (ac.stalled ? 9 : 0) + (input.brake ? 16 : 0);
  const gravityAlongPath = -Math.sin(ac.pitch) * 30;
  ac.speed = clamp(ac.speed + (thrust - drag + gravityAlongPath) * dt, 0, maxSpeed);
  const fwd = forwardVector(ac);
  const liftSink = ac.onGround ? 0 : (ac.stalled ? -17 : clamp((ac.speed - 44) * 0.055, -7, 3) + ac.flaps * 2.2);
  ac.x += (fwd.x * ac.speed + windX) * dt;
  ac.z += (fwd.z * ac.speed + windZ) * dt;
  ac.y += (fwd.y * ac.speed + liftSink + gust * Math.sin((env.time || 0) * 2.3 + ac.x * 0.01)) * dt;
  ac.gForce = 1 + ac.pitchRate * ac.speed * 0.012;
  ac.propAngle = (ac.propAngle + dt * (4 + ac.throttle * 46)) % (Math.PI * 2);
  return ac;
}
export function airspeedKnots(ac) { return Math.round(ac.speed * 1.94); }
export function altitudeFeet(ac) { return Math.max(0, Math.round(ac.y * 3.28)); }
