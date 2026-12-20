// Pirate drones with named callsigns, lock-on, tracer fire and bolts
// that genuinely threaten the hull. Combat rewards throttle discipline:
// slow and straight is an easy target.
import { clamp, dist3, mulberry32 } from './sim-seeded-weather-rng.js';

const CALLSIGNS = ['KESTREL', 'VIPER', 'JACKAL', 'OSPREY', 'FALCON', 'CONDOR', 'MERLIN', 'HARPY'];
export function spawnDrones(count, around, seed = 5150) {
  const rng = mulberry32(seed + count * 131);
  const drones = [];
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2, r = 420 + rng() * 520;
    drones.push({ id: i, name: CALLSIGNS[i % CALLSIGNS.length] + '-' + (i + 1),
      x: around.x + Math.cos(a) * r, y: around.y + (rng() - 0.35) * 160, z: around.z + Math.sin(a) * r,
      yaw: rng() * Math.PI * 2, speed: 50 + rng() * 18, hp: 2, maxHp: 2,
      fireTimer: 1.4 + rng() * 2.2, bank: 0, alive: true, flash: 0 });
  }
  return drones;
}
export function stepDrones(drones, ac, dt, time, bolts) {
  for (const d of drones) {
    if (!d.alive) continue;
    d.flash = Math.max(0, d.flash - dt * 6);
    const dx = ac.x - d.x, dz = ac.z - d.z;
    const desired = Math.atan2(-dx, -dz);
    let err = Math.atan2(Math.sin(desired - d.yaw), Math.cos(desired - d.yaw));
    // Orbit at firing range instead of ramming: tangent offset when close.
    const range = Math.hypot(dx, dz, ac.y - d.y);
    if (range < 230) err += 0.45;
    d.yaw += clamp(err, -1, 1) * dt * 0.85;
    d.bank = clamp(err * 1.4, -1, 1);
    d.x += -Math.sin(d.yaw) * d.speed * dt;
    d.z += -Math.cos(d.yaw) * d.speed * dt;
    const droneCeiling = Math.min(540, ac.y + Math.sin(time * 1.3 + d.id * 2.1) * 34);
    d.y += clamp((droneCeiling - d.y) * 0.35, -22, 22) * dt;
    d.fireTimer -= dt;
    if (d.fireTimer <= 0 && range < 640 && range > 90) {
      d.fireTimer = 2.7 + ((d.id * 37) % 10) * 0.22;
      const lead = range / 340;
      const tx = ac.x - Math.sin(ac.yaw) * ac.speed * lead * 0.34;
      const tz = ac.z - Math.cos(ac.yaw) * ac.speed * lead * 0.34;
      const ty = ac.y + Math.sin(ac.pitch) * ac.speed * lead * 0.4;
      const inv = 1 / Math.max(1, Math.hypot(tx - d.x, ty - d.y, tz - d.z));
      bolts.push({ x: d.x, y: d.y, z: d.z, vx: (tx - d.x) * inv * 340, vy: (ty - d.y) * inv * 340,
        vz: (tz - d.z) * inv * 340, life: 2.4, hostile: true, damage: 4 });
    }
  }
}
export function lockOnTarget(drones, ac) {
  let best = null, bestScore = 1e9;
  const fx = -Math.sin(ac.yaw), fz = -Math.cos(ac.yaw);
  for (const d of drones) {
    if (!d.alive) continue;
    const dx = d.x - ac.x, dz = d.z - ac.z, range = Math.hypot(dx, dz, d.y - ac.y);
    if (range > 1350) continue;
    const dot = (dx * fx + dz * fz) / Math.max(1, Math.hypot(dx, dz));
    if (dot < 0.32) continue;
    const score = range * (1.6 - dot);
    if (score < bestScore) { bestScore = score; best = d; }
  }
  return best;
}
export function fireCannon(ac, target, bolts) {
  const fx = -Math.sin(ac.yaw) * Math.cos(ac.pitch);
  const fy = Math.sin(ac.pitch), fz = -Math.cos(ac.yaw) * Math.cos(ac.pitch);
  let vx = fx, vy = fy, vz = fz;
  if (target) { // gentle homing toward the locked drone or the Warden
    const dx = target.x - ac.x, dy = target.y - ac.y, dz = target.z - ac.z;
    const inv = 1 / Math.max(1, Math.hypot(dx, dy, dz));
    vx = vx * 0.45 + dx * inv * 0.75; vy = vy * 0.45 + dy * inv * 0.75; vz = vz * 0.45 + dz * inv * 0.75;
    const n = 1 / Math.hypot(vx, vy, vz); vx *= n; vy *= n; vz *= n;
  }
  bolts.push({ x: ac.x + fx * 16, y: ac.y + fy * 16 - 1, z: ac.z + fz * 16,
    vx: vx * 520 + fx * ac.speed, vy: vy * 520, vz: vz * 520 + fz * ac.speed,
    life: 2.6, hostile: false, damage: ac.mods.cannon, target: target || null });
}
export function stepBolts(bolts, dt) {
  for (const b of bolts) {
    // Lock-on bolts curve toward their target: a locked shot should land
    // unless the target breaks hard across the line of fire.
    if (b.target && b.target.alive !== false) {
      const dx = b.target.x - b.x, dy = b.target.y - b.y, dz = b.target.z - b.z;
      const range = Math.max(1, Math.hypot(dx, dy, dz));
      const speed = Math.hypot(b.vx, b.vy, b.vz);
      const steer = Math.min(1, dt * 5.2);
      b.vx += (dx / range * speed - b.vx) * steer;
      b.vy += (dy / range * speed - b.vy) * steer;
      b.vz += (dz / range * speed - b.vz) * steer;
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.life -= dt;
  }
  return bolts.filter((b) => b.life > 0);
}
export function boltHits(bolts, drones, boss, ac) {
  const events = [];
  for (const b of bolts) {
    if (b.life <= 0) continue;
    if (!b.hostile) {
      for (const d of drones) {
        if (d.alive && dist3(b, d) < 34) {
          d.hp -= b.damage; d.flash = 1; b.life = 0;
          events.push({ kind: d.hp <= 0 ? 'drone-down' : 'drone-hit', drone: d });
          if (d.hp <= 0) d.alive = false;
          break;
        }
      }
      if (b.life > 0 && boss && boss.alive && dist3(b, boss) < 105) {
        b.life = 0; events.push({ kind: 'boss-hit', damage: b.damage });
      }
    } else if (dist3(b, ac) < 26) {
      b.life = 0; events.push({ kind: 'player-hit', damage: b.damage });
    }
  }
  return events;
}
