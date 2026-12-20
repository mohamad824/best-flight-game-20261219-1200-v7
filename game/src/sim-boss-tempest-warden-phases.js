// THE TEMPEST WARDEN: a storm-seeding airship with three named phases.
// Phase 1 broadsides, phase 2 shielded spiral climbs, phase 3 a burning
// charge that seeds lightning. Its name, phase and hull bar live on HUD.
import { clamp } from './sim-seeded-weather-rng.js';

export const BOSS_NAME = 'TEMPEST WARDEN';
export const BOSS_PHASES = [
  { n: 1, name: 'BROADSIDE', detail: 'Twin bolt broadsides' },
  { n: 2, name: 'SHIELDED SPIRAL', detail: 'Shield up — strike the core vents' },
  { n: 3, name: 'BURNING CHARGE', detail: 'Fast charges + lightning seeds' },
];
export function createBoss() {
  return { name: BOSS_NAME, x: 0, y: 520, z: -2350, yaw: 0.4, hp: 42, maxHp: 42,
    phase: 1, alive: true, fireTimer: 1.2, spiral: 0, flash: 0, shield: 0, chargeTimer: 5 };
}
export function bossPhaseFor(hp, maxHp) {
  const f = hp / maxHp;
  return f > 0.66 ? 1 : f > 0.33 ? 2 : 3;
}
export function damageBoss(boss, amount) {
  if (!boss.alive) return { died: false, phaseChanged: false };
  const before = boss.phase;
  const effective = boss.phase === 2 ? amount * 0.55 : amount; // shielded spiral
  boss.hp -= effective; boss.flash = 1;
  boss.phase = bossPhaseFor(Math.max(0, boss.hp), boss.maxHp);
  if (boss.hp <= 0) { boss.alive = false; boss.hp = 0; }
  return { died: !boss.alive, phaseChanged: boss.phase !== before, phase: boss.phase };
}
export function stepBoss(boss, ac, dt, time, bolts) {
  if (!boss.alive) return;
  boss.flash = Math.max(0, boss.flash - dt * 5);
  boss.shield = boss.phase === 2 ? 1 : Math.max(0, boss.shield - dt * 2);
  const dx = ac.x - boss.x, dz = ac.z - boss.z;
  const range = Math.hypot(dx, dz);
  const desired = Math.atan2(-dx, -dz);
  let err = Math.atan2(Math.sin(desired - boss.yaw), Math.cos(desired - boss.yaw));
  if (boss.phase === 2) { boss.spiral += dt * 0.55; err += Math.sin(boss.spiral) * 0.9; }
  const turn = boss.phase === 3 ? 0.5 : 0.3;
  boss.yaw += clamp(err, -1, 1) * dt * turn;
  const speed = boss.phase === 3 ? 58 : boss.phase === 2 ? 40 : 30;
  const keepRange = boss.phase === 3 ? 260 : 520;
  const radial = range > keepRange ? 1 : -0.35;
  boss.x += -Math.sin(boss.yaw) * speed * radial * dt;
  boss.z += -Math.cos(boss.yaw) * speed * radial * dt;
  const targetY = boss.phase === 2 ? 560 + Math.sin(boss.spiral * 1.7) * 90 : 500 + Math.sin(time * 0.4) * 36;
  boss.y += clamp(targetY - boss.y, -26, 26) * dt;
  boss.fireTimer -= dt;
  if (boss.fireTimer <= 0 && range < 1250) {
    boss.fireTimer = boss.phase === 3 ? 0.85 : boss.phase === 2 ? 1.25 : 1.55;
    const shots = boss.phase === 1 ? 2 : boss.phase === 2 ? 3 : 4;
    for (let i = 0; i < shots; i++) {
      const spread = (i - (shots - 1) / 2) * 0.09;
      const tx = ac.x + Math.sin(spread * 8) * 60, tz = ac.z + Math.cos(spread * 8) * 60;
      const ty = ac.y + (i % 2 ? 26 : -18);
      const inv = 1 / Math.max(1, Math.hypot(tx - boss.x, ty - boss.y, tz - boss.z));
      bolts.push({ x: boss.x, y: boss.y - 8, z: boss.z, vx: (tx - boss.x) * inv * 360,
        vy: (ty - boss.y) * inv * 360, vz: (tz - boss.z) * inv * 360,
        life: 3, hostile: true, damage: boss.phase === 3 ? 9 : 7, bossBolt: true });
    }
  }
}
