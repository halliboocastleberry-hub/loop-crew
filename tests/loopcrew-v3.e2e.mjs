// Loop Crew v3: looks, profile tabs, videos/reposts, official handle, banner position, suggestions, collab posts, Studio sounds.
// (was: Stories (audience, rings, views, likes, replies, viewers, delete), Crew Notes (audience, reply -> DM),
// profile song / Voice Intro / intro video, link recognition, notification read + dedupe + inline requests, story/note privacy.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PORT = 9500 + Math.floor(Math.random() * 100), MOCK = PORT + 150, BASE = "http://localhost:" + PORT, MOCKB = "http://127.0.0.1:" + MOCK;
const STATE = fs.mkdtempSync(path.join(os.tmpdir(), "ss-lc3-"));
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

test("Loop Crew v3 profile + collabs", async () => {
  const a = await join("owner@example.com", "boss", { type: "creator" }), b = await join("u.b@example.com", "bee"), c = await join("u.c@example.com", "cee");
  // looks
  await a.json("/api/lc/me", { method: "PATCH", body: { theme: "emerald" } }); assert.equal((await c.json("/api/lc/u/boss")).data.profile.theme, "emerald");
  await a.json("/api/lc/me", { method: "PATCH", body: { theme: "rose" } }); assert.equal((await a.json("/api/lc/me")).data.user.theme, "rose");
  await a.json("/api/lc/me", { method: "PATCH", body: { theme: "nope" } }); assert.equal((await a.json("/api/lc/me")).data.user.theme, "twilight");
  // official handle: only the founder or a sitestyles.net mailbox
  assert.equal((await b.json("/api/lc/me", { method: "PATCH", body: { handle: "sitestyles" } })).status, 400);
  const ss = await join("hello@sitestyles.net", "sitestyles", { type: "business" });
  assert.equal((await ss.json("/api/lc/me")).data.user.handle, "sitestyles", "sitestyles.net mailbox can sign in and claim the official handle");
  const alias = await join("owner+brand@example.com", "loopcrew", { type: "business" });
  assert.equal((await alias.json("/api/lc/me")).data.user.handle, "loopcrew", "the founder's +alias can make a second, official profile");
  assert.equal((await alias.json("/api/lc/me")).data.user.admin, false, "the alias isn't an admin");
  // banner position clamps
  await a.json("/api/lc/me", { method: "PATCH", body: { bannerPos: { x: 140, y: -5, z: 9 } } });
  assert.deepEqual((await c.json("/api/lc/u/boss")).data.profile.bannerPos, { x: 100, y: 0, z: 3 });
  // biz info shows for creators
  await a.json("/api/lc/me", { method: "PATCH", body: { biz: { website: "https://sitestyles.net", about: "Tools" } } });
  assert.equal((await c.json("/api/lc/u/boss")).data.profile.biz.website, "https://sitestyles.net/");
  assert.equal((await c.json("/api/lc/u/bee")).data.profile.biz, null, "personal profiles have no business tab data");
  // videos: YouTube link posts and reposted videos; reposts tab
  const yt = (await a.json("/api/lc/posts", { method: "POST", body: { body: "Payroll Giovanni https://www.youtube.com/watch?v=dQw4w9WgXcQ" } })).data.post;
  const bv = (await b.json("/api/lc/posts", { method: "POST", body: { body: "mine https://youtu.be/dQw4w9WgXcQ" } })).data.post;
  await a.json(`/api/lc/posts/${bv.id}/loop`, { method: "POST" });
  const vids = (await c.json("/api/lc/u/boss/posts?tab=videos")).data.posts; assert.equal(vids.length, 2);
  assert.equal((await c.json("/api/lc/u/boss")).data.counts.videos, 2);
  assert.equal((await c.json("/api/lc/u/boss/posts?tab=reposts")).data.posts.length, 1);
  // @ and # suggestions
  await a.json("/api/lc/posts", { method: "POST", body: { body: "hello #loopcrewlife" } });
  assert.ok((await a.json("/api/lc/suggest?q=" + encodeURIComponent("@be"))).data.people.some(p => p.handle === "bee"));
  assert.deepEqual((await a.json("/api/lc/suggest?q=" + encodeURIComponent("#loopc"))).data.tags, ["loopcrewlife"]);
  // note on profile
  await a.json("/api/lc/notes", { method: "PUT", body: { text: "Building", audience: "everyone" } });
  assert.equal((await c.json("/api/lc/u/boss")).data.profile.note.text, "Building");
  // collab posts
  assert.equal((await a.json("/api/lc/posts", { method: "POST", body: { body: "x", collabs: ["nobody_here"] } })).status, 400);
  const cp = (await a.json("/api/lc/posts", { method: "POST", body: { body: "Our collab drop", collabs: ["@bee"] } })).data.post;
  assert.equal(cp.collabs.length, 0, "not shown until accepted");
  const nb = (await b.json("/api/lc/notifications")).data.notifications.find(n => n.kind === "postcollab");
  assert.equal(nb.pending, "postcollab"); assert.equal(nb.target, cp.id);
  assert.equal((await c.json(`/api/lc/posts/${cp.id}/collab`, { method: "POST", body: { action: "accept" } })).status, 404, "only the invited person can accept");
  await b.json(`/api/lc/posts/${cp.id}/collab`, { method: "POST", body: { action: "accept" } });
  const onBee = (await c.json("/api/lc/u/bee/posts?tab=posts")).data.posts.find(p => p.id === cp.id);
  assert.ok(onBee, "collab post shows on the collaborator's profile"); assert.equal(onBee.author.handle, "boss"); assert.equal(onBee.collabs[0].handle, "bee");
  assert.ok((await c.json("/api/lc/u/boss/posts?tab=posts")).data.posts.some(p => p.id === cp.id));
  await b.json(`/api/lc/posts/${cp.id}/collab`, { method: "POST", body: { action: "leave" } });
  assert.ok(!(await c.json("/api/lc/u/bee/posts?tab=posts")).data.posts.some(p => p.id === cp.id), "leaving removes it from their profile");
  // Studio: my sounds
  const snd = await (await a.req("/api/lc/media", { method: "POST", raw: MP3, headers: { "Content-Type": "audio/mpeg" } })).json();
  await a.json("/api/lc/me", { method: "PATCH", body: { song: { key: snd.key, title: "My jam" } } });
  assert.equal((await a.json("/api/lc/me/media?kind=audio")).data.media[0].name, "My jam");
});
