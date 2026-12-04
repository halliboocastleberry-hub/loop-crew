// Loop Crew — shared helpers and components (posts, composer, sheets, uploads, players).
import { parseEmbed, providerName } from './embeds.js';
export { parseEmbed, providerName };
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
export const B = '/loopcrew';
export const state = { me: null, unread: { notifications: 0, messages: 0 }, cfg: {}, go: () => {} };

const P = {
  move: '<path d="M12 3v18M3 12h18m-9-9-3 3m3-3 3 3m-3 15-3-3m3 3 3-3M3 12l3-3m-3 3 3 3m15-3-3-3m3 3-3 3"/>',
  rooms: '<circle cx="12" cy="12" r="2"/><path d="M8.5 15.5a5 5 0 0 1 0-7m7 0a5 5 0 0 1 0 7M5.6 18.4a9 9 0 0 1 0-12.8m12.8 0a9 9 0 0 1 0 12.8"/>',
  live: '<rect x="2" y="6" width="14" height="12" rx="3"/><path d="m16 10 6-3v10l-6-3"/><circle cx="7" cy="12" r="1.5"/>',
  game: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="16" cy="11" r="1"/><circle cx="18" cy="14" r="1"/>',
  wand: '<path d="m4 20 11-11M14 4v3M19 9h-3M17.5 5.5l-2 2M10 4l.5 1.5M20 14l-1.5-.5"/><path d="m13 8 3 3"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.2 7.8 20 18M8.2 16.2 20 6"/>',
  hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5a1.5 1.5 0 0 1 3 0V11m0-5a1.5 1.5 0 0 1 3 0v7.5a7 7 0 0 1-7 7h-.6a6 6 0 0 1-4.7-2.3L2.5 15a1.6 1.6 0 0 1 2.5-2l3 2.5"/>',
  home: '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', explore: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  video: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>', shop: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
  comm: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2 20c0-3.3 2.7-6 6-6 1.6 0 3 .6 4 1.6A5.6 5.6 0 0 1 16 14c3.3 0 6 2.7 6 6"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12Z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/>',
  crew: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2.2.7 3.5 2.9 3.5 6"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>',
  store: '<path d="M3 9 5 4h14l2 5"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v8h14v-8M10 20v-5h4v5"/>',
  cap: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6"/>', layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  heart: '<path d="M12 20s-7.5-4.6-9.3-9.2C1.6 7.9 3.4 4.5 6.8 4.5c2 0 3.6 1.2 5.2 3 1.6-1.8 3.2-3 5.2-3 3.4 0 5.2 3.4 4.1 6.3C19.5 15.4 12 20 12 20z"/>',
  save: '<path d="M6 3h12v18l-6-4-6 4z"/>', cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  poll: '<path d="M5 20V10M12 20V4M19 20v-7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  loop: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
  comment: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12Z"/>', send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  clip: '<path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>', camera: '<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13" r="4"/>',
  check: '<path d="m5 12 5 5 9-10"/>', checks: '<path d="m2 12 5 5 9-10M12 16l1 1 9-10"/>', crown: '<path d="m3 8 4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
  star: '<path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 3 1-6.2L3 9.7l6.2-.9z"/>', pin: '<path d="M12 22s7-6.4 7-12a7 7 0 0 0-14 0c0 5.6 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>', play: '<path d="M7 4v16l13-8z"/>',
  shield: '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/>', flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m14 6 4 4"/>', chart: '<path d="M4 20V4M4 20h16"/><path d="m7 15 4-4 3 3 5-6"/>', tools: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', block: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>', merge: '<path d="M6 3v6a6 6 0 0 0 6 6h6M15 12l3 3-3 3"/><path d="M6 21v-6"/>',
  file: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>', phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  bag2: '<path d="M6 7h12l1 13H5z"/><path d="M9 7a3 3 0 0 1 6 0"/><path d="M9 11h.01M15 11h.01"/>', cart: '<path d="M3 4h2l2.4 11h10.2L20 7H6.2"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  cert: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M7 8h10M7 12h6"/><circle cx="17" cy="17" r="3"/><path d="m15.5 19.5-.5 2.5 2-1 2 1-.5-2.5"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>', grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  apple: '<path d="M16 3c-1.5.1-3 1-3.6 2.4-.6 1.3-.3 2.6-.3 2.6s1.5.1 2.8-1A3.5 3.5 0 0 0 16 3z"/><path d="M19 16.5c-.8 1.8-2 3.8-3.6 3.8-1.4 0-1.8-.8-3.4-.8s-2.1.8-3.4.8C6.8 20.3 4 15.8 4 12c0-3.4 2.2-5 4.2-5 1.4 0 2.5.9 3.6.9 1 0 2.4-1 4-1 .7 0 2.7.2 3.9 2a4.2 4.2 0 0 0 .3 7.6z"/>',
  google: '<path d="M21 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5.1a4.4 4.4 0 0 1-1.9 2.9v2.4h3A9 9 0 0 0 21 12.2z"/><path d="M12 21a9 9 0 0 0 6.2-2.3l-3-2.4a5.6 5.6 0 0 1-8.4-2.9H3.7v2.5A9 9 0 0 0 12 21z"/><path d="M6.8 13.4a5.4 5.4 0 0 1 0-3.4V7.5H3.7a9 9 0 0 0 0 8.4z"/><path d="M12 6.6c1.4 0 2.6.5 3.6 1.4l2.7-2.7A9 9 0 0 0 3.7 7.5L6.8 10A5.4 5.4 0 0 1 12 6.6z"/>',
  vol: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>', volx: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="m17 9 5 6M22 9l-5 6"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
  y: '<path d="M4 5l5 8v6M14 5l-5 8M15 9h6M18 9v10"/>',
};
export const icon = (n, cls = '') => '<svg class="sv ' + cls + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[n] || '') + '</svg>';
export const mark = (w = 58, h = 32) => '<svg viewBox="0 0 72 40" width="' + w + '" height="' + h + '" aria-hidden="true"><defs><linearGradient id="lcg" x1="0" x2="1"><stop offset="0" stop-color="var(--mark-a)"/><stop offset=".55" stop-color="var(--mark-b)"/><stop offset="1" stop-color="var(--mark-c)"/></linearGradient></defs><path d="M18 8C9 8 4 13.5 4 20s5 12 14 12c10 0 15-12 18-12s8-12 18-12c9 0 14 5.5 14 12s-5 12-14 12c-10 0-15-12-18-12S28 8 18 8Z" fill="none" stroke="url(#lcg)" stroke-width="6.5" stroke-linejoin="round"/></svg>';
const VF = '<svg class="vf" viewBox="0 0 24 24" aria-label="Verified"><path fill="currentColor" d="m12 2 2.4 1.8 3-.2 1 2.8 2.6 1.6-.8 2.9.8 2.9-2.6 1.6-1 2.8-3-.2L12 22l-2.4-1.8-3 .2-1-2.8L3 16l.8-2.9L3 10.2l2.6-1.6 1-2.8 3 .2z"/><path d="m8 12 3 3 5-6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';

export function ago(t) {
  const s = Math.floor(Date.now() / 1000) - t;
  if (s < -60) return 'in ' + (s > -3600 ? Math.round(-s / 60) + 'm' : s > -86400 ? Math.round(-s / 3600) + 'h' : Math.round(-s / 86400) + 'd');
  if (s < 60) return 'now'; if (s < 3600) return Math.floor(s / 60) + 'm'; if (s < 86400) return Math.floor(s / 3600) + 'h'; if (s < 604800) return Math.floor(s / 86400) + 'd';
  return new Date(t * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
export const money = c => c == null ? '' : '$' + (c / 100).toFixed(2);
export const ini = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
export const avatar = (u, cls = '') => u?.story && u.handle ? '<button type="button" class="ring ' + (u.story === 'unseen' ? 'unseen' : 'seen') + '" data-act="story" data-h="' + esc(u.handle) + '" aria-label="See ' + esc(u.name) + '’s story">' + avatar0(u, cls) + '</button>' : avatar0(u, cls);
const avatar0 = (u, cls = '') => u?.avatar ? '<img class="av ' + cls + '" src="' + esc(u.avatar) + '" alt="" loading="lazy">' : '<span class="av ' + cls + '" aria-hidden="true">' + esc(ini(u?.name)) + '</span>';
export const typeLabel = { personal: 'Personal', creator: 'Creator', business: 'Business' };
export function nameLine(u, { pills = true } = {}) {
  if (!u) return '<b>Deleted member</b>';
  return '<b>' + esc(u.name) + (u.verified ? ' ' + VF : '') + '</b>' + (pills ? (u.demo ? ' <span class="pill demo">Demo</span>' : '') + (u.type && u.type !== 'personal' ? ' <span class="pill biz">' + typeLabel[u.type] + '</span>' : '') : '');
}
export const prof = u => u?.handle ? B + '/@' + u.handle : '#';
export function linkify(t) {
  return esc(t).replace(/(^|[\s(])#([A-Za-z0-9_]{2,40})/g, (m, a, tag) => a + '<a class="tag" href="' + B + '/tag/' + tag.toLowerCase() + '">#' + tag + '</a>')
    .replace(/(^|[\s(])@([a-z0-9_.]{3,24})/g, (m, a, h) => a + '<a class="at" href="' + B + '/@' + h + '">@' + h + '</a>')
    .replace(/(^|\s)(https:\/\/[^\s<]{4,200})/g, (m, a, u) => a + '<a class="tag" href="' + u + '" target="_blank" rel="noopener nofollow ugc">' + u.replace(/^https:\/\//, '').slice(0, 40) + '</a>');
}

export async function api(path, { method = 'GET', body, raw, headers = {} } = {}) {
  const h = { ...headers }; if (body !== undefined) h['Content-Type'] = 'application/json';
  const r = await fetch(path, { method, headers: h, credentials: 'same-origin', body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  let data = null; try { data = await r.json(); } catch {}
  if (!r.ok) { const e = new Error(data?.error || 'Something went wrong. Please try again.'); e.status = r.status; throw e; }
  return data;
}
let toastT;
export function toast(msg) { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); } t.textContent = msg; clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 3200); }
export const fail = e => toast(e?.message || 'Something went wrong.');
export function sheet(html, { label = 'Dialog' } = {}) {
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(label) + '">' + html + '</div>';
  bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) bg.remove(); });
  bg.addEventListener('keydown', e => { if (e.key === 'Escape') bg.remove(); });
  document.body.append(bg); setTimeout(() => bg.querySelector('input,textarea,button:not([data-close])')?.focus(), 30);
  return bg;
}
export const closeX = '<button type="button" class="ib x" data-close aria-label="Close">' + icon('x') + '</button>';
export function needSignIn() {
  if (state.me) return false;
  const s = sheet('<h2>' + mark(40, 22) + ' Join Loop Crew ' + closeX + '</h2><p class="muted">Sign in to like, comment, follow and post.</p><a class="btn block" href="' + B + '/welcome">Sign in or join</a>', { label: 'Sign in' });
  s.querySelector('a').addEventListener('click', () => s.remove()); return true;
}

// Photos straight from a camera roll: iPhone HEIC photos are turned into JPEG, and very large photos are resized,
// before upload. Safari reads HEIC itself; other browsers load a small converter only when one is needed.
const isHeic = f => /image\/hei[cf]/i.test(f.type) || /\.(heic|heif)$/i.test(f.name || '');
let heicLib = null;
function loadHeic() {
  if (window.heic2any) return Promise.resolve(window.heic2any);
  return heicLib || (heicLib = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js'; s.onload = () => res(window.heic2any); s.onerror = () => { heicLib = null; rej(new Error('Couldn’t convert that iPhone photo. Try again, or export it as a JPEG.')); }; document.head.append(s); }));
}
async function toBitmap(blob) {
  try { return await createImageBitmap(blob); } catch {}
  return await new Promise((res, rej) => { const u = URL.createObjectURL(blob), i = new Image(); i.onload = () => { res(i); setTimeout(() => URL.revokeObjectURL(u), 1000); }; i.onerror = () => { URL.revokeObjectURL(u); rej(new Error('bad')); }; i.src = u; });
}
export async function prepareImage(file) {
  if (!file.type.startsWith('image/') && !isHeic(file)) return file;
  if (file.type === 'image/gif') return file;
  let blob = file, bmp = null;
  try { bmp = await toBitmap(blob); } catch {
    if (!isHeic(file)) throw new Error('That photo couldn’t be opened. Try a JPG or PNG.');
    const lib = await loadHeic(); const out = await lib({ blob: file, toType: 'image/jpeg', quality: .88 }); blob = Array.isArray(out) ? out[0] : out; bmp = await toBitmap(blob);
  }
  const w = bmp.width, h = bmp.height, max = 2560, ok = ['image/jpeg', 'image/png', 'image/webp'].includes(blob.type);
  if (ok && w <= max && h <= max && blob.size <= 8 * 1024 * 1024) return blob === file ? file : new File([blob], (file.name || 'photo').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  const sc = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * sc); c.height = Math.round(h * sc);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const keepPng = blob.type === 'image/png' && blob.size < 8 * 1024 * 1024;
  const out = await new Promise(r => c.toBlob(r, keepPng ? 'image/png' : 'image/jpeg', .87));
  return new File([out], (file.name || 'photo').replace(/\.\w+$/, '') + (keepPng ? '.png' : '.jpg'), { type: keepPng ? 'image/png' : 'image/jpeg' });
}
const VIDEO_TYPES = { mov: 'video/quicktime', mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm' }, AUDIO_TYPES = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', aac: 'audio/aac', webm: 'audio/webm' };
/** Upload with a progress callback (0..1). Converts photos first. */
export async function uploadFile(file, { onProgress, kind } = {}) {
  let f = file;
  if (file.type.startsWith('image/') || isHeic(file)) f = await prepareImage(file);
  let type = f.type; const ext = (f.name || '').split('.').pop().toLowerCase();
  if (!type || type === 'application/octet-stream') type = (kind === 'audio' ? AUDIO_TYPES[ext] : VIDEO_TYPES[ext]) || AUDIO_TYPES[ext] || '';
  if (type === 'video/x-m4v') type = 'video/mp4'; if (type === 'audio/x-m4a' || type === 'audio/m4a') type = 'audio/mp4'; if (type === 'audio/x-wav') type = 'audio/wav'; if (type === 'audio/mp3') type = 'audio/mpeg';
  if (type.startsWith('video/') && f.size > 95 * 1024 * 1024) throw new Error('That video is over 95 MB. Trim it or share a shorter version for now.');
  return await new Promise((res, rej) => {
    const x = new XMLHttpRequest(); x.open('POST', '/api/lc/media'); x.withCredentials = true; x.setRequestHeader('Content-Type', type || 'application/octet-stream');
    x.upload.onprogress = e => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
    x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch {} if (x.status >= 200 && x.status < 300) res(d); else rej(new Error(d.error || 'Upload failed. Please try again.')); };
    x.onerror = () => rej(new Error('Upload failed. Check your connection and try again.'));
    x.send(f);
  });
}
export function pickFile(accept, multiple = false) {
  return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.onchange = () => res([...i.files]); i.click(); });
}

// ---------- posts ----------
// ---------- players: one sound at a time, official embeds ----------
export const Hub = {
  stops: new Map(), // stop function -> the element it controls
  claim(me, el) { for (const [s, owner] of [...this.stops]) if (s !== me && (!el || owner !== el)) { try { s(); } catch {} } },
  add(stop, el) { this.stops.set(stop, el || null); return stop; },
  stopAll() { for (const s of [...this.stops.keys()]) { try { s(); } catch {} } this.stops.clear(); $$('iframe[data-yt]').forEach(f => { try { f.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*'); } catch {} }); },
};
document.addEventListener('play', e => { // a native audio/video started: pause everything else
  const el = e.target; $$('audio,video').forEach(x => { if (x !== el && !x.paused) x.pause(); });
  $$('iframe[data-yt]').forEach(f => { try { f.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*'); } catch {} });
  Hub.claim(null, el);
}, true);
export function embedHtml(e, { big = false } = {}) {
  if (!e) return '';
  if (e.provider === 'youtube') return '<div class="embed video"><button type="button" class="facade" data-act="play-embed" data-src="' + esc(e.embed + '?autoplay=1&enablejsapi=1&rel=0&playsinline=1') + '" style="background-image:url(' + esc(e.thumb) + ')" aria-label="Play video"><span>' + icon('play', 'f') + '</span></button></div>';
  if (e.provider === 'vimeo') return '<div class="embed video"><iframe src="' + esc(e.embed) + '" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="Vimeo video"></iframe></div>';
  const h = e.provider === 'spotify' ? 'spotify' + (big || e.type !== 'track' ? ' big' : '') : e.provider;
  return '<div class="embed ' + h + '"><iframe src="' + esc(e.embed) + '" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" title="' + esc(providerName[e.provider]) + ' player"></iframe></div>' + (e.note ? '<p class="embed-note">' + esc(e.note) + '</p>' : '');
}
document.addEventListener('click', e => {
  const f = e.target.closest('[data-act=play-embed]'); if (!f) return;
  e.stopPropagation(); Hub.stopAll(); $$('audio,video').forEach(x => x.pause());
  const i = document.createElement('iframe'); i.src = f.dataset.src; i.dataset.yt = '1'; i.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; i.allowFullscreen = true; i.title = 'YouTube video';
  f.replaceWith(i);
}, true);
function mediaHtml(p) {
  if (!p.media.length) return p.body ? embedHtml(parseEmbed(p.body)) : '';
  const inner = '<div class="media n' + Math.min(p.media.length, 4) + '">' + p.media.slice(0, 4).map(m => m.type === 'video' ? '<video src="' + esc(m.url) + '" controls playsinline preload="metadata"></video>' : m.type === 'audio' ? '<audio src="' + esc(m.url) + '" controls></audio>' : '<img src="' + esc(m.url) + '" alt="" loading="lazy">').join('') + '</div>';
  if (p.sensitive && !p.showSensitive) return '<div class="sens">' + inner + '<button type="button" class="cover" data-act="unblur">' + icon('eye') + 'Sensitive content<small>Tap to view</small></button></div>';
  return inner;
}
function pollHtml(p) {
  if (!p.poll) return '';
  const total = p.poll.counts.reduce((a, b) => a + b, 0), voted = p.poll.mine != null;
  return '<div class="poll">' + p.poll.options.map((o, i) => { const pc = total ? Math.round(p.poll.counts[i] * 100 / total) : 0; return '<button type="button" data-act="vote" data-id="' + p.id + '" data-i="' + i + '" class="' + (p.poll.mine === i ? 'mine' : '') + '">' + (voted ? '<i style="width:' + pc + '%"></i>' : '') + '<span>' + esc(o) + '</span>' + (voted ? '<span>' + pc + '%</span>' : '') + '</button>'; }).join('') + '<small class="dim">' + total + ' vote' + (total === 1 ? '' : 's') + '</small></div>';
}
function inner(p) {
  return '<div class="post-h">' + '<a href="' + prof(p.author) + '">' + avatar(p.author) + '</a><div class="t"><a href="' + prof(p.author) + '">' + nameLine(p.author) + '</a>' + (p.collabs?.length ? ' <span class="collab-with">and ' + p.collabs.map(u => '<a href="' + prof(u) + '"><b>' + esc(u.name) + '</b></a>').join(' and ') + '</span>' : '') +
    '<small>' + (p.author?.handle ? '@' + esc(p.author.handle) + ' · ' : '') + '<a href="' + B + '/post/' + p.id + '">' + (p.scheduled ? 'Scheduled ' : '') + ago(p.at) + '</a>' + (p.edited ? ' · edited' : '') + (p.visibility === 'crew' ? ' · Crew only' : '') + (p.community ? ' · in <a href="' + B + '/c/' + esc(p.community.slug) + '">' + esc(p.community.name) + '</a>' : '') + '</small></div>' +
    '</div>' + (p.body ? '<p class="post-body">' + linkify(p.body) + '</p>' : '') + mediaHtml(p) + pollHtml(p) +
    (p.products.length ? '<div class="shopstrip">' + p.products.map(x => '<a href="' + B + '/product/' + x.id + '">' + (x.image ? '<img src="' + esc(x.image) + '" alt="">' : '') + '<span><b>' + esc(x.name) + '</b><small>' + money(x.price) + '</small></span></a>').join('') + '</div>' : '');
}
export function postCard(p, { open = false } = {}) {
  if (!p) return '';
  const isLoop = p.repostOf && !p.body;
  const show = isLoop ? p.repostOf : p;
  if (isLoop && (show.gone || !show.author)) return '';
  const head = isLoop ? '<p class="looped">' + icon('loop') + '<a href="' + prof(p.author) + '">' + esc(p.author?.name) + '</a> looped it</p>' : '';
  const quoted = !isLoop && p.repostOf && !p.repostOf.gone && p.repostOf.author ? '<div class="quoted">' + inner(p.repostOf) + '</div>' : '';
  const c = show.counts, m = show.me, own = p.me.mine;
  return '<article class="card post" data-post="' + show.id + '" data-wrap="' + p.id + '">' + head + '<div class="post-m"><button type="button" class="ib" style="position:absolute;right:-6px;top:-6px" data-act="post-menu" data-id="' + show.id + '" data-own="' + (show.me.mine ? 1 : 0) + '" data-author="' + esc(show.author?.handle || '') + '" aria-label="Post options">' + icon('more') + '</button>' + inner(show) + quoted + '</div>' +
    (show.products.length ? '<div class="post-cta"><a class="btn gold" href="' + B + '/product/' + show.products[0].id + '">' + icon('cart') + ' Shop now</a><a class="btn line" href="' + prof(show.author) + '/storefront">View storefront</a></div>' : '') +
    '<div class="acts"><button type="button" data-act="like" data-id="' + show.id + '" class="' + (m.liked ? 'on' : '') + '" aria-pressed="' + m.liked + '" aria-label="Like">' + icon('heart') + '<span>' + c.likes + '</span></button>' +
    '<button type="button" data-act="comments" data-id="' + show.id + '" aria-label="Comments">' + icon('comment') + '<span>' + c.comments + '</span></button>' +
    '<button type="button" data-act="loop" data-id="' + show.id + '" class="' + (m.looped ? 'on' : '') + '" aria-label="Loop it" title="Loop it">' + icon('loop') + '<span>' + c.loops + '</span></button>' +
    '<button type="button" data-act="save" data-id="' + show.id + '" class="save ' + (m.saved ? 'on' : '') + '" aria-pressed="' + m.saved + '" aria-label="Save">' + icon('save') + '</button></div>' +
    (open ? '<div class="comments" data-comments="' + show.id + '"></div>' : '') + '</article>';
}
export async function loadComments(box, postId) {
  box.innerHTML = '<p class="dim">Loading comments…</p>';
  try {
    const { comments } = state.me ? await api('/api/lc/posts/' + postId + '/comments') : { comments: [] };
    const top = comments.filter(c => !c.parent), kids = id => comments.filter(c => c.parent === id);
    const one = (c, reply) => '<div class="cmt' + (reply ? ' reply' : '') + '"><a href="' + prof(c.author) + '">' + avatar(c.author, 'sm') + '</a><div><div class="bub"><a href="' + prof(c.author) + '">' + nameLine(c.author, { pills: false }) + '</a><p>' + linkify(c.body) + '</p></div><div class="meta"><span>' + ago(c.at) + '</span>' +
      (state.me ? '<button type="button" data-act="reply" data-id="' + c.id + '" data-h="' + esc(c.author?.handle || '') + '">Reply</button>' : '') + (c.mine ? '<button type="button" data-act="del-comment" data-id="' + c.id + '">Delete</button>' : state.me ? '<button type="button" data-act="report" data-type="comment" data-id="' + c.id + '">Report</button>' : '') + '</div></div></div>';
    box.innerHTML = top.map(c => one(c) + kids(c.id).map(k => one(k, true)).join('')).join('') +
      (state.me ? '<form class="cmt-form" data-cform="' + postId + '">' + avatar(state.me, 'sm') + '<input class="inp" name="body" maxlength="1000" placeholder="Add a comment…" aria-label="Add a comment" autocomplete="off"><input type="hidden" name="parent"><button class="ib" aria-label="Send">' + icon('send') + '</button></form>' : '<p class="dim"><a href="' + B + '/welcome" class="tag">Sign in</a> to see and add comments.</p>');
  } catch (e) { box.innerHTML = '<p class="dim">' + esc(e.message) + '</p>'; }
}

// ---------- composer ----------
export async function composer({ community = null, quote = null, edit = null, preset = null, loop = false } = {}) {
  if (needSignIn()) return;
  const me = state.me, pro = me.type !== 'personal';
  let media = (preset?.media || []).concat(edit?.media || []).filter(m => m.url.startsWith('/api/lc/media/')).map(m => ({ key: m.url.split('/').pop(), url: m.url, kind: m.type })), poll = edit?.poll ? edit.poll.options.slice() : null, products = (edit?.products || []).map(p => p.id);
  let myProducts = [], myComms = [], templates = [];
  try { if (pro) myProducts = (await api('/api/lc/u/' + me.handle + '/products')).products; } catch {}
  try { myComms = (await api('/api/lc/communities')).mine.filter(c => c.role && c.role !== 'pending'); } catch {}
  try { if (pro) templates = (await api('/api/lc/pro')).templates; } catch {}
  const s = sheet('<h2>' + (edit ? 'Edit post' : quote ? 'Loop it with a thought' : loop ? 'New Loop' : 'Create') + closeX + '</h2>' +
    '<div class="row">' + avatar(me) + '<div>' + nameLine(me, { pills: false }) + '<br><select class="inp" name="vis" aria-label="Who can see this" style="min-height:32px;padding:4px 10px;width:auto"><option value="public">Everyone</option><option value="crew"' + (edit?.visibility === 'crew' ? ' selected' : '') + '>My crew only</option></select></div></div>' +
    (templates.length ? '<select class="inp" name="tpl" aria-label="Use a template"><option value="">Use a saved template…</option>' + templates.map(t => '<option value="' + esc(t.id) + '">' + esc(t.title) + '</option>').join('') + '</select>' : '') +
    '<textarea class="inp" name="body" maxlength="4000" placeholder="' + (quote ? 'Add your thoughts…' : 'What’s on your mind? Use #tags and @mentions') + '" aria-label="Post text" style="min-height:130px">' + esc(edit?.body || preset?.body || '') + '</textarea><div data-link></div>' +
    (quote ? '<div class="quoted">' + inner(quote) + '</div>' : '') +
    '<div class="thumbs" data-thumbs></div><div class="uprow" data-up></div><div data-pollbox></div>' +
    (myProducts.length ? '<details><summary class="dim" style="cursor:pointer">Tag products (' + myProducts.length + ')</summary><div class="chips" style="margin-top:8px">' + myProducts.map(p => '<button type="button" class="chip' + (products.includes(p.id) ? ' on' : '') + '" data-prod="' + p.id + '">' + esc(p.name) + '</button>').join('') + '</div></details>' : '') +
    (myComms.length && !quote && !edit ? '<label class="f">Post in<select class="inp" name="comm"><option value="">My profile</option>' + myComms.map(c => '<option value="' + esc(c.slug) + '"' + (community === c.slug ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select></label>' : '') +
    (!quote && !community ? '<label class="f">Collab with<small>Invite up to 3 people. Once they accept, the post shows on their profile too, with both names.</small><input class="inp" name="collabs" data-mic data-nomic autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="@handle, @handle" value="' + esc((edit?.collabs || []).map(u => '@' + u.handle).join(', ')) + '"></label>' : '') +
    (pro ? '<label class="f">Schedule<small>Leave empty to post now. Post Roulette publishes it at this time.</small><input class="inp" type="datetime-local" name="when"></label>' : '') +
    (!me.minor ? '<label class="check"><input type="checkbox" name="sens"' + (edit?.sensitive ? ' checked' : '') + '><span>Mark as sensitive (blurred until someone taps to view)</span></label>' : '') +
    '<div class="compose-acts" style="margin:0">' + (quote ? '' : '<button type="button" data-add="media">' + icon('image') + 'Photo / video</button><button type="button" data-add="audio">' + icon('music') + 'Music / sound</button><button type="button" data-add="poll">' + icon('poll') + 'Poll</button><button type="button" data-add="studio">' + icon('wand') + 'Studio</button><button type="button" data-add="spin">' + icon('loop') + 'Spin</button>') + '</div>' +
    '<div class="row">' + (pro && !quote ? '<button type="button" class="btn ghost" data-draft>Save draft</button>' : '') + '<button type="button" class="btn grow" data-post>' + (edit ? 'Save' : 'Post') + '</button></div>', { label: 'Create a post' });
  const thumbs = () => { s.querySelector('[data-thumbs]').innerHTML = media.map((m, i) => '<div class="th">' + (m.kind === 'video' ? '<video src="' + esc(m.url) + '" muted preload="metadata"></video>' : m.kind === 'audio' ? '<span style="display:grid;place-items:center;height:100%;color:var(--gold)">' + icon('music') + '</span>' : '<img src="' + esc(m.url) + '" alt="">') + '<button type="button" data-rm="' + i + '" aria-label="Remove">' + icon('x') + '</button></div>').join(''); };
  const pollBox = () => { s.querySelector('[data-pollbox]').innerHTML = poll ? '<div class="card" style="padding:12px;display:flex;flex-direction:column;gap:8px"><b>Poll</b>' + poll.map((o, i) => '<input class="inp" data-opt="' + i + '" maxlength="80" placeholder="Choice ' + (i + 1) + '" value="' + esc(o) + '">').join('') + '<div class="row">' + (poll.length < 4 ? '<button type="button" class="btn sm ghost" data-addopt>Add choice</button>' : '') + '<button type="button" class="btn sm ghost" data-rmpoll>Remove poll</button></div></div>' : ''; };
  thumbs(); pollBox();
  const linkBox = () => { // paste a YouTube / Spotify / Apple Music / SoundCloud link and it plays right in the post
    const e = media.length ? null : parseEmbed(s.querySelector('[name=body]').value);
    s.querySelector('[data-link]').innerHTML = e ? '<div class="linkprev">' + (e.thumb ? '<img src="' + esc(e.thumb) + '" alt="">' : '<span class="av">' + icon(e.kind === 'video' ? 'video' : 'music') + '</span>') + '<span><b>' + esc(providerName[e.provider]) + ' ' + (e.kind === 'video' ? 'video' : 'music') + ' recognized</b><br><small class="dim">It will play right inside your post.' + (e.note ? ' ' + esc(e.note) : '') + '</small></span></div>' : '';
  };
  linkBox();
  const upload = async (files, kind) => {
    const box = s.querySelector('[data-up]');
    for (const f of files.slice(0, 10 - media.length)) {
      const row = document.createElement('div'); row.innerHTML = '<span>' + esc(f.name || 'file') + '</span><div class="upbar"><b></b></div>'; box.append(row);
      try { const d = await uploadFile(f, { kind, onProgress: p => { row.querySelector('b').style.width = Math.round(p * 100) + '%'; } }); media.push(d); thumbs(); linkBox(); row.remove(); }
      catch (er) { row.innerHTML = '<span style="color:#ff8a8a">' + esc(f.name || 'file') + ': ' + esc(er.message) + '</span>'; }
    }
  };
  if (loop) setTimeout(async () => { const files = await pickFile('video/*', false); if (files.length) upload(files, 'video'); }, 50);
  s.addEventListener('input', e => { if (e.target.dataset.opt != null) poll[+e.target.dataset.opt] = e.target.value; if (e.target.name === 'body') linkBox(); });
  s.querySelector('[name=tpl]')?.addEventListener('change', e => { const t = templates.find(x => x.id === e.target.value); if (t) s.querySelector('[name=body]').value = t.body; });
  s.addEventListener('click', async e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.add === 'studio') { const keys = media.filter(x => x.kind === 'image' || x.kind === 'video').map(x => x.key).join(','); s.remove(); location.href = '/loopcrew/studio/?' + new URLSearchParams({ for: loop ? 'reel' : 'post', ...(edit ? { post: edit.id } : keys ? { media: keys } : {}), back: location.pathname }); return; }
    if (t.dataset.add === 'spin') { s.remove(); import('./lc-create.js').then(m => m.spinSheet()); return; }
    if (t.dataset.add === 'media') upload(await pickFile('image/*,video/*,.heic,.heif', true));
    if (t.dataset.add === 'audio') upload(await pickFile('audio/*', false), 'audio');
    if (t.dataset.add === 'poll') { poll = poll || ['', '']; pollBox(); }
    if (t.dataset.addopt != null) { poll.push(''); pollBox(); }
    if (t.dataset.rmpoll != null) { poll = null; pollBox(); }
    if (t.dataset.rm != null) { media.splice(+t.dataset.rm, 1); thumbs(); }
    if (t.dataset.prod) { const id = t.dataset.prod; products = products.includes(id) ? products.filter(x => x !== id) : [...products, id]; t.classList.toggle('on'); }
    if (t.dataset.post != null || t.dataset.draft != null) {
      const when = s.querySelector('[name=when]')?.value;
      const cf = s.querySelector('[name=collabs]'); const body = { ...(cf ? { collabs: cf.value.split(/[\s,]+/).map(x => x.replace(/^@/, '')).filter(Boolean) } : {}), body: s.querySelector('[name=body]').value, media: media.map(m => m.key), poll: poll ? { options: poll.filter(x => x.trim()) } : null, products, visibility: s.querySelector('[name=vis]').value,
        sensitive: !!s.querySelector('[name=sens]')?.checked, community: s.querySelector('[name=comm]')?.value || community || null, repostOf: quote?.id || null,
        status: t.dataset.draft != null ? 'draft' : 'published', publishAt: when ? Math.floor(new Date(when).getTime() / 1000) : null };
      if (s.querySelector('[data-up] .upbar')) return toast('Wait for your uploads to finish.');
      t.disabled = true;
      try {
        await api(edit ? '/api/lc/posts/' + edit.id : '/api/lc/posts', { method: edit ? 'PATCH' : 'POST', body });
        s.remove(); toast(body.status === 'draft' ? 'Draft saved in Post Roulette.' : body.publishAt ? 'Scheduled.' : edit ? 'Saved.' : 'Posted.');
        state.go(location.pathname, { replace: true });
      } catch (er) { fail(er); t.disabled = false; }
    }
  });
}

export function reportSheet(type, id) {
  if (needSignIn()) return;
  const R = { spam: 'Spam', harassment: 'Bullying or harassment', hate: 'Hate speech', nudity: 'Nudity or sexual content', violence: 'Violence or threats', scam: 'Scam or fraud', 'minor-safety': 'Child safety', 'self-harm': 'Self-harm', 'false-info': 'False information', other: 'Something else' };
  const s = sheet('<h2>' + icon('flag') + ' Report ' + closeX + '</h2><p class="muted">Reports are private. Loop Crew reviews them; posts with several reports are hidden until reviewed.</p><div class="chips">' + Object.entries(R).map(([k, v]) => '<button type="button" class="chip" data-r="' + k + '">' + v + '</button>').join('') + '</div><textarea class="inp" name="d" maxlength="1000" placeholder="Anything else we should know? (optional)"></textarea><button class="btn" data-send disabled>Send report</button>', { label: 'Report' });
  let reason = null;
  s.addEventListener('click', async e => {
    const c = e.target.closest('[data-r]'); if (c) { reason = c.dataset.r; s.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x === c)); s.querySelector('[data-send]').disabled = false; }
    if (e.target.closest('[data-send]')) {
      const base = type === 'post' ? '/api/lc/posts/' + id : type === 'comment' ? '/api/lc/comments/' + id : type === 'user' ? '/api/lc/u/' + id : type === 'product' ? '/api/lc/products/' + id : '/api/lc/messages/' + id;
      try { await api(base + '/report', { method: 'POST', body: { reason, details: s.querySelector('[name=d]').value } }); s.remove(); toast('Thanks. We’ll review it.'); } catch (er) { fail(er); }
    }
  });
}
