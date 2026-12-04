// Loop Crew — quick profile touches: Mood & Note in one tap, banner adjust, location suggestions, mic dictation and @ / # suggestions.
import { $, $$, esc, state, icon, api, toast, fail, sheet, closeX, avatar } from './lc-core.js';
import { audSelect } from './lc-extra.js';

export const MOODS = [['😊', 'Happy'], ['😎', 'Chillin'], ['🔥', 'On fire'], ['🥰', 'In love'], ['🤩', 'Excited'], ['🎶', 'Vibing'], ['🙏', 'Blessed'], ['💪', 'Motivated'], ['😤', 'Grinding'], ['🎨', 'Creating'],
  ['📚', 'Learning'], ['🛍️', 'Shopping'], ['✈️', 'Traveling'], ['🎉', 'Celebrating'], ['☕', 'Need coffee'], ['😴', 'Sleepy'], ['🤔', 'Thinking'], ['🥳', 'Party mode'], ['😌', 'Peaceful'], ['🤒', 'Under the weather'], ['😢', 'Sad'], ['😡', 'Annoyed'], ['👑', 'Feeling royal'], ['💅', 'Self-care day']];
const splitMood = s => { const m = MOODS.find(([e]) => String(s || '').startsWith(e)); return m ? { e: m[0], t: String(s).slice(m[0].length).trim() } : { e: '', t: String(s || '') }; };

/** Mood + status line (the 24-hour Crew Note) in one sheet, right from the profile. */
export async function moodSheet() {
  const me = state.me, cur = splitMood(me.mood);
  let mine = null; try { mine = (await api('/api/lc/notes')).notes.find(n => n.mine) || null; } catch { /* notes optional */ }
  const s = sheet('<h2>Mood &amp; Note' + closeX + '</h2>' +
    '<label class="f">Mood<select class="inp" name="e"><option value="">No mood</option>' + MOODS.map(([e, l]) => '<option value="' + e + '"' + (e === cur.e ? ' selected' : '') + '>' + e + '  ' + l + '</option>').join('') + '</select></label>' +
    '<label class="f">Say it your way<small>Optional. Shows next to the emoji, like “' + esc(MOODS[0][1]) + '”</small><input class="inp" name="t" maxlength="34" value="' + esc(cur.t) + '" placeholder="' + esc(MOODS[0][1]) + '"></label>' +
    '<label class="f">Status note<small>A quick thought, what you’re working on, or a new drop. Shows above your picture for 24 hours.</small><input class="inp" name="n" maxlength="80" data-mic value="' + esc(mine?.text || '') + '" placeholder="What’s on your mind?"></label>' +
    '<label class="f">Who can see the note' + audSelect('aud', mine?.audience || (me.privacy === 'private' ? 'crew' : 'everyone')) + '</label>' +
    '<div class="row">' + (me.mood || mine ? '<button class="btn ghost" data-clear>Clear both</button>' : '') + '<button class="btn grow" data-go>Save</button></div>', { label: 'Mood and note' });
  const sel = s.querySelector('[name=e]'), txt = s.querySelector('[name=t]');
  sel.onchange = () => { const m = MOODS.find(([e]) => e === sel.value); txt.placeholder = m ? m[1] : ''; };
  sel.onchange();
  const done = () => { s.remove(); state.go(location.pathname, { replace: true }); };
  s.querySelector('[data-go]').onclick = async () => {
    try {
      const e = sel.value, label = txt.value.trim() || (MOODS.find(m => m[0] === e) || [])[1] || '';
      await api('/api/lc/me', { method: 'PATCH', body: { mood: e ? (e + ' ' + label).trim() : txt.value.trim() } });
      const n = s.querySelector('[name=n]').value.trim();
      if (n) await api('/api/lc/notes', { method: 'PUT', body: { text: n, audience: s.querySelector('[name=aud]').value } });
      else if (mine) await api('/api/lc/notes', { method: 'DELETE' });
      toast('Saved.'); done();
    } catch (er) { fail(er); }
  };
  s.querySelector('[data-clear]')?.addEventListener('click', async () => { try { await api('/api/lc/me', { method: 'PATCH', body: { mood: '' } }); if (mine) await api('/api/lc/notes', { method: 'DELETE' }); toast('Cleared.'); done(); } catch (er) { fail(er); } });
}

/** Drag the background to frame it, zoom to fit, then save. */
export function bannerAdjust(btn) {
  const box = btn.closest('[data-banner]'), img = box?.querySelector('img'); if (!img) return;
  const bp = { x: 50, y: 50, z: 1, ...(state.me.bannerPos || {}) }, start = { ...bp };
  const paint = () => { img.style.objectPosition = bp.x + '% ' + bp.y + '%'; img.style.transform = 'scale(' + bp.z + ')'; img.style.transformOrigin = bp.x + '% ' + bp.y + '%'; };
  box.classList.add('adjusting'); box.querySelector('.banner-acts').hidden = true;
  box.insertAdjacentHTML('beforeend', '<div class="banner-tools"><span class="hint">' + icon('move') + 'Drag to move</span><label>Zoom<input type="range" min="100" max="300" value="' + Math.round(bp.z * 100) + '" data-z aria-label="Zoom"></label><button class="btn sm ghost" data-cancel>Cancel</button><button class="btn sm" data-save>Save</button></div>');
  const tools = box.querySelector('.banner-tools');
  let drag = null;
  const down = e => { if (e.target.closest('.banner-tools')) return; drag = { x: e.clientX, y: e.clientY, bx: bp.x, by: bp.y }; box.setPointerCapture?.(e.pointerId); e.preventDefault(); };
  const move = e => { if (!drag) return; const r = box.getBoundingClientRect(); bp.x = Math.min(100, Math.max(0, drag.bx - (e.clientX - drag.x) / r.width * 100 / bp.z * 1.6)); bp.y = Math.min(100, Math.max(0, drag.by - (e.clientY - drag.y) / r.height * 100 / bp.z * 1.6)); paint(); };
  const up = () => { drag = null; };
  box.addEventListener('pointerdown', down); box.addEventListener('pointermove', move); box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  tools.querySelector('[data-z]').oninput = e => { bp.z = e.target.value / 100; paint(); };
  const end = () => { box.removeEventListener('pointerdown', down); box.removeEventListener('pointermove', move); box.removeEventListener('pointerup', up); tools.remove(); box.classList.remove('adjusting'); box.querySelector('.banner-acts').hidden = false; };
  tools.querySelector('[data-cancel]').onclick = () => { Object.assign(bp, start); paint(); end(); };
  tools.querySelector('[data-save]').onclick = async () => { try { const v = { x: Math.round(bp.x), y: Math.round(bp.y), z: Math.round(bp.z * 100) / 100 }; await api('/api/lc/me', { method: 'PATCH', body: { bannerPos: v } }); state.me.bannerPos = v; toast('Background saved.'); end(); } catch (er) { fail(er); } };
}

// Location: suggestions to pick from, but anything typed is fine ("fell from heaven" included).
export const LOCATIONS = ['Atlanta, GA', 'Austin, TX', 'Baltimore, MD', 'Birmingham, AL', 'Boston, MA', 'Charlotte, NC', 'Chicago, IL', 'Cleveland, OH', 'Columbus, OH', 'Dallas, TX', 'Denver, CO', 'Detroit, MI', 'Houston, TX', 'Indianapolis, IN', 'Jackson, MS', 'Jacksonville, FL', 'Kansas City, MO', 'Las Vegas, NV', 'Los Angeles, CA', 'Louisville, KY', 'Memphis, TN', 'Miami, FL', 'Milwaukee, WI', 'Minneapolis, MN', 'Nashville, TN', 'New Orleans, LA', 'New York, NY', 'Newark, NJ', 'Oakland, CA', 'Oklahoma City, OK', 'Orlando, FL', 'Philadelphia, PA', 'Phoenix, AZ', 'Pittsburgh, PA', 'Portland, OR', 'Raleigh, NC', 'Richmond, VA', 'Sacramento, CA', 'San Antonio, TX', 'San Diego, CA', 'San Francisco, CA', 'Seattle, WA', 'St. Louis, MO', 'Tampa, FL', 'Washington, DC', 'London, UK', 'Toronto, Canada', 'Lagos, Nigeria', 'Kingston, Jamaica', 'Online', 'Worldwide', 'On the move', 'Everywhere and nowhere'];
export function locationList() {
  if (document.getElementById('lc-loc')) return 'lc-loc';
  document.body.insertAdjacentHTML('beforeend', '<datalist id="lc-loc">' + LOCATIONS.map(l => '<option value="' + esc(l) + '">').join('') + '</datalist>');
  return 'lc-loc';
}

// ----- Mic dictation + typing help on every text box -----
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let listening = null;
function dictate(btn, el) {
  if (listening) { listening.stop(); return; }
  const r = new SR(); r.lang = navigator.language || 'en-US'; r.interimResults = true; r.continuous = true;
  const base = el.value, sep = base && !/\s$/.test(base) ? ' ' : ''; let finalText = '';
  r.onresult = e => { let interim = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) finalText += t; else interim += t; } el.value = (base + sep + finalText + interim).slice(0, el.maxLength > 0 ? el.maxLength : 1e5); el.dispatchEvent(new Event('input', { bubbles: true })); };
  r.onerror = e => { if (e.error === 'not-allowed') toast('Allow the microphone to talk instead of type.'); };
  r.onend = () => { listening = null; btn.classList.remove('on'); btn.setAttribute('aria-pressed', 'false'); };
  try { r.start(); listening = r; btn.classList.add('on'); btn.setAttribute('aria-pressed', 'true'); toast('Listening… tap the mic again to stop.'); } catch { listening = null; }
}
function addMic(el) {
  if (el.dataset.micd || el.type === 'email' || el.type === 'url' || el.name === 'handle' || el.closest('[data-nomic]')) return;
  el.dataset.micd = '1';
  el.setAttribute('autocorrect', 'on'); el.setAttribute('autocapitalize', el.getAttribute('autocapitalize') || 'sentences'); el.spellcheck = true; // phones show their word-prediction bar
  if (!SR) return;
  const w = document.createElement('span'); w.className = 'dictw' + (el.tagName === 'TEXTAREA' ? ' ta' : '');
  el.replaceWith(w); w.append(el);
  w.insertAdjacentHTML('beforeend', '<button type="button" class="dict" aria-label="Talk to type" aria-pressed="false" title="Talk to type">' + icon('mic') + '</button>');
  w.lastElementChild.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); dictate(e.currentTarget, el); el.focus(); });
}

// @people and #tags suggestions while typing
let sugBox = null, sugT = 0;
const closeSug = () => { sugBox?.remove(); sugBox = null; };
async function suggest(el) {
  const v = el.value.slice(0, el.selectionStart || 0), m = /(^|\s)([@#][\w.]{1,24})$/.exec(v);
  if (!m) return closeSug();
  const tok = m[2], my = ++sugT;
  let d; try { d = await api('/api/lc/suggest?q=' + encodeURIComponent(tok)); } catch { return; }
  if (my !== sugT) return;
  const items = tok[0] === '@' ? (d.people || []).map(p => ({ ins: '@' + p.handle, html: avatar(p, 'xs') + '<b>' + esc(p.name) + '</b><small class="dim">@' + esc(p.handle) + '</small>' })) : (d.tags || []).map(t => ({ ins: '#' + t, html: '<b>#' + esc(t) + '</b>' }));
  if (!items.length) return closeSug();
  closeSug(); sugBox = document.createElement('div'); sugBox.className = 'sugg'; sugBox.setAttribute('role', 'listbox');
  sugBox.innerHTML = items.map((it, i) => '<button type="button" role="option" data-i="' + i + '">' + it.html + '</button>').join('');
  const r = el.getBoundingClientRect(); Object.assign(sugBox.style, { left: Math.max(8, r.left) + 'px', top: (r.bottom + 4 + scrollY) + 'px', width: Math.min(320, r.width) + 'px' });
  document.body.append(sugBox);
  sugBox.addEventListener('mousedown', e => e.preventDefault());
  sugBox.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; const it = items[+b.dataset.i], pos = el.selectionStart, before = el.value.slice(0, pos).replace(/[@#][\w.]{1,24}$/, it.ins + ' '); el.value = before + el.value.slice(pos); el.setSelectionRange(before.length, before.length); el.dispatchEvent(new Event('input', { bubbles: true })); closeSug(); el.focus(); });
}
export function enhanceInputs(root = document) {
  $$('textarea, input.inp[data-mic], input.inp[name=t], input.inp[name=cap], input.inp[name=r], input.inp[name=n], .msg-f input, input[name=body]', root).forEach(addMic);
}
document.addEventListener('input', e => { const el = e.target; if (el.matches?.('textarea, input[data-mic], input[name=body], input[name=r]') && state.me) { clearTimeout(el._sg); el._sg = setTimeout(() => suggest(el), 160); } });
document.addEventListener('focusout', () => setTimeout(closeSug, 150));
new MutationObserver(() => { cancelAnimationFrame(enhanceInputs._r); enhanceInputs._r = requestAnimationFrame(() => enhanceInputs()); }).observe(document.documentElement, { childList: true, subtree: true });
