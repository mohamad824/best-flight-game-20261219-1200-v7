// CHAIN score economy: clean rings, splashes and landings build a
// multiplier that decays with time and breaks when the hull takes a hit.
// Every award also spawns a floating popup the renderer draws in-world.
export function createScoreBoard() {
  return { score: 0, chain: 1, chainTimer: 0, bestChain: 1, rings: 0,
    dronesDown: 0, landings: 0, popups: [], nearMisses: 0 };
}
export function award(board, base, label, at) {
  const points = Math.round(base * board.chain);
  board.score += points;
  board.chain = Math.min(12, board.chain + 1);
  board.bestChain = Math.max(board.bestChain, board.chain);
  board.chainTimer = 9;
  board.popups.push({ text: `+${points} ${label}`, x: at.x, y: at.y + 26, z: at.z,
    life: 2.4, maxLife: 2.4, tone: 'gold' });
  return points;
}
export function penaltyPopup(board, text, at) {
  board.popups.push({ text, x: at.x, y: at.y + 30, z: at.z, life: 2.4, maxLife: 2.4, tone: 'red' });
}
export function breakChain(board, at) {
  if (board.chain > 1) penaltyPopup(board, 'CHAIN BROKEN', at);
  board.chain = 1; board.chainTimer = 0;
}
export function stepScoreBoard(board, dt) {
  if (board.chainTimer > 0) {
    board.chainTimer -= dt;
    if (board.chainTimer <= 0 && board.chain > 1) board.chain = Math.max(1, board.chain - 2), board.chainTimer = 4;
  }
  for (const p of board.popups) { p.life -= dt; p.y += dt * 17; }
  board.popups = board.popups.filter((p) => p.life > 0);
}
