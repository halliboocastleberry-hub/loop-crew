// Loop Arcade — Checkers rules (American: 8x8, captures are required, multi-jumps, kings). Shared by the app and the server.
// Board: 64 characters, row 0 at the top. 'r'/'R' = seat 0 (bottom, moves up, goes first), 'b'/'B' = seat 1 (top, moves down).
export function init() {
  let s = '';
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) s += (r + c) % 2 === 1 ? (r < 3 ? 'b' : r > 4 ? 'r' : '.') : '.';
  return { board: s, turn: 0, chain: -1, winner: null, last: null, moves: 0 };
}
const own = (ch, seat) => ch !== '.' && (seat === 0 ? ch.toLowerCase() === 'r' : ch.toLowerCase() === 'b');
const dirs = ch => ch === 'R' || ch === 'B' ? [-1, 1] : ch === 'r' ? [-1] : [1];
function stepsFrom(board, i, seat, capturesOnly) {
  const ch = board[i], r = Math.floor(i / 8), c = i % 8, out = [];
  for (const dr of dirs(ch)) for (const dc of [-1, 1]) {
    const r1 = r + dr, c1 = c + dc, r2 = r + 2 * dr, c2 = c + 2 * dc;
    if (r1 < 0 || r1 > 7 || c1 < 0 || c1 > 7) continue;
    const m = board[r1 * 8 + c1];
    if (m === '.' && !capturesOnly) out.push({ from: i, to: r1 * 8 + c1 });
    else if (m !== '.' && !own(m, seat) && r2 >= 0 && r2 <= 7 && c2 >= 0 && c2 <= 7 && board[r2 * 8 + c2] === '.') out.push({ from: i, to: r2 * 8 + c2, jump: r1 * 8 + c1 });
  }
  return out;
}
export function legalMoves(st, seat = st.turn) {
  if (st.winner != null || seat !== st.turn) return [];
  if (st.chain >= 0) return stepsFrom(st.board, st.chain, seat, true).filter(m => m.jump != null);
  let all = [];
  for (let i = 0; i < 64; i++) if (own(st.board[i], seat)) all = all.concat(stepsFrom(st.board, i, seat, false));
  const caps = all.filter(m => m.jump != null);
  return caps.length ? caps : all;
}
export function apply(st, seat, move) {
  const ok = legalMoves(st, seat).find(m => m.from === move.from && m.to === move.to);
  if (!ok) throw new Error('That move isn’t allowed.');
  const b = st.board.split(''); let ch = b[ok.from]; b[ok.from] = '.';
  if (ok.jump != null) b[ok.jump] = '.';
  const row = Math.floor(ok.to / 8); let crowned = false;
  if (ch === 'r' && row === 0) { ch = 'R'; crowned = true; } if (ch === 'b' && row === 7) { ch = 'B'; crowned = true; }
  b[ok.to] = ch;
  const next = { ...st, board: b.join(''), last: [ok.from, ok.to], moves: st.moves + 1, chain: -1 };
  if (ok.jump != null && !crowned && stepsFrom(next.board, ok.to, seat, true).some(m => m.jump != null)) { next.chain = ok.to; return next; } // keep jumping
  next.turn = 1 - seat;
  if (!legalMoves(next, next.turn).length) next.winner = seat; // no pieces or no moves left
  return next;
}
