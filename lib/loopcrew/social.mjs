// Loop Crew — Stories (24 hours), Crew Notes (24 hours) and music (song search, trending songs, song details).
// Everything here is ordinary software: no Missy, no AI coins.
import { json, first, run, rows, readJson, rateLimit, randomHex, nowSeconds, DeliveryError } from "../portal/core.mjs";
import { pub, mediaUrl, notify, canDM, usersMap, blockedEither, J, clean, oneLine } from "./api.mjs";
import { parseEmbed } from "../../public/loopcrew/embeds.js";

const now = nowSeconds, DAY = 86400;
const bad = (m, s = 400) => { throw new DeliveryError(m, s); };
const AUD = ["everyone", "crew", "top10"];

// Who may see an owner's story / note with a given audience. "crew" = people who tap in with the owner;
// "top10" = people the owner approved into their Top 10. Private profiles only ever reach their crew.
const audienceSql = (alias, ownerCol) =>
  " (" + ownerCol + "=? OR (NOT EXISTS (SELECT 1 FROM lc_blocks b WHERE (b.blocker=? AND b.blocked=" + ownerCol + ") OR (b.blocker=" + ownerCol + " AND b.blocked=?))" +
  " AND ((" + alias + ".audience='everyone' AND (uo.privacy='public' OR EXISTS (SELECT 1 FROM lc_follows f WHERE f.follower=? AND f.followee=" + ownerCol + " AND f.status='active')))" +
  " OR (" + alias + ".audience='crew' AND EXISTS (SELECT 1 FROM lc_follows f WHERE f.follower=? AND f.followee=" + ownerCol + " AND f.status='active'))" +
  " OR (" + alias + ".audience='top10' AND EXISTS (SELECT 1 FROM lc_top10 t WHERE t.owner=" + ownerCol + " AND t.member=? AND t.status='approved'))))) ";
const audArgs = V => [V, V, V, V, V, V];

/** owner id -> "unseen" | "seen" for owners with active stories the viewer can see */
export async function storyRings(env, me, ownerIds) {
  const out = new Map(); const ids = [...new Set(ownerIds.filter(Boolean))]; if (!ids.length) return out;
  const V = me?.id || "";
  for (let i = 0; i < ids.length; i += 60) {
    const part = ids.slice(i, i + 60);
    const r = await rows(env, "SELECT s.user_id k, SUM(CASE WHEN v.user_id IS NULL THEN 1 ELSE 0 END) unseen FROM lc_stories s JOIN lc_users uo ON uo.id=s.user_id LEFT JOIN lc_story_views v ON v.story_id=s.id AND v.user_id=? WHERE s.user_id IN (" + part.map(() => "?").join(",") + ") AND s.deleted_at IS NULL AND s.expires_at>? AND uo.deleted_at IS NULL AND uo.suspended=0 AND" + audienceSql("s", "s.user_id") + "GROUP BY s.user_id", V, ...part, now(), ...audArgs(V));
    for (const x of r) out.set(x.k, x.unseen > 0 ? "unseen" : "seen");
  }
  return out;
}
async function dmSend(env, me, other, text) {
  if (!(await canDM(env, me, other))) bad("They aren’t taking messages from you right now.", 403);
  if (!await rateLimit(env, "lc-msg", me.id, 300, 3600)) bad("You’re sending a lot of messages. Slow down a little.", 429);
  let c = await first(env, "SELECT c.id FROM lc_convos c JOIN lc_convo_members a1 ON a1.convo_id=c.id AND a1.user_id=? JOIN lc_convo_members a2 ON a2.convo_id=c.id AND a2.user_id=? WHERE c.kind='dm'", me.id, other.id);
  const t = now();
  if (!c) { c = { id: "cnv_" + randomHex(10) }; await run(env, "INSERT INTO lc_convos (id,kind,name,owner,created_at,last_at) VALUES (?,?,?,?,?,?)", c.id, "dm", null, me.id, t, t); for (const u of [me.id, other.id]) await run(env, "INSERT INTO lc_convo_members (convo_id,user_id,last_read) VALUES (?,?,0)", c.id, u); }
  await run(env, "INSERT INTO lc_msgs (convo_id,sender,kind,body,created_at) VALUES (?,?,?,?,?)", c.id, me.id, "text", text, t);
  await run(env, "UPDATE lc_convos SET last_at=? WHERE id=?", t, c.id);
  return c.id;
}
const userByHandle = (env, h) => first(env, "SELECT * FROM lc_users WHERE handle=? AND deleted_at IS NULL AND suspended=0", String(h || "").replace(/^@/, "").toLowerCase());

/** The note a viewer may see on someone's profile (Notes keep their audience rules). */
export async function noteFor(env, me, ownerId) {
  const V = me?.id || "", n = await first(env, "SELECT n.text,n.created_at FROM lc_notes n JOIN lc_users uo ON uo.id=n.user_id WHERE n.user_id=? AND n.expires_at>? AND" + audienceSql("n", "n.user_id"), ownerId, Math.floor(Date.now() / 1000), ...audArgs(V));
  return n ? { text: n.text, at: n.created_at } : null;
}
export async function recordSongPick(env, e, meta = {}) {
  if (!e) return;
  await run(env, "INSERT INTO lc_song_picks (provider,ref,title,artist,thumb,url,n,last_at) VALUES (?,?,?,?,?,?,1,?) ON CONFLICT(provider,ref) DO UPDATE SET n=n+1, last_at=excluded.last_at, title=COALESCE(excluded.title,title), artist=COALESCE(excluded.artist,artist), thumb=COALESCE(excluded.thumb,thumb)",
    e.provider, e.id, meta.title || e.title || null, meta.artist || null, meta.thumb || e.thumb || null, e.url, now());
}
/** Title / artist / artwork from the provider's public oEmbed (no key needed). Falls back quietly. */
export async function songDetails(e) {
  if (!e) return {};
  const ep = e.provider === "youtube" ? "https://www.youtube.com/oembed?format=json&url=" : e.provider === "spotify" ? "https://open.spotify.com/oembed?url=" : e.provider === "soundcloud" ? "https://soundcloud.com/oembed?format=json&url=" : e.provider === "vimeo" ? "https://vimeo.com/api/oembed.json?url=" : null;
  if (!ep) return { title: e.title || "" };
  try {
    const r = await fetch(ep + encodeURIComponent(e.url), { signal: AbortSignal.timeout(3500), headers: { Accept: "application/json" } });
    if (!r.ok) return {};
    const d = await r.json();
    return { title: String(d.title || "").slice(0, 120), artist: String(d.author_name || "").slice(0, 80), thumb: /^https:\/\//.test(d.thumbnail_url || "") ? d.thumbnail_url : e.thumb || null };
  } catch { return { thumb: e.thumb || null }; }
}

export async function handleSocial(request, env, me, a, seg, url) {
  const m = request.method, t = now(), V = me?.id || "";
  const need = () => { if (!me) bad("Sign in to Loop Crew first.", 401); if (!me.handle) bad("Finish setting up your profile first.", 409); return me; };

  // ---------- Stories ----------
  if (a === "stories") {
    const [, b, c] = seg;
    if (!b && m === "GET") { // tray: me first, then people I tap in with, unseen first
      need();
      const owners = (await rows(env, "SELECT DISTINCT s.user_id k FROM lc_stories s WHERE s.deleted_at IS NULL AND s.expires_at>? AND (s.user_id=? OR s.user_id IN (SELECT followee FROM lc_follows WHERE follower=? AND status='active'))", t, V, V)).map(r => r.k);
      const rings = await storyRings(env, me, owners);
      const um = await usersMap(env, [...rings.keys(), V]);
      const list = [...rings.entries()].map(([id, st]) => ({ ...pub(um.get(id)), story: st, mine: id === V })).filter(x => x.id)
        .sort((x, y) => (y.mine - x.mine) || ((x.story === "unseen" ? 0 : 1) - (y.story === "unseen" ? 0 : 1)));
      return json({ tray: list, me: { ...pub(me), hasStory: rings.has(V) } });
    }
    if (!b && m === "POST") {
      need();
      if (!await rateLimit(env, "lc-story", me.id, 30, DAY)) bad("That’s a lot of stories for one day.", 429);
      const body = await readJson(request, 4096), key = String(body.media || "");
      const row = /^[a-f0-9]{32}$/.test(key) ? await first(env, "SELECT type FROM lc_media WHERE key=? AND owner=?", key, me.id) : null;
      if (!row || !/^(image|video)\//.test(row.type)) bad("Add a photo or video for your story.");
      const id = "sty_" + randomHex(10), audience = AUD.includes(body.audience) ? body.audience : (me.privacy === "private" ? "crew" : "everyone");
      await run(env, "INSERT INTO lc_stories (id,user_id,media,type,caption,audience,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?)", id, me.id, key, row.type.startsWith("video/") ? "video" : "image", oneLine(body.caption, 140), audience, t, t + DAY);
      return json({ id });
    }
    if (b === "u" && c && m === "GET") { // one person's active stories, in order
      const owner = await userByHandle(env, c); if (!owner) bad("Not found.", 404);
      const list = await rows(env, "SELECT s.*, (SELECT 1 FROM lc_story_views v WHERE v.story_id=s.id AND v.user_id=?) seen, (SELECT 1 FROM lc_story_likes l WHERE l.story_id=s.id AND l.user_id=?) liked FROM lc_stories s JOIN lc_users uo ON uo.id=s.user_id WHERE s.user_id=? AND s.deleted_at IS NULL AND s.expires_at>? AND" + audienceSql("s", "s.user_id") + "ORDER BY s.created_at", V, V, owner.id, t, ...audArgs(V));
      const mine = owner.id === V;
      const counts = mine ? new Map((await rows(env, "SELECT story_id k, COUNT(*) n FROM lc_story_views WHERE story_id IN (SELECT id FROM lc_stories WHERE user_id=? AND deleted_at IS NULL) AND user_id!=? GROUP BY story_id", V, V)).map(r => [r.k, r.n])) : new Map();
      return json({ owner: pub(owner), mine, canReply: !!me && !mine && await canDM(env, me, owner),
        stories: list.map(s => ({ id: s.id, url: mediaUrl(s.media), type: s.type, caption: s.caption || "", at: s.created_at, expires: s.expires_at, seen: !!s.seen, liked: !!s.liked, audience: mine ? s.audience : undefined, views: mine ? counts.get(s.id) || 0 : undefined })) });
    }
    if (b && b !== "u") {
      need();
      const s = await first(env, "SELECT s.* FROM lc_stories s JOIN lc_users uo ON uo.id=s.user_id WHERE s.id=? AND s.deleted_at IS NULL AND s.expires_at>? AND" + audienceSql("s", "s.user_id"), b, t, ...audArgs(V));
      if (!s) bad("That story is gone.", 404);
      const owner = await first(env, "SELECT * FROM lc_users WHERE id=?", s.user_id);
      if (c === "view" && m === "POST") { await run(env, "INSERT OR IGNORE INTO lc_story_views (story_id,user_id,at) VALUES (?,?,?)", s.id, V, t); return json({ ok: true }); }
      if (c === "like" && m === "POST") {
        if (s.user_id === V) bad("That’s your story.");
        const had = await first(env, "SELECT 1 FROM lc_story_likes WHERE story_id=? AND user_id=?", s.id, V);
        if (had) await run(env, "DELETE FROM lc_story_likes WHERE story_id=? AND user_id=?", s.id, V);
        else { await run(env, "INSERT OR IGNORE INTO lc_story_likes (story_id,user_id,at) VALUES (?,?,?)", s.id, V, t); await notify(env, s.user_id, "story", V, owner.handle, "liked your story"); }
        return json({ liked: !had });
      }
      if (c === "reply" && m === "POST") {
        if (s.user_id === V) bad("That’s your story.");
        const text = clean((await readJson(request, 2048)).text, 500); if (!text) bad("Write a reply first.");
        const convo = await dmSend(env, me, owner, "Replied to your story: " + text);
        await notify(env, s.user_id, "story", V, convo, "replied to your story");
        return json({ convo });
      }
      if (c === "viewers" && m === "GET") {
        if (s.user_id !== V) bad("Only you can see who viewed your story.", 403);
        const r = await rows(env, "SELECT v.user_id, v.at, (SELECT 1 FROM lc_story_likes l WHERE l.story_id=v.story_id AND l.user_id=v.user_id) liked FROM lc_story_views v WHERE v.story_id=? AND v.user_id!=? ORDER BY v.at DESC LIMIT 500", s.id, V);
        const um = await usersMap(env, r.map(x => x.user_id));
        return json({ viewers: r.map(x => ({ ...pub(um.get(x.user_id)), at: x.at, liked: !!x.liked })).filter(x => x.id) });
      }
      if (!c && m === "DELETE") { if (s.user_id !== V) bad("Not yours.", 403); await run(env, "UPDATE lc_stories SET deleted_at=? WHERE id=?", t, s.id); return json({ ok: true }); }
      if (c === "report" && m === "POST") { const body = await readJson(request, 2048); await run(env, "INSERT INTO lc_reports (id,reporter,target_type,target_id,reason,details,created_at) VALUES (?,?,?,?,?,?,?)", "rep_" + randomHex(10), V, "story", s.id, String(body.reason || "other").slice(0, 30), clean(body.details, 1000), t); return json({ ok: true }); }
    }
    return null;
  }

  // ---------- Crew Notes ----------
  if (a === "notes") {
    const [, b, c] = seg; need();
    if (!b && m === "GET") {
      const r = await rows(env, "SELECT n.* FROM lc_notes n JOIN lc_users uo ON uo.id=n.user_id WHERE n.expires_at>? AND uo.deleted_at IS NULL AND uo.suspended=0 AND (n.user_id=? OR n.user_id IN (SELECT followee FROM lc_follows WHERE follower=? AND status='active') OR n.user_id IN (SELECT cm2.user_id FROM lc_convo_members cm1 JOIN lc_convo_members cm2 ON cm2.convo_id=cm1.convo_id WHERE cm1.user_id=?)) AND" + audienceSql("n", "n.user_id") + "ORDER BY (n.user_id=?) DESC, n.created_at DESC LIMIT 40", t, V, V, V, ...audArgs(V), V);
      const um = await usersMap(env, r.map(x => x.user_id));
      return json({ notes: r.map(x => ({ user: pub(um.get(x.user_id)), text: x.text, at: x.created_at, expires: x.expires_at, mine: x.user_id === V, audience: x.user_id === V ? x.audience : undefined })).filter(x => x.user) });
    }
    if (!b && m === "PUT") {
      const body = await readJson(request, 2048), text = oneLine(body.text, 80);
      if (!text) bad("Write a short note first.");
      if (!await rateLimit(env, "lc-note", V, 40, DAY)) bad("That’s a lot of notes today.", 429);
      const aud = AUD.includes(body.audience) ? body.audience : "everyone";
      await run(env, "INSERT INTO lc_notes (user_id,text,audience,created_at,expires_at) VALUES (?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET text=excluded.text, audience=excluded.audience, created_at=excluded.created_at, expires_at=excluded.expires_at", V, text, aud, t, t + DAY);
      return json({ ok: true });
    }
    if (!b && m === "DELETE") { await run(env, "DELETE FROM lc_notes WHERE user_id=?", V); return json({ ok: true }); }
    if (b && c === "reply" && m === "POST") {
      const owner = await userByHandle(env, b); if (!owner || owner.id === V) bad("That note is gone.", 404);
      const n = await first(env, "SELECT n.* FROM lc_notes n JOIN lc_users uo ON uo.id=n.user_id WHERE n.user_id=? AND n.expires_at>? AND" + audienceSql("n", "n.user_id"), owner.id, t, ...audArgs(V));
      if (!n) bad("That note is gone.", 404);
      const text = clean((await readJson(request, 2048)).text, 500); if (!text) bad("Write a reply first.");
      const convo = await dmSend(env, me, owner, "Replied to your note “" + n.text + "”: " + text);
      await notify(env, owner.id, "note", V, convo, "replied to your note");
      return json({ convo });
    }
    return null;
  }

  // ---------- Music ----------
  if (a === "music") {
    const [, b] = seg;
    if (b === "resolve" && m === "POST") { // paste any link or embed code -> recognized player
      need(); const body = await readJson(request, 8192), e = parseEmbed(body.url);
      if (!e) bad("That link isn’t one we can play yet. Try YouTube, Spotify, Apple Music, SoundCloud or Vimeo, or upload an audio file.");
      return json({ embed: e, details: await songDetails(e) });
    }
    if (b === "search" && m === "GET") {
      need();
      const q = oneLine(url.searchParams.get("q"), 80).toLowerCase(); if (q.length < 2) return json({ results: [], enabled: !!env.YOUTUBE_API_KEY });
      const cached = await first(env, "SELECT results, at FROM lc_song_cache WHERE q=?", q);
      if (cached && cached.at > t - 7 * DAY) return json({ results: J(cached.results, []), cached: true, enabled: true });
      if (!env.YOUTUBE_API_KEY) return json({ results: [], enabled: false, note: "Song search turns on once the YouTube key is added. Paste a link for now." });
      if (!await rateLimit(env, "lc-song-search", V, 40, 3600)) bad("Lots of searches. Try again in a little while.", 429);
      let results = [];
      try {
        const r = await fetch("https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=12&safeSearch=moderate&q=" + encodeURIComponent(q) + "&key=" + encodeURIComponent(env.YOUTUBE_API_KEY), { signal: AbortSignal.timeout(5000) });
        const d = await r.json();
        if (!r.ok) bad(d?.error?.errors?.[0]?.reason === "quotaExceeded" ? "Song search is busy for today. Paste a link instead." : "Song search isn’t working right now. Paste a link instead.", 503);
        results = (d.items || []).filter(i => i.id?.videoId).map(i => ({ id: i.id.videoId, title: String(i.snippet?.title || "").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').slice(0, 120), artist: String(i.snippet?.channelTitle || "").slice(0, 80), thumb: i.snippet?.thumbnails?.medium?.url || "https://i.ytimg.com/vi/" + i.id.videoId + "/hqdefault.jpg", url: "https://www.youtube.com/watch?v=" + i.id.videoId }));
      } catch (e) { if (e instanceof DeliveryError) throw e; bad("Song search isn’t working right now. Paste a link instead.", 503); }
      await run(env, "INSERT INTO lc_song_cache (q,results,at) VALUES (?,?,?) ON CONFLICT(q) DO UPDATE SET results=excluded.results, at=excluded.at", q, JSON.stringify(results), t);
      return json({ results, enabled: true });
    }
    if (b === "trending" && m === "GET") {
      const r = await rows(env, "SELECT provider, ref, title, artist, thumb, url, n FROM lc_song_picks WHERE last_at>? ORDER BY n DESC, last_at DESC LIMIT 20", t - 30 * DAY);
      return json({ songs: r, searchEnabled: !!env.YOUTUBE_API_KEY });
    }
    return null;
  }
  return null;
}
