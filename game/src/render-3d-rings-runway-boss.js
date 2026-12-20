// Dynamic 3D actors: glowing mission rings with light pillars, the
// Tempest Warden airship (envelope, gondola, shield bubble, core vents),
// tracer bolts, traffic boats/cars/birds and the rival tour plane.
import { MeshBuilder, mixColor } from './render-webgl-core-shaders.js';
import { birdPosition } from './sim-traffic-boats-birds.js';

export function buildRingMesh(gate, isNext, time) {
  const b = new MeshBuilder();
  const pulse = isNext ? 1 + Math.sin(time * 4.2) * 0.05 : 0.82;
  const r = gate.r * pulse;
  const color = gate.done ? [0.25, 0.9, 0.45] : isNext ? [1, 0.72, 0.08] : [0.25, 0.8, 1];
  const seg = 26, tube = isNext ? 4.6 : 3.2;
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    const p = (a, rr) => [Math.cos(a) * rr, Math.sin(a) * rr, 0];
    b.quad(p(a0, r - tube), p(a1, r - tube), p(a1, r + tube), p(a0, r + tube), color, isNext ? 1.25 : 0.6);
    b.quad(p(a0, r + tube), p(a1, r + tube), [p(a1, r + tube)[0], p(a1, r + tube)[1], 7],
      [p(a0, r + tube)[0], p(a0, r + tube)[1], 7], mixColor(color, [1, 1, 1], 0.35), isNext ? 0.9 : 0.4);
  }
  // Chevrons pointing through the ring and a light pillar to the ground.
  for (const dy of [-r * 0.45, 0, r * 0.45]) {
    b.tri([-16, dy - 13, 0], [16, dy - 13, 0], [0, dy + 15, 0], [1, 1, 1], 1.1);
  }
  if (isNext) {
    b.box(0, -gate.y / 2, 0, 5, gate.y, 5, [1, 0.8, 0.25], 0.85);
    b.sphere(0, r + 16 + Math.sin(time * 3) * 5, 0, 7, [1, 0.85, 0.2], 1.6, 1, 8);
  }
  return b.build();
}
export function buildBossMesh(boss, time) {
  const b = new MeshBuilder();
  const flash = boss.flash > 0.3;
  const envelope = flash ? [1, 0.92, 0.8] : [0.42, 0.18, 0.55];
  const trim = [1, 0.62, 0.1];
  // Storm envelope with ribbed bands and a lightning core.
  b.sphere(0, 26, 0, 62, envelope, 0.12, 0.72, 16);
  for (let i = -3; i <= 3; i++) {
    const z = i * 26, rr = 62 * Math.sqrt(Math.max(0.08, 1 - (z / 78) ** 2));
    for (let s = 0; s < 14; s++) {
      const a0 = s / 14 * Math.PI * 2, a1 = (s + 1) / 14 * Math.PI * 2;
      b.quad([Math.cos(a0) * rr, 26 + Math.sin(a0) * rr * 0.72, z - 3],
        [Math.cos(a1) * rr, 26 + Math.sin(a1) * rr * 0.72, z - 3],
        [Math.cos(a1) * rr, 26 + Math.sin(a1) * rr * 0.72, z + 3],
        [Math.cos(a0) * rr, 26 + Math.sin(a0) * rr * 0.72, z + 3], trim, 0.35);
    }
  }
  b.sphere(0, 26, -64, 17, [1, 0.5, 0.12], 1.5, 1, 12); // lightning core nose
  // Fins, gondola, cannon turrets and spinning storm props.
  for (const [fx, fy] of [[0, 66], [-44, 8], [44, 8]])
    b.box(fx, fy, 62, fx === 0 ? 3 : 34, fx === 0 ? 42 : 3, 30, [0.85, 0.25, 0.3]);
  b.box(0, -30, -6, 30, 20, 86, [0.2, 0.18, 0.3]);
  b.box(0, -24, -44, 24, 12, 14, [0.35, 0.85, 1], 0.9); // bridge glass
  for (const side of [-1, 1]) {
    b.cylinder(side * 24, -22, -30, 6, 7, 16, [0.3, 0.3, 0.4], 0, 'z', 9);
    b.cylinder(side * 24, -22, -46, 1.6, 2.2, 22, [0.12, 0.12, 0.16], 0, 'z', 7);
    const pa = time * 9 + side;
    b.box(side * 52, 4, 34, Math.abs(Math.cos(pa)) * 30 + 2, Math.abs(Math.sin(pa)) * 30 + 2, 1.2, [0.85, 0.85, 0.9]);
    b.cylinder(side * 52, 4, 30, 5, 6, 18, trim, 0, 'z', 9);
  }
  // Phase-2 shield bubble: a bright wireframe-feel shell.
  if (boss.shield > 0.05) {
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2 + time * 0.7;
      b.box(Math.cos(a) * 96, 12 + Math.sin(a * 2) * 30, Math.sin(a) * 96, 7, 7, 7, [0.4, 0.9, 1], 1.5);
    }
  }
  if (boss.phase === 3) { // burning charge: flame vents
    for (let i = 0; i < 6; i++) {
      const t = ((time * 2.2 + i / 6) % 1);
      b.sphere(Math.sin(i * 2.7) * 18, -6 + t * 22, 52 + t * 52, 6 + t * 13, mixColor([1, 0.55, 0.1], [0.4, 0.36, 0.36], t), 0.9, 0.85, 8);
    }
  }
  return b.build();
}
export function buildBoltsMesh(bolts) {
  const b = new MeshBuilder();
  for (const bolt of bolts) {
    const c = bolt.hostile ? [1, 0.28, 0.18] : [1, 0.9, 0.3];
    const len = 15, inv = 1 / Math.max(1, Math.hypot(bolt.vx, bolt.vy, bolt.vz));
    const tx = bolt.x - bolt.vx * inv * len, ty = bolt.y - bolt.vy * inv * len, tz = bolt.z - bolt.vz * inv * len;
    b.box((bolt.x + tx) / 2, (bolt.y + ty) / 2, (bolt.z + tz) / 2, 1.7, 1.7, len, c, 1.7,
      Math.atan2(bolt.vx, bolt.vz));
    b.sphere(bolt.x, bolt.y, bolt.z, 2.1, [1, 1, 1], 1.8, 1, 6);
  }
  return b.build();
}
export function buildTrafficMesh(traffic, time) {
  const b = new MeshBuilder();
  for (const boat of traffic.boats) {
    const c = mixColor([0.9, 0.35, 0.25], [0.15, 0.55, 0.9], boat.tone);
    const cos = Math.cos(boat.yaw), sin = Math.sin(boat.yaw);
    const P = (x, y, z) => [boat.x + x * cos + z * sin, y, boat.z - x * sin + z * cos];
    b.quad(P(-7, 1, 17), P(7, 1, 17), P(4.5, 5, -19), P(-4.5, 5, -19), c);
    b.box(...P(0, 8.5, 4), 9, 7, 13, [0.96, 0.96, 0.97], 0, boat.yaw);
    b.box(...P(0, 1.2, 34), 11, 0.7, 30, [0.85, 0.97, 1], 0.5, boat.yaw); // wake
  }
  for (const car of traffic.cars) {
    const x = car.vertical ? 980 + (car.dir > 0 ? -13 : 13) : car.lane * 0 + 980 + car.along;
    const z = car.vertical ? 260 + car.along : 260 + (car.dir > 0 ? -13 : 13);
    const c = mixColor([0.95, 0.75, 0.15], [0.2, 0.65, 0.95], car.tone);
    b.box(x, 38.4, z, car.vertical ? 4.6 : 9, 3.4, car.vertical ? 9 : 4.6, c, 0.35);
  }
  for (const bird of traffic.birds) {
    const p = birdPosition(bird, time);
    const flap = p.flap * 3.4;
    b.tri([p.x - 6, p.y + flap, p.z], [p.x, p.y, p.z - 2], [p.x, p.y, p.z + 3], [0.97, 0.97, 0.99]);
    b.tri([p.x + 6, p.y + flap, p.z], [p.x, p.y, p.z + 3], [p.x, p.y, p.z - 2], [0.9, 0.92, 0.96]);
    b.box(p.x, p.y, p.z, 1.7, 1.5, 5.5, [0.25, 0.28, 0.36]);
  }
  return b.build();
}
