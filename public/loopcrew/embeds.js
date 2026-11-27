// Loop Crew — recognizes music and video links (and pasted embed codes) and turns them into official players.
// Shared by the app and the server. Uses each provider's own embed player; nothing is downloaded or converted.
export function parseEmbed(input) {
  let s = String(input || '').trim();
  const iframe = /<iframe[^>]+src=["']([^"']+)["']/i.exec(s); // someone pasted an embed code
  if (iframe) s = iframe[1];
  const m = /https?:\/\/[^\s<>"']+/i.exec(s); if (!m) return null;
  let u; try { u = new URL(m[0].replace(/[).,!?]+$/, '')); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const h = u.hostname.replace(/^(www\.|m\.)/, ''), p = u.pathname;
  let id;
  if (h === 'youtu.be') id = p.slice(1, 12);
  else if (/(^|\.)youtube(-nocookie)?\.com$/.test(h)) id = u.searchParams.get('v') || (/^\/(?:embed|shorts|live|v)\/([\w-]{11})/.exec(p) || [])[1];
  if (id && /^[\w-]{11}$/.test(id)) return { provider: 'youtube', kind: h === 'music.youtube.com' ? 'music' : 'video', id, url: 'https://www.youtube.com/watch?v=' + id, embed: 'https://www.youtube-nocookie.com/embed/' + id, thumb: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg', full: true };
  if (h === 'vimeo.com' || h === 'player.vimeo.com') { const v = /(\d{6,})/.exec(p); if (v) return { provider: 'vimeo', kind: 'video', id: v[1], url: 'https://vimeo.com/' + v[1], embed: 'https://player.vimeo.com/video/' + v[1], full: true }; }
  if (h === 'open.spotify.com') { const v = /^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]{10,40})/.exec(p); if (v) return { provider: 'spotify', kind: 'music', type: v[1], id: v[2], url: 'https://open.spotify.com/' + v[1] + '/' + v[2], embed: 'https://open.spotify.com/embed/' + v[1] + '/' + v[2], full: false, note: 'Spotify plays a 30-second preview unless the listener is signed in to Spotify in this browser.' }; }
  if (h === 'music.apple.com' || h === 'embed.music.apple.com') { const v = /^\/([a-z]{2})\/(album|playlist|song|music-video|station)\/([^/]*)\/?([\w.-]+)?/.exec(p); if (v) { const path = p.replace(/\/$/, ''); return { provider: 'apple', kind: v[2] === 'music-video' ? 'video' : 'music', id: path, title: decodeURIComponent(v[3] || '').replace(/-/g, ' '), url: 'https://music.apple.com' + path + u.search, embed: 'https://embed.music.apple.com' + path + u.search, full: false, note: 'Apple Music plays a preview unless the listener is signed in to Apple Music in this browser.' }; } }
  if (h === 'soundcloud.com' || h === 'on.soundcloud.com') { if (p.split('/').filter(Boolean).length >= 1) { const clean = 'https://soundcloud.com' + p.replace(/\/$/, ''); return { provider: 'soundcloud', kind: 'music', id: p, url: clean, embed: 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(clean) + '&visual=false&show_comments=false', full: true }; } }
  return null;
}
export const providerName = { youtube: 'YouTube', vimeo: 'Vimeo', spotify: 'Spotify', apple: 'Apple Music', soundcloud: 'SoundCloud', upload: 'Uploaded audio' };
