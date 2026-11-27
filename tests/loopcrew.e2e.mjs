// Loop Crew: separate accounts (email code), private-testing gate, onboarding + age rules, profiles & type switching,
// posts/feed/reactions/comments/Loop it/polls, Tap In follows + private approvals, Top 10 approve/merge, blocks,
// communities, messages (+ locked copies vanish on read), shop + reviews + wishlist, classes + certificates,
// creator tools (drafts, schedule, templates, collabs), reports + admin, account deletion, public SEO pages.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PORT = 9100 + Math.floor(Math.random() * 100), MOCK = PORT + 150;
const BASE = "http://localhost:" + PORT, MOCKB = "http://127.0.0.1:" + MOCK;
const codeFor = async email => /code is (\d{6})/.exec((await (await fetch(MOCKB + "/__mock/emails")).json()).filter(e => e.to[0] === email).pop().text)[1];
const STATE = fs.mkdtempSync(path.join(os.tmpdir(), "ss-lc-"));
let server;
test.before(async () => {
  server = spawn(process.execPath, ["dev/local.mjs"], { env: { ...process.env, PORT: String(PORT), MOCK_PORT: String(MOCK), STATE_DIR: STATE, LOOPCREW_TESTERS: "*@example.com" }, stdio: ["ignore", "pipe", "pipe"] });
  await new Promise((resolve, reject) => { server.stdout.on("data", d => { if (String(d).includes("SiteStyles local")) resolve(); }); server.on("exit", reject); setTimeout(() => reject(new Error("server did not start")), 15000); });
});
test.after(() => { server?.kill(); });

class Client {
  constructor() { this.cookie = ""; }
  async req(p, { method = "GET", body, raw, headers = {} } = {}) {
    const h = { Origin: BASE, ...headers }; if (this.cookie) h.Cookie = this.cookie;
    if (body !== undefined) h["Content-Type"] = "application/json";
    const r = await fetch(BASE + p, { method, headers: h, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined), redirect: "manual" });
    for (const c of r.headers.getSetCookie?.() || []) { const v = c.split(";")[0]; if (v.startsWith("lc_sid=")) this.cookie = v.endsWith("=") ? "" : v; }
    return r;
  }
  async json(p, opts) { const r = await this.req(p, opts); let data = null; try { data = await r.json(); } catch {} return { status: r.status, data }; }
}
async function join(email, handle, extra = {}) {
  const c = new Client();
  const r = await c.json("/api/lc/auth/code", { method: "POST", body: { email } }); assert.equal(r.status, 200, JSON.stringify(r.data));
  const v = await c.json("/api/lc/auth/verify", { method: "POST", body: { email, code: await codeFor(email), keep: true } }); assert.equal(v.status, 200, JSON.stringify(v.data));
  if (handle) { const o = await c.json("/api/lc/onboard", { method: "POST", body: { name: handle, handle, birthYear: 1993, type: "personal", interests: ["Music"], terms: true, ...extra } }); assert.equal(o.status, 200, JSON.stringify(o.data)); }
  c.handle = handle; return c;
}
const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));

test("Loop Crew end to end", async () => {
  // gate + auth
  assert.equal((await new Client().json("/api/lc/me")).data.user, null);
  assert.equal((await new Client().json("/api/lc/auth/code", { method: "POST", body: { email: "x@outside.com" } })).status, 403, "private testing");
  const bad = new Client(); await bad.json("/api/lc/auth/code", { method: "POST", body: { email: "kid@example.com" } }); const kc = await codeFor("kid@example.com");
  assert.equal((await bad.json("/api/lc/auth/verify", { method: "POST", body: { email: "kid@example.com", code: kc === "000000" ? "111111" : "000000" } })).status, 400);
  assert.equal((await bad.json("/api/lc/auth/verify", { method: "POST", body: { email: "kid@example.com", code: kc } })).status, 200);
  assert.equal((await bad.json("/api/lc/onboard", { method: "POST", body: { handle: "tooyoung", birthYear: new Date().getFullYear() - 10, terms: true } })).status, 403, "under 13 refused");
  assert.equal((await bad.json("/api/lc/me")).data.user, null, "under-13 account removed");

  const a = await join("owner@example.com", "halli"), b = await join("lc.b@example.com", "bee"), c = await join("lc.c@example.com", "cee");
  const teen = await join("lc.teen@example.com", "teenie", { birthYear: new Date().getFullYear() - 15 });
  const me = (await a.json("/api/lc/me")).data;
  assert.equal(me.user.handle, "halli"); assert.equal(me.user.admin, true); assert.equal(me.user.founding, true);
  assert.equal((await teen.json("/api/lc/me")).data.user.privacy, "private", "teens start private");
  assert.equal((await b.json("/api/lc/onboard", { method: "POST", body: { handle: "halli", birthYear: 1990, terms: true } })).status, 409, "handle taken");

  // demo content is labeled
  const feed0 = (await a.json("/api/lc/feed?tab=latest")).data.posts;
  assert.ok(feed0.length >= 10 && feed0.every(p => p.demo), "demo posts present and labeled");
  const demoProf = (await a.json("/api/lc/u/aaliyah.demo")).data; assert.equal(demoProf.profile.demo, true);
  assert.equal((await a.json("/api/lc/u/aaliyah.demo/tapin", { method: "POST" })).status, 400, "demo can't be followed");

  // media + posts
  const up = await a.req("/api/lc/media", { method: "POST", raw: PNG, headers: { "Content-Type": "image/png" } }); const media = await up.json();
  assert.equal(up.status, 200, JSON.stringify(media));
  assert.equal((await a.req("/api/lc/media", { method: "POST", raw: new Uint8Array([1, 2, 3]), headers: { "Content-Type": "image/png" } })).status, 400, "sniffed");
  assert.equal((await new Client().req(media.url)).status, 200, "media served");
  const p1 = (await a.json("/api/lc/posts", { method: "POST", body: { body: "Hello crew #LaunchDay @bee", media: [media.key] } })).data.post;
  assert.equal(p1.kind, "photo"); assert.equal(p1.media.length, 1);
  assert.equal((await b.json("/api/lc/notifications")).data.notifications[0].kind, "mention");
  const poll = (await b.json("/api/lc/posts", { method: "POST", body: { body: "Pick one", poll: { options: ["A", "B"] } } })).data.post;
  assert.equal((await a.json(`/api/lc/posts/${poll.id}/vote`, { method: "POST", body: { choice: 1 } })).data.post.poll.counts[1], 1);
  assert.equal((await b.json(`/api/lc/posts/${p1.id}/react`, { method: "POST" })).data.liked, true);
  assert.equal((await b.json(`/api/lc/posts/${p1.id}/save`, { method: "POST" })).data.saved, true);
  const cm = await b.json(`/api/lc/posts/${p1.id}/comments`, { method: "POST", body: { body: "Love this" } }); assert.equal(cm.status, 200);
  await a.json(`/api/lc/posts/${p1.id}/comments`, { method: "POST", body: { body: "Thank you", parent: cm.data.id } });
  assert.equal((await c.json(`/api/lc/posts/${p1.id}/comments`)).data.comments.length, 2);
  assert.equal((await c.json(`/api/lc/posts/${p1.id}/loop`, { method: "POST" })).data.looped, true);
  const got = (await a.json(`/api/lc/posts/${p1.id}`)).data.post; assert.deepEqual([got.counts.likes, got.counts.comments, got.counts.loops, got.counts.saves], [1, 2, 1, 1]);
  assert.ok((await c.json("/api/lc/u/cee/posts?tab=loops")).data.posts[0].repostOf.id === p1.id);
  assert.ok((await a.json("/api/lc/explore?q=%23launchday")).data.posts.some(p => p.id === p1.id), "hashtag search");
  assert.ok((await a.json("/api/lc/explore")).data.trending.some(t => t.tag === "launchday"));
  assert.ok((await b.json("/api/lc/saved")).data.posts.some(p => p.id === p1.id));

  // crew-only post + follow (Tap In)
  const crewOnly = (await a.json("/api/lc/posts", { method: "POST", body: { body: "crew only", visibility: "crew" } })).data.post;
  assert.equal((await c.json(`/api/lc/posts/${crewOnly.id}`)).status, 404);
  assert.equal((await c.json("/api/lc/u/halli/tapin", { method: "POST" })).data.follow, "active");
  assert.equal((await c.json(`/api/lc/posts/${crewOnly.id}`)).status, 200);
  assert.ok((await c.json("/api/lc/feed?tab=following")).data.posts.some(p => p.id === crewOnly.id));
  // private profile approval (teen)
  assert.equal((await a.json("/api/lc/u/teenie/tapin", { method: "POST" })).data.follow, "pending");
  assert.equal((await teen.json("/api/lc/connections")).data.followRequests[0].handle, "halli");
  await teen.json("/api/lc/follows/respond", { method: "POST", body: { handle: "halli", action: "approve" } });
  assert.equal((await a.json("/api/lc/u/teenie")).data.rel.follow, "active");
  assert.equal((await a.json("/api/lc/messages", { method: "POST", body: { to: ["teenie"] } })).status, 403, "adults can't DM teens who don't follow them");
  assert.equal((await teen.json("/api/lc/posts", { method: "POST", body: { body: "x", sensitive: true } })).data.post.sensitive, false);

  // Top 10: approve (one-way) and merge (two-way)
  assert.equal((await a.json("/api/lc/u/bee/top10", { method: "POST" })).data.status, "pending");
  assert.equal((await b.json("/api/lc/connections")).data.top10Requests[0].handle, "halli");
  await b.json("/api/lc/top10/respond", { method: "POST", body: { handle: "halli", action: "merge" } });
  const top = (await c.json("/api/lc/u/halli")).data.top10; assert.equal(top[0].handle, "bee"); assert.equal(top[0].merged, true);
  assert.equal((await c.json("/api/lc/u/bee")).data.top10[0].handle, "halli");
  await c.json("/api/lc/u/halli/top10", { method: "POST" }); await a.json("/api/lc/top10/respond", { method: "POST", body: { handle: "cee", action: "approve" } });
  const ctop = (await a.json("/api/lc/u/cee")).data.top10; assert.equal(ctop[0].merged, false, "approve is one-way");

  // messages + locked copies
  const dm = await b.json("/api/lc/messages", { method: "POST", body: { to: ["halli"] } }); assert.equal(dm.status, 200, JSON.stringify(dm.data));
  assert.equal((await b.json("/api/lc/messages", { method: "POST", body: { to: ["halli"] } })).data.id, dm.data.id, "dm reused");
  await b.json(`/api/lc/messages/${dm.data.id}`, { method: "POST", body: { text: "hey!" } });
  assert.equal((await a.json("/api/lc/me")).data.unread.messages, 1);
  const aid = me.user.id;
  await b.json(`/api/lc/messages/${dm.data.id}`, { method: "POST", body: { locked: [{ to: aid, data: "c2VhbGVk", iv: "aXZpdml2aXZpdml2" }, { to: "lcu_nobody", data: "x", iv: "y" }] } });
  let th = (await a.json(`/api/lc/messages/${dm.data.id}`)).data; assert.equal(th.messages.length, 2); assert.equal(th.messages[1].kind, "locked");
  th = (await a.json(`/api/lc/messages/${dm.data.id}`)).data; assert.equal(th.messages.length, 1, "locked copy vanished after reading");
  const fr = await b.req(`/api/lc/messages/${dm.data.id}/files`, { method: "POST", raw: PNG, headers: { "Content-Type": "image/png", "X-File-Name": "pic.png" } }); assert.equal(fr.status, 200);
  const fmsg = (await a.json(`/api/lc/messages/${dm.data.id}`)).data.messages.pop(); assert.equal(fmsg.kind, "photo"); assert.equal((await a.req(fmsg.file.url)).status, 200);
  assert.equal((await c.req(fmsg.file.url)).status, 404, "outsiders can't open chat files");
  const grp = await a.json("/api/lc/messages", { method: "POST", body: { to: ["bee", "cee"], name: "Crew" } }); assert.equal(grp.status, 200, JSON.stringify(grp.data));
  await a.json(`/api/lc/me`, { method: "PATCH", body: { dmFrom: "nobody" } });
  assert.equal((await c.json("/api/lc/messages", { method: "POST", body: { to: ["halli"] } })).status, 403);
  await a.json(`/api/lc/me`, { method: "PATCH", body: { dmFrom: "everyone" } });

  // blocks hide everything both ways
  await b.json("/api/lc/u/cee/block", { method: "POST" });
  assert.equal((await c.json("/api/lc/u/bee")).status, 404);
  assert.ok(!(await c.json("/api/lc/feed?tab=latest")).data.posts.some(p => p.author.handle === "bee"));
  assert.equal((await b.json("/api/lc/connections")).data.blocked[0].handle, "cee");
  await b.json("/api/lc/u/cee/block", { method: "POST" });

  // profile type switch keeps everything
  assert.equal((await a.json("/api/lc/products", { method: "POST", body: { name: "Tee", price: "20" } })).status, 403);
  await a.json("/api/lc/me", { method: "PATCH", body: { type: "business", bio: "Boss", biz: { category: "Apparel", website: "http://nope" }, links: [{ label: "Site", url: "https://sitestyles.net" }] } });
  const prof = (await b.json("/api/lc/u/halli")).data; assert.equal(prof.profile.type, "business"); assert.ok(prof.counts.posts >= 2); assert.equal(prof.counts.followers, 1);
  assert.equal(prof.profile.biz.website, null, "https only"); assert.equal(prof.profile.links[0].url, "https://sitestyles.net/");

  // shop
  assert.equal((await a.json("/api/lc/products", { method: "POST", body: { name: "Tee", price: "20", url: "http://x.com" } })).status, 400);
  const prod = await a.json("/api/lc/products", { method: "POST", body: { name: "Crown Tee", price: "24.99", category: "Fashion", url: "https://example.com/tee", image: media.key } }); assert.equal(prod.status, 200);
  assert.equal((await a.json(`/api/lc/products/${prod.data.id}/reviews`, { method: "POST", body: { stars: 5 } })).status, 400, "no self reviews");
  await b.json(`/api/lc/products/${prod.data.id}/reviews`, { method: "POST", body: { stars: 4, body: "Nice" } });
  await b.json(`/api/lc/products/${prod.data.id}/wish`, { method: "POST" });
  const pd = (await b.json(`/api/lc/products/${prod.data.id}`)).data; assert.equal(pd.product.reviews.avg, 4); assert.equal(pd.product.wished, true); assert.equal(pd.product.price, 2499);
  assert.ok((await c.json("/api/lc/shop?cat=Fashion")).data.products.some(p => p.id === prod.data.id));
  const shopPost = (await a.json("/api/lc/posts", { method: "POST", body: { body: "Shop it", products: [prod.data.id, "demo_pr1"] } })).data.post;
  assert.equal(shopPost.products.length, 1, "only your own products can be tagged");

  // classes + certificate
  const cl = await a.json("/api/lc/classes", { method: "POST", body: { title: "Pricing 101", about: "x" } }); assert.equal(cl.status, 200);
  await a.json(`/api/lc/classes/${cl.data.id}/lessons`, { method: "POST", body: { title: "Lesson 1", video: "https://example.com/v.mp4", minutes: 5 } });
  await a.json(`/api/lc/classes/${cl.data.id}/lessons`, { method: "POST", body: { title: "Lesson 2" } });
  let cd = (await b.json(`/api/lc/classes/${cl.data.id}`)).data; assert.equal(cd.lessons[0].video, null, "videos for students only");
  await b.json(`/api/lc/classes/${cl.data.id}/enroll`, { method: "POST" });
  cd = (await b.json(`/api/lc/classes/${cl.data.id}`)).data; assert.ok(cd.lessons[0].video);
  await b.json(`/api/lc/classes/${cl.data.id}/lessons/${cd.lessons[0].id}/done`, { method: "POST" });
  const fin = await b.json(`/api/lc/classes/${cl.data.id}/lessons/${cd.lessons[1].id}/done`, { method: "POST" }); assert.equal(fin.data.certificate, true);
  assert.equal((await c.json("/api/lc/u/bee")).data.certificates[0].title, "Pricing 101");

  // communities
  const com = await b.json("/api/lc/communities", { method: "POST", body: { name: "Secret Bakers", privacy: "private", topic: "Cooking & Food" } }); assert.equal(com.status, 200);
  assert.equal((await c.json(`/api/lc/posts`, { method: "POST", body: { body: "hi", community: com.data.slug } })).status, 403);
  assert.equal((await c.json(`/api/lc/c/${com.data.slug}/join`, { method: "POST" })).data.role, "pending");
  await b.json(`/api/lc/c/${com.data.slug}/members`, { method: "POST", body: { handle: "cee", action: "approve" } });
  const cpost = (await c.json(`/api/lc/posts`, { method: "POST", body: { body: "first bake", community: com.data.slug } })).data.post;
  assert.equal((await a.json(`/api/lc/posts/${cpost.id}`)).status, 404, "even the admin only sees private community posts when reported");
  assert.equal((await teen.json(`/api/lc/posts/${cpost.id}`)).status, 404, "private community posts stay inside");
  assert.equal((await b.json(`/api/lc/c/${com.data.slug}`)).data.posts.length, 1);
  assert.ok(!(await b.json("/api/lc/feed?tab=latest")).data.posts.some(p => p.id === cpost.id), "community posts stay out of home feed");
  assert.equal((await c.json("/api/lc/c/cooking-and-food/join", { method: "POST" })).status, 400, "demo communities can't be joined");

  // creator tools: drafts, schedule, templates, collab
  const draft = (await a.json("/api/lc/posts", { method: "POST", body: { body: "draft", status: "draft" } })).data.post;
  const sched = (await a.json("/api/lc/posts", { method: "POST", body: { body: "later", publishAt: Math.floor(Date.now() / 1000) + 3600 } })).data.post;
  assert.equal((await b.json(`/api/lc/posts/${draft.id}`)).status, 404); assert.equal((await b.json(`/api/lc/posts/${sched.id}`)).status, 404);
  const pro = (await a.json("/api/lc/pro")).data; assert.equal(pro.drafts.length, 1); assert.equal(pro.scheduled.length, 1); assert.ok(pro.analytics.likes >= 1);
  await a.json(`/api/lc/posts/${draft.id}`, { method: "PATCH", body: { body: "published now" } });
  assert.equal((await b.json(`/api/lc/posts/${draft.id}`)).data.post.body, "published now");
  await a.json("/api/lc/pro/templates", { method: "POST", body: { title: "Drop", body: "New drop!" } });
  assert.equal((await a.json("/api/lc/pro")).data.templates.length, 1);
  assert.equal((await b.json("/api/lc/pro")).status, 403);
  const inv = await a.json("/api/lc/u/bee/collab", { method: "POST", body: { note: "Shoot?" } }); assert.equal(inv.status, 200);
  await b.json("/api/lc/me", { method: "PATCH", body: { type: "creator" } });
  const acc = await b.json(`/api/lc/pro/collabs/${inv.data.id}`, { method: "POST", body: { action: "accept" } }); assert.ok(acc.data.convo);

  // reports + admin
  for (const x of [b, c, teen]) await x.json(`/api/lc/posts/${poll.id}/report`, { method: "POST", body: { reason: "spam" } });
  assert.equal((await c.json(`/api/lc/posts/${poll.id}`)).status, 404, "hidden after 3 reports");
  const adm = (await a.json("/api/lc/admin")).data; assert.ok(adm.reports.some(r => r.target_id === poll.id));
  assert.equal((await b.json("/api/lc/admin")).status, 404);
  assert.equal((await new Client().json("/api/lc/auth/code", { method: "POST", body: { email: "friend@outside.com" } })).status, 403);
  await a.json("/api/lc/admin/testers", { method: "POST", body: { email: "Friend@Outside.com" } });
  assert.ok((await a.json("/api/lc/admin")).data.testers.includes("friend@outside.com"));
  assert.equal((await new Client().json("/api/lc/auth/code", { method: "POST", body: { email: "friend@outside.com" } })).status, 200, "owner-added tester can sign in");
  assert.equal((await b.json("/api/lc/admin/testers", { method: "POST", body: { email: "x@y.com" } })).status, 404);
  await a.json("/api/lc/admin/act", { method: "POST", body: { type: "user", id: (await c.json("/api/lc/me")).data.user.id, action: "remove" } });
  assert.equal((await c.json("/api/lc/me")).data.user, null, "suspended");

  // public pages
  const page = await (await fetch(BASE + "/loopcrew/@halli")).text();
  assert.match(page, /<title>halli \(@halli\) · Loop Crew<\/title>/); assert.match(page, /noindex/); assert.match(page, /Boss/);
  assert.match(await (await fetch(BASE + "/loopcrew/c/cooking-and-food")).text(), /Cooking &amp; Food · Loop Crew Community/);

  // delete account
  assert.equal((await b.json("/api/lc/me/delete", { method: "POST", body: { confirm: "nope" } })).status, 400);
  assert.equal((await b.json("/api/lc/me/delete", { method: "POST", body: { confirm: "DELETE" } })).status, 200);
  assert.equal((await a.json("/api/lc/u/bee")).status, 404);
  assert.ok(!(await a.json("/api/lc/feed?tab=latest")).data.posts.some(p => p.author.handle === "bee"));
  // SiteStyles sessions are not Loop Crew sessions
  assert.equal((await new Client().json("/api/lc/me")).data.user, null);
});
