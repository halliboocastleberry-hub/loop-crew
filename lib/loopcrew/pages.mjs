// Loop Crew web pages. One app shell (public/loopcrew/index.html) for every /loopcrew/... address,
// with public profile and community pages getting their own title, description and preview image (SEO).
// While in private testing every page carries noindex; flip LOOPCREW_OPEN="true" to let search engines in.
import { ensure } from "./db.mjs";
import { seedDemo } from "./seed.mjs";
import { mediaUrl, isOpen } from "./api.mjs";
import { origin } from "../portal/core.mjs";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const isLoopCrewPage = path => path === "/loopcrew" || /^\/loopcrew\/@/.test(path) || (path.startsWith("/loopcrew/") && !path.startsWith("/loopcrew/studio") && !/\.[a-z0-9]{2,5}$/i.test(path));

export async function loopCrewPage(request, env, path) {
  const r = await env.ASSETS.fetch(new Request(new URL("/loopcrew/index.html", request.url), { method: "GET" }));
  let html = await r.text();
  let title = "Loop Crew", desc = "Loop Crew: the creative community to share, connect, learn and shop.", image = "/loopcrew/demo/sunset-banner.webp", noscript = "";
  try {
    if (env.DB) {
      await ensure(env); await seedDemo(env);
      const prof = /^\/loopcrew\/@([a-z0-9_.]{3,30})\/?$/i.exec(path);
      const comm = /^\/loopcrew\/c\/([a-z0-9-]{2,60})\/?$/i.exec(path);
      if (prof) {
        const u = await env.DB.prepare("SELECT id,handle,name,bio,avatar,privacy,minor FROM lc_users WHERE handle=? AND deleted_at IS NULL AND suspended=0").bind(prof[1].toLowerCase()).first();
        if (u) {
          title = (u.name || u.handle) + " (@" + u.handle + ") · Loop Crew";
          if (u.privacy === "public" && !u.minor) {
            desc = (u.bio || "See " + (u.name || u.handle) + " on Loop Crew.").slice(0, 160);
            image = mediaUrl(u.avatar) || image;
            const posts = (await env.DB.prepare("SELECT body FROM lc_posts WHERE user_id=? AND deleted_at IS NULL AND hidden=0 AND status='published' AND visibility='public' AND sensitive=0 AND community_id IS NULL AND publish_at<=strftime('%s','now') ORDER BY publish_at DESC LIMIT 10").bind(u.id).all()).results || [];
            noscript = "<h1>" + esc(u.name || u.handle) + "</h1><p>" + esc(u.bio || "") + "</p>" + posts.map(p => "<p>" + esc(p.body) + "</p>").join("");
          } else desc = "This profile is private.";
        }
      } else if (comm) {
        const c = await env.DB.prepare("SELECT name,about,privacy FROM lc_communities WHERE slug=? AND deleted_at IS NULL").bind(comm[1].toLowerCase()).first();
        if (c) { title = c.name + " · Loop Crew Community"; desc = (c.about || "A Loop Crew community.").slice(0, 160); noscript = "<h1>" + esc(c.name) + "</h1><p>" + esc(c.about || "") + "</p>"; }
      }
    }
  } catch { /* the app shell still works */ }
  const abs = u => /^https?:/.test(u) ? u : origin(env) + u;
  const meta = "<title>" + esc(title) + "</title><meta name=\"description\" content=\"" + esc(desc) + "\">" +
    "<meta property=\"og:title\" content=\"" + esc(title) + "\"><meta property=\"og:description\" content=\"" + esc(desc) + "\"><meta property=\"og:image\" content=\"" + esc(abs(image)) + "\"><meta property=\"og:type\" content=\"website\"><meta name=\"twitter:card\" content=\"summary_large_image\">" +
    (isOpen(env) ? "" : "<meta name=\"robots\" content=\"noindex,nofollow\">");
  html = html.replace(/<title>[^<]*<\/title>/, meta).replace("<!--SEO-->", noscript ? "<noscript><div class=\"seo\">" + noscript + "</div></noscript>" : "");
  return new Response(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Frame-Options": "SAMEORIGIN", "Referrer-Policy": "strict-origin-when-cross-origin", "X-Content-Type-Options": "nosniff" } });
}
