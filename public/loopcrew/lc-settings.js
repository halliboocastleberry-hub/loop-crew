// Loop Crew — Edit profile & settings. Same look and buttons as the rest of the app, grouped into clear sections.
import { $, $$, esc, B, state, icon, api, toast, fail, avatar, store, uploadFile, pickFile, typeLabel } from './lc-core.js';
import { MOODS, locationList } from './lc-me.js';
import { songPicker, voiceRecorder, playerHtml, mountPlayer } from './lc-extra.js';

export const THEMES = [
  ['twilight', 'Neon', 'linear-gradient(135deg,#9b5cff,#3fa9ff)'], ['ruby', 'Ruby', 'linear-gradient(135deg,#ff4a4a,#ff8a70)'], ['ocean', 'Ocean', 'linear-gradient(135deg,#2a7bff,#2fe0ff)'],
  ['emerald', 'Emerald', 'linear-gradient(135deg,#12b874,#7cf5c2)'], ['rose', 'Rose', 'linear-gradient(135deg,#ff3ea0,#a855f7)'], ['mono', 'Mono', 'linear-gradient(135deg,#f5f5f5,#6b6b6b)'], ['crown', 'Crown (red & gold)', 'linear-gradient(135deg,#d81f26,#e7b75f)'],
];
const SECTIONS = [['profile', 'user', 'Profile'], ['music', 'music', 'Music, voice & video'], ['look', 'sparkle', 'Look'], ['privacy', 'shield', 'Privacy & safety'], ['notifications', 'bell', 'Notifications'], ['account', 'lock', 'Account']];
const go = (p, o) => state.go(p, o);

export async function settings(m, { refreshMe }) {
  await refreshMe(); const me = state.me;
  const tab = new URLSearchParams(location.search).get('tab') || (location.hash === '#type' ? 'profile' : 'profile');
  const save = async (body, msg) => { try { await api('/api/lc/me', { method: 'PATCH', body }); await refreshMe(); toast(msg || 'Saved.'); return true; } catch (er) { fail(er); return false; } };
  m.innerHTML =
    '<section class="card set-head"><div class="banner">' + (me.banner ? '<img src="' + esc(me.banner) + '" alt=""' + (me.bannerPos ? ' style="object-position:' + me.bannerPos.x + '% ' + me.bannerPos.y + '%;transform:scale(' + me.bannerPos.z + ');transform-origin:' + me.bannerPos.x + '% ' + me.bannerPos.y + '%"' : '') + '>' : '') + '<button class="btn sm" data-act="up-banner">' + icon('image') + 'Change background</button></div>' +
    '<div class="row who-edit"><div class="prof-av-wrap"><div class="prof-av">' + (me.avatar ? '<img src="' + esc(me.avatar) + '" alt="">' : esc((me.name || '?')[0])) + '</div><button class="cam" data-act="up-avatar" aria-label="Change profile picture">' + icon('camera') + '</button></div>' +
    '<div class="grow" style="padding-bottom:6px"><h1 style="margin:0;font-size:1.5rem">Edit profile</h1><span class="dim">@' + esc(me.handle) + ' · ' + typeLabel[me.type] + '</span></div><a class="btn line" href="' + B + '/@' + esc(me.handle) + '">' + icon('eye') + 'View profile</a></div></section>' +
    '<nav class="tabs set-tabs" aria-label="Settings sections">' + SECTIONS.map(([k, i, l]) => '<a href="' + B + '/settings?tab=' + k + '" class="' + (k === tab ? 'on' : '') + '">' + l + '</a>').join('') + '</nav><div id="setp"></div><p><a href="/dashboard#directory">Explore SiteStyles Apps</a></p>';
  const box = $('#setp');

  if (tab === 'profile') {
    box.innerHTML = '<section class="card set" id="type"><h2 class="card-h">' + icon('user') + 'Profile type</h2><p class="dim" style="margin:0">Switch any time. Your posts, followers, messages and history stay. Every type gets music, Voice Intro, videos, Stories, Notes and links. Creator and business add tools.</p><div class="types">' +
      [['personal', 'user', 'Personal', 'Share and connect'], ['creator', 'sparkle', 'Creator', 'Analytics, affiliate links, collabs, Post Roulette'], ['business', 'store', 'Business', 'Storefront, classes, business info, analytics']].map(([k, i, l, d]) => '<button type="button" data-act="set-type" data-t="' + k + '" class="' + (me.type === k ? 'on' : '') + '" aria-pressed="' + (me.type === k) + '">' + icon(i) + '<b>' + l + '</b><small>' + d + '</small></button>').join('') + '</div></section>' +
      '<form class="card set" data-prof><h2 class="card-h">' + icon('edit') + 'About you</h2><div class="set-grid">' +
      '<label class="f">Name<input class="inp" name="nm" maxlength="60" value="' + esc(me.name) + '"></label><label class="f">Handle<input class="inp" name="handle" maxlength="24" value="' + esc(me.handle) + '"></label>' +
      '<label class="f full">Bio<textarea class="inp" name="bio" maxlength="300">' + esc(me.bio) + '</textarea></label>' +
      '<label class="f">Location<small>Pick one or type your own</small><input class="inp" name="location" maxlength="60" list="' + locationList() + '" autocomplete="off" value="' + esc(me.location) + '" placeholder="City, or anywhere you like"></label><label class="f">Mood<small>Also on your profile: tap Mood &amp; Note</small><input class="inp" name="mood" maxlength="40" list="lc-moods" value="' + esc(me.mood) + '" placeholder="Feeling…"><datalist id="lc-moods">' + MOODS.map(([e, l]) => '<option value="' + e + ' ' + l + '">').join('') + '</datalist></label>' +
      '<label class="f full">Interests<small>Separate with commas</small><input class="inp" name="interests" value="' + esc(me.interests.join(', ')) + '"></label></div>' +
      '<h3 style="margin:6px 0 0">Links</h3><p class="dim" style="margin:0">Your website, socials or anything else. Links must start with https://</p><div data-links style="display:flex;flex-direction:column;gap:8px">' + [...me.links, { label: '', url: '' }, { label: '', url: '' }].slice(0, Math.max(3, me.links.length + 1)).map(l => '<div class="row"><input class="inp" data-ll maxlength="40" placeholder="Label" value="' + esc(l.label) + '" style="max-width:180px"><input class="inp" data-lu placeholder="https://" value="' + esc(l.url || '') + '"></div>').join('') + '</div><button type="button" class="btn sm ghost" data-addlink style="align-self:flex-start">' + icon('plus') + 'Add a link</button>' +
      (me.type !== 'personal' ? '<h3 style="margin:6px 0 0">' + (me.type === 'business' ? 'Business info' : 'Website, booking &amp; about') + '</h3><p class="dim" style="margin:0">Shows on your profile’s About tab. Your website also shows under your bio.</p><div class="set-grid"><label class="f">Category<input class="inp" name="bcat" value="' + esc(me.biz.category || '') + '"></label><label class="f">Hours<input class="inp" name="bhours" value="' + esc(me.biz.hours || '') + '"></label><label class="f">Service area<input class="inp" name="barea" value="' + esc(me.biz.area || '') + '"></label><label class="f">Website<input class="inp" name="bweb" value="' + esc(me.biz.website || '') + '" placeholder="https://"></label><label class="f full">Booking link<input class="inp" name="bbook" value="' + esc(me.biz.booking || '') + '" placeholder="https://"></label><label class="f full">About the business<textarea class="inp" name="babout" maxlength="600">' + esc(me.biz.about || '') + '</textarea></label></div>' : '') +
      '<div class="set-actions"><a class="btn ghost" href="' + B + '/@' + esc(me.handle) + '">Cancel</a><button class="btn">Save profile</button></div></form>';
    const f = $('[data-prof]');
    f.querySelector('[data-addlink]').onclick = () => f.querySelector('[data-links]').insertAdjacentHTML('beforeend', '<div class="row"><input class="inp" data-ll maxlength="40" placeholder="Label" style="max-width:180px"><input class="inp" data-lu placeholder="https://"></div>');
    f.addEventListener('submit', e => {
      e.preventDefault();
      const links = $$('[data-links] .row', f).map(r => ({ label: r.querySelector('[data-ll]').value, url: r.querySelector('[data-lu]').value.trim() })).filter(l => l.url).map(l => ({ ...l, url: /^https?:\/\//.test(l.url) ? l.url.replace(/^http:/, 'https:') : 'https://' + l.url }));
      const body = { name: f.nm.value, handle: f.handle.value, bio: f.bio.value, interests: f.interests.value.split(',').map(s => s.trim()).filter(Boolean), location: f.location.value, mood: f.mood.value, links };
      if (f.bcat) body.biz = { category: f.bcat.value, hours: f.bhours.value, area: f.barea.value, website: f.bweb.value, booking: f.bbook.value, about: f.babout.value };
      save(body, 'Profile saved.');
    });
    if (location.hash === '#type') $('#type').scrollIntoView();
  }

  if (tab === 'music') {
    const paint = () => {
      const me2 = state.me;
      box.innerHTML = '<section class="card set"><h2 class="card-h">' + icon('music') + 'Profile song</h2><p class="dim" style="margin:0">Search, paste a link, or upload your own. It plays right on your profile; visitors can pause or mute it.</p>' +
        (me2.song ? playerHtml('song', me2.song, 'Your song (preview)') : '<p class="muted" style="margin:0">No song yet.</p>') +
        '<div class="row wrap"><button class="btn" data-pick>' + icon('search') + (me2.song ? 'Change song' : 'Pick a song') + '</button>' + (me2.song ? '<button class="btn ghost" data-rmsong>Remove song</button>' : '') + '</div></section>' +
        '<section class="card set"><h2 class="card-h">' + icon('mic') + 'Voice Intro</h2><p class="dim" style="margin:0">Record a short hello in your own voice so visitors hear the real you. Free, no Missy coins.</p>' +
        (me2.voiceIntro ? playerHtml('voice', { provider: 'upload', url: me2.voiceIntro, title: 'Your Voice Intro' }, 'Preview') : '') +
        '<div class="row wrap"><button class="btn" data-rec>' + icon('mic') + (me2.voiceIntro ? 'Record again' : 'Record a Voice Intro') + '</button>' + (me2.voiceIntro ? '<button class="btn ghost" data-rmvoice>Delete</button>' : '') + '</div></section>' +
        '<section class="card set"><h2 class="card-h">' + icon('play') + 'When someone visits my profile, play</h2><div class="chips">' + [['song', 'My song'], ['voice', 'My Voice Intro'], ['off', 'Nothing']].map(([k, l]) => '<button type="button" class="chip' + (me2.autoplay === k ? ' on' : '') + '" data-auto="' + k + '">' + l + '</button>').join('') + '</div><p class="dim" style="margin:0">Browsers only allow sound once a visitor has tapped something, so on a first visit they may see a glowing play button instead.</p></section>' +
        '<section class="card set"><h2 class="card-h">' + icon('video') + (me2.type === 'business' ? 'Business intro or commercial' : 'Profile video') + '</h2><p class="dim" style="margin:0">Upload a video (up to 95 MB) or paste a YouTube or Vimeo link. It shows near the top of your profile.</p>' +
        (me2.profileVideo ? (me2.profileVideo.provider === 'upload' ? '<video src="' + esc(me2.profileVideo.url) + '" controls playsinline style="width:100%;max-height:360px;border-radius:14px;background:#000"></video>' : '<p class="muted" style="margin:0">' + esc(me2.profileVideo.url) + '</p>') : '') +
        '<div class="row wrap"><button class="btn" data-upvid>' + icon('video') + 'Upload a video</button><input class="inp grow" data-vlink placeholder="or paste a YouTube or Vimeo link" style="min-width:220px"><button class="btn ghost" data-vsave>Use link</button>' + (me2.profileVideo ? '<button class="btn ghost" data-rmvid>Remove</button>' : '') + '</div><div class="uprow" data-vup></div>' +
        (me2.type === 'business' ? '<p class="dim" style="margin:0">Business accounts: use music you have commercial rights to.</p>' : '') + '</section>' +
        '<section class="card set"><h2 class="card-h">' + icon('vol') + 'On other people’s profiles</h2><label class="check"><input type="checkbox" data-visit' + (store.get('lc-autoplay') === 'off' ? '' : ' checked') + '><span>Let profile songs and Voice Intros start when I visit</span></label></section>';
      mountPlayer(box.querySelector('[data-player=song]'), me2.song); mountPlayer(box.querySelector('[data-player=voice]'), { provider: 'upload', url: me2.voiceIntro });
    };
    paint();
    box.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-pick')) songPicker(async pick => { if (await save({ song: pick.key ? { key: pick.key, title: pick.title } : { url: pick.url, title: pick.title, artist: pick.artist, thumb: pick.thumb } }, 'Profile song saved.')) paint(); });
      if (b.hasAttribute('data-rmsong')) { if (await save({ song: null }, 'Song removed.')) paint(); }
      if (b.hasAttribute('data-rec')) voiceRecorder(async d => { if (await save({ voiceIntro: d.key }, 'Voice Intro saved.')) paint(); });
      if (b.hasAttribute('data-rmvoice')) { if (await save({ voiceIntro: null }, 'Voice Intro deleted.')) paint(); }
      if (b.dataset.auto) { if (await save({ autoplay: b.dataset.auto })) paint(); }
      if (b.hasAttribute('data-vsave')) { const v = box.querySelector('[data-vlink]').value; if (v && await save({ profileVideo: v }, 'Video saved.')) paint(); }
      if (b.hasAttribute('data-rmvid')) { if (await save({ profileVideo: null }, 'Video removed.')) paint(); }
      if (b.hasAttribute('data-upvid')) {
        const [f] = await pickFile('video/*'); if (!f) return; const up = box.querySelector('[data-vup]'); up.innerHTML = '<span>' + esc(f.name) + '</span><div class="upbar"><b></b></div>';
        try { const d = await uploadFile(f, { onProgress: p => { up.querySelector('b').style.width = Math.round(p * 100) + '%'; } }); if (await save({ profileVideo: d.key }, 'Video saved.')) paint(); } catch (er) { up.innerHTML = '<span style="color:#ff8a8a">' + esc(er.message) + '</span>'; }
      }
    });
    box.addEventListener('change', e => { if (e.target.matches('[data-visit]')) { store.set('lc-autoplay', e.target.checked ? 'on' : 'off'); toast('Saved on this device.'); } });
  }

  if (tab === 'look') {
    const cur = document.documentElement.dataset.theme || 'twilight';
    box.innerHTML = '<section class="card set"><h2 class="card-h">' + icon('sparkle') + 'Look</h2><p class="dim" style="margin:0">Pick the colors for your Loop Crew. Visitors also see your profile in your look.</p><div class="themes">' + THEMES.map(([k, l, g]) => '<button type="button" data-act="set-theme" data-t="' + k + '" class="' + (cur === k ? 'on' : '') + '"><span class="sw" style="background:' + g + '"></span>' + esc(l) + '</button>').join('') + '</div>' +
      '<label class="check"><input type="checkbox" data-plooks' + (store.get('lc-profile-looks') === 'off' ? '' : ' checked') + '><span>Show other people’s profiles in their own look</span></label></section>';
    box.addEventListener('change', e => { if (e.target.matches('[data-plooks]')) store.set('lc-profile-looks', e.target.checked ? 'on' : 'off'); });
  }

  if (tab === 'privacy') {
    box.innerHTML = '<form class="card set" data-priv><h2 class="card-h">' + icon('shield') + 'Privacy &amp; safety</h2>' +
      (me.minor ? '<p class="banner-note">' + icon('shield') + 'Teen accounts stay private, only get messages from people they’ve approved, and don’t see sensitive content.</p>' : '<label class="check"><input type="checkbox" name="priv"' + (me.privacy === 'private' ? ' checked' : '') + '><span>Private profile: people must ask to tap in, and only they see your posts and stories</span></label>') +
      '<label class="f">Who can message me<select class="inp" name="dm">' + [['everyone', 'Everyone'], ['crew', 'Only people who tap in with me'], ['nobody', 'No one']].filter(o => !me.minor || o[0] !== 'everyone').map(([k, l]) => '<option value="' + k + '"' + (me.dmFrom === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
      (me.minor ? '' : '<label class="check"><input type="checkbox" name="sens"' + (me.sensitiveOk ? ' checked' : '') + '><span>Show sensitive content without blur</span></label>') +
      '<label class="f">Muted topics<small>Hide posts with these #tags from your feeds</small><input class="inp" name="muted" value="' + esc((me.feedPrefs.muted || []).join(', ')) + '"></label>' +
      '<div class="set-actions"><a class="btn ghost" href="' + B + '/connections?tab=blocked">Blocked accounts</a><button class="btn">Save</button></div></form>';
    $('[data-priv]').addEventListener('submit', e => { e.preventDefault(); const f = e.target; save({ ...(f.priv ? { privacy: f.priv.checked ? 'private' : 'public' } : {}), dmFrom: f.dm.value, ...(f.sens ? { sensitiveOk: f.sens.checked } : {}), feedPrefs: { ...me.feedPrefs, muted: f.muted.value.split(',').map(s => s.trim().replace(/^#/, '')).filter(Boolean) } }); });
  }

  if (tab === 'notifications') {
    box.innerHTML = '<form class="card set" data-notif><h2 class="card-h">' + icon('bell') + 'Notify me about</h2><div class="set-grid">' + [['like', 'Likes'], ['comment', 'Comments and replies'], ['mention', 'Mentions'], ['loop', 'Loops of my posts'], ['follow', 'Tap ins and tap-in requests'], ['top10', 'Top 10 requests and answers'], ['message', 'Messages'], ['story', 'Story likes and replies'], ['note', 'Replies to my Crew Notes'], ['community', 'Community activity'], ['collab', 'Collab invites'], ['review', 'Product reviews'], ['class', 'Class enrollments']].map(([k, l]) => '<label class="check"><input type="checkbox" name="' + k + '"' + (me.notifPrefs[k] === false ? '' : ' checked') + '><span>' + l + '</span></label>').join('') + '</div><p class="dim" style="margin:0">These are Loop Crew notifications only. SiteStyles Headquarters business alerts stay in your HQ.</p><div class="set-actions"><button class="btn">Save</button></div></form>';
    $('[data-notif]').addEventListener('submit', e => { e.preventDefault(); const n = {}; $$('input[type=checkbox]', e.target).forEach(i => { if (!i.checked) n[i.name] = false; }); save({ notifPrefs: n }); });
  }

  if (tab === 'account') {
    box.innerHTML = '<section class="card set"><h2 class="card-h">' + icon('lock') + 'Account</h2><p class="dim" style="margin:0">Signed in as ' + esc(me.email) + '. You sign in with a one-time email code, so there’s no password to lose. Phone, Google, Apple and Yahoo sign-in are coming soon.</p>' +
      '<div class="row wrap"><button class="btn ghost" data-act="signout">' + icon('logout') + 'Sign out</button><button class="btn ghost" data-act="signout-all">Sign out everywhere</button></div>' +
      '<div class="row wrap"><a class="dim" href="' + B + '/terms">Terms</a><a class="dim" href="' + B + '/privacy">Privacy</a><a class="dim" href="' + B + '/safety">Safety</a></div>' +
      '<div class="set-actions" style="justify-content:flex-start"><button class="btn ghost" style="color:#ff8a8a" data-act="delete-account">' + icon('trash') + 'Delete my account</button></div></section>';
  }
}
