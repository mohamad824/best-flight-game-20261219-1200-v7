// Static world mesh built once: procedural terrain with beaches, cliffs
// and snow, a glittering ocean, the lit Glass Capital on its avenue grid,
// three detailed airfields, harbour cranes, lighthouse, bridge, pine
// forests and coastal rocks. One draw call for the whole archipelago.
import { MeshBuilder, mixColor } from './render-webgl-core-shaders.js';
import { terrainHeight, AIRPORTS, scatterWorldProps } from './sim-procedural-archipelago.js';
import { fbm, clamp } from './sim-seeded-weather-rng.js';

const SAND = [0.96, 0.85, 0.58], GRASS = [0.24, 0.68, 0.3], FOREST = [0.1, 0.46, 0.26];
const ROCK = [0.52, 0.48, 0.46], SNOW = [0.97, 0.98, 1], LAVA = [0.9, 0.32, 0.08];
function terrainColor(x, z, h, slope) {
  const n = fbm(x * 0.01, z * 0.01, 3, 31337);
  let c;
  if (h < 2.5) c = SAND;
  else if (h < 55) c = mixColor(GRASS, FOREST, clamp(n * 1.3 - 0.15, 0, 1));
  else if (h < 150) c = mixColor(FOREST, ROCK, clamp((h - 55) / 95, 0, 1));
  else c = mixColor(ROCK, SNOW, clamp((h - 150) / 110, 0, 1));
  if (slope > 0.55) c = mixColor(c, ROCK, clamp((slope - 0.55) * 1.6, 0, 0.85));
  const coneD = Math.hypot(x + 1380, z - 420);
  if (coneD < 150 && h > 120) c = mixColor(c, LAVA, clamp(1 - coneD / 150, 0, 0.8));
  const v = 0.92 + n * 0.16;
  return [c[0] * v, c[1] * v, c[2] * v];
}
export function buildWorldMesh() {
  const b = new MeshBuilder();
  // Ocean: large glittering plane with depth-tinted shallows ring.
  const oceanDeep = [0.02, 0.42, 0.72], oceanShallow = [0.1, 0.78, 0.85];
  const O = 4600, step = 230;
  for (let x = -O; x < O; x += step) for (let z = -O; z < O; z += step) {
    const d = Math.hypot(x, z) / O;
    const c = mixColor(oceanShallow, oceanDeep, clamp(d * 1.4, 0, 1));
    b.quad([x, 0, z + step], [x + step, 0, z + step], [x + step, 0, z], [x, 0, z], c, 0.55);
  }
  // Terrain heightfield.
  const T = 3400, N = 150, cell = (T * 2) / N;
  const heights = [];
  for (let i = 0; i <= N; i++) { heights.push([]); for (let j = 0; j <= N; j++)
    heights[i].push(terrainHeight(-T + i * cell, -T + j * cell)); }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = -T + i * cell, z = -T + j * cell;
    const h00 = heights[i][j], h10 = heights[i + 1][j], h11 = heights[i + 1][j + 1], h01 = heights[i][j + 1];
    if (Math.max(h00, h10, h11, h01) < -3) continue;
    const slope = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00)) / cell;
    const c = terrainColor(x, z, (h00 + h11) / 2, slope);
    const lavaGlow = Math.hypot(x + 1380, z - 420) < 110 ? 0.7 : 0;
    b.quad([x, h00, z + cell], [x + cell, h10, z + cell], [x + cell, h11, z], [x, h01, z], c, lavaGlow);
  }
  const props = scatterWorldProps();
  // Glass Capital: towers with lit-window glow, avenue grid, park blocks.
  for (const bd of props.buildings) {
    const base = terrainHeight(bd.x, bd.z);
    const glass = mixColor([0.55, 0.75, 0.95], [0.95, 0.8, 0.62], bd.tone);
    b.box(bd.x, base + bd.h / 2, bd.z, bd.w, bd.h, bd.d, glass, bd.lit > 0.45 ? 0.5 : 0.12);
    b.box(bd.x, base + bd.h + 2, bd.z, bd.w * 0.7, 4, bd.d * 0.7, [0.3, 0.34, 0.42]);
    if (bd.h > 150) b.cylinder(bd.x, base + bd.h + 22, bd.z, 1.6, 0.4, 40, [0.9, 0.2, 0.2], 0.8, 'y', 6);
  }
  for (const [ax, az, w, d] of [[980, 260, 1050, 46], [980, 260, 46, 900], [740, 260, 30, 820], [1220, 260, 30, 820], [980, 30, 980, 30], [980, 490, 980, 30]])
    b.box(ax, 35.2, az, w, 1.6, d, [0.16, 0.17, 0.22]);
  for (const [px, pz] of [[800, 120], [1160, 400], [820, 420], [1150, 110]])
    b.box(px, 35.6, pz, 150, 2.4, 120, [0.18, 0.62, 0.3]);
  // Pine forests and coastal rocks.
  for (const t of props.trees) {
    const green = mixColor([0.08, 0.42, 0.2], [0.2, 0.66, 0.26], t.tone);
    b.cylinder(t.x, t.h + 4 * t.s, t.z, 1.1 * t.s, 1.4 * t.s, 8 * t.s, [0.42, 0.28, 0.16], 0, 'y', 5);
    b.cone(t.x, t.h + 6 * t.s, t.z, 7 * t.s, 20 * t.s, green, 0, 7);
    b.cone(t.x, t.h + 15 * t.s, t.z, 4.6 * t.s, 14 * t.s, green, 0, 7);
  }
  for (const r of props.rocks) b.cone(r.x, r.h - 2, r.z, r.s, r.s * 1.3, mixColor(ROCK, SAND, r.tone * 0.5), 0, 6);
  // Airfields: runway, threshold stripes, centreline, apron, tower, hangars, lights.
  for (const ap of AIRPORTS) {
    const y = ap.elevation + 1.2;
    b.box(ap.x, y, ap.z, ap.width, 2.4, ap.length, [0.14, 0.15, 0.19]);
    for (let i = 0; i < 9; i++)
      b.box(ap.x, y + 1.4, ap.z - ap.length / 2 + 40 + i * (ap.length - 80) / 8, 3.2, 0.5, 26, [1, 1, 1], 0.25);
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++)
      b.box(ap.x + side * (ap.width / 2 - 6), y + 1.4, ap.z - ap.length / 2 + 18 + i * 7, 4, 0.5, 14, [1, 1, 1], 0.2);
    for (let i = 0; i <= 12; i++) for (const side of [-1, 1])
      b.sphere(ap.x + side * (ap.width / 2 + 5), y + 2.6, ap.z - ap.length / 2 + i * ap.length / 12, 1.7, [1, 0.85, 0.3], 1, 1, 6);
    b.box(ap.x + ap.width + 70, y, ap.z + 60, 130, 2, 190, [0.42, 0.44, 0.48]);
    b.cylinder(ap.x + ap.width + 96, y + 34, ap.z - 90, 9, 11, 68, [0.92, 0.94, 0.97], 0, 'y', 10);
    b.cylinder(ap.x + ap.width + 96, y + 72, ap.z - 90, 15, 15, 12, [0.1, 0.5, 0.8], 0.7, 'y', 10);
    for (let i = 0; i < 3; i++)
      b.box(ap.x - ap.width - 62, y + 13, ap.z - 120 + i * 110, 76, 26, 84, mixColor([0.85, 0.5, 0.25], [0.3, 0.6, 0.85], i / 2));
    // Parked tour planes on the apron.
    for (let i = 0; i < 3; i++) {
      const px = ap.x + ap.width + 44 + i * 34, pz = ap.z + 10 + i * 52;
      b.cylinder(px, y + 6, pz, 4.4, 2.4, 34, [0.95, 0.95, 0.97], 0, 'z', 8);
      b.box(px, y + 7, pz + 2, 40, 1.6, 9, [0.95, 0.45, 0.1]);
      b.box(px, y + 12, pz + 15, 1.6, 12, 8, [0.1, 0.6, 0.9]);
    }
  }
  // Lantern Light lighthouse with a glowing lamp room.
  const lh = terrainHeight(-620, -420);
  for (let i = 0; i < 5; i++)
    b.cylinder(-620, lh + 12 + i * 24, -420, 13 - i * 1.4, 11.6 - i * 1.4, 24, i % 2 ? [0.95, 0.25, 0.2] : [0.97, 0.97, 0.95], 0, 'y', 12);
  b.cylinder(-620, lh + 132, -420, 9, 9, 14, [1, 0.9, 0.45], 1.4, 'y', 12);
  b.cone(-620, lh + 139, -420, 12, 14, [0.16, 0.2, 0.3], 0, 12);
  // Twin Span Bridge across the strait.
  for (const tx of [180, 660]) {
    b.box(tx, 78, -980, 22, 156, 30, [0.9, 0.42, 0.16]);
    b.box(tx, 120, -980, 90, 12, 34, [0.9, 0.42, 0.16]);
  }
  b.box(420, 96, -980, 980, 10, 44, [0.2, 0.22, 0.28]);
  for (let i = 0; i <= 16; i++) {
    const x = -40 + i * 57.5, sag = Math.sin(i / 16 * Math.PI) * -34;
    b.box(x, 128 + sag, -1000, 4, 58 + sag, 4, [0.95, 0.9, 0.85]);
    b.box(x, 128 + sag, -960, 4, 58 + sag, 4, [0.95, 0.9, 0.85]);
  }
  // Coral Harbor cranes and containers.
  for (let i = 0; i < 4; i++) {
    const cx = -1620 + i * 130, cz = -1240;
    b.box(cx, 42, cz, 14, 84, 14, [0.95, 0.62, 0.1]);
    b.box(cx + 34, 86, cz, 92, 10, 12, [0.95, 0.62, 0.1]);
    b.box(cx + 66, 58, cz, 3, 48, 3, [0.3, 0.3, 0.34]);
    b.box(cx + 66, 30, cz, 34, 13, 15, mixColor([0.85, 0.25, 0.3], [0.15, 0.55, 0.85], i / 3));
  }
  // Warden Spire: obsidian shard the airship orbits.
  b.cone(0, 60, -2350, 120, 430, [0.16, 0.14, 0.26], 0.15, 7);
  b.sphere(0, 505, -2350, 26, [1, 0.45, 0.15], 1.2, 1, 10);
  return b.build();
}
