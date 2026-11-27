// Loop Crew update: Stories (audience, rings, views, likes, replies, viewers, delete), Crew Notes (audience, reply -> DM),
// profile song / Voice Intro / intro video, link recognition, notification read + dedupe + inline requests, story/note privacy.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PORT = 9300 + Math.floor(Math.random() * 100), MOCK = PORT + 150, BASE = "http://localhost:" + PORT, MOCKB = "http://127.0.0.1:" + MOCK;
const STATE = fs.mkdtempSync(path.join(os.tmpdir(), "ss-lcu-"));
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

test("Loop Crew update", async () => {
  const a = await join("owner@example.com", "boss", { type: "business" }), b = await join("u.b@example.com", "bee"), c = await join("u.c@example.com", "cee");
  await b.json("/api/lc/u/boss/tapin", { method: "POST" });
  const img = await (await a.req("/api/lc/media", { method: "POST", raw: PNG, headers: { "Content-Type": "image/png" } })).json();
  // stories
  assert.equal((await a.json("/api/lc/stories", { method: "POST", body: { media: "nope" } })).status, 400);
  const st = await a.json("/api/lc/stories", { method: "POST", body: { media: img.key, caption: "hi", audience: "everyone" } }); assert.equal(st.status, 200);
  const st2 = await a.json("/api/lc/stories", { method: "POST", body: { media: img.key, audience: "top10" } });
  let tray = (await b.json("/api/lc/stories")).data.tray; assert.equal(tray[0].handle, "boss"); assert.equal(tray[0].story, "unseen");
  let list = (await b.json("/api/lc/stories/u/boss")).data; assert.equal(list.stories.length, 1, "top10-only story hidden from non-top10");
  assert.equal((await c.json("/api/lc/stories/u/boss")).data.stories.length, 1, "public profile: everyone story visible");
  await b.json(`/api/lc/stories/${st.data.id}/view`, { method: "POST" });
  assert.equal((await b.json("/api/lc/stories")).data.tray[0].story, "seen");
  assert.equal((await b.json(`/api/lc/stories/${st.data.id}/like`, { method: "POST" })).data.liked, true);
  const rep = await b.json(`/api/lc/stories/${st.data.id}/reply`, { method: "POST", body: { text: "nice" } }); assert.ok(rep.data.convo);
  assert.match((await a.json(`/api/lc/messages/${rep.data.convo}`)).data.messages[0].body, /Replied to your story: nice/);
  const vw = (await a.json(`/api/lc/stories/${st.data.id}/viewers`)).data.viewers; assert.equal(vw[0].handle, "bee"); assert.equal(vw[0].liked, true);
  assert.equal((await b.json(`/api/lc/stories/${st.data.id}/viewers`)).status, 403);
  await a.json("/api/lc/u/bee/top10", { method: "POST" }); await b.json("/api/lc/top10/respond", { method: "POST", body: { handle: "boss", action: "approve" } });
  assert.equal((await b.json("/api/lc/stories/u/boss")).data.stories.length, 2, "Top 10 sees top10 stories");
  const feedAuthor = (await b.json("/api/lc/feed?tab=latest")).data.posts; // story ring travels with authors
  await a.json("/api/lc/posts", { method: "POST", body: { body: "ring test" } });
  assert.ok((await b.json("/api/lc/feed?tab=latest")).data.posts.find(p => p.author.handle === "boss").author.story);
  assert.equal((await a.json(`/api/lc/stories/${st2.data.id}`, { method: "DELETE" })).status, 200);
  await a.json("/api/lc/me", { method: "PATCH", body: { privacy: "private" } });
  assert.equal((await c.json("/api/lc/stories/u/boss")).data.stories.length, 0, "private profiles only show stories to their crew");
  await a.json("/api/lc/me", { method: "PATCH", body: { privacy: "public" } });
  // notes
  assert.equal((await a.json("/api/lc/notes", { method: "PUT", body: { text: "New drop Friday", audience: "crew" } })).status, 200);
  assert.equal((await b.json("/api/lc/notes")).data.notes[0].text, "New drop Friday");
  assert.equal((await c.json("/api/lc/notes")).data.notes.length, 0, "crew-only note hidden from non-crew");
  const nr = await b.json("/api/lc/notes/boss/reply", { method: "POST", body: { text: "What time?" } }); assert.ok(nr.data.convo);
  assert.equal((await c.json("/api/lc/notes/boss/reply", { method: "POST", body: { text: "x" } })).status, 404);
  // music / voice / video
  assert.equal((await a.json("/api/lc/me", { method: "PATCH", body: { song: { url: "https://example.com/song" } } })).status, 400);
  await a.json("/api/lc/me", { method: "PATCH", body: { song: { url: '<iframe src="https://open.spotify.com/embed/track/4cOdK2wGLETKBW3PvgPWqT"></iframe>', title: "My jam" } } });
  let prof = (await c.json("/api/lc/u/boss")).data.profile; assert.equal(prof.song.provider, "spotify"); assert.equal(prof.song.title, "My jam");
  await a.json("/api/lc/me", { method: "PATCH", body: { song: { url: "https://youtu.be/dQw4w9WgXcQ", title: "Video song" } } });
  prof = (await c.json("/api/lc/u/boss")).data.profile; assert.equal(prof.song.provider, "youtube"); assert.equal(prof.song.id, "dQw4w9WgXcQ");
  const au = await (await a.req("/api/lc/media", { method: "POST", raw: MP3, headers: { "Content-Type": "audio/mpeg" } })).json();
  await a.json("/api/lc/me", { method: "PATCH", body: { voiceIntro: au.key, autoplay: "voice", profileVideo: "https://vimeo.com/123456789" } });
  prof = (await c.json("/api/lc/u/boss")).data.profile; assert.ok(prof.voiceIntro); assert.equal(prof.autoplay, "voice"); assert.equal(prof.profileVideo.provider, "vimeo");
  assert.equal((await a.json("/api/lc/me", { method: "PATCH", body: { voiceIntro: img.key } })).status, 400, "Voice Intro must be audio");
  assert.equal((await a.json("/api/lc/music/resolve", { method: "POST", body: { url: "https://music.apple.com/us/album/some-album/123456?i=789" } })).data.embed.provider, "apple");
  assert.equal((await a.json("/api/lc/music/search?q=love")).data.enabled, false, "search waits for the YouTube key");
  const yt = (await a.json("/api/lc/posts", { method: "POST", body: { body: "watch https://www.youtube.com/shorts/dQw4w9WgXcQ" } })).data.post; assert.equal(yt.kind, "video");
  const sp = (await a.json("/api/lc/posts", { method: "POST", body: { body: "listen https://soundcloud.com/artist/track" } })).data.post; assert.equal(sp.kind, "music");
  assert.ok((await c.json("/api/lc/u/boss/posts?tab=music")).data.posts.some(p => p.id === sp.id));
  assert.ok((await a.json("/api/lc/music/trending")).data.songs.length >= 1);
  // notifications: per-item read, inline requests, no duplicates
  const pid = yt.id;
  await b.json(`/api/lc/posts/${pid}/react`, { method: "POST" }); await b.json(`/api/lc/posts/${pid}/react`, { method: "POST" }); await b.json(`/api/lc/posts/${pid}/react`, { method: "POST" });
  let ns = (await a.json("/api/lc/notifications")).data.notifications;
  assert.equal(ns.filter(n => n.kind === "like" && n.target === pid).length, 1, "liking again doesn't stack duplicate notifications");
  await c.json("/api/lc/u/boss/top10", { method: "POST" });
  ns = (await a.json("/api/lc/notifications")).data.notifications; const req = ns.find(n => n.kind === "top10" && n.actor.handle === "cee"); assert.equal(req.pending, "top10");
  await a.json(`/api/lc/notifications/${req.id}/read`, { method: "POST" });
  ns = (await a.json("/api/lc/notifications")).data.notifications; assert.equal(ns.find(n => n.id === req.id).read, true); assert.ok(ns.some(n => !n.read), "others stay unread");
  assert.ok(ns.some(n => n.kind === "story") && ns.some(n => n.kind === "note"));
  // pre-existing data intact after deleting an account
  assert.equal((await b.json("/api/lc/me/delete", { method: "POST", body: { confirm: "DELETE" } })).status, 200);
  assert.equal((await a.json(`/api/lc/stories/${st.data.id}/viewers`)).data.viewers.length, 0);
});
