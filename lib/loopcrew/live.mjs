// Loop Crew — Loop Rooms (live audio, like Clubhouse / X Spaces) and Go Live (live video).
// Audio and video travel browser-to-browser (WebRTC, always encrypted). The server only keeps who is in the room,
// passes connection notes between browsers, and holds the room chat. Nothing is recorded.
// Costs: no streaming service is used, so a room costs only a few small database reads while it is open.
// Big audiences (Cloudflare Stream, about $1 per 1,000 minutes watched) are a later switch, only when someone is live.
// Safety: teen accounts can't host or join live rooms yet. Hosts can move people back to listening or remove them.
import { json, first, run, rows, readJson, rateLimit, randomHex, nowSeconds, DeliveryError } from "../portal/core.mjs";
import { pub, notify, usersMap, blockedEither, clean, oneLine } from "./api.mjs";

const now = nowSeconds;
const bad = (m, s = 400) => { throw new DeliveryError(m, s); };
const STALE = 35; // seconds without a check-in before someone counts as gone
export const LIMITS = { room: 40, live: 20 }; // browser-to-browser limits; bigger rooms need a streaming service
const nid = p => p + "_" + randomHex(9);

let ready = false;
async function ensureLive(env) {
  if (ready) return;
  await env.DB.batch([
    "CREATE TABLE IF NOT EXISTS lc_rooms (id TEXT PRIMARY KEY, host TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, audience TEXT NOT NULL DEFAULT 'everyone', status TEXT NOT NULL DEFAULT 'live', hearts INTEGER NOT NULL DEFAULT 0, peak INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, ended_at INTEGER)",
    "CREATE INDEX IF NOT EXISTS lc_rooms_live ON lc_rooms(status, kind, created_at)",
    "CREATE TABLE IF NOT EXISTS lc_room_people (room_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL, hand INTEGER NOT NULL DEFAULT 0, muted INTEGER NOT NULL DEFAULT 0, last_seen INTEGER NOT NULL, joined_at INTEGER NOT NULL, PRIMARY KEY(room_id, user_id))",
    "CREATE TABLE IF NOT EXISTS lc_room_signals (id INTEGER PRIMARY KEY AUTOINCREMENT, room_id TEXT NOT NULL, to_user TEXT NOT NULL, from_user TEXT NOT NULL, kind TEXT NOT NULL, payload TEXT, created_at INTEGER NOT NULL)",
    "CREATE INDEX IF NOT EXISTS lc_room_signals_to ON lc_room_signals(room_id, to_user, id)",
    "CREATE TABLE IF NOT EXISTS lc_room_chat (id INTEGER PRIMARY KEY AUTOINCREMENT, room_id TEXT NOT NULL, user_id TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'text', text TEXT, created_at INTEGER NOT NULL)",
    "CREATE INDEX IF NOT EXISTS lc_room_chat_room ON lc_room_chat(room_id, id)",
  ].map(s => env.DB.prepare(s)));
  ready = true;
}

const canSeeRoom = async (env, me, r) => {
  if (r.host === me.id) return true;
  if (await blockedEither(env, me.id, r.host)) return false;
  if (r.audience === "crew") return !!(await first(env, "SELECT 1 FROM lc_follows WHERE follower=? AND followee=? AND status='active'", me.id, r.host));
  const h = await first(env, "SELECT privacy FROM lc_users WHERE id=?", r.host);
  return h?.privacy !== "private" || !!(await first(env, "SELECT 1 FROM lc_follows WHERE follower=? AND followee=? AND status='active'", me.id, r.host));
};
async function endRoom(env, id) {
  await run(env, "UPDATE lc_rooms SET status='ended', ended_at=? WHERE id=? AND status='live'", now(), id);
  await run(env, "DELETE FROM lc_room_people WHERE room_id=?", id);
  await run(env, "DELETE FROM lc_room_signals WHERE room_id=?", id);
}
async function sweep(env) { // rooms whose host left without ending them
  const t = now();
  await run(env, "DELETE FROM lc_room_people WHERE last_seen<?", t - STALE);
  for (const r of await rows(env, "SELECT id FROM lc_rooms WHERE status='live' AND created_at<? AND NOT EXISTS (SELECT 1 FROM lc_room_people p WHERE p.room_id=lc_rooms.id AND p.user_id=lc_rooms.host)", t - 60)) await endRoom(env, r.id);
  await run(env, "DELETE FROM lc_room_signals WHERE created_at<?", t - 120);
}
async function roomOut(env, me, r) {
  const people = await rows(env, "SELECT user_id, role, hand, muted FROM lc_room_people WHERE room_id=? ORDER BY CASE role WHEN 'host' THEN 0 WHEN 'speaker' THEN 1 ELSE 2 END, joined_at", r.id);
  const um = await usersMap(env, [r.host, ...people.map(p => p.user_id)]);
  const look = new Map((await rows(env, "SELECT id, theme FROM lc_users WHERE id IN (" + [r.host, ...people.map(p => p.user_id)].map(() => "?").join(",") + ")", r.host, ...people.map(p => p.user_id))).map(x => [x.id, x.theme || "twilight"]));
  return {
    id: r.id, kind: r.kind, title: r.title, audience: r.audience, status: r.status, hearts: r.hearts, at: r.created_at,
    host: pub(um.get(r.host)), mine: r.host === me.id, limit: LIMITS[r.kind],
    people: people.map(p => ({ ...pub(um.get(p.user_id)), role: p.role, hand: !!p.hand, muted: !!p.muted, look: look.get(p.user_id) })).filter(p => p.id),
  };
}

export async function handleLive(request, env, me, seg, url) {
  await ensureLive(env);
  const m = request.method, [, b, c] = seg, t = now();
  if (!me || !me.handle) bad("Sign in to Loop Crew first.", 401);
  if (me.minor) bad("Live rooms aren’t available for teen accounts yet.", 403);
  await sweep(env);
  if (!b && m === "GET") { // rooms that are live right now
    const kind = url.searchParams.get("kind") === "live" ? "live" : "room";
    const list = await rows(env, "SELECT * FROM lc_rooms WHERE status='live' AND kind=? ORDER BY created_at DESC LIMIT 40", kind);
    const out = [];
    for (const r of list) if (await canSeeRoom(env, me, r)) { const o = await roomOut(env, me, r); out.push({ ...o, count: o.people.length, people: o.people.slice(0, 6) }); }
    return json({ rooms: out, limits: LIMITS });
  }
  if (!b && m === "POST") {
    const body = await readJson(request, 2048), kind = body.kind === "live" ? "live" : "room";
    if (!await rateLimit(env, "lc-room", me.id, 12, 86400)) bad("That’s a lot of rooms today. Try again tomorrow.", 429);
    for (const r of await rows(env, "SELECT id FROM lc_rooms WHERE host=? AND status='live'", me.id)) await endRoom(env, r.id); // one live room at a time
    const id = nid(kind === "live" ? "liv" : "rom"), title = oneLine(body.title, 80) || (kind === "live" ? me.name + " is live" : me.name + "’s Loop Room");
    const audience = body.audience === "crew" ? "crew" : "everyone";
    await run(env, "INSERT INTO lc_rooms (id,host,kind,title,audience,created_at) VALUES (?,?,?,?,?,?)", id, me.id, kind, title, audience, t);
    await run(env, "INSERT INTO lc_room_people (room_id,user_id,role,last_seen,joined_at) VALUES (?,?,'host',?,?)", id, me.id, t, t);
    if (body.notify !== false) { // let the crew know (up to 150 most recent)
      const fans = await rows(env, "SELECT follower FROM lc_follows WHERE followee=? AND status='active' ORDER BY created_at DESC LIMIT 150", me.id);
      for (const f of fans) await notify(env, f.follower, "live", me.id, id, kind === "live" ? "is live now: " + title : "opened a Loop Room: " + title);
    }
    return json({ id });
  }
  const r = await first(env, "SELECT * FROM lc_rooms WHERE id=?", String(b));
  if (!r) bad("That room isn’t here.", 404);
  if (!await canSeeRoom(env, me, r)) bad("That room isn’t open to you.", 403);
  const isHost = r.host === me.id;
  const mineRow = await first(env, "SELECT role FROM lc_room_people WHERE room_id=? AND user_id=?", r.id, me.id);
  if (!c && m === "GET") return json({ room: await roomOut(env, me, r), joined: !!mineRow });
  if (r.status !== "live") { if (c === "poll") return json({ room: await roomOut(env, me, r), ended: true }); bad("This room has ended.", 410); }
  if (c === "join" && m === "POST") {
    if (!mineRow) {
      const n = await first(env, "SELECT COUNT(*) n FROM lc_room_people WHERE room_id=?", r.id);
      if (n.n >= LIMITS[r.kind]) bad("This room is full right now.", 409);
      await run(env, "INSERT INTO lc_room_people (room_id,user_id,role,last_seen,joined_at) VALUES (?,?,?,?,?)", r.id, me.id, isHost ? "host" : r.kind === "live" ? "viewer" : "listener", t, t);
      await run(env, "UPDATE lc_rooms SET peak=MAX(peak,?) WHERE id=?", n.n + 1, r.id);
      await run(env, "INSERT INTO lc_room_chat (room_id,user_id,kind,created_at) VALUES (?,?,'joined',?)", r.id, me.id, t);
    }
    return json({ room: await roomOut(env, me, r) });
  }
  if (!mineRow) bad("Join the room first.", 409);
  if (c === "poll" && m === "GET") { // check in, get the room, new chat and my connection notes
    await run(env, "UPDATE lc_room_people SET last_seen=? WHERE room_id=? AND user_id=?", t, r.id, me.id);
    const after = Number(url.searchParams.get("after")) || 0;
    const chat = await rows(env, "SELECT id,user_id,kind,text,created_at FROM lc_room_chat WHERE room_id=? AND id>? ORDER BY id DESC LIMIT 60", r.id, after);
    const sigs = await rows(env, "SELECT id,from_user,kind,payload FROM lc_room_signals WHERE room_id=? AND to_user=? ORDER BY id", r.id, me.id);
    if (sigs.length) await run(env, "DELETE FROM lc_room_signals WHERE room_id=? AND to_user=? AND id<=?", r.id, me.id, sigs[sigs.length - 1].id);
    const cu = await usersMap(env, chat.map(x => x.user_id));
    return json({ room: await roomOut(env, me, r), chat: chat.reverse().map(x => ({ id: x.id, user: pub(cu.get(x.user_id)), kind: x.kind, text: x.text || "", at: x.created_at })), signals: sigs.map(s => ({ from: s.from_user, kind: s.kind, payload: s.payload })) });
  }
  if (c === "signal" && m === "POST") {
    const body = await readJson(request, 60000);
    if (!["offer", "answer", "bye"].includes(body.kind)) bad("Unknown note.");
    if (!await first(env, "SELECT 1 FROM lc_room_people WHERE room_id=? AND user_id=?", r.id, String(body.to))) return json({ ok: false });
    await run(env, "INSERT INTO lc_room_signals (room_id,to_user,from_user,kind,payload,created_at) VALUES (?,?,?,?,?,?)", r.id, String(body.to), me.id, body.kind, String(body.payload || "").slice(0, 50000), t);
    return json({ ok: true });
  }
  if (c === "me" && m === "POST") { // hand up / down, mic muted, step back to listening
    const body = await readJson(request, 512);
    if ("hand" in body && r.kind === "room") await run(env, "UPDATE lc_room_people SET hand=? WHERE room_id=? AND user_id=?", body.hand ? 1 : 0, r.id, me.id);
    if ("muted" in body) await run(env, "UPDATE lc_room_people SET muted=? WHERE room_id=? AND user_id=?", body.muted ? 1 : 0, r.id, me.id);
    if (body.listen && mineRow.role === "speaker") await run(env, "UPDATE lc_room_people SET role='listener', hand=0 WHERE room_id=? AND user_id=?", r.id, me.id);
    return json({ ok: true });
  }
  if (c === "role" && m === "POST") { // host: invite to speak, move back to listening, or remove
    if (!isHost) bad("Only the host can do that.", 403);
    const body = await readJson(request, 512), who = String(body.user || "");
    if (who === me.id) bad("That’s you.");
    if (body.role === "remove") { await run(env, "DELETE FROM lc_room_people WHERE room_id=? AND user_id=?", r.id, who); await run(env, "INSERT INTO lc_room_signals (room_id,to_user,from_user,kind,payload,created_at) VALUES (?,?,?,?,?,?)", r.id, who, me.id, "bye", "removed", t); return json({ ok: true }); }
    if (r.kind !== "room" || !["speaker", "listener"].includes(body.role)) bad("Pick speaker or listener.");
    await run(env, "UPDATE lc_room_people SET role=?, hand=0, muted=? WHERE room_id=? AND user_id=? AND role!='host'", body.role, body.role === "speaker" ? 1 : 0, r.id, who);
    return json({ ok: true });
  }
  if (c === "chat" && m === "POST") {
    const body = await readJson(request, 2048);
    if (body.heart) { if (!await rateLimit(env, "lc-heart", me.id, 600, 3600)) return json({ ok: true }); await run(env, "UPDATE lc_rooms SET hearts=hearts+1 WHERE id=?", r.id); await run(env, "INSERT INTO lc_room_chat (room_id,user_id,kind,created_at) VALUES (?,?,'heart',?)", r.id, me.id, t); return json({ ok: true }); }
    const text = clean(body.text, 300); if (!text) bad("Write something.");
    if (!await rateLimit(env, "lc-roomchat", me.id, 120, 600)) bad("Slow down a little.", 429);
    await run(env, "INSERT INTO lc_room_chat (room_id,user_id,kind,text,created_at) VALUES (?,?,'text',?,?)", r.id, me.id, text, t);
    return json({ ok: true });
  }
  if (c === "leave" && m === "POST") {
    if (isHost) { await endRoom(env, r.id); return json({ ended: true }); }
    await run(env, "DELETE FROM lc_room_people WHERE room_id=? AND user_id=?", r.id, me.id);
    return json({ ok: true });
  }
  if (c === "end" && m === "POST") { if (!isHost) bad("Only the host can end the room.", 403); await endRoom(env, r.id); return json({ ended: true }); }
  return null;
}
