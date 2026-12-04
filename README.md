# Loop Crew

Loop Crew is a social, creative, learning and shopping community. It's owned by SiteStyles and kept as its own brand.

**The live copy runs inside the SiteStyles platform.** The SiteStyles repository is the source of truth. This repository is a snapshot of the Loop Crew parts, kept for organization and future separation.

## What's here
- `lib/loopcrew/` is the server code: API routes under `/api/lc/*` and the database tables (`lc_*`). It covers:
  - Stories, Crew Notes and music
  - Public profile pages
  - Collab posts, @ and # suggestions
  - Loop Rooms and Go Live (`live.mjs`)
  - Loop Arcade (`arcade.mjs`)
  - Demo content
- `public/loopcrew/` is the web app: home feed, Stories, Notes, profiles, music and video players, Shop, Classes, Messages, Notifications, Post Roulette, Settings and the color looks.
  - `studio/` is Loop Crew Studio, the Post Roulette editor for posts, stories and reels.
  - `arcade/` holds the game rules (Pool, Loop Cards, Checkers) shared by the app and the server.
  - `lc-live.js` runs Loop Rooms (live audio) and Go Live (live video), browser to browser.
- `tests/` holds end-to-end tests. They run against the SiteStyles local dev server.

## Depends on (from SiteStyles)
- `lib/portal/core.mjs`: shared helpers (JSON responses, D1 queries, rate limits, email, owner check).
- The Cloudflare Worker that routes `/loopcrew` and `/api/lc/*`, plus the D1 database (`DB`) and R2 storage (`BUCKET`).

## Settings (Cloudflare)
- `LOOPCREW_OPEN`: set to `true` to open sign-up to everyone. Until then, only the owner and invited testers can sign in.
- `LOOPCREW_TESTERS`: optional comma-separated tester emails. Testers can also be added from Safety review.
- `LOOPCREW_HIDE_DEMO`: set to `true` to hide the example profiles and posts.
- `YOUTUBE_API_KEY`: optional. It turns on in-app song search. Without it, people can still paste links or upload songs.

No keys or passwords are stored in this code.
