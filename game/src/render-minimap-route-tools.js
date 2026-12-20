// Simple edge tools, exactly as briefed: a round minimap bottom-left
// with the dashed autopilot route, and a compact tools stack on the
// right edge (gear, flaps, throttle, autopilot, weather). Nothing else.
import { panel, bigText } from './render-hud-giant-score-instruments.js';
import { AIRPORTS, LANDMARKS } from './sim-procedural-archipelago.js';
import { currentTarget } from './sim-six-missions-takeoff-landing.js';

export function drawMinimap(ctx, state, W, H) {
  const cx = 118, cy = H - 118, r = 100, scale = r / 3000;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(8,64,110,0.82)'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const px = (x) => cx + x * scale, pz = (z) => cy + z * scale;
  // Island blobs.
  ctx.fillStyle = 'rgba(64,190,96,0.9)';
  for (const [x, z, rr] of [[0,760,26],[980,260,30],[-1380,420,25],[-1520,-900,24],[1580,-1280,27],[0,-2350,23],[-500,-1500,20],[760,-1750,18]]) {
    ctx.beginPath(); ctx.arc(px(x), pz(z), rr, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffd23e';
  for (const ap of AIRPORTS) ctx.fillRect(px(ap.x) - 3, pz(ap.z) - 7, 6, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 11px system-ui'; ctx.textAlign = 'center';
  for (const lm of LANDMARKS.filter((l) => ['city', 'volcano', 'harbor', 'spire'].includes(l.kind)))
    ctx.fillText(lm.name.split(' ')[0], px(lm.x), pz(lm.z) - 8);
  // Remaining gates and the dashed autopilot route to the next target.
  const target = currentTarget(state.mission, state.boss);
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
  if (target) {
    ctx.beginPath(); ctx.moveTo(px(state.aircraft.x), pz(state.aircraft.z));
    ctx.lineTo(px(target.x), pz(target.z)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ff7a1a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(px(target.x), pz(target.z), 9 + Math.sin(state.time * 5) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const g of state.mission.gates) {
    if (g.done) continue;
    ctx.strokeStyle = 'rgba(120,225,255,0.95)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(px(g.x), pz(g.z), 5.5, 0, Math.PI * 2); ctx.stroke();
  }
  if (state.boss && state.boss.alive) {
    ctx.fillStyle = '#ff4d3d'; ctx.font = '900 17px system-ui';
    ctx.fillText('⚡', px(state.boss.x), pz(state.boss.z) + 6);
  }
  for (const d of state.drones) if (d.alive) {
    ctx.fillStyle = '#ff6b5c'; ctx.beginPath();
    ctx.arc(px(d.x), pz(d.z), 4, 0, Math.PI * 2); ctx.fill();
  }
  // Player arrow.
  const ac = state.aircraft;
  ctx.save(); ctx.translate(px(ac.x), pz(ac.z)); ctx.rotate(-ac.yaw);
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#0a2c52'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(8, 10); ctx.lineTo(0, 5); ctx.lineTo(-8, 10); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(140,220,255,0.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  bigText(ctx, 'N ↑  MAP', cx, cy - r - 10, 19, '#cfeaff', 'center');
}
export function drawTools(ctx, state, W, H) {
  const ac = state.aircraft, ap = state.autopilot;
  const x = W - 238, y = 262;
  panel(ctx, x, y, 160, 238, 0.5);
  const row = (label, value, color, i) => {
    bigText(ctx, label, x + 14, y + 34 + i * 38, 19, '#9fdcff');
    bigText(ctx, value, x + 146, y + 34 + i * 38, 21, color, 'right');
  };
  row('GEAR G', ac.gear ? 'DOWN' : 'UP', ac.gear ? '#3ddc74' : '#ffffff', 0);
  row('FLAPS F', `${Math.round(ac.flaps * 100)}%`, '#ffffff', 1);
  row('THR ⇧⇩', `${Math.round(ac.throttle * 100)}%`, '#ffd23e', 2);
  row('BRAKE B', state.input.brake ? 'ON' : 'OFF', state.input.brake ? '#ff8a5c' : '#8fb8d8', 3);
  row('WX', state.weatherNow.name.split(' ')[0], '#c8f4ff', 4);
  // Autopilot button: the route-assist tool, impossible to miss.
  const on = ap.engaged;
  ctx.fillStyle = on ? '#0d8a4d' : 'rgba(255,255,255,0.14)';
  ctx.strokeStyle = on ? '#3ddc74' : 'rgba(140,220,255,0.7)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x + 10, y + 196, 140, 34, 10); ctx.fill(); ctx.stroke();
  bigText(ctx, on ? '✈ AUTO ON' : '✈ AUTO T', x + 80, y + 220, 21, '#ffffff', 'center');
  if (on) bigText(ctx, `${ap.mode} · ETA ${ap.eta}s`, x + 80, y + 262, 18, '#3ddc74', 'center');
  // Throttle lever on the far right edge.
  const tx = W - 34, ty = H - 420, th = 190;
  panel(ctx, tx - 14, ty - 30, 40, th + 62, 0.45);
  bigText(ctx, 'THR', tx + 6, ty - 8, 16, '#9fdcff', 'center');
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(tx, ty, 12, th);
  ctx.fillStyle = '#ffd23e'; ctx.fillRect(tx, ty + th * (1 - ac.throttle), 12, th * ac.throttle);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(tx + 6, ty + th * (1 - ac.throttle), 11, 0, Math.PI * 2); ctx.fill();
}
