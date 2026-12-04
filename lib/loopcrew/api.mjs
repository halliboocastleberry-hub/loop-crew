// Loop Crew — an independent social, entertainment, community and shopping platform (owned by SiteStyles,
// separate brand). Everything lives under /api/lc/* with its own accounts, sessions and lc_* tables.
// · Private testing: only the owner and LOOPCREW_TESTERS can sign in until LOOPCREW_OPEN="true".
// · No Meta/Facebook sign-in. Email codes now; Google, Apple, Yahoo and phone are reserved (need keys).
// · Never reads SiteStyles HQ data. Linking a SiteStyles account is optional and only stores the link.
// · Advertising is reserved (lc_sponsored) and is not switched on.
import { DeliveryError, json, first, run, rows, sha256, randomHex, nowSeconds, sameOrigin, readJson, cookies, rateLimit,
  sendEmail, EMAIL, normalizeEmail, isOwnerEmail, origin } from "../portal/core.mjs";
import { ensure } from "./db.mjs";
import { seedDemo } from "./seed.mjs";
import { handleLive } from "./live.mjs";
import { handleArcade } from "./arcade.mjs";
import { handleSocial, storyRings, noteFor, recordSongPick, songDetails } from "./social.mjs";
import { parseEmbed } from "../../public/loopcrew/embeds.js";

const COOKIE = "lc_sid";
const KEEP_DAYS = 60, SHORT_HOURS = 24, CODE_MIN = 15;
export const TYPES = ["personal", "creator", "business"];
export const CATEGORIES = ["Fashion", "Beauty", "Food", "Home", "Art & Prints", "Music", "Services", "Classes", "Tech", "Kids", "Other"];
export const TOPICS = ["Cooking & Food", "Fashion & Beauty", "Music", "Gaming", "Parenting", "Travel", "Entertainment", "Local", "Entrepreneurship", "Education", "Other"];
const REPORT_REASONS = ["spam", "harassment", "hate", "nudity", "violence", "scam", "minor-safety", "self-harm", "false-info", "other"];

const now = nowSeconds;
const nid = p => p + "_" + randomHex(10);
export const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, n);
export const oneLine = (v, n) => clean(v, n).replace(/\s+/g, " ");
export const J = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };
const bad = (msg, status = 400) => { throw new DeliveryError(msg, status); };
const secure = env => !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin(env));
const cookie = (env, v, maxAge) => COOKIE + "=" + v + "; Path=/; HttpOnly; SameSite=Lax" + (maxAge != null ? "; Max-Age=" + maxAge : "") + (secure(env) ? "; Secure" : "");
export const isOpen = env => env.LOOPCREW_OPEN === "true";
const hideDemo = env => env.LOOPCREW_HIDE_DEMO === "true" ? 1 : 0;

export async function allowedEmail(env, email) {
  if (isOpen(env) || isOwnerEmail(env, email)) return true;
  if (String(env.LOOPCREW_TESTERS || "").toLowerCase().split(",").map(s => s.trim()).filter(Boolean)
    .some(p => p === email || (p.startsWith("*@") && email.endsWith(p.slice(1))))) return true;
  if (/@sitestyles\.net$/.test(email) || ownerAlias(env, email)) return true; // SiteStyles team mailboxes and the founder's +aliases (second, official profiles)
  return !!(await first(env, "SELECT 1 FROM lc_testers WHERE email=?", email)); // testers the owner adds in Safety review
}
// A video is an uploaded clip, a post with a YouTube or Vimeo link, or a repost of either.
const VIDEO_SQL = " (p.kind='video' OR p.body LIKE '%youtu%' OR p.body LIKE '%vimeo.com%' OR p.repost_of IN (SELECT q.id FROM lc_posts q WHERE q.deleted_at IS NULL AND (q.kind='video' OR q.body LIKE '%youtu%' OR q.body LIKE '%vimeo.com%')))";
const RESERVED = ["admin", "loopcrew", "support", "sitestyles", "help", "official", "settings", "explore", "shop", "rooms", "live", "arcade"];
// Reserved handles stay off-limits, except the founder (or a sitestyles.net mailbox) can claim the official brand ones.
// The founder's +alias (e.g. you+sitestyles@gmail.com) arrives in the founder's own inbox, so it can hold a second, official profile.
function ownerAlias(env, email) { const o = String(env.OWNER_EMAIL || "").toLowerCase().split("@"), e = String(email || "").toLowerCase().split("@"); return o.length === 2 && e.length === 2 && e[1] === o[1] && e[0].split("+")[0] === o[0] && e[0].includes("+"); }
const reservedFor = (env, me, h) => RESERVED.includes(h) && !(me?.email && (isOwnerEmail(env, me.email) || ownerAlias(env, me.email) || /@sitestyles\.net$/.test(me.email)));
export const LOOKS = ["twilight", "ruby", "ocean", "emerald", "rose", "mono", "crown"];
export const mediaUrl = v => !v ? null : String(v).startsWith("/loopcrew/") ? v : /^[a-f0-9]{32}$/.test(v) ? "/api/lc/media/" + v : null;
export function songOut(u) {
  if (!u?.song_url && !u?.song_title) return null;
  const meta = J(u.song_meta, {});
  if (/^[a-f0-9]{32}$/.test(u.song_url || "")) return { title: u.song_title || "My song", artist: meta.artist || "", provider: "upload", url: mediaUrl(u.song_url), key: u.song_url, full: true };
  const e = parseEmbed(u.song_url || "");
  if (!e) return { title: u.song_title || "", artist: meta.artist || "", provider: null, url: null }; // older profiles: a song name only
  return { title: u.song_title || e.title || "Profile song", artist: meta.artist || "", provider: e.provider, url: e.url, id: e.id, embed: e.embed, thumb: meta.thumb || e.thumb || null, full: e.full, note: e.note || null };
}
export function videoOut(v) {
  if (!v) return null;
  if (/^[a-f0-9]{32}$/.test(v)) return { provider: "upload", url: mediaUrl(v), key: v };
  const e = parseEmbed(v); return e ? { provider: e.provider, url: e.url, embed: e.embed, id: e.id, thumb: e.thumb || null } : null;
}
const httpsUrl = v => { const s = clean(v, 500); if (!s) return null; try { const u = new URL(s); return u.protocol === "https:" ? u.toString() : null; } catch { return null; } };
const isAdmin = (env, me) => !!me && !!me.email && isOwnerEmail(env, me.email);

// ---------- people ----------
export function pub(u) {
  if (!u) return null;
  return { id: u.id, handle: u.handle, name: u.name || u.handle, type: u.type, avatar: mediaUrl(u.avatar), verified: !!u.verified, demo: !!u.demo, founding: !!u.founding };
}
const U_COLS = "id,email,handle,name,type,bio,interests,location,avatar,banner,theme,mood,song_title,song_url,links,biz,privacy,dm_from,birth_year,minor,sensitive_ok,feed_prefs,notif_prefs,ss_user_id,demo,verified,founding,suspended,terms_at,created_at,deleted_at,voice_intro,profile_video,autoplay,song_meta,banner_pos";
const userById = (env, id) => id ? first(env, "SELECT " + U_COLS + " FROM lc_users WHERE id=? AND deleted_at IS NULL", id) : null;
const userByHandle = (env, h) => first(env, "SELECT " + U_COLS + " FROM lc_users WHERE handle=? AND deleted_at IS NULL AND suspended=0", String(h || "").replace(/^@/, "").toLowerCase());
export async function usersMap(env, ids) {
  ids = [...new Set(ids.filter(Boolean))]; const out = new Map();
  for (let i = 0; i < ids.length; i += 80) {
    const part = ids.slice(i, i + 80);
    for (const u of await rows(env, "SELECT " + U_COLS + " FROM lc_users WHERE id IN (" + part.map(() => "?").join(",") + ")", ...part)) out.set(u.id, u);
  }
  return out;
}
export const blockedEither = async (env, a, b) => !!(a && b && await first(env, "SELECT 1 FROM lc_blocks WHERE (blocker=? AND blocked=?) OR (blocker=? AND blocked=?)", a, b, b, a));
const followsActive = async (env, a, b) => !!(await first(env, "SELECT 1 FROM lc_follows WHERE follower=? AND followee=? AND status='active'", a, b));

export async function currentLc(request, env) {
  const raw = cookies(request)[COOKIE];
  if (!raw || !/^[a-f0-9]{64}$/.test(raw)) return null;
  const s = await first(env, "SELECT user_id FROM lc_sessions WHERE id_hash=? AND expires_at>?", await sha256(raw), now());
  if (!s) return null;
  const u = await userById(env, s.user_id);
  return u && !u.suspended ? u : null;
}

export async function notify(env, userId, kind, actorId, target, text) {
  if (!userId || userId === actorId) return;
  const u = await first(env, "SELECT notif_prefs, demo FROM lc_users WHERE id=? AND deleted_at IS NULL", userId);
  if (!u || u.demo) return;
  if (J(u.notif_prefs, {})[kind] === false) return;
  if (actorId && await blockedEither(env, userId, actorId)) return;
  // no duplicates: the same unread action from the same person about the same thing is shown once
  if (await first(env, "SELECT 1 FROM lc_notifs WHERE user_id=? AND kind=? AND IFNULL(actor,'')=? AND IFNULL(target,'')=? AND text=? AND read=0", userId, kind, actorId || "", target || "", clean(text, 200))) return;
  await run(env, "INSERT INTO lc_notifs (user_id,kind,actor,target,text,created_at) VALUES (?,?,?,?,?,?)", userId, kind, actorId || null, target || null, clean(text, 200), now());
}
async function mentions(env, text, actorId, target, what) {
  const hs = [...new Set([...String(text || "").matchAll(/(^|[^\w@])@([a-z0-9_.]{3,24})/g)].map(m => m[2].toLowerCase()))].slice(0, 10);
  for (const h of hs) { const u = await userByHandle(env, h); if (u) await notify(env, u.id, "mention", actorId, target, "mentioned you in a " + what); }
}

// ---------- visibility ----------
// A post is visible when: published, not hidden/deleted, author active, no block either way, and
// (mine | I follow the author | author public + post public), community public or I'm a member, minors never see sensitive.
function visible(env, me) {
  const V = me?.id || "", minor = me?.minor ? 1 : 0;
  return {
    from: " FROM lc_posts p JOIN lc_users u ON u.id=p.user_id LEFT JOIN lc_communities c ON c.id=p.community_id ",
    where: " p.deleted_at IS NULL AND p.hidden=0 AND p.status='published' AND p.publish_at<=? AND u.deleted_at IS NULL AND u.suspended=0" +
      " AND NOT EXISTS (SELECT 1 FROM lc_blocks b WHERE (b.blocker=? AND b.blocked=p.user_id) OR (b.blocker=p.user_id AND b.blocked=?))" +
      " AND (p.user_id=? OR (u.privacy='public' AND p.visibility='public') OR EXISTS (SELECT 1 FROM lc_follows f WHERE f.follower=? AND f.followee=p.user_id AND f.status='active'))" +
      " AND (p.community_id IS NULL OR c.privacy='public' OR EXISTS (SELECT 1 FROM lc_members m WHERE m.community_id=p.community_id AND m.user_id=? AND m.role!='pending'))" +
      " AND (?=0 OR p.sensitive=0) AND (?=0 OR p.demo=0) ",
    args: [now(), V, V, V, V, V, minor, hideDemo(env)],
  };
}
async function canSeePost(env, me, postId) {
  const v = visible(env, me);
  return first(env, "SELECT p.*" + v.from + "WHERE p.id=? AND" + v.where, postId, ...v.args);
}

const countIn = async (env, sql, ids) => {
  const m = new Map(); if (!ids.length) return m;
  for (const r of await rows(env, sql.replace("$IN", ids.map(() => "?").join(",")), ...ids)) m.set(r.k, r.n);
  return m;
};
async function hydrate(env, me, list, depth = 0) {
  if (!list.length) return [];
  const ids = list.map(p => p.id), V = me?.id || "";
  const [likes, comments, loops, saves] = await Promise.all([
    countIn(env, "SELECT post_id k, COUNT(*) n FROM lc_reactions WHERE post_id IN ($IN) GROUP BY post_id", ids),
    countIn(env, "SELECT post_id k, COUNT(*) n FROM lc_comments WHERE deleted_at IS NULL AND post_id IN ($IN) GROUP BY post_id", ids),
    countIn(env, "SELECT repost_of k, COUNT(*) n FROM lc_posts WHERE deleted_at IS NULL AND repost_of IN ($IN) GROUP BY repost_of", ids),
    countIn(env, "SELECT post_id k, COUNT(*) n FROM lc_saves WHERE post_id IN ($IN) GROUP BY post_id", ids),
  ]);
  const mine = async (sql) => new Set((V ? await rows(env, sql.replace("$IN", ids.map(() => "?").join(",")), V, ...ids) : []).map(r => r.k));
  const [liked, saved, looped] = await Promise.all([
    mine("SELECT post_id k FROM lc_reactions WHERE user_id=? AND post_id IN ($IN)"),
    mine("SELECT post_id k FROM lc_saves WHERE user_id=? AND post_id IN ($IN)"),
    mine("SELECT repost_of k FROM lc_posts WHERE user_id=? AND deleted_at IS NULL AND repost_of IN ($IN)"),
  ]);
  const cl = await rows(env, "SELECT post_id, user_id FROM lc_post_collabs WHERE status='accepted' AND post_id IN (" + ids.map(() => "?").join(",") + ")", ...ids);
  const users = await usersMap(env, list.map(p => p.user_id).concat(cl.map(r => r.user_id)));
  const collabs = new Map(); for (const r of cl) { const u = users.get(r.user_id); if (u) collabs.set(r.post_id, [...(collabs.get(r.post_id) || []), pub(u)]); }
  const rings = depth ? new Map() : await storyRings(env, me, list.map(p => p.user_id));
  const prodIds = list.flatMap(p => J(p.products, [])).slice(0, 200);
  const prods = new Map(); if (prodIds.length) for (const r of await rows(env, "SELECT id,name,price_cents,image,url,demo FROM lc_products WHERE deleted_at IS NULL AND id IN (" + prodIds.map(() => "?").join(",") + ")", ...prodIds)) prods.set(r.id, r);
  const comms = new Map(); const cids = [...new Set(list.map(p => p.community_id).filter(Boolean))];
  if (cids.length) for (const r of await rows(env, "SELECT id,slug,name FROM lc_communities WHERE id IN (" + cids.map(() => "?").join(",") + ")", ...cids)) comms.set(r.id, r);
  const origIds = depth ? [] : [...new Set(list.map(p => p.repost_of).filter(Boolean))];
  const origs = new Map();
  if (origIds.length) {
    const v = visible(env, me);
    const o = await rows(env, "SELECT p.*" + v.from + "WHERE p.id IN (" + origIds.map(() => "?").join(",") + ") AND" + v.where, ...origIds, ...v.args);
    for (const h of await hydrate(env, me, o, 1)) origs.set(h.id, h);
  }
  const out = [];
  for (const p of list) {
    const poll = J(p.poll, null); let pollOut = null;
    if (poll) {
      const votes = await rows(env, "SELECT choice, COUNT(*) n FROM lc_votes WHERE post_id=? GROUP BY choice", p.id);
      const my = V ? await first(env, "SELECT choice FROM lc_votes WHERE post_id=? AND user_id=?", p.id, V) : null;
      pollOut = { options: poll.options, counts: poll.options.map((_, i) => votes.find(v => v.choice === i)?.n || 0), mine: my ? my.choice : null };
    }
    out.push({
      id: p.id, kind: p.kind, body: p.body || "", author: users.get(p.user_id) ? { ...pub(users.get(p.user_id)), story: rings.get(p.user_id) || null } : null, at: p.publish_at, edited: !!p.edited_at,
      media: J(p.media, []).map(m => ({ url: mediaUrl(m.m), type: m.t })).filter(m => m.url),
      poll: pollOut, sensitive: !!p.sensitive, showSensitive: !!me?.sensitive_ok, visibility: p.visibility, demo: !!p.demo,
      products: J(p.products, []).map(id => prods.get(id)).filter(Boolean).map(x => ({ id: x.id, name: x.name, price: x.price_cents, image: mediaUrl(x.image), url: x.url, demo: !!x.demo })),
      community: p.community_id ? comms.get(p.community_id) || null : null, collabs: collabs.get(p.id) || [],
      repostOf: p.repost_of ? (origs.get(p.repost_of) || (depth ? { id: p.repost_of } : { id: p.repost_of, gone: true })) : null,
      counts: { likes: likes.get(p.id) || 0, comments: comments.get(p.id) || 0, loops: loops.get(p.id) || 0, saves: saves.get(p.id) || 0 },
      me: { liked: liked.has(p.id), saved: saved.has(p.id), looped: looped.has(p.id), mine: p.user_id === V, collab: (collabs.get(p.id) || []).some(u => u.id === V) },
      status: p.status, scheduled: p.publish_at > now(),
    });
  }
  return out;
}

// ---------- media ----------
const MEDIA = [
  ["image", /^image\/(jpeg|png|webp|gif)$/, 20], ["video", /^video\/(mp4|webm|quicktime|x-m4v)$/, 95], ["audio", /^audio\/(webm|ogg|mp4|mpeg|mp3|aac|x-m4a|m4a|wav|x-wav)(;.*)?$/, 25],
  ["file", /^(application\/pdf|text\/plain|application\/zip)$/, 20],
];
function sniff(b, type) {
  const s = (i, t) => [...t].every((ch, k) => b[i + k] === ch.charCodeAt(0));
  if (/^image\/jpeg/.test(type)) return b[0] === 0xff && b[1] === 0xd8;
  if (/^image\/png/.test(type)) return b[0] === 0x89 && s(1, "PNG");
  if (/^image\/gif/.test(type)) return s(0, "GIF8");
  if (/^image\/webp/.test(type)) return s(0, "RIFF") && s(8, "WEBP");
  if (/^application\/pdf/.test(type)) return s(0, "%PDF");
  if (/^application\/zip/.test(type)) return b[0] === 0x50 && b[1] === 0x4b;
  return true;
}
async function upload(request, env, me, kinds) {
  if (!env.BUCKET) bad("Uploads aren’t switched on yet.", 503);
  if (!await rateLimit(env, "lc-media", me.id, 60, 3600)) bad("That’s a lot of uploads. Try again in a little while.", 429);
  const type = String(request.headers.get("Content-Type") || "").toLowerCase(), base = type.split(";")[0];
  const found = MEDIA.find(([k, re]) => kinds.includes(k) && re.test(type));
  if (!found) bad("That file type isn’t supported here.");
  const buf = new Uint8Array(await request.arrayBuffer());
  if (!buf.length) bad("That file is empty.");
  if (buf.length > found[2] * 1024 * 1024) bad("That file is too big (up to " + found[2] + " MB).", 413);
  if (!sniff(buf, base)) bad("That file doesn’t match its type.");
  const key = randomHex(16);
  await env.BUCKET.put("loopcrew/" + key, buf, { httpMetadata: { contentType: base } });
  await run(env, "INSERT INTO lc_media (key,owner,type,size,created_at) VALUES (?,?,?,?,?)", key, me.id, base, buf.length, now());
  return { key, kind: found[0], type: base, size: buf.length, url: mediaUrl(key) };
}
const ownMedia = async (env, me, key) => /^[a-f0-9]{32}$/.test(key) && !!(await first(env, "SELECT 1 FROM lc_media WHERE key=? AND owner=?", key, me.id));
async function mediaField(env, me, v) { // accepts own uploaded key, or keeps value
  if (v == null || v === "") return null;
  const s = String(v);
  if (await ownMedia(env, me, s)) return s;
  bad("Upload that picture first.");
}

// ---------- badges ----------
async function badges(env, u) {
  const out = [];
  if (u.verified) out.push({ id: "verified", label: "Verified", about: "Confirmed by Loop Crew" });
  if (u.founding) out.push({ id: "founding", label: "Founding Crew", about: "Joined Loop Crew during early testing" });
  if (u.type === "business" || u.type === "creator") {
    const r = await first(env, "SELECT COUNT(*) n, AVG(r.stars) a FROM lc_reviews r JOIN lc_products p ON p.id=r.product_id WHERE p.user_id=? AND p.deleted_at IS NULL", u.id);
    const pc = await first(env, "SELECT COUNT(*) n FROM lc_products WHERE user_id=? AND deleted_at IS NULL", u.id);
    if (pc.n >= 3 && r.n >= 3 && r.a >= 4.5) out.push({ id: "crown-seller", label: "Crown Seller", about: "Great reviews across 3+ products" });
    const t = await first(env, "SELECT MAX(n) n FROM (SELECT COUNT(*) n FROM lc_enroll e JOIN lc_classes c ON c.id=e.class_id WHERE c.user_id=? AND c.deleted_at IS NULL GROUP BY e.class_id)", u.id);
    if ((t?.n || 0) >= 5) out.push({ id: "top-teacher", label: "Top Teacher", about: "A class with 5+ students" });
  }
  const f = await first(env, "SELECT COUNT(*) n FROM lc_follows WHERE followee=? AND status='active'", u.id);
  if (f.n >= 25) out.push({ id: "crew-favorite", label: "Crew Favorite", about: "25+ people tapped in" });
  return out;
}
const certificates = (env, uid) => rows(env, "SELECT c.id, c.title, e.completed_at FROM lc_enroll e JOIN lc_classes c ON c.id=e.class_id WHERE e.user_id=? AND e.completed_at IS NOT NULL ORDER BY e.completed_at DESC", uid);

// ---------- feeds ----------
async function feed(env, me, url) {
  const tab = url.searchParams.get("tab") || "foryou", before = Number(url.searchParams.get("before")) || 0, off = Math.max(0, Number(url.searchParams.get("offset")) || 0);
  const v = visible(env, me), V = me?.id || "", limit = 20;
  const prefs = J(me?.feed_prefs, {}), interests = JSON.stringify((prefs.interests || J(me?.interests, [])).map(s => String(s).toLowerCase().replace(/[^a-z0-9]/g, "")).slice(0, 30)), muted = JSON.stringify((prefs.muted || []).slice(0, 50));
  let extra = " AND p.community_id IS NULL AND NOT EXISTS (SELECT 1 FROM lc_tags t WHERE t.post_id=p.id AND t.tag IN (SELECT value FROM json_each(?)))", args = [muted];
  if (tab === "following") { extra += " AND (p.user_id=? OR p.user_id IN (SELECT followee FROM lc_follows WHERE follower=? AND status='active') OR p.id IN (SELECT pc.post_id FROM lc_post_collabs pc JOIN lc_follows f3 ON f3.followee=pc.user_id AND f3.follower=? AND f3.status='active' WHERE pc.status='accepted'))"; args.push(V, V, V); }
  if (tab === "videos") extra += " AND p.kind='video'";
  if (tab === "business") extra += " AND u.type IN ('business','creator')";
  if (tab === "deals") extra += " AND p.products IS NOT NULL AND p.products!='[]'";
  if (tab === "foryou") {
    const t = now();
    const list = await rows(env, "SELECT p.*" + v.from + "WHERE" + v.where + extra + " AND p.publish_at>? ORDER BY ((SELECT COUNT(*) FROM lc_reactions r WHERE r.post_id=p.id)*2 + (SELECT COUNT(*) FROM lc_comments k WHERE k.post_id=p.id AND k.deleted_at IS NULL)*3 + (SELECT COUNT(*) FROM lc_posts rp WHERE rp.repost_of=p.id AND rp.deleted_at IS NULL)*4" +
      " + CASE WHEN EXISTS (SELECT 1 FROM lc_follows f2 WHERE f2.follower=? AND f2.followee=p.user_id AND f2.status='active') THEN 20 ELSE 0 END" +
      " + CASE WHEN EXISTS (SELECT 1 FROM lc_tags t2 WHERE t2.post_id=p.id AND t2.tag IN (SELECT value FROM json_each(?))) THEN 12 ELSE 0 END + CASE WHEN p.demo=1 THEN 0 ELSE 6 END + 1) * 1.0 / ((?-p.publish_at)/3600.0 + 2) DESC, p.publish_at DESC LIMIT ? OFFSET ?",
      ...v.args, ...args, t - 30 * 86400, V, interests, t, limit, off);
    return { posts: await hydrate(env, me, list), next: list.length === limit ? { offset: off + limit } : null };
  }
  const list = await rows(env, "SELECT p.*" + v.from + "WHERE" + v.where + extra + (before ? " AND p.publish_at<?" : "") + " ORDER BY p.publish_at DESC LIMIT ?", ...v.args, ...args, ...(before ? [before] : []), limit);
  return { posts: await hydrate(env, me, list), next: list.length === limit ? { before: list[list.length - 1].publish_at } : null };
}

function extractTags(text) { return [...new Set([...String(text || "").matchAll(/#([A-Za-z0-9_]{2,40})/g)].map(m => m[1].toLowerCase()))].slice(0, 12); }
// Collab posts: one post shows on both profiles with both names once the invited person accepts (up to 3 people).
async function inviteCollabs(env, me, postId, list) {
  if (!Array.isArray(list)) return;
  const want = [...new Set(list.map(h => String(h || "").trim().replace(/^@/, "").toLowerCase()).filter(Boolean))].slice(0, 3);
  for (const h of want) {
    const u = await userByHandle(env, h);
    if (!u || u.id === me.id || u.demo || !u.handle) bad("@" + h + " isn’t someone you can collab with.");
    if (await blockedEither(env, me.id, u.id)) bad("@" + h + " isn’t someone you can collab with.");
    if (await first(env, "SELECT 1 FROM lc_post_collabs WHERE post_id=? AND user_id=?", postId, u.id)) continue;
    await run(env, "INSERT INTO lc_post_collabs (post_id,user_id,status,created_at) VALUES (?,?,'pending',?)", postId, u.id, now());
    await notify(env, u.id, "postcollab", me.id, postId, "invited you to be a collaborator on a post");
  }
}
async function savePost(env, me, b, existing) {
  const body = clean(b.body, 4000);
  const media = [];
  for (const m of (Array.isArray(b.media) ? b.media : []).slice(0, 10)) {
    const k = String(m.key || m || "");
    const row = await first(env, "SELECT type FROM lc_media WHERE key=? AND owner=?", k, me.id);
    if (!row) bad("Upload your photos and videos first.");
    media.push({ m: k, t: row.type.startsWith("video/") ? "video" : row.type.startsWith("audio/") ? "audio" : "image" });
  }
  let poll = null;
  if (b.poll && Array.isArray(b.poll.options)) {
    const opts = b.poll.options.map(o => oneLine(o, 80)).filter(Boolean).slice(0, 4);
    if (opts.length < 2) bad("A poll needs at least two choices.");
    poll = { options: opts };
  }
  let products = [];
  if (Array.isArray(b.products) && b.products.length) {
    const ids = b.products.map(String).slice(0, 6);
    products = (await rows(env, "SELECT id FROM lc_products WHERE deleted_at IS NULL AND user_id=? AND id IN (" + ids.map(() => "?").join(",") + ")", me.id, ...ids)).map(r => r.id);
  }
  let community = null;
  if (b.community) {
    const c = await first(env, "SELECT c.id FROM lc_communities c JOIN lc_members m ON m.community_id=c.id WHERE (c.id=? OR c.slug=?) AND c.deleted_at IS NULL AND m.user_id=? AND m.role!='pending'", String(b.community), String(b.community), me.id);
    if (!c) bad("Join that community before posting in it.", 403);
    community = c.id;
  }
  let repost = null;
  if (b.repostOf) {
    const o = await canSeePost(env, me, String(b.repostOf));
    if (!o) bad("That post isn’t available.", 404);
    if (o.visibility !== "public") bad("Only public posts can be looped.", 403);
    repost = o.repost_of && !o.body ? o.repost_of : o.id; // loop the original, not a loop of a loop
  }
  if (!body && !media.length && !poll && !repost && !products.length) bad("Write something or add a photo or video.");
  const status = b.status === "draft" ? "draft" : "published";
  let at = now();
  if (b.publishAt) { const t = Math.floor(Number(b.publishAt)); if (t > at + 60) { if (t > at + 180 * 86400) bad("Schedule within the next 6 months."); at = t; } }
  const linked = !media.length && !poll && !repost ? parseEmbed(body) : null; // a pasted YouTube / Spotify / Apple Music link plays right in the post
  const kind = media.some(m => m.t === "video") || linked?.kind === "video" ? "video" : media.some(m => m.t === "audio") || linked?.kind === "music" ? "music" : poll ? "poll" : repost ? "loop" : media.length ? "photo" : "post";
  const visibility = b.visibility === "crew" ? "crew" : "public";
  const sensitive = me.minor ? 0 : (b.sensitive ? 1 : 0);
  if (existing) {
    await run(env, "UPDATE lc_posts SET body=?,media=?,poll=?,products=?,kind=?,visibility=?,sensitive=?,status=?,publish_at=?,edited_at=? WHERE id=?",
      body, JSON.stringify(media), poll ? JSON.stringify(poll) : null, products.length ? JSON.stringify(products) : null, kind, visibility, sensitive, status,
      existing.status === "published" && existing.publish_at <= now() ? existing.publish_at : at, existing.status === "published" && existing.publish_at <= now() ? now() : null, existing.id);
    await run(env, "DELETE FROM lc_tags WHERE post_id=?", existing.id);
    for (const t of extractTags(body)) await run(env, "INSERT OR IGNORE INTO lc_tags (post_id,tag,created_at) VALUES (?,?,?)", existing.id, t, at);
    await inviteCollabs(env, me, existing.id, b.collabs);
    return existing.id;
  }
  const id = nid("pst");
  await run(env, "INSERT INTO lc_posts (id,user_id,community_id,kind,body,media,poll,products,repost_of,sensitive,visibility,status,publish_at,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    id, me.id, community, kind, body, JSON.stringify(media), poll ? JSON.stringify(poll) : null, products.length ? JSON.stringify(products) : null, repost, sensitive, visibility, status, at, now());
  for (const t of extractTags(body)) await run(env, "INSERT OR IGNORE INTO lc_tags (post_id,tag,created_at) VALUES (?,?,?)", id, t, at);
  if (!repost && !community) await inviteCollabs(env, me, id, b.collabs);
  if (status === "published") {
    await mentions(env, body, me.id, id, "post");
    if (linked?.kind === "music") await recordSongPick(env, linked, await songDetails(linked));
    if (repost) { const o = await first(env, "SELECT user_id FROM lc_posts WHERE id=?", repost); await notify(env, o?.user_id, "loop", me.id, repost, "looped your post"); }
  }
  return id;
}

// ---------- messages ----------
export async function canDM(env, me, t) {
  if (!t || t.id === me.id || t.demo) return false;
  if (await blockedEither(env, me.id, t.id)) return false;
  if (t.dm_from === "nobody") return false;
  const theyFollowMe = await followsActive(env, t.id, me.id);
  if (t.dm_from === "crew" || t.minor || me.minor) return theyFollowMe || (me.minor && t.minor && await followsActive(env, me.id, t.id) && theyFollowMe);
  return true;
}
async function convoFor(env, me, id) {
  const c = await first(env, "SELECT c.* FROM lc_convos c JOIN lc_convo_members m ON m.convo_id=c.id WHERE c.id=? AND m.user_id=?", String(id), me.id);
  if (!c) bad("That conversation isn’t available.", 404);
  return c;
}

// ---------- main router ----------
export async function handleLoopCrew(request, env, path) {
  if (!path.startsWith("/api/lc/") && path !== "/api/lc") return null;
  if (!env.DB) bad("Loop Crew isn’t set up yet.", 503);
  await ensure(env);
  await seedDemo(env);
  const url = new URL(request.url), m = request.method;
  const seg = path.slice("/api/lc/".length).split("/").filter(Boolean).map(decodeURIComponent);
  const [a, b, c, d] = seg;
  if (m !== "GET" && m !== "HEAD") sameOrigin(request, env);
  const me = await currentLc(request, env);
  if (a === "stories" || a === "notes" || a === "music") { const r = await handleSocial(request, env, me, a, seg, url); if (r) return r; }
  if (a === "rooms") { const r = await handleLive(request, env, me, seg, url); if (r) return r; bad("Not found.", 404); }
  if (a === "arcade") { const r = await handleArcade(request, env, me, seg, url); if (r) return r; bad("Not found.", 404); }
  const need = () => { if (!me) bad("Sign in to Loop Crew first.", 401); if (!me.handle && !(a === "onboard" || (a === "me" && m === "GET") || a === "auth")) bad("Finish setting up your profile first.", 409); return me; };
  const t = now();

  // ----- auth -----
  if (a === "auth") {
    if (b === "options" && m === "GET") return json({ email: true, phone: false, google: false, apple: false, yahoo: false, open: isOpen(env), note: "Phone, Google, Apple and Yahoo sign-in are coming soon." });
    if (b === "code" && m === "POST") {
      const body = await readJson(request, 2048), email = normalizeEmail(body.email);
      if (email.length > 254 || !EMAIL.test(email)) bad("Enter a valid email address.");
      const ip = request.headers.get("cf-connecting-ip") || "unknown";
      if (!await rateLimit(env, "lc-code-ip", ip, 20, 3600) || !await rateLimit(env, "lc-code-email", email, 5, 3600)) bad("Too many codes requested. Please wait a little and try again.", 429);
      if (!(await allowedEmail(env, email))) bad("Loop Crew is in private testing right now. It opens to everyone soon.", 403);
      const code = String(100000 + (parseInt(randomHex(4), 16) % 900000));
      await run(env, "INSERT INTO lc_codes (email,code_hash,tries,expires_at) VALUES (?,?,0,?) ON CONFLICT(email) DO UPDATE SET code_hash=excluded.code_hash, tries=0, expires_at=excluded.expires_at", email, await sha256(email + ":" + code), t + CODE_MIN * 60);
      const mail = await sendEmail(env, { to: [email], subject: "Your Loop Crew code: " + code, text: "Your Loop Crew sign-in code is " + code + "\n\nIt expires in " + CODE_MIN + " minutes. If you didn’t ask for it, you can ignore this email.\n\nLoop Crew" });
      const out = { message: "We emailed you a 6-digit code." };
      if (mail.state !== "sent") {
        if (env.DEV_SHOW_LOGIN_LINK === "true" && !secure(env)) return json({ ...out, devCode: code });
        bad(mail.state === "not_configured" ? "Email sign-in isn’t connected yet." : "We couldn’t send the code. Please try again shortly.", 503);
      }
      return json(out);
    }
    if (b === "verify" && m === "POST") {
      const body = await readJson(request, 2048), email = normalizeEmail(body.email), code = String(body.code || "").replace(/\D/g, "");
      if (!EMAIL.test(email) || code.length !== 6) bad("Enter the 6-digit code from your email.");
      const row = await first(env, "SELECT code_hash,tries,expires_at FROM lc_codes WHERE email=?", email);
      if (!row || row.expires_at < t || row.tries >= 5) bad("That code expired. Ask for a new one.", 400);
      if (row.code_hash !== await sha256(email + ":" + code)) { await run(env, "UPDATE lc_codes SET tries=tries+1 WHERE email=?", email); bad("That code isn’t right. Check your email and try again.", 400); }
      await run(env, "DELETE FROM lc_codes WHERE email=?", email);
      if (!(await allowedEmail(env, email))) bad("Loop Crew is in private testing right now.", 403);
      let u = await first(env, "SELECT id,suspended FROM lc_users WHERE email=? AND deleted_at IS NULL", email);
      if (u?.suspended) bad("This account is suspended. Contact Loop Crew support.", 403);
      if (!u) { const uid = nid("lcu"); await run(env, "INSERT INTO lc_users (id,email,founding,created_at) VALUES (?,?,?,?)", uid, email, isOpen(env) ? 0 : 1, t); u = { id: uid }; }
      const keep = body.keep !== false, sid = randomHex(32), exp = t + (keep ? KEEP_DAYS * 86400 : SHORT_HOURS * 3600);
      await run(env, "INSERT INTO lc_sessions (id_hash,user_id,persistent,created_at,expires_at) VALUES (?,?,?,?,?)", await sha256(sid), u.id, keep ? 1 : 0, t, exp);
      await run(env, "DELETE FROM lc_sessions WHERE expires_at<?", t);
      return json({ ok: true }, 200, { "Set-Cookie": cookie(env, sid, keep ? KEEP_DAYS * 86400 : null) });
    }
    if (b === "signout" && m === "POST") {
      const raw = cookies(request)[COOKIE];
      if (raw && /^[a-f0-9]{64}$/.test(raw)) await run(env, "DELETE FROM lc_sessions WHERE id_hash=?", await sha256(raw));
      if (me && body0(url) === "all") await run(env, "DELETE FROM lc_sessions WHERE user_id=?", me.id);
      return json({ ok: true }, 200, { "Set-Cookie": cookie(env, "", 0) });
    }
    return null;
  }

  // ----- public media -----
  if (a === "media" && b && m === "GET") {
    if (!/^[a-f0-9]{32}$/.test(b) || !env.BUCKET) bad("Not found.", 404);
    const row = await first(env, "SELECT type FROM lc_media WHERE key=?", b);
    const obj = row && await env.BUCKET.get("loopcrew/" + b);
    if (!obj) bad("Not found.", 404);
    return new Response(obj.body, { headers: { "Content-Type": row.type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" } });
  }

  // ----- me & onboarding -----
  if (a === "me" && !b && m === "GET") {
    if (!me) return json({ user: null, open: isOpen(env) });
    const unread = await first(env, "SELECT COUNT(*) n FROM lc_notifs WHERE user_id=? AND read=0", me.id);
    const msgs = await first(env, "SELECT COUNT(*) n FROM lc_msgs x JOIN lc_convo_members cm ON cm.convo_id=x.convo_id AND cm.user_id=? WHERE x.id>cm.last_read AND x.sender!=? AND (x.to_user IS NULL OR x.to_user=?)", me.id, me.id, me.id);
    return json({ user: { ...pub(me), email: me.email, bio: me.bio || "", interests: J(me.interests, []), location: me.location || "", banner: mediaUrl(me.banner), avatarKey: me.avatar, bannerKey: me.banner,
      theme: me.theme || null, bannerPos: J(me.banner_pos, null), mood: me.mood || "", song: songOut(me), voiceIntro: mediaUrl(me.voice_intro), voiceIntroKey: me.voice_intro || null, profileVideo: videoOut(me.profile_video), autoplay: me.autoplay || "song", links: J(me.links, []), biz: J(me.biz, {}), privacy: me.privacy, dmFrom: me.dm_from,
      minor: !!me.minor, sensitiveOk: !!me.sensitive_ok, feedPrefs: J(me.feed_prefs, {}), notifPrefs: J(me.notif_prefs, {}), ssLinked: !!me.ss_user_id, needsSetup: !me.handle, admin: isAdmin(env, me) },
      unread: { notifications: unread.n, messages: msgs.n }, open: isOpen(env), categories: CATEGORIES, topics: TOPICS, reportReasons: REPORT_REASONS });
  }
  if (a === "onboard" && m === "POST") {
    if (!me) bad("Sign in first.", 401);
    const body = await readJson(request, 8192);
    const year = Math.floor(Number(body.birthYear)), age = new Date().getUTCFullYear() - year;
    if (!year || year < 1900 || age > 120) bad("Enter the year you were born.");
    if (age < 13) {
      await run(env, "DELETE FROM lc_sessions WHERE user_id=?", me.id); await run(env, "DELETE FROM lc_users WHERE id=? AND handle IS NULL", me.id);
      bad("Loop Crew is for people 13 and older.", 403);
    }
    if (body.terms !== true) bad("Please agree to the Terms and Privacy Policy.");
    const handle = String(body.handle || "").trim().replace(/^@/, "").toLowerCase();
    if (!/^[a-z0-9_.]{3,24}$/.test(handle) || /^\.|\.$|\.\./.test(handle)) bad("Handles use 3–24 letters, numbers, dots or underscores.");
    if (reservedFor(env, me, handle)) bad("That handle is reserved.");
    if (await first(env, "SELECT 1 FROM lc_users WHERE handle=? AND id!=?", handle, me.id)) bad("That handle is taken. Try another.", 409);
    const name = oneLine(body.name, 60) || handle, type = TYPES.includes(body.type) ? body.type : "personal", minor = age < 18 ? 1 : 0;
    const interests = (Array.isArray(body.interests) ? body.interests : []).map(s => oneLine(s, 30)).filter(Boolean).slice(0, 20);
    await run(env, "UPDATE lc_users SET handle=?,name=?,type=?,birth_year=?,minor=?,privacy=?,dm_from=?,sensitive_ok=0,interests=?,terms_at=? WHERE id=?",
      handle, name, type, year, minor, minor ? "private" : "public", minor ? "crew" : "everyone", JSON.stringify(interests), t, me.id);
    return json({ ok: true, minor: !!minor });
  }
  if (a === "me" && !b && m === "PATCH") {
    need(); const body = await readJson(request, 16384), set = [], args = [];
    const put = (col, v) => { set.push(col + "=?"); args.push(v); };
    if ("name" in body) put("name", oneLine(body.name, 60) || me.handle);
    if ("handle" in body) {
      const h = String(body.handle || "").trim().replace(/^@/, "").toLowerCase();
      if (!/^[a-z0-9_.]{3,24}$/.test(h)) bad("Handles use 3–24 letters, numbers, dots or underscores.");
      if (h !== me.handle && reservedFor(env, me, h)) bad("That handle is reserved.");
      if (h !== me.handle && await first(env, "SELECT 1 FROM lc_users WHERE handle=?", h)) bad("That handle is taken.", 409);
      put("handle", h);
    }
    if ("bio" in body) put("bio", clean(body.bio, 300));
    if ("location" in body) put("location", oneLine(body.location, 60));
    if ("mood" in body) put("mood", oneLine(body.mood, 40));
    if ("interests" in body) put("interests", JSON.stringify((Array.isArray(body.interests) ? body.interests : []).map(s => oneLine(s, 30)).filter(Boolean).slice(0, 20)));
    if ("avatar" in body) put("avatar", await mediaField(env, me, body.avatar));
    if ("banner" in body) put("banner", await mediaField(env, me, body.banner));
    if ("theme" in body) put("theme", LOOKS.includes(body.theme) ? body.theme : "twilight");
    if ("bannerPos" in body) { const z = body.bannerPos || {}, n = (v, lo, hi, d) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : d)); put("banner_pos", JSON.stringify({ x: n(z.x, 0, 100, 50), y: n(z.y, 0, 100, 50), z: n(z.z, 1, 3, 1) })); }
    if ("song" in body) { // a pasted link / embed code, a search pick, or an uploaded audio file
      const sg = body.song || {}, raw = String(sg.key || sg.url || "").trim();
      if (!raw) { put("song_title", null); put("song_url", null); put("song_meta", null); }
      else if (/^[a-f0-9]{32}$/.test(raw)) {
        const row = await first(env, "SELECT type FROM lc_media WHERE key=? AND owner=?", raw, me.id);
        if (!row || !row.type.startsWith("audio/")) bad("Upload the song file first.");
        put("song_url", raw); put("song_title", oneLine(sg.title, 80) || "My song"); put("song_meta", JSON.stringify({ provider: "upload", artist: oneLine(sg.artist, 80) }));
      } else {
        const e = parseEmbed(raw); if (!e) bad("That link isn’t one we can play. Try YouTube, Spotify, Apple Music or SoundCloud, or upload the song.");
        const d = { ...(await songDetails(e)) }; if (sg.title) d.title = oneLine(sg.title, 120); if (sg.artist) d.artist = oneLine(sg.artist, 80); if (sg.thumb && /^https:\/\/i\.ytimg\.com\//.test(sg.thumb)) d.thumb = sg.thumb;
        put("song_url", e.url); put("song_title", oneLine(d.title, 120) || e.title || "Profile song"); put("song_meta", JSON.stringify({ provider: e.provider, artist: d.artist || "", thumb: d.thumb || e.thumb || null }));
        await recordSongPick(env, e, d);
      }
    }
    if ("voiceIntro" in body) {
      const k = body.voiceIntro;
      if (!k) put("voice_intro", null);
      else { const row = /^[a-f0-9]{32}$/.test(String(k)) ? await first(env, "SELECT type FROM lc_media WHERE key=? AND owner=?", String(k), me.id) : null; if (!row || !row.type.startsWith("audio/")) bad("Record or upload your Voice Intro first."); put("voice_intro", String(k)); }
    }
    if ("profileVideo" in body) { // an uploaded commercial / intro video, or a YouTube or Vimeo link
      const k = String(body.profileVideo || "").trim();
      if (!k) put("profile_video", null);
      else if (/^[a-f0-9]{32}$/.test(k)) { const row = await first(env, "SELECT type FROM lc_media WHERE key=? AND owner=?", k, me.id); if (!row || !row.type.startsWith("video/")) bad("Upload the video first."); put("profile_video", k); }
      else { const e = parseEmbed(k); if (!e || !["youtube", "vimeo"].includes(e.provider)) bad("Paste a YouTube or Vimeo link, or upload a video."); put("profile_video", e.url); }
    }
    if ("autoplay" in body) put("autoplay", ["song", "voice", "off"].includes(body.autoplay) ? body.autoplay : "song");
    if ("links" in body) put("links", JSON.stringify((Array.isArray(body.links) ? body.links : []).slice(0, 10).map(l => ({ label: oneLine(l.label, 40), url: httpsUrl(l.url) })).filter(l => l.url)));
    if ("biz" in body) { const z = body.biz || {}; put("biz", JSON.stringify({ category: oneLine(z.category, 40), hours: oneLine(z.hours, 120), area: oneLine(z.area, 80), website: httpsUrl(z.website), booking: httpsUrl(z.booking), about: clean(z.about, 600) })); }
    if ("privacy" in body) put("privacy", me.minor ? "private" : body.privacy === "private" ? "private" : "public");
    if ("dmFrom" in body) put("dm_from", ["everyone", "crew", "nobody"].includes(body.dmFrom) ? (me.minor && body.dmFrom === "everyone" ? "crew" : body.dmFrom) : "everyone");
    if ("sensitiveOk" in body) put("sensitive_ok", me.minor ? 0 : body.sensitiveOk ? 1 : 0);
    if ("feedPrefs" in body) { const f = body.feedPrefs || {}; put("feed_prefs", JSON.stringify({ interests: (f.interests || []).map(s => oneLine(s, 30)).filter(Boolean).slice(0, 30), muted: (f.muted || []).map(s => String(s).toLowerCase().replace(/[^a-z0-9_]/g, "")).filter(Boolean).slice(0, 50) })); }
    if ("notifPrefs" in body) { const n = {}; for (const k of ["like", "comment", "follow", "top10", "message", "mention", "loop", "community", "collab", "review", "class", "story", "note", "live", "postcollab", "arcade"]) if (body.notifPrefs?.[k] === false) n[k] = false; put("notif_prefs", JSON.stringify(n)); }
    if ("type" in body) {
      if (!TYPES.includes(body.type)) bad("Pick personal, creator or business.");
      put("type", body.type); // switching keeps every post, connection and message
    }
    if (!set.length) bad("Nothing to change.");
    await run(env, "UPDATE lc_users SET " + set.join(",") + " WHERE id=?", ...args, me.id);
    return json({ ok: true });
  }
  if (a === "me" && b === "delete" && m === "POST") {
    need(); const body = await readJson(request, 1024);
    if (String(body.confirm || "") !== "DELETE") bad("Type DELETE to confirm.");
    const keys = await rows(env, "SELECT key FROM lc_media WHERE owner=?", me.id);
    for (const k of keys) { try { await env.BUCKET?.delete("loopcrew/" + k.key); } catch {} }
    await env.DB.batch([
      ["UPDATE lc_users SET email=NULL, handle=NULL, name='Deleted member', bio=NULL, interests=NULL, location=NULL, avatar=NULL, banner=NULL, mood=NULL, song_title=NULL, song_url=NULL, song_meta=NULL, voice_intro=NULL, profile_video=NULL, links=NULL, biz=NULL, birth_year=NULL, ss_user_id=NULL, deleted_at=? WHERE id=?", t, me.id],
      ["UPDATE lc_posts SET deleted_at=? WHERE user_id=? AND deleted_at IS NULL", t, me.id],
      ["UPDATE lc_comments SET deleted_at=?, body='' WHERE user_id=?", t, me.id],
      ["UPDATE lc_products SET deleted_at=? WHERE user_id=?", t, me.id],
      ["UPDATE lc_classes SET deleted_at=? WHERE user_id=?", t, me.id],
      ["DELETE FROM lc_media WHERE owner=?", me.id], ["DELETE FROM lc_sessions WHERE user_id=?", me.id],
      ["DELETE FROM lc_follows WHERE follower=? OR followee=?", me.id, me.id], ["DELETE FROM lc_top10 WHERE owner=? OR member=?", me.id, me.id],
      ["DELETE FROM lc_convo_members WHERE user_id=?", me.id], ["DELETE FROM lc_msgs WHERE sender=? OR to_user=?", me.id, me.id],
      ["DELETE FROM lc_notifs WHERE user_id=? OR actor=?", me.id, me.id], ["DELETE FROM lc_members WHERE user_id=?", me.id], ["DELETE FROM lc_keys WHERE user_id=?", me.id],
      ["DELETE FROM lc_reactions WHERE user_id=?", me.id], ["DELETE FROM lc_saves WHERE user_id=?", me.id], ["DELETE FROM lc_wish WHERE user_id=?", me.id],
      ["DELETE FROM lc_playlists WHERE user_id=?", me.id], ["UPDATE lc_stories SET deleted_at=? WHERE user_id=?", t, me.id], ["DELETE FROM lc_notes WHERE user_id=?", me.id], ["DELETE FROM lc_story_views WHERE user_id=?", me.id], ["DELETE FROM lc_story_likes WHERE user_id=?", me.id], ["DELETE FROM lc_templates WHERE user_id=?", me.id], ["DELETE FROM lc_enroll WHERE user_id=?", me.id],
    ].map(([s, ...x]) => env.DB.prepare(s).bind(...x)));
    return json({ ok: true }, 200, { "Set-Cookie": cookie(env, "", 0) });
  }
  if (a === "me" && b === "connect-sitestyles") { // optional account link (reserved; stores only the link)
    need();
    if (m === "POST") { if (!env.SS_USER?.id) bad("Sign in to SiteStyles in this browser first, then come back.", 409); await run(env, "UPDATE lc_users SET ss_user_id=? WHERE id=?", env.SS_USER.id, me.id); return json({ ok: true }); }
    if (m === "DELETE") { await run(env, "UPDATE lc_users SET ss_user_id=NULL WHERE id=?", me.id); return json({ ok: true }); }
  }

  if (a === "me" && b === "media" && m === "GET") { // my uploaded photos, for Post Roulette spins
    need(); const kind = ["audio", "video", "image"].includes(url.searchParams.get("kind")) ? url.searchParams.get("kind") : "image";
    const list = await rows(env, "SELECT key, type, created_at FROM lc_media WHERE owner=? AND type LIKE ? ORDER BY created_at DESC LIMIT 60", me.id, kind + "/%");
    const label = x => x.key === me.song_url ? (me.song_title || "My song") : x.key === me.voice_intro ? "Voice Intro" : kind === "audio" ? "Sound from " + new Date(x.created_at * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
    return json({ media: list.map(x => ({ key: x.key, url: mediaUrl(x.key), type: x.type, name: label(x) })) });
  }
  // ----- uploads -----
  if (a === "media" && !b && m === "POST") { need(); return json(await upload(request, env, me, ["image", "video", "audio"])); }

  // ----- feed & posts -----
  if (a === "feed" && m === "GET") return json(await feed(env, me, url));
  if (a === "posts" && !b && m === "POST") {
    need();
    if (!await rateLimit(env, "lc-post", me.id, 30, 3600)) bad("You’re posting a lot. Take a short break and try again.", 429);
    const id = await savePost(env, me, await readJson(request, 32768));
    const p = await first(env, "SELECT * FROM lc_posts WHERE id=?", id);
    return json({ post: (await hydrate(env, me, [p]))[0] });
  }
  if (a === "posts" && b) {
    const pid = b;
    if (!c && m === "GET") {
      const p = await canSeePost(env, me, pid) || (me ? await first(env, "SELECT * FROM lc_posts WHERE id=? AND user_id=? AND deleted_at IS NULL", pid, me.id) : null);
      if (!p) bad("That post isn’t available.", 404);
      return json({ post: (await hydrate(env, me, [p]))[0] });
    }
    need();
    if (c === "collab" && m === "POST") { // the invited person accepts, declines, or later leaves the collab
      const row = await first(env, "SELECT status FROM lc_post_collabs WHERE post_id=? AND user_id=?", pid, me.id); if (!row) bad("That invite is gone.", 404);
      const action = (await readJson(request, 512)).action;
      if (action === "accept") {
        await run(env, "UPDATE lc_post_collabs SET status='accepted' WHERE post_id=? AND user_id=?", pid, me.id);
        const p = await first(env, "SELECT user_id FROM lc_posts WHERE id=?", pid); await notify(env, p?.user_id, "postcollab", me.id, pid, "accepted your collab. The post now shows on both profiles");
        return json({ status: "accepted" });
      }
      await run(env, "DELETE FROM lc_post_collabs WHERE post_id=? AND user_id=?", pid, me.id); return json({ status: null });
    }
    if (c === "collabs" && m === "GET") { const r = await rows(env, "SELECT user_id, status FROM lc_post_collabs WHERE post_id=?", pid); const um = await usersMap(env, r.map(x => x.user_id)); return json({ collabs: r.map(x => ({ ...pub(um.get(x.user_id)), status: x.status })).filter(x => x.id) }); }
    const own = await first(env, "SELECT * FROM lc_posts WHERE id=? AND user_id=? AND deleted_at IS NULL", pid, me.id);
    if (!c && m === "PATCH") { if (!own) bad("You can only edit your own posts.", 403); await savePost(env, me, await readJson(request, 32768), own); return json({ post: (await hydrate(env, me, [await first(env, "SELECT * FROM lc_posts WHERE id=?", pid)]))[0] }); }
    if (!c && m === "DELETE") { if (!own) bad("You can only delete your own posts.", 403); await run(env, "UPDATE lc_posts SET deleted_at=? WHERE id=?", t, pid); return json({ ok: true }); }
    if (c === "hide" && m === "POST") { // community moderators and Loop Crew admin
      const p = await first(env, "SELECT * FROM lc_posts WHERE id=?", pid); if (!p) bad("Not found.", 404);
      const mod = p.community_id && await first(env, "SELECT 1 FROM lc_members WHERE community_id=? AND user_id=? AND role IN ('owner','mod')", p.community_id, me.id);
      if (!mod && !isAdmin(env, me)) bad("Only moderators can hide posts.", 403);
      await run(env, "UPDATE lc_posts SET hidden=1 WHERE id=?", pid); return json({ ok: true });
    }
    const p = await canSeePost(env, me, pid); if (!p) bad("That post isn’t available.", 404);
    if (c === "react" && m === "POST") {
      const had = await first(env, "SELECT 1 FROM lc_reactions WHERE post_id=? AND user_id=?", pid, me.id);
      if (had) await run(env, "DELETE FROM lc_reactions WHERE post_id=? AND user_id=?", pid, me.id);
      else { if (!await rateLimit(env, "lc-react", me.id, 600, 3600)) bad("Slow down a little.", 429); await run(env, "INSERT OR IGNORE INTO lc_reactions (post_id,user_id,created_at) VALUES (?,?,?)", pid, me.id, t); await notify(env, p.user_id, "like", me.id, pid, "liked your post"); }
      return json({ liked: !had, count: (await first(env, "SELECT COUNT(*) n FROM lc_reactions WHERE post_id=?", pid)).n });
    }
    if (c === "save" && m === "POST") {
      const had = await first(env, "SELECT 1 FROM lc_saves WHERE post_id=? AND user_id=?", pid, me.id);
      if (had) await run(env, "DELETE FROM lc_saves WHERE post_id=? AND user_id=?", pid, me.id); else await run(env, "INSERT OR IGNORE INTO lc_saves (post_id,user_id,created_at) VALUES (?,?,?)", pid, me.id, t);
      return json({ saved: !had });
    }
    if (c === "loop" && m === "POST") { // "Loop it": toggle a plain reshare
      const target = p.repost_of && !p.body ? p.repost_of : pid;
      const mineLoop = await first(env, "SELECT id FROM lc_posts WHERE user_id=? AND repost_of=? AND deleted_at IS NULL AND (body IS NULL OR body='')", me.id, target);
      if (mineLoop) { await run(env, "UPDATE lc_posts SET deleted_at=? WHERE id=?", t, mineLoop.id); return json({ looped: false }); }
      if (!await rateLimit(env, "lc-post", me.id, 30, 3600)) bad("You’re posting a lot. Take a short break.", 429);
      await savePost(env, me, { repostOf: target });
      return json({ looped: true });
    }
    if (c === "vote" && m === "POST") {
      const poll = J(p.poll, null); if (!poll) bad("That post isn’t a poll.");
      const ch = Math.floor(Number((await readJson(request, 256)).choice));
      if (!(ch >= 0 && ch < poll.options.length)) bad("Pick one of the choices.");
      await run(env, "INSERT INTO lc_votes (post_id,user_id,choice) VALUES (?,?,?) ON CONFLICT(post_id,user_id) DO UPDATE SET choice=excluded.choice", pid, me.id, ch);
      return json({ post: (await hydrate(env, me, [p]))[0] });
    }
    if (c === "comments" && m === "GET") {
      const list = await rows(env, "SELECT k.* FROM lc_comments k JOIN lc_users u ON u.id=k.user_id WHERE k.post_id=? AND k.deleted_at IS NULL AND u.deleted_at IS NULL AND u.suspended=0 AND NOT EXISTS (SELECT 1 FROM lc_blocks b WHERE (b.blocker=? AND b.blocked=k.user_id) OR (b.blocker=k.user_id AND b.blocked=?)) ORDER BY k.created_at LIMIT 300", pid, me.id, me.id);
      const users = await usersMap(env, list.map(k => k.user_id));
      return json({ comments: list.map(k => ({ id: k.id, parent: k.parent_id, body: k.body, at: k.created_at, author: pub(users.get(k.user_id)), mine: k.user_id === me.id })) });
    }
    if (c === "comments" && m === "POST") {
      if (!await rateLimit(env, "lc-comment", me.id, 120, 3600)) bad("You’re commenting a lot. Take a short break.", 429);
      const body = await readJson(request, 4096), text = clean(body.body, 1000); if (!text) bad("Write a comment first.");
      let parent = null;
      if (body.parent) { const pr = await first(env, "SELECT id,user_id,parent_id FROM lc_comments WHERE id=? AND post_id=? AND deleted_at IS NULL", String(body.parent), pid); if (!pr) bad("That comment is gone."); parent = pr.parent_id || pr.id; if (pr.user_id !== p.user_id) await notify(env, pr.user_id, "comment", me.id, pid, "replied to your comment"); }
      const id = nid("cmt");
      await run(env, "INSERT INTO lc_comments (id,post_id,user_id,parent_id,body,created_at) VALUES (?,?,?,?,?,?)", id, pid, me.id, parent, text, t);
      await notify(env, p.user_id, "comment", me.id, pid, "commented: " + text.slice(0, 80));
      await mentions(env, text, me.id, pid, "comment");
      return json({ id });
    }
    if (c === "report" && m === "POST") return json(await report(env, me, "post", pid, await readJson(request, 4096)));
    return null;
  }
  if (a === "comments" && b && m === "DELETE") {
    need();
    const k = await first(env, "SELECT k.*, p.user_id post_owner FROM lc_comments k JOIN lc_posts p ON p.id=k.post_id WHERE k.id=?", b);
    if (!k || (k.user_id !== me.id && k.post_owner !== me.id && !isAdmin(env, me))) bad("You can’t remove that comment.", 403);
    await run(env, "UPDATE lc_comments SET deleted_at=? WHERE id=? OR parent_id=?", t, b, b); return json({ ok: true });
  }
  if (a === "comments" && b && c === "report" && m === "POST") { need(); return json(await report(env, me, "comment", b, await readJson(request, 4096))); }

  // ----- profiles -----
  if (a === "u" && b) {
    const u = await userByHandle(env, b);
    if (!u || (me && await blockedEither(env, me.id, u.id) && !(c === "block"))) bad("That profile isn’t available.", 404);
    const V = me?.id || "", isMe = u.id === V;
    if (!c && m === "GET") {
      if (!isMe && me) { const day = Math.floor(t / 86400); await run(env, "INSERT INTO lc_views (user_id,day,n) VALUES (?,?,1) ON CONFLICT(user_id,day) DO UPDATE SET n=n+1", u.id, day); }
      const follow = me ? await first(env, "SELECT status FROM lc_follows WHERE follower=? AND followee=?", V, u.id) : null;
      const canSee = isMe || u.privacy === "public" || follow?.status === "active";
      const counts = {
        followers: (await first(env, "SELECT COUNT(*) n FROM lc_follows f JOIN lc_users x ON x.id=f.follower WHERE f.followee=? AND f.status='active' AND x.deleted_at IS NULL", u.id)).n,
        following: (await first(env, "SELECT COUNT(*) n FROM lc_follows f JOIN lc_users x ON x.id=f.followee WHERE f.follower=? AND f.status='active' AND x.deleted_at IS NULL", u.id)).n,
        posts: (await first(env, "SELECT COUNT(*) n FROM lc_posts WHERE user_id=? AND deleted_at IS NULL AND hidden=0 AND status='published' AND publish_at<=? AND community_id IS NULL", u.id, t)).n,
        videos: (await first(env, "SELECT COUNT(*) n FROM lc_posts p WHERE p.user_id=? AND p.deleted_at IS NULL AND p.hidden=0 AND p.status='published' AND p.publish_at<=? AND" + VIDEO_SQL, u.id, t)).n,
        reposts: (await first(env, "SELECT COUNT(*) n FROM lc_posts WHERE user_id=? AND deleted_at IS NULL AND hidden=0 AND status='published' AND publish_at<=? AND repost_of IS NOT NULL", u.id, t)).n,
        products: (await first(env, "SELECT COUNT(*) n FROM lc_products WHERE user_id=? AND deleted_at IS NULL", u.id)).n,
        classes: (await first(env, "SELECT COUNT(*) n FROM lc_classes WHERE user_id=? AND deleted_at IS NULL", u.id)).n,
        playlists: (await first(env, "SELECT COUNT(*) n FROM lc_playlists WHERE user_id=?", u.id)).n,
      };
      const top = await rows(env, "SELECT t.member, t.status, (SELECT 1 FROM lc_top10 r WHERE r.owner=t.member AND r.member=t.owner AND r.status='approved') merged FROM lc_top10 t JOIN lc_users x ON x.id=t.member WHERE t.owner=? AND x.deleted_at IS NULL" + (isMe ? "" : " AND t.status='approved'") + " ORDER BY t.pos, t.created_at", u.id);
      const tu = await usersMap(env, top.map(r => r.member));
      const rel = me && !isMe ? {
        follow: follow?.status || null, followsMe: await followsActive(env, u.id, V),
        inMyTop10: (await first(env, "SELECT status FROM lc_top10 WHERE owner=? AND member=?", V, u.id))?.status || null,
        meInTheirs: (await first(env, "SELECT status FROM lc_top10 WHERE owner=? AND member=?", u.id, V))?.status || null,
        blocked: !!(await first(env, "SELECT 1 FROM lc_blocks WHERE blocker=? AND blocked=?", V, u.id)),
        canMessage: await canDM(env, me, u),
      } : null;
      const avg = await first(env, "SELECT COUNT(*) n, AVG(r.stars) a FROM lc_reviews r JOIN lc_products p ON p.id=r.product_id WHERE p.user_id=? AND p.deleted_at IS NULL", u.id);
      return json({ profile: { ...pub(u), bio: u.bio || "", interests: J(u.interests, []), location: u.location || "", banner: mediaUrl(u.banner), mood: u.mood || "", song: songOut(u), voiceIntro: canSee ? mediaUrl(u.voice_intro) : null, profileVideo: canSee ? videoOut(u.profile_video) : null, autoplay: u.autoplay || "song", story: (await storyRings(env, me, [u.id])).get(u.id) || null, note: canSee ? await noteFor(env, me, u.id) : null,
        links: J(u.links, []), biz: u.type !== "personal" ? J(u.biz, {}) : null, privacy: u.privacy, joined: u.created_at, minor: undefined, theme: u.theme || null, bannerPos: J(u.banner_pos, null) },
        canSee, isMe, counts, rel, reviews: { count: avg.n, avg: avg.a ? Math.round(avg.a * 10) / 10 : null },
        top10: top.map(r => ({ ...pub(tu.get(r.member)), status: r.status, merged: !!r.merged })),
        badges: await badges(env, u), certificates: canSee ? await certificates(env, u.id) : [] });
    }
    if (c === "posts" && m === "GET") {
      const tab = url.searchParams.get("tab") || "posts", v = visible(env, me), before = Number(url.searchParams.get("before")) || 0;
      if (tab === "music") {
        const pl = await rows(env, "SELECT id,title,items,created_at FROM lc_playlists WHERE user_id=? ORDER BY created_at DESC", u.id);
        const canSee = isMe || u.privacy === "public" || await followsActive(env, V, u.id);
        const mp = canSee ? await rows(env, "SELECT p.*" + v.from + "WHERE p.user_id=? AND p.kind='music' AND" + v.where + " ORDER BY p.publish_at DESC LIMIT 30", u.id, ...v.args) : [];
        return json({ playlists: canSee ? pl.map(x => ({ id: x.id, title: x.title, items: J(x.items, []) })) : [], song: songOut(u), posts: await hydrate(env, me, mp) });
      }
      const extra = tab === "videos" ? " AND" + VIDEO_SQL : tab === "photos" ? " AND p.kind='photo'" : tab === "loops" || tab === "reposts" ? " AND p.repost_of IS NOT NULL" : " AND p.community_id IS NULL";
      const withCollabs = tab === "posts" || tab === "videos"; // collab posts show on every collaborator's profile
      const owner = withCollabs ? "(p.user_id=? OR p.id IN (SELECT post_id FROM lc_post_collabs WHERE user_id=? AND status='accepted'))" : "p.user_id=?", oargs = withCollabs ? [u.id, u.id] : [u.id];
      const list = await rows(env, "SELECT p.*" + v.from + "WHERE " + owner + " AND" + v.where + extra + (before ? " AND p.publish_at<?" : "") + " ORDER BY p.publish_at DESC LIMIT 24", ...oargs, ...v.args, ...(before ? [before] : []));
      return json({ posts: await hydrate(env, me, list), next: list.length === 24 ? { before: list[23].publish_at } : null });
    }
    if (c === "products" && m === "GET") return json({ products: await productList(env, me, " AND p.user_id=?", [u.id], 60) });
    if (c === "classes" && m === "GET") return json({ classes: await classList(env, me, " AND c.user_id=?", [u.id]) });
    if (c === "followers" || c === "following") {
      const canSee = isMe || u.privacy === "public" || (me && await followsActive(env, V, u.id));
      if (!canSee) return json({ people: [] });
      const list = await rows(env, c === "followers" ? "SELECT f.follower x FROM lc_follows f JOIN lc_users z ON z.id=f.follower WHERE f.followee=? AND f.status='active' AND z.deleted_at IS NULL ORDER BY f.created_at DESC LIMIT 200" : "SELECT f.followee x FROM lc_follows f JOIN lc_users z ON z.id=f.followee WHERE f.follower=? AND f.status='active' AND z.deleted_at IS NULL ORDER BY f.created_at DESC LIMIT 200", u.id);
      const um = await usersMap(env, list.map(r => r.x)); return json({ people: list.map(r => pub(um.get(r.x))).filter(Boolean) });
    }
    need();
    if (c === "tapin" && m === "POST") { // Tap In = follow
      if (isMe) bad("That’s you.");
      if (u.demo) bad("This is an example profile, so it can’t be followed.");
      const had = await first(env, "SELECT status FROM lc_follows WHERE follower=? AND followee=?", me.id, u.id);
      if (had) { await run(env, "DELETE FROM lc_follows WHERE follower=? AND followee=?", me.id, u.id); return json({ follow: null }); }
      if (!await rateLimit(env, "lc-follow", me.id, 200, 86400)) bad("You’ve tapped in with a lot of people today. Try again tomorrow.", 429);
      const status = u.privacy === "private" ? "pending" : "active";
      await run(env, "INSERT INTO lc_follows (follower,followee,status,created_at) VALUES (?,?,?,?)", me.id, u.id, status, t);
      await notify(env, u.id, "follow", me.id, me.handle, status === "pending" ? "wants to tap in with you" : "tapped in with you");
      return json({ follow: status });
    }
    if (c === "top10" && m === "POST") {
      if (isMe || u.demo) bad("You can’t add that profile.");
      const n = await first(env, "SELECT COUNT(*) n FROM lc_top10 WHERE owner=?", me.id);
      if (n.n >= 10) bad("Your Top 10 is full. Remove someone first.", 409);
      await run(env, "INSERT OR IGNORE INTO lc_top10 (owner,member,status,pos,created_at) VALUES (?,?,'pending',?,?)", me.id, u.id, n.n, t);
      await notify(env, u.id, "top10", me.id, me.handle, "wants to add you to their Top 10");
      return json({ status: "pending" });
    }
    if (c === "top10" && m === "DELETE") { await run(env, "DELETE FROM lc_top10 WHERE owner=? AND member=?", me.id, u.id); return json({ ok: true }); }
    if (c === "block" && m === "POST") {
      if (isMe) bad("That’s you.");
      const had = await first(env, "SELECT 1 FROM lc_blocks WHERE blocker=? AND blocked=?", me.id, u.id);
      if (had) { await run(env, "DELETE FROM lc_blocks WHERE blocker=? AND blocked=?", me.id, u.id); return json({ blocked: false }); }
      await env.DB.batch([
        ["INSERT OR IGNORE INTO lc_blocks (blocker,blocked,created_at) VALUES (?,?,?)", me.id, u.id, t],
        ["DELETE FROM lc_follows WHERE (follower=? AND followee=?) OR (follower=? AND followee=?)", me.id, u.id, u.id, me.id],
        ["DELETE FROM lc_top10 WHERE (owner=? AND member=?) OR (owner=? AND member=?)", me.id, u.id, u.id, me.id],
      ].map(([s, ...x]) => env.DB.prepare(s).bind(...x)));
      return json({ blocked: true });
    }
    if (c === "report" && m === "POST") return json(await report(env, me, "user", u.id, await readJson(request, 4096)));
    if (c === "collab" && m === "POST") {
      if (!["creator", "business"].includes(me.type)) bad("Collab invites are for creator and business profiles.", 403);
      if (isMe || u.demo) bad("You can’t invite that profile.");
      if (!await rateLimit(env, "lc-collab", me.id, 20, 86400)) bad("That’s a lot of invites today.", 429);
      const id = nid("clb"); const note = clean((await readJson(request, 2048)).note, 400);
      await run(env, "INSERT INTO lc_collabs (id,from_user,to_user,note,status,created_at) VALUES (?,?,?,?,?,?)", id, me.id, u.id, note, "pending", t);
      await notify(env, u.id, "collab", me.id, id, "invited you to collab" + (note ? ": " + note.slice(0, 60) : ""));
      return json({ id });
    }
    return null;
  }
  if (a === "top10" && m === "POST" && b === "respond") {
    need(); const body = await readJson(request, 1024), owner = await userByHandle(env, body.handle);
    if (!owner) bad("That person isn’t here anymore.", 404);
    const row = await first(env, "SELECT status FROM lc_top10 WHERE owner=? AND member=?", owner.id, me.id);
    if (!row) bad("That request is gone.", 404);
    if (body.action === "decline") { await run(env, "DELETE FROM lc_top10 WHERE owner=? AND member=?", owner.id, me.id); return json({ ok: true }); }
    if (body.action === "merge") {
      const mine = await first(env, "SELECT COUNT(*) n FROM lc_top10 WHERE owner=?", me.id);
      const exists = await first(env, "SELECT 1 FROM lc_top10 WHERE owner=? AND member=?", me.id, owner.id);
      if (!exists && mine.n >= 10) bad("Your Top 10 is full. Approve instead, or remove someone first.", 409);
      await run(env, "INSERT INTO lc_top10 (owner,member,status,pos,created_at) VALUES (?,?,'approved',?,?) ON CONFLICT(owner,member) DO UPDATE SET status='approved'", me.id, owner.id, mine.n, t);
    } else if (body.action !== "approve") bad("Choose approve, merge or decline.");
    await run(env, "UPDATE lc_top10 SET status='approved' WHERE owner=? AND member=?", owner.id, me.id);
    await notify(env, owner.id, "top10", me.id, me.handle, body.action === "merge" ? "merged Top 10s with you" : "approved your Top 10 spot");
    return json({ ok: true, merged: body.action === "merge" });
  }
  if (a === "top10" && b === "order" && m === "PUT") {
    need(); const hs = (await readJson(request, 2048)).handles || [];
    let i = 0; for (const h of hs.slice(0, 10)) { const u = await userByHandle(env, h); if (u) await run(env, "UPDATE lc_top10 SET pos=? WHERE owner=? AND member=?", i++, me.id, u.id); }
    return json({ ok: true });
  }
  if (a === "follows" && b === "respond" && m === "POST") {
    need(); const body = await readJson(request, 1024), who = await userByHandle(env, body.handle);
    if (!who) bad("Not found.", 404);
    if (body.action === "approve") { await run(env, "UPDATE lc_follows SET status='active' WHERE follower=? AND followee=? AND status='pending'", who.id, me.id); await notify(env, who.id, "follow", me.id, me.handle, "approved your tap in"); }
    else await run(env, "DELETE FROM lc_follows WHERE follower=? AND followee=?", who.id, me.id);
    return json({ ok: true });
  }
  if (a === "connections" && m === "GET") {
    need();
    const top = await rows(env, "SELECT owner FROM lc_top10 WHERE member=? AND status='pending' ORDER BY created_at DESC", me.id);
    const fr = await rows(env, "SELECT follower FROM lc_follows WHERE followee=? AND status='pending' ORDER BY created_at DESC", me.id);
    const blocked = await rows(env, "SELECT blocked FROM lc_blocks WHERE blocker=?", me.id);
    const sug = await suggestions(env, me, 12);
    const um = await usersMap(env, [...top.map(r => r.owner), ...fr.map(r => r.follower), ...blocked.map(r => r.blocked)]);
    return json({ top10Requests: top.map(r => pub(um.get(r.owner))).filter(Boolean), followRequests: fr.map(r => pub(um.get(r.follower))).filter(Boolean), blocked: blocked.map(r => pub(um.get(r.blocked))).filter(Boolean), suggestions: sug });
  }

  // ----- explore & search -----
  if (a === "suggest" && m === "GET") { // @mention and #tag suggestions while typing
    const q = String(url.searchParams.get("q") || ""), w = q.slice(1).toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 24);
    if (q[0] === "#") { const r = await rows(env, "SELECT tag, COUNT(*) n FROM lc_tags WHERE tag LIKE ? GROUP BY tag ORDER BY n DESC LIMIT 6", w + "%"); return json({ tags: r.map(x => x.tag) }); }
    if (q[0] !== "@" || !me) return json({ people: [] });
    const r = await rows(env, "SELECT u.id FROM lc_users u LEFT JOIN lc_follows f ON f.followee=u.id AND f.follower=? AND f.status='active' WHERE u.deleted_at IS NULL AND u.suspended=0 AND u.handle IS NOT NULL AND (u.handle LIKE ? OR lower(u.name) LIKE ?) AND u.id NOT IN (SELECT blocked FROM lc_blocks WHERE blocker=?) AND u.id NOT IN (SELECT blocker FROM lc_blocks WHERE blocked=?) ORDER BY (f.follower IS NOT NULL) DESC, u.demo, u.handle LIMIT 6", me.id, w + "%", "%" + w + "%", me.id, me.id);
    const um = await usersMap(env, r.map(x => x.id)); return json({ people: r.map(x => pub(um.get(x.id))).filter(Boolean) });
  }
  if (a === "explore" && m === "GET") {
    const q = oneLine(url.searchParams.get("q"), 60), v = visible(env, me);
    if (q) {
      const like = "%" + q.replace(/^[#@]/, "").replace(/[%_]/g, "") + "%";
      const people = await rows(env, "SELECT " + U_COLS + " FROM lc_users WHERE deleted_at IS NULL AND suspended=0 AND handle IS NOT NULL AND (handle LIKE ? OR name LIKE ?) AND (?=0 OR demo=0) AND (minor=0 OR ?=1) AND id NOT IN (SELECT blocked FROM lc_blocks WHERE blocker=?) AND id NOT IN (SELECT blocker FROM lc_blocks WHERE blocked=?) LIMIT 20", like, like, hideDemo(env), me?.minor ? 1 : 0, me?.id || "", me?.id || "");
      const tag = q.startsWith("#") ? q.slice(1).toLowerCase() : null;
      const posts = await rows(env, "SELECT p.*" + v.from + "WHERE" + v.where + (tag ? " AND EXISTS (SELECT 1 FROM lc_tags t WHERE t.post_id=p.id AND t.tag=?)" : " AND p.body LIKE ?") + " ORDER BY p.publish_at DESC LIMIT 20", ...v.args, tag || like);
      const comms = await rows(env, "SELECT * FROM lc_communities WHERE deleted_at IS NULL AND (name LIKE ? OR topic LIKE ? OR about LIKE ?) AND (?=0 OR demo=0) LIMIT 12", like, like, like, hideDemo(env));
      return json({ q, people: people.map(pub), posts: await hydrate(env, me, posts), communities: await commOut(env, me, comms), products: await productList(env, me, " AND (p.name LIKE ? OR p.category LIKE ? OR p.about LIKE ?)", [like, like, like], 20) });
    }
    const trending = await rows(env, "SELECT t.tag, COUNT(*) n FROM lc_tags t JOIN lc_posts p ON p.id=t.post_id WHERE t.created_at>? AND p.deleted_at IS NULL AND p.hidden=0 AND (?=0 OR p.demo=0) GROUP BY t.tag ORDER BY n DESC, t.tag LIMIT 10", t - 14 * 86400, hideDemo(env));
    const vids = await rows(env, "SELECT p.*" + v.from + "WHERE" + v.where + " AND p.kind='video' ORDER BY p.publish_at DESC LIMIT 8", ...v.args);
    const photos = await rows(env, "SELECT p.*" + v.from + "WHERE" + v.where + " AND p.kind='photo' AND p.community_id IS NULL ORDER BY p.publish_at DESC LIMIT 18", ...v.args);
    const comms = await rows(env, "SELECT c.*, (SELECT COUNT(*) FROM lc_members m WHERE m.community_id=c.id AND m.role!='pending') n FROM lc_communities c WHERE c.deleted_at IS NULL AND (?=0 OR c.demo=0) ORDER BY n DESC, c.created_at DESC LIMIT 8", hideDemo(env));
    return json({ trending, videos: await hydrate(env, me, vids), photos: await hydrate(env, me, photos), people: me ? await suggestions(env, me, 8) : (await rows(env, "SELECT " + U_COLS + " FROM lc_users WHERE deleted_at IS NULL AND handle IS NOT NULL AND minor=0 AND privacy='public' AND (?=0 OR demo=0) ORDER BY created_at DESC LIMIT 8", hideDemo(env))).map(pub),
      communities: await commOut(env, me, comms), products: await productList(env, me, "", [], 8), classes: await classList(env, me, "", [], 4) });
  }
  if (a === "tags" && b && m === "GET") {
    const v = visible(env, me), tag = b.toLowerCase().replace(/[^a-z0-9_]/g, "");
    const list = await rows(env, "SELECT p.*" + v.from + "WHERE" + v.where + " AND EXISTS (SELECT 1 FROM lc_tags t WHERE t.post_id=p.id AND t.tag=?) ORDER BY p.publish_at DESC LIMIT 40", ...v.args, tag);
    return json({ tag, posts: await hydrate(env, me, list) });
  }

  // ----- communities -----
  if (a === "communities" && !b) {
    if (m === "GET") {
      const mine = me ? await rows(env, "SELECT c.* FROM lc_communities c JOIN lc_members m ON m.community_id=c.id WHERE m.user_id=? AND c.deleted_at IS NULL ORDER BY m.joined_at DESC", me.id) : [];
      const topic = url.searchParams.get("topic");
      const all = await rows(env, "SELECT c.*, (SELECT COUNT(*) FROM lc_members m WHERE m.community_id=c.id AND m.role!='pending') n FROM lc_communities c WHERE c.deleted_at IS NULL AND (?=0 OR c.demo=0)" + (topic ? " AND c.topic=?" : "") + " ORDER BY n DESC, c.created_at DESC LIMIT 100", hideDemo(env), ...(topic ? [topic] : []));
      return json({ mine: await commOut(env, me, mine), discover: await commOut(env, me, all), topics: TOPICS });
    }
    if (m === "POST") {
      need();
      if (!await rateLimit(env, "lc-comm", me.id, 5, 86400)) bad("You can start up to 5 communities a day.", 429);
      const body = await readJson(request, 8192), name = oneLine(body.name, 60);
      if (name.length < 3) bad("Give your community a name.");
      let slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "crew";
      if (await first(env, "SELECT 1 FROM lc_communities WHERE slug=?", slug)) slug = slug.slice(0, 33) + "-" + randomHex(3);
      const id = nid("com");
      await run(env, "INSERT INTO lc_communities (id,slug,name,about,topic,privacy,rules,cover,owner,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", id, slug, name, clean(body.about, 600), TOPICS.includes(body.topic) ? body.topic : "Other",
        body.privacy === "private" ? "private" : "public", clean(body.rules, 1200), await mediaField(env, me, body.cover), me.id, t);
      await run(env, "INSERT INTO lc_members (community_id,user_id,role,joined_at) VALUES (?,?,'owner',?)", id, me.id, t);
      return json({ slug });
    }
  }
  if (a === "c" && b) {
    const cm = await first(env, "SELECT * FROM lc_communities WHERE slug=? AND deleted_at IS NULL", b);
    if (!cm) bad("That community isn’t here.", 404);
    const role = me ? (await first(env, "SELECT role FROM lc_members WHERE community_id=? AND user_id=?", cm.id, me.id))?.role || null : null;
    const isMod = role === "owner" || role === "mod" || isAdmin(env, me);
    if (!c && m === "GET") {
      const member = role && role !== "pending", canSee = cm.privacy === "public" || member;
      const v = visible(env, me);
      const posts = canSee ? await rows(env, "SELECT p.*" + v.from + "WHERE p.community_id=? AND" + v.where.replace("AND (p.community_id IS NULL OR c.privacy='public' OR EXISTS (SELECT 1 FROM lc_members m WHERE m.community_id=p.community_id AND m.user_id=? AND m.role!='pending'))", "AND (1=1 OR ?='')") + " ORDER BY p.publish_at DESC LIMIT 40", cm.id, ...v.args) : [];
      const pending = isMod ? await rows(env, "SELECT user_id FROM lc_members WHERE community_id=? AND role='pending'", cm.id) : [];
      const mods = await rows(env, "SELECT user_id, role FROM lc_members WHERE community_id=? AND role IN ('owner','mod')", cm.id);
      const um = await usersMap(env, [...pending.map(r => r.user_id), ...mods.map(r => r.user_id)]);
      return json({ community: (await commOut(env, me, [cm]))[0], role, canSee, isMod, posts: await hydrate(env, me, posts), pending: pending.map(r => pub(um.get(r.user_id))).filter(Boolean), mods: mods.map(r => ({ ...pub(um.get(r.user_id)), role: r.role })) });
    }
    need();
    if (c === "join" && m === "POST") {
      if (role) return json({ role });
      if (cm.demo) bad("This is an example community. Real communities open as members create them.");
      const r = cm.privacy === "private" ? "pending" : "member";
      await run(env, "INSERT INTO lc_members (community_id,user_id,role,joined_at) VALUES (?,?,?,?)", cm.id, me.id, r, t);
      if (r === "pending") await notify(env, cm.owner, "community", me.id, cm.slug, "asked to join " + cm.name);
      return json({ role: r });
    }
    if (c === "leave" && m === "POST") { if (role === "owner") bad("Owners can’t leave their own community."); await run(env, "DELETE FROM lc_members WHERE community_id=? AND user_id=?", cm.id, me.id); return json({ ok: true }); }
    if (c === "members" && m === "POST") {
      if (!isMod) bad("Only moderators can do that.", 403);
      const body = await readJson(request, 1024), who = await userByHandle(env, body.handle); if (!who) bad("Not found.", 404);
      if (body.action === "approve") { await run(env, "UPDATE lc_members SET role='member' WHERE community_id=? AND user_id=? AND role='pending'", cm.id, who.id); await notify(env, who.id, "community", me.id, cm.slug, "approved you to join " + cm.name); }
      else if (body.action === "remove") await run(env, "DELETE FROM lc_members WHERE community_id=? AND user_id=? AND role!='owner'", cm.id, who.id);
      else if (body.action === "mod" && role === "owner") await run(env, "UPDATE lc_members SET role='mod' WHERE community_id=? AND user_id=? AND role='member'", cm.id, who.id);
      else bad("Unknown action.");
      return json({ ok: true });
    }
    if (!c && m === "PATCH") {
      if (role !== "owner") bad("Only the owner can edit the community.", 403);
      const body = await readJson(request, 8192);
      await run(env, "UPDATE lc_communities SET about=?, rules=?, privacy=? WHERE id=?", clean(body.about, 600), clean(body.rules, 1200), body.privacy === "private" ? "private" : "public", cm.id);
      return json({ ok: true });
    }
    return null;
  }

  // ----- messages -----
  if (a === "keys" && m === "PUT") {
    need(); const pubk = (await readJson(request, 4096)).pub;
    if (!pubk || pubk.kty !== "EC" || pubk.crv !== "P-256" || typeof pubk.x !== "string" || typeof pubk.y !== "string" || pubk.d) bad("Invalid key.");
    await run(env, "INSERT INTO lc_keys (user_id,pub,updated_at) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET pub=excluded.pub, updated_at=excluded.updated_at", me.id, JSON.stringify({ kty: "EC", crv: "P-256", x: pubk.x, y: pubk.y }), t);
    return json({ ok: true });
  }
  if (a === "messages" && !b) {
    need();
    if (m === "GET") {
      const list = await rows(env, "SELECT c.*, cm.last_read FROM lc_convos c JOIN lc_convo_members cm ON cm.convo_id=c.id WHERE cm.user_id=? ORDER BY c.last_at DESC LIMIT 100", me.id);
      const out = [];
      for (const c2 of list) {
        const mem = await rows(env, "SELECT user_id FROM lc_convo_members WHERE convo_id=? AND user_id!=?", c2.id, me.id);
        const um = await usersMap(env, mem.map(r => r.user_id));
        const last = await first(env, "SELECT sender,kind,body FROM lc_msgs WHERE convo_id=? AND (to_user IS NULL OR to_user=?) ORDER BY id DESC LIMIT 1", c2.id, me.id);
        const unread = await first(env, "SELECT COUNT(*) n FROM lc_msgs WHERE convo_id=? AND id>? AND sender!=? AND (to_user IS NULL OR to_user=?)", c2.id, c2.last_read, me.id, me.id);
        const people = mem.map(r => pub(um.get(r.user_id))).filter(Boolean);
        out.push({ id: c2.id, kind: c2.kind, name: c2.kind === "group" ? c2.name : people[0]?.name || "Conversation", people, at: c2.last_at, unread: unread.n,
          last: last ? (last.kind === "text" ? last.body.slice(0, 90) : last.kind === "locked" ? "Locked message" : last.kind === "photo" ? "Photo" : last.kind === "voice" ? "Voice message" : "File") : "", lastMine: last?.sender === me.id });
      }
      return json({ convos: out });
    }
    if (m === "POST") {
      const body = await readJson(request, 4096);
      const handles = [...new Set((Array.isArray(body.to) ? body.to : [body.to]).map(h => String(h || "").replace(/^@/, "").toLowerCase()).filter(Boolean))].slice(0, 31);
      if (!handles.length) bad("Pick who to message.");
      const people = [];
      for (const h of handles) { const u = await userByHandle(env, h); if (!u || u.id === me.id) continue; if (!await canDM(env, me, u)) bad("@" + h + " isn’t taking messages from you right now.", 403); people.push(u); }
      if (!people.length) bad("Pick who to message.");
      if (people.length === 1) {
        const ex = await first(env, "SELECT c.id FROM lc_convos c JOIN lc_convo_members a1 ON a1.convo_id=c.id AND a1.user_id=? JOIN lc_convo_members a2 ON a2.convo_id=c.id AND a2.user_id=? WHERE c.kind='dm'", me.id, people[0].id);
        if (ex) return json({ id: ex.id });
      }
      if (!await rateLimit(env, "lc-convo", me.id, 40, 86400)) bad("That’s a lot of new conversations today.", 429);
      const id = nid("cnv"), kind = people.length === 1 ? "dm" : "group";
      await run(env, "INSERT INTO lc_convos (id,kind,name,owner,created_at,last_at) VALUES (?,?,?,?,?,?)", id, kind, kind === "group" ? oneLine(body.name, 60) || people.map(p => p.name).slice(0, 3).join(", ") : null, me.id, t, t);
      for (const u of [me, ...people]) await run(env, "INSERT INTO lc_convo_members (convo_id,user_id,last_read) VALUES (?,?,0)", id, u.id);
      return json({ id });
    }
  }
  if (a === "messages" && b) {
    need(); const cv = await convoFor(env, me, b);
    const others = (await rows(env, "SELECT user_id FROM lc_convo_members WHERE convo_id=? AND user_id!=?", cv.id, me.id)).map(r => r.user_id);
    if (!c && m === "GET") {
      const after = Number(url.searchParams.get("after")) || 0;
      const list = await rows(env, "SELECT * FROM lc_msgs WHERE convo_id=? AND id>? AND (to_user IS NULL OR to_user=?) ORDER BY id DESC LIMIT 100", cv.id, after, me.id);
      list.reverse();
      const um = await usersMap(env, [me.id, ...others]);
      const lockedIds = list.filter(x => x.kind === "locked").map(x => x.id);
      if (lockedIds.length) await run(env, "DELETE FROM lc_msgs WHERE id IN (" + lockedIds.map(() => "?").join(",") + ") AND to_user=?", ...lockedIds, me.id); // vanish once opened
      const maxId = list.length ? list[list.length - 1].id : 0;
      if (maxId) await run(env, "UPDATE lc_convo_members SET last_read=MAX(last_read,?) WHERE convo_id=? AND user_id=?", maxId, cv.id, me.id);
      const reads = await rows(env, "SELECT user_id,last_read FROM lc_convo_members WHERE convo_id=? AND user_id!=?", cv.id, me.id);
      const keys = await rows(env, "SELECT user_id,pub FROM lc_keys WHERE user_id IN (" + [me.id, ...others].map(() => "?").join(",") + ")", me.id, ...others);
      const blocked = cv.kind === "dm" && others[0] ? await blockedEither(env, me.id, others[0]) : false;
      return json({ convo: { id: cv.id, kind: cv.kind, name: cv.kind === "group" ? cv.name : pub(um.get(others[0]))?.name, people: others.map(x => pub(um.get(x))).filter(Boolean), owner: cv.owner === me.id, blocked },
        messages: list.map(x => ({ id: x.id, from: pub(um.get(x.sender)), mine: x.sender === me.id, kind: x.kind, body: x.kind === "locked" ? null : x.body, sealed: x.kind === "locked" ? { data: x.body, iv: x.iv, from: x.sender } : null, file: x.file_key ? { url: "/api/lc/messages/" + cv.id + "/files/" + x.file_key, type: x.file_type, name: x.file_name } : null, at: x.created_at })),
        seenUpTo: Math.min(...reads.map(r => r.last_read), Infinity) === Infinity ? 0 : Math.min(...reads.map(r => r.last_read)), keys: Object.fromEntries(keys.map(k => [k.user_id, J(k.pub, null)])) });
    }
    const guard = async () => {
      if (cv.kind === "dm" && others[0] && (await blockedEither(env, me.id, others[0]))) bad("You can’t message this person.", 403);
      if (!await rateLimit(env, "lc-msg", me.id, 300, 3600)) bad("You’re sending a lot of messages. Slow down a little.", 429);
    };
    if (!c && m === "POST") {
      await guard(); const body = await readJson(request, 65536);
      if (Array.isArray(body.locked)) { // Locked message: one sealed copy per person, opened only on their device
        const allowedTo = new Set([me.id, ...others]); let n = 0;
        for (const s of body.locked.slice(0, 33)) {
          if (!allowedTo.has(s.to) || typeof s.data !== "string" || typeof s.iv !== "string" || s.data.length > 12000 || s.iv.length > 40) continue;
          await run(env, "INSERT INTO lc_msgs (convo_id,sender,kind,body,to_user,iv,created_at) VALUES (?,?,?,?,?,?,?)", cv.id, me.id, "locked", s.data, s.to, s.iv, t); n++;
        }
        if (!n) bad("Nothing to send.");
      } else {
        const text = clean(body.text, 4000); if (!text) bad("Type a message first.");
        await run(env, "INSERT INTO lc_msgs (convo_id,sender,kind,body,created_at) VALUES (?,?,?,?,?)", cv.id, me.id, "text", text, t);
      }
      await run(env, "UPDATE lc_convos SET last_at=? WHERE id=?", t, cv.id);
      for (const o of others) await notifyMsg(env, o, me);
      return json({ ok: true });
    }
    if (c === "files" && !d && m === "POST") {
      await guard();
      const up = await upload(request, env, me, ["image", "audio", "file", "video"]);
      const kind = up.kind === "image" ? "photo" : up.kind === "audio" ? "voice" : "file";
      const name = oneLine(decodeURIComponent(request.headers.get("X-File-Name") || ""), 120).replace(/[\\/]/g, "_") || kind;
      await run(env, "INSERT INTO lc_msgs (convo_id,sender,kind,body,file_key,file_type,file_name,created_at) VALUES (?,?,?,?,?,?,?,?)", cv.id, me.id, kind, name, up.key, up.type, name, t);
      await run(env, "UPDATE lc_convos SET last_at=? WHERE id=?", t, cv.id);
      for (const o of others) await notifyMsg(env, o, me);
      return json({ ok: true, kind });
    }
    if (c === "files" && d && m === "GET") {
      const row = await first(env, "SELECT file_type,file_name FROM lc_msgs WHERE convo_id=? AND file_key=?", cv.id, d);
      const obj = row && env.BUCKET ? await env.BUCKET.get("loopcrew/" + d) : null;
      if (!obj) bad("That file isn’t here anymore.", 404);
      const inline = /^(image|audio|video)\//.test(row.file_type) || row.file_type === "application/pdf";
      return new Response(obj.body, { headers: { "Content-Type": row.file_type, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Content-Disposition": (inline ? "inline" : "attachment") + "; filename=\"" + String(row.file_name).replace(/[^\w .-]/g, "_") + "\"" } });
    }
    if (c === "leave" && m === "POST") { if (cv.kind !== "group") bad("Only group chats can be left."); await run(env, "DELETE FROM lc_convo_members WHERE convo_id=? AND user_id=?", cv.id, me.id); return json({ ok: true }); }
    if (c === "report" && m === "POST") { const body = await readJson(request, 4096); return json(await report(env, me, "convo", cv.id, body)); }
    return null;
  }

  // ----- notifications -----
  if (a === "notifications") {
    need();
    if (m === "GET") {
      const list = await rows(env, "SELECT * FROM lc_notifs WHERE user_id=? ORDER BY id DESC LIMIT 80", me.id);
      const um = await usersMap(env, list.map(n => n.actor));
      const out = [];
      for (const n of list) { // requests can be answered right from the notification
        let pending = null;
        if (n.kind === "follow" && n.actor && await first(env, "SELECT 1 FROM lc_follows WHERE follower=? AND followee=? AND status='pending'", n.actor, me.id)) pending = "follow";
        if (n.kind === "postcollab" && n.target && await first(env, "SELECT 1 FROM lc_post_collabs WHERE post_id=? AND user_id=? AND status='pending'", n.target, me.id)) pending = "postcollab";
        if (n.kind === "top10" && n.actor && await first(env, "SELECT 1 FROM lc_top10 WHERE owner=? AND member=? AND status='pending'", n.actor, me.id)) pending = "top10";
        out.push({ id: n.id, kind: n.kind, actor: pub(um.get(n.actor)), target: n.target, text: n.text, at: n.created_at, read: !!n.read, pending });
      }
      return json({ notifications: out });
    }
    if (m === "POST" && b && c === "read") { await run(env, "UPDATE lc_notifs SET read=1 WHERE user_id=? AND id=?", me.id, Number(b) || 0); return json({ ok: true }); }
    if (m === "POST" && b === "read") { await run(env, "UPDATE lc_notifs SET read=1 WHERE user_id=?", me.id); return json({ ok: true }); }
  }

  // ----- saved -----
  if (a === "saved" && m === "GET") {
    need(); const v = visible(env, me);
    const list = await rows(env, "SELECT p.*" + v.from + "JOIN lc_saves s ON s.post_id=p.id AND s.user_id=? WHERE" + v.where + " ORDER BY s.created_at DESC LIMIT 60", me.id, ...v.args);
    return json({ posts: await hydrate(env, me, list), products: await productList(env, me, " AND p.id IN (SELECT product_id FROM lc_wish WHERE user_id=?)", [me.id], 60) });
  }

  // ----- shop -----
  if (a === "shop" && m === "GET") {
    const cat = url.searchParams.get("cat"), q = oneLine(url.searchParams.get("q"), 60);
    let where = "", args = [];
    if (cat && CATEGORIES.includes(cat)) { where += " AND p.category=?"; args.push(cat); }
    if (q) { where += " AND (p.name LIKE ? OR p.about LIKE ?)"; args.push("%" + q + "%", "%" + q + "%"); }
    const shops = await rows(env, "SELECT " + U_COLS + " FROM lc_users WHERE type='business' AND deleted_at IS NULL AND suspended=0 AND handle IS NOT NULL AND (?=0 OR demo=0) ORDER BY demo, created_at DESC LIMIT 12", hideDemo(env));
    return json({ products: await productList(env, me, where, args, 60), categories: CATEGORIES, shops: shops.map(u => ({ ...pub(u), category: J(u.biz, {}).category || "" })) });
  }
  if (a === "products" && !b && m === "POST") {
    need();
    if (!["creator", "business"].includes(me.type)) bad("Switch to a creator or business profile to list products.", 403);
    if (!await rateLimit(env, "lc-product", me.id, 40, 86400)) bad("That’s a lot of listings for one day.", 429);
    const body = await readJson(request, 8192), id = nid("prd");
    const vals = await productFields(env, me, body);
    await run(env, "INSERT INTO lc_products (id,user_id,name,price_cents,category,about,image,url,affiliate,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", id, me.id, vals.name, vals.price, vals.category, vals.about, vals.image, vals.url, vals.affiliate, t);
    return json({ id });
  }
  if (a === "products" && b) {
    const p = await first(env, "SELECT * FROM lc_products WHERE id=? AND deleted_at IS NULL", b);
    if (!p) bad("That product isn’t available.", 404);
    if (!c && m === "GET") {
      const list = await productList(env, me, " AND p.id=?", [p.id], 1);
      if (!list.length) bad("That product isn’t available.", 404);
      const rv = await rows(env, "SELECT r.* FROM lc_reviews r JOIN lc_users u ON u.id=r.user_id WHERE r.product_id=? AND u.deleted_at IS NULL ORDER BY r.created_at DESC LIMIT 50", p.id);
      const um = await usersMap(env, rv.map(r => r.user_id));
      return json({ product: list[0], reviews: rv.map(r => ({ id: r.id, stars: r.stars, body: r.body, at: r.created_at, author: pub(um.get(r.user_id)), mine: r.user_id === me?.id })), more: await productList(env, me, " AND p.user_id=? AND p.id!=?", [p.user_id, p.id], 6) });
    }
    need();
    if (!c && m === "PATCH") { if (p.user_id !== me.id) bad("Not yours.", 403); const v = await productFields(env, me, await readJson(request, 8192)); await run(env, "UPDATE lc_products SET name=?,price_cents=?,category=?,about=?,image=?,url=?,affiliate=? WHERE id=?", v.name, v.price, v.category, v.about, v.image, v.url, v.affiliate, p.id); return json({ ok: true }); }
    if (!c && m === "DELETE") { if (p.user_id !== me.id && !isAdmin(env, me)) bad("Not yours.", 403); await run(env, "UPDATE lc_products SET deleted_at=? WHERE id=?", t, p.id); return json({ ok: true }); }
    if (c === "wish" && m === "POST") {
      const had = await first(env, "SELECT 1 FROM lc_wish WHERE user_id=? AND product_id=?", me.id, p.id);
      if (had) await run(env, "DELETE FROM lc_wish WHERE user_id=? AND product_id=?", me.id, p.id); else await run(env, "INSERT OR IGNORE INTO lc_wish (user_id,product_id,created_at) VALUES (?,?,?)", me.id, p.id, t);
      return json({ wished: !had });
    }
    if (c === "reviews" && m === "POST") {
      if (p.user_id === me.id) bad("You can’t review your own product.");
      if (p.demo) bad("This is an example product, so it can’t be reviewed.");
      if (!await rateLimit(env, "lc-review", me.id, 20, 86400)) bad("That’s a lot of reviews today.", 429);
      const body = await readJson(request, 4096), stars = Math.floor(Number(body.stars));
      if (!(stars >= 1 && stars <= 5)) bad("Pick 1 to 5 stars.");
      await run(env, "INSERT INTO lc_reviews (id,product_id,user_id,stars,body,created_at) VALUES (?,?,?,?,?,?) ON CONFLICT(product_id,user_id) DO UPDATE SET stars=excluded.stars, body=excluded.body, created_at=excluded.created_at", nid("rev"), p.id, me.id, stars, clean(body.body, 1000), t);
      await notify(env, p.user_id, "review", me.id, p.id, "reviewed " + p.name + " (" + stars + " stars)");
      return json({ ok: true });
    }
    if (c === "report" && m === "POST") return json(await report(env, me, "product", p.id, await readJson(request, 4096)));
    return null;
  }

  // ----- classes -----
  if (a === "classes" && !b) {
    if (m === "GET") return json({ classes: await classList(env, me, "", [], 60) });
    if (m === "POST") {
      need(); if (!["creator", "business"].includes(me.type)) bad("Switch to a creator or business profile to teach classes.", 403);
      if (!await rateLimit(env, "lc-class", me.id, 10, 86400)) bad("That’s a lot of classes for one day.", 429);
      const body = await readJson(request, 8192), title = oneLine(body.title, 100); if (title.length < 3) bad("Give your class a title.");
      const id = nid("cls");
      await run(env, "INSERT INTO lc_classes (id,user_id,title,about,cover,created_at) VALUES (?,?,?,?,?,?)", id, me.id, title, clean(body.about, 1500), await mediaField(env, me, body.cover), t);
      return json({ id });
    }
  }
  if (a === "classes" && b) {
    const cl = await first(env, "SELECT * FROM lc_classes WHERE id=? AND deleted_at IS NULL", b);
    if (!cl) bad("That class isn’t available.", 404);
    const mineCl = me && cl.user_id === me.id;
    const en = me ? await first(env, "SELECT * FROM lc_enroll WHERE class_id=? AND user_id=?", cl.id, me.id) : null;
    if (!c && m === "GET") {
      const lessons = await rows(env, "SELECT * FROM lc_lessons WHERE class_id=? ORDER BY pos", cl.id);
      const done = new Set(J(en?.done, []));
      const info = (await classList(env, me, " AND c.id=?", [cl.id], 1))[0];
      if (!info) bad("That class isn’t available.", 404);
      return json({ class: info, mine: !!mineCl, enrolled: !!en, completedAt: en?.completed_at || null,
        lessons: lessons.map(l => ({ id: l.id, title: l.title, minutes: l.minutes, notes: (en || mineCl) ? l.notes : null, video: (en || mineCl) ? (mediaUrl(l.video) || httpsUrl(l.video)) : null, done: done.has(l.id) })) });
    }
    need();
    if (c === "lessons" && !d && m === "POST") {
      if (!mineCl) bad("Only the teacher can add lessons.", 403);
      const body = await readJson(request, 8192), title = oneLine(body.title, 100); if (!title) bad("Give the lesson a title.");
      const n = await first(env, "SELECT COUNT(*) n FROM lc_lessons WHERE class_id=?", cl.id); if (n.n >= 60) bad("A class can have up to 60 lessons.");
      let video = null; if (body.video) video = /^[a-f0-9]{32}$/.test(body.video) ? await mediaField(env, me, body.video) : httpsUrl(body.video);
      await run(env, "INSERT INTO lc_lessons (id,class_id,title,video,notes,minutes,pos) VALUES (?,?,?,?,?,?,?)", nid("lsn"), cl.id, title, video, clean(body.notes, 3000), Math.max(0, Math.min(600, Math.floor(Number(body.minutes) || 0))) || null, n.n);
      return json({ ok: true });
    }
    if (c === "lessons" && d && !seg[4] && m === "DELETE") { if (!mineCl) bad("Only the teacher can remove lessons.", 403); await run(env, "DELETE FROM lc_lessons WHERE id=? AND class_id=?", d, cl.id); return json({ ok: true }); }
    if (c === "enroll" && m === "POST") {
      if (mineCl) bad("You teach this class.");
      if (!en) { await run(env, "INSERT INTO lc_enroll (class_id,user_id,created_at) VALUES (?,?,?)", cl.id, me.id, t); if (!cl.demo) await notify(env, cl.user_id, "class", me.id, cl.id, "enrolled in " + cl.title); }
      return json({ enrolled: true });
    }
    if (c === "lessons" && d && seg[4] === "done" && m === "POST") {
      if (!en) bad("Enroll first.", 409);
      const lessons = (await rows(env, "SELECT id FROM lc_lessons WHERE class_id=?", cl.id)).map(r => r.id);
      if (!lessons.includes(d)) bad("That lesson isn’t here.", 404);
      const done = new Set(J(en.done, [])); done.has(d) ? done.delete(d) : done.add(d);
      const all = lessons.length > 0 && lessons.every(x => done.has(x));
      await run(env, "UPDATE lc_enroll SET done=?, completed_at=? WHERE class_id=? AND user_id=?", JSON.stringify([...done]), all ? (en.completed_at || t) : null, cl.id, me.id);
      return json({ done: [...done], certificate: all });
    }
    if (!c && m === "DELETE") { if (!mineCl && !isAdmin(env, me)) bad("Not yours.", 403); await run(env, "UPDATE lc_classes SET deleted_at=? WHERE id=?", t, cl.id); return json({ ok: true }); }
    return null;
  }

  // ----- playlists -----
  if (a === "playlists") {
    need();
    if (m === "POST" && !b) {
      const body = await readJson(request, 16384), title = oneLine(body.title, 80); if (!title) bad("Name your playlist.");
      const items = (Array.isArray(body.items) ? body.items : []).slice(0, 50).map(i => ({ title: oneLine(i.title, 100), artist: oneLine(i.artist, 80), url: httpsUrl(i.url) })).filter(i => i.title);
      const n = await first(env, "SELECT COUNT(*) n FROM lc_playlists WHERE user_id=?", me.id); if (n.n >= 30) bad("You can keep up to 30 playlists.");
      await run(env, "INSERT INTO lc_playlists (id,user_id,title,items,created_at) VALUES (?,?,?,?,?)", nid("pl"), me.id, title, JSON.stringify(items), t);
      return json({ ok: true });
    }
    if (m === "DELETE" && b) { await run(env, "DELETE FROM lc_playlists WHERE id=? AND user_id=?", b, me.id); return json({ ok: true }); }
  }

  // ----- creator & business tools (Post Roulette, analytics, collabs) -----
  if (a === "pro") {
    need();
    if (!["creator", "business"].includes(me.type)) bad("Creator and business tools open when you switch your profile type.", 403);
    if (!b && m === "GET") {
      const day = Math.floor(t / 86400);
      const views = await rows(env, "SELECT day, n FROM lc_views WHERE user_id=? AND day>? ORDER BY day", me.id, day - 30);
      const mineP = await rows(env, "SELECT * FROM lc_posts WHERE user_id=? AND deleted_at IS NULL AND status='published' AND publish_at<=? ORDER BY publish_at DESC LIMIT 200", me.id, t);
      const hp = await hydrate(env, me, mineP);
      const tot = hp.reduce((s, p) => ({ likes: s.likes + p.counts.likes, comments: s.comments + p.counts.comments, loops: s.loops + p.counts.loops, saves: s.saves + p.counts.saves }), { likes: 0, comments: 0, loops: 0, saves: 0 });
      const top = [...hp].sort((x, y) => (y.counts.likes + 2 * y.counts.comments + 3 * y.counts.loops) - (x.counts.likes + 2 * x.counts.comments + 3 * x.counts.loops)).slice(0, 5);
      const followers = (await first(env, "SELECT COUNT(*) n FROM lc_follows WHERE followee=? AND status='active'", me.id)).n;
      const newF = (await first(env, "SELECT COUNT(*) n FROM lc_follows WHERE followee=? AND status='active' AND created_at>?", me.id, t - 30 * 86400)).n;
      const drafts = await hydrate(env, me, await rows(env, "SELECT * FROM lc_posts WHERE user_id=? AND deleted_at IS NULL AND status='draft' ORDER BY created_at DESC LIMIT 50", me.id));
      const scheduled = await hydrate(env, me, await rows(env, "SELECT * FROM lc_posts WHERE user_id=? AND deleted_at IS NULL AND status='published' AND publish_at>? ORDER BY publish_at LIMIT 50", me.id, t));
      const templates = await rows(env, "SELECT id,title,body FROM lc_templates WHERE user_id=? ORDER BY created_at DESC", me.id);
      const cl = await rows(env, "SELECT * FROM lc_collabs WHERE (from_user=? OR to_user=?) AND status!='declined' ORDER BY created_at DESC LIMIT 50", me.id, me.id);
      const um = await usersMap(env, cl.flatMap(x => [x.from_user, x.to_user]));
      const sales = await first(env, "SELECT COUNT(*) n FROM lc_wish w JOIN lc_products p ON p.id=w.product_id WHERE p.user_id=? AND p.deleted_at IS NULL", me.id);
      const students = await first(env, "SELECT COUNT(*) n FROM lc_enroll e JOIN lc_classes c ON c.id=e.class_id WHERE c.user_id=? AND c.deleted_at IS NULL", me.id);
      return json({ analytics: { followers, newFollowers30: newF, posts: hp.length, ...tot, views7: views.filter(v => v.day > day - 7).reduce((s, v) => s + v.n, 0), views30: views.reduce((s, v) => s + v.n, 0), viewsByDay: views, wishlisted: sales.n, students: students.n, top },
        drafts, scheduled, templates, collabs: cl.map(x => ({ id: x.id, note: x.note, status: x.status, at: x.created_at, incoming: x.to_user === me.id, with: pub(um.get(x.to_user === me.id ? x.from_user : x.to_user)) })),
        sitestyles: { linked: !!me.ss_user_id, postRoulette: "in-app", workflow: "coming-soon", tapIn: "coming-soon" } });
    }
    if (b === "templates" && m === "POST") {
      const body = await readJson(request, 8192), title = oneLine(body.title, 60), text = clean(body.body, 4000); if (!title || !text) bad("Give the template a name and some text.");
      const n = await first(env, "SELECT COUNT(*) n FROM lc_templates WHERE user_id=?", me.id); if (n.n >= 100) bad("You can keep up to 100 templates.");
      await run(env, "INSERT INTO lc_templates (id,user_id,title,body,created_at) VALUES (?,?,?,?,?)", nid("tpl"), me.id, title, text, t); return json({ ok: true });
    }
    if (b === "templates" && c && m === "DELETE") { await run(env, "DELETE FROM lc_templates WHERE id=? AND user_id=?", c, me.id); return json({ ok: true }); }
    if (b === "collabs" && c && m === "POST") {
      const x = await first(env, "SELECT * FROM lc_collabs WHERE id=? AND to_user=? AND status='pending'", c, me.id); if (!x) bad("That invite is gone.", 404);
      const action = (await readJson(request, 512)).action;
      if (action === "accept") {
        await run(env, "UPDATE lc_collabs SET status='accepted' WHERE id=?", x.id);
        const from = await userById(env, x.from_user), cid = nid("cnv"); // project chat for the collab
        await run(env, "INSERT INTO lc_convos (id,kind,name,owner,created_at,last_at) VALUES (?,?,?,?,?,?)", cid, "group", ("Collab: " + (from?.name || "") + " + " + me.name).slice(0, 60), x.from_user, t, t);
        for (const uid of [x.from_user, me.id]) await run(env, "INSERT INTO lc_convo_members (convo_id,user_id,last_read) VALUES (?,?,0)", cid, uid);
        await notify(env, x.from_user, "collab", me.id, x.id, "accepted your collab invite");
        return json({ ok: true, convo: cid });
      }
      await run(env, "UPDATE lc_collabs SET status='declined' WHERE id=?", x.id); return json({ ok: true });
    }
  }

  // ----- admin (Loop Crew owner) -----
  if (a === "admin") {
    need(); if (!isAdmin(env, me)) bad("Not found.", 404);
    if (!b && m === "GET") {
      const reps = await rows(env, "SELECT target_type, target_id, COUNT(*) n, MAX(created_at) last, GROUP_CONCAT(DISTINCT reason) reasons FROM lc_reports WHERE status='open' GROUP BY target_type, target_id ORDER BY n DESC, last DESC LIMIT 100");
      const out = [];
      for (const r of reps) {
        let summary = "";
        if (r.target_type === "post") { const p = await first(env, "SELECT p.body, u.handle FROM lc_posts p JOIN lc_users u ON u.id=p.user_id WHERE p.id=?", r.target_id); summary = p ? "@" + p.handle + ": " + (p.body || "(media)").slice(0, 140) : "(gone)"; }
        else if (r.target_type === "comment") { const k = await first(env, "SELECT k.body, u.handle FROM lc_comments k JOIN lc_users u ON u.id=k.user_id WHERE k.id=?", r.target_id); summary = k ? "@" + k.handle + ": " + k.body.slice(0, 140) : "(gone)"; }
        else if (r.target_type === "user") { const u = await userById(env, r.target_id); summary = u ? "@" + u.handle + " · " + (u.name || "") : "(gone)"; }
        else if (r.target_type === "product") { const p = await first(env, "SELECT name FROM lc_products WHERE id=?", r.target_id); summary = p?.name || "(gone)"; }
        else if (r.target_type === "story") { const st = await first(env, "SELECT u.handle, s.caption FROM lc_stories s JOIN lc_users u ON u.id=s.user_id WHERE s.id=?", r.target_id); summary = st ? "Story by @" + st.handle + (st.caption ? ": " + st.caption : "") : "(gone)"; }
        else summary = "Conversation";
        out.push({ ...r, summary });
      }
      const stats = { members: (await first(env, "SELECT COUNT(*) n FROM lc_users WHERE deleted_at IS NULL AND demo=0 AND handle IS NOT NULL")).n, posts: (await first(env, "SELECT COUNT(*) n FROM lc_posts WHERE deleted_at IS NULL AND demo=0")).n, communities: (await first(env, "SELECT COUNT(*) n FROM lc_communities WHERE deleted_at IS NULL AND demo=0")).n };
      const testers = (await rows(env, "SELECT email FROM lc_testers ORDER BY added_at DESC")).map(r => r.email);
      return json({ reports: out, stats, demoHidden: !!hideDemo(env), open: isOpen(env), testers });
    }
    if (b === "testers" && m === "POST") {
      const body = await readJson(request, 1024), email = normalizeEmail(body.email);
      if (!EMAIL.test(email)) bad("Enter a valid email.");
      if (body.action === "remove") await run(env, "DELETE FROM lc_testers WHERE email=?", email);
      else await run(env, "INSERT OR IGNORE INTO lc_testers (email,added_at) VALUES (?,?)", email, t);
      return json({ ok: true });
    }
    if (b === "act" && m === "POST") {
      const body = await readJson(request, 2048), type = String(body.type), tid = String(body.id), action = String(body.action);
      if (action === "dismiss") await run(env, "UPDATE lc_reports SET status='dismissed' WHERE target_type=? AND target_id=?", type, tid);
      else if (action === "remove") {
        if (type === "post") await run(env, "UPDATE lc_posts SET hidden=1 WHERE id=?", tid);
        else if (type === "comment") await run(env, "UPDATE lc_comments SET deleted_at=? WHERE id=?", t, tid);
        else if (type === "product") await run(env, "UPDATE lc_products SET deleted_at=? WHERE id=?", t, tid);
        else if (type === "story") await run(env, "UPDATE lc_stories SET deleted_at=? WHERE id=?", t, tid);
        else if (type === "user") { await run(env, "UPDATE lc_users SET suspended=1 WHERE id=?", tid); await run(env, "DELETE FROM lc_sessions WHERE user_id=?", tid); }
        await run(env, "UPDATE lc_reports SET status='actioned' WHERE target_type=? AND target_id=?", type, tid);
      } else if (action === "verify" && type === "user") await run(env, "UPDATE lc_users SET verified=1-verified WHERE id=?", tid);
      else bad("Unknown action.");
      return json({ ok: true });
    }
  }
  return null;
}
const body0 = url => url.searchParams.get("scope");
async function notifyMsg(env, uid, me) {
  // one unread "message" notification per sender until read, so chats don't flood the bell
  const ex = await first(env, "SELECT 1 FROM lc_notifs WHERE user_id=? AND kind='message' AND actor=? AND read=0", uid, me.id);
  if (!ex) await notify(env, uid, "message", me.id, null, "sent you a message");
}
async function report(env, me, type, targetId, body) {
  const reason = REPORT_REASONS.includes(body.reason) ? body.reason : null; if (!reason) bad("Pick a reason.");
  if (!await rateLimit(env, "lc-report", me.id, 30, 86400)) bad("You’ve sent a lot of reports today. We’re reviewing them.", 429);
  if (await first(env, "SELECT 1 FROM lc_reports WHERE reporter=? AND target_type=? AND target_id=? AND status='open'", me.id, type, targetId)) return { ok: true, already: true };
  await run(env, "INSERT INTO lc_reports (id,reporter,target_type,target_id,reason,details,created_at) VALUES (?,?,?,?,?,?,?)", nid("rep"), me.id, type, targetId, reason, clean(body.details, 1000), now());
  // safety net: 3 separate reports hide a post until it's reviewed
  if (type === "post") { const n = await first(env, "SELECT COUNT(DISTINCT reporter) n FROM lc_reports WHERE target_type='post' AND target_id=? AND status='open'", targetId); if (n.n >= 3) await run(env, "UPDATE lc_posts SET hidden=1 WHERE id=?", targetId); }
  return { ok: true };
}
async function productFields(env, me, b) {
  const name = oneLine(b.name, 100); if (name.length < 2) bad("Name your product.");
  let price = null; if (b.price !== "" && b.price != null) { const p = Math.round(Number(String(b.price).replace(/[^0-9.]/g, "")) * 100); if (!(p >= 0 && p <= 10000000)) bad("Enter a price like 24.99."); price = p; }
  const url = b.url ? httpsUrl(b.url) : null; if (b.url && !url) bad("Checkout links must start with https://");
  return { name, price, category: CATEGORIES.includes(b.category) ? b.category : "Other", about: clean(b.about, 1500), image: await mediaField(env, me, b.image), url, affiliate: b.affiliate ? 1 : 0 };
}
async function productList(env, me, where, args, limit) {
  const V = me?.id || "";
  const list = await rows(env, "SELECT p.*, (SELECT COUNT(*) FROM lc_reviews r WHERE r.product_id=p.id) rn, (SELECT AVG(stars) FROM lc_reviews r WHERE r.product_id=p.id) ra, (SELECT 1 FROM lc_wish w WHERE w.product_id=p.id AND w.user_id=?) wished FROM lc_products p JOIN lc_users u ON u.id=p.user_id WHERE p.deleted_at IS NULL AND u.deleted_at IS NULL AND u.suspended=0 AND (?=0 OR p.demo=0) AND NOT EXISTS (SELECT 1 FROM lc_blocks b WHERE (b.blocker=? AND b.blocked=p.user_id) OR (b.blocker=p.user_id AND b.blocked=?))" + where + " ORDER BY p.demo, p.created_at DESC LIMIT ?", V, hideDemo(env), V, V, ...args, limit);
  const um = await usersMap(env, list.map(p => p.user_id));
  return list.map(p => ({ id: p.id, name: p.name, price: p.price_cents, category: p.category, about: p.about || "", image: mediaUrl(p.image), url: p.url, affiliate: !!p.affiliate, demo: !!p.demo, seller: pub(um.get(p.user_id)), reviews: { count: p.rn, avg: p.ra ? Math.round(p.ra * 10) / 10 : null }, wished: !!p.wished, mine: p.user_id === V }));
}
async function classList(env, me, where, args, limit = 60) {
  const V = me?.id || "";
  const list = await rows(env, "SELECT c.*, (SELECT COUNT(*) FROM lc_lessons l WHERE l.class_id=c.id) ln, (SELECT COALESCE(SUM(minutes),0) FROM lc_lessons l WHERE l.class_id=c.id) mins, (SELECT COUNT(*) FROM lc_enroll e WHERE e.class_id=c.id) en, (SELECT done FROM lc_enroll e WHERE e.class_id=c.id AND e.user_id=?) mydone FROM lc_classes c JOIN lc_users u ON u.id=c.user_id WHERE c.deleted_at IS NULL AND u.deleted_at IS NULL AND u.suspended=0 AND (?=0 OR c.demo=0)" + where + " ORDER BY c.demo, c.created_at DESC LIMIT ?", V, hideDemo(env), ...args, limit);
  const um = await usersMap(env, list.map(c => c.user_id));
  return list.map(c => ({ id: c.id, title: c.title, about: c.about || "", cover: mediaUrl(c.cover), teacher: pub(um.get(c.user_id)), lessons: c.ln, minutes: c.mins, students: c.en, demo: !!c.demo, progress: c.mydone != null ? J(c.mydone, []).length : null }));
}
async function commOut(env, me, list) {
  const out = [];
  for (const c of list) {
    const n = c.n ?? (await first(env, "SELECT COUNT(*) n FROM lc_members WHERE community_id=? AND role!='pending'", c.id)).n;
    const role = me ? (await first(env, "SELECT role FROM lc_members WHERE community_id=? AND user_id=?", c.id, me.id))?.role || null : null;
    out.push({ id: c.id, slug: c.slug, name: c.name, about: c.about || "", topic: c.topic, privacy: c.privacy, rules: c.rules || "", cover: mediaUrl(c.cover), members: n, demo: !!c.demo, role });
  }
  return out;
}
async function suggestions(env, me, limit) {
  // "Crew you might know": people your crew taps in with, then shared interests. Same age group only.
  const V = me.id, minor = me.minor ? 1 : 0;
  const base = " u.deleted_at IS NULL AND u.suspended=0 AND u.handle IS NOT NULL AND u.id!=? AND u.minor=? AND (?=0 OR u.demo=0) AND u.id NOT IN (SELECT followee FROM lc_follows WHERE follower=?) AND u.id NOT IN (SELECT blocked FROM lc_blocks WHERE blocker=?) AND u.id NOT IN (SELECT blocker FROM lc_blocks WHERE blocked=?)";
  const fof = await rows(env, "SELECT u.*, COUNT(*) k FROM lc_follows f JOIN lc_users u ON u.id=f.followee WHERE f.follower IN (SELECT followee FROM lc_follows WHERE follower=? AND status='active') AND f.status='active' AND" + base + " GROUP BY u.id ORDER BY k DESC LIMIT ?", V, V, minor, hideDemo(env), V, V, V, limit);
  const seen = new Set(fof.map(u => u.id)); let more = [];
  if (fof.length < limit) {
    const ints = J(me.interests, []).map(s => String(s).toLowerCase());
    const cand = await rows(env, "SELECT u.* FROM lc_users u WHERE" + base + " ORDER BY u.demo, u.created_at DESC LIMIT 60", V, minor, hideDemo(env), V, V, V);
    more = cand.filter(u => !seen.has(u.id)).map(u => ({ u, s: J(u.interests, []).filter(i => ints.includes(String(i).toLowerCase())).length })).sort((x, y) => y.s - x.s).slice(0, limit - fof.length).map(x => x.u);
  }
  return [...fof.map(u => ({ ...pub(u), why: "Your crew taps in with them" })), ...more.map(u => ({ ...pub(u), why: u.demo ? "Example profile" : "Shares your interests" }))];
}
