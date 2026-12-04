// Loop Arcade — Loop Cards: a match-the-color-or-number card game (our own name, colors and card art).
// The deck and every hand live on the server; each player only ever receives their own hand.
// Colors: pink, teal, gold, violet. Cards 0-9, Skip, Flip (reverse), Draw 2, Color Swap (wild), Swap + 4.
// Down to one card? Tap "Loop!" when you play your second-to-last card, or anyone can catch you and you draw 2.
export const COLORS = ['pink', 'teal', 'gold', 'violet'];
export function makeDeck() {
  const d = [];
  for (const c of COLORS) {
    d.push(c + ':0');
    for (let n = 1; n <= 9; n++) d.push(c + ':' + n, c + ':' + n);
    for (const a of ['skip', 'flip', 'draw2']) d.push(c + ':' + a, c + ':' + a);
  }
  for (let i = 0; i < 4; i++) d.push('wild:swap', 'wild:swap4');
  return d;
}
export const parse = card => { const [color, value] = card.split(':'); return { color, value }; };
function shuffle(a, rand) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function init(n, rand = Math.random) {
  const deck = shuffle(makeDeck(), rand), hands = Array.from({ length: n }, () => deck.splice(0, 7));
  let top; do { top = deck.shift(); if (parse(top).color === 'wild') deck.push(top); } while (parse(top).color === 'wild');
  return { deck, hands, discard: [top], color: parse(top).color, turn: 0, dir: 1, drawn: -1, uncalled: null, winner: null, log: ['Game on. Match the color or the number.'], n };
}
const next = (st, steps = 1) => ((st.turn + st.dir * steps) % st.n + st.n) % st.n;
export const playable = (st, card) => { const c = parse(card), t = parse(st.discard[st.discard.length - 1]); return c.color === 'wild' || c.color === st.color || c.value === t.value; };
function draw(st, seat, k, rand) {
  for (let i = 0; i < k; i++) {
    if (!st.deck.length) { const top = st.discard.pop(); st.deck = shuffle(st.discard, rand); st.discard = [top]; }
    if (!st.deck.length) break;
    st.hands[seat].push(st.deck.shift());
  }
}
const LABEL = { skip: 'Skip', flip: 'Flip', draw2: 'Draw 2', swap: 'Color Swap', swap4: 'Swap + 4' };
export const label = card => { const c = parse(card); return LABEL[c.value] || c.value; };
/** action: {play: index, color?, loop?} | {draw:true} | {pass:true} | {catch:true} */
export function apply(prev, seat, action, names = [], rand = Math.random) {
  const st = JSON.parse(JSON.stringify(prev)), who = names[seat] || 'Player ' + (seat + 1);
  if (st.winner != null) throw new Error('This game is over.');
  if (action.catch) {
    if (st.uncalled == null || st.uncalled === seat) throw new Error('Nobody to catch right now.');
    draw(st, st.uncalled, 2, rand); st.log.push(who + ' caught ' + (names[st.uncalled] || 'them') + ' without a Loop! call: draw 2.'); st.uncalled = null; return st;
  }
  if (seat !== st.turn) throw new Error('It’s not your turn.');
  st.uncalled = null;
  if (action.draw) {
    if (st.drawn >= 0) throw new Error('You already drew. Play it or pass.');
    draw(st, seat, 1, rand); const i = st.hands[seat].length - 1;
    if (playable(st, st.hands[seat][i])) { st.drawn = i; st.log.push(who + ' drew a card.'); }
    else { st.drawn = -1; st.turn = next(st); st.log.push(who + ' drew and passed.'); }
    return st;
  }
  if (action.pass) { if (st.drawn < 0) throw new Error('Draw first.'); st.drawn = -1; st.turn = next(st); st.log.push(who + ' passed.'); return st; }
  const i = Number(action.play), hand = st.hands[seat];
  if (!(i >= 0 && i < hand.length)) throw new Error('Pick a card.');
  if (st.drawn >= 0 && i !== st.drawn) throw new Error('You can only play the card you drew, or pass.');
  const card = hand[i]; if (!playable(st, card)) throw new Error('That card doesn’t match.');
  const c = parse(card);
  if (c.color === 'wild' && !COLORS.includes(action.color)) throw new Error('Pick a color.');
  hand.splice(i, 1); st.discard.push(card); st.drawn = -1;
  st.color = c.color === 'wild' ? action.color : c.color;
  st.log.push(who + ' played ' + (c.color === 'wild' ? label(card) + ' (' + st.color + ')' : c.color + ' ' + label(card)) + '.');
  if (!hand.length) { st.winner = seat; st.log.push(who + ' wins!'); return st; }
  if (hand.length === 1) { if (action.loop) st.log.push(who + ' called Loop!'); else st.uncalled = seat; }
  if (c.value === 'flip') { st.dir = -st.dir; if (st.n === 2) { st.turn = seat; return st; } }
  if (c.value === 'skip') { st.turn = next(st, 2); return st; }
  if (c.value === 'draw2' || c.value === 'swap4') { const v = next(st); draw(st, v, c.value === 'draw2' ? 2 : 4, rand); st.log.push((names[v] || 'Next player') + ' draws ' + (c.value === 'draw2' ? 2 : 4) + ' and is skipped.'); st.turn = next(st, 2); return st; }
  st.turn = next(st); return st;
}
/** What one player is allowed to see. */
export function view(st, seat) {
  return { myHand: seat >= 0 ? st.hands[seat] : [], counts: st.hands.map(h => h.length), top: st.discard[st.discard.length - 1], color: st.color, turn: st.turn, dir: st.dir, drawn: st.turn === seat ? st.drawn : -1, uncalled: st.uncalled, winner: st.winner, log: st.log.slice(-8), deck: st.deck.length, n: st.n };
}
