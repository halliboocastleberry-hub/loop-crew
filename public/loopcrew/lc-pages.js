// Loop Crew — pages: explore, videos, shop, communities, messages, connections, notifications, profile, classes, tools, settings, safety.
import { $, $$, esc, B, state, icon, api, toast, fail, sheet, closeX, avatar, nameLine, prof, postCard, loadComments, composer, reportSheet, needSignIn, money, ago, uploadFile, pickFile, typeLabel, linkify, store } from './lc-core.js';
import { parseEmbed, embedHtml } from './lc-core.js';
import { moodSheet, bannerAdjust } from './lc-me.js';
import { notifications as notifCenter, notesRow, roulette, playerHtml, mountPlayer, songPicker, voiceRecorder } from './lc-extra.js';

const go = (p, o) => state.go(p, o);
const empty = (ic, title, extra = '') => '<div class="card empty">' + icon(ic) + '<b>' + title + '</b>' + extra + '</div>';
const head = (title, extra = '') => '<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px"><h1 style="margin:0;font-size:1.6rem">' + title + '</h1>' + extra + '</div>';
const stars = n => n == null ? '' : '<span class="stars" aria-label="' + n + ' out of 5">' + '★★★★★'.slice(0, Math.round(n)) + '<span style="opacity:.3">' + '★★★★★'.slice(Math.round(n)) + '</span></span>';
const qp = k => new URLSearchParams(location.search).get(k);

function prodCard(p) {
  return '<div class="prod"><a href="' + B + '/product/' + p.id + '">' + (p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy">' : '<span class="noimg">' + icon('bag2') + '</span>') +
    '<span class="pi"><b>' + esc(p.name) + '</b><span class="price">' + (p.price != null ? money(p.price) : 'See details') + '</span><small class="dim">' + esc(p.seller?.name || '') + (p.demo ? ' · Demo' : '') + '</small>' + (p.reviews.count ? '<small>' + stars(p.reviews.avg) + ' (' + p.reviews.count + ')</small>' : '') + '</span></a>' +
    '<button type="button" class="wish ' + (p.wished ? 'on' : '') + '" data-act="wish" data-id="' + p.id + '" aria-label="Save to wishlist" aria-pressed="' + p.wished + '">' + icon('heart') + '</button></div>';
}
function classCard(c) {
  return '<a class="card" href="' + B + '/class/' + c.id + '" style="padding:0;overflow:hidden;display:block">' + (c.cover ? '<img src="' + esc(c.cover) + '" alt="" style="width:100%;aspect-ratio:16/8;object-fit:cover">' : '<div style="aspect-ratio:16/8;display:grid;place-items:center;background:var(--panel2)">' + icon('cap') + '</div>') +
    '<div style="padding:12px 14px"><b>' + esc(c.title) + '</b> ' + (c.demo ? '<span class="pill demo">Demo</span>' : '') + '<div class="dim">' + esc(c.teacher?.name || '') + ' · ' + c.lessons + ' lesson' + (c.lessons === 1 ? '' : 's') + (c.minutes ? ' · ' + c.minutes + ' min' : '') + ' · ' + c.students + ' student' + (c.students === 1 ? '' : 's') + '</div>' +
    (c.progress != null ? '<div class="dim" style="color:var(--gold2)">Your progress: ' + c.progress + '/' + c.lessons + '</div>' : '') + '</div></a>';
}
const commCard = c => '<a class="comm" href="' + B + '/c/' + esc(c.slug) + '"><span class="ci">' + icon('comm') + '</span><b>' + esc(c.name) + '</b><small>' + esc(c.topic) + ' · ' + c.members + ' member' + (c.members === 1 ? '' : 's') + ' · ' + (c.privacy === 'private' ? 'Private' : 'Public') + '</small>' + (c.demo ? '<span><span class="pill demo">Example</span></span>' : '') + (c.role ? '<span><span class="pill">' + (c.role === 'pending' ? 'Requested' : c.role === 'owner' ? 'Owner' : c.role === 'mod' ? 'Moderator' : 'Joined') + '</span></span>' : '') + '</a>';
const personRow = (p, btn = '') => '<div class="li"><a class="who grow" href="' + prof(p) + '">' + avatar(p, 'sm') + '<span class="t">' + nameLine(p) + '<small>@' + esc(p.handle) + (p.why ? ' · ' + esc(p.why) : '') + '</small></span></a>' + btn + '</div>';

// ---------- explore ----------
export async function explore(m) {
  const q = qp('q') || '';
  m.innerHTML = head('Explore') + '<form data-search class="search" style="max-width:none;margin:0">' + icon('search') + '<input name="q" type="search" value="' + esc(q) + '" placeholder="Search people, posts, #tags, communities, products" aria-label="Search"></form><div id="ex"><div class="card empty">Loading…</div></div>';
  const d = await api('/api/lc/explore' + (q ? '?q=' + encodeURIComponent(q) : ''));
  const box = $('#ex');
  if (q) {
    box.innerHTML = (d.people.length ? '<section class="card"><h2 class="card-h">' + icon('crew') + 'People &amp; businesses</h2><div class="list">' + d.people.map(p => personRow(p)).join('') + '</div></section>' : '') +
      (d.communities.length ? '<section class="card"><h2 class="card-h">' + icon('comm') + 'Communities</h2><div class="cgrid">' + d.communities.map(commCard).join('') + '</div></section>' : '') +
      (d.products.length ? '<section class="card"><h2 class="card-h">' + icon('shop') + 'Products</h2><div class="pgrid">' + d.products.map(prodCard).join('') + '</div></section>' : '') +
      (d.posts.length ? d.posts.map(p => postCard(p)).join('') : '') || empty('search', 'No results for “' + esc(q) + '”');
    return;
  }
  box.innerHTML = (d.trending.length ? '<section class="card"><h2 class="card-h">' + icon('sparkle') + 'Trending</h2><div class="chips">' + d.trending.map(t => '<a class="chip" href="' + B + '/tag/' + esc(t.tag) + '">#' + esc(t.tag) + '</a>').join('') + '</div></section>' : '') +
    (d.photos.length ? '<section class="card"><h2 class="card-h">' + icon('image') + 'Fresh on Loop Crew</h2><div class="grid3">' + d.photos.map(tile).join('') + '</div></section>' : '') +
    (d.people.length ? '<section class="card"><h2 class="card-h">' + icon('crew') + 'Crew you might know</h2><div class="list">' + d.people.map(p => personRow(p, state.me && !p.demo ? '<button class="btn sm line" data-act="tapin" data-h="' + esc(p.handle) + '">Tap In</button>' : '')).join('') + '</div></section>' : '') +
    '<section class="card"><h2 class="card-h">' + icon('comm') + 'Communities<a class="more" href="' + B + '/communities">See all</a></h2><div class="cgrid">' + d.communities.slice(0, 6).map(commCard).join('') + '</div></section>' +
    '<section class="card"><h2 class="card-h">' + icon('shop') + 'Shop<a class="more" href="' + B + '/shop">See all</a></h2><div class="pgrid">' + d.products.slice(0, 4).map(prodCard).join('') + '</div></section>';
}
function tile(p) {
  const m = p.media[0];
  return '<a class="tile" href="' + B + '/post/' + p.id + '">' + (m ? (m.type === 'video' ? '<video src="' + esc(m.url) + '" muted preload="metadata"></video><span class="badge-ic">' + icon('play') + '</span>' : '<img src="' + esc(m.url) + '" alt="" loading="lazy">' + (p.media.length > 1 ? '<span class="badge-ic">' + icon('image') + p.media.length + '</span>' : '')) : '<span class="tx">' + esc(p.body) + '</span>') + (p.sensitive && !p.showSensitive ? '<span class="sens"><span class="cover" style="position:absolute;inset:0;display:grid;place-items:center;backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px)">' + icon('eye') + '</span></span>' : '') + '</a>';
}
export async function tag(m, t) {
  const d = await api('/api/lc/tags/' + t);
  m.innerHTML = head('#' + esc(d.tag)) + (d.posts.map(p => postCard(p)).join('') || empty('sparkle', 'No posts with #' + esc(d.tag) + ' yet'));
}
export async function post(m, id) {
  const { post } = await api('/api/lc/posts/' + id);
  m.innerHTML = '<div data-single>' + postCard(post, { open: true }) + '</div>';
  const box = m.querySelector('.comments'); if (box) loadComments(box, post.repostOf && !post.body ? post.repostOf.id : post.id);
}

// ---------- videos (Loops) ----------
export async function videos(m) {
  m.innerHTML = head('Loops &amp; Videos', state.me ? '<button class="btn" data-act="new-loop">' + icon('plus') + 'Make a Loop</button>' : '') + '<div class="loops" id="loops"><div class="card empty">Loading…</div></div>';
  const d = await api('/api/lc/feed?tab=videos');
  const box = $('#loops');
  if (!d.posts.length) { box.innerHTML = empty('video', 'No videos yet', '<p>Short videos and long videos people post show up here, one after another.</p>' + (state.me ? '<button class="btn sm" data-act="compose">Post the first one</button>' : '')); return; }
  box.innerHTML = d.posts.map(p => { const v = p.media.find(x => x.type === 'video'), e = v ? null : parseEmbed(p.body); if (!v && !e) return ''; return '<article class="loop" data-post="' + p.id + '">' + (v ? '<video src="' + esc(v.url) + '" playsinline loop preload="metadata" controls></video>' : '<div style="position:absolute;inset:0;display:grid;place-items:center">' + embedHtml(e).replace('class="embed video"', 'class="embed video" style="width:100%;margin:0;border-radius:0"') + '</div>') + '<div class="ov"><a class="who" href="' + prof(p.author) + '">' + avatar(p.author, 'sm') + '<span class="t">' + nameLine(p.author) + '</span></a>' + (p.body ? '<p style="margin:8px 0 0">' + linkify(p.body) + '</p>' : '') + '</div>' +
    '<div class="side-acts"><button data-act="like" data-id="' + p.id + '" class="' + (p.me.liked ? 'on' : '') + '" aria-label="Like">' + icon('heart') + '<span>' + p.counts.likes + '</span></button><a href="' + B + '/post/' + p.id + '" style="display:flex;flex-direction:column;align-items:center;color:#fff;font-weight:700;font-size:.78rem">' + icon('comment') + p.counts.comments + '</a><button data-act="loop-now" data-id="' + p.id + '" aria-label="Loop it">' + icon('loop') + '<span>' + p.counts.loops + '</span></button><button data-act="save" data-id="' + p.id + '" aria-label="Save">' + icon('save') + '</button></div></article>'; }).join('');
  const io = new IntersectionObserver(es => es.forEach(en => { const v = en.target.querySelector('video'); if (!v) return; if (en.isIntersecting && en.intersectionRatio > .6) v.play().catch(() => {}); else v.pause(); }), { threshold: [0, .6, 1] });
  $$('.loop', box).forEach(x => io.observe(x));
}

// ---------- shop ----------
export async function shop(m) {
  const cat = qp('cat') || '', q = qp('q') || '';
  m.innerHTML = head('Shop', state.me && state.me.type !== 'personal' ? '<a class="btn" href="' + B + '/pro?tab=store">' + icon('plus') + 'Add a product</a>' : '') + '<div id="sh"><div class="card empty">Loading…</div></div>';
  const d = await api('/api/lc/shop?cat=' + encodeURIComponent(cat) + '&q=' + encodeURIComponent(q));
  $('#sh').innerHTML = '<form class="search" style="max-width:none;margin:0 0 12px" data-shopq>' + icon('search') + '<input name="q" value="' + esc(q) + '" placeholder="Search products" aria-label="Search products"></form>' +
    '<div class="chips" style="margin-bottom:14px"><a class="chip' + (!cat ? ' on' : '') + '" href="' + B + '/shop">All</a>' + d.categories.map(c => '<a class="chip' + (cat === c ? ' on' : '') + '" href="' + B + '/shop?cat=' + encodeURIComponent(c) + '">' + esc(c) + '</a>').join('') + '</div>' +
    (d.shops.length && !cat && !q ? '<section class="card" style="margin-bottom:14px"><h2 class="card-h">' + icon('store') + 'Storefronts</h2><div class="top10" style="padding:0">' + d.shops.map(s => '<a href="' + prof(s) + '/storefront">' + avatar(s) + esc(s.name) + (s.demo ? '<br><span class="pill demo">Demo</span>' : '') + '</a>').join('') + '</div></section>' : '') +
    (d.products.length ? '<div class="pgrid">' + d.products.map(prodCard).join('') + '</div>' : empty('shop', 'No products here yet')) +
    '<p class="dim" style="margin-top:14px">Checkout happens on each seller’s own site for now. Loop Crew checkout is coming later.</p>';
  $('[data-shopq]').addEventListener('submit', e => { e.preventDefault(); go(B + '/shop?q=' + encodeURIComponent(e.target.q.value) + (cat ? '&cat=' + encodeURIComponent(cat) : '')); });
}
export async function product(m, id) {
  const d = await api('/api/lc/products/' + id), p = d.product;
  m.innerHTML = '<section class="card"><div class="pdetail">' + (p.image ? '<img src="' + esc(p.image) + '" alt="">' : '<div class="noimg" style="aspect-ratio:1;display:grid;place-items:center;background:var(--panel2);border-radius:16px">' + icon('bag2') + '</div>') +
    '<div style="display:flex;flex-direction:column;gap:12px"><div><h1>' + esc(p.name) + ' ' + (p.demo ? '<span class="pill demo">Demo</span>' : '') + '</h1><div class="price">' + (p.price != null ? money(p.price) : '') + '</div>' + (p.reviews.count ? '<div>' + stars(p.reviews.avg) + ' <span class="dim">' + p.reviews.avg + ' · ' + p.reviews.count + ' review' + (p.reviews.count === 1 ? '' : 's') + '</span></div>' : '') + '</div>' +
    '<a class="who" href="' + prof(p.seller) + '">' + avatar(p.seller, 'sm') + '<span class="t">' + nameLine(p.seller) + '<small>@' + esc(p.seller?.handle || '') + '</small></span></a>' +
    (p.about ? '<p class="muted" style="margin:0;white-space:pre-wrap">' + esc(p.about) + '</p>' : '') + '<span class="chip" style="align-self:flex-start">' + esc(p.category) + '</span>' +
    (p.demo ? '<p class="banner-note">' + icon('eye') + 'Example product to show how shopping works. It isn’t for sale.</p>' : p.url ? '<a class="btn gold block" href="' + esc(p.url) + '" target="_blank" rel="noopener nofollow sponsored">' + icon('cart') + 'Buy on seller’s site</a>' + (p.affiliate ? '<p class="dim">Affiliate link: the creator may earn a commission.</p>' : '') : (state.me && !p.mine ? '<button class="btn block" data-act="dm" data-h="' + esc(p.seller.handle) + '">' + icon('chat') + 'Message the seller</button>' : '')) +
    '<div class="row"><button class="btn ghost grow" data-act="wish" data-id="' + p.id + '" aria-pressed="' + p.wished + '">' + icon('heart') + (p.wished ? 'In wishlist' : 'Save to wishlist') + '</button>' + (p.mine ? '<a class="btn ghost" href="' + B + '/pro?tab=store">' + icon('edit') + 'Edit</a>' : state.me ? '<button class="ib" data-act="report" data-type="product" data-id="' + p.id + '" aria-label="Report product">' + icon('flag') + '</button>' : '') + '</div></div></div></section>' +
    '<section class="card"><h2 class="card-h">' + icon('star') + 'Reviews</h2>' + (state.me && !p.mine && !p.demo ? '<form data-review class="card" style="background:var(--bg2);display:flex;flex-direction:column;gap:10px;margin-bottom:12px"><div class="starpick" role="radiogroup" aria-label="Stars">' + [1, 2, 3, 4, 5].map(i => '<button type="button" role="radio" aria-checked="false" data-star="' + i + '" aria-label="' + i + ' star' + (i > 1 ? 's' : '') + '">★</button>').join('') + '</div><textarea class="inp" name="body" maxlength="1000" placeholder="What did you think?"></textarea><button class="btn">Post review</button></form>' : '') +
    (d.reviews.length ? '<div class="list">' + d.reviews.map(r => '<div class="li" style="align-items:flex-start">' + avatar(r.author, 'sm') + '<div class="grow"><b>' + esc(r.author?.name || 'Member') + '</b> ' + stars(r.stars) + ' <span class="dim">' + ago(r.at) + '</span>' + (r.body ? '<p style="margin:4px 0 0">' + esc(r.body) + '</p>' : '') + '</div></div>').join('') + '</div>' : '<p class="dim">No reviews yet.</p>') + '</section>' +
    (d.more.length ? '<section class="card"><h2 class="card-h">More from ' + esc(p.seller?.name || '') + '</h2><div class="pgrid">' + d.more.map(prodCard).join('') + '</div></section>' : '');
  const f = $('[data-review]');
  if (f) { let stars0 = 0; f.addEventListener('click', e => { const b = e.target.closest('[data-star]'); if (!b) return; stars0 = +b.dataset.star; $$('[data-star]', f).forEach(x => { const on = +x.dataset.star <= stars0; x.classList.toggle('on', on); x.setAttribute('aria-checked', +x.dataset.star === stars0); }); });
    f.addEventListener('submit', async e => { e.preventDefault(); try { await api('/api/lc/products/' + p.id + '/reviews', { method: 'POST', body: { stars: stars0, body: f.body.value } }); toast('Thanks for the review.'); product(m, id); } catch (er) { fail(er); } }); }
}

// ---------- communities ----------
export async function communities(m) {
  const topic = qp('topic') || '';
  const d = await api('/api/lc/communities' + (topic ? '?topic=' + encodeURIComponent(topic) : ''));
  m.innerHTML = head('Communities', state.me ? '<button class="btn" data-act="new-comm">' + icon('plus') + 'Start a community</button>' : '') +
    (d.mine.length ? '<section class="card"><h2 class="card-h">' + icon('comm') + 'Your communities</h2><div class="cgrid">' + d.mine.map(commCard).join('') + '</div></section>' : '') +
    '<div class="chips"><a class="chip' + (!topic ? ' on' : '') + '" href="' + B + '/communities">All</a>' + d.topics.map(t => '<a class="chip' + (topic === t ? ' on' : '') + '" href="' + B + '/communities?topic=' + encodeURIComponent(t) + '">' + esc(t) + '</a>').join('') + '</div>' +
    (d.discover.length ? '<div class="cgrid">' + d.discover.map(commCard).join('') + '</div>' : empty('comm', 'No communities here yet', state.me ? '<button class="btn sm" data-act="new-comm">Start one</button>' : ''));
}
export async function community(m, slug) {
  const d = await api('/api/lc/c/' + slug), c = d.community;
  const join = !state.me ? '<a class="btn" href="' + B + '/welcome">Sign in to join</a>' : c.demo ? '<span class="pill demo">Example community</span>' : !d.role ? '<button class="btn" data-act="join" data-s="' + esc(slug) + '">' + (c.privacy === 'private' ? 'Ask to join' : 'Join') + '</button>' : d.role === 'pending' ? '<span class="pill">Requested</span>' : d.role !== 'owner' ? '<button class="btn ghost sm" data-act="leave" data-s="' + esc(slug) + '">Leave</button>' : '<span class="pill">You own this</span>';
  m.innerHTML = '<section class="card gold"><div class="row" style="gap:14px;align-items:flex-start"><span class="comm" style="padding:0;border:0;background:none"><span class="ci" style="width:64px;height:64px">' + icon('comm') + '</span></span><div class="grow"><h1 style="margin:0">' + esc(c.name) + '</h1><p class="dim" style="margin:4px 0">' + esc(c.topic) + ' · ' + c.members + ' member' + (c.members === 1 ? '' : 's') + ' · ' + (c.privacy === 'private' ? icon('lock') + ' Private' : 'Public') + '</p>' + (c.about ? '<p style="margin:6px 0 0">' + esc(c.about) + '</p>' : '') + '</div>' + join + '</div>' +
    (c.rules ? '<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">Community rules</summary><p class="muted" style="white-space:pre-wrap">' + esc(c.rules) + '</p></details>' : '') +
    (d.mods.length ? '<p class="dim" style="margin:10px 0 0">Moderated by ' + d.mods.map(x => '<a class="tag" href="' + prof(x) + '">' + esc(x.name) + '</a>').join(', ') + '</p>' : '') + '</section>' +
    (d.isMod && d.pending.length ? '<section class="card"><h2 class="card-h">' + icon('crew') + 'Join requests</h2><div class="list">' + d.pending.map(p => personRow(p, '<button class="btn sm" data-act="comm-approve" data-s="' + esc(slug) + '" data-h="' + esc(p.handle) + '">Approve</button>')).join('') + '</div></section>' : '') +
    (d.role && d.role !== 'pending' ? '<section class="card"><div class="compose">' + avatar(state.me) + '<button type="button" class="fake" data-act="comm-post" data-s="' + esc(slug) + '">Share with ' + esc(c.name) + '…</button></div></section>' : '') +
    (d.canSee ? (d.posts.map(p => postCard(p) + (d.isMod && !p.me.mine ? '' : '')).join('') || empty('comm', 'No posts yet')) : empty('lock', 'This community is private', '<p>Ask to join to see posts.</p>'));
}

// ---------- messages (Loop Crew's own, not Tap In) ----------
const idb = () => new Promise((res, rej) => { const o = indexedDB.open('loopcrew', 1); o.onupgradeneeded = () => o.result.createObjectStore('keys'); o.onsuccess = () => res(o.result); o.onerror = () => rej(o.error); });
const idbGet = async k => { const db = await idb(); return new Promise(res => { const t = db.transaction('keys').objectStore('keys').get(k); t.onsuccess = () => res(t.result); t.onerror = () => res(null); }); };
const idbPut = async (k, v) => { const db = await idb(); return new Promise(res => { const t = db.transaction('keys', 'readwrite'); t.objectStore('keys').put(v, k); t.oncomplete = res; t.onerror = res; }); };
let myKeys = null; const keyCache = new Map();
async function ensureKeys() {
  if (myKeys) return myKeys;
  try {
    myKeys = await idbGet('me:' + state.me.id);
    if (!myKeys) { const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']); myKeys = { priv: kp.privateKey, pub: await crypto.subtle.exportKey('jwk', kp.publicKey) }; await idbPut('me:' + state.me.id, myKeys); }
    await api('/api/lc/keys', { method: 'PUT', body: { pub: myKeys.pub } });
  } catch { myKeys = null; }
  return myKeys;
}
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function keyFor(jwk) { const k = JSON.stringify(jwk); if (keyCache.has(k)) return keyCache.get(k); const pub = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDH', namedCurve: 'P-256' }, false, []); const s = await crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, myKeys.priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); keyCache.set(k, s); return s; }
async function seal(text, jwk) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(jwk), new TextEncoder().encode(text)); return { data: b64(ct), iv: b64(iv) }; }
async function unseal(s, jwk) { try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(s.iv) }, await keyFor(jwk), unb64(s.data))); } catch { return null; } }
let thread = null, threadTimer = null, lockOn = false, opened = new Map();
export async function messages(m, id) {
  clearInterval(threadTimer); thread = null;
  m.innerHTML = '<section class="card msg-wrap' + (id ? ' open' : '') + '"><div class="msg-list"><div class="hd"><h2>Messages</h2><button class="ib create" data-act="new-dm" aria-label="New message">' + icon('plus') + '</button></div><div data-notes></div><div class="sc" id="cvs"></div></div><div class="thread" id="th">' + (id ? '' : '<div class="empty" style="margin:auto">' + icon('chat') + '<b>Your messages</b><p>Private chats and group chats with your crew. Photos, files and voice messages too.</p><button class="btn sm" data-act="new-dm">New message</button></div>') + '</div></section>';
  notesRow($('[data-notes]'));
  await listConvos(id);
  if (id) { await openThread(id); threadTimer = setInterval(() => { if (!document.hidden && location.pathname.endsWith(id)) refreshThread(); else if (!location.pathname.includes('/messages')) clearInterval(threadTimer); }, 4000); }
}
async function listConvos(active) {
  const d = await api('/api/lc/messages'), box = $('#cvs'); if (!box) return;
  box.innerHTML = d.convos.length ? d.convos.map(c => '<a class="cv' + (c.id === active ? ' on' : '') + '" href="' + B + '/messages/' + c.id + '">' + (c.kind === 'group' ? '<span class="av">' + icon('comm') + '</span>' : avatar(c.people[0])) + '<span class="t"><b>' + esc(c.name) + '</b><small>' + (c.lastMine ? 'You: ' : '') + esc(c.last || 'No messages yet') + '</small></span><span class="dim">' + ago(c.at) + '</span>' + (c.unread ? '<span class="u">' + c.unread + '</span>' : '') + '</a>').join('') : '<p class="dim" style="padding:16px">No conversations yet.</p>';
}
async function openThread(id) {
  const d = await api('/api/lc/messages/' + id); thread = { id, ...d, msgs: d.messages, last: d.messages.length ? d.messages[d.messages.length - 1].id : 0 };
  const c = d.convo, th = $('#th');
  th.innerHTML = '<div class="hd"><a class="ib" href="' + B + '/messages" aria-label="Back">' + icon('back') + '</a>' + (c.kind === 'group' ? '<span class="av">' + icon('comm') + '</span>' : '<a href="' + prof(c.people[0]) + '">' + avatar(c.people[0]) + '</a>') +
    '<div class="grow"><b>' + esc(c.name || '') + '</b><small class="dim" style="display:block">' + (c.kind === 'group' ? c.people.length + 1 + ' people' : '@' + esc(c.people[0]?.handle || '')) + '</small></div>' +
    '<button class="ib" data-act="thread-menu" aria-label="Conversation options">' + icon('more') + '</button></div>' +
    '<div class="body" id="tb"></div>' + (c.blocked ? '<p class="dim" style="padding:12px;text-align:center">You can’t message this person.</p>' :
    '<form class="composer" data-dmform><button type="button" class="ib" data-act="dm-attach" aria-label="Send a photo or file">' + icon('clip') + '</button><button type="button" class="ib" data-act="dm-voice" aria-label="Record a voice message">' + icon('mic') + '</button><button type="button" class="ib' + (lockOn ? ' on' : '') + '" data-act="dm-lock" aria-pressed="' + lockOn + '" aria-label="Locked message" title="Locked message: sealed on this device, vanishes after it’s read">' + icon('lock') + '</button><textarea name="t" rows="1" maxlength="4000" placeholder="' + (lockOn ? 'Locked message…' : 'Message…') + '" aria-label="Message"></textarea><button class="ib create" aria-label="Send">' + icon('send') + '</button></form>');
  await paint(true);
  const f = $('[data-dmform]');
  if (f) {
    f.t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } });
    f.addEventListener('submit', async e => {
      e.preventDefault(); const text = f.t.value.trim(); if (!text) return;
      try {
        if (lockOn) {
          if (!await ensureKeys()) throw new Error('Locked messages need a browser that supports secure keys.');
          const ids = [state.me.id, ...thread.convo.people.map(p => p.id)], keys = (await api('/api/lc/messages/' + id)).keys; const locked = [];
          for (const uid of ids) { if (!keys[uid]) continue; const s = await seal(text, keys[uid]); locked.push({ to: uid, ...s }); }
          if (locked.length < 2) throw new Error('They need to open Loop Crew messages once before they can get locked messages.');
          await api('/api/lc/messages/' + id, { method: 'POST', body: { locked } });
        } else await api('/api/lc/messages/' + id, { method: 'POST', body: { text } });
        f.t.value = ''; refreshThread();
      } catch (er) { fail(er); }
    });
  }
  ensureKeys();
  listConvos(id);
}
async function paint(scroll) {
  const box = $('#tb'); if (!box || !thread) return;
  const people = new Map([[state.me.id, { id: state.me.id }], ...thread.convo.people.map(p => [p.id, p])]);
  const out = [];
  for (const x of thread.msgs) {
    let body = '';
    if (x.kind === 'locked') {
      if (!opened.has(x.id)) { await ensureKeys(); const jwk = thread.keys[x.mine ? state.me.id : x.sealed.from]; opened.set(x.id, myKeys && jwk ? await unseal(x.sealed, jwk) : null); }
      body = '<span class="fr">' + icon('lock') + ' Locked · vanishes after reading</span>' + (opened.get(x.id) != null ? esc(opened.get(x.id)) : '<i>Can’t open on this device</i>');
    } else if (x.kind === 'photo') body = '<a href="' + esc(x.file.url) + '" target="_blank" rel="noopener"><img src="' + esc(x.file.url) + '" alt="Photo"></a>';
    else if (x.kind === 'voice') body = '<audio controls src="' + esc(x.file.url) + '"></audio>';
    else if (x.kind === 'file') body = '<a class="tag" href="' + esc(x.file.url) + '" target="_blank" rel="noopener">' + icon('file') + ' ' + esc(x.file.name) + '</a>';
    else body = linkify(x.body || '');
    out.push('<div class="bubble' + (x.mine ? ' mine' : '') + (x.kind === 'locked' ? ' locked' : '') + '">' + (thread.convo.kind === 'group' && !x.mine ? '<span class="fr">' + esc(x.from?.name || '') + '</span>' : '') + body + '<small>' + ago(x.at) + (x.mine && thread.seenUpTo >= x.id ? ' · Seen' : '') + '</small></div>');
  }
  box.innerHTML = out.join('') || '<p class="dim" style="margin:auto;text-align:center">Say hi.</p>';
  if (scroll) box.scrollTop = box.scrollHeight;
}
async function refreshThread() {
  if (!thread) return;
  try {
    const d = await api('/api/lc/messages/' + thread.id + '?after=' + thread.last);
    thread.keys = d.keys; thread.seenUpTo = d.seenUpTo;
    if (d.messages.length) { thread.msgs.push(...d.messages); thread.last = d.messages[d.messages.length - 1].id; const box = $('#tb'); const atEnd = box && box.scrollHeight - box.scrollTop - box.clientHeight < 80; await paint(atEnd); listConvos(thread.id); }
  } catch {}
}
let rec = null;
async function voice(btn) {
  if (rec) { rec.stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('Voice messages aren’t supported in this browser.');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); const chunks = []; rec = new MediaRecorder(stream);
    rec.ondataavailable = e => chunks.push(e.data);
    rec.onstop = async () => { stream.getTracks().forEach(t => t.stop()); btn.classList.remove('on', 'rec'); const type = (rec.mimeType || 'audio/webm').split(';')[0]; rec = null; const blob = new Blob(chunks, { type }); if (blob.size < 800) return; await sendFile(blob, 'voice message', type); };
    rec.start(); btn.classList.add('on', 'rec'); toast('Recording… tap the mic again to send.');
  } catch { toast('Microphone permission is needed for voice messages.'); }
}
async function sendFile(file, name, type) {
  try { const r = await fetch('/api/lc/messages/' + thread.id + '/files', { method: 'POST', headers: { 'Content-Type': type || file.type, 'X-File-Name': encodeURIComponent(name || file.name || 'file') }, body: file, credentials: 'same-origin' }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Couldn’t send that file.'); refreshThread(); } catch (er) { fail(er); }
}
function newDm(prefill) {
  if (needSignIn()) return;
  const picked = new Map(); if (prefill) picked.set(prefill.handle, prefill);
  const s = sheet('<h2>New message' + closeX + '</h2><input class="inp" name="q" placeholder="Search your crew by name or @handle" aria-label="Search people" autocomplete="off"><div class="chips" data-picked></div><div class="list" data-res></div><label class="f" data-gname hidden>Group name<input class="inp" name="gname" maxlength="60"></label><button class="btn" data-go>Start chat</button>', { label: 'New message' });
  const paintP = () => { s.querySelector('[data-picked]').innerHTML = [...picked.values()].map(p => '<button type="button" class="chip on" data-un="' + esc(p.handle) + '">' + esc(p.name) + ' ' + icon('x') + '</button>').join(''); s.querySelector('[data-gname]').hidden = picked.size < 2; };
  paintP(); let tm;
  s.querySelector('[name=q]').addEventListener('input', e => { clearTimeout(tm); tm = setTimeout(async () => { const q = e.target.value.trim(); if (!q) { s.querySelector('[data-res]').innerHTML = ''; return; } const d = await api('/api/lc/explore?q=' + encodeURIComponent(q.replace(/^@/, ''))); s.querySelector('[data-res]').innerHTML = d.people.filter(p => !p.demo && p.id !== state.me.id).slice(0, 8).map(p => '<button type="button" class="li who" style="width:100%;background:none;border:0;text-align:left" data-pick=\'' + esc(JSON.stringify(p)) + '\'>' + avatar(p, 'sm') + '<span class="t">' + nameLine(p) + '<small>@' + esc(p.handle) + '</small></span></button>').join('') || '<p class="dim">No one found.</p>'; }, 250); });
  s.addEventListener('click', async e => {
    const pk = e.target.closest('[data-pick]'); if (pk) { const p = JSON.parse(pk.dataset.pick); picked.set(p.handle, p); paintP(); }
    const un = e.target.closest('[data-un]'); if (un) { picked.delete(un.dataset.un); paintP(); }
    if (e.target.closest('[data-go]')) { if (!picked.size) return toast('Pick someone first.'); try { const d = await api('/api/lc/messages', { method: 'POST', body: { to: [...picked.keys()], name: s.querySelector('[name=gname]').value } }); s.remove(); go(B + '/messages/' + d.id); } catch (er) { fail(er); } }
  });
}

// ---------- connections ----------
export async function connections(m) {
  const tab = qp('tab') || 'requests', me = state.me;
  m.innerHTML = head('Connections') + '<div class="tabs">' + [['requests', 'Requests'], ['suggest', 'Crew you might know'], ['followers', 'Followers'], ['following', 'Tapped in'], ['top10', 'My Top 10'], ['blocked', 'Blocked']].map(([k, l]) => '<a href="' + B + '/connections?tab=' + k + '" class="' + (tab === k ? 'on' : '') + '">' + l + '</a>').join('') + '</div><div id="cx"><div class="card empty">Loading…</div></div>';
  const box = $('#cx');
  if (tab === 'followers' || tab === 'following') { const d = await api('/api/lc/u/' + me.handle + '/' + tab); box.innerHTML = '<section class="card"><div class="list">' + (d.people.map(p => personRow(p)).join('') || '<p class="dim">No one yet.</p>') + '</div></section>'; return; }
  if (tab === 'top10') { const d = await api('/api/lc/u/' + me.handle); box.innerHTML = '<section class="card"><h2 class="card-h">' + icon('crown') + 'My Top 10</h2><p class="dim">Add people from their profile. They approve it, or merge Top 10s so you’re in each other’s.</p><div class="list">' + (d.top10.map(p => personRow(p, '<span class="pill">' + (p.status === 'pending' ? 'Waiting' : p.merged ? 'Merged' : 'Approved') + '</span><button class="ib" data-act="top10-rm" data-h="' + esc(p.handle) + '" aria-label="Remove">' + icon('x') + '</button>')).join('') || '<p class="dim">Your Top 10 is empty.</p>') + '</div></section>'; return; }
  const d = await api('/api/lc/connections');
  if (tab === 'suggest') { box.innerHTML = '<section class="card"><div class="list">' + (d.suggestions.map(p => personRow(p, p.demo ? '<span class="pill demo">Demo</span>' : '<button class="btn sm line" data-act="tapin" data-h="' + esc(p.handle) + '">Tap In</button>')).join('') || '<p class="dim">We’ll suggest people as your crew grows.</p>') + '</div></section>'; return; }
  if (tab === 'blocked') { box.innerHTML = '<section class="card"><div class="list">' + (d.blocked.map(p => personRow(p, '<button class="btn sm ghost" data-act="unblock" data-h="' + esc(p.handle) + '">Unblock</button>')).join('') || '<p class="dim">You haven’t blocked anyone.</p>') + '</div></section>'; return; }
  box.innerHTML = '<section class="card"><h2 class="card-h">' + icon('crown') + 'Top 10 requests</h2><p class="dim">Approve adds you to their Top 10. Merge Top 10 adds them to yours too.</p><div class="list">' + (d.top10Requests.map(p => personRow(p, '<div class="row"><button class="btn sm" data-act="t10" data-a="approve" data-h="' + esc(p.handle) + '">Approve</button><button class="btn sm gold" data-act="t10" data-a="merge" data-h="' + esc(p.handle) + '">' + icon('merge') + 'Merge Top 10</button><button class="ib" data-act="t10" data-a="decline" data-h="' + esc(p.handle) + '" aria-label="Decline">' + icon('x') + '</button></div>')).join('') || '<p class="dim">No Top 10 requests.</p>') + '</div></section>' +
    '<section class="card"><h2 class="card-h">' + icon('crew') + 'Tap In requests</h2><div class="list">' + (d.followRequests.map(p => personRow(p, '<div class="row"><button class="btn sm" data-act="fr" data-a="approve" data-h="' + esc(p.handle) + '">Approve</button><button class="ib" data-act="fr" data-a="decline" data-h="' + esc(p.handle) + '" aria-label="Decline">' + icon('x') + '</button></div>')).join('') || '<p class="dim">' + (me.privacy === 'private' ? 'No requests.' : 'Your profile is public, so people tap in without asking.') + '</p>') + '</div></section>';
}

// ---------- notifications ----------
const NI = { like: 'heart', comment: 'comment', follow: 'crew', top10: 'crown', message: 'chat', mention: 'user', loop: 'loop', community: 'comm', collab: 'layers', review: 'star', class: 'cap' };
export const notifications = m => notifCenter(m);

// ---------- profile ----------
export async function profile(m, handle, tab) {
  const d = await api('/api/lc/u/' + handle), p = d.profile, me = state.me, pro = p.type !== 'personal', biz = p.type === 'business';
  // Personal: Posts, Videos, Reposts, Music. Creator & business: everything (nothing hides when the type changes; data is always kept).
  const TABS = [['posts', 'grid', 'Posts'], ['videos', 'video', 'Videos'], ['reposts', 'loop', 'Reposts'], ['music', 'music', 'Music']]
    .concat(pro ? [['storefront', 'store', biz ? 'Storefront' : 'Shop'], ['classes', 'cap', 'Classes'], ['reviews', 'star', 'Reviews'], ['links', 'link', 'Links'], ['about', 'user', 'About']] : []);
  tab = TABS.some(t => t[0] === tab) ? tab : 'posts';
  let look = p.theme;
  if (d.isMe && store.get('lc-theme-picked') && store.get('lc-theme') && store.get('lc-theme') !== p.theme) { look = store.get('lc-theme'); api('/api/lc/me', { method: 'PATCH', body: { theme: look } }).catch(() => {}); } // the look you picked is the look visitors see
  if (look && (d.isMe || store.get('lc-profile-looks') !== 'off')) document.documentElement.dataset.theme = look; // MySpace-style: visit a profile, see their look
  const r = d.rel;
  const acts = d.isMe ? '<a class="btn line" href="' + B + '/settings">' + icon('edit') + 'Edit Profile</a><button class="btn ghost" data-act="mood-sheet">' + icon('sparkle') + 'Mood &amp; Note</button>' + (pro ? '<a class="btn ghost" href="' + B + '/pro">' + icon('tools') + 'Tools</a>' : '')
    : me ? (p.demo ? '<span class="pill demo">Example profile, not a real member</span>' : '<button class="btn" data-act="tapin-prof" data-h="' + esc(p.handle) + '">' + (r.follow === 'active' ? icon('check') + 'Tapped In' : r.follow === 'pending' ? 'Requested' : 'Tap In') + '</button>' +
      (r.canMessage ? '<button class="btn line" data-act="dm" data-h="' + esc(p.handle) + '">' + icon('chat') + 'Message</button>' : '') +
      (me.type !== 'personal' && pro ? '<button class="btn line" data-act="collab" data-h="' + esc(p.handle) + '">' + icon('layers') + 'Collab</button>' : '') +
      '<span style="position:relative"><button class="ib" data-act="prof-menu" data-h="' + esc(p.handle) + '" data-t10="' + (r.inMyTop10 || '') + '" data-blocked="' + (r.blocked ? 1 : 0) + '" aria-label="More">' + icon('more') + '</button></span>') : '<a class="btn" href="' + B + '/welcome">Tap In</a>';
  const bz = p.biz || {};
  const typeBits = pro && (bz.category || bz.area) ? [bz.category, bz.area].filter(Boolean) : p.interests;
  const site = (pro && bz.website) || p.links[0]?.url || '';
  const bp = p.bannerPos || { x: 50, y: 50, z: 1 };
  m.innerHTML = '<section class="card prof">' +
    '<div class="banner" data-banner>' + (p.banner ? '<img src="' + esc(p.banner) + '" alt="" draggable="false" style="' + bannerStyle(bp) + '">' : '') + (d.isMe ? '<div class="banner-acts"><button class="btn sm" data-act="up-banner">' + icon('image') + 'Change background</button>' + (p.banner ? '<button class="btn sm ghost" data-act="adjust-banner">' + icon('move') + 'Adjust</button>' : '') + '</div>' : '') + '</div>' +
    '<div class="prof-h"><div class="prof-av-wrap">' + (p.note ? '<button type="button" class="pnote" ' + (d.isMe ? 'data-act="mood-sheet"' : 'data-act="note-open" data-h="' + esc(p.handle) + '" data-name="' + esc(p.name) + '" data-text="' + esc(p.note.text) + '"') + '>' + esc(p.note.text) + '</button>' : d.isMe ? '<button type="button" class="pnote add" data-act="mood-sheet">+ Note</button>' : '') +
    (p.story ? '<button type="button" class="ring ' + p.story + '" data-act="story" data-h="' + esc(p.handle) + '" aria-label="See story">' : '') + '<div class="prof-av">' + (p.avatar ? '<img src="' + esc(p.avatar) + '" alt="">' : esc((p.name || '?')[0])) + '</div>' + (p.story ? '</button>' : '') + (d.isMe ? '<button class="cam" data-act="up-avatar" aria-label="Change profile picture">' + icon('camera') + '</button>' : '') + '</div>' +
    '<div class="prof-name"><h1>' + nameLine(p, { pills: false }).replace(/<\/?b>/g, '') + (p.demo ? ' <span class="pill demo">Demo</span>' : '') + '</h1><span class="h">@' + esc(p.handle) + '</span> <span class="pill biz">' + typeLabel[p.type] + '</span>' + (p.privacy === 'private' ? ' <span class="pill">' + icon('lock') + 'Private</span>' : '') +
    (p.mood ? ' <button type="button" class="pill mood"' + (d.isMe ? ' data-act="mood-sheet"' : '') + '>' + esc(p.mood) + '</button>' : '') + '</div>' +
    '<div class="prof-acts">' + acts + '</div></div>' +
    '<div class="prof-info">' + (typeBits?.length ? '<div class="ints">' + typeBits.map(esc).join(' · ') + '</div>' : '') +
    (p.bio ? '<div class="pbio">' + linkify(p.bio) + '</div>' : '') +
    (site ? '<a class="psite" href="' + esc(site) + '" target="_blank" rel="noopener nofollow ugc">' + icon('link') + esc(site.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')) + '</a>' : '') +
    (pro && bz.booking ? ' <a class="btn sm gold" href="' + esc(bz.booking) + '" target="_blank" rel="noopener nofollow">' + icon('cal') + 'Book now</a>' : '') +
    '<div class="prof-meta">' + (p.location ? '<span>' + icon('pin') + esc(p.location) + '</span>' : '') + '<span>' + icon('cal') + 'Joined ' + new Date(p.joined * 1000).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) + '</span>' + (r?.followsMe ? '<span class="pill">Taps in with you</span>' : '') + (d.reviews.count ? '<span>' + stars(d.reviews.avg) + ' ' + d.reviews.avg + ' (' + d.reviews.count + ')</span>' : '') + '</div></div>' +
    '<div class="stats"><a href="' + B + '/connections?tab=followers"' + (d.isMe ? '' : ' style="pointer-events:none"') + '><b>' + d.counts.followers + '</b>Follower' + (d.counts.followers === 1 ? '' : 's') + '</a><span><b>' + d.counts.following + '</b>Tapped in</span><span><b>' + d.counts.posts + '</b>Posts</span><span><b>' + d.counts.videos + '</b>Videos</span>' + (pro ? '<span><b>' + d.counts.products + '</b>Products</span><span><b>' + d.counts.classes + '</b>Classes</span>' : '<span><b>' + d.counts.playlists + '</b>Playlists</span>') + '</div>' +
    (d.canSee && p.song ? playerHtml('song', p.song, 'Profile song') : '') + (d.canSee && p.voiceIntro ? playerHtml('voice', { provider: 'upload', url: p.voiceIntro, title: 'Voice Intro' }, 'Hear from ' + p.name.split(' ')[0]) : '') +
    (d.canSee && p.profileVideo ? '<div class="pvideo"><small class="dim">' + (biz ? 'Business intro' : 'Intro video') + '</small>' + (p.profileVideo.provider === 'upload' ? '<video src="' + esc(p.profileVideo.url) + '" controls playsinline preload="metadata"></video>' : embedHtml(parseEmbed(p.profileVideo.url))) + '</div>' : '') +
    (d.isMe && !p.song && !p.voiceIntro ? '<div class="pvideo"><a class="btn sm ghost" href="' + B + '/settings?tab=music">' + icon('music') + 'Add a profile song or Voice Intro</a></div>' : '') +
    (d.badges.length || d.certificates.length ? '<div class="badges">' + d.badges.map(b => '<span class="badge" title="' + esc(b.about) + '">' + icon(b.id === 'crown-seller' ? 'crown' : b.id === 'top-teacher' ? 'cap' : b.id === 'verified' ? 'check' : 'star') + esc(b.label) + '</span>').join('') + d.certificates.map(c => '<span class="badge" title="Completed ' + esc(c.title) + '">' + icon('cert') + 'Certificate: ' + esc(c.title) + '</span>').join('') + '</div>' : '') +
    (d.top10.length ? '<div style="padding:0 22px"><b>' + icon('crown') + ' Top 10 Crew</b></div><div class="top10">' + d.top10.map(t => '<a href="' + prof(t) + '">' + avatar(t) + esc(t.name) + (t.status === 'pending' ? '<br><span class="dim">Waiting</span>' : '<br><span class="ok">' + icon(t.merged ? 'checks' : 'check') + (t.merged ? 'Merged' : 'Confirmed') + '</span>') + '</a>').join('') + '</div>' : '') +
    '<nav class="ptabs" aria-label="Profile sections">' + TABS.map(([k, i, l]) => '<a href="' + B + '/@' + esc(p.handle) + (k === 'posts' ? '' : '/' + k) + '" data-ptab="' + k + '" class="' + (k === tab ? 'on' : '') + '">' + icon(i) + l + '</a>').join('') + '</nav></section><div id="pt"></div>';
  const sEl = m.querySelector('[data-player=song]'), vEl = m.querySelector('[data-player=voice]');
  mountPlayer(sEl, p.song, { autoplay: p.autoplay === 'song' && !d.isMe });
  mountPlayer(vEl, { provider: 'upload', url: p.voiceIntro }, { autoplay: (p.autoplay === 'voice' || (p.autoplay === 'song' && !sEl)) && !d.isMe });
  const cache = new Map();
  const load = async k => { // switch tabs in place: the header, players and music keep going
    $$('.ptabs a', m).forEach(a => { a.classList.toggle('on', a.dataset.ptab === k); a.setAttribute('aria-current', a.dataset.ptab === k ? 'page' : 'false'); });
    const box = $('#pt'); if (!box) return;
    if (cache.has(k)) { box.innerHTML = cache.get(k); return; }
    box.innerHTML = '<div class="card empty dim">Loading…</div>';
    const html = await tabHtml(k, p, d).catch(er => empty('flag', esc(er.message)));
    if (state.ptab?.handle === p.handle && $$('.ptabs a.on', m)[0]?.dataset.ptab === k) { box.innerHTML = html; cache.set(k, html); }
  };
  state.ptab = { handle: p.handle, load, tabs: TABS.map(t => t[0]), clear: () => cache.clear() };
  await load(tab);
}
const bannerStyle = bp => 'object-position:' + bp.x + '% ' + bp.y + '%;transform:scale(' + bp.z + ');transform-origin:' + bp.x + '% ' + bp.y + '%';
async function tabHtml(tab, p, d) {
  if (!d.canSee) return empty('lock', 'This profile is private', '<p>Tap in and wait for approval to see their posts.</p>');
  const bz = p.biz || {};
  if (tab === 'posts' || tab === 'videos' || tab === 'reposts') {
    const x = await api('/api/lc/u/' + p.handle + '/posts?tab=' + tab);
    if (tab === 'reposts') return x.posts.map(q => postCard(q)).join('') || empty('loop', 'No reposts yet', d.isMe ? '<p>Tap Loop it on any post to share it here.</p>' : '');
    const media = x.posts.filter(q => q.media.length && !q.repostOf), rest = x.posts.filter(q => !q.media.length || q.repostOf);
    return (media.length ? '<div class="grid3" style="margin-bottom:16px">' + media.map(tile).join('') + '</div>' : '') + rest.map(q => postCard(q)).join('') || empty(tab === 'videos' ? 'video' : 'grid', tab === 'videos' ? 'No videos yet' : 'No posts yet', tab === 'videos' && d.isMe ? '<p>Upload a video, or post a YouTube or Vimeo link, and it shows here.</p>' : '');
  }
  if (tab === 'music') {
    const x = await api('/api/lc/u/' + p.handle + '/posts?tab=music');
    return (x.posts?.length ? x.posts.map(q => postCard(q)).join('') : '') + (d.isMe ? '<button class="btn" data-act="new-playlist" style="margin-bottom:12px">' + icon('plus') + 'New playlist</button>' : '') + (x.playlists.map(pl => '<section class="card"><h2 class="card-h">' + icon('music') + esc(pl.title) + (d.isMe ? '<button class="ib" style="margin-left:auto" data-act="rm-playlist" data-id="' + pl.id + '" aria-label="Delete playlist">' + icon('trash') + '</button>' : '') + '</h2><div class="list">' + pl.items.map((it, i) => '<div class="li"><span class="dim" style="width:20px">' + (i + 1) + '</span><span class="grow"><b>' + esc(it.title) + '</b><small class="dim" style="display:block">' + esc(it.artist || '') + '</small></span>' + (it.url ? (parseEmbed(it.url) ? '<button class="ib" data-act="play-in" data-u="' + esc(it.url) + '" aria-label="Play">' + icon('play') + '</button>' : '<a class="ib" href="' + esc(it.url) + '" target="_blank" rel="noopener nofollow" aria-label="Open">' + icon('play') + '</a>') : '') + '</div>').join('') + '</div></section>').join('') || (x.posts?.length ? '' : empty('music', 'No music yet', d.isMe ? '<p>Share a YouTube, Spotify, Apple Music or SoundCloud link in a post, or upload a song, and it plays right here.</p>' : '')));
  }
  if (tab === 'links') return '<section class="card"><div class="list">' + (p.links.map(l => '<a class="li" href="' + esc(l.url) + '" target="_blank" rel="noopener nofollow ugc">' + icon('link') + '<span class="grow"><b>' + esc(l.label || l.url) + '</b><small class="dim" style="display:block">' + esc(l.url.replace(/^https:\/\//, '')) + '</small></span></a>').join('') || '<p class="dim">No links yet.</p>') + '</div></section>';
  if (tab === 'storefront') {
    const x = await api('/api/lc/u/' + p.handle + '/products');
    return (d.isMe ? '<a class="btn" href="' + B + '/pro?tab=store" style="margin-bottom:12px">' + icon('plus') + 'Manage shop</a>' : '') + (x.products.length ? '<div class="pgrid">' + x.products.map(prodCard).join('') + '</div>' : empty('store', 'No products yet'));
  }
  if (tab === 'classes') { const x = await api('/api/lc/u/' + p.handle + '/classes'); return x.classes.length ? '<div class="cgrid">' + x.classes.map(classCard).join('') + '</div>' : empty('cap', 'No classes yet'); }
  if (tab === 'reviews') {
    const x = await api('/api/lc/u/' + p.handle + '/products'); const reviewed = x.products.filter(q => q.reviews.count);
    return '<section class="card"><h2 class="card-h">' + icon('star') + 'Reviews ' + (d.reviews.count ? stars(d.reviews.avg) + ' <span class="dim">' + d.reviews.avg + ' from ' + d.reviews.count + '</span>' : '') + '</h2><div class="list">' + (reviewed.map(q => '<a class="li" href="' + B + '/product/' + q.id + '">' + (q.image ? '<img class="av" style="border-radius:10px" src="' + esc(q.image) + '" alt="">' : '') + '<span class="grow"><b>' + esc(q.name) + '</b><small class="dim" style="display:block">' + stars(q.reviews.avg) + ' ' + q.reviews.count + ' review' + (q.reviews.count === 1 ? '' : 's') + '</small></span></a>').join('') || '<p class="dim">No reviews yet.</p>') + '</div></section>';
  }
  if (tab === 'about') {
    const rowsA = [['store', 'Category', bz.category], ['cal', 'Hours', bz.hours], ['pin', 'Area', bz.area || p.location], ['globe', 'Website', bz.website && '<a class="tag" href="' + esc(bz.website) + '" target="_blank" rel="noopener nofollow">' + esc(bz.website.replace(/^https:\/\//, '')) + '</a>'], ['cal', 'Book', bz.booking && '<a class="tag" href="' + esc(bz.booking) + '" target="_blank" rel="noopener nofollow">Book an appointment</a>']].filter(x => x[2]);
    return '<section class="card"><div class="list">' + rowsA.map(([i, l, v]) => '<div class="li">' + icon(i) + '<span class="grow"><small class="dim">' + l + '</small><br>' + (l === 'Website' || l === 'Book' ? v : esc(v)) + '</span></div>').join('') + (bz.about ? '<p style="white-space:pre-wrap">' + esc(bz.about) + '</p>' : '') + '</div>' + (!rowsA.length && !bz.about ? '<p class="dim">No details yet.' + (d.isMe ? ' Add your website, booking link and about in Edit Profile.' : '') + '</p>' : '') + '</section>';
  }
  return '';
}

// ---------- classes ----------
export async function classes(m, { embedded } = {}) {
  const d = await api('/api/lc/classes');
  m.innerHTML = (embedded ? '' : head('Classes &amp; Learning', state.me && state.me.type !== 'personal' ? '<a class="btn" href="' + B + '/pro?tab=classes">' + icon('plus') + 'Teach a class</a>' : '')) +
    '<p class="banner-note">' + icon('cap') + 'Free classes are live. Live lessons, replays and paid classes are coming soon.</p>' +
    (d.classes.length ? '<div class="cgrid">' + d.classes.map(classCard).join('') + '</div>' : empty('cap', 'No classes yet'));
}
export async function classPage(m, id, active) {
  const d = await api('/api/lc/classes/' + id), c = d.class;
  const cur = d.lessons.find(l => l.id === active) || d.lessons[0];
  const done = d.lessons.filter(l => l.done).length;
  const vid = l => { if (!l?.video) return c.cover ? '<img src="' + esc(c.cover) + '" alt="">' : '<span>' + icon('play') + '</span>'; const y = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/.exec(l.video), v = /vimeo\.com\/(\d+)/.exec(l.video); if (y) return '<iframe src="https://www.youtube-nocookie.com/embed/' + y[1] + '" title="' + esc(l.title) + '" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe>'; if (v) return '<iframe src="https://player.vimeo.com/video/' + v[1] + '" title="' + esc(l.title) + '" allowfullscreen></iframe>'; if (/\.(mp4|webm|mov)(\?|$)/i.test(l.video) || l.video.startsWith('/api/lc/media/')) return '<video src="' + esc(l.video) + '" controls playsinline></video>'; return '<a class="btn" href="' + esc(l.video) + '" target="_blank" rel="noopener nofollow">' + icon('play') + 'Open lesson video</a>'; };
  m.innerHTML = '<section class="card gold"><h2 class="card-h" style="font-size:1.3rem">' + icon('cap') + 'Loop Crew Classroom</h2><div class="classroom"><div><div class="vid">' + ((d.enrolled || d.mine) ? vid(cur) : (c.cover ? '<img src="' + esc(c.cover) + '" alt="">' : icon('lock'))) + '</div>' +
    '<h1 style="margin:12px 0 4px;font-size:1.4rem">' + esc(c.title) + ' ' + (c.demo ? '<span class="pill demo">Demo</span>' : '') + '</h1><a class="who" href="' + prof(c.teacher) + '">' + avatar(c.teacher, 'xs') + '<span class="t">' + nameLine(c.teacher, { pills: false }) + '</span></a><p class="muted" style="white-space:pre-wrap">' + esc(c.about) + '</p>' +
    (cur?.notes && (d.enrolled || d.mine) ? '<div class="card" style="background:var(--bg2)"><b>' + esc(cur.title) + '</b><p class="muted" style="white-space:pre-wrap;margin:6px 0 0">' + esc(cur.notes) + '</p></div>' : '') + '</div>' +
    '<div><b>' + esc(c.title.split(':')[0]) + '</b><div class="dim" style="margin-bottom:10px">Class modules (' + d.lessons.length + ')' + (d.enrolled ? ' · ' + done + '/' + d.lessons.length + ' done' : '') + '</div><div class="lessons">' +
    d.lessons.map((l, i) => '<button type="button" class="' + (l.id === cur?.id ? 'on' : '') + '" data-act="lesson" data-c="' + c.id + '" data-id="' + l.id + '">' + (d.enrolled ? '<span class="ck' + (l.done ? ' done' : '') + '" data-act="lesson-done" data-c="' + c.id + '" data-id="' + l.id + '" role="checkbox" aria-checked="' + l.done + '" aria-label="Mark done" tabindex="0">' + (l.done ? icon('check') : '') + '</span>' : '<span class="dim">' + (i + 1) + '.</span>') + esc(l.title) + '<span class="tm">' + (l.minutes ? l.minutes + ' min' : '') + '</span></button>').join('') + (d.lessons.length ? '' : '<p class="dim">No lessons yet.</p>') + '</div>' +
    (d.mine ? '<button class="btn ghost block" style="margin-top:12px" data-act="add-lesson" data-c="' + c.id + '">' + icon('plus') + 'Add a lesson</button>' : !state.me ? '<a class="btn block" style="margin-top:12px" href="' + B + '/welcome">Sign in to enroll</a>' : !d.enrolled ? '<button class="btn block" style="margin-top:12px" data-act="enroll" data-c="' + c.id + '">Enroll free</button>' : '') +
    (d.completedAt ? '<div class="cert" style="margin-top:12px">' + icon('cert') + '<div><b>Certificate earned</b><div class="dim">Shown on your profile</div></div></div>' : d.enrolled ? '<p class="dim" style="margin-top:12px">' + icon('cert') + ' Finish every lesson to earn your certificate.</p>' : '') + '</div></div></section>';
}

// ---------- saved ----------
export async function saved(m) {
  const d = await api('/api/lc/saved');
  m.innerHTML = head('Saved &amp; Liked') + (d.products.length ? '<section class="card"><h2 class="card-h">' + icon('heart') + 'Wishlist</h2><div class="pgrid">' + d.products.map(prodCard).join('') + '</div></section>' : '') + (d.posts.map(p => postCard(p)).join('') || empty('save', 'Nothing saved yet', '<p>Tap the bookmark on any post to keep it here.</p>'));
}

// ---------- creator & business tools ----------
export async function pro(m) {
  const me = state.me;
  if (me.type === 'personal') { m.innerHTML = head('Creator &amp; business tools') + empty('tools', 'Switch your profile type to unlock these', '<p>Creator and business profiles get Post Roulette, analytics, a storefront, classes and collabs. Everything you’ve posted stays.</p><a class="btn sm" href="' + B + '/settings#type">Switch profile type</a>'); return; }
  const tab = qp('tab') || 'roulette';
  const d = await api('/api/lc/pro'), a = d.analytics;
  m.innerHTML = head('Creator &amp; business tools') + '<div class="tabs">' + [['roulette', 'Post Roulette'], ['stats', 'Analytics'], ['store', 'Storefront'], ['classes', 'Classes'], ['collabs', 'Collabs'], ['software', 'Business software']].map(([k, l]) => '<a href="' + B + '/pro?tab=' + k + '" class="' + (tab === k ? 'on' : '') + '">' + l + '</a>').join('') + '</div><div id="pr"></div>';
  const box = $('#pr');
  if (tab === 'stats') {
    const days = []; const t0 = Math.floor(Date.now() / 86400000); for (let i = 29; i >= 0; i--) { const day = t0 - i; days.push((a.viewsByDay.find(v => v.day === day) || {}).n || 0); }
    const mx = Math.max(1, ...days), pts = days.map((v, i) => [i * (300 / 29), 80 - v / mx * 70]);
    box.innerHTML = '<div class="tiles">' + [['Followers', a.followers], ['New (30 days)', a.newFollowers30], ['Profile views (7d)', a.views7], ['Profile views (30d)', a.views30], ['Posts', a.posts], ['Likes', a.likes], ['Comments', a.comments], ['Loops', a.loops], ['Saves', a.saves], ['Wishlisted', a.wishlisted], ['Students', a.students]].map(([l, v]) => '<div class="tilestat"><b>' + v + '</b><small>' + l + '</small></div>').join('') + '</div>' +
      '<section class="card"><h2 class="card-h">' + icon('chart') + 'Profile views, last 30 days</h2><svg class="spark" viewBox="0 0 300 84" preserveAspectRatio="none" role="img" aria-label="Profile views over 30 days"><path class="a" d="M0 84 ' + pts.map(p => 'L' + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ') + ' L300 84Z"/><path class="l" d="M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L') + '"/></svg></section>' +
      '<section class="card"><h2 class="card-h">' + icon('sparkle') + 'Top posts</h2>' + (a.top.map(p => '<a class="li" href="' + B + '/post/' + p.id + '"><span class="grow">' + esc((p.body || 'Post').slice(0, 80)) + '</span><span class="dim">' + p.counts.likes + ' likes · ' + p.counts.comments + ' comments · ' + p.counts.loops + ' loops</span></a>').join('') || '<p class="dim">Post something to see what lands.</p>') + '</section>';
  } else if (tab === 'roulette') {
    box.innerHTML = '<div id="prw"></div>' + '<section class="card gold"><h2 class="card-h">' + icon('sparkle') + 'Post Roulette</h2><p class="muted" style="margin-top:0">Create, save drafts and templates, schedule posts and publish when you’re ready.</p><div class="row wrap"><button class="btn" data-act="compose">' + icon('plus') + 'New post</button><button class="btn ghost" data-act="new-template">' + icon('file') + 'New template</button></div></section>' +
      '<section class="card"><h2 class="card-h">' + icon('cal') + 'Scheduled</h2>' + (d.scheduled.map(p => '<div class="li"><span class="grow">' + esc((p.body || 'Post').slice(0, 90)) + '<small class="dim" style="display:block">Publishes ' + new Date(p.at * 1000).toLocaleString() + '</small></span><button class="btn sm ghost" data-act="edit-post" data-id="' + p.id + '">Edit</button><button class="btn sm" data-act="publish-now" data-id="' + p.id + '">Post now</button></div>').join('') || '<p class="dim">Nothing scheduled.</p>') + '</section>' +
      '<section class="card"><h2 class="card-h">' + icon('edit') + 'Drafts</h2>' + (d.drafts.map(p => '<div class="li"><span class="grow">' + esc((p.body || 'Draft').slice(0, 90)) + '<small class="dim" style="display:block">Saved ' + ago(p.at) + '</small></span><button class="btn sm ghost" data-act="edit-post" data-id="' + p.id + '">Edit</button><button class="btn sm" data-act="publish-now" data-id="' + p.id + '">Publish</button><button class="ib" data-act="del-post" data-id="' + p.id + '" aria-label="Delete">' + icon('trash') + '</button></div>').join('') || '<p class="dim">No drafts.</p>') + '</section>' +
      '<section class="card"><h2 class="card-h">' + icon('file') + 'Templates</h2>' + (d.templates.map(t => '<div class="li"><span class="grow"><b>' + esc(t.title) + '</b><small class="dim" style="display:block">' + esc(t.body.slice(0, 90)) + '</small></span><button class="ib" data-act="rm-template" data-id="' + t.id + '" aria-label="Delete template">' + icon('trash') + '</button></div>').join('') || '<p class="dim">Save captions you reuse, like new drops or weekly specials.</p>') + '</section>';
    roulette($('#prw'));
  } else if (tab === 'store') {
    const x = await api('/api/lc/u/' + me.handle + '/products');
    box.innerHTML = '<section class="card"><h2 class="card-h">' + icon('store') + 'Your storefront<button class="btn sm" style="margin-left:auto" data-act="new-product">' + icon('plus') + 'Add product</button></h2><p class="dim">Buyers check out on your own site or store link. Loop Crew checkout comes later.</p><div class="list">' + (x.products.map(p => '<div class="li">' + (p.image ? '<img class="av" style="border-radius:10px" src="' + esc(p.image) + '" alt="">' : '<span class="av">' + icon('bag2') + '</span>') + '<span class="grow"><b>' + esc(p.name) + '</b><small class="dim" style="display:block">' + money(p.price) + ' · ' + esc(p.category) + (p.url ? '' : ' · No buy link yet') + '</small></span><button class="btn sm ghost" data-act="edit-product" data-id="' + p.id + '">Edit</button><button class="ib" data-act="rm-product" data-id="' + p.id + '" aria-label="Delete">' + icon('trash') + '</button></div>').join('') || '<p class="dim">No products yet.</p>') + '</div></section>';
  } else if (tab === 'classes') {
    const x = await api('/api/lc/u/' + me.handle + '/classes');
    box.innerHTML = '<section class="card"><h2 class="card-h">' + icon('cap') + 'Your classes<button class="btn sm" style="margin-left:auto" data-act="new-class">' + icon('plus') + 'New class</button></h2>' + (x.classes.length ? '<div class="cgrid">' + x.classes.map(classCard).join('') + '</div>' : '<p class="dim">Teach what you know: tutorials, step-by-step lessons and how-tos.</p>') + '</section><p class="banner-note">' + icon('sparkle') + 'Coming soon: live lessons, replays, paid classes and classroom communities.</p>';
  } else if (tab === 'collabs') {
    box.innerHTML = '<section class="card"><h2 class="card-h">' + icon('layers') + 'Collabs</h2><p class="dim">Invite creators and businesses from their profile. Accepting opens a project chat for you both.</p><div class="list">' + (d.collabs.map(c => personRow(c.with, c.incoming && c.status === 'pending' ? '<div class="row"><button class="btn sm" data-act="collab-ans" data-a="accept" data-id="' + c.id + '">Accept</button><button class="btn sm ghost" data-act="collab-ans" data-a="decline" data-id="' + c.id + '">Decline</button></div>' : '<span class="pill">' + (c.status === 'accepted' ? 'Working together' : 'Invite sent') + '</span>') + (c.note ? '<p class="dim" style="margin:0 0 8px 46px">' + esc(c.note) + '</p>' : '')).join('') || '<p class="dim">No collabs yet.</p>') + '</div></section>' +
      '<p class="banner-note">' + icon('layers') + 'Workflow project spaces with files, versions and approvals connect here once you link SiteStyles tools. Coming soon.</p>';
  } else if (tab === 'software') {
    box.innerHTML = '<section class="card gold"><h2 class="card-h">' + icon('crown') + 'Tools &amp; software for your business</h2><p class="muted" style="margin-top:0">Loop Crew is a SiteStyles community. Business software is sold separately and is optional.</p><div style="display:flex;flex-direction:column;gap:10px">' +
      [['sparkle', 'Post Roulette', 'Create, schedule and publish posts. Built into Loop Crew.', '<span class="pill">Included</span>'], ['layers', 'Workflow', 'Project spaces, files, version history and approvals for collabs.', '<span class="pill soon">Coming soon</span>'], ['chat', 'Tap In', 'Professional chats, calls and meetings, kept separate from personal messages.', '<span class="pill soon">Coming soon</span>'], ['globe', 'Websites &amp; more', 'Websites, online ordering, booking and more from SiteStyles.', '<a class="btn sm line" href="https://sitestyles.net/tools" target="_blank" rel="noopener">See SiteStyles</a>']].map(([i, t, s, b]) => '<div class="tool-row"><span class="ti">' + icon(i) + '</span><span class="grow"><b>' + t + '</b><small class="dim" style="display:block">' + s + '</small></span>' + b + '</div>').join('') +
      '</div></section><section class="card"><h2 class="card-h">' + icon('link') + 'Connect my business tools</h2><p class="dim">Optional. Links your SiteStyles account so your tools can talk to Loop Crew. Loop Crew never shows your SiteStyles Headquarters information.</p>' + (d.sitestyles.linked ? '<div class="row"><span class="pill">Connected</span><button class="btn sm ghost" data-act="ss-unlink">Disconnect</button></div>' : '<button class="btn sm line" data-act="ss-link">Connect SiteStyles</button>') + '</section>';
  }
}

// ---------- settings ----------
import { settings } from './lc-settings.js';
export { settings };

// ---------- safety review (owner) ----------
export async function admin(m) {
  const d = await api('/api/lc/admin');
  m.innerHTML = head('Safety review') + '<section class="card"><h2 class="card-h">' + icon('lock') + 'Testers</h2><p class="dim" style="margin-top:0">While Loop Crew is private, only you and these emails can sign in.</p><form class="row" data-tester><input class="inp" name="e" type="email" placeholder="tester@email.com" aria-label="Tester email"><button class="btn">Add</button></form><div class="list" style="margin-top:8px">' + (d.testers.map(e => '<div class="li"><span class="grow">' + esc(e) + '</span><button class="btn sm ghost" data-act="rm-tester" data-e="' + esc(e) + '">Remove</button></div>').join('') || '<p class="dim">No testers yet.</p>') + '</div></section>' + '<div class="tiles"><div class="tilestat"><b>' + d.stats.members + '</b><small>Real members</small></div><div class="tilestat"><b>' + d.stats.posts + '</b><small>Real posts</small></div><div class="tilestat"><b>' + d.stats.communities + '</b><small>Real communities</small></div><div class="tilestat"><b>' + (d.open ? 'Open' : 'Private') + '</b><small>Loop Crew access</small></div></div>' +
    '<p class="banner-note">' + icon('shield') + 'Reports land here. Three separate reports hide a post until you review it. Automatic AI screening and image safety matching are planned before public launch.</p>' +
    '<section class="card"><h2 class="card-h">' + icon('flag') + 'Open reports</h2><div class="list">' + (d.reports.map(r => '<div class="li" style="align-items:flex-start"><span class="grow"><span class="pill">' + esc(r.target_type) + '</span> <b>' + r.n + ' report' + (r.n === 1 ? '' : 's') + '</b> · ' + esc(r.reasons) + '<p style="margin:4px 0 0">' + esc(r.summary) + '</p></span><div class="row">' + (r.target_type === 'post' ? '<a class="btn sm ghost" href="' + B + '/post/' + esc(r.target_id) + '">View</a>' : '') + '<button class="btn sm ghost" data-act="adm" data-a="dismiss" data-t="' + esc(r.target_type) + '" data-id="' + esc(r.target_id) + '">Dismiss</button>' + (r.target_type !== 'convo' ? '<button class="btn sm" data-act="adm" data-a="remove" data-t="' + esc(r.target_type) + '" data-id="' + esc(r.target_id) + '">' + (r.target_type === 'user' ? 'Suspend' : 'Remove') + '</button>' : '') + '</div></div>').join('') || '<p class="dim">No open reports.</p>') + '</div></section>';
}

// ---------- legal (drafts) ----------
document.addEventListener('submit', async e => { const f = e.target.closest('[data-tester]'); if (!f) return; e.preventDefault(); try { await api('/api/lc/admin/testers', { method: 'POST', body: { email: f.e.value } }); toast('Tester added. They can sign in with that email.'); go(location.pathname, { replace: true }); } catch (er) { fail(er); } });
export function legal(m, which) {
  const T = {
    terms: ['Terms of Service', [['Draft', 'These terms are a plain-language draft for private testing and will be reviewed before Loop Crew opens to the public.'], ['Who can join', 'You must be at least 13. Members under 18 get extra privacy protections: private profiles, limited messaging and no sensitive content.'], ['Your content', 'You own what you post. You give Loop Crew permission to show it to the audience you choose. Don’t post things you don’t have the right to share.'], ['Be decent', 'No harassment, hate, threats, scams, spam, sexual content involving minors, or content that encourages self-harm. We remove content and suspend accounts that break these rules.'], ['Shopping', 'Products are sold by the members who list them. For now checkout happens on the seller’s own site, and the seller is responsible for the sale. Affiliate links are labeled.'], ['Demo content', 'Profiles, posts and communities marked Demo or Example are samples made by Loop Crew to show what’s possible. They are not real members.'], ['Ending your account', 'You can delete your account any time from Settings.']]],
    privacy: ['Privacy Policy', [['Draft', 'This is a plain-language draft for private testing and will be reviewed before public launch.'], ['What we collect', 'Your email for sign-in, your profile details, what you post, who you connect with, and messages you send. We record your birth year only to apply age protections; it’s never shown.'], ['What we never do', 'We don’t sell your personal information. There is no Facebook or Meta sign-in or tracking. Loop Crew never shows information from SiteStyles business Headquarters on public profiles.'], ['Messages', 'Messages are encrypted in transit and stored securely. Locked messages are sealed on your device for each person and are deleted from our servers when they’re opened.'], ['Your choices', 'Make your profile private, limit who can message you, mute topics, block people, turn off notifications, and delete your account with everything you posted.'], ['Ads', 'Loop Crew doesn’t run ads yet. If that changes, this policy will be updated first.']]],
    safety: ['Safety on Loop Crew', [['Report anything', 'Every post, comment, profile, product and conversation has a Report option. Reports are private.'], ['Block', 'Blocking hides you from each other everywhere: posts, profiles, messages and suggestions.'], ['Teens', 'Teen accounts start private, only get messages from people they approve, and never see sensitive content. Adults aren’t suggested to teens.'], ['Sensitive content', 'Posts marked sensitive are blurred until you tap to view.'], ['Spam limits', 'Posting, following, messaging and reporting have limits to slow down spam.']]],
  }[which];
  m.innerHTML = '<article class="card legal"><h1>' + T[0] + '</h1>' + T[1].map(([h, p]) => '<h2>' + h + '</h2><p>' + p + '</p>').join('') + '</article>';
}

// ---------- actions for these pages ----------
export async function act(a, t, e) {
  const me = state.me;
  if (a === 'wish') { if (needSignIn()) return true; const d = await api('/api/lc/products/' + t.dataset.id + '/wish', { method: 'POST' }); t.classList.toggle('on', d.wished); t.setAttribute('aria-pressed', d.wished); toast(d.wished ? 'Saved to your wishlist.' : 'Removed from wishlist.'); if (t.classList.contains('btn')) t.lastChild.textContent = d.wished ? 'In wishlist' : 'Save to wishlist'; return true; }
  if (a === 'dm') { if (needSignIn()) return true; try { const d = await api('/api/lc/messages', { method: 'POST', body: { to: [t.dataset.h] } }); go(B + '/messages/' + d.id); } catch (er) { fail(er); } return true; }
  if (a === 'new-dm') { newDm(); return true; }
  if (a === 'dm-attach') { const [f] = await pickFile('image/*,application/pdf,application/zip,text/plain,video/mp4,video/webm'); if (f) { toast('Sending…'); await sendFile(f, f.name, f.type); } return true; }
  if (a === 'dm-voice') { voice(t); return true; }
  if (a === 'dm-lock') { lockOn = !lockOn; t.classList.toggle('on', lockOn); t.setAttribute('aria-pressed', lockOn); const ta = $('[data-dmform] textarea'); if (ta) ta.placeholder = lockOn ? 'Locked message…' : 'Message…'; toast(lockOn ? 'Locked messages are sealed on this device and vanish after they’re read.' : 'Lock off.'); return true; }
  if (a === 'thread-menu') { $$('.menu').forEach(x => x.remove()); const mm = document.createElement('div'); mm.className = 'menu'; const c = thread.convo; mm.innerHTML = (c.kind === 'dm' ? '<a href="' + prof(c.people[0]) + '">' + icon('user') + 'View profile</a>' : '<button data-act="leave-convo">' + icon('logout') + 'Leave group</button>') + '<button data-act="report" data-type="convo" data-id="' + thread.id + '">' + icon('flag') + 'Report conversation</button>' + (c.kind === 'dm' ? '<button class="danger" data-act="block" data-h="' + esc(c.people[0]?.handle) + '">' + icon('block') + 'Block</button>' : ''); t.parentElement.append(mm); return true; }
  if (a === 'leave-convo') { if (!confirm('Leave this group?')) return true; await api('/api/lc/messages/' + thread.id + '/leave', { method: 'POST' }); go(B + '/messages'); return true; }
  if (a === 'new-comm') {
    if (needSignIn()) return true;
    const s = sheet('<h2>Start a community' + closeX + '</h2><label class="f">Name<input class="inp" name="n" maxlength="60"></label><label class="f">About<textarea class="inp" name="a" maxlength="600"></textarea></label><label class="f">Topic<select class="inp" name="t">' + (state.cfg.topics || []).map(x => '<option>' + esc(x) + '</option>').join('') + '</select></label><label class="f">Rules<small>Optional</small><textarea class="inp" name="r" maxlength="1200"></textarea></label><label class="check"><input type="checkbox" name="p"><span>Private: members must be approved, and only members see posts</span></label><button class="btn" data-go>Create</button>', { label: 'Start a community' });
    s.querySelector('[data-go]').onclick = async () => { try { const d = await api('/api/lc/communities', { method: 'POST', body: { name: s.querySelector('[name=n]').value, about: s.querySelector('[name=a]').value, topic: s.querySelector('[name=t]').value, rules: s.querySelector('[name=r]').value, privacy: s.querySelector('[name=p]').checked ? 'private' : 'public' } }); s.remove(); go(B + '/c/' + d.slug); } catch (er) { fail(er); } };
    return true;
  }
  if (a === 'join' || a === 'leave') { if (needSignIn()) return true; const d = await api('/api/lc/c/' + t.dataset.s + '/' + a, { method: 'POST' }); toast(a === 'leave' ? 'You left.' : d.role === 'pending' ? 'Request sent.' : 'Welcome in!'); go(location.pathname, { replace: true }); return true; }
  if (a === 'comm-approve') { await api('/api/lc/c/' + t.dataset.s + '/members', { method: 'POST', body: { handle: t.dataset.h, action: 'approve' } }); t.closest('.li').remove(); toast('Approved.'); return true; }
  if (a === 'comm-post') { composer({ community: t.dataset.s }); return true; }
  if (a === 't10') { await api('/api/lc/top10/respond', { method: 'POST', body: { handle: t.dataset.h, action: t.dataset.a } }); toast(t.dataset.a === 'merge' ? 'Top 10s merged.' : t.dataset.a === 'approve' ? 'Approved.' : 'Declined.'); t.closest('.li').remove(); return true; }
  if (a === 'fr') { await api('/api/lc/follows/respond', { method: 'POST', body: { handle: t.dataset.h, action: t.dataset.a } }); t.closest('.li').remove(); return true; }
  if (a === 'top10-rm') { await api('/api/lc/u/' + t.dataset.h + '/top10', { method: 'DELETE' }); t.closest('.li').remove(); return true; }
  if (a === 'unblock') { await api('/api/lc/u/' + t.dataset.h + '/block', { method: 'POST' }); t.closest('.li').remove(); toast('Unblocked.'); return true; }
  if (a === 'tapin-prof') { const d = await api('/api/lc/u/' + t.dataset.h + '/tapin', { method: 'POST' }); toast(d.follow === 'active' ? 'You tapped in.' : d.follow === 'pending' ? 'Request sent.' : 'Untapped.'); go(location.pathname, { replace: true }); return true; }
  if (a === 'prof-menu') {
    $$('.menu').forEach(x => x.remove()); const mm = document.createElement('div'); mm.className = 'menu'; const h = esc(t.dataset.h);
    mm.innerHTML = (t.dataset.t10 ? '<button data-act="top10-rm-prof" data-h="' + h + '">' + icon('x') + 'Remove from my Top 10</button>' : '<button data-act="top10-add" data-h="' + h + '">' + icon('crown') + 'Add to my Top 10</button>') + '<button data-act="copy-prof" data-h="' + h + '">' + icon('link') + 'Copy profile link</button><button data-act="report" data-type="user" data-id="' + h + '">' + icon('flag') + 'Report</button><button class="danger" data-act="block" data-h="' + h + '">' + icon('block') + (t.dataset.blocked === '1' ? 'Unblock' : 'Block') + '</button>';
    t.parentElement.append(mm); return true;
  }
  if (a === 'top10-add') { $$('.menu').forEach(x => x.remove()); await api('/api/lc/u/' + t.dataset.h + '/top10', { method: 'POST' }); toast('Request sent. They can approve or merge Top 10s.'); return true; }
  if (a === 'top10-rm-prof') { $$('.menu').forEach(x => x.remove()); await api('/api/lc/u/' + t.dataset.h + '/top10', { method: 'DELETE' }); toast('Removed.'); go(location.pathname, { replace: true }); return true; }
  if (a === 'copy-prof') { $$('.menu').forEach(x => x.remove()); try { await navigator.clipboard.writeText(location.origin + B + '/@' + t.dataset.h); toast('Link copied.'); } catch {} return true; }
  if (a === 'collab') { const s = sheet('<h2>' + icon('layers') + ' Invite to collab' + closeX + '</h2><textarea class="inp" name="n" maxlength="400" placeholder="What do you want to work on together?"></textarea><button class="btn" data-go>Send invite</button>', { label: 'Collab invite' }); s.querySelector('[data-go]').onclick = async () => { try { await api('/api/lc/u/' + t.dataset.h + '/collab', { method: 'POST', body: { note: s.querySelector('[name=n]').value } }); s.remove(); toast('Invite sent.'); } catch (er) { fail(er); } }; return true; }
  if (a === 'collab-ans') { const d = await api('/api/lc/pro/collabs/' + t.dataset.id, { method: 'POST', body: { action: t.dataset.a } }); if (d.convo) go(B + '/messages/' + d.convo); else go(location.pathname + location.search, { replace: true }); return true; }
  if (a === 'mood-sheet') { moodSheet(); return true; }
  if (a === 'adjust-banner') { bannerAdjust(t); return true; }
  if (a === 'up-avatar' || a === 'up-banner') { const [f] = await pickFile('image/jpeg,image/png,image/webp,image/gif'); if (!f) return true; toast('Uploading…'); const u = await uploadFile(f); await api('/api/lc/me', { method: 'PATCH', body: a === 'up-avatar' ? { avatar: u.key } : { banner: u.key, bannerPos: { x: 50, y: 50, z: 1 } } }); if (a === 'up-banner' && state.me) state.me.bannerPos = { x: 50, y: 50, z: 1 }; toast('Updated.'); go(location.pathname, { replace: true }); return true; }
  if (a === 'new-loop') { composer({ loop: true }); return true; }
  if (a === 'play-in') { const e = parseEmbed(t.dataset.u); sheet('<h2>' + icon('music') + ' Now playing' + closeX + '</h2>' + embedHtml(e, { big: true }), { label: 'Player' }); return true; }
  if (a === 'new-playlist') {
    const s = sheet('<h2>' + icon('music') + ' New playlist' + closeX + '</h2><label class="f">Name<input class="inp" name="t" maxlength="80"></label><div data-items style="display:flex;flex-direction:column;gap:8px">' + [0, 1, 2].map(() => '<div class="row"><input class="inp" data-it placeholder="Song" maxlength="100"><input class="inp" data-ar placeholder="Artist" maxlength="80"><input class="inp" data-u placeholder="https:// link (optional)"></div>').join('') + '</div><button type="button" class="btn sm ghost" data-more>Add song</button><button class="btn" data-go>Save playlist</button>', { label: 'New playlist' });
    s.querySelector('[data-more]').onclick = () => s.querySelector('[data-items]').insertAdjacentHTML('beforeend', '<div class="row"><input class="inp" data-it placeholder="Song" maxlength="100"><input class="inp" data-ar placeholder="Artist" maxlength="80"><input class="inp" data-u placeholder="https:// link (optional)"></div>');
    s.querySelector('[data-go]').onclick = async () => { try { await api('/api/lc/playlists', { method: 'POST', body: { title: s.querySelector('[name=t]').value, items: $$('[data-items] .row', s).map(r => ({ title: r.querySelector('[data-it]').value, artist: r.querySelector('[data-ar]').value, url: r.querySelector('[data-u]').value })) } }); s.remove(); go(location.pathname, { replace: true }); } catch (er) { fail(er); } };
    return true;
  }
  if (a === 'rm-playlist') { if (!confirm('Delete this playlist?')) return true; await api('/api/lc/playlists/' + t.dataset.id, { method: 'DELETE' }); go(location.pathname, { replace: true }); return true; }
  if (a === 'lesson') { classPage($('#main'), t.dataset.c, t.dataset.id); return true; }
  if (a === 'lesson-done') { await api('/api/lc/classes/' + t.dataset.c + '/lessons/' + t.dataset.id + '/done', { method: 'POST' }).then(d => { if (d.certificate) toast('Class complete! Your certificate is on your profile.'); }); classPage($('#main'), t.dataset.c, t.dataset.id); return true; }
  if (a === 'enroll') { await api('/api/lc/classes/' + t.dataset.c + '/enroll', { method: 'POST' }); toast('You’re enrolled.'); classPage($('#main'), t.dataset.c); return true; }
  if (a === 'add-lesson' || a === 'new-class') {
    const isClass = a === 'new-class';
    const s = sheet('<h2>' + (isClass ? 'New class' : 'Add a lesson') + closeX + '</h2><label class="f">Title<input class="inp" name="t" maxlength="100"></label>' + (isClass ? '<label class="f">About<textarea class="inp" name="a" maxlength="1500"></textarea></label><button type="button" class="btn sm ghost" data-cover>' + icon('image') + 'Add a cover photo</button>' : '<label class="f">Video<small>YouTube, Vimeo or a video link, or upload one</small><input class="inp" name="v" placeholder="https://"></label><button type="button" class="btn sm ghost" data-upv>' + icon('video') + 'Upload a video</button><label class="f">Minutes<input class="inp" name="m" inputmode="numeric" maxlength="3"></label><label class="f">Notes &amp; materials<textarea class="inp" name="n" maxlength="3000"></textarea></label>') + '<button class="btn" data-go>Save</button>', { label: isClass ? 'New class' : 'Add a lesson' });
    let cover = null, vkey = null;
    s.querySelector('[data-cover]')?.addEventListener('click', async () => { const [f] = await pickFile('image/*'); if (f) { cover = (await uploadFile(f)).key; toast('Cover ready.'); } });
    s.querySelector('[data-upv]')?.addEventListener('click', async () => { const [f] = await pickFile('video/mp4,video/webm,video/quicktime'); if (f) { toast('Uploading video…'); try { vkey = (await uploadFile(f)).key; s.querySelector('[name=v]').value = 'Uploaded video'; toast('Video ready.'); } catch (er) { fail(er); } } });
    s.querySelector('[data-go]').onclick = async () => { try { if (isClass) { const d = await api('/api/lc/classes', { method: 'POST', body: { title: s.querySelector('[name=t]').value, about: s.querySelector('[name=a]').value, cover } }); s.remove(); go(B + '/class/' + d.id); } else { await api('/api/lc/classes/' + t.dataset.c + '/lessons', { method: 'POST', body: { title: s.querySelector('[name=t]').value, video: vkey || s.querySelector('[name=v]').value, minutes: s.querySelector('[name=m]').value, notes: s.querySelector('[name=n]').value } }); s.remove(); classPage($('#main'), t.dataset.c); } } catch (er) { fail(er); } };
    return true;
  }
  if (a === 'new-template') { const s = sheet('<h2>New template' + closeX + '</h2><label class="f">Name<input class="inp" name="t" maxlength="60" placeholder="New drop"></label><label class="f">Text<textarea class="inp" name="b" maxlength="4000"></textarea></label><button class="btn" data-go>Save template</button>', { label: 'New template' }); s.querySelector('[data-go]').onclick = async () => { try { await api('/api/lc/pro/templates', { method: 'POST', body: { title: s.querySelector('[name=t]').value, body: s.querySelector('[name=b]').value } }); s.remove(); go(location.pathname + location.search, { replace: true }); } catch (er) { fail(er); } }; return true; }
  if (a === 'rm-template') { await api('/api/lc/pro/templates/' + t.dataset.id, { method: 'DELETE' }); t.closest('.li').remove(); return true; }
  if (a === 'publish-now') { const { post } = await api('/api/lc/posts/' + t.dataset.id); await api('/api/lc/posts/' + t.dataset.id, { method: 'PATCH', body: { body: post.body, media: post.media.filter(x => x.url.startsWith('/api/lc/media/')).map(x => x.url.split('/').pop()), poll: post.poll ? { options: post.poll.options } : null, products: post.products.map(p => p.id), visibility: post.visibility, sensitive: post.sensitive, status: 'published', publishAt: null } }); toast('Published.'); go(location.pathname + location.search, { replace: true }); return true; }
  if (a === 'new-product' || a === 'edit-product') {
    let p = { name: '', price: null, category: 'Other', about: '', url: '', affiliate: false, image: null };
    if (a === 'edit-product') p = (await api('/api/lc/products/' + t.dataset.id)).product;
    let img = p.image && p.image.startsWith('/api/lc/media/') ? p.image.split('/').pop() : null;
    const s = sheet('<h2>' + (a === 'edit-product' ? 'Edit product' : 'Add a product') + closeX + '</h2><button type="button" class="btn sm ghost" data-img>' + icon('image') + (img ? 'Change photo' : 'Add a photo') + '</button><label class="f">Name<input class="inp" name="n" maxlength="100" value="' + esc(p.name) + '"></label><div class="row"><label class="f grow">Price (USD)<input class="inp" name="p" inputmode="decimal" value="' + (p.price != null ? (p.price / 100).toFixed(2) : '') + '"></label><label class="f grow">Category<select class="inp" name="c">' + (state.cfg.categories || []).map(c => '<option' + (c === p.category ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></label></div>' +
      '<label class="f">Description<textarea class="inp" name="a" maxlength="1500">' + esc(p.about) + '</textarea></label><label class="f">Buy link<small>Your own store or checkout page (https)</small><input class="inp" name="u" value="' + esc(p.url || '') + '" placeholder="https://"></label>' + (me.type === 'creator' ? '<label class="check"><input type="checkbox" name="af"' + (p.affiliate ? ' checked' : '') + '><span>This is an affiliate link (shown to buyers)</span></label>' : '') + '<button class="btn" data-go>Save</button>', { label: 'Product' });
    s.querySelector('[data-img]').onclick = async () => { const [f] = await pickFile('image/jpeg,image/png,image/webp'); if (f) { try { img = (await uploadFile(f)).key; toast('Photo ready.'); } catch (er) { fail(er); } } };
    s.querySelector('[data-go]').onclick = async () => { const body = { name: s.querySelector('[name=n]').value, price: s.querySelector('[name=p]').value, category: s.querySelector('[name=c]').value, about: s.querySelector('[name=a]').value, url: s.querySelector('[name=u]').value, affiliate: !!s.querySelector('[name=af]')?.checked, image: img }; try { await api(a === 'edit-product' ? '/api/lc/products/' + p.id : '/api/lc/products', { method: a === 'edit-product' ? 'PATCH' : 'POST', body }); s.remove(); toast('Saved.'); go(location.pathname + location.search, { replace: true }); } catch (er) { fail(er); } };
    return true;
  }
  if (a === 'rm-product') { if (!confirm('Delete this product?')) return true; await api('/api/lc/products/' + t.dataset.id, { method: 'DELETE' }); t.closest('.li').remove(); return true; }
  if (a === 'ss-link' || a === 'ss-unlink') { try { await api('/api/lc/me/connect-sitestyles', { method: a === 'ss-link' ? 'POST' : 'DELETE' }); toast(a === 'ss-link' ? 'Connected.' : 'Disconnected.'); go(location.pathname + location.search, { replace: true }); } catch (er) { fail(er); } return true; }
  if (a === 'set-type') { await api('/api/lc/me', { method: 'PATCH', body: { type: t.dataset.t } }); toast('You’re now a ' + typeLabel[t.dataset.t].toLowerCase() + ' profile. Everything you had is still here.'); location.reload(); return true; }
  if (a === 'set-theme') { document.documentElement.dataset.theme = t.dataset.t; store.set('lc-theme', t.dataset.t); store.set('lc-theme-picked', '1'); $$('[data-act=set-theme]').forEach(x => x.classList.toggle('on', x === t)); api('/api/lc/me', { method: 'PATCH', body: { theme: t.dataset.t } }).catch(() => {}); return true; }
  if (a === 'signout' || a === 'signout-all') { await api('/api/lc/auth/signout' + (a === 'signout-all' ? '?scope=all' : ''), { method: 'POST' }); location.assign(B + '/welcome'); return true; }
  if (a === 'delete-account') { const s = sheet('<h2>Delete your account' + closeX + '</h2><p class="muted">This removes your profile, posts, products, classes, messages and connections. It can’t be undone.</p><label class="f">Type DELETE to confirm<input class="inp" name="c" autocomplete="off"></label><button class="btn" style="background:#b3261e" data-go>Delete forever</button>', { label: 'Delete account' }); s.querySelector('[data-go]').onclick = async () => { try { await api('/api/lc/me/delete', { method: 'POST', body: { confirm: s.querySelector('[name=c]').value } }); location.assign(B + '/welcome'); } catch (er) { fail(er); } }; return true; }
  if (a === 'rm-tester') { await api('/api/lc/admin/testers', { method: 'POST', body: { email: t.dataset.e, action: 'remove' } }); t.closest('.li').remove(); return true; }
  if (a === 'adm') { await api('/api/lc/admin/act', { method: 'POST', body: { type: t.dataset.t, id: t.dataset.id, action: t.dataset.a } }); t.closest('.li').remove(); toast('Done.'); return true; }
  return false;
}
