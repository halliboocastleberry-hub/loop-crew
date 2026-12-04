// Loop Crew — Loop Rooms (live audio) and Go Live (live video).
// Browser-to-browser (WebRTC): voices and video go straight between people; Loop Crew only passes connection notes.
// Each speaker's circle glows in their own profile color while they talk.
import { $, $$, esc, B, state, icon, api, toast, fail, sheet, closeX, avatar, prof } from './lc-core.js';

const LOOK = { twilight: '#a66bff', ruby: '#ff4a4a', ocean: '#2fa8ff', emerald: '#14d48c', rose: '#ff3ea0', mono: '#f2f2f2', crown: '#e7b75f' };
const ICE = { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] };
const go = (p, o) => state.go(p, o);
const sender = p => p && (p.role === 'host' || p.role === 'speaker');
const cfg = kind => kind === 'live' ? { path: '/live', name: 'Live', start: 'Go Live', icon: 'live', title: 'Live now' } : { path: '/rooms', name: 'Loop Rooms', start: 'Start a Loop Room', icon: 'rooms', title: 'Loop Rooms' };

// ---------- lists ----------
export async function rooms(m, kind = 'room') {
  const c = cfg(kind);
  let d; try { d = await api('/api/lc/rooms?kind=' + kind); } catch (er) { m.innerHTML = '<div class="card empty">' + icon('lock') + '<b>' + esc(er.message) + '</b></div>'; return; }
  m.innerHTML = '<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px"><h1 style="margin:0;font-size:1.6rem">' + c.title + '</h1><div class="row"><a class="btn ghost" href="' + B + (kind === 'live' ? '/rooms' : '/live') + '">' + icon(kind === 'live' ? 'rooms' : 'live') + (kind === 'live' ? 'Loop Rooms' : 'Live video') + '</a><button class="btn" data-live-start="' + kind + '">' + icon(c.icon) + c.start + '</button></div></div>' +
    '<p class="banner-note">' + icon('shield') + (kind === 'live' ? 'Live video goes straight from the host to up to ' + d.limits.live + ' viewers. Nothing is recorded. Coins and gifts are coming soon.' : 'Live audio rooms for up to ' + d.limits.room + ' people. Raise your hand to speak. Nothing is recorded.') + '</p>' +
    (d.rooms.length ? '<div class="room-list">' + d.rooms.map(r => '<a class="card room-card" href="' + B + c.path + '/' + r.id + '"><span class="pill live-pill">' + icon(c.icon) + 'LIVE</span><b>' + esc(r.title) + '</b><span class="dim">' + esc(r.host?.name || '') + ' · ' + r.count + (kind === 'live' ? ' watching' : ' in the room') + (r.audience === 'crew' ? ' · Crew only' : '') + '</span><span class="room-faces">' + r.people.map(p => avatar(p, 'xs')).join('') + '</span></a>').join('') + '</div>'
      : '<div class="card empty">' + icon(c.icon) + '<b>' + (kind === 'live' ? 'Nobody is live right now' : 'No rooms open right now') + '</b><p>' + (kind === 'live' ? 'Go live and your crew gets a heads-up.' : 'Start one and your crew can drop in to listen and talk.') + '</p></div>');
  m.querySelector('[data-live-start]').onclick = () => startSheet(kind);
  if (new URLSearchParams(location.search).get('new')) { history.replaceState({}, '', B + c.path); startSheet(kind); }
}
function startSheet(kind) {
  const c = cfg(kind), me = state.me;
  const s = sheet('<h2>' + c.start + closeX + '</h2><label class="f">' + (kind === 'live' ? 'What’s happening?' : 'Room topic') + '<input class="inp" name="t" maxlength="80" placeholder="' + esc(kind === 'live' ? me.name.split(' ')[0] + ' is live' : 'Late-night creative chat') + '"></label>' +
    '<label class="f">Who can join<select class="inp" name="aud"><option value="everyone">Everyone</option><option value="crew"' + (me.privacy === 'private' ? ' selected' : '') + '>My crew only</option></select></label>' +
    '<label class="check"><input type="checkbox" name="n" checked><span>Let my crew know</span></label>' +
    '<p class="dim" style="margin:0">' + (kind === 'live' ? 'Your browser will ask to use your camera and microphone.' : 'Your browser will ask to use your microphone. You start as the host and can invite people up to speak.') + '</p><button class="btn" data-go>' + icon(c.icon) + c.start + '</button>', { label: c.start });
  s.querySelector('[data-go]').onclick = async () => {
    try { const d = await api('/api/lc/rooms', { method: 'POST', body: { kind, title: s.querySelector('[name=t]').value, audience: s.querySelector('[name=aud]').value, notify: s.querySelector('[name=n]').checked } }); s.remove(); state.liveAutoJoin = d.id; go(B + c.path + '/' + d.id); } catch (er) { fail(er); }
  };
}

// ---------- one room ----------
export async function room(m, id, kind = 'room') {
  const c = cfg(kind);
  let d; try { d = await api('/api/lc/rooms/' + id); } catch (er) { m.innerHTML = '<div class="card empty">' + icon(c.icon) + '<b>' + esc(er.message) + '</b><a class="btn sm" href="' + B + c.path + '">' + c.name + '</a></div>'; return; }
  const r = d.room;
  if (r.status !== 'live') { m.innerHTML = '<div class="card empty">' + icon(c.icon) + '<b>This ' + (kind === 'live' ? 'live' : 'room') + ' has ended</b><a class="btn sm" href="' + B + c.path + '">See who’s live</a></div>'; return; }
  const auto = state.liveAutoJoin === id || d.joined; state.liveAutoJoin = null;
  if (!auto) {
    m.innerHTML = '<section class="card room-join"><a class="ib" href="' + B + c.path + '" aria-label="Back">' + icon('back') + '</a><span class="pill live-pill">' + icon(c.icon) + 'LIVE</span><h1>' + esc(r.title) + '</h1><a class="who" href="' + prof(r.host) + '">' + avatar(r.host) + '<b>' + esc(r.host.name) + '</b></a><div class="room-faces big">' + r.people.slice(0, 8).map(p => avatar(p, 'sm')).join('') + '</div><p class="dim">' + r.people.length + (kind === 'live' ? ' watching' : ' in the room') + '</p><button class="btn" data-join>' + icon(c.icon) + (kind === 'live' ? 'Watch' : 'Join and listen') + '</button><p class="dim" style="margin:0">' + (kind === 'live' ? 'Sound plays when you tap Watch.' : 'You join as a listener. Raise your hand to speak.') + '</p></section>';
    m.querySelector('[data-join]').onclick = () => new Session(m, r).start();
    return;
  }
  new Session(m, r).start();
}

class Session {
  constructor(m, r) { this.m = m; this.room = r; this.kind = r.kind; this.me = state.me.id; this.peers = new Map(); this.after = 0; this.local = null; this.fails = new Map(); this.levels = new Map(); this.gone = false; this.muted = false; this.camOff = false; this.facing = 'user'; }
  get mine() { return this.room.people.find(p => p.id === this.me); }
  get isHost() { return this.room.host?.id === this.me; }
  async start() {
    try { const j = await api('/api/lc/rooms/' + this.room.id + '/join', { method: 'POST' }); this.room = j.room; } catch (er) { return fail(er); }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.ctx.resume?.(); } catch { this.ctx = null; }
    state.onLeave = () => this.leave(true);
    this.unload = () => { if (!this.isHost) fetch('/api/lc/rooms/' + this.room.id + '/leave', { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {}); };
    addEventListener('pagehide', this.unload);
    this.layout(); await this.syncMedia(); this.paint();
    this.timer = setInterval(() => this.tick(), 1500); this.tick();
    this.meter = setInterval(() => this.levelsTick(), 140);
  }
  layout() {
    const c = cfg(this.kind), r = this.room;
    this.m.innerHTML = '<section class="card room ' + this.kind + '"><div class="room-top"><button class="ib" data-r="leave" aria-label="Leave">' + icon('back') + '</button><span class="pill live-pill">' + icon(c.icon) + 'LIVE</span><div class="grow" style="min-width:0"><b class="room-title">' + esc(r.title) + '</b><small class="dim" data-count></small></div>' + (this.isHost ? '<button class="btn sm danger" data-r="end">End</button>' : '<button class="btn sm ghost" data-r="leave">Leave</button>') + '</div>' +
      (this.kind === 'live' ? '<div class="live-stage"><video data-main playsinline autoplay' + (this.isHost ? ' muted' : '') + '></video><div class="live-wait" data-wait>' + (this.isHost ? 'Starting your camera…' : 'Connecting to ' + esc(r.host.name) + '…') + '</div><div class="live-chat" data-chat></div><div class="hearts" data-hearts></div></div>'
        : '<div class="stage-h">On stage</div><div class="stage" data-stage></div><div class="stage-h">Listening</div><div class="listeners" data-listeners></div><div class="hands" data-hands></div><div class="room-chat"><div class="live-chat" data-chat></div></div>') +
      '<div class="room-bar" data-bar></div><form class="room-say" data-say><input class="inp" name="t" maxlength="300" placeholder="Say something…" autocomplete="off"><button class="btn sm">' + icon('send') + '</button>' + (this.kind === 'live' ? '<button type="button" class="ib heart-btn" data-r="heart" aria-label="Send a heart">' + icon('heart') + '</button>' : '') + '</form><div data-audio hidden></div><p class="dim tiny" data-net></p></section>';
    this.el = this.m.querySelector('section.room'); this.el.addEventListener('click', e => this.onClick(e));
    this.m.querySelector('[data-say]').addEventListener('submit', async e => { e.preventDefault(); const i = e.target.t, v = i.value.trim(); if (!v) return; i.value = ''; try { await api('/api/lc/rooms/' + this.room.id + '/chat', { method: 'POST', body: { text: v } }); this.tick(); } catch (er) { fail(er); } });
  }
  async syncMedia() {
    const want = sender(this.mine);
    if (want && !this.local) {
      try {
        this.local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: this.kind === 'live' ? { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24 }, facingMode: this.facing } : false });
        if (this.kind === 'room' && this.mine?.role === 'speaker') { this.muted = true; this.local.getAudioTracks().forEach(t => { t.enabled = false; }); } // speakers start muted
        if (this.kind === 'live') { const v = this.m.querySelector('[data-main]'); v.srcObject = this.local; v.play().catch(() => {}); this.m.querySelector('[data-wait]').hidden = true; }
        this.watch(this.me, this.local);
      } catch { toast(this.kind === 'live' ? 'Allow the camera and microphone to go live.' : 'Allow the microphone to speak.'); if (!this.isHost) api('/api/lc/rooms/' + this.room.id + '/me', { method: 'POST', body: { listen: true } }).catch(() => {}); }
    } else if (!want && this.local) { this.local.getTracks().forEach(t => t.stop()); this.local = null; this.levels.delete(this.me); }
  }
  roleKey(p) { return (this.mine?.role || '') + '|' + (p?.role || ''); }
  initiator(p) { const a = sender(this.mine), b = sender(p); if (a && !b) return true; if (!a && b) return false; return this.me < p.id; }
  async tick() {
    if (this.gone || this.busy) return; this.busy = true;
    try {
      const d = await api('/api/lc/rooms/' + this.room.id + '/poll?after=' + this.after);
      if (d.ended) return this.ended();
      const before = this.mine?.role; this.room = d.room;
      if (!this.mine) return this.ended('You left the room.');
      if (before !== this.mine.role) { await this.syncMedia(); if (before && this.mine.role === 'speaker') toast('You’re on stage. Tap the mic to talk.'); }
      for (const s of d.signals) await this.onSignal(s);
      const people = new Map(this.room.people.map(p => [p.id, p]));
      for (const [pid, pr] of this.peers) { const p = people.get(pid); if (!p || !(sender(this.mine) || sender(p)) || pr.key !== this.roleKey(p) || pr.pc.connectionState === 'failed' || pr.pc.connectionState === 'closed') { if (pr.pc.connectionState === 'failed') this.fails.set(pid, Date.now()); this.drop(pid); } }
      for (const p of this.room.people) {
        if (p.id === this.me || this.peers.has(p.id) || !(sender(this.mine) || sender(p)) || !this.initiator(p)) continue;
        if (Date.now() - (this.fails.get(p.id) || 0) < 8000) continue;
        this.call(p);
      }
      for (const x of d.chat) { this.after = Math.max(this.after, x.id); this.chatLine(x); }
      this.paint();
    } catch (er) { if (er.status === 410 || er.status === 404) return this.ended(); if (er.status === 409) return this.ended('You’re no longer in this room.'); }
    finally { this.busy = false; }
  }
  newPc(pid) {
    const pc = new RTCPeerConnection(ICE), stream = new MediaStream();
    pc.ontrack = e => { stream.addTrack(e.track); this.attach(pid, stream); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { this.fails.set(pid, Date.now()); this.note('Some connections are blocked by this network. Trying again…'); } if (pc.connectionState === 'connected') this.note(''); };
    return { pc, stream };
  }
  async iceDone(pc) { if (pc.iceGatheringState === 'complete') return; await new Promise(res => { const t = setTimeout(res, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); }); }
  kinds() { return this.kind === 'live' ? ['audio', 'video'] : ['audio']; }
  async call(p) {
    const cid = Math.random().toString(36).slice(2), { pc, stream } = this.newPc(p.id), key = this.roleKey(p);
    this.peers.set(p.id, { pc, cid, key, stream });
    for (const k of this.kinds()) { const tr = this.local?.getTracks().find(t => t.kind === k); if (tr) pc.addTransceiver(tr, { direction: 'sendrecv', streams: [this.local] }); else pc.addTransceiver(k, { direction: 'recvonly' }); }
    try {
      await pc.setLocalDescription(await pc.createOffer()); await this.iceDone(pc);
      if (this.peers.get(p.id)?.cid !== cid) return;
      await api('/api/lc/rooms/' + this.room.id + '/signal', { method: 'POST', body: { to: p.id, kind: 'offer', payload: JSON.stringify({ cid, key: (p.role || '') + '|' + (this.mine?.role || ''), sdp: pc.localDescription }) } });
    } catch { this.drop(p.id); }
  }
  async onSignal(s) {
    if (s.kind === 'bye') { if (s.payload === 'removed') return this.ended('The host removed you from this room.'); return this.drop(s.from); }
    let x; try { x = JSON.parse(s.payload); } catch { return; }
    if (s.kind === 'offer') {
      this.drop(s.from);
      const { pc, stream } = this.newPc(s.from); this.peers.set(s.from, { pc, cid: x.cid, key: x.key, stream });
      try {
        await pc.setRemoteDescription(x.sdp);
        for (const tr of pc.getTransceivers()) { const k = tr.receiver.track?.kind, t = this.local?.getTracks().find(y => y.kind === k); if (t) { await tr.sender.replaceTrack(t); tr.direction = 'sendrecv'; } }
        await pc.setLocalDescription(await pc.createAnswer()); await this.iceDone(pc);
        await api('/api/lc/rooms/' + this.room.id + '/signal', { method: 'POST', body: { to: s.from, kind: 'answer', payload: JSON.stringify({ cid: x.cid, sdp: pc.localDescription }) } });
      } catch { this.drop(s.from); }
    } else if (s.kind === 'answer') { const pr = this.peers.get(s.from); if (pr && pr.cid === x.cid && pr.pc.signalingState === 'have-local-offer') { try { await pr.pc.setRemoteDescription(x.sdp); } catch { this.drop(s.from); } } }
  }
  attach(pid, stream) {
    if (this.kind === 'live' && pid === this.room.host.id && stream.getVideoTracks().length) {
      const v = this.m.querySelector('[data-main]'); if (v.srcObject !== stream) { v.srcObject = stream; v.play().catch(() => this.tapToHear(v)); } const w = this.m.querySelector('[data-wait]'); if (w) w.hidden = true;
    } else {
      const box = this.m.querySelector('[data-audio]'); let a = box.querySelector('[data-pa="' + pid + '"]');
      if (!a) { a = document.createElement('audio'); a.autoplay = true; a.dataset.pa = pid; box.append(a); }
      if (a.srcObject !== stream) { a.srcObject = stream; a.play().catch(() => this.tapToHear(a)); }
    }
    if (stream.getAudioTracks().length) this.watch(pid, stream);
  }
  tapToHear(el) { this.note('Tap anywhere to hear the room.'); const go2 = () => { el.play().catch(() => {}); this.ctx?.resume?.(); this.note(''); document.removeEventListener('click', go2, true); }; document.addEventListener('click', go2, true); }
  watch(pid, stream) { // speaking glow: measure each voice in this browser
    if (!this.ctx || this.levels.get(pid)?.stream === stream) return;
    try { const src = this.ctx.createMediaStreamSource(stream), an = this.ctx.createAnalyser(); an.fftSize = 512; src.connect(an); this.levels.set(pid, { stream, an, buf: new Uint8Array(an.fftSize), on: 0 }); } catch { /* no meter */ }
  }
  levelsTick() {
    const nowT = Date.now();
    for (const [pid, L] of this.levels) {
      L.an.getByteTimeDomainData(L.buf); let sum = 0; for (const v of L.buf) { const d = (v - 128) / 128; sum += d * d; }
      const rms = Math.sqrt(sum / L.buf.length), muted = pid === this.me ? this.muted : this.room.people.find(p => p.id === pid)?.muted;
      if (rms > 0.035 && !muted) L.on = nowT;
      const el = this.m.querySelector('[data-pid="' + pid + '"]'); if (el) el.classList.toggle('talking', nowT - L.on < 350);
    }
  }
  drop(pid) { const pr = this.peers.get(pid); if (!pr) return; this.peers.delete(pid); try { pr.pc.close(); } catch {} this.m.querySelector('[data-pa="' + pid + '"]')?.remove(); this.levels.delete(pid); }
  person(p, big) {
    const color = LOOK[p.look] || LOOK.twilight;
    return '<button type="button" class="rp' + (big ? ' big' : '') + (p.hand ? ' hand' : '') + '" data-pid="' + p.id + '" data-r="person" style="--pc:' + color + '"><span class="rp-av">' + avatar(p, big ? 'lg' : 'sm') + '</span><span class="rp-n">' + (p.role === 'host' ? icon('crown') : '') + esc(p.name.split(' ')[0]) + '</span>' + (sender(p) && p.muted ? '<span class="rp-mute" aria-label="Muted">' + icon('volx') + '</span>' : '') + (p.hand ? '<span class="rp-hand" aria-label="Hand raised">' + icon('hand') + '</span>' : '') + '</button>';
  }
  paint() {
    const r = this.room, me = this.mine; if (!me) return;
    this.m.querySelector('[data-count]').textContent = r.people.length + (this.kind === 'live' ? ' watching' : ' in the room') + ' · ' + r.hearts + ' hearts';
    if (this.kind === 'room') {
      const stage = r.people.filter(sender), list = r.people.filter(p => !sender(p));
      const html = (box, arr, big) => { const el = this.m.querySelector(box), want = arr.map(p => p.id + p.role + p.muted + p.hand).join(); if (el._k !== want) { el._k = want; el.innerHTML = arr.map(p => this.person(p, big)).join('') || '<span class="dim">Nobody yet</span>'; } };
      html('[data-stage]', stage, true); html('[data-listeners]', list, false);
      const hands = list.filter(p => p.hand), hb = this.m.querySelector('[data-hands]');
      hb.innerHTML = this.isHost && hands.length ? '<b>' + icon('hand') + ' Hands raised</b>' + hands.map(p => '<span class="row">' + avatar(p, 'xs') + esc(p.name) + '<button class="btn sm" data-r="promote" data-u="' + p.id + '">Invite to speak</button></span>').join('') : '';
    }
    const bar = this.m.querySelector('[data-bar]'), s = sender(me);
    const k = [me.role, this.muted, me.hand, this.camOff].join();
    if (bar._k !== k) {
      bar._k = k;
      bar.innerHTML = (s ? '<button class="btn ' + (this.muted ? 'ghost' : '') + '" data-r="mute">' + icon(this.muted ? 'volx' : 'mic') + (this.muted ? 'Unmute' : 'Mute') + '</button>' : '') +
        (s && this.kind === 'live' ? '<button class="btn ghost" data-r="cam">' + icon('camera') + (this.camOff ? 'Camera on' : 'Camera off') + '</button><button class="btn ghost" data-r="flip">' + icon('loop') + 'Flip</button>' : '') +
        (this.kind === 'room' && me.role === 'listener' ? '<button class="btn ' + (me.hand ? '' : 'ghost') + '" data-r="hand">' + icon('hand') + (me.hand ? 'Lower hand' : 'Raise hand') + '</button>' : '') +
        (this.kind === 'room' && me.role === 'speaker' ? '<button class="btn ghost" data-r="listen">Back to listening</button>' : '') +
        '<button class="btn ghost" data-r="share">' + icon('link') + 'Share</button>';
    }
  }
  chatLine(x) {
    const box = this.m.querySelector('[data-chat]'); if (!box || !x.user) return;
    if (x.kind === 'heart') { this.heart(); return; }
    const line = document.createElement('div'); line.className = 'cl';
    line.innerHTML = avatar(x.user, 'xs') + '<span><b>' + esc(x.user.name.split(' ')[0]) + '</b> ' + (x.kind === 'joined' ? '<i class="dim">joined</i>' : esc(x.text)) + '</span>';
    box.append(line); while (box.children.length > 40) box.firstChild.remove(); box.scrollTop = box.scrollHeight;
  }
  heart() { const h = this.m.querySelector('[data-hearts]'); if (!h) return; const i = document.createElement('span'); i.className = 'fly'; i.style.left = (10 + Math.random() * 60) + '%'; i.innerHTML = icon('heart'); h.append(i); setTimeout(() => i.remove(), 2600); }
  note(t) { const n = this.m.querySelector('[data-net]'); if (n) n.textContent = t; }
  async onClick(e) {
    const b = e.target.closest('[data-r]'); if (!b) return; const a = b.dataset.r, id = this.room.id;
    try {
      if (a === 'leave') { if (this.isHost && !confirm('Leaving ends the ' + (this.kind === 'live' ? 'live' : 'room') + ' for everyone. End it?')) return; await this.leave(); go(B + cfg(this.kind).path); }
      if (a === 'end') { if (!confirm('End this for everyone?')) return; await this.leave(); go(B + cfg(this.kind).path); }
      if (a === 'mute') { this.muted = !this.muted; this.local?.getAudioTracks().forEach(t => { t.enabled = !this.muted; }); await api('/api/lc/rooms/' + id + '/me', { method: 'POST', body: { muted: this.muted } }); this.paint(); }
      if (a === 'cam') { this.camOff = !this.camOff; this.local?.getVideoTracks().forEach(t => { t.enabled = !this.camOff; }); this.paint(); }
      if (a === 'flip') { this.facing = this.facing === 'user' ? 'environment' : 'user'; const ns = await navigator.mediaDevices.getUserMedia({ video: { facingMode: this.facing, width: { ideal: 640 }, height: { ideal: 360 } } }); const nt = ns.getVideoTracks()[0], old = this.local.getVideoTracks()[0]; for (const pr of this.peers.values()) for (const sd of pr.pc.getSenders()) if (sd.track?.kind === 'video') await sd.replaceTrack(nt); this.local.removeTrack(old); old.stop(); this.local.addTrack(nt); const v = this.m.querySelector('[data-main]'); v.srcObject = this.local; }
      if (a === 'hand') { await api('/api/lc/rooms/' + id + '/me', { method: 'POST', body: { hand: !this.mine.hand } }); if (!this.mine.hand) toast('Hand raised. The host can invite you up.'); this.tick(); }
      if (a === 'listen') { await api('/api/lc/rooms/' + id + '/me', { method: 'POST', body: { listen: true } }); this.tick(); }
      if (a === 'promote') { await api('/api/lc/rooms/' + id + '/role', { method: 'POST', body: { user: b.dataset.u, role: 'speaker' } }); this.tick(); }
      if (a === 'heart') { this.heart(); await api('/api/lc/rooms/' + id + '/chat', { method: 'POST', body: { heart: true } }); }
      if (a === 'share') { const u = location.origin + B + cfg(this.kind).path + '/' + id; try { await navigator.clipboard.writeText(u); toast('Link copied. Share it with your crew.'); } catch { toast(u); } }
      if (a === 'person') this.personMenu(b.dataset.pid);
    } catch (er) { fail(er); }
  }
  personMenu(pid) {
    const p = this.room.people.find(x => x.id === pid); if (!p) return;
    const host = this.isHost && pid !== this.me;
    const s = sheet('<h2>' + esc(p.name) + closeX + '</h2><a class="btn line" href="' + prof(p) + '" target="_blank" rel="noopener">' + icon('user') + 'View profile</a>' +
      (host && this.kind === 'room' && p.role === 'listener' ? '<button class="btn" data-x="speaker">Invite to speak</button>' : '') +
      (host && p.role === 'speaker' ? '<button class="btn ghost" data-x="listener">Move to listeners</button>' : '') +
      (host ? '<button class="btn ghost danger" data-x="remove">Remove from room</button>' : ''), { label: p.name });
    s.addEventListener('click', async e => { const x = e.target.closest('[data-x]'); if (!x) return; try { await api('/api/lc/rooms/' + this.room.id + '/role', { method: 'POST', body: { user: pid, role: x.dataset.x } }); s.remove(); this.tick(); } catch (er) { fail(er); } });
  }
  stop() { this.gone = true; clearInterval(this.timer); clearInterval(this.meter); removeEventListener('pagehide', this.unload); for (const pid of [...this.peers.keys()]) this.drop(pid); this.local?.getTracks().forEach(t => t.stop()); this.local = null; try { this.ctx?.close(); } catch {} if (state.onLeave) state.onLeave = null; }
  async leave(quiet) {
    if (this.gone) return; const id = this.room.id, host = this.isHost; this.stop();
    try { await api('/api/lc/rooms/' + id + '/leave', { method: 'POST' }); } catch { /* already gone */ }
    if (quiet && host) toast((this.kind === 'live' ? 'Your live' : 'Your room') + ' ended.');
  }
  ended(msg) { if (this.gone) return; this.stop(); const c = cfg(this.kind); this.m.innerHTML = '<div class="card empty">' + icon(c.icon) + '<b>' + esc(msg || 'This ' + (this.kind === 'live' ? 'live' : 'room') + ' has ended') + '</b><a class="btn sm" href="' + B + c.path + '">See who’s live</a></div>'; }
}
