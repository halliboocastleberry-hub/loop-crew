// Loop Arcade — Pool, Loop Cards, Checkers (play with your crew) and Solitaire (just you).
// Multiplayer games are refereed by Loop Crew's server with the same rules as this file uses to draw them.
import { $, $$, esc, B, state, icon, api, toast, fail, sheet, closeX, avatar, prof, store } from './lc-core.js';
import * as checkers from './arcade/checkers.js';
import * as cards from './arcade/cards.js';
import * as pool from './arcade/pool.js';

const go = (p, o) => state.go(p, o);
const ART = {
  pool: '<svg viewBox="0 0 120 80" aria-hidden="true"><rect x="4" y="8" width="112" height="64" rx="10" fill="#0d6b4a" stroke="#5a3a1e" stroke-width="6"/><circle cx="34" cy="40" r="7" fill="#fff"/><circle cx="78" cy="40" r="7" fill="#f5c400"/><circle cx="90" cy="33" r="7" fill="#1c5bd8"/><circle cx="90" cy="47" r="7" fill="#111"/><circle cx="102" cy="40" r="7" fill="#d8261c"/></svg>',
  cards: '<svg viewBox="0 0 120 80" aria-hidden="true"><g transform="rotate(-14 50 60)"><rect x="28" y="12" width="36" height="54" rx="7" fill="#ff3ea0"/></g><g transform="rotate(0 60 60)"><rect x="42" y="10" width="36" height="54" rx="7" fill="#14c4b0"/></g><g transform="rotate(14 70 60)"><rect x="56" y="12" width="36" height="54" rx="7" fill="#f3b92b"/><ellipse cx="74" cy="39" rx="11" ry="7" fill="none" stroke="#fff" stroke-width="3"/></g></svg>',
  checkers: '<svg viewBox="0 0 120 80" aria-hidden="true"><rect x="20" y="4" width="80" height="72" rx="6" fill="#2a1a12"/>' + Array.from({ length: 16 }, (_, i) => { const r = Math.floor(i / 4), c = i % 4; return (r + c) % 2 ? '<rect x="' + (20 + c * 20) + '" y="' + (4 + r * 18) + '" width="20" height="18" fill="#c9a06a"/>' : ''; }).join('') + '<circle cx="50" cy="31" r="7" fill="#d8261c"/><circle cx="70" cy="49" r="7" fill="#111" stroke="#666"/></svg>',
  solitaire: '<svg viewBox="0 0 120 80" aria-hidden="true"><rect x="14" y="14" width="30" height="44" rx="5" fill="#fff"/><rect x="46" y="20" width="30" height="44" rx="5" fill="#fff"/><rect x="78" y="26" width="30" height="44" rx="5" fill="#fff"/><text x="29" y="44" font-size="20" text-anchor="middle" fill="#111">&#9824;&#xFE0E;</text><text x="61" y="50" font-size="20" text-anchor="middle" fill="#d8261c">&#9829;&#xFE0E;</text><text x="93" y="56" font-size="20" text-anchor="middle" fill="#111">&#9827;&#xFE0E;</text></svg>',
};
const ABOUT = { pool: ['Pool', '8-ball with a friend. Aim, set your power, shoot.', 2], cards: ['Loop Cards', 'Match the color or number. Call Loop! on your last card. 2 to 4 players.', 4], checkers: ['Checkers', 'Classic checkers. Jump to capture, reach the end to crown a king.', 2], solitaire: ['Solitaire', 'Just you and the deck. Build each suit from Ace to King.', 1] };

// ---------- hub ----------
export async function arcade(m) {
  const d = await api('/api/lc/arcade');
  const yourTurn = d.games.filter(g => g.yourTurn), invites = d.games.filter(g => g.invited && g.status === 'waiting');
  m.innerHTML = '<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px"><h1 style="margin:0;font-size:1.6rem">Loop Arcade</h1></div>' +
    '<p class="banner-note">' + icon('game') + 'Play with your crew. Games keep your place, so take your turn whenever you’re ready. No coins or betting.</p>' +
    (invites.length ? '<section class="card"><h2 class="card-h">' + icon('bell') + 'Game invites</h2><div class="list">' + invites.map(g => { const h = g.players.find(p => p.seat === 0); return '<div class="li">' + avatar(h, 'sm') + '<span class="grow"><b>' + esc(h?.name || '') + '</b> invited you to <b>' + esc(g.name) + '</b></span><button class="btn sm" data-ga="join" data-id="' + g.id + '">Play</button><button class="btn sm ghost" data-ga="decline" data-id="' + g.id + '">No thanks</button></div>'; }).join('') + '</div></section>' : '') +
    '<div class="arcade-grid">' + Object.entries(ABOUT).map(([k, [n, about, max]]) => '<button type="button" class="card game-tile" data-ga="new" data-k="' + k + '"><span class="game-art">' + ART[k] + '</span><b>' + n + '</b><small class="dim">' + about + '</small><span class="pill">' + (max === 1 ? 'Just you' : max === 2 ? '2 players' : '2 to 4 players') + '</span></button>').join('') + '</div>' +
    '<section class="card"><h2 class="card-h">' + icon('game') + 'Your games</h2><div class="list">' + (d.games.filter(g => !g.invited || g.status !== 'waiting').map(g => { const opp = g.players.filter(p => g.you < 0 || p.seat !== g.players.find(x => x.id === state.me.id)?.seat); return '<a class="li" href="' + B + '/arcade/' + g.id + '">' + '<span class="game-mini">' + ART[g.kind] + '</span><span class="grow"><b>' + esc(g.name) + '</b> with ' + esc(opp.map(p => p.name.split(' ')[0]).join(', ') || 'your crew') + '<small class="dim" style="display:block">' + (g.status === 'waiting' ? 'Waiting for players' : g.status === 'done' ? (g.winner ? (g.winner.id === state.me.id ? 'You won' : esc(g.winner.name.split(' ')[0]) + ' won') : 'Finished') : g.yourTurn ? 'Your turn' : 'Their turn') + '</small></span>' + (g.yourTurn ? '<span class="pill live-pill">Your turn</span>' : '') + '</a>'; }).join('') || '<p class="dim">No games yet. Pick one above and invite your crew.</p>') + '</div></section>';
  m.onclick = async e => {
    const b = e.target.closest('[data-ga]'); if (!b) return;
    try {
      if (b.dataset.ga === 'new') return b.dataset.k === 'solitaire' ? go(B + '/arcade/solitaire') : inviteSheet(b.dataset.k);
      if (b.dataset.ga === 'join') { await api('/api/lc/arcade/' + b.dataset.id + '/join', { method: 'POST' }); go(B + '/arcade/' + b.dataset.id); }
      if (b.dataset.ga === 'decline') { await api('/api/lc/arcade/' + b.dataset.id + '/decline', { method: 'POST' }); go(B + '/arcade', { replace: true }); }
    } catch (er) { fail(er); }
  };
  if (yourTurn.length) document.title = '(' + yourTurn.length + ') Loop Arcade';
}
async function inviteSheet(kind) {
  const [name, , max] = ABOUT[kind];
  let crew = []; try { crew = (await api('/api/lc/u/' + state.me.handle + '/following')).people.filter(p => !p.demo); } catch { /* type a handle instead */ }
  const s = sheet('<h2>' + esc(name) + closeX + '</h2><p class="dim" style="margin:0">Invite ' + (max === 2 ? 'one person' : 'up to ' + (max - 1) + ' people') + ' from your crew.</p>' +
    (crew.length ? '<div class="list pick">' + crew.slice(0, 40).map(p => '<label class="li"><input type="checkbox" value="' + esc(p.handle) + '">' + avatar(p, 'sm') + '<span class="grow"><b>' + esc(p.name) + '</b><small class="dim" style="display:block">@' + esc(p.handle) + '</small></span></label>').join('') + '</div>' : '') +
    '<label class="f">Or type a handle<input class="inp" name="h" data-mic data-nomic autocapitalize="off" spellcheck="false" placeholder="@handle"></label><button class="btn" data-go>' + icon('game') + 'Send invite</button>', { label: 'Invite to ' + name });
  s.addEventListener('change', e => { if (e.target.type === 'checkbox' && $$('input:checked', s).length > max - 1) { e.target.checked = false; toast(name + ' is for ' + max + ' players.'); } });
  s.querySelector('[data-go]').onclick = async () => {
    const list = $$('input:checked', s).map(i => i.value).concat(s.querySelector('[name=h]').value.split(/[\s,]+/).filter(Boolean));
    try { const d = await api('/api/lc/arcade', { method: 'POST', body: { kind, invite: list } }); s.remove(); toast('Invite sent. The game starts when they join.'); go(B + '/arcade/' + d.id); } catch (er) { fail(er); }
  };
}

// ---------- one game ----------
export async function game(m, id) {
  if (id === 'solitaire') return solitaire(m);
  let g; try { g = (await api('/api/lc/arcade/' + id)).game; } catch (er) { m.innerHTML = '<div class="card empty">' + icon('game') + '<b>' + esc(er.message) + '</b><a class="btn sm" href="' + B + '/arcade">Loop Arcade</a></div>'; return; }
  const view = { m, g, pool: { n: -1 } };
  m.innerHTML = '<section class="card arcade-game ' + g.kind + '"><div class="room-top"><a class="ib" href="' + B + '/arcade" aria-label="Back to Loop Arcade">' + icon('back') + '</a><span class="game-mini">' + ART[g.kind] + '</span><div class="grow"><b>' + esc(g.name) + '</b><small class="dim" data-status></small></div><button class="btn sm ghost" data-gx="resign">' + (g.status === 'waiting' && g.host ? 'Cancel' : 'Leave game') + '</button></div><div data-board></div><p class="dim tiny" data-msg></p></section>';
  const paint = () => {
    const g2 = view.g, st = m.querySelector('[data-status]');
    const names = g2.players.filter(p => p.status === 'joined').map(p => p.name.split(' ')[0]);
    st.textContent = g2.status === 'waiting' ? 'Waiting for ' + g2.players.filter(p => p.status === 'invited').map(p => p.name.split(' ')[0]).join(', ') + ' to join' : g2.status === 'done' ? (g2.winner ? (g2.winner.id === state.me.id ? 'You won!' : g2.winner.name.split(' ')[0] + ' won') : 'Game over') : g2.yourTurn ? 'Your turn' : (names[g2.state?.turn] || 'Their') + '’s turn';
    if (g2.status === 'waiting') { m.querySelector('[data-board]').innerHTML = '<div class="card empty" style="box-shadow:none">' + ART[g2.kind] + '<b>Invite sent</b><p>' + esc(g2.players.map(p => p.name.split(' ')[0] + (p.status === 'invited' ? ' (invited)' : '')).join(', ')) + '</p>' + (g2.host && g2.kind === 'cards' && g2.players.filter(p => p.status === 'joined').length >= 2 ? '<button class="btn" data-gx="start">Start now</button>' : '') + (g2.invited ? '<button class="btn" data-gx="join">Play</button>' : '') + '</div>'; return; }
    if (g2.kind === 'checkers') paintCheckers(view);
    if (g2.kind === 'cards') paintCards(view);
    if (g2.kind === 'pool') paintPool(view);
  };
  view.paint = paint;
  view.move = async mv => { try { const d = await api('/api/lc/arcade/' + id + '/move', { method: 'POST', body: { version: view.g.version, move: mv } }); view.g = d.game; paint(); } catch (er) { if (er.status === 409) await refresh(); fail(er); } };
  const refresh = async () => { try { const d = await api('/api/lc/arcade/' + id + '?v=' + view.g.version); if (!d.same) { view.g = d.game; paint(); } } catch { /* try again */ } };
  m.querySelector('.arcade-game').addEventListener('click', async e => {
    const b = e.target.closest('[data-gx]'); if (!b) return;
    try {
      if (b.dataset.gx === 'resign') { if (!confirm(view.g.status === 'active' ? 'Leave this game? ' + (view.g.players.length === 2 ? 'The other player wins.' : '') : 'Cancel this game?')) return; await api('/api/lc/arcade/' + id + '/resign', { method: 'POST' }); go(B + '/arcade'); }
      if (b.dataset.gx === 'start') { view.g = (await api('/api/lc/arcade/' + id + '/start', { method: 'POST' })).game; paint(); }
      if (b.dataset.gx === 'join') { view.g = (await api('/api/lc/arcade/' + id + '/join', { method: 'POST' })).game; paint(); }
    } catch (er) { fail(er); }
  });
  paint();
  const timer = setInterval(() => { if (!document.hidden && !view.busy) refresh(); }, 2000);
  state.onLeave = () => { clearInterval(timer); cancelAnimationFrame(view.raf); };
}

// ---------- checkers ----------
function paintCheckers(v) {
  const g = v.g, st = g.state, seat = g.you, flip = seat === 1, board = v.m.querySelector('[data-board]');
  const legal = g.yourTurn ? checkers.legalMoves(st, seat) : [];
  const sel = v.sel != null && legal.some(x => x.from === v.sel) ? v.sel : st.chain >= 0 && g.yourTurn ? st.chain : null;
  const targets = legal.filter(x => x.from === sel).map(x => x.to);
  let html = '<div class="ck-board' + (flip ? ' flip' : '') + '">';
  for (let k = 0; k < 64; k++) {
    const i = flip ? 63 - k : k, r = Math.floor(i / 8), c = i % 8, dark = (r + c) % 2 === 1, ch = st.board[i];
    const movable = legal.some(x => x.from === i);
    html += '<button type="button" class="sq' + (dark ? ' d' : '') + (i === sel ? ' sel' : '') + (targets.includes(i) ? ' tgt' : '') + (st.last && st.last.includes(i) ? ' last' : '') + '" data-i="' + i + '"' + (dark ? '' : ' tabindex="-1"') + ' aria-label="' + (ch === '.' ? 'empty' : (ch.toLowerCase() === 'r' ? 'red' : 'black') + (ch === ch.toUpperCase() ? ' king' : '')) + '">' + (ch !== '.' ? '<span class="pc ' + (ch.toLowerCase() === 'r' ? 'red' : 'blk') + (ch === ch.toUpperCase() ? ' king' : '') + (movable ? ' can' : '') + '">' + (ch === ch.toUpperCase() ? icon('crown') : '') + '</span>' : '') + '</button>';
  }
  board.innerHTML = html + '</div><p class="dim" style="text-align:center;margin:8px 0 0">You play <b>' + (seat === 0 ? 'red' : 'black') + '</b>. ' + (g.status === 'active' && g.yourTurn ? (legal.some(x => x.jump != null) ? 'You have a jump, so you must take it.' : 'Tap a piece, then where it goes.') : '') + '</p>';
  board.onclick = e => {
    const sq = e.target.closest('[data-i]'); if (!sq || !g.yourTurn) return; const i = +sq.dataset.i;
    if (targets.includes(i)) { v.sel = null; v.move({ from: sel, to: i }); return; }
    if (legal.some(x => x.from === i)) { v.sel = i; paintCheckers(v); }
  };
}

// ---------- Loop Cards ----------
const cardHtml = (card, extra = '') => {
  const c = cards.parse(card), val = c.value;
  const face = val === 'skip' ? '<svg viewBox="0 0 24 24" class="cv"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M6.5 17.5 17.5 6.5" stroke="currentColor" stroke-width="2.6"/></svg>' : val === 'flip' ? '<svg viewBox="0 0 24 24" class="cv"><path d="M4 9h13l-3.5-3.5M20 15H7l3.5 3.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' : val === 'draw2' ? '+2' : val === 'swap' ? '<span class="quad"></span>' : val === 'swap4' ? '<span class="quad"></span><i>+4</i>' : val;
  return '<span class="lcard ' + c.color + '" ' + extra + '><span class="cn">' + (val.length > 1 ? (val === 'draw2' ? '+2' : val === 'swap4' ? '+4' : '') : val) + '</span><span class="oval">' + face + '</span><span class="cl2">' + esc(cards.label(card)) + '</span></span>';
};
function paintCards(v) {
  const g = v.g, st = g.state, board = v.m.querySelector('[data-board]'), me = g.you;
  const seated = g.players.filter(p => p.status === 'joined');
  const myTurn = g.yourTurn && st.winner == null;
  board.innerHTML = '<div class="cards-table"><div class="opps">' + seated.map((p, i) => i === me ? '' : '<div class="opp' + (st.turn === i ? ' on' : '') + '">' + avatar(p, 'sm') + '<b>' + esc(p.name.split(' ')[0]) + '</b><span class="backs">' + Array.from({ length: Math.min(st.counts[i], 12) }, () => '<i></i>').join('') + '</span><small>' + st.counts[i] + ' card' + (st.counts[i] === 1 ? '' : 's') + '</small>' + (st.uncalled === i ? '<button class="btn sm gold" data-cx="catch">Catch!</button>' : '') + '</div>').join('') + '</div>' +
    '<div class="pile-row"><button type="button" class="deck" data-cx="draw"' + (myTurn && st.drawn < 0 ? '' : ' disabled') + ' aria-label="Draw a card"><span class="lcard back"><span class="oval"></span></span><small>' + st.deck + ' left</small></button>' + cardHtml(st.top, 'aria-label="Top card"') + '<span class="now-color ' + st.color + '">' + esc(st.color) + '</span></div>' +
    '<div class="turn-line">' + (st.winner != null ? '<b>' + esc(seated[st.winner]?.name.split(' ')[0] || '') + ' wins!</b>' : myTurn ? '<b>Your turn.</b> ' + (st.drawn >= 0 ? 'Play the card you drew, or pass.' : 'Play a matching card or draw.') : esc(seated[st.turn]?.name.split(' ')[0] || '') + ' is playing…') + '</div>' +
    '<div class="hand">' + st.myHand.map((c, i) => { const ok = myTurn && cards.playable({ ...st, discard: [st.top] }, c) && (st.drawn < 0 || st.drawn === i); return '<button type="button" class="hc' + (ok ? ' ok' : '') + (st.drawn === i ? ' drawn' : '') + '" data-cx="play" data-i="' + i + '"' + (ok ? '' : ' aria-disabled="true"') + '>' + cardHtml(c) + '</button>'; }).join('') + '</div>' +
    '<div class="row wrap" style="justify-content:center">' + (myTurn && st.myHand.length === 2 ? '<label class="chip loopcall"><input type="checkbox" data-loop' + (v.loop ? ' checked' : '') + '> Loop! (call it before your last card)</label>' : '') + (myTurn && st.drawn >= 0 ? '<button class="btn ghost" data-cx="pass">Pass</button>' : '') + '</div>' +
    '<div class="game-log">' + st.log.map(l => '<div>' + esc(l) + '</div>').join('') + '</div></div>';
  board.querySelector('[data-loop]')?.addEventListener('change', e => { v.loop = e.target.checked; });
  board.onclick = async e => {
    const b = e.target.closest('[data-cx]'); if (!b) return; const a = b.dataset.cx;
    if (a === 'draw') return v.move({ draw: true });
    if (a === 'pass') return v.move({ pass: true });
    if (a === 'catch') return v.move({ catch: true });
    if (a === 'play') {
      if (!b.classList.contains('ok')) return toast(myTurn ? 'That card doesn’t match. Match the color or the number.' : 'Wait for your turn.');
      const i = +b.dataset.i, card = st.myHand[i], loop = !!v.loop; v.loop = false;
      if (cards.parse(card).color === 'wild') {
        const s = sheet('<h2>Pick a color' + closeX + '</h2><div class="color-pick">' + cards.COLORS.map(c => '<button type="button" class="' + c + '" data-c="' + c + '">' + c + '</button>').join('') + '</div>', { label: 'Pick a color' });
        s.onclick = ev => { const c = ev.target.closest('[data-c]'); if (!c) return; s.remove(); v.move({ play: i, color: c.dataset.c, loop }); };
      } else v.move({ play: i, loop });
    }
  };
}

// ---------- Pool ----------
const BALL = { 1: '#f5c400', 2: '#1c5bd8', 3: '#d8261c', 4: '#6d2fb8', 5: '#ff7a1a', 6: '#13894f', 7: '#7a1d1d', 8: '#111111' };
const ballColor = n => BALL[n > 8 ? n - 8 : n] || '#fff';
function paintPool(v) {
  const g = v.g, st = g.state, board = v.m.querySelector('[data-board]'), me = g.you;
  const seated = g.players.filter(p => p.status === 'joined');
  if (!board.querySelector('canvas')) {
    board.innerHTML = '<div class="pool-wrap"><div class="pool-players" data-pp></div><canvas class="pool" width="1080" height="580" aria-label="Pool table"></canvas><div class="pool-ctl" data-ctl><label>Power <input type="range" min="5" max="100" value="55" data-pow aria-label="Shot power"></label><button class="btn" data-shoot>' + icon('play') + 'Shoot</button></div><p class="dim tiny" data-tip></p></div>';
    v.aim = { x: 1, y: 0 }; v.cue = null;
    const cv = board.querySelector('canvas'), pt = e => { const r = cv.getBoundingClientRect(), k = (pool.W + 20) / r.width; return { x: (e.clientX - r.left) * k - 10, y: (e.clientY - r.top) * k - 10 }; };
    let dragging = false;
    const aimAt = e => {
      const s = v.g.state, p = pt(e); if (!v.g.yourTurn || v.anim) return;
      if (s.inHand && !v.cue) { if (pool.placeOk(s, p.x, p.y)) { v.cue = p; drawTable(v, cv); } else toast(s.broke ? 'Pick an open spot for the cue ball.' : 'Place the cue ball behind the line on the left.'); return; }
      const c = v.cue || s.balls.find(b => b.n === 0); const dx = p.x - c.x, dy = p.y - c.y; if (dx * dx + dy * dy < 1) return; v.aim = { x: dx, y: dy }; drawTable(v, cv);
    };
    cv.addEventListener('pointerdown', e => { dragging = true; cv.setPointerCapture(e.pointerId); aimAt(e); });
    cv.addEventListener('pointermove', e => { if (dragging && !(v.g.state.inHand && !v.cue)) aimAt(e); });
    cv.addEventListener('pointerup', () => { dragging = false; });
    board.querySelector('[data-shoot]').onclick = () => {
      const s = v.g.state; if (!v.g.yourTurn || v.anim) return;
      if (s.inHand && !v.cue) return toast('Tap the table to place the cue ball first.');
      const power = board.querySelector('[data-pow]').value / 100;
      const mv = { dx: v.aim.x, dy: v.aim.y, power }; if (s.inHand) mv.cue = v.cue;
      v.cue = null; v.move(mv);
    };
  }
  const cv = board.querySelector('canvas');
  board.querySelector('[data-pp]').innerHTML = seated.map((p, i) => '<span class="pp' + (st.turn === i && st.winner == null ? ' on' : '') + '">' + avatar(p, 'xs') + esc(p.name.split(' ')[0]) + (st.groups[i] ? ' · ' + st.groups[i] : '') + '</span>').join('');
  board.querySelector('[data-ctl]').hidden = !(g.yourTurn && st.winner == null);
  board.querySelector('[data-tip]').textContent = st.msg + (g.yourTurn && st.winner == null ? (st.inHand && !v.cue ? ' Tap the table to place the cue ball.' : ' Drag on the table to aim.') : '');
  if (st.shot && st.n !== v.pool.n) {
    const first = v.pool.n === -1; v.pool.n = st.n;
    if (!first) { // replay the shot exactly as the referee ran it
      const frames = []; pool.simulate(st.shot.start, st.shot, b => frames.push(b.map(o => ({ n: o.n, x: o.x, y: o.y, in: o.in }))));
      let f = 0; v.anim = true; v.busy = true;
      const step = () => { if (f < frames.length) { drawTable(v, cv, frames[f]); f += 1; v.raf = requestAnimationFrame(step); } else { v.anim = false; v.busy = false; drawTable(v, cv); } };
      step(); return;
    }
  }
  if (!v.anim) drawTable(v, cv);
}
function drawTable(v, cv, balls) {
  const s = v.g.state, x = cv.getContext('2d'), k = cv.width / (pool.W + 20);
  x.setTransform(k, 0, 0, k, 10 * k, 10 * k);
  x.fillStyle = '#4a2c14'; x.fillRect(-10, -10, pool.W + 20, pool.H + 20);
  x.fillStyle = '#0d6b4a'; x.fillRect(0, 0, pool.W, pool.H);
  x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = .5; x.beginPath(); x.moveTo(pool.HEAD[0], 0); x.lineTo(pool.HEAD[0], pool.H); x.stroke();
  x.fillStyle = '#050505'; for (const [px, py, pr] of pool.POCKETS) { x.beginPath(); x.arc(Math.min(pool.W, Math.max(0, px)), Math.min(pool.H, Math.max(0, py)), pr * .85, 0, 7); x.fill(); }
  let list = balls || s.balls;
  if (!balls && s.inHand && v.cue) list = list.map(o => o.n === 0 ? { ...o, x: v.cue.x, y: v.cue.y, in: false } : o);
  for (const o of list) {
    if (o.in) continue;
    x.beginPath(); x.arc(o.x, o.y, pool.R, 0, 7); x.fillStyle = o.n === 0 ? '#f8f5ee' : o.n > 8 ? '#f8f5ee' : ballColor(o.n); x.fill();
    if (o.n > 8) { x.save(); x.beginPath(); x.arc(o.x, o.y, pool.R, 0, 7); x.clip(); x.fillStyle = ballColor(o.n); x.fillRect(o.x - pool.R, o.y - pool.R * .55, pool.R * 2, pool.R * 1.1); x.restore(); }
    if (o.n) { x.beginPath(); x.arc(o.x, o.y, pool.R * .45, 0, 7); x.fillStyle = '#fff'; x.fill(); x.fillStyle = '#111'; x.font = 'bold 2.4px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(o.n), o.x, o.y + .1); }
  }
  if (!balls && v.g.yourTurn && s.winner == null && !(s.inHand && !v.cue)) { // aim line
    const c = v.cue || s.balls.find(o => o.n === 0); if (c && !c.in) { const len = Math.sqrt(v.aim.x * v.aim.x + v.aim.y * v.aim.y) || 1; x.strokeStyle = 'rgba(255,255,255,.7)'; x.setLineDash([2, 2]); x.lineWidth = .5; x.beginPath(); x.moveTo(c.x, c.y); x.lineTo(c.x + v.aim.x / len * 120, c.y + v.aim.y / len * 120); x.stroke(); x.setLineDash([]); x.strokeStyle = '#d9b77c'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(c.x - v.aim.x / len * 6, c.y - v.aim.y / len * 6); x.lineTo(c.x - v.aim.x / len * 70, c.y - v.aim.y / len * 70); x.stroke(); }
  }
}

// ---------- Solitaire (just you) ----------
const SUITS = [['s', '♠︎', 'blk'], ['h', '♥︎', 'red'], ['d', '♦︎', 'red'], ['c', '♣︎', 'blk']];
const RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const colorOf = s => s === 'h' || s === 'd' ? 'red' : 'blk';
function deal() {
  const d = []; for (const [s] of SUITS) for (let r = 1; r <= 13; r++) d.push({ s, r, up: false });
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  const tab = Array.from({ length: 7 }, (_, i) => { const col = d.splice(0, i + 1); col[col.length - 1].up = true; return col; });
  return { stock: d, waste: [], found: [[], [], [], []], tab, moves: 0, started: Date.now() };
}
function solitaire(m) {
  let g = null; try { g = JSON.parse(store.get('lc-solitaire') || 'null'); } catch { g = null; }
  if (!g || !g.tab) g = deal();
  let sel = null; // {from:'waste'|'tab'|'found', i, k}
  const save = () => { try { store.set('lc-solitaire', JSON.stringify(g)); } catch { /* private mode */ } };
  const cardEl = (c, attrs = '') => c.up ? '<span class="sc ' + colorOf(c.s) + '" ' + attrs + '><b>' + RANK[c.r] + '</b><i>' + SUITS.find(x => x[0] === c.s)[1] + '</i><em>' + SUITS.find(x => x[0] === c.s)[1] + '</em></span>' : '<span class="sc down" ' + attrs + '></span>';
  const canFound = (c, f) => f.length ? f[f.length - 1].s === c.s && f[f.length - 1].r === c.r - 1 : c.r === 1;
  const canTab = (c, col) => col.length ? (col[col.length - 1].up && colorOf(col[col.length - 1].s) !== colorOf(c.s) && col[col.length - 1].r === c.r + 1) : c.r === 13;
  const take = s => s.from === 'waste' ? [g.waste[g.waste.length - 1]] : s.from === 'found' ? [g.found[s.i][g.found[s.i].length - 1]] : g.tab[s.i].slice(s.k);
  const remove = s => { if (s.from === 'waste') g.waste.pop(); else if (s.from === 'found') g.found[s.i].pop(); else { g.tab[s.i].splice(s.k); const col = g.tab[s.i]; if (col.length) col[col.length - 1].up = true; } };
  const tryMove = (s, to) => {
    const cs = take(s); if (!cs[0]) return false;
    if (to.kind === 'found') { if (cs.length !== 1 || !canFound(cs[0], g.found[to.i])) return false; remove(s); g.found[to.i].push(cs[0]); }
    else { if (!canTab(cs[0], g.tab[to.i])) return false; remove(s); g.tab[to.i].push(...cs); }
    g.moves++; return true;
  };
  const auto = s => { const cs = take(s); if (cs.length !== 1) return false; for (let i = 0; i < 4; i++) if (tryMove(s, { kind: 'found', i })) return true; return false; };
  const won = () => g.found.every(f => f.length === 13);
  const paint = () => {
    save();
    m.innerHTML = '<section class="card arcade-game solitaire"><div class="room-top"><a class="ib" href="' + B + '/arcade" aria-label="Back to Loop Arcade">' + icon('back') + '</a><span class="game-mini">' + ART.solitaire + '</span><div class="grow"><b>Solitaire</b><small class="dim">' + g.moves + ' moves · tap a card, then where it goes · double-tap sends it home</small></div><button class="btn sm ghost" data-sx="new">New game</button></div>' +
      '<div class="sol"><div class="sol-top"><button type="button" class="slot" data-sx="stock" aria-label="Draw">' + (g.stock.length ? '<span class="sc down"></span>' : '<span class="sc empty">' + icon('loop') + '</span>') + '</button><div class="slot">' + (g.waste.length ? cardEl(g.waste[g.waste.length - 1], 'data-sx="pick" data-from="waste"' + (sel?.from === 'waste' ? ' data-sel' : '')) : '<span class="sc empty"></span>') + '</div><span class="slot gap"></span>' +
      g.found.map((f, i) => '<div class="slot" data-sx="found" data-i="' + i + '">' + (f.length ? cardEl(f[f.length - 1], 'data-sx="pick" data-from="found" data-i="' + i + '"') : '<span class="sc empty">' + SUITS[i][1] + '</span>') + '</div>').join('') + '</div>' +
      '<div class="sol-tab">' + g.tab.map((col, i) => '<div class="col" data-sx="col" data-i="' + i + '">' + (col.length ? col.map((c, k) => cardEl(c, c.up ? 'data-sx="pick" data-from="tab" data-i="' + i + '" data-k="' + k + '"' + (sel?.from === 'tab' && sel.i === i && k >= sel.k ? ' data-sel' : '') : '')).join('') : '<span class="sc empty"></span>') + '</div>').join('') + '</div></div>' +
      (won() ? '<div class="card empty" style="box-shadow:none"><b>You won in ' + g.moves + ' moves!</b><button class="btn" data-sx="share">Share my win</button></div>' : '') + '</section>';
  };
  m.onclick = e => {
    const b = e.target.closest('[data-sx]'); if (!b) { sel = null; paint(); return; } const a = b.dataset.sx;
    if (a === 'new') { if (g.moves && !won() && !confirm('Start a new game?')) return; g = deal(); sel = null; return paint(); }
    if (a === 'share') { import('./lc-core.js').then(c => c.composer({ preset: { body: 'Just won Solitaire in ' + g.moves + ' moves on Loop Arcade. Who wants a game?' } })); return; }
    if (a === 'stock') { if (g.stock.length) { const c = g.stock.pop(); c.up = true; g.waste.push(c); } else { g.stock = g.waste.reverse().map(c => ({ ...c, up: false })); g.waste = []; } sel = null; g.moves++; return paint(); }
    if (a === 'pick') {
      const s = { from: b.dataset.from, i: +b.dataset.i, k: +b.dataset.k };
      if (sel && !(sel.from === s.from && sel.i === s.i)) { const to = s.from === 'found' ? { kind: 'found', i: s.i } : s.from === 'tab' ? { kind: 'tab', i: s.i } : null; if (to && tryMove(sel, to)) { sel = null; return paint(); } }
      if (e.detail >= 2 && auto(s)) { sel = null; return paint(); }
      sel = sel && sel.from === s.from && sel.i === s.i && sel.k === s.k ? null : s; return paint();
    }
    if ((a === 'found' || a === 'col') && sel) { if (tryMove(sel, { kind: a === 'found' ? 'found' : 'tab', i: +b.dataset.i })) sel = null; return paint(); }
  };
  paint();
}
