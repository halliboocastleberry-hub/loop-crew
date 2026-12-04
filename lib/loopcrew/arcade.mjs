// Loop Arcade — turn-based games with your crew: Pool (8-ball), Loop Cards and Checkers. (Solitaire is single-player, in the app.)
// The server is the referee: it keeps the game, checks every move with the same rules the app uses,
// and only ever shows each player their own cards. No coins, no betting, no ads.
import { json, first, run, rows, readJson, rateLimit, randomHex, nowSeconds, DeliveryError } from "../portal/core.mjs";
import { pub, notify, usersMap, blockedEither, canDM } from "./api.mjs";
import * as checkers from "../../public/loopcrew/arcade/checkers.js";
import * as cards from "../../public/loopcrew/arcade/cards.js";
import * as pool from "../../public/loopcrew/arcade/pool.js";

const now = nowSeconds;
const bad = (m, s = 400) => { throw new DeliveryError(m, s); };
export const GAMES = { pool: { name: "Pool", min: 2, max: 2 }, cards: { name: "Loop Cards", min: 2, max: 4 }, checkers: { name: "Checkers", min: 2, max: 2 } };
const RULES = { pool, cards, checkers };
const rand = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; };

let ready = false;
async function ensureArcade(env) {
  if (ready) return;
  await env.DB.batch([
    "CREATE TABLE IF NOT EXISTS lc_games (id TEXT PRIMARY KEY, kind TEXT NOT NULL, host TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'waiting', state TEXT, version INTEGER NOT NULL DEFAULT 0, turn_user TEXT, winner TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)",
    "CREATE TABLE IF NOT EXISTS lc_game_players (game_id TEXT NOT NULL, user_id TEXT NOT NULL, seat INTEGER NOT NULL, status TEXT NOT NULL, PRIMARY KEY(game_id, user_id))",
    "CREATE INDEX IF NOT EXISTS lc_game_players_user ON lc_game_players(user_id, status)",
  ].map(s => env.DB.prepare(s)));
  ready = true;
}
async function players(env, gid) { return rows(env, "SELECT user_id, seat, status FROM lc_game_players WHERE game_id=? ORDER BY seat", gid); }
async function gameOut(env, me, g, full = true) {
  const ps = await players(env, g.id), um = await usersMap(env, ps.map(p => p.user_id));
  const seat = ps.find(p => p.user_id === me.id && p.status === "joined")?.seat ?? -1;
  const seated = ps.filter(p => p.status === "joined");
  let state = null;
  if (full && g.state) { const s = JSON.parse(g.state); state = g.kind === "cards" ? cards.view(s, seated.findIndex(p => p.user_id === me.id)) : s; }
  return {
    id: g.id, kind: g.kind, name: GAMES[g.kind].name, status: g.status, version: g.version, host: g.host === me.id,
    players: ps.map(p => ({ ...pub(um.get(p.user_id)), seat: p.seat, status: p.status })).filter(p => p.id),
    you: seated.findIndex(p => p.user_id === me.id), yourTurn: g.status === "active" && g.turn_user === me.id, winner: g.winner ? pub(um.get(g.winner)) : null,
    state, updated: g.updated_at, invited: ps.some(p => p.user_id === me.id && p.status === "invited"), seat,
  };
}
async function startGame(env, g) {
  const seated = (await players(env, g.id)).filter(p => p.status === "joined");
  await run(env, "DELETE FROM lc_game_players WHERE game_id=? AND status!='joined'", g.id); // unanswered invites drop off once the game starts
  const st = g.kind === "cards" ? cards.init(seated.length, rand) : g.kind === "pool" ? pool.init(rand) : checkers.init();
  await run(env, "UPDATE lc_games SET status='active', state=?, version=version+1, turn_user=?, updated_at=? WHERE id=?", JSON.stringify(st), seated[0].user_id, now(), g.id);
  for (const p of seated.slice(1)) await notify(env, p.user_id, "arcade", g.host, g.id, "started " + GAMES[g.kind].name + ". Game on!");
}

export async function handleArcade(request, env, me, seg, url) {
  await ensureArcade(env);
  const m = request.method, [, b, c] = seg, t = now();
  if (!me || !me.handle) bad("Sign in to Loop Crew first.", 401);
  if (!b && m === "GET") {
    const mine = await rows(env, "SELECT g.* FROM lc_games g JOIN lc_game_players p ON p.game_id=g.id AND p.user_id=? WHERE g.status!='cancelled' AND (g.status!='done' OR g.updated_at>?) ORDER BY g.updated_at DESC LIMIT 40", me.id, t - 14 * 86400);
    const out = []; for (const g of mine) out.push(await gameOut(env, me, g, false));
    return json({ games: out, kinds: GAMES });
  }
  if (!b && m === "POST") {
    const body = await readJson(request, 4096), kind = String(body.kind || "");
    if (!GAMES[kind]) bad("Pick a game.");
    if (!await rateLimit(env, "lc-game", me.id, 40, 86400)) bad("That’s a lot of new games today.", 429);
    const handles = [...new Set((Array.isArray(body.invite) ? body.invite : []).map(h => String(h || "").replace(/^@/, "").toLowerCase()).filter(Boolean))].slice(0, GAMES[kind].max - 1);
    if (!handles.length) bad("Invite someone from your crew to play.");
    const id = "gam_" + randomHex(9), invited = [];
    for (const h of handles) {
      const u = await first(env, "SELECT * FROM lc_users WHERE handle=? AND deleted_at IS NULL AND suspended=0", h);
      if (!u || u.id === me.id || u.demo || await blockedEither(env, me.id, u.id) || !(await canDM(env, me, u))) bad("You can’t invite @" + h + " right now. You can invite people you can message.");
      invited.push(u);
    }
    await run(env, "INSERT INTO lc_games (id,kind,host,created_at,updated_at) VALUES (?,?,?,?,?)", id, kind, me.id, t, t);
    await run(env, "INSERT INTO lc_game_players (game_id,user_id,seat,status) VALUES (?,?,0,'joined')", id, me.id);
    for (const [i, u] of invited.entries()) { await run(env, "INSERT INTO lc_game_players (game_id,user_id,seat,status) VALUES (?,?,?,'invited')", id, u.id, i + 1); await notify(env, u.id, "arcade", me.id, id, "invited you to play " + GAMES[kind].name); }
    return json({ id });
  }
  const g = await first(env, "SELECT * FROM lc_games WHERE id=?", String(b));
  if (!g) bad("That game isn’t here.", 404);
  const me_p = await first(env, "SELECT seat, status FROM lc_game_players WHERE game_id=? AND user_id=?", g.id, me.id);
  if (!me_p) bad("That game isn’t yours.", 403);
  if (!c && m === "GET") {
    if (Number(url.searchParams.get("v")) === g.version && g.status !== "waiting") return json({ same: true, version: g.version });
    return json({ game: await gameOut(env, me, g) });
  }
  if (c === "join" && m === "POST") {
    if (g.status !== "waiting") bad("That game already started.", 409);
    await run(env, "UPDATE lc_game_players SET status='joined' WHERE game_id=? AND user_id=?", g.id, me.id);
    await run(env, "UPDATE lc_games SET updated_at=?, version=version+1 WHERE id=?", t, g.id);
    await notify(env, g.host, "arcade", me.id, g.id, "joined your " + GAMES[g.kind].name + " game");
    const ps = await players(env, g.id);
    if (GAMES[g.kind].max === 2 || ps.every(p => p.status === "joined")) await startGame(env, g); // two-player games start right away
    return json({ game: await gameOut(env, me, await first(env, "SELECT * FROM lc_games WHERE id=?", g.id)) });
  }
  if (c === "decline" && m === "POST") {
    await run(env, "DELETE FROM lc_game_players WHERE game_id=? AND user_id=? AND status='invited'", g.id, me.id);
    if (g.status === "waiting" && !(await players(env, g.id)).some(p => p.user_id !== g.host)) await run(env, "UPDATE lc_games SET status='cancelled', updated_at=? WHERE id=?", t, g.id);
    return json({ ok: true });
  }
  if (c === "start" && m === "POST") {
    if (g.host !== me.id) bad("Only the person who made the game can start it.", 403);
    if (g.status !== "waiting") bad("Already started.", 409);
    if ((await players(env, g.id)).filter(p => p.status === "joined").length < GAMES[g.kind].min) bad("Wait for someone to join first.");
    await startGame(env, g); return json({ game: await gameOut(env, me, await first(env, "SELECT * FROM lc_games WHERE id=?", g.id)) });
  }
  if (c === "move" && m === "POST") {
    if (g.status !== "active") bad(g.status === "done" ? "This game is over." : "The game hasn’t started yet.", 409);
    const body = await readJson(request, 4096);
    if (Number(body.version) !== g.version) bad("The game moved on. Take another look.", 409);
    const seated = (await players(env, g.id)).filter(p => p.status === "joined"), seat = seated.findIndex(p => p.user_id === me.id);
    if (seat < 0) bad("You’re not playing in this game.", 403);
    const um = await usersMap(env, seated.map(p => p.user_id)), names = seated.map(p => (um.get(p.user_id)?.name || "Player").split(" ")[0]);
    let st;
    try { st = RULES[g.kind].apply(JSON.parse(g.state), seat, body.move || {}, names, rand); } catch (er) { bad(er.message || "That move isn’t allowed."); }
    const turnUser = seated[st.turn]?.user_id || null, winner = st.winner != null ? seated[st.winner].user_id : null;
    const res = await env.DB.prepare("UPDATE lc_games SET state=?, version=version+1, turn_user=?, winner=?, status=?, updated_at=? WHERE id=? AND version=?").bind(JSON.stringify(st), turnUser, winner, winner ? "done" : "active", t, g.id, g.version).run();
    if (!res.meta?.changes && res.meta?.changes !== undefined) bad("The game moved on. Take another look.", 409);
    if (winner) { for (const p of seated) if (p.user_id !== me.id) await notify(env, p.user_id, "arcade", winner, g.id, (winner === p.user_id ? "You won " : "won ") + GAMES[g.kind].name + "!"); }
    else if (turnUser && turnUser !== me.id) await notify(env, turnUser, "arcade", me.id, g.id, "played. Your turn in " + GAMES[g.kind].name);
    return json({ game: await gameOut(env, me, await first(env, "SELECT * FROM lc_games WHERE id=?", g.id)) });
  }
  if (c === "resign" && m === "POST") {
    if (g.status === "done") return json({ ok: true });
    if (g.status === "waiting") { if (g.host !== me.id) bad("Decline the invite instead."); await run(env, "UPDATE lc_games SET status='cancelled', updated_at=? WHERE id=?", t, g.id); return json({ ok: true }); }
    const seated = (await players(env, g.id)).filter(p => p.status === "joined");
    if (seated.length === 2) { const other = seated.find(p => p.user_id !== me.id); await run(env, "UPDATE lc_games SET status='done', winner=?, version=version+1, updated_at=? WHERE id=?", other.user_id, t, g.id); await notify(env, other.user_id, "arcade", me.id, g.id, "left the game. You win " + GAMES[g.kind].name + "!"); }
    else { // card games with more players keep going without them
      const st = JSON.parse(g.state), seat = seated.findIndex(p => p.user_id === me.id); st.deck.push(...st.hands[seat]); st.hands.splice(seat, 1); st.n--; if (st.turn >= st.n) st.turn = 0; else if (st.turn > seat) st.turn--; st.log.push("A player left the game.");
      await run(env, "DELETE FROM lc_game_players WHERE game_id=? AND user_id=?", g.id, me.id);
      const rest = seated.filter(p => p.user_id !== me.id); for (const [i, p] of rest.entries()) await run(env, "UPDATE lc_game_players SET seat=? WHERE game_id=? AND user_id=?", i, g.id, p.user_id);
      await run(env, "UPDATE lc_games SET state=?, turn_user=?, version=version+1, updated_at=? WHERE id=?", JSON.stringify(st), rest[st.turn].user_id, t, g.id);
    }
    return json({ ok: true });
  }
  return null;
}
