// Loop Arcade — 8-ball pool. Shared by the app (to animate) and the server (the referee).
// The physics only uses + - * / and square roots, which every browser and the server compute the same way,
// so a shot replays identically everywhere. Units: centimeters on a 254 x 127 table.
export const W = 254, H = 127, R = 2.86, POCKETS = [[-1.5, -1.5, 6.6], [W / 2, -3.2, 6], [W + 1.5, -1.5, 6.6], [-1.5, H + 1.5, 6.6], [W / 2, H + 3.2, 6], [W + 1.5, H + 1.5, 6.6]];
const DT = 1 / 600, FRICTION = 72, CUSHION = 0.82, MAXV = 820, MAX_STEPS = 600 * 14;
export const HEAD = [W * 0.25, H / 2], FOOT = [W * 0.72, H / 2];
export const group = n => n === 0 ? 'cue' : n === 8 ? 'eight' : n < 8 ? 'solids' : 'stripes';

export function rack(rand = Math.random) {
  const rest = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const order = [], dx = 2 * R * 0.8661, pos = [];
  for (let row = 0; row < 5; row++) for (let k = 0; k <= row; k++) pos.push([FOOT[0] + row * (dx + 0.02), FOOT[1] + (k - row / 2) * (2 * R + 0.02)]);
  let ri = 0;
  for (let i = 0; i < 15; i++) order.push(i === 4 ? 8 : rest[ri++]); // the 8 sits in the middle of the third row
  const balls = [{ n: 0, x: HEAD[0], y: HEAD[1], in: false }];
  order.forEach((n, i) => balls.push({ n, x: pos[i][0], y: pos[i][1], in: false }));
  return balls;
}
export function init(rand = Math.random) { return { balls: rack(rand), turn: 0, groups: [null, null], inHand: true, broke: false, winner: null, msg: 'Break! Place the cue ball anywhere behind the line, aim and shoot.', shot: null, n: 0 }; }

/** Run one shot. onFrame(balls) is called about 60 times a second of table time (for animation). */
export function simulate(start, shot, onFrame) {
  const b = start.map(x => ({ n: x.n, x: x.x, y: x.y, vx: 0, vy: 0, in: x.in }));
  const cue = b.find(x => x.n === 0);
  let len = Math.sqrt(shot.dx * shot.dx + shot.dy * shot.dy); if (!(len > 0)) len = 1;
  const p = Math.min(1, Math.max(0.03, Number(shot.power) || 0)), sp = p * MAXV;
  cue.vx = shot.dx / len * sp; cue.vy = shot.dy / len * sp;
  const ev = { first: null, potted: [], cushions: 0 };
  for (let step = 0; step < MAX_STEPS; step++) {
    let moving = false;
    for (const o of b) {
      if (o.in) continue;
      const v = Math.sqrt(o.vx * o.vx + o.vy * o.vy);
      if (v === 0) continue;
      moving = true;
      const dv = FRICTION * DT;
      if (v <= dv) { o.vx = 0; o.vy = 0; continue; }
      const k = (v - dv) / v; o.vx *= k; o.vy *= k;
      o.x += o.vx * DT; o.y += o.vy * DT;
      for (const [px, py, pr] of POCKETS) { const dx = o.x - px, dy = o.y - py; if (dx * dx + dy * dy < pr * pr) { o.in = true; o.vx = 0; o.vy = 0; ev.potted.push(o.n); break; } }
      if (o.in) continue;
      const mouthX = o.y < 8 || o.y > H - 8, mouthY = o.x < 8 || o.x > W - 8 || (o.x > W / 2 - 6.5 && o.x < W / 2 + 6.5);
      if (!mouthX) { if (o.x < R) { o.x = R; o.vx = -o.vx * CUSHION; ev.cushions++; } else if (o.x > W - R) { o.x = W - R; o.vx = -o.vx * CUSHION; ev.cushions++; } }
      if (!mouthY) { if (o.y < R) { o.y = R; o.vy = -o.vy * CUSHION; ev.cushions++; } else if (o.y > H - R) { o.y = H - R; o.vy = -o.vy * CUSHION; ev.cushions++; } }
      if (o.x < -12 || o.x > W + 12 || o.y < -12 || o.y > H + 12) { o.in = true; o.vx = 0; o.vy = 0; ev.potted.push(o.n); }
    }
    for (let i = 0; i < b.length; i++) {
      const A = b[i]; if (A.in) continue;
      for (let j = i + 1; j < b.length; j++) {
        const Bb = b[j]; if (Bb.in) continue;
        const dx = Bb.x - A.x, dy = Bb.y - A.y, d2 = dx * dx + dy * dy;
        if (d2 >= 4 * R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, rel = (A.vx - Bb.vx) * nx + (A.vy - Bb.vy) * ny;
        if (rel > 0) { A.vx -= rel * nx; A.vy -= rel * ny; Bb.vx += rel * nx; Bb.vy += rel * ny; if (ev.first == null && (A.n === 0 || Bb.n === 0)) ev.first = A.n === 0 ? Bb.n : A.n; }
        const push = (2 * R - d) / 2; A.x -= nx * push; A.y -= ny * push; Bb.x += nx * push; Bb.y += ny * push;
      }
    }
    if (onFrame && step % 10 === 0) onFrame(b);
    if (!moving) break;
  }
  if (onFrame) onFrame(b);
  return { balls: b.map(o => ({ n: o.n, x: o.x, y: o.y, in: o.in })), ev };
}
export function placeOk(st, x, y) {
  if (!(x >= R && x <= W - R && y >= R && y <= H - R)) return false;
  if (!st.broke && x > HEAD[0]) return false; // break: behind the head string
  return st.balls.every(o => o.in || o.n === 0 || (o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) >= 4 * R * R);
}
/** The referee: move = {dx, dy, power, cue?:{x,y}} */
export function apply(prev, seat, move, names = []) {
  if (prev.winner != null) throw new Error('This game is over.');
  if (seat !== prev.turn) throw new Error('It’s not your turn.');
  const st = JSON.parse(JSON.stringify(prev)), who = names[seat] || 'Player ' + (seat + 1), opp = 1 - seat;
  let start = st.balls;
  if (st.inHand) {
    const c = move.cue || {}; if (!placeOk(st, Number(c.x), Number(c.y))) throw new Error('Place the cue ball on an open spot' + (st.broke ? '.' : ' behind the line.'));
    start = start.map(o => o.n === 0 ? { ...o, x: Number(c.x), y: Number(c.y), in: false } : o);
  }
  const shot = { dx: Number(move.dx), dy: Number(move.dy), power: Number(move.power) };
  if (!isFinite(shot.dx) || !isFinite(shot.dy) || !isFinite(shot.power)) throw new Error('Aim and shoot.');
  const { balls, ev } = simulate(start, shot);
  st.shot = { start, ...shot }; st.n++;
  const breaking = !st.broke; st.broke = true;
  const mine = st.groups[seat], potted = ev.potted.filter(n => n !== 0);
  const scratch = ev.potted.includes(0), eight = potted.includes(8);
  let foul = scratch ? 'scratched' : ev.first == null ? 'missed every ball' : (mine && group(ev.first) !== mine && !(group(ev.first) === 'eight' && balls.filter(o => o.n !== 0 && o.n !== 8 && group(o.n) === mine).every(o => o.in))) ? 'hit the wrong ball first' : (!mine && ev.first === 8 && !breaking) ? 'hit the 8 first' : null;
  st.balls = balls;
  const left = g => st.balls.filter(o => group(o.n) === g && !o.in).length;
  if (eight) {
    if (breaking) { const e = st.balls.find(o => o.n === 8); e.in = false; e.x = FOOT[0]; e.y = FOOT[1]; st.msg = 'The 8 dropped on the break, so it goes back on the spot.'; }
    else { const cleared = mine && left(mine) === 0; st.winner = cleared && !foul ? seat : opp; st.msg = st.winner === seat ? who + ' sank the 8. ' + who + ' wins!' : who + (cleared ? ' fouled on the 8.' : ' sank the 8 too early.') + ' ' + (names[opp] || 'Opponent') + ' wins!'; st.inHand = false; return st; }
  }
  if (!mine && !foul && !breaking) { const g = potted.map(group).find(g => g === 'solids' || g === 'stripes'); if (g) { st.groups[seat] = g; st.groups[opp] = g === 'solids' ? 'stripes' : 'solids'; } }
  const now = st.groups[seat];
  const good = potted.some(n => n !== 8 && (!now || group(n) === now));
  if (scratch) { const c = st.balls.find(o => o.n === 0); c.in = true; }
  if (foul) { st.turn = opp; st.inHand = true; st.msg = who + ' ' + foul + '. ' + (names[opp] || 'Opponent') + ' has ball in hand.'; }
  else if (good) { st.inHand = false; st.msg = who + ' sank ' + potted.filter(n => n !== 8).length + (st.groups[seat] && !mine ? ' and takes ' + st.groups[seat] : '') + '. Shoot again.'; }
  else { st.turn = opp; st.inHand = false; st.msg = (potted.length ? who + ' sank the other group’s ball.' : who + ' missed.') + ' ' + (names[opp] || 'Opponent') + '’s turn.'; }
  return st;
}
