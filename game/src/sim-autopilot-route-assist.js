// Autopilot route assist (T / gamepad Y): banks toward the next gate,
// holds a safe altitude band, trims throttle for the leg, and hands the
// aircraft straight back the moment the pilot touches the stick.
import { clamp, wrapAngle } from './sim-seeded-weather-rng.js';

export function createAutopilot() {
  return { engaged: false, mode: 'OFF', eta: 0, headingError: 0, verticalError: 0, targetLabel: '—' };
}
export function toggleAutopilot(ap) {
  ap.engaged = !ap.engaged;
  ap.mode = ap.engaged ? 'ROUTE ASSIST' : 'OFF';
  return ap.engaged;
}
export function autopilotInput(ap, ac, target, dt) {
  if (!ap.engaged || !target) return null;
  const dx = target.x - ac.x, dz = target.z - ac.z, dy = target.y - ac.y;
  const range = Math.hypot(dx, dz);
  const desiredYaw = Math.atan2(-dx, -dz);
  const yawError = wrapAngle(desiredYaw - ac.yaw);
  ap.headingError = Math.round(yawError * 180 / Math.PI);
  ap.verticalError = Math.round(dy);
  ap.eta = ac.speed > 8 ? Math.round(Math.hypot(range, dy) / ac.speed) : 0;
  ap.targetLabel = target.label || 'GATE';
  ap.mode = target.label === 'RUNWAY' ? 'APPROACH ASSIST' : 'ROUTE ASSIST';
  // Bank into the turn (right bank decreases yaw in this frame): command
  // a target bank angle, never a continuous roll. Pitch for altitude.
  const desiredBank = clamp(-yawError * 0.95, -0.98, 0.98);
  const roll = clamp((desiredBank - ac.roll) * 1.9, -1, 1);
  const landing = target.label === 'RUNWAY' || target.label === 'FINAL';
  // Command a vertical rate toward the target altitude, then solve for
  // the pitch that delivers it at current speed (lift included).
  const wantRate = clamp(dy * (landing ? 0.3 : 0.16), landing ? -16 : -22, 20);
  const desiredPitch = clamp(Math.asin(clamp((wantRate - 1.5) / Math.max(38, ac.speed), -0.55, 0.45)),
    landing ? -0.5 : -0.42, landing ? 0.3 : 0.42);
  const pitch = clamp((desiredPitch - ac.pitch) * (landing ? 3.6 : 2.6), -1, 1);
  const dogfight = /-\d$/.test(target.label || '');
  const wantSpeed = landing ? 58 : dogfight ? 79 : (range < 420 ? 88 : 118);
  const throttleSet = clamp(0.34 + (wantSpeed - ac.speed) * 0.014 + Math.max(0, dy) * 0.0006, 0, 1);
  return { pitch, roll, rudder: clamp(-yawError * 0.5, -0.6, 0.6), throttleSet, brake: false, autopilot: true, dt };
}
export function pilotOverride(ap, manual) {
  if (!ap.engaged) return false;
  if (Math.abs(manual.pitch) > 0.42 || Math.abs(manual.roll) > 0.42) {
    ap.engaged = false; ap.mode = 'PILOT OVERRIDE';
    return true;
  }
  return false;
}
