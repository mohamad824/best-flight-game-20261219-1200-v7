// Victory grade and lose screens: giant GRADE letter, full run stats,
// refits fitted, and a clear restart — the payoff frame of the campaign.
import { panel, bigText } from './render-hud-giant-score-instruments.js';
import { gradeRun, runStats } from './sim-win-lose-grade.js';
import { REFIT_POOL } from './sim-draft-refits-16.js';

function statsGrid(ctx, stats, cx, y) {
  const rows = [
    ['FINAL SCORE', stats.score.toLocaleString('en-US')], ['BEST CHAIN', `×${stats.bestChain}`],
    ['RINGS FLOWN', stats.rings], ['DRONES SPLASHED', stats.dronesDown],
    ['LANDINGS', stats.landings], ['HULL LEFT', `${stats.hull}/${stats.maxHull}`],
    ['FUEL LEFT', stats.fuel], ['FLIGHT TIME', `${Math.floor(stats.elapsed / 60)}:${String(stats.elapsed % 60).padStart(2, '0')}`],
  ];
  rows.forEach(([label, value], i) => {
    const x = cx - 330 + (i % 2) * 350, yy = y + Math.floor(i / 2) * 52;
    bigText(ctx, label, x, yy, 21, '#9fdcff');
    bigText(ctx, String(value), x + 320, yy, 30, '#ffffff', 'right');
  });
}
export function drawVictory(ctx, state, W, H) {
  const stats = runStats(state), graded = gradeRun(stats);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(70,40,4,0.28)'); grad.addColorStop(1, 'rgba(6,24,54,0.66)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  bigText(ctx, '🏆 VICTORY — THE TEMPEST IS BROKEN 🏆', W / 2, 86, 50, '#ffd23e', 'center');
  bigText(ctx, graded.title, W / 2, 128, 30, '#ffffff', 'center');
  // Giant grade medallion.
  const gx = 238, gy = 330;
  ctx.fillStyle = 'rgba(255,210,62,0.2)';
  ctx.beginPath(); ctx.arc(gx, gy, 128, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 7; ctx.stroke();
  bigText(ctx, 'GRADE', gx, gy - 58, 30, '#9fdcff', 'center');
  bigText(ctx, graded.grade, gx, gy + 72, 168, '#ffd23e', 'center');
  panel(ctx, 430, 196, 760, 268, 0.72);
  statsGrid(ctx, stats, 810, 252);
  panel(ctx, 430, 482, 760, 104, 0.66);
  bigText(ctx, `REFITS FITTED ${state.ownedRefits.length}/16`, 456, 522, 23, '#9fdcff');
  const names = state.ownedRefits.map((id) => REFIT_POOL.find((r) => r.id === id)?.name).filter(Boolean);
  bigText(ctx, names.slice(0, 4).join('  ★  ') || 'Stock aircraft, pure flying', 456, 558, 20, '#ffffff');
  bigText(ctx, 'All 6 missions flown · Warden broken · landed home at Solaire Field', W / 2, H - 84, 24, '#3ddc74', 'center');
  bigText(ctx, '▶ PRESS ENTER TO FLY AGAIN ◀', W / 2, H - 40, 32, '#ffd23e', 'center');
}
export function drawLose(ctx, state, W, H) {
  const stats = runStats(state);
  ctx.fillStyle = 'rgba(40,6,10,0.55)'; ctx.fillRect(0, 0, W, H);
  bigText(ctx, '✈ SORTIE LOST', W / 2, 110, 72, '#ff6b5c', 'center');
  bigText(ctx, state.loseReason || 'The coast claims another kite', W / 2, 162, 28, '#ffffff', 'center');
  bigText(ctx, `You reached Mission ${state.missionIndex + 1}/6 — ${state.mission.def.name}`, W / 2, 206, 26, '#ffd23e', 'center');
  panel(ctx, W / 2 - 380, 244, 760, 268, 0.72);
  statsGrid(ctx, stats, W / 2, 300);
  bigText(ctx, 'Tip: press T for autopilot route assist, draft hull + fuel refits, land under 150 kt with gear down.',
    W / 2, H - 96, 22, '#cfeaff', 'center');
  bigText(ctx, '▶ PRESS R TO RETRY THE CAMPAIGN ◀', W / 2, H - 46, 32, '#ffd23e', 'center');
}
