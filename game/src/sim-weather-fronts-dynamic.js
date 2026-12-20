// Dynamic weather fronts: conditions blend into each other in flight,
// driving wind, gusts, rain, fog, sun colour and cloud cover together.
import { clamp, lerp, mulberry32 } from './sim-seeded-weather-rng.js';

export const WEATHER_KINDS = [
  { id: 'golden', name: 'GOLDEN CLEAR', wind: 2, gust: 0.4, rain: 0, fog: 0.00009, cloud: 0.25, sun: [1, 0.88, 0.66], sky: [0.22, 0.64, 0.99], horizon: [0.72, 0.87, 1], sunHeight: 0.62 },
  { id: 'trade', name: 'TRADE WINDS', wind: 9, gust: 1.6, rain: 0, fog: 0.00022, cloud: 0.45, sun: [1, 0.92, 0.75], sky: [0.3, 0.68, 0.98], horizon: [0.85, 0.92, 1], sunHeight: 0.85 },
  { id: 'cross', name: 'CROSSWIND GUSTS', wind: 17, gust: 4.5, rain: 0.08, fog: 0.0003, cloud: 0.55, sun: [1, 0.88, 0.7], sky: [0.42, 0.7, 0.94], horizon: [0.95, 0.88, 0.78], sunHeight: 0.7 },
  { id: 'squall', name: 'CORAL SQUALL', wind: 21, gust: 6, rain: 0.75, fog: 0.00055, cloud: 0.85, sun: [0.95, 0.8, 0.66], sky: [0.38, 0.58, 0.82], horizon: [0.82, 0.82, 0.86], sunHeight: 0.55 },
  { id: 'dusk', name: 'EMBER DUSK', wind: 6, gust: 1.2, rain: 0, fog: 0.00026, cloud: 0.4, sun: [1, 0.55, 0.28], sky: [0.34, 0.46, 0.85], horizon: [1, 0.58, 0.34], sunHeight: 0.22 },
  { id: 'night', name: 'LANTERN NIGHT', wind: 5, gust: 0.8, rain: 0, fog: 0.00034, cloud: 0.3, sun: [0.75, 0.82, 1], sky: [0.07, 0.16, 0.42], horizon: [0.32, 0.4, 0.72], sunHeight: 0.3 },
  { id: 'storm', name: 'TEMPEST FRONT', wind: 27, gust: 9, rain: 1, fog: 0.00072, cloud: 1, sun: [0.9, 0.78, 0.68], sky: [0.3, 0.46, 0.72], horizon: [0.74, 0.76, 0.84], sunHeight: 0.42 },
  { id: 'dawn', name: 'FIRST LIGHT', wind: 3, gust: 0.6, rain: 0, fog: 0.0002, cloud: 0.35, sun: [1, 0.72, 0.45], sky: [0.42, 0.7, 0.98], horizon: [1, 0.76, 0.52], sunHeight: 0.34 },
];
export function weatherById(id) { return WEATHER_KINDS.find((w) => w.id === id) || WEATHER_KINDS[0]; }
export function createWeather(id, seed = 77) {
  return { from: weatherById(id), to: weatherById(id), blend: 1, timer: 55,
    windDir: 0.7, rng: mulberry32(seed), lightning: 0, frontName: weatherById(id).name };
}
export function setWeather(wx, id, instant = false) {
  wx.from = sampleWeather(wx); wx.to = weatherById(id);
  wx.blend = instant ? 1 : 0; wx.frontName = wx.to.name; wx.timer = 70;
}
export function sampleWeather(wx) {
  const t = clamp(wx.blend, 0, 1), a = wx.from, b = wx.to;
  const mix3 = (u, v) => [lerp(u[0], v[0], t), lerp(u[1], v[1], t), lerp(u[2], v[2], t)];
  return { id: b.id, name: b.name, wind: lerp(a.wind, b.wind, t), gust: lerp(a.gust, b.gust, t),
    rain: lerp(a.rain, b.rain, t), fog: lerp(a.fog, b.fog, t), cloud: lerp(a.cloud, b.cloud, t),
    sun: mix3(a.sun, b.sun), sky: mix3(a.sky, b.sky), horizon: mix3(a.horizon, b.horizon),
    sunHeight: lerp(a.sunHeight, b.sunHeight, t) };
}
export function stepWeather(wx, dt, time, allowFronts = true) {
  if (wx.blend < 1) wx.blend = Math.min(1, wx.blend + dt / 14);
  wx.windDir += Math.sin(time * 0.013) * dt * 0.02;
  wx.lightning = Math.max(0, wx.lightning - dt * 3.2);
  const now = sampleWeather(wx);
  if (now.rain > 0.55 && wx.rng() < dt * 0.14) wx.lightning = 1;
  wx.timer -= dt;
  if (allowFronts && wx.timer <= 0) {
    const next = WEATHER_KINDS[Math.floor(wx.rng() * WEATHER_KINDS.length)];
    setWeather(wx, next.id);
  }
  return { ...now, windX: Math.sin(wx.windDir) * now.wind, windZ: Math.cos(wx.windDir) * now.wind,
    lightning: wx.lightning, frontIn: Math.max(0, Math.round(wx.timer)) };
}
