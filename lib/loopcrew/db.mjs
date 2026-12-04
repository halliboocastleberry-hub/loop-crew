// Loop Crew — its own tables (lc_*), separate from SiteStyles accounts and data.
// Created lazily, like the rest of the platform. Nothing here reads SiteStyles HQ data.
let ready = false;
export async function ensure(env) {
  if (ready) return;
  const S = [
    // accounts (separate from SiteStyles users)
    "CREATE TABLE IF NOT EXISTS lc_users (id TEXT PRIMARY KEY, email TEXT UNIQUE, handle TEXT UNIQUE, name TEXT, type TEXT NOT NULL DEFAULT 'personal', bio TEXT, interests TEXT, location TEXT, avatar TEXT, banner TEXT, theme TEXT, mood TEXT, song_title TEXT, song_url TEXT, links TEXT, biz TEXT, privacy TEXT NOT NULL DEFAULT 'public', dm_from TEXT NOT NULL DEFAULT 'everyone', birth_year INTEGER, minor INTEGER NOT NULL DEFAULT 0, sensitive_ok INTEGER NOT NULL DEFAULT 0, feed_prefs TEXT, notif_prefs TEXT, ss_user_id TEXT, demo INTEGER NOT NULL DEFAULT 0, verified INTEGER NOT NULL DEFAULT 0, founding INTEGER NOT NULL DEFAULT 0, suspended INTEGER NOT NULL DEFAULT 0, terms_at INTEGER, created_at INTEGER NOT NULL, deleted_at INTEGER)",
    "CREATE TABLE IF NOT EXISTS lc_sessions (id_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, persistent INTEGER NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)",
    "CREATE INDEX IF NOT EXISTS lc_sessions_user ON lc_sessions(user_id)",
    "CREATE TABLE IF NOT EXISTS lc_codes (email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL)",
    "CREATE TABLE IF NOT EXISTS lc_media (key TEXT PRIMARY KEY, owner TEXT NOT NULL, type TEXT NOT NULL, size INTEGER NOT NULL, created_at INTEGER NOT NULL)",
    // posts & engagement
    "CREATE TABLE IF NOT EXISTS lc_posts (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, community_id TEXT, kind TEXT NOT NULL DEFAULT 'post', body TEXT, media TEXT, poll TEXT, products TEXT, repost_of TEXT, sensitive INTEGER NOT NULL DEFAULT 0, visibility TEXT NOT NULL DEFAULT 'public', status TEXT NOT NULL DEFAULT 'published', publish_at INTEGER NOT NULL, created_at INTEGER NOT NULL, edited_at INTEGER, hidden INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER, demo INTEGER NOT NULL DEFAULT 0)",
    "CREATE INDEX IF NOT EXISTS lc_posts_user ON lc_posts(user_id, publish_at)",
    "CREATE INDEX IF NOT EXISTS lc_posts_time ON lc_posts(publish_at)",
    "CREATE INDEX IF NOT EXISTS lc_posts_comm ON lc_posts(community_id, publish_at)",
    "CREATE INDEX IF NOT EXISTS lc_posts_repost ON lc_posts(repost_of)",
    "CREATE TABLE IF NOT EXISTS lc_post_collabs (post_id TEXT NOT NULL, user_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL, PRIMARY KEY(post_id, user_id))",
    "CREATE INDEX IF NOT EXISTS lc_post_collabs_user ON lc_post_collabs(user_id, status)",
    "CREATE TABLE IF NOT EXISTS lc_tags (post_id TEXT NOT NULL, tag TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(post_id, tag))",
    "CREATE INDEX IF NOT EXISTS lc_tags_tag ON lc_tags(tag, created_at)",
    "CREATE TABLE IF NOT EXISTS lc_reactions (post_id TEXT NOT NULL, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(post_id, user_id))",
    "CREATE TABLE IF NOT EXISTS lc_saves (post_id TEXT NOT NULL, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(post_id, user_id))",
    "CREATE TABLE IF NOT EXISTS lc_votes (post_id TEXT NOT NULL, user_id TEXT NOT NULL, choice INTEGER NOT NULL, PRIMARY KEY(post_id, user_id))",
    "CREATE TABLE IF NOT EXISTS lc_comments (id TEXT PRIMARY KEY, post_id TEXT NOT NULL, user_id TEXT NOT NULL, parent_id TEXT, body TEXT NOT NULL, created_at INTEGER NOT NULL, deleted_at INTEGER)",
    "CREATE INDEX IF NOT EXISTS lc_comments_post ON lc_comments(post_id, created_at)",
    "CREATE TABLE IF NOT EXISTS lc_templates (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL)",
    // crew
    "CREATE TABLE IF NOT EXISTS lc_follows (follower TEXT NOT NULL, followee TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', created_at INTEGER NOT NULL, PRIMARY KEY(follower, followee))",
    "CREATE INDEX IF NOT EXISTS lc_follows_followee ON lc_follows(followee)",
    "CREATE TABLE IF NOT EXISTS lc_top10 (owner TEXT NOT NULL, member TEXT NOT NULL, status TEXT NOT NULL, pos INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, PRIMARY KEY(owner, member))",
    "CREATE INDEX IF NOT EXISTS lc_top10_member ON lc_top10(member)",
    "CREATE TABLE IF NOT EXISTS lc_blocks (blocker TEXT NOT NULL, blocked TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(blocker, blocked))",
    "CREATE TABLE IF NOT EXISTS lc_reports (id TEXT PRIMARY KEY, reporter TEXT NOT NULL, target_type TEXT NOT NULL, target_id TEXT NOT NULL, reason TEXT NOT NULL, details TEXT, status TEXT NOT NULL DEFAULT 'open', created_at INTEGER NOT NULL)",
    "CREATE INDEX IF NOT EXISTS lc_reports_target ON lc_reports(target_type, target_id)",
    "CREATE TABLE IF NOT EXISTS lc_notifs (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, kind TEXT NOT NULL, actor TEXT, target TEXT, text TEXT, created_at INTEGER NOT NULL, read INTEGER NOT NULL DEFAULT 0)",
    "CREATE INDEX IF NOT EXISTS lc_notifs_user ON lc_notifs(user_id, id)",
    "CREATE TABLE IF NOT EXISTS lc_views (user_id TEXT NOT NULL, day INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(user_id, day))",
    "CREATE TABLE IF NOT EXISTS lc_collabs (id TEXT PRIMARY KEY, from_user TEXT NOT NULL, to_user TEXT NOT NULL, note TEXT, status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL)",
    "CREATE TABLE IF NOT EXISTS lc_playlists (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL, items TEXT NOT NULL, created_at INTEGER NOT NULL)",
    // communities
    "CREATE TABLE IF NOT EXISTS lc_communities (id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, about TEXT, topic TEXT, privacy TEXT NOT NULL DEFAULT 'public', rules TEXT, cover TEXT, owner TEXT NOT NULL, demo INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, deleted_at INTEGER)",
    "CREATE TABLE IF NOT EXISTS lc_members (community_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL, joined_at INTEGER NOT NULL, PRIMARY KEY(community_id, user_id))",
    "CREATE INDEX IF NOT EXISTS lc_members_user ON lc_members(user_id)",
    // messages (Loop Crew's own; not Tap In)
    "CREATE TABLE IF NOT EXISTS lc_convos (id TEXT PRIMARY KEY, kind TEXT NOT NULL, name TEXT, owner TEXT NOT NULL, created_at INTEGER NOT NULL, last_at INTEGER NOT NULL)",
    "CREATE TABLE IF NOT EXISTS lc_convo_members (convo_id TEXT NOT NULL, user_id TEXT NOT NULL, last_read INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(convo_id, user_id))",
    "CREATE INDEX IF NOT EXISTS lc_cm_user ON lc_convo_members(user_id)",
    "CREATE TABLE IF NOT EXISTS lc_msgs (id INTEGER PRIMARY KEY AUTOINCREMENT, convo_id TEXT NOT NULL, sender TEXT NOT NULL, kind TEXT NOT NULL, body TEXT, file_key TEXT, file_type TEXT, file_name TEXT, to_user TEXT, iv TEXT, created_at INTEGER NOT NULL)",
    "CREATE INDEX IF NOT EXISTS lc_msgs_convo ON lc_msgs(convo_id, id)",
    "CREATE TABLE IF NOT EXISTS lc_keys (user_id TEXT PRIMARY KEY, pub TEXT NOT NULL, updated_at INTEGER NOT NULL)",
    // shop
    "CREATE TABLE IF NOT EXISTS lc_products (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, price_cents INTEGER, category TEXT NOT NULL, about TEXT, image TEXT, url TEXT, affiliate INTEGER NOT NULL DEFAULT 0, demo INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, deleted_at INTEGER)",
    "CREATE INDEX IF NOT EXISTS lc_products_user ON lc_products(user_id)",
    "CREATE TABLE IF NOT EXISTS lc_wish (user_id TEXT NOT NULL, product_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(user_id, product_id))",
    "CREATE TABLE IF NOT EXISTS lc_reviews (id TEXT PRIMARY KEY, product_id TEXT NOT NULL, user_id TEXT NOT NULL, stars INTEGER NOT NULL, body TEXT, created_at INTEGER NOT NULL, UNIQUE(product_id, user_id))",
    // classes
    "CREATE TABLE IF NOT EXISTS lc_classes (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL, about TEXT, cover TEXT, demo INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, deleted_at INTEGER)",
    "CREATE TABLE IF NOT EXISTS lc_lessons (id TEXT PRIMARY KEY, class_id TEXT NOT NULL, title TEXT NOT NULL, video TEXT, notes TEXT, minutes INTEGER, pos INTEGER NOT NULL)",
    "CREATE TABLE IF NOT EXISTS lc_enroll (class_id TEXT NOT NULL, user_id TEXT NOT NULL, done TEXT NOT NULL DEFAULT '[]', completed_at INTEGER, created_at INTEGER NOT NULL, PRIMARY KEY(class_id, user_id))",
    "CREATE TABLE IF NOT EXISTS lc_testers (email TEXT PRIMARY KEY, added_at INTEGER NOT NULL)",
    // stories (24 hours), Crew Notes (24 hours), music search cache + trending songs
    "CREATE TABLE IF NOT EXISTS lc_stories (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, media TEXT NOT NULL, type TEXT NOT NULL, caption TEXT, audience TEXT NOT NULL DEFAULT 'everyone', created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, deleted_at INTEGER)",
    "CREATE INDEX IF NOT EXISTS lc_stories_user ON lc_stories(user_id, expires_at)",
    "CREATE TABLE IF NOT EXISTS lc_story_views (story_id TEXT NOT NULL, user_id TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(story_id, user_id))",
    "CREATE TABLE IF NOT EXISTS lc_story_likes (story_id TEXT NOT NULL, user_id TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(story_id, user_id))",
    "CREATE TABLE IF NOT EXISTS lc_notes (user_id TEXT PRIMARY KEY, text TEXT NOT NULL, audience TEXT NOT NULL DEFAULT 'everyone', created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)",
    "CREATE TABLE IF NOT EXISTS lc_song_cache (q TEXT PRIMARY KEY, results TEXT NOT NULL, at INTEGER NOT NULL)",
    "CREATE TABLE IF NOT EXISTS lc_song_picks (provider TEXT NOT NULL, ref TEXT NOT NULL, title TEXT, artist TEXT, thumb TEXT, url TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, last_at INTEGER NOT NULL, PRIMARY KEY(provider, ref))",
    // reserved for later (not active): sponsored posts / ads
    "CREATE TABLE IF NOT EXISTS lc_sponsored (id TEXT PRIMARY KEY, post_id TEXT NOT NULL, advertiser TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft', budget_cents INTEGER, starts_at INTEGER, ends_at INTEGER, created_at INTEGER NOT NULL)",
  ];
  await env.DB.batch(S.map(s => env.DB.prepare(s)));
  // columns added after phase one (existing accounts keep everything; new columns start empty)
  const have = new Set(((await env.DB.prepare("PRAGMA table_info(lc_users)").all()).results || []).map(c => c.name));
  for (const [col, def] of [["voice_intro", "TEXT"], ["profile_video", "TEXT"], ["autoplay", "TEXT"], ["song_meta", "TEXT"], ["banner_pos", "TEXT"]])
    if (!have.has(col)) { try { await env.DB.prepare("ALTER TABLE lc_users ADD COLUMN " + col + " " + def).run(); } catch { /* added by a parallel request */ } }
  ready = true;
}
