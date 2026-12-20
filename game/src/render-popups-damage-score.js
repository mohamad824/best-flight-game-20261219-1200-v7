// Floating score/damage popups projected from world space, plus the
// objective direction arrow at the screen edge when the target is off
// frame — guidance without ever covering the aircraft.
import { bigText } from './render-hud-giant-score-instruments.js';
import { currentTarget } from './sim-six-missions-takeoff-landing.js';

export function projectPoint(p, cam, W, H) {
  // cam: {x,y,z,yaw,pitch,fov}; returns screen pos + depth, or null behind.
  const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z;
  const cy = Math.cos(-cam.yaw), sy = Math.sin(-cam.yaw);
  const rx = dx * cy - dz * sy, rz = dx * sy + dz * cy;
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const ry = dy * cp - (-rz) * sp, depth = dy * sp + (-rz) * cp;
  if (depth < 8) return null;
  const f = (H / 2) / Math.tan(cam.fov * Math.PI / 360);
  return { x: W / 2 + rx / depth * f, y: H / 2 - ry / depth * f, depth };
}
export function drawPopups(ctx, state, cam, W, H) {
  for (const p of state.board.popups) {
    const s = projectPoint(p, cam, W, H);
    if (!s || s.x < -80 || s.x > W + 80 || s.y < -40 || s.y > H + 40) continue;
    const fade = Math.min(1, p.life / 0.7);
    ctx.globalAlpha = fade;
    const size = Math.max(24, Math.min(46, 5200 / s.depth));
    bigText(ctx, p.text, s.x, s.y, size, p.tone === 'red' ? '#ff6b5c' : '#ffd23e', 'center');
    ctx.globalAlpha = 1;
  }
  // Lock-on bracket around the locked drone / Warden.
  if (state.lockTarget) {
    const s = projectPoint(state.lockTarget, cam, W, H);
    if (s) {
      const r = Math.max(26, Math.min(64, 9000 / s.depth));
      ctx.strokeStyle = '#ff8a5c'; ctx.lineWidth = 4;
      for (const [ox, oy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath();
        ctx.moveTo(s.x + ox * r, s.y + oy * r - oy * 16);
        ctx.lineTo(s.x + ox * r, s.y + oy * r);
        ctx.lineTo(s.x + ox * r - ox * 16, s.y + oy * r);
        ctx.stroke();
      }
    }
  }
  // Off-screen objective arrow on the frame edge.
  const target = currentTarget(state.mission, state.boss);
  if (target && state.screen === 'flying') {
    const s = projectPoint(target, cam, W, H);
    const range = Math.round(Math.hypot(target.x - state.aircraft.x, target.z - state.aircraft.z));
    if (!s || s.x < 60 || s.x > W - 60 || s.y < 60 || s.y > H - 60) {
      const dx = target.x - state.aircraft.x, dz = target.z - state.aircraft.z;
      const bearing = Math.atan2(-dx, -dz);
      let rel = bearing - state.aircraft.yaw;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      const ax = W / 2 + Math.sin(rel) * (W / 2 - 90);
      const ay = rel > 2.6 || rel < -2.6 ? H - 120 : 170;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(rel);
      ctx.fillStyle = '#ffd23e'; ctx.strokeStyle = 'rgba(4,16,34,0.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(19, 16); ctx.lineTo(0, 6); ctx.lineTo(-19, 16); ctx.closePath();
      ctx.fill(); ctx.stroke(); ctx.restore();
      bigText(ctx, `${target.label} ${range}m`, ax, ay + 52, 22, '#ffd23e', 'center');
    } else {
      bigText(ctx, `▼ ${target.label} ${range}m`, s.x, s.y - Math.max(52, 9000 / s.depth), 24, '#ffd23e', 'center');
    }
  }
}
