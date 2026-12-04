// Loop Crew — app shell, router, sign-in, onboarding, home feed and global actions.
import './lc-me.js';
import * as live from './lc-live.js';
import { createMenu, studioReturn, studioUrl } from './lc-create.js';
import { $, $$, esc, store, B, state, icon, mark, api, toast, fail, sheet, closeX, avatar, nameLine, prof, postCard, loadComments, composer, reportSheet, needSignIn, money, ago } from './lc-core.js';
import * as pages from './lc-pages.js';
import { storyTray, addStory, openStories, noteMine, noteOpen, notifAct } from './lc-extra.js';
import { Hub } from './lc-core.js';

const root = document.getElementById('lc');
const theme = t => { document.documentElement.dataset.theme = t; store.set('lc-theme', t); };

// ---------- shell ----------
const NAV = [['home', '', 'Home'], ['explore', '/explore', 'Explore'], ['video', '/videos', 'Videos'], ['shop', '/shop', 'Shop'], ['comm', '/communities', 'Communities'], ['chat', '/messages', 'Messages', 'messages'], ['crew', '/connections', 'Connections'], ['bell', '/notifications', 'Notifications', 'notifications'], ['rooms', '/rooms', 'Loop Rooms'], ['live', '/live', 'Live'], ['game', '/arcade', 'Loop Arcade'], ['user', '/me', 'Profile']];
function shell() {
  const me = state.me, u = state.unread;
  const nav = NAV.map(([ic, p, l, badge]) => '<a href="' + B + p + '" data-nav="' + p + '">' + icon(ic) + '<span class="lbl">' + l + '</span>' + (badge && u[badge] ? '<i class="dot">' + u[badge] + '</i>' : '') + '</a>').join('');
  const mine = me ? '<h3>My Loop Crew</h3><a href="' + B + '/me" data-nav="/me">' + icon('user') + '<span class="lbl">My Profile</span></a>' +
    (me.type !== 'personal' ? '<a href="' + B + '/@' + esc(me.handle) + '/storefront" data-nav="/storefront">' + icon('store') + '<span class="lbl">My Storefront</span></a><a href="' + B + '/pro?tab=classes" data-nav="/pro-classes">' + icon('cap') + '<span class="lbl">My Classes</span></a><a href="' + B + '/pro" data-nav="/pro">' + icon('layers') + '<span class="lbl">Creator &amp; business tools</span></a>' : '<a href="' + B + '/classes" data-nav="/classes">' + icon('cap') + '<span class="lbl">Classes</span></a>') +
    '<a href="' + B + '/saved" data-nav="/saved">' + icon('heart') + '<span class="lbl">Saved / Liked</span></a><a href="' + B + '/settings" data-nav="/settings">' + icon('cog') + '<span class="lbl">Settings</span></a>' + (me.admin ? '<a href="' + B + '/admin" data-nav="/admin">' + icon('shield') + '<span class="lbl">Safety review</span></a>' : '') : '';
  root.innerHTML =
    '<header class="top"><button class="ib" type="button" data-act="drawer" aria-label="Menu" style="display:none" id="menuBtn">' + icon('menu') + '</button>' +
    '<a class="brand" href="' + B + '" aria-label="Loop Crew home">' + mark() + '<span><b>Loop Crew</b><small>Shop. Create. Learn. Connect.</small></span></a>' +
    '<form class="search" role="search" data-search>' + icon('search') + '<input name="q" type="search" placeholder="Search people, businesses, classes, products, #tags" aria-label="Search Loop Crew" autocomplete="off"></form>' +
    '<div class="top-act">' + (me ? '<button class="ib search-m" type="button" data-act="search-m" aria-label="Search" style="display:none">' + icon('search') + '</button><button class="ib create hide-m" type="button" data-act="compose" aria-label="Create">' + icon('plus') + '</button>' +
      '<a class="ib" href="' + B + '/notifications" aria-label="Notifications">' + icon('bell') + (u.notifications ? '<i class="n">' + u.notifications + '</i>' : '') + '</a>' +
      '<a class="ib" href="' + B + '/messages" aria-label="Messages">' + icon('chat') + (u.messages ? '<i class="n">' + u.messages + '</i>' : '') + '</a>' +
      '<a class="me-av hide-m" href="' + B + '/me" aria-label="My profile">' + avatar(me, 'sm') + '</a>' : '<a class="btn sm" href="' + B + '/welcome">Sign in</a>') + '</div></header>' +
    '<div class="shell"><aside class="side" id="side"><nav class="nav" aria-label="Loop Crew">' + nav + mine + '</nav>' +
    '<a class="ss-card" href="https://sitestyles.net" target="_blank" rel="noopener">' + icon('crown') + '<b>A SiteStyles Community</b><small>Tools &amp; software for your business</small></a></aside>' +
    '<main class="main" id="main" tabindex="-1"></main><aside class="rail" id="rail" aria-label="Discover"></aside></div>' +
    '<nav class="bottom" aria-label="Loop Crew">' + [['home', '', 'Home'], ['explore', '/explore', 'Explore']].map(([i, p, l]) => '<a href="' + B + p + '" data-nav="' + p + '">' + icon(i) + l + '</a>').join('') +
    '<button type="button" class="plus" data-act="compose" aria-label="Create"><span>' + icon('plus') + '</span>Create</button>' +
    [['video', '/videos', 'Videos'], ['user', '/me', 'Profile']].map(([i, p, l]) => '<a href="' + B + p + '" data-nav="' + p + '">' + icon(i) + l + '</a>').join('') + '</nav>';
  if (matchMedia('(max-width:760px)').matches) { $('#menuBtn').style.display = ''; const sm = $('.search-m'); if (sm) sm.style.display = ''; }
}
function markNav(path) {
  const rel = path.slice(B.length) || '';
  const key = rel === '' ? '' : state.me && (rel === '/@' + state.me.handle || rel.startsWith('/@' + state.me.handle + '/')) ? '/me' : '/' + (rel.split('/')[1] || '');
  $$('[data-nav]').forEach(a => { const on = a.dataset.nav === key; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}
async function refreshMe() {
  try { const d = await api('/api/lc/me'); state.me = d.user; state.unread = d.unread || { notifications: 0, messages: 0 }; state.cfg = d; if (d.user?.theme && !store.get('lc-theme-picked')) store.set('lc-theme', d.user.theme); } catch { state.me = null; }
}

// ---------- rail ----------
async function rail() {
  const r = $('#rail'); if (!r) return;
  try {
    const d = await api('/api/lc/explore');
    const cls = d.classes[0], biz = d.products.slice(0, 3);
    r.innerHTML =
      (cls ? '<section class="card"><h2 class="card-h">' + icon('cap') + 'Classes &amp; Learning<a class="more" href="' + B + '/classes">See all</a></h2><a class="rail-class" href="' + B + '/class/' + cls.id + '">' + (cls.cover ? '<img src="' + esc(cls.cover) + '" alt="">' : '') + '<span class="cap"><b>' + esc(cls.title) + '</b><small>' + cls.lessons + ' lessons · ' + esc(cls.teacher?.name || '') + (cls.demo ? ' · Demo' : '') + '</small></span></a></section>' : '') +
      '<section class="card"><h2 class="card-h">' + icon('store') + 'Discover Businesses<a class="more" href="' + B + '/shop">See all</a></h2><div class="biz-ic">' +
      [['Beauty', '/loopcrew/demo/beauty.webp'], ['Food', '/loopcrew/demo/food.webp'], ['Services', '/loopcrew/demo/services.webp']].map(([l, img]) => '<a href="' + B + '/shop?cat=' + encodeURIComponent(l === 'Food' ? 'Food' : l === 'Beauty' ? 'Beauty' : 'Services') + '"><img src="' + img + '" alt="">' + l + '</a>').join('') + '<a href="' + B + '/shop"><span class="more">' + icon('more') + '</span>More</a></div></section>' +
      (d.trending.length ? '<section class="card trend"><h2 class="card-h">' + icon('sparkle') + 'Trending on Loop Crew</h2>' + d.trending.slice(0, 6).map(t => '<a href="' + B + '/tag/' + esc(t.tag) + '">#' + esc(t.tag) + '<small>' + t.n + ' post' + (t.n === 1 ? '' : 's') + '</small></a>').join('') + '</section>' : '') +
      (d.people.length ? '<section class="card"><h2 class="card-h">' + icon('crew') + 'Crew you might know</h2><div class="list">' + d.people.slice(0, 4).map(p => '<div class="li"><a class="who grow" href="' + prof(p) + '">' + avatar(p, 'sm') + '<span class="t">' + nameLine(p) + '<small>' + esc(p.why || '@' + p.handle) + '</small></span></a>' + (state.me && !p.demo ? '<button class="btn sm line" data-act="tapin" data-h="' + esc(p.handle) + '">Tap In</button>' : '') + '</div>').join('') + '</div></section>' : '') +
      '<section class="card grow-card">' + icon('crown') + '<h3>Grow Your Brand on Loop Crew</h3><p>Sell products, teach classes, share content and build your community.</p><a class="btn" href="' + B + (state.me ? '/settings#type' : '/welcome') + '">Get Started</a></section>';
  } catch { r.innerHTML = ''; }
}

// ---------- home ----------
let feedTab = 'foryou';
async function home(main) {
  const me = state.me;
  const heroOff = store.get('lc-hero-off') === '1';
  main.innerHTML = (me ? '<section class="card" data-tray-box style="padding:12px 14px"></section>' : '') + (heroOff ? '' : '<section class="hero art"><img src="/loopcrew/loop-hero-sm.webp" srcset="/loopcrew/loop-hero-sm.webp 724w, /loopcrew/loop-hero.webp 1448w" sizes="(max-width:760px) 100vw, 520px" alt="Loop Crew"><div class="hero-t"><i>Welcome to</i><h1>Loop Crew</h1><p>The creative community for sharing, connecting, learning and shopping.</p><div class="hero-q">' +
      '<a href="' + B + '/shop"><span>' + icon('cart') + '</span>Shop</a><button type="button" data-act="compose"><span>' + icon('play') + '</span>Create</button><a href="' + B + '/classes"><span>' + icon('cap') + '</span>Learn</a><a href="' + B + '/communities"><span>' + icon('comm') + '</span>Connect</a></div></div>' +
      '<button type="button" class="ib x" data-act="hero-off" aria-label="Hide welcome">' + icon('x') + '</button></section>') +
    (me ? '<section class="card"><div class="compose">' + avatar(me) + '<button type="button" class="fake" data-act="compose">What’s on your mind, ' + esc(me.name.split(' ')[0]) + '?</button></div><div class="compose-acts"><button type="button" data-act="compose">' + icon('image') + 'Photo / video</button><button type="button" data-act="compose">' + icon('poll') + 'Poll</button><a href="' + B + '/videos" style="flex:1;display:flex;align-items:center;justify-content:center;gap:8px;color:var(--muted);font-weight:600;font-size:.88rem">' + icon('video') + 'Loops</a></div></section>' : '') +
    '<div class="tabs" role="tablist">' + [['foryou', 'For You'], ['following', 'Following'], ['latest', 'Latest'], ['business', 'Business'], ['classes', 'Classes'], ['deals', 'Deals']].filter(([k]) => me || k !== 'following').map(([k, l]) => '<button type="button" role="tab" data-feed="' + k + '" class="' + (feedTab === k ? 'on' : '') + '" aria-selected="' + (feedTab === k) + '">' + l + '</button>').join('') + '</div>' +
    '<div id="feed"></div>';
  const tb = $('[data-tray-box]'); if (tb) storyTray(tb);
  await loadFeed();
}
let feedNext = null;
async function loadFeed(more) {
  const box = $('#feed'); if (!box) return;
  if (feedTab === 'classes') { box.innerHTML = ''; return pages.classes(box, { embedded: true }); }
  if (!more) box.innerHTML = '<div class="card empty">Loading…</div>';
  try {
    const q = '/api/lc/feed?tab=' + feedTab + (more && feedNext ? (feedNext.offset != null ? '&offset=' + feedNext.offset : '&before=' + feedNext.before) : '');
    const d = await api(q); feedNext = d.next;
    const html = d.posts.map(p => postCard(p)).join('');
    if (!more) box.innerHTML = html || '<div class="card empty">' + icon(feedTab === 'following' ? 'crew' : 'sparkle') + '<b>' + (feedTab === 'following' ? 'Tap in with people to fill this feed' : 'Nothing here yet') + '</b>' + (feedTab === 'following' ? '<a class="btn sm" href="' + B + '/explore" style="margin-top:10px">Find your crew</a>' : '') + '</div>';
    else box.insertAdjacentHTML('beforeend', html);
    $('#more')?.remove();
    if (feedNext) box.insertAdjacentHTML('beforeend', '<button id="more" class="btn ghost block" data-act="more">Load more</button>');
  } catch (e) { box.innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; }
}

// ---------- sign in & onboarding ----------
async function welcome() {
  let opts = { open: false }; try { opts = await api('/api/lc/auth/options'); } catch {}
  root.innerHTML = '<div class="auth"><section class="auth-art"><img class="auth-logo" src="/loopcrew/loop-hero.webp" alt="Loop Crew"><p>Share your life, find your crew, learn something new and shop from creators and businesses, all in one place.</p></section>' +
    '<section class="auth-f"><form class="auth-card" data-auth novalidate><h2>Sign in or join</h2>' + (!opts.open ? '<p class="banner-note">' + icon('lock') + 'Loop Crew is in private testing. Invited testers only for now.</p>' : '') +
    '<label class="f">Email<input class="inp" type="email" name="email" autocomplete="email" required placeholder="you@example.com"></label>' +
    '<label class="check"><input type="checkbox" name="keep" checked><span>Keep me signed in on this device</span></label><button class="btn block">Email me a code</button>' +
    '<div class="or">or</div><div class="alt">' + [['google', 'Google'], ['apple', 'Apple'], ['y', 'Yahoo'], ['phone', 'Phone number']].map(([i, l]) => '<button type="button" disabled aria-disabled="true" title="Coming soon">' + icon(i) + l + '<em>Soon</em></button>').join('') + '</div>' +
    '<p class="dim">By joining you agree to the <a class="tag" href="' + B + '/terms">Terms</a> and <a class="tag" href="' + B + '/privacy">Privacy Policy</a>. No Facebook or Meta sign-in, ever.</p>' +
    '<a class="dim" href="' + B + '/explore">Look around first</a></form></section></div>';
  const f = $('[data-auth]');
  f.addEventListener('submit', async e => {
    e.preventDefault(); if (!f.email) return; const email = f.email.value.trim(), keep = f.keep.checked, btn = f.querySelector('.btn');
    btn.disabled = true; btn.textContent = 'Sending your code…';
    try {
      const d = await api('/api/lc/auth/code', { method: 'POST', body: { email } });
      const sentAt = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      f.innerHTML = '<h2>Code sent</h2><p class="banner-note" role="status">' + icon('check') + '<span>We emailed a 6-digit code to <b>' + esc(email) + '</b> at ' + esc(sentAt) + '. Check your inbox and spam folder. Only the newest code works.</span></p>' + (d.devCode ? '<p class="banner-note">Test mode code: ' + esc(d.devCode) + '</p>' : '') +
        '<input class="inp code-in" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-label="6-digit code" required><button class="btn block">Continue</button><button type="button" class="btn ghost block" data-resend disabled>Resend code in 60s</button><button type="button" class="btn ghost block" data-again>Use a different email</button>';
      f.code.focus();
      f.querySelector('[data-again]').onclick = () => welcome();
      const rs = f.querySelector('[data-resend]'); let left = 60;
      const cd = setInterval(() => { left--; if (!document.body.contains(rs)) return clearInterval(cd); if (left <= 0) { clearInterval(cd); rs.disabled = false; rs.textContent = 'Resend code'; } else rs.textContent = 'Resend code in ' + left + 's'; }, 1000);
      rs.onclick = async () => { rs.disabled = true; rs.textContent = 'Sending…'; try { await api('/api/lc/auth/code', { method: 'POST', body: { email } }); toast('New code sent. Use the newest one.'); left = 60; rs.textContent = 'Resend code in 60s'; const c2 = setInterval(() => { left--; if (!document.body.contains(rs)) return clearInterval(c2); if (left <= 0) { clearInterval(c2); rs.disabled = false; rs.textContent = 'Resend code'; } else rs.textContent = 'Resend code in ' + left + 's'; }, 1000); } catch (er) { fail(er); rs.disabled = false; rs.textContent = 'Resend code'; } };
      f.onsubmit = async ev => { ev.preventDefault(); ev.stopImmediatePropagation(); try { await api('/api/lc/auth/verify', { method: 'POST', body: { email, code: f.code.value, keep } }); await refreshMe(); go(B, { replace: true }); } catch (er) { fail(er); } };
    } catch (er) { fail(er); btn.disabled = false; btn.textContent = 'Email me a code'; }
  }, { once: false });
}
function onboard() {
  const me = state.me; let type = 'personal'; const ints = new Set();
  const INT = ['Music', 'Travel', 'Food', 'Fashion', 'Beauty', 'Gaming', 'Parenting', 'Fitness', 'Art', 'Entertainment', 'Entrepreneurship', 'Education', 'Tech', 'Sports', 'Faith', 'Local'];
  root.innerHTML = '<div class="auth"><section class="auth-art"><i>Let’s set up</i><h1>Your profile</h1><p>You can switch between personal, creator and business any time without losing anything.</p></section><section class="auth-f"><form class="auth-card" data-ob novalidate>' +
    '<label class="f">Name<input class="inp" name="name" maxlength="60" required autocomplete="name"></label>' +
    '<label class="f">Handle<small>Letters, numbers, dots and underscores</small><input class="inp" name="handle" maxlength="24" required autocapitalize="off" spellcheck="false" placeholder="yourname" value="' + esc((me.email || '').split('@')[0].toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 24)) + '"></label>' +
    '<label class="f">Year you were born<small>Loop Crew is for ages 13+. Teens get extra privacy protections. Not shown on your profile.</small><input class="inp" name="year" inputmode="numeric" maxlength="4" required></label>' +
    '<div class="f"><b>Profile type</b><div class="types">' + [['personal', 'user', 'Personal', 'Share and connect'], ['creator', 'sparkle', 'Creator', 'Content, collabs, affiliate links'], ['business', 'store', 'Business', 'Storefront, classes, analytics']].map(([k, i, l, d]) => '<button type="button" data-type="' + k + '" class="' + (k === type ? 'on' : '') + '">' + icon(i) + '<b>' + l + '</b><small>' + d + '</small></button>').join('') + '</div></div>' +
    '<div class="f"><b>Pick your interests</b><div class="chips">' + INT.map(i => '<button type="button" class="chip" data-int="' + i + '">' + i + '</button>').join('') + '</div></div>' +
    '<label class="check"><input type="checkbox" name="terms"><span>I agree to the <a class="tag" href="' + B + '/terms" target="_blank">Terms</a> and <a class="tag" href="' + B + '/privacy" target="_blank">Privacy Policy</a>.</span></label>' +
    '<button class="btn block">Join Loop Crew</button></form></section></div>';
  const f = $('[data-ob]');
  f.addEventListener('click', e => {
    const t = e.target.closest('[data-type]'); if (t) { type = t.dataset.type; $$('[data-type]', f).forEach(b => b.classList.toggle('on', b === t)); }
    const c = e.target.closest('[data-int]'); if (c) { ints.has(c.dataset.int) ? ints.delete(c.dataset.int) : ints.add(c.dataset.int); c.classList.toggle('on'); }
  });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    try { const d = await api('/api/lc/onboard', { method: 'POST', body: { name: f.elements.name.value, handle: f.handle.value, birthYear: f.year.value, type, interests: [...ints], terms: f.terms.checked } }); await refreshMe(); if (d.minor) toast('Your profile starts private. Only people you approve can see your posts.'); go(B, { replace: true }); }
    catch (er) { if (er.status === 403) { toast(er.message); setTimeout(() => location.assign(B + '/welcome'), 1500); } else fail(er); }
  });
}

// ---------- router ----------
const ROUTES = [
  [/^\/?$/, (m) => home(m), true],
  [/^\/explore$/, (m) => pages.explore(m), true],
  [/^\/videos$/, (m) => pages.videos(m)],
  [/^\/shop$/, (m) => pages.shop(m), true],
  [/^\/product\/([\w-]+)$/, (m, p) => pages.product(m, p[1])],
  [/^\/communities$/, (m) => pages.communities(m), true],
  [/^\/c\/([a-z0-9-]+)$/, (m, p) => pages.community(m, p[1])],
  [/^\/messages(?:\/([\w-]+))?$/, (m, p) => pages.messages(m, p[1]), false, true],
  [/^\/connections$/, (m) => pages.connections(m), false, true],
  [/^\/notifications$/, (m) => pages.notifications(m), false, true],
  [/^\/me$/, () => go(B + '/@' + state.me.handle, { replace: true }), false, true],
  [/^\/@([a-z0-9_.]{3,30})(?:\/(\w+))?$/, (m, p) => pages.profile(m, p[1], p[2])],
  [/^\/post\/([\w-]+)$/, (m, p) => pages.post(m, p[1])],
  [/^\/tag\/(\w+)$/, (m, p) => pages.tag(m, p[1]), true],
  [/^\/classes$/, (m) => pages.classes(m), true],
  [/^\/class\/([\w-]+)$/, (m, p) => pages.classPage(m, p[1])],
  [/^\/saved$/, (m) => pages.saved(m), false, true],
  [/^\/pro$/, (m) => pages.pro(m), false, true],
  [/^\/settings$/, (m) => pages.settings(m, { theme, refreshMe }), false, true],
  [/^\/admin$/, (m) => pages.admin(m), false, true],
  [/^\/rooms$/, (m) => live.rooms(m, 'room'), false, true],
  [/^\/rooms\/([\w-]+)$/, (m, p) => live.room(m, p[1], 'room'), false, true],
  [/^\/live$/, (m) => live.rooms(m, 'live'), false, true],
  [/^\/live\/([\w-]+)$/, (m, p) => live.room(m, p[1], 'live'), false, true],
  [/^\/arcade$/, (m) => import('./lc-arcade.js').then(x => x.arcade(m)), false, true],
  [/^\/arcade\/([\w-]+)$/, (m, p) => import('./lc-arcade.js').then(x => x.game(m, p[1])), false, true],
  [/^\/(terms|privacy|safety)$/, (m, p) => pages.legal(m, p[1])],
];
let curPath = null;
async function render() {
  const rel = location.pathname.replace(/\/+$/, '').slice(B.length) || '';
  if (rel === '/welcome') { if (state.me && !state.me.needsSetup) return go(B, { replace: true }); return state.me?.needsSetup ? onboard() : welcome(); }
  if (state.me?.needsSetup) return onboard();
  if (!state.me && rel === '') return welcome();
  const hit = ROUTES.find(([re]) => re.test(rel));
  if (!$('#main') || curPath === null) shell();
  try { state.onLeave?.(); } catch { /* room already closed */ } state.onLeave = null;
  Hub.stopAll(); $$('audio,video').forEach(x => x.pause());
  curPath = rel; markNav(location.pathname); state.ptab = null;
  document.documentElement.dataset.theme = store.get('lc-theme') || 'twilight'; // a profile may show its owner's look while you're on it
  const main = $('#main'); main.innerHTML = ''; main.onclick = null; $('#side').classList.remove('drawer');
  if (!hit) { main.innerHTML = '<div class="card empty">' + icon('explore') + '<b>Page not found</b><a class="btn sm" href="' + B + '">Go home</a></div>'; return; }
  if (hit[3] && !state.me) { main.innerHTML = '<div class="card empty">' + icon('lock') + '<b>Sign in to see this</b><a class="btn sm" href="' + B + '/welcome">Sign in or join</a></div>'; return; }
  $('#rail').style.display = hit[2] ? '' : 'none';
  document.querySelector('.shell').style.gridTemplateColumns = hit[2] ? '' : (matchMedia('(max-width:1180px)').matches ? '' : '250px minmax(0,1fr)');
  try { await hit[1](main, rel.match(hit[0])); } catch (e) { main.innerHTML = '<div class="card empty">' + icon('flag') + '<b>' + esc(e.message) + '</b><a class="btn sm" href="' + B + '">Go home</a></div>'; }
  if (hit[2]) rail();
}
function go(path, { replace = false } = {}) {
  if (replace) history.replaceState({}, '', path); else history.pushState({}, '', path);
  scrollTo(0, 0); render();
}
state.go = go;
window.addEventListener('popstate', () => { // back/forward between tabs of the same profile stays in place
  const pm = /^\/@([a-z0-9_.]{3,30})(?:\/(\w+))?$/.exec(location.pathname.replace(/\/+$/, '').slice(B.length));
  if (pm && state.ptab && pm[1] === state.ptab.handle && $('#pt')) return state.ptab.load(state.ptab.tabs.includes(pm[2]) ? pm[2] : 'posts');
  render();
});
async function pollBadges() {
  if (!state.me || document.hidden) return;
  const before = JSON.stringify(state.unread); await refreshMe();
  if (JSON.stringify(state.unread) !== before) { for (const [sel, k] of [['a[href$="/notifications"].ib', 'notifications'], ['a[href$="/messages"].ib', 'messages']]) { const a = $(sel); if (a) { a.querySelector('.n')?.remove(); if (state.unread[k]) a.insertAdjacentHTML('beforeend', '<i class="n">' + state.unread[k] + '</i>'); } } }
}

// ---------- global actions ----------
document.addEventListener('click', async e => {
  const pre = e.target.closest('[data-act=story],[data-act=story-add],[data-act=note-mine],[data-act=note-open],[data-act=notif-go]');
  if (pre) {
    const k = pre.dataset.act;
    if (k === 'notif-go') notifAct(k, pre);
    else { e.preventDefault(); e.stopPropagation(); if (needSignIn()) return;
      if (k === 'story') return openStories(pre.dataset.h, { fromTray: !!pre.dataset.tray });
      if (k === 'story-add') return addStory();
      if (k === 'note-mine') return noteMine(pre.closest('[data-notes]'));
      if (k === 'note-open') return noteOpen(pre); }
  }
  const a = e.target.closest('a[href]');
  if (a && a.dataset.ptab && state.ptab && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) { e.preventDefault(); history.pushState({}, '', a.getAttribute('href')); state.ptab.load(a.dataset.ptab); return; } // profile tabs switch instantly
  if (a && a.getAttribute('href').startsWith(B) && !a.target && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) { e.preventDefault(); $('#side')?.classList.remove('drawer'); go(a.getAttribute('href')); return; }
  const t = e.target.closest('[data-act]'); if (!t) { if (!e.target.closest('.menu')) $$('.menu').forEach(m => m.remove()); return; }
  const act = t.dataset.act, id = t.dataset.id;
  try {
    if (act === 'compose') return createMenu();
    if (act === 'compose-post') return composer();
    if (act === 'studio-post') { $$('.menu').forEach(x => x.remove()); location.href = studioUrl({ for: 'post', post: id }); return; }
    if (act === 'drawer') { $('#side').classList.toggle('drawer'); return; }
    if (act === 'search-m') { $('.top .search').classList.toggle('open'); $('.top .search input').focus(); return; }
    if (act === 'hero-off') { store.set('lc-hero-off', '1'); t.closest('.hero').remove(); return; }
    if (act === 'more') { t.disabled = true; return loadFeed(true); }
    if (act === 'unblur') { t.remove(); return; }
    if (['like', 'save', 'loop', 'vote', 'tapin', 'reply'].includes(act) && needSignIn()) return;
    if (act === 'like') { const d = await api('/api/lc/posts/' + id + '/react', { method: 'POST' }); $$('[data-act=like][data-id="' + id + '"]').forEach(b => { b.classList.toggle('on', d.liked); b.setAttribute('aria-pressed', d.liked); b.querySelector('span').textContent = d.count; }); return; }
    if (act === 'save') { const d = await api('/api/lc/posts/' + id + '/save', { method: 'POST' }); $$('[data-act=save][data-id="' + id + '"]').forEach(b => { b.classList.toggle('on', d.saved); b.setAttribute('aria-pressed', d.saved); }); toast(d.saved ? 'Saved.' : 'Removed from saved.'); return; }
    if (act === 'loop') {
      const m = document.createElement('div'); m.className = 'menu'; m.innerHTML = '<button data-act="loop-now" data-id="' + id + '">' + icon('loop') + (t.classList.contains('on') ? 'Undo Loop it' : 'Loop it') + '</button><button data-act="loop-quote" data-id="' + id + '">' + icon('edit') + 'Loop it with a thought</button>';
      t.parentElement.style.position = 'relative'; $$('.menu').forEach(x => x.remove()); m.style.left = t.offsetLeft + 'px'; m.style.right = 'auto'; m.style.top = 'auto'; m.style.bottom = '100%'; t.parentElement.append(m); return;
    }
    if (act === 'loop-now') { $$('.menu').forEach(x => x.remove()); const d = await api('/api/lc/posts/' + id + '/loop', { method: 'POST' }); toast(d.looped ? 'You looped it.' : 'Loop removed.'); const b = $('[data-act=loop][data-id="' + id + '"]'); if (b) { b.classList.toggle('on', d.looped); const s = b.querySelector('span'); s.textContent = +s.textContent + (d.looped ? 1 : -1); } return; }
    if (act === 'loop-quote') { $$('.menu').forEach(x => x.remove()); const { post } = await api('/api/lc/posts/' + id); return composer({ quote: post }); }
    if (act === 'vote') { const d = await api('/api/lc/posts/' + id + '/vote', { method: 'POST', body: { choice: +t.dataset.i } }); const card = t.closest('article'); const wrap = card.dataset.wrap; const html = postCard(wrap === id ? d.post : { ...d.post, id: wrap, repostOf: d.post, body: '', me: { mine: false } }); card.outerHTML = html; return; }
    if (act === 'comments') { const card = t.closest('article'); let box = card.querySelector('.comments'); if (box && !card.closest('[data-single]')) { box.remove(); return; } if (!box) { card.insertAdjacentHTML('beforeend', '<div class="comments"></div>'); box = card.querySelector('.comments'); } return loadComments(box, id); }
    if (act === 'reply') { const f = t.closest('.comments').querySelector('form'); f.parent.value = id; f.body.value = '@' + t.dataset.h + ' '; f.body.focus(); return; }
    if (act === 'del-comment') { if (!confirm('Delete this comment?')) return; await api('/api/lc/comments/' + id, { method: 'DELETE' }); const box = t.closest('.comments'); return loadComments(box, box.closest('article').dataset.post); }
    if (act === 'report') return reportSheet(t.dataset.type, id);
    if (act === 'tapin') { const d = await api('/api/lc/u/' + t.dataset.h + '/tapin', { method: 'POST' }); t.textContent = d.follow === 'active' ? 'Tapped In' : d.follow === 'pending' ? 'Requested' : 'Tap In'; t.classList.toggle('line', !d.follow); return; }
    if (act === 'post-menu') {
      $$('.menu').forEach(x => x.remove());
      const own = t.dataset.own === '1', m = document.createElement('div'); m.className = 'menu';
      m.innerHTML = '<a href="' + B + '/post/' + id + '">' + icon('eye') + 'Open post</a><button data-act="copy-link" data-id="' + id + '">' + icon('link') + 'Copy link</button>' +
        (own ? '<button data-act="edit-post" data-id="' + id + '">' + icon('edit') + 'Edit</button>' + (t.closest('article')?.querySelector('.media img, .media video, img.pm, video') ? '<button data-act="studio-post" data-id="' + id + '">' + icon('wand') + 'Edit in Studio</button>' : '') + '<button class="danger" data-act="del-post" data-id="' + id + '">' + icon('trash') + 'Delete</button>' :
          state.me ? (t.closest('article')?.querySelector('.collab-with a[href$="/@' + state.me.handle + '"]') ? '<button data-act="leave-collab" data-id="' + id + '">' + icon('layers') + 'Remove me from this collab</button>' : '') + '<button data-act="report" data-type="post" data-id="' + id + '">' + icon('flag') + 'Report post</button>' + (t.dataset.author ? '<button class="danger" data-act="block" data-h="' + esc(t.dataset.author) + '">' + icon('block') + 'Block @' + esc(t.dataset.author) + '</button>' : '') : '');
      t.parentElement.append(m); return;
    }
    if (act === 'leave-collab') { $$('.menu').forEach(x => x.remove()); if (!confirm('Remove this post from your profile?')) return; await api('/api/lc/posts/' + id + '/collab', { method: 'POST', body: { action: 'leave' } }); toast('Removed from your profile.'); render(); return; }
    if (act === 'copy-link') { $$('.menu').forEach(x => x.remove()); try { await navigator.clipboard.writeText(location.origin + B + '/post/' + id); toast('Link copied.'); } catch { toast(location.origin + B + '/post/' + id); } return; }
    if (act === 'edit-post') { $$('.menu').forEach(x => x.remove()); const { post } = await api('/api/lc/posts/' + id); return composer({ edit: post }); }
    if (act === 'del-post') { $$('.menu').forEach(x => x.remove()); if (!confirm('Delete this post?')) return; await api('/api/lc/posts/' + id, { method: 'DELETE' }); t.closest('article')?.remove(); $$('[data-post="' + id + '"]').forEach(x => x.remove()); toast('Deleted.'); return; }
    if (act === 'block') { $$('.menu').forEach(x => x.remove()); if (!confirm('Block @' + t.dataset.h + '? You won’t see each other’s posts or messages.')) return; const d = await api('/api/lc/u/' + t.dataset.h + '/block', { method: 'POST' }); toast(d.blocked ? 'Blocked.' : 'Unblocked.'); render(); return; }
    if (await notifAct(act, t)) return;
    if (pages.act && await pages.act(act, t, e)) return;
  } catch (er) { fail(er); }
});
document.addEventListener('click', e => { const b = e.target.closest('[data-feed]'); if (!b) return; feedTab = b.dataset.feed; feedNext = null; $$('[data-feed]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); }); loadFeed(); });
document.addEventListener('submit', async e => {
  const s = e.target.closest('[data-search]'); if (s) { e.preventDefault(); const q = s.q.value.trim(); go(B + '/explore' + (q ? '?q=' + encodeURIComponent(q) : '')); return; }
  const cf = e.target.closest('[data-cform]');
  if (cf) { e.preventDefault(); const pid = cf.dataset.cform; try { await api('/api/lc/posts/' + pid + '/comments', { method: 'POST', body: { body: cf.body.value, parent: cf.parent.value || null } }); const box = cf.closest('.comments'); await loadComments(box, pid); const b = $('[data-act=comments][data-id="' + pid + '"] span'); if (b) b.textContent = +b.textContent + 1; } catch (er) { fail(er); } }
});

// ---------- boot ----------
(async () => {
  if (!document.documentElement.dataset.theme) theme(store.get('lc-theme') || 'twilight');
  await refreshMe();
  await render();
  studioReturn();
  setInterval(pollBadges, 30000);
})();
export { go, refreshMe, theme };
