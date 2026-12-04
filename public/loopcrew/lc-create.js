// Loop Crew — the Create button: Post, Story, Reel (Studio), Spin (Post Roulette), Loop Room and Go Live, all in one place.
// Also brings finished Studio pieces back into Loop Crew.
import { $, esc, B, state, icon, api, toast, fail, sheet, closeX, composer, needSignIn } from './lc-core.js';
import { addStory, roulette } from './lc-extra.js';

export const studioUrl = (o = {}) => '/loopcrew/studio/?' + new URLSearchParams({ for: o.for || 'post', ...(o.post ? { post: o.post } : {}), ...(o.media ? { media: o.media } : {}), back: o.back || location.pathname }).toString();

export function createMenu() {
  if (needSignIn()) return;
  const opts = [
    ['post', 'edit', 'Post', 'Words, photos, videos, music, polls'],
    ['story', 'image', 'Story', 'Gone in 24 hours'],
    ['reel', 'wand', 'Reel in Studio', 'Post Roulette editor: text, trim, filters, looks, your sound'],
    ['spin', 'loop', 'Spin', 'Post Roulette wheel picks your next post'],
    ['room', 'rooms', 'Loop Room', 'Live audio. Talk with your crew'],
    ['live', 'live', 'Go Live', 'Live video for your crew'],
  ];
  const s = sheet('<h2>Create' + closeX + '</h2><div class="create-grid">' + opts.map(([k, i, l, d]) => '<button type="button" class="create-opt" data-c="' + k + '">' + icon(i) + '<b>' + l + '</b><small>' + d + '</small></button>').join('') + '</div>', { label: 'Create' });
  s.addEventListener('click', e => {
    const b = e.target.closest('[data-c]'); if (!b) return; const k = b.dataset.c; s.remove();
    if (k === 'post') composer();
    else if (k === 'story') addStory();
    else if (k === 'reel') location.href = studioUrl({ for: 'reel' });
    else if (k === 'spin') spinSheet();
    else if (k === 'room') state.go(B + '/rooms?new=1');
    else if (k === 'live') state.go(B + '/live?new=1');
  });
}
export function spinSheet() {
  const s = sheet('<h2>Spin' + closeX + '</h2><div data-spin></div>', { label: 'Post Roulette spin' });
  s.classList.add('wide'); roulette(s.querySelector('[data-spin]'));
}

/** A finished piece from Studio lands here: post it, add it to your story, or update the post you edited. */
export async function studioReturn() {
  let r; try { r = JSON.parse(sessionStorage.getItem('lc-studio') || 'null'); sessionStorage.removeItem('lc-studio'); } catch { return; }
  if (!r?.key || !state.me) return;
  const m = { key: r.key, url: r.url || '/api/lc/media/' + r.key, kind: r.kind, type: r.kind };
  try {
    if (r.to === 'story') return addStory(m);
    if (r.to === 'update' && r.post) { const { post } = await api('/api/lc/posts/' + r.post); return composer({ edit: { ...post, media: [{ url: m.url, type: r.kind }] } }); }
    composer({ preset: { media: [{ url: m.url, type: r.kind }], body: r.caption || '' }, loop: !!r.reel });
    toast('Your Studio edit is attached. Add a caption and post.');
  } catch (er) { fail(er); }
}
