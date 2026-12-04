// Loop Crew — Stories, Crew Notes, profile players (song, Voice Intro, intro video), song picker,
// voice recorder, Post Roulette spin wheel and the Notification Center.
import { $, $$, esc, B, state, icon, api, toast, fail, sheet, closeX, avatar, nameLine, prof, ago, uploadFile, pickFile, store, Hub, embedHtml, parseEmbed, providerName, composer } from './lc-core.js';

const go = (p, o) => state.go(p, o);
const AUD = [['everyone', 'Everyone'], ['crew', 'My crew'], ['top10', 'Top 10 only']];
export const audSelect = (name, v) => '<select class="inp" name="' + name + '" aria-label="Who can see this">' + AUD.map(([k, l]) => '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>';

// ======================= Stories =======================
export async function storyTray(box) {
  if (!state.me) { box.remove(); return; }
  try {
    const d = await api('/api/lc/stories'); const me = d.me;
    const mine = d.tray.find(x => x.mine);
    box.innerHTML = '<div class="stories" role="list">' +
      '<div class="st add" role="listitem"><button type="button" class="st" data-act="' + (mine ? 'story' : 'story-add') + '" data-h="' + esc(me.handle) + '" aria-label="' + (mine ? 'See your story' : 'Add to your story') + '">' + (mine ? '<span class="ring ' + mine.story + '">' + avatar({ ...me, story: null }) + '</span>' : avatar({ ...me, story: null })) + '<span class="t">Your story</span></button><i role="button" tabindex="0" data-act="story-add" aria-label="Add to your story">' + icon('plus') + '</i></div>' +
      d.tray.filter(x => !x.mine).map(u => '<button type="button" class="st" role="listitem" data-act="story" data-h="' + esc(u.handle) + '" data-tray="1"><span class="ring ' + u.story + '">' + avatar({ ...u, story: null }) + '</span><span class="t">' + esc(u.name.split(' ')[0]) + '</span></button>').join('') + '</div>';
    state.tray = d.tray.map(u => u.handle);
  } catch { box.innerHTML = ''; }
}
export async function addStory(preset = null) { // preset: {key,url,kind} from Studio, already uploaded
  const [f] = preset ? [null] : await pickFile('image/*,video/*,.heic,.heif'); if (!f && !preset) return;
  const s = sheet('<h2>' + icon('plus') + ' Add to your story' + closeX + '</h2><div class="uprow"><span>Uploading…</span><div class="upbar"><b></b></div></div><div data-prev></div><label class="f">Caption<small>Optional</small><input class="inp" name="cap" maxlength="140"></label><label class="f">Who can see it' + audSelect('aud', state.me.privacy === 'private' ? 'crew' : 'everyone') + '</label><p class="dim" style="margin:0">Stories disappear after 24 hours.</p><button class="btn" data-go disabled>Share to story</button>', { label: 'Add to your story' });
  let key = null;
  try {
    const d = preset || await uploadFile(f, { onProgress: p => { const b = s.querySelector('.upbar b'); if (b) b.style.width = Math.round(p * 100) + '%'; } });
    key = d.key; s.querySelector('.uprow').remove();
    s.querySelector('[data-prev]').innerHTML = d.kind === 'video' ? '<video src="' + esc(d.url) + '" style="width:100%;max-height:340px;border-radius:14px;background:#000" muted playsinline controls></video>' : '<img src="' + esc(d.url) + '" alt="" style="width:100%;max-height:340px;object-fit:contain;border-radius:14px;background:#000">';
    s.querySelector('[data-go]').disabled = false;
  } catch (er) { s.querySelector('.uprow').innerHTML = '<span style="color:#ff8a8a">' + esc(er.message) + '</span>'; }
  s.querySelector('[data-go]').onclick = async () => { try { await api('/api/lc/stories', { method: 'POST', body: { media: key, caption: s.querySelector('[name=cap]').value, audience: s.querySelector('[name=aud]').value } }); s.remove(); toast('Added to your story.'); go(location.pathname + location.search, { replace: true }); } catch (er) { fail(er); } };
}
export async function openStories(handle, { fromTray = false } = {}) {
  Hub.stopAll();
  let d; try { d = await api('/api/lc/stories/u/' + encodeURIComponent(handle)); } catch (er) { return fail(er); }
  if (!d.stories.length) return toast('That story has ended.');
  let i = d.mine ? 0 : Math.max(0, d.stories.findIndex(x => !x.seen)), timer = null, start = 0, dur = 5000, paused = false, left = 0;
  const bg = document.createElement('div'); bg.className = 'sv-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-label', d.owner.name + '’s story');
  document.body.append(bg);
  const close = () => { clearTimeout(timer); bg.remove(); document.removeEventListener('keydown', key); const box = $('[data-tray-box]'); if (box) storyTray(box); };
  const nextUser = () => { if (!fromTray || !state.tray) return close(); const k = state.tray.indexOf(handle); const n = state.tray[k + 1]; close(); if (n) openStories(n, { fromTray: true }); };
  const key = e => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); };
  document.addEventListener('keydown', key);
  const step = n => { clearTimeout(timer); i += n; if (i < 0) i = 0; if (i >= d.stories.length) return nextUser(); show(); };
  const tick = () => { const b = bg.querySelectorAll('.sv-bars b')[i]; if (!b) return; const p = Math.min(1, (Date.now() - start) / dur); b.style.width = p * 100 + '%'; if (p < 1 && !paused) timer = setTimeout(tick, 50); else if (!paused) step(1); };
  function show() {
    const s = d.stories[i];
    bg.innerHTML = '<div class="sv-box"><div class="sv-media">' + (s.type === 'video' ? '<video src="' + esc(s.url) + '" playsinline autoplay></video>' : '<img src="' + esc(s.url) + '" alt="">') + '</div>' +
      '<div class="sv-top"><div class="sv-bars">' + d.stories.map((x, k) => '<i><b style="width:' + (k < i ? 100 : 0) + '%"></b></i>').join('') + '</div><div class="row"><a href="' + prof(d.owner) + '" data-close-story class="who grow" style="color:#fff">' + avatar({ ...d.owner, story: null }, 'sm') + '<span class="t"><b>' + esc(d.owner.name) + '</b><small style="color:#ddd">' + ago(s.at) + (d.mine ? ' · ' + (AUD.find(a => a[0] === s.audience)?.[1] || '') : '') + '</small></span></a>' +
      '<button class="ib" data-sv="pause" aria-label="Pause">' + icon(paused ? 'play' : 'pause') + '</button>' + (!d.mine ? '<button class="ib" data-sv="report" aria-label="Report story">' + icon('flag') + '</button>' : '') + '<button class="ib" data-sv="close" aria-label="Close">' + icon('x') + '</button></div></div>' +
      '<button class="sv-tap l" data-sv="prev" aria-label="Previous"></button><button class="sv-tap r" data-sv="next" aria-label="Next"></button>' +
      (s.caption ? '<div class="sv-cap">' + esc(s.caption) + '</div>' : '') +
      '<div class="sv-bot">' + (d.mine ? '<button class="btn sm ghost" data-sv="viewers">' + icon('eye') + 'Seen by ' + (s.views || 0) + '</button><span class="grow"></span><button class="ib" data-sv="delete" aria-label="Delete story">' + icon('trash') + '</button>'
        : (d.canReply ? '<input data-sv-reply placeholder="Reply to ' + esc(d.owner.name.split(' ')[0]) + '…" maxlength="500" aria-label="Reply privately">' : '<span class="grow"></span>') + '<button class="ib ' + (s.liked ? 'on' : '') + '" data-sv="like" aria-label="Like story">' + icon('heart') + '</button>') + '</div></div>';
    const v = bg.querySelector('video');
    paused = false; start = Date.now();
    if (v) { v.onloadedmetadata = () => { dur = Math.min(60, v.duration || 15) * 1000; start = Date.now(); }; v.play().catch(() => {}); dur = 15000; } else dur = 5000;
    tick();
    if (!s.seen && !d.mine) { s.seen = true; api('/api/lc/stories/' + s.id + '/view', { method: 'POST' }).catch(() => {}); }
    const inp = bg.querySelector('[data-sv-reply]');
    if (inp) {
      inp.addEventListener('focus', () => { paused = true; left = Date.now() - start; v?.pause(); });
      inp.addEventListener('blur', () => { if (!inp.value) { paused = false; start = Date.now() - left; v?.play().catch(() => {}); tick(); } });
      inp.addEventListener('keydown', async e => { if (e.key !== 'Enter' || !inp.value.trim()) return; try { await api('/api/lc/stories/' + s.id + '/reply', { method: 'POST', body: { text: inp.value } }); inp.value = ''; inp.blur(); toast('Reply sent to their messages.'); } catch (er) { fail(er); } });
    }
  }
  bg.addEventListener('click', async e => {
    if (e.target.closest('[data-close-story]')) { close(); return; }
    const b = e.target.closest('[data-sv]'); if (!b) return; const s = d.stories[i];
    const a = b.dataset.sv;
    if (a === 'close') close();
    if (a === 'next') step(1);
    if (a === 'prev') step(-1);
    if (a === 'pause') { paused = !paused; const v = bg.querySelector('video'); if (paused) { left = Date.now() - start; v?.pause(); clearTimeout(timer); } else { start = Date.now() - left; v?.play().catch(() => {}); tick(); } b.innerHTML = icon(paused ? 'play' : 'pause'); b.setAttribute('aria-label', paused ? 'Play' : 'Pause'); }
    if (a === 'like') { try { const r = await api('/api/lc/stories/' + s.id + '/like', { method: 'POST' }); s.liked = r.liked; b.classList.toggle('on', r.liked); } catch (er) { fail(er); } }
    if (a === 'delete') { if (!confirm('Delete this story?')) return; await api('/api/lc/stories/' + s.id, { method: 'DELETE' }); d.stories.splice(i, 1); if (!d.stories.length) return close(); if (i >= d.stories.length) i = d.stories.length - 1; show(); }
    if (a === 'report') { paused = true; clearTimeout(timer); const why = prompt('Why are you reporting this story? (spam, harassment, nudity, violence, other)'); if (why) { await api('/api/lc/stories/' + s.id + '/report', { method: 'POST', body: { reason: why.toLowerCase().split(' ')[0], details: why } }).catch(() => {}); toast('Thanks. We’ll review it.'); } paused = false; start = Date.now() - left; tick(); }
    if (a === 'viewers') {
      paused = true; clearTimeout(timer); bg.querySelector('video')?.pause();
      const r = await api('/api/lc/stories/' + s.id + '/viewers');
      const sh = sheet('<h2>' + icon('eye') + ' Seen by ' + r.viewers.length + closeX + '</h2><div class="list">' + (r.viewers.map(v => '<div class="li"><a class="who grow" href="' + prof(v) + '">' + avatar(v, 'sm') + '<span class="t">' + nameLine(v) + '<small>' + ago(v.at) + '</small></span></a>' + (v.liked ? '<span style="color:var(--accent2)">' + icon('heart', 'f') + '</span>' : '') + '</div>').join('') || '<p class="dim">No views yet.</p>') + '</div>', { label: 'Story viewers' });
      sh.addEventListener('click', ev => { if (ev.target.closest('a')) close(); });
    }
  });
  show();
}

// ======================= Crew Notes =======================
export async function notesRow(box) {
  try {
    const d = await api('/api/lc/notes'), me = state.me, mine = d.notes.find(n => n.mine);
    box.innerHTML = '<div class="notes-row" aria-label="Crew Notes">' +
      '<button type="button" class="note" data-act="note-mine"><span class="bub' + (mine ? '' : ' empty') + '">' + esc(mine ? mine.text : 'Leave a note') + '</span>' + avatar({ ...me, story: null }) + '<span>Your note</span></button>' +
      d.notes.filter(n => !n.mine).map(n => '<button type="button" class="note" data-act="note-open" data-h="' + esc(n.user.handle) + '" data-text="' + esc(n.text) + '" data-name="' + esc(n.user.name) + '"><span class="bub">' + esc(n.text) + '</span>' + avatar({ ...n.user, story: null }) + '<span>' + esc(n.user.name.split(' ')[0]) + '</span></button>').join('') + '</div>';
    box._mine = mine;
  } catch { box.innerHTML = ''; }
}
export function noteMine(box) {
  const mine = box?._mine;
  const s = sheet('<h2>Crew Note' + closeX + '</h2><p class="dim" style="margin:0">Share a quick thought, what you’re working on, or a new drop. Notes last 24 hours and show above your picture in Messages.</p><input class="inp" name="t" maxlength="80" placeholder="What’s on your mind?" value="' + esc(mine?.text || '') + '"><label class="f">Who can see it' + audSelect('aud', mine?.audience || 'everyone') + '</label><div class="row">' + (mine ? '<button class="btn ghost" data-del>Delete note</button>' : '') + '<button class="btn grow" data-go>' + (mine ? 'Update note' : 'Share note') + '</button></div>', { label: 'Crew Note' });
  s.querySelector('[data-go]').onclick = async () => { try { await api('/api/lc/notes', { method: 'PUT', body: { text: s.querySelector('[name=t]').value, audience: s.querySelector('[name=aud]').value } }); s.remove(); toast('Note shared.'); notesRow(box); } catch (er) { fail(er); } };
  s.querySelector('[data-del]')?.addEventListener('click', async () => { await api('/api/lc/notes', { method: 'DELETE' }); s.remove(); toast('Note deleted.'); notesRow(box); });
}
export function noteOpen(t) {
  const s = sheet('<h2>' + esc(t.dataset.name) + closeX + '</h2><div class="card" style="background:var(--bg2);font-size:1.05rem">“' + esc(t.dataset.text) + '”</div><input class="inp" name="r" maxlength="500" placeholder="Reply privately…"><button class="btn" data-go>' + icon('send') + 'Send reply</button>', { label: 'Crew Note' });
  s.querySelector('[data-go]').onclick = async () => { try { const d = await api('/api/lc/notes/' + t.dataset.h + '/reply', { method: 'POST', body: { text: s.querySelector('[name=r]').value } }); s.remove(); go(B + '/messages/' + d.convo); } catch (er) { fail(er); } };
}

// ======================= Profile players =======================
let ytApi = null;
const loadYT = () => ytApi || (ytApi = new Promise(res => { if (window.YT?.Player) return res(window.YT); const prev = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { prev?.(); res(window.YT); }; const sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; document.head.append(sc); }));
const fmt = s => !isFinite(s) ? '0:00' : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const visitorMuted = () => store.get('lc-autoplay') === 'off';
/** song: {provider,url,id,embed,title,artist,thumb}; returns controller */
export function playerHtml(kind, song, label) {
  if (!song) return '';
  if (kind === 'song' && song.provider && !['youtube', 'upload'].includes(song.provider)) // Spotify / Apple / SoundCloud: their own official player
    return '<div class="player embedded"><small class="dim">' + esc(label) + ' · ' + esc(providerName[song.provider] || '') + '</small>' + embedHtml(parseEmbed(song.url)) + '</div>';
  if (kind === 'song' && !song.provider) return '<div class="player">' + '<span class="art">' + icon('music') + '</span><span class="meta"><small>' + esc(label) + '</small><b>' + esc(song.title) + '</b><small>Add a link or upload in Edit Profile so it plays.</small></span></div>';
  const art = song.provider === 'youtube' ? '<div class="yt" data-ytbox></div>' : '<span class="art">' + (song.thumb ? '<img src="' + esc(song.thumb) + '" alt="">' : icon(kind === 'voice' ? 'mic' : 'music')) + '</span>';
  return '<div class="player" data-player="' + kind + '">' + art + '<div class="meta"><small>' + esc(label) + (song.provider === 'youtube' ? ' · YouTube' : '') + '</small><b>' + esc(song.title || (kind === 'voice' ? 'Voice Intro' : 'Song')) + '</b>' + (song.artist ? '<small>' + esc(song.artist) + '</small>' : '') +
    '<div class="bar"><span class="tm" data-cur>0:00</span><input type="range" min="0" max="1000" value="0" data-seek aria-label="Playback position"><span class="tm" data-dur>0:00</span><button class="ib" data-mute aria-label="Mute">' + icon('vol') + '</button><input type="range" class="vol" min="0" max="100" value="80" data-vol aria-label="Volume"></div></div>' +
    '<button class="ctl" data-toggle aria-label="Play">' + icon('play', 'f') + '</button>' + (song.provider === 'upload' || kind === 'voice' ? '<audio preload="metadata" src="' + esc(song.url) + '"></audio>' : '') + '</div>';
}
export function mountPlayer(el, song, { autoplay = false } = {}) {
  if (!el) return null;
  const btn = el.querySelector('[data-toggle]'), seek = el.querySelector('[data-seek]'), vol = el.querySelector('[data-vol]'), mute = el.querySelector('[data-mute]'), cur = el.querySelector('[data-cur]'), durEl = el.querySelector('[data-dur]');
  let p = null, playing = false, iv = null, muted = false;
  const setBtn = () => { btn.innerHTML = icon(playing ? 'more' : 'play', 'f'); btn.setAttribute('aria-label', playing ? 'Pause' : 'Play'); btn.classList.remove('tap'); if (playing) btn.innerHTML = '<svg class="sv f" viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>'; };
  const audio = el.querySelector('audio');
  const ctl = audio ? {
    play: () => audio.play(), pause: () => audio.pause(), time: () => audio.currentTime, dur: () => audio.duration, seek: f => { audio.currentTime = f * (audio.duration || 0); }, vol: v => { audio.volume = v / 100; }, mute: m => { audio.muted = m; },
  } : {
    play: () => p?.playVideo(), pause: () => p?.pauseVideo(), time: () => p?.getCurrentTime?.() || 0, dur: () => p?.getDuration?.() || 0, seek: f => p?.seekTo(f * (p.getDuration() || 0), true), vol: v => p?.setVolume(v), mute: m => m ? p?.mute() : p?.unMute(),
  };
  const stop = Hub.add(() => { try { ctl.pause(); } catch {} }, audio || el);
  const startTick = () => { clearInterval(iv); iv = setInterval(() => { if (!document.body.contains(el)) { clearInterval(iv); Hub.stops.delete(stop); try { ctl.pause(); } catch {} return; } const d = ctl.dur(), t = ctl.time(); cur.textContent = fmt(t); durEl.textContent = fmt(d); if (d) seek.value = Math.round(t / d * 1000); }, 400); };
  const onPlay = () => { playing = true; Hub.claim(stop, audio || el); $$('audio,video').forEach(x => { if (x !== audio && !x.paused) x.pause(); }); setBtn(); startTick(); };
  const onPause = () => { playing = false; setBtn(); };
  const tryAuto = () => {
    if (!autoplay || visitorMuted()) return;
    Promise.resolve().then(() => ctl.play()).catch(() => {});
    setTimeout(() => { if (!playing) { btn.classList.add('tap'); btn.setAttribute('aria-label', 'Tap to play'); } }, 1500);
  };
  if (audio) {
    audio.addEventListener('play', onPlay); audio.addEventListener('pause', onPause); audio.addEventListener('ended', onPause);
    audio.addEventListener('loadedmetadata', () => { durEl.textContent = fmt(audio.duration); });
    audio.volume = .8; tryAuto();
  } else {
    loadYT().then(YT => {
      if (!document.body.contains(el)) return;
      p = new YT.Player(el.querySelector('[data-ytbox]'), { videoId: song.id, width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, modestbranding: 1, controls: 0 }, host: 'https://www.youtube-nocookie.com',
        events: { onReady: () => { p.setVolume(80); durEl.textContent = fmt(p.getDuration()); tryAuto(); }, onStateChange: e => { if (e.data === 1) onPlay(); else if (e.data === 2 || e.data === 0) onPause(); } } });
    });
  }
  btn.addEventListener('click', () => { if (playing) { ctl.pause(); store.set('lc-autoplay', 'off'); } else { ctl.play()?.catch?.(() => {}); } });
  seek.addEventListener('input', () => ctl.seek(seek.value / 1000));
  vol.addEventListener('input', () => ctl.vol(+vol.value));
  mute.addEventListener('click', () => { muted = !muted; ctl.mute(muted); mute.innerHTML = icon(muted ? 'volx' : 'vol'); mute.setAttribute('aria-label', muted ? 'Unmute' : 'Mute'); if (muted) store.set('lc-autoplay', 'off'); });
  return ctl;
}

// ======================= Song picker (Edit Profile) =======================
export function songPicker(onPick) {
  const s = sheet('<h2>' + icon('music') + ' Pick your profile song' + closeX + '</h2>' +
    '<form class="search" style="max-width:none;margin:0" data-sq>' + icon('search') + '<input name="q" placeholder="Search for a song or artist" aria-label="Search songs" autocomplete="off"></form><div class="results" data-res><p class="dim">Loading trending songs…</p></div>' +
    '<div class="or">or paste a link</div><div class="row"><input class="inp" name="link" placeholder="YouTube, Spotify, Apple Music or SoundCloud link (or embed code)"><button class="btn" type="button" data-link>Use link</button></div>' +
    '<div class="or">or upload your own</div><button class="btn ghost" type="button" data-up>' + icon('music') + 'Upload a song file (MP3, M4A, WAV)</button><div class="uprow" data-upbox></div><p class="dim" style="margin:0">Only upload music you own or have the rights to use.</p>', { label: 'Pick a song' });
  const res = s.querySelector('[data-res]');
  const list = (items, title) => { res.innerHTML = (title ? '<small class="dim">' + title + '</small>' : '') + (items.map((x, k) => '<button type="button" data-k="' + k + '">' + (x.thumb ? '<img src="' + esc(x.thumb) + '" alt="">' : '') + '<span class="t"><b>' + esc(x.title || x.url) + '</b><small>' + esc(x.artist || providerName[x.provider || 'youtube'] || '') + '</small></span></button>').join('') || '<p class="dim">Nothing yet.</p>'); res._items = items; };
  api('/api/lc/music/trending').then(d => { if (!res._items) list(d.songs, d.songs.length ? 'Trending on Loop Crew' : ''); if (!d.songs.length) res.innerHTML = '<p class="dim">' + (d.searchEnabled ? 'Search for a song above.' : 'Song search turns on once the YouTube key is added. Paste a link or upload for now.') + '</p>'; }).catch(() => { res.innerHTML = ''; });
  let tm;
  s.querySelector('[name=q]').addEventListener('input', e => { clearTimeout(tm); tm = setTimeout(async () => { const q = e.target.value.trim(); if (q.length < 2) return; try { const d = await api('/api/lc/music/search?q=' + encodeURIComponent(q)); if (!d.enabled) { res.innerHTML = '<p class="dim">' + esc(d.note || 'Song search isn’t on yet. Paste a link or upload for now.') + '</p>'; return; } list(d.results.map(r => ({ ...r, provider: 'youtube' }))); } catch (er) { res.innerHTML = '<p class="dim">' + esc(er.message) + '</p>'; } }, 350); });
  s.querySelector('[data-sq]').addEventListener('submit', e => e.preventDefault());
  res.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; const x = res._items[+b.dataset.k]; s.remove(); onPick({ url: x.url, title: x.title, artist: x.artist, thumb: x.thumb }); });
  s.querySelector('[data-link]').onclick = async () => { const v = s.querySelector('[name=link]').value; try { const d = await api('/api/lc/music/resolve', { method: 'POST', body: { url: v } }); s.remove(); onPick({ url: d.embed.url, title: d.details.title || d.embed.title || '', artist: d.details.artist || '', thumb: d.details.thumb || d.embed.thumb }); } catch (er) { fail(er); } };
  s.querySelector('[data-up]').onclick = async () => {
    const [f] = await pickFile('audio/*'); if (!f) return; const box = s.querySelector('[data-upbox]'); box.innerHTML = '<span>' + esc(f.name) + '</span><div class="upbar"><b></b></div>';
    try { const d = await uploadFile(f, { kind: 'audio', onProgress: p => { box.querySelector('b').style.width = Math.round(p * 100) + '%'; } }); s.remove(); onPick({ key: d.key, url: d.url, title: f.name.replace(/\.\w+$/, ''), upload: true }); }
    catch (er) { box.innerHTML = '<span style="color:#ff8a8a">' + esc(er.message) + '</span>'; }
  };
}

// ======================= Voice recorder =======================
export function voiceRecorder(onDone) {
  const s = sheet('<h2>' + icon('mic') + ' Voice Intro' + closeX + '</h2><p class="dim" style="margin:0">Introduce yourself in your own voice. Up to 60 seconds. Visitors can pause or mute it.</p><div class="row" style="justify-content:center;gap:16px;padding:10px 0"><button class="btn" type="button" data-rec>' + icon('mic') + 'Start recording</button><span data-time class="dim">0:00</span></div><div data-prev></div><div class="or">or</div><button class="btn ghost" type="button" data-up>Upload a recording</button><div class="uprow" data-upbox></div><div class="row"><button class="btn grow" type="button" data-save disabled>Use this Voice Intro</button></div>', { label: 'Voice Intro' });
  let rec = null, chunks = [], blob = null, t0 = 0, iv = null, file = null;
  const prev = () => { const u = URL.createObjectURL(blob || file); s.querySelector('[data-prev]').innerHTML = '<audio controls src="' + u + '" style="width:100%"></audio><p class="dim">Listen back. Record again if you want.</p>'; s.querySelector('[data-save]').disabled = false; };
  s.querySelector('[data-rec]').onclick = async e => {
    const b = e.currentTarget;
    if (rec) { rec.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('Recording isn’t supported in this browser. Upload a recording instead.');
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: true }); chunks = []; rec = new MediaRecorder(st); file = null;
      rec.ondataavailable = ev => chunks.push(ev.data);
      rec.onstop = () => { st.getTracks().forEach(x => x.stop()); clearInterval(iv); blob = new Blob(chunks, { type: (rec.mimeType || 'audio/webm').split(';')[0] }); rec = null; b.innerHTML = icon('mic') + 'Record again'; prev(); };
      rec.start(); t0 = Date.now(); b.innerHTML = '<span class="rec-dot"></span> Stop'; iv = setInterval(() => { const sec = (Date.now() - t0) / 1000; s.querySelector('[data-time]').textContent = fmt(sec); if (sec >= 60) rec?.stop(); }, 250);
    } catch { toast('Microphone permission is needed to record.'); }
  };
  s.querySelector('[data-up]').onclick = async () => { const [f] = await pickFile('audio/*'); if (f) { file = f; blob = null; prev(); } };
  s.querySelector('[data-save]').onclick = async () => {
    const f = file || new File([blob], 'voice-intro.' + (blob.type.includes('mp4') ? 'm4a' : 'webm'), { type: blob.type });
    const box = s.querySelector('[data-upbox]'); box.innerHTML = '<span>Saving…</span><div class="upbar"><b></b></div>';
    try { const d = await uploadFile(f, { kind: 'audio', onProgress: p => { box.querySelector('b').style.width = Math.round(p * 100) + '%'; } }); s.remove(); onDone(d); } catch (er) { box.innerHTML = '<span style="color:#ff8a8a">' + esc(er.message) + '</span>'; }
  };
}

// ======================= Post Roulette =======================
const CAPTIONS = ['Throwback to this moment. Who remembers?', 'Caption this one for me.', 'The vibe today.', 'Found this in my camera roll and had to share.', 'Behind the scenes.', 'This is your sign to tap in.', 'Real ones know the story behind this.', 'Plot twist: I almost didn’t post this.', 'Small wins count too.', 'Saving this memory right here.', 'Rate this from 1 to 10.', 'Tell me this isn’t a whole mood.', 'New week, same hustle.', 'If you know, you know.', 'Before and after. Can you tell?', 'Drop a comment if this made you smile.'];
export async function roulette(box) {
  box.innerHTML = '<section class="card gold"><div class="pr-head"><span class="chip-logo" aria-hidden="true"></span><div class="grow"><h2 style="margin:0">Post Roulette</h2><small class="dim">Spin your photos. Where the ball lands is your next post.</small></div></div></section>' +
    '<section class="card"><div class="roulette"><div><div class="wheel-wrap"><div class="wheel" data-wheel></div><div class="wheel-hub">SPIN</div><div class="wheel-ball" aria-hidden="true"></div></div>' +
    '<div class="row wrap" style="justify-content:center;margin-top:16px"><button class="btn" data-pr="spin">' + icon('loop') + 'Spin</button><button class="btn ghost" data-pr="pick">' + icon('image') + 'Pick photos to spin</button><button class="btn ghost" data-pr="mine">Use my Loop Crew photos</button></div></div>' +
    '<div class="landed" data-landed><p class="muted">Pick a set of photos from your device, or spin the photos you’ve already shared. The wheel lands on one and gives you a caption idea. Nothing posts until you say so.</p></div></div></section>';
  let pool = [], angle = 0, spinning = false;
  const wheel = box.querySelector('[data-wheel]');
  const draw = () => {
    const n = Math.max(8, Math.min(24, pool.length || 8)), cols = [];
    for (let k = 0; k < n; k++) cols.push((k % 2 ? '#111' : '#c8102e') + ' ' + (k * 360 / n) + 'deg ' + ((k + 1) * 360 / n) + 'deg');
    wheel.style.setProperty('--slots', cols.join(','));
    wheel.innerHTML = pool.length ? Array.from({ length: n }, (_, k) => { const it = pool[k % pool.length], a = (k + .5) * 360 / n; return '<span class="slot" style="transform:rotate(' + a + 'deg) translateY(-155%) rotate(' + (-a) + 'deg)"><img src="' + esc(it.url) + '" alt=""></span>'; }).join('') : '';
    wheel._n = n;
  };
  draw();
  const spin = () => {
    if (spinning) return; if (!pool.length) return toast('Pick photos to spin first.');
    spinning = true; const n = wheel._n, k = Math.floor(Math.random() * n), slot = 360 / n;
    const target = 360 - (k + .5) * slot; angle = angle - (angle % 360) + 360 * 6 + target;
    wheel.style.transform = 'rotate(' + angle + 'deg)';
    setTimeout(() => { spinning = false; landed(pool[k % pool.length]); }, 4700);
  };
  const landed = it => {
    const cap = CAPTIONS[Math.floor(Math.random() * CAPTIONS.length)];
    const l = box.querySelector('[data-landed]');
    l.innerHTML = '<h3 style="margin:0">It landed here</h3><img src="' + esc(it.url) + '" alt=""><label class="f">Caption idea<input class="inp" data-cap value="' + esc(cap) + '"></label><div class="row wrap"><button class="btn" data-pr="use">' + icon('plus') + 'Post this</button><button class="btn ghost" data-pr="studio">' + icon('wand') + 'Edit in Studio</button><button class="btn ghost" data-pr="spin">Spin again</button></div>';
    l._it = it;
  };
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-pr]'); if (!b) return; const a = b.dataset.pr;
    if (a === 'spin') spin();
    if (a === 'pick') { const fs = await pickFile('image/*,.heic,.heif', true); if (!fs.length) return; pool.forEach(x => x.file && URL.revokeObjectURL(x.url)); pool = fs.slice(0, 36).map(f => ({ file: f, url: URL.createObjectURL(f) })); draw(); toast(pool.length + ' photos on the wheel. Spin it.'); }
    if (a === 'mine') { try { const d = await api('/api/lc/me/media'); if (!d.media.length) return toast('You haven’t shared photos yet. Pick some from your device.'); pool = d.media; draw(); toast(pool.length + ' photos on the wheel. Spin it.'); } catch (er) { fail(er); } }
    if (a === 'studio') { // text, trim, filters, looks and your own sound, then straight back here
      const l = box.querySelector('[data-landed]'), it = l._it; b.disabled = true; b.textContent = 'Opening…';
      try { const key = it.file ? (await uploadFile(it.file)).key : it.key; location.href = '/loopcrew/studio/?for=post&media=' + key + '&back=' + encodeURIComponent(location.pathname); } catch (er) { fail(er); b.disabled = false; }
      return;
    }
    if (a === 'use') {
      const l = box.querySelector('[data-landed]'), it = l._it, cap = l.querySelector('[data-cap]').value;
      try { let m = it; if (it.file) { b.disabled = true; b.textContent = 'Preparing…'; const d = await uploadFile(it.file); m = { key: d.key, url: d.url, kind: 'image' }; } else m = { key: it.key, url: it.url, kind: 'image' }; composer({ preset: { media: [m], body: cap } }); } catch (er) { fail(er); }
      b.disabled = false; b.innerHTML = icon('plus') + 'Post this';
    }
  });
}

// ======================= Notification Center =======================
const NI = { live: 'rooms', arcade: 'game', postcollab: 'layers', like: 'heart', comment: 'comment', follow: 'crew', top10: 'crown', message: 'chat', mention: 'user', loop: 'loop', community: 'comm', collab: 'layers', review: 'star', class: 'cap', story: 'image', note: 'chat' };
const CATS = [['all', 'All'], ['requests', 'Requests'], ['social', 'Likes, comments & loops'], ['messages', 'Messages'], ['stories', 'Stories & notes'], ['shop', 'Shop & classes']];
const catOf = n => n.pending ? 'requests' : ['follow', 'top10'].includes(n.kind) ? 'requests' : ['like', 'comment', 'mention', 'loop'].includes(n.kind) ? 'social' : n.kind === 'message' ? 'messages' : ['story', 'note'].includes(n.kind) ? 'stories' : n.kind === 'postcollab' ? 'requests' : ['review', 'class', 'collab', 'community'].includes(n.kind) ? 'shop' : 'social';
const hrefOf = n => n.kind === 'live' && n.target ? B + (n.target.startsWith('liv_') ? '/live/' : '/rooms/') + n.target : n.kind === 'arcade' && n.target ? B + '/arcade/' + n.target : ['like', 'comment', 'mention', 'loop'].includes(n.kind) && n.target ? B + '/post/' + n.target : n.kind === 'message' ? B + '/messages' : (n.kind === 'story' || n.kind === 'note') && /^cnv_/.test(n.target || '') ? B + '/messages/' + n.target : n.kind === 'story' ? B + '/@' + (n.target || '') : n.kind === 'community' ? B + '/c/' + n.target : n.kind === 'collab' ? B + '/pro?tab=collabs' : n.kind === 'review' ? B + '/product/' + n.target : n.kind === 'class' ? B + '/class/' + n.target : prof(n.actor);
export async function notifications(m) {
  const cat = new URLSearchParams(location.search).get('cat') || 'all';
  const d = await api('/api/lc/notifications'), list = d.notifications.filter(n => cat === 'all' || catOf(n) === cat), unread = d.notifications.filter(n => !n.read).length;
  m.innerHTML = '<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px"><h1 style="margin:0;font-size:1.6rem">Notifications</h1>' + (unread ? '<button class="btn sm ghost" data-act="notif-all">' + icon('checks') + 'Mark all as read</button>' : '') + '</div>' +
    '<div class="tabs">' + CATS.map(([k, l]) => { const c = d.notifications.filter(n => !n.read && (k === 'all' || catOf(n) === k)).length; return '<a href="' + B + '/notifications' + (k === 'all' ? '' : '?cat=' + k) + '" class="' + (k === cat ? 'on' : '') + '">' + l + (c ? ' (' + c + ')' : '') + '</a>'; }).join('') + '</div>' +
    '<section class="card" style="padding:8px">' + (list.map(n => '<div class="nitem' + (n.read ? '' : ' unread') + '" data-nid="' + n.id + '">' + (n.read ? '<span style="width:9px;flex:none"></span>' : '<span class="dotu" aria-label="Unread"></span>') + '<a href="' + prof(n.actor) + '">' + avatar(n.actor, 'sm') + '</a>' +
      '<a class="grow" href="' + esc(hrefOf(n)) + '" data-act="notif-go" data-id="' + n.id + '" style="min-width:0"><b>' + esc(n.actor?.name || 'Someone') + '</b> ' + esc(n.text) + '<small class="dim" style="display:block">' + ago(n.at) + '</small>' +
      (n.pending ? '</a><div class="notif-acts" style="flex:none;align-self:center">' + (n.pending === 'postcollab' ? '<button class="btn sm" data-act="nreq" data-k="postcollab" data-a="accept" data-t="' + esc(n.target) + '" data-h="' + esc(n.actor.handle) + '">Accept collab</button>' : n.pending === 'top10' ? '<button class="btn sm" data-act="nreq" data-k="top10" data-a="approve" data-h="' + esc(n.actor.handle) + '">Approve</button><button class="btn sm gold" data-act="nreq" data-k="top10" data-a="merge" data-h="' + esc(n.actor.handle) + '">Merge Top 10</button>' : '<button class="btn sm" data-act="nreq" data-k="follow" data-a="approve" data-h="' + esc(n.actor.handle) + '">Approve</button>') + '<button class="btn sm ghost" data-act="nreq" data-k="' + n.pending + '" data-a="decline" data-t="' + esc(n.target || '') + '" data-h="' + esc(n.actor.handle) + '">Decline</button></div><span class="ic">' : '</a><span class="ic">') + icon(NI[n.kind] || 'bell') + '</span></div>').join('') || '<p class="dim" style="padding:12px">You’re all caught up.</p>') + '</section>';
}
export async function notifAct(a, t) {
  if (a === 'notif-go') { const row = t.closest('.nitem'); if (row?.classList.contains('unread')) { api('/api/lc/notifications/' + t.dataset.id + '/read', { method: 'POST' }).catch(() => {}); state.unread.notifications = Math.max(0, (state.unread.notifications || 1) - 1); } return false; }
  if (a === 'notif-all') { await api('/api/lc/notifications/read', { method: 'POST' }); state.unread.notifications = 0; $('a[href$="/notifications"].ib .n')?.remove(); go(location.pathname + location.search, { replace: true }); return true; }
  if (a === 'nreq') {
    if (t.dataset.k === 'postcollab') await api('/api/lc/posts/' + t.dataset.t + '/collab', { method: 'POST', body: { action: t.dataset.a } });
    else if (t.dataset.k === 'top10') await api('/api/lc/top10/respond', { method: 'POST', body: { handle: t.dataset.h, action: t.dataset.a } });
    else await api('/api/lc/follows/respond', { method: 'POST', body: { handle: t.dataset.h, action: t.dataset.a } });
    const row = t.closest('.nitem'); const id = row.dataset.nid; api('/api/lc/notifications/' + id + '/read', { method: 'POST' }).catch(() => {});
    row.querySelector('.notif-acts').outerHTML = '<span class="pill" style="align-self:center">' + (t.dataset.a === 'decline' ? 'Declined' : t.dataset.a === 'merge' ? 'Merged' : t.dataset.a === 'accept' ? 'On your profile' : 'Approved') + '</span>';
    row.classList.remove('unread'); toast(t.dataset.a === 'decline' ? 'Declined.' : 'Done.'); return true;
  }
  return false;
}
