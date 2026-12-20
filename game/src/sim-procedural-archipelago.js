// The Solaire archipelago: seeded island heightfield with flattened
// airfields, a coastal capital plateau, a volcano and named landmarks.
// Sim and renderer share this one height function, so what you see is
// exactly what you can collide with.
import { fbm, clamp, mulberry32 } from './sim-seeded-weather-rng.js';

export const WORLD_RADIUS = 3300;
export const AIRPORTS = [
  { id: 'solaire', name: 'SOLAIRE FIELD', code: 'SOL', x: 0, z: 760, heading: 0, length: 620, width: 52, elevation: 14 },
  { id: 'harbor', name: 'HARBOR STRIP', code: 'HAR', x: -1520, z: -760, heading: 0, length: 520, width: 46, elevation: 10 },
  { id: 'summit', name: 'SUMMIT STRIP', code: 'SUM', x: 1580, z: -1280, heading: 0, length: 480, width: 44, elevation: 120 },
];
export const LANDMARKS = [
  { name: 'GLASS CAPITAL', x: 980, z: 260, kind: 'city' },
  { name: 'EMBER CONE', x: -1380, z: 420, kind: 'volcano' },
  { name: 'LANTERN LIGHT', x: -620, z: -420, kind: 'lighthouse' },
  { name: 'TWIN SPAN BRIDGE', x: 420, z: -980, kind: 'bridge' },
  { name: 'WARDEN SPIRE', x: 0, z: -2350, kind: 'spire' },
  { name: 'CORAL HARBOR', x: -1420, z: -1180, kind: 'harbor' },
];
const ISLANDS = [
  { x: 0, z: 760, r: 780, h: 46 }, { x: 980, z: 260, r: 900, h: 74 },
  { x: -1380, z: 420, r: 760, h: 300 }, { x: -1520, z: -900, r: 720, h: 58 },
  { x: 1580, z: -1280, r: 820, h: 210 }, { x: 0, z: -2350, r: 700, h: 150 },
  { x: -500, z: -1500, r: 620, h: 88 }, { x: 760, z: -1750, r: 560, h: 96 },
  { x: -2100, z: -300, r: 640, h: 120 }, { x: 2250, z: 500, r: 700, h: 105 },
  { x: 300, z: 1750, r: 760, h: 70 }, { x: -900, z: 1500, r: 580, h: 82 },
];
function flattenToward(h, x, z, cx, cz, radius, target) {
  const d = Math.hypot(x - cx, z - cz);
  if (d >= radius) return h;
  const t = clamp(1 - d / radius, 0, 1);
  const s = t * t * (3 - 2 * t);
  return h + (target - h) * Math.min(1, s * 1.35);
}
export function terrainHeight(x, z) {
  let h = -26;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z) / isl.r;
    if (d < 1.6) h += isl.h * Math.exp(-d * d * 2.4);
  }
  const ridge = fbm(x * 0.0016 + 7, z * 0.0016 - 3, 4, 4211);
  const detail = fbm(x * 0.008, z * 0.008, 3, 977);
  if (h > -8) h += (ridge - 0.46) * 95 + (detail - 0.5) * 16;
  // Ember Cone crater bowl.
  const coneD = Math.hypot(x + 1380, z - 420);
  if (coneD < 240) h -= (1 - coneD / 240) * 74;
  // Capital plateau and the three airfields are graded flat.
  h = flattenToward(h, x, z, 980, 260, 560, 34);
  for (const ap of AIRPORTS) h = flattenToward(h, x, z, ap.x, ap.z, 430, ap.elevation);
  h = flattenToward(h, x, z, 0, -2350, 300, 66);
  return h;
}
export function groundAt(x, z) { return Math.max(0, terrainHeight(x, z)); }
export function runwayAt(x, z) {
  for (const ap of AIRPORTS) {
    if (Math.abs(x - ap.x) <= ap.width / 2 + 6 && Math.abs(z - ap.z) <= ap.length / 2) return ap;
  }
  return null;
}
// Deterministic city blocks, harbour cranes and pine stands for the renderer.
export function scatterWorldProps() {
  const rng = mulberry32(20261220);
  const buildings = [];
  for (let i = 0; i < 520; i++) {
    const a = rng() * Math.PI * 2, r = Math.pow(rng(), 0.62) * 470;
    const x = 980 + Math.cos(a) * r, z = 260 + Math.sin(a) * r * 0.82;
    if (Math.abs(x - 980) < 42 || Math.abs(z - 260) < 42) continue; // avenues
    const downtown = Math.max(0, 1 - r / 470);
    buildings.push({ x, z, w: 22 + rng() * 30, d: 22 + rng() * 30,
      h: 26 + rng() * 70 + downtown * downtown * 190, tone: rng(), lit: rng() });
  }
  const trees = [];
  for (let i = 0; i < 2600 && trees.length < 1150; i++) {
    const x = (rng() - 0.5) * 5600, z = (rng() - 0.5) * 5600;
    const h = terrainHeight(x, z);
    if (h < 6 || h > 150 || runwayAt(x, z)) continue;
    if (AIRPORTS.some((ap) => Math.hypot(x - ap.x, z - ap.z) < 420)) continue;
    if (Math.hypot(x - 980, z - 260) < 520) continue;
    trees.push({ x, z, h, s: 0.7 + rng() * 1.15, tone: rng() });
  }
  const rocks = [];
  for (let i = 0; i < 240; i++) {
    const x = (rng() - 0.5) * 6000, z = (rng() - 0.5) * 6000;
    const h = terrainHeight(x, z);
    if (h > -4 && h < 26) rocks.push({ x, z, h: Math.max(0, h), s: 4 + rng() * 15, tone: rng() });
  }
  return { buildings, trees, rocks };
}
