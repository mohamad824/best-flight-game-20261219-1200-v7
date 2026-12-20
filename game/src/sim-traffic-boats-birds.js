// Living traffic: harbour boats with wakes, capital cars on the avenue
// grid, a rival tour plane, and bird flocks that scatter off the cliffs.
import { mulberry32 } from './sim-seeded-weather-rng.js';

export function createTraffic() {
  const rng = mulberry32(4242);
  const boats = Array.from({ length: 14 }, (_, i) => ({
    x: -1500 + rng() * 3200, z: -1600 + rng() * 2800, yaw: rng() * Math.PI * 2,
    speed: 7 + rng() * 9, tone: rng(), id: i }));
  const cars = Array.from({ length: 46 }, (_, i) => ({
    lane: i % 2 ? 980 : 260, along: -420 + rng() * 840, dir: rng() > 0.5 ? 1 : -1,
    speed: 16 + rng() * 22, vertical: i % 2 === 0, tone: rng() }));
  const birds = Array.from({ length: 36 }, (_, i) => ({
    cx: -900 + (i % 6) * 420, cz: -600 + Math.floor(i / 6) * 360, r: 90 + rng() * 150,
    phase: rng() * Math.PI * 2, height: 190 + rng() * 190, speed: 0.14 + rng() * 0.12 }));
  return { boats, cars, birds, rival: { angle: 0, x: 980, y: 430, z: 260, yaw: 0 } };
}
export function stepTraffic(traffic, dt, time) {
  for (const b of traffic.boats) {
    b.x += -Math.sin(b.yaw) * b.speed * dt;
    b.z += -Math.cos(b.yaw) * b.speed * dt;
    if (Math.abs(b.x) > 2800 || Math.abs(b.z) > 2800) b.yaw += Math.PI;
    b.yaw += Math.sin(time * 0.11 + b.id) * dt * 0.03;
  }
  for (const c of traffic.cars) {
    c.along += c.dir * c.speed * dt;
    if (c.along > 450) c.along = -450;
    if (c.along < -450) c.along = 450;
  }
  const r = traffic.rival;
  r.angle += dt * 0.055;
  r.x = 980 + Math.cos(r.angle) * 760;
  r.z = 260 + Math.sin(r.angle) * 620;
  r.y = 430 + Math.sin(time * 0.23) * 42;
  r.yaw = -r.angle;
  return traffic;
}
export function birdPosition(bird, time) {
  const a = bird.phase + time * bird.speed;
  return { x: bird.cx + Math.cos(a) * bird.r, y: bird.height + Math.sin(time * 1.7 + bird.phase) * 9,
    z: bird.cz + Math.sin(a) * bird.r, yaw: -a, flap: Math.sin(time * 9 + bird.phase * 7) };
}
