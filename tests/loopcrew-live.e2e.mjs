// Loop Crew live: Loop Rooms (audio), Go Live (video) connection notes, roles, chat, hearts; Loop Arcade games.
// (was: Stories (audience, rings, views, likes, replies, viewers, delete), Crew Notes (audience, reply -> DM),
// profile song / Voice Intro / intro video, link recognition, notification read + dedupe + inline requests, story/note privacy.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PORT = 9700 + Math.floor(Math.random() * 100), MOCK = PORT + 150, BASE = "http://localhost:" + PORT, MOCKB = "http://127.0.0.1:" + MOCK;
const STATE = fs.mkdtempSync(path.join(os.tmpdir(), "ss-lcl-"));
let server;
test.before(async () => {
  server = spawn(process.execPath, ["dev/local.mjs"], { env: { ...process.env, PORT: String(PORT), MOCK_PORT: String(MOCK), STATE_DIR: STATE, LOOPCREW_TESTERS: "*@example.com" }, stdio: ["ignore", "pipe", "pipe"] });
  await new Promise((res, rej) => { server.stdout.on("data", d => { if (String(d).includes("SiteStyles local")) res(); }); server.on("exit", rej); setTimeout(() => rej(new Error("no start")), 15000); });
});
test.after(() => server?.kill());
const codeFor = async e => /code is (\d{6})/.exec((await (await fetch(MOCKB + "/__mock/emails")).json()).filter(x => x.to[0] === e).pop().text)[1];
async function join(email, handle, extra = {}) {
  const c = { ck: "" };
  c.req = async (p, { method = "GET", body, raw, headers = {} } = {}) => { const h = { Origin: BASE, Cookie: c.ck, ...headers }; if (body !== undefined) h["Content-Type"] = "application/json"; const r = await fetch(BASE + p, { method, headers: h, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) }); for (const s of r.headers.getSetCookie?.() || []) if (s.startsWith("lc_sid=")) c.ck = s.split(";")[0]; return r; };
  c.json = async (p, o) => { const r = await c.req(p, o); let data = null; try { data = await r.json(); } catch {} return { status: r.status, data }; };
  await c.json("/api/lc/auth/code", { method: "POST", body: { email } });
  await c.json("/api/lc/auth/verify", { method: "POST", body: { email, code: await codeFor(email) } });
  await c.json("/api/lc/onboard", { method: "POST", body: { name: handle, handle, birthYear: 1990, terms: true, ...extra } });
  return c;
}
const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
const MP3 = Uint8Array.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 0, ...new Array(200).fill(0)]);

test("Loop Rooms and Go Live", async () => {
  const a = await join("owner@example.com", "boss"), b = await join("u.b@example.com", "bee"), c = await join("u.c@example.com", "cee");
  const teen = await join("u.teen@example.com", "teeny", { birthYear: new Date().getFullYear() - 15 });
  await b.json("/api/lc/u/boss/tapin", { method: "POST" });
  assert.equal((await teen.json("/api/lc/rooms")).status, 403, "teen accounts can't use live rooms yet");
  const r = (await a.json("/api/lc/rooms", { method: "POST", body: { kind: "room", title: "Night chat" } })).data.id; assert.ok(r);
  assert.ok((await b.json("/api/lc/notifications")).data.notifications.some(n => n.kind === "live" && n.target === r), "crew notified");
  assert.equal((await b.json("/api/lc/rooms?kind=room")).data.rooms[0].id, r);
  assert.equal((await b.json(`/api/lc/rooms/${r}/poll`)).status, 409, "must join first");
  const j = (await b.json(`/api/lc/rooms/${r}/join`, { method: "POST" })).data.room;
  assert.equal(j.people.find(p => p.handle === "bee").role, "listener");
  // connection notes go only to the person they're for
  const bee = j.people.find(p => p.handle === "bee").id, boss = j.people.find(p => p.handle === "boss").id;
  await a.json(`/api/lc/rooms/${r}/signal`, { method: "POST", body: { to: bee, kind: "offer", payload: "{\"x\":1}" } });
  let pb = (await b.json(`/api/lc/rooms/${r}/poll`)).data; assert.equal(pb.signals.length, 1); assert.equal(pb.signals[0].from, boss);
  assert.equal((await b.json(`/api/lc/rooms/${r}/poll`)).data.signals.length, 0, "notes are delivered once");
  // hand, promote, chat, hearts
  await b.json(`/api/lc/rooms/${r}/me`, { method: "POST", body: { hand: true } });
  assert.equal((await b.json(`/api/lc/rooms/${r}/role`, { method: "POST", body: { user: bee, role: "speaker" } })).status, 403, "only the host promotes");
  await a.json(`/api/lc/rooms/${r}/role`, { method: "POST", body: { user: bee, role: "speaker" } });
  let room = (await a.json(`/api/lc/rooms/${r}/poll`)).data.room; const sp = room.people.find(p => p.id === bee); assert.equal(sp.role, "speaker"); assert.equal(sp.hand, false); assert.equal(sp.muted, true, "new speakers start muted");
  await b.json(`/api/lc/rooms/${r}/chat`, { method: "POST", body: { text: "hey" } }); await b.json(`/api/lc/rooms/${r}/chat`, { method: "POST", body: { heart: true } });
  const ch = (await a.json(`/api/lc/rooms/${r}/poll?after=0`)).data; assert.ok(ch.chat.some(x => x.text === "hey")); assert.equal(ch.room.hearts, 1);
  // remove
  await c.json(`/api/lc/rooms/${r}/join`, { method: "POST" }); const cee = (await c.json(`/api/lc/rooms/${r}/poll`)).data.room.people.find(p => p.handle === "cee").id;
  await a.json(`/api/lc/rooms/${r}/role`, { method: "POST", body: { user: cee, role: "remove" } });
  assert.equal((await c.json(`/api/lc/rooms/${r}/poll`)).status, 409, "removed people are out");
  // crew-only live
  const lv = (await a.json("/api/lc/rooms", { method: "POST", body: { kind: "live", audience: "crew" } })).data.id;
  assert.equal((await a.json(`/api/lc/rooms/${r}`)).data.room.status, "ended", "one live room at a time: starting live ended the audio room");
  assert.equal((await c.json(`/api/lc/rooms/${lv}/join`, { method: "POST" })).status, 403, "crew-only live hidden from non-crew");
  assert.equal((await b.json(`/api/lc/rooms/${lv}/join`, { method: "POST" })).data.room.people.find(p => p.handle === "bee").role, "viewer");
  await a.json(`/api/lc/rooms/${lv}/end`, { method: "POST" });
  assert.equal((await b.json(`/api/lc/rooms/${lv}/poll`)).data.ended, true);
});

test("Loop Arcade", async () => {
  const a = await join("owner2@example.com", "ann"), b = await join("u.b2@example.com", "ben"), c = await join("u.c2@example.com", "cat"), d = await join("u.d2@example.com", "dee");
  assert.equal((await a.json("/api/lc/arcade", { method: "POST", body: { kind: "chess", invite: ["ben"] } })).status, 400);
  assert.equal((await a.json("/api/lc/arcade", { method: "POST", body: { kind: "checkers", invite: [] } })).status, 400, "needs someone to play with");
  // checkers
  const ck = (await a.json("/api/lc/arcade", { method: "POST", body: { kind: "checkers", invite: ["ben"] } })).data.id;
  assert.ok((await b.json("/api/lc/notifications")).data.notifications.some(n => n.kind === "arcade" && n.target === ck));
  assert.equal((await c.json(`/api/lc/arcade/${ck}`)).status, 403, "strangers can't see the game");
  let g = (await b.json(`/api/lc/arcade/${ck}/join`, { method: "POST" })).data.game; assert.equal(g.status, "active");
  g = (await a.json(`/api/lc/arcade/${ck}`)).data.game; assert.equal(g.yourTurn, true);
  assert.equal((await b.json(`/api/lc/arcade/${ck}/move`, { method: "POST", body: { version: g.version, move: { from: 40, to: 33 } } })).status, 400, "not your turn");
  assert.equal((await a.json(`/api/lc/arcade/${ck}/move`, { method: "POST", body: { version: g.version, move: { from: 40, to: 24 } } })).status, 400, "illegal move refused");
  const mv = (await a.json(`/api/lc/arcade/${ck}/move`, { method: "POST", body: { version: g.version, move: { from: 40, to: 33 } } })).data.game; assert.equal(mv.yourTurn, false);
  assert.equal((await a.json(`/api/lc/arcade/${ck}/move`, { method: "POST", body: { version: g.version, move: { from: 42, to: 35 } } })).status, 409, "stale version refused");
  assert.equal((await b.json(`/api/lc/arcade/${ck}?v=${mv.version}`)).data.same, true);
  await b.json(`/api/lc/arcade/${ck}/resign`, { method: "POST" });
  assert.equal((await a.json(`/api/lc/arcade/${ck}`)).data.game.winner.handle, "ann");
  // Loop Cards with 3 players: you only ever see your own hand
  const lc = (await a.json("/api/lc/arcade", { method: "POST", body: { kind: "cards", invite: ["ben", "cat"] } })).data.id;
  await b.json(`/api/lc/arcade/${lc}/join`, { method: "POST" });
  assert.equal((await a.json(`/api/lc/arcade/${lc}`)).data.game.status, "waiting");
  g = (await a.json(`/api/lc/arcade/${lc}/start`, { method: "POST" })).data.game; assert.equal(g.status, "active");
  assert.equal(g.players.length, 2, "unanswered invites drop off when the host starts");
  assert.equal(g.state.myHand.length, 7); assert.deepEqual(g.state.counts, [7, 7]); assert.equal(g.state.hands, undefined, "other hands never sent");
  const gb = (await b.json(`/api/lc/arcade/${lc}`)).data.game; assert.notDeepEqual(gb.state.myHand, g.state.myHand);
  const dr = (await a.json(`/api/lc/arcade/${lc}/move`, { method: "POST", body: { version: g.version, move: { draw: true } } })).data.game;
  assert.ok(dr.state.myHand.length === 8);
  // pool
  const pl = (await a.json("/api/lc/arcade", { method: "POST", body: { kind: "pool", invite: ["dee"] } })).data.id;
  await d.json(`/api/lc/arcade/${pl}/join`, { method: "POST" });
  g = (await a.json(`/api/lc/arcade/${pl}`)).data.game; assert.equal(g.state.inHand, true);
  assert.equal((await a.json(`/api/lc/arcade/${pl}/move`, { method: "POST", body: { version: g.version, move: { dx: 1, dy: 0, power: 1, cue: { x: 200, y: 60 } } } })).status, 400, "break from behind the line");
  const sh = (await a.json(`/api/lc/arcade/${pl}/move`, { method: "POST", body: { version: g.version, move: { dx: 1, dy: 0.02, power: 1, cue: { x: 60, y: 63 } } } })).data.game;
  assert.equal(sh.state.n, 1); assert.ok(sh.state.shot); assert.ok(sh.state.msg);
  const list = (await a.json("/api/lc/arcade")).data.games; assert.ok(list.length >= 3);
});
