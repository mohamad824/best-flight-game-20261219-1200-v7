// Refit draft between missions: three big named cards (icon, effect,
// key), the refits already fitted, aircraft stats and the campaign
// route map showing where the next sortie goes.
import { panel, bigText } from './render-hud-giant-score-instruments.js';
import { REFIT_POOL } from './sim-draft-refits-16.js';
import { MISSIONS } from './sim-six-missions-takeoff-landing.js';
import { AIRPORTS, LANDMARKS } from './sim-procedural-archipelago.js';

export function drawDraft(ctx, state, W, H) {
  ctx.fillStyle = 'rgba(5,18,44,0.58)'; ctx.fillRect(0, 0, W, H);
  bigText(ctx, `MISSION ${state.missionIndex + 1} COMPLETE!`, W / 2, 84, 52, '#3ddc74', 'center');
  bigText(ctx, `SCORE ${state.board.score.toLocaleString('en-US')} · CHAIN BEST ×${state.board.bestChain} · CHOOSE 1 REFIT (KEYS 1-3)`,
    W / 2, 126, 26, '#ffd23e', 'center');
  const cardW = 352, cardH = 308, gap = 34, total = cardW * 3 + gap * 2;
  state.draft.forEach((refit, i) => {
    const x = (W - total) / 2 + i * (cardW + gap), y = 156;
    const hues = ['#ffd23e', '#3ddc74', '#4dc3ff'];
    panel(ctx, x, y, cardW, cardH, 0.78);
    ctx.strokeStyle = hues[i]; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(x, y, cardW, cardH, 16); ctx.stroke();
    bigText(ctx, refit.icon, x + cardW / 2, y + 104, 84, hues[i], 'center');
    bigText(ctx, refit.name, x + cardW / 2, y + 162, 30, '#ffffff', 'center');
    // Wrap the effect detail over two lines.
    const words = refit.detail.split(' '); let line1 = '', line2 = '';
    for (const w of words) { if ((line1 + ' ' + w).length < 26) line1 += (line1 ? ' ' : '') + w; else line2 += (line2 ? ' ' : '') + w; }
    bigText(ctx, line1, x + cardW / 2, y + 202, 23, '#cfeaff', 'center');
    if (line2) bigText(ctx, line2, x + cardW / 2, y + 232, 23, '#cfeaff', 'center');
    ctx.fillStyle = hues[i];
    ctx.beginPath(); ctx.roundRect(x + cardW / 2 - 74, y + cardH - 58, 148, 42, 12); ctx.fill();
    bigText(ctx, `PRESS ${i + 1}`, x + cardW / 2, y + cardH - 28, 25, '#0a2c52', 'center');
  });
  // Fitted refits + aircraft stats.
  panel(ctx, 30, H - 196, 560, 168, 0.7);
  bigText(ctx, `FITTED REFITS ${state.ownedRefits.length}/16`, 52, H - 158, 24, '#9fdcff');
  const names = state.ownedRefits.map((id) => REFIT_POOL.find((r) => r.id === id)?.name || id);
  names.slice(-6).forEach((name, i) =>
    bigText(ctx, `★ ${name}`, 52 + (i % 2) * 278, H - 122 + Math.floor(i / 2) * 32, 19, '#ffffff'));
  if (!names.length) bigText(ctx, 'None yet — the coast provides.', 52, H - 118, 20, '#b9dcf5');
  const ac = state.aircraft;
  bigText(ctx, `HULL ${Math.ceil(ac.hull)}/${ac.maxHull} · FUEL ${Math.ceil(ac.fuel)}/${Math.round(ac.maxFuel)} · THRUST ×${ac.mods.thrust.toFixed(2)} · CANNON ×${ac.mods.cannon}`,
    52, H - 44, 20, '#ffd23e');
  // Campaign route map.
  const mx = W - 590, my = H - 196, mw = 560, mh = 168;
  panel(ctx, mx, my, mw, mh, 0.7);
  bigText(ctx, `NEXT: ${MISSIONS[state.missionIndex + 1]?.name || 'HOME'}`, mx + 22, my + 36, 23, '#ffd23e');
  const px = (x) => mx + 46 + (x + 2400) / 4800 * (mw - 92);
  const pz = (z) => my + 58 + (z + 2600) / 3800 * (mh - 82);
  ctx.fillStyle = 'rgba(64,190,96,0.85)';
  for (const [x, z] of [[0,760],[980,260],[-1380,420],[-1520,-900],[1580,-1280],[0,-2350]]) {
    ctx.beginPath(); ctx.arc(px(x), pz(z), 17, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffd23e';
  for (const ap of AIRPORTS) ctx.fillRect(px(ap.x) - 3, pz(ap.z) - 8, 6, 16);
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
  ctx.beginPath();
  const stops = [[0,760],[620,-420],[-1520,-760],[1580,-1280],[-1380,420],[0,-2350],[0,760]];
  stops.forEach(([x, z], i) => i ? ctx.lineTo(px(x), pz(z)) : ctx.moveTo(px(x), pz(z)));
  ctx.stroke(); ctx.setLineDash([]);
  ctx.font = '700 12px system-ui'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  for (const lm of LANDMARKS.filter((l) => ['city', 'volcano', 'harbor', 'spire'].includes(l.kind)))
    ctx.fillText(lm.name, px(lm.x), pz(lm.z) - 20);
  const [nx, nz] = stops[Math.min(state.missionIndex + 1, stops.length - 1)];
  ctx.strokeStyle = '#ff7a1a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(px(nx), pz(nz), 13 + Math.sin(state.time * 5) * 3, 0, Math.PI * 2); ctx.stroke();
}
