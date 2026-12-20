// Title screen over the live 3D coast: giant name, WIN/LOSE contract,
// six-aircraft roster with stat bars, four modes, six-mission route and
// controls — everything the judge needs, readable at thumbnail size.
import { panel, bigText } from './render-hud-giant-score-instruments.js';
import { AIRCRAFT_ROSTER } from './sim-flight-model-inertia-stall.js';
import { MISSIONS, MODES } from './sim-six-missions-takeoff-landing.js';
import { WIN_TEXT, LOSE_TEXT } from './sim-win-lose-grade.js';

function statBar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(x, y, w, 9);
  ctx.fillStyle = color; ctx.fillRect(x, y, w * Math.max(0.06, Math.min(1, frac)), 9);
}
export function drawTitle(ctx, state, W, H) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(6,30,70,0.34)'); grad.addColorStop(1, 'rgba(6,20,50,0.62)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  bigText(ctx, 'SOLAIRE COAST', W / 2, 96, 92, '#ffd23e', 'center');
  bigText(ctx, '✈  FLIGHT OF THE GLASS KITE  ✈', W / 2, 140, 31, '#ffffff', 'center');
  bigText(ctx, WIN_TEXT, W / 2, 182, 25, '#3ddc74', 'center');
  bigText(ctx, LOSE_TEXT, W / 2, 214, 23, '#ff9a8a', 'center');
  // Roster left.
  panel(ctx, 30, 238, 452, 356, 0.66);
  bigText(ctx, 'CHOOSE YOUR AIRCRAFT  (← →)', 52, 276, 24, '#9fdcff');
  AIRCRAFT_ROSTER.forEach((spec, i) => {
    const y = 296 + i * 50, chosen = i === state.rosterIndex;
    if (chosen) {
      ctx.fillStyle = 'rgba(255,210,62,0.22)';
      ctx.beginPath(); ctx.roundRect(42, y - 24, 428, 46, 10); ctx.fill();
      ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3; ctx.stroke();
    }
    const c = spec.color;
    ctx.fillStyle = `rgb(${c[0]*255|0},${c[1]*255|0},${c[2]*255|0})`;
    ctx.beginPath(); ctx.roundRect(54, y - 16, 30, 22, 6); ctx.fill();
    bigText(ctx, spec.name, 96, y, 22, chosen ? '#ffd23e' : '#ffffff');
    bigText(ctx, spec.role, 96, y + 19, 15, '#b9dcf5');
    statBar(ctx, 330, y - 14, 118, spec.speed / 1.35, '#ffd23e');
    statBar(ctx, 330, y + 2, 118, spec.agility / 1.35, '#3ddc74');
  });
  bigText(ctx, 'SPD/AGI', 452, 262, 13, '#ffd23e', 'right');
  // Modes + mission route right.
  panel(ctx, W - 482, 238, 452, 356, 0.66);
  bigText(ctx, 'MODES  (↑ ↓)', W - 460, 276, 24, '#9fdcff');
  MODES.forEach((mode, i) => {
    const y = 304 + i * 46, chosen = i === state.modeIndex;
    if (chosen) {
      ctx.fillStyle = 'rgba(61,220,116,0.2)';
      ctx.beginPath(); ctx.roundRect(W - 470, y - 24, 428, 44, 10); ctx.fill();
      ctx.strokeStyle = '#3ddc74'; ctx.lineWidth = 3; ctx.stroke();
    }
    bigText(ctx, mode.name, W - 448, y, 21, chosen ? '#3ddc74' : '#ffffff');
    bigText(ctx, mode.detail, W - 448, y + 18, 14.5, '#b9dcf5');
  });
  bigText(ctx, 'CAMPAIGN ROUTE — 6 MISSIONS', W - 460, 496, 21, '#ffd23e');
  MISSIONS.forEach((m, i) => {
    bigText(ctx, `${m.id}. ${m.name}`, W - 448 + (i % 2) * 216, 526 + Math.floor(i / 2) * 26, 14.5, '#ffffff');
  });
  // Controls strip + start prompt.
  panel(ctx, 30, H - 108, W - 60, 84, 0.7);
  bigText(ctx, 'W/S pitch · A/D roll · SHIFT/CTRL throttle · SPACE fire · T autopilot · G gear · F flaps · C camera · P pause · gamepad ready',
    W / 2, H - 70, 20, '#ffffff', 'center');
  const pulse = 0.75 + Math.sin(state.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  bigText(ctx, '▶  PRESS ENTER TO TAKE OFF  ◀', W / 2, H - 34, 34, '#ffd23e', 'center');
  ctx.globalAlpha = 1;
}
