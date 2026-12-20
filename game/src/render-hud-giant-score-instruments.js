// Giant readable HUD on the frame edges only: SCORE + CHAIN top-left,
// mission objective top-right, boss bar across the very top, flight
// instruments bottom-right. The centre stays clean for the hero plane.
import { airspeedKnots, altitudeFeet, headingDegrees } from './sim-flight-model-inertia-stall.js';
import { objectiveLine } from './sim-six-missions-takeoff-landing.js';
import { BOSS_PHASES } from './sim-boss-tempest-warden-phases.js';

export function panel(ctx, x, y, w, h, alpha = 0.52) {
  ctx.fillStyle = `rgba(6,18,38,${alpha})`;
  ctx.strokeStyle = 'rgba(140,220,255,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
}
export function bigText(ctx, text, x, y, size, color = '#fff', align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px system-ui, Arial, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = Math.max(3, size / 9); ctx.strokeStyle = 'rgba(4,16,34,0.88)';
  ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
}
function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color; ctx.beginPath();
  ctx.roundRect(x, y, Math.max(h, w * Math.max(0, Math.min(1, frac))), h, h / 2); ctx.fill();
}
export function drawHud(ctx, state, W, H) {
  const ac = state.aircraft, board = state.board;
  // SCORE + CHAIN, giant, top-left.
  panel(ctx, 18, 16, 392, 118);
  bigText(ctx, 'SCORE', 36, 52, 27, '#9fdcff');
  bigText(ctx, board.score.toLocaleString('en-US'), 36, 108, 54, '#ffd23e');
  const chainColor = board.chain >= 6 ? '#ff7a1a' : board.chain >= 3 ? '#ffd23e' : '#ffffff';
  bigText(ctx, `CHAIN ×${board.chain}`, 262, 58, 32, chainColor);
  bar(ctx, 262, 70, 122, 10, board.chainTimer / 9, chainColor);
  bigText(ctx, `BEST ×${board.bestChain}`, 262, 108, 21, '#cfeaff');
  // Mission + objective, top-right.
  panel(ctx, W - 452, 16, 434, 118);
  bigText(ctx, `MISSION ${state.missionIndex + 1}/6 · ${state.mission.def.name}`, W - 36, 52, 23, '#ffffff', 'right');
  bigText(ctx, objectiveLine(state.mission, state.boss), W - 36, 88, 23, '#ffd23e', 'right');
  const left = Math.max(0, state.mission.def.timeLimit - state.mission.elapsed);
  bigText(ctx, `⏱ ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}   REFITS ${state.ownedRefits.length}   ${state.weatherNow.name}`, W - 36, 120, 21, '#9fdcff', 'right');
  // Boss bar centred under the top panels when the Warden is up.
  if (state.boss && state.boss.alive && state.mission.phase === 'boss') {
    const bw = 560, bx = (W - bw) / 2;
    panel(ctx, bx, 144, bw, 62, 0.62);
    const phase = BOSS_PHASES[state.boss.phase - 1];
    bigText(ctx, `⚡ TEMPEST WARDEN — PHASE ${phase.n}/3 ${phase.name}`, W / 2, 174, 25, '#ffb03a', 'center');
    bar(ctx, bx + 24, 186, bw - 48, 12, state.boss.hp / state.boss.maxHp, '#ff4d3d');
  }
  // Instruments bottom-right: speed, altitude, heading tapes + hull/fuel.
  panel(ctx, W - 356, H - 196, 338, 178);
  bigText(ctx, `${airspeedKnots(ac)}`, W - 330, H - 112, 50, '#ffffff');
  bigText(ctx, 'KT SPEED', W - 330, H - 82, 18, '#9fdcff');
  bigText(ctx, `${altitudeFeet(ac).toLocaleString('en-US')}`, W - 236, H - 112, 36, '#ffffff');
  bigText(ctx, 'FT ALT', W - 236, H - 82, 18, '#9fdcff');
  const hdg = Math.round(headingDegrees(ac));
  bigText(ctx, `${String(hdg).padStart(3, '0')}°`, W - 34, H - 112, 34, '#ffd23e', 'right');
  bigText(ctx, 'HDG', W - 34, H - 82, 18, '#9fdcff', 'right');
  bigText(ctx, 'HULL', W - 322, H - 56, 19, '#ffb0a0');
  bar(ctx, W - 262, H - 68, 150, 13, ac.hull / ac.maxHull, ac.hull > ac.maxHull * 0.35 ? '#3ddc74' : '#ff4d3d');
  bigText(ctx, `${Math.ceil(ac.hull)}`, W - 96, H - 56, 21, '#ffffff');
  bigText(ctx, 'FUEL', W - 322, H - 30, 19, '#ffe29a');
  bar(ctx, W - 262, H - 42, 150, 13, ac.fuel / ac.maxFuel, ac.fuel > ac.maxFuel * 0.2 ? '#ffd23e' : '#ff4d3d');
  bigText(ctx, `${Math.ceil(ac.fuel)}`, W - 96, H - 30, 21, '#ffffff');
  // Attitude mini-ball + stall / warning strip above instruments.
  const ax = W - 64, ay = H - 162;
  ctx.save(); ctx.beginPath(); ctx.arc(ax, ay, 30, 0, Math.PI * 2); ctx.clip();
  ctx.translate(ax, ay); ctx.rotate(-ac.roll);
  ctx.fillStyle = '#2f9be8'; ctx.fillRect(-42, -42 + ac.pitch * 34, 84, 42);
  ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-42, ac.pitch * 34, 84, 42);
  ctx.restore();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(ax - 18, ay); ctx.lineTo(ax - 5, ay); ctx.lineTo(ax, ay + 5); ctx.lineTo(ax + 5, ay); ctx.lineTo(ax + 18, ay); ctx.stroke();
  if (state.systems.warning) {
    panel(ctx, W / 2 - 300, H - 74, 600, 52, 0.66);
    bigText(ctx, `⚠ ${state.systems.warning}`, W / 2, H - 38, 27, '#ffcf3e', 'center');
  }
  if (state.lockTarget) {
    bigText(ctx, `⌖ LOCK ${state.lockTarget.name || 'TEMPEST WARDEN'} — SPACE FIRE`, W - 36, 238, 23, '#ff8a5c', 'right');
  }
  if (state.paused) bigText(ctx, '❚❚ PAUSED — P TO RESUME', W / 2, H / 2 - 130, 44, '#ffffff', 'center');
  if (state.atcLine && state.atcTimer > 0) {
    panel(ctx, 18, H - 292, 470, 44, 0.5);
    bigText(ctx, `📻 ${state.atcLine}`, 34, H - 262, 19, '#c8f4ff');
  }
}
