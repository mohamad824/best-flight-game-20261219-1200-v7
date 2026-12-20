// Sky life: cumulus towers drifting with the front, a sun disc with halo,
// rain streaks around the aircraft, sea-spray sparkle and lightning glow.
// Clouds are flattened sphere clusters lit warm on top, cool beneath.
import { MeshBuilder, mixColor } from './render-webgl-core-shaders.js';
import { mulberry32, clamp } from './sim-seeded-weather-rng.js';

const CLOUD_SEEDS = (() => {
  const rng = mulberry32(90210);
  return Array.from({ length: 64 }, () => ({
    x: (rng() - 0.5) * 6800, z: (rng() - 0.5) * 6800,
    y: 560 + rng() * 420, s: 90 + rng() * 190, puffs: 4 + Math.floor(rng() * 4), tone: rng() }));
})();
export function buildSkyMesh(weather, time, cam) {
  const b = new MeshBuilder();
  // Gradient sky dome centred on the camera: horizon glow to zenith blue.
  const R = 6800, bands = 7, seg = 24;
  for (let j = 0; j < bands; j++) {
    const b0 = -0.06 + j / bands * 1.35, b1 = -0.06 + (j + 1) / bands * 1.35;
    const col = mixColor(weather.horizon, weather.sky, Math.pow((j + 0.5) / bands, 0.32));
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const P = (a, e) => [cam[0] + Math.cos(a) * Math.cos(e) * R,
        cam[1] + Math.sin(e) * R, cam[2] + Math.sin(a) * Math.cos(e) * R];
      b.quad(P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1), col, 0.95);
    }
  }
  const cover = clamp(weather.cloud, 0, 1);
  const visible = Math.floor(CLOUD_SEEDS.length * (0.25 + cover * 0.75));
  const drift = time * (3 + weather.wind * 0.55);
  for (let i = 0; i < visible; i++) {
    const c = CLOUD_SEEDS[i];
    let x = c.x + drift; x = ((x + 3400) % 6800 + 6800) % 6800 - 3400;
    const top = mixColor([1, 0.99, 0.97], [0.8, 0.82, 0.9], cover * 0.7);
    const base = mixColor([0.9, 0.93, 1], [0.55, 0.59, 0.72], cover);
    for (let p = 0; p < c.puffs; p++) {
      const px = x + Math.sin(i * 7 + p * 2.3) * c.s * 0.55;
      const pz = c.z + Math.cos(i * 5 + p * 1.9) * c.s * 0.4;
      const py = c.y + (p % 3) * c.s * 0.16;
      const r = c.s * (0.42 + (p % 3) * 0.14);
      b.sphere(px, py, pz, r, mixColor(base, top, 0.55), 0.06, 0.52, 9);
      b.sphere(px, py + r * 0.34, pz, r * 0.72, top, 0.1, 0.55, 9);
    }
  }
  // Sun disc + halo placed far along the sun direction from the camera.
  const sunDir = weather.sunDir || [0.45, weather.sunHeight, -0.72];
  const sx = cam[0] + sunDir[0] * 5200, sy = cam[1] + sunDir[1] * 5200, sz = cam[2] + sunDir[2] * 5200;
  b.sphere(sx, sy, sz, 210, weather.sun, 1.9, 1, 14);
  b.sphere(sx, sy, sz, 330, mixColor(weather.sun, weather.horizon, 0.55), 0.85, 1, 12);
  // Rain streaks in a cylinder around the camera.
  if (weather.rain > 0.04) {
    const drops = Math.floor(weather.rain * 240);
    const rng = mulberry32(Math.floor(time * 14));
    for (let i = 0; i < drops; i++) {
      const x = cam[0] + (rng() - 0.5) * 520, z = cam[2] + (rng() - 0.5) * 520;
      const y = cam[1] + (rng() - 0.35) * 300;
      b.box(x, y, z, 0.55, 15 + weather.rain * 13, 0.55, [0.75, 0.88, 1], 0.75, weather.wind * 0.012);
    }
  }
  return b.build();
}
export function sunDirectionFor(weather, time) {
  const az = -0.62 + Math.sin(time * 0.004) * 0.12;
  const h = clamp(weather.sunHeight, 0.08, 1);
  const v = [Math.sin(az) * Math.cos(h * 0.9), Math.sin(h * 0.9), -Math.cos(az) * Math.cos(h * 0.9)];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
}
