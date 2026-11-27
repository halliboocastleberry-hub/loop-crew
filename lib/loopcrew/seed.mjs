// Loop Crew demonstration content: clearly labeled example profiles, posts, communities, products and a class,
// so new members don't land on an empty platform. Demo accounts have no email (nobody can sign in as them),
// are marked demo=1 everywhere, and can be hidden with LOOPCREW_HIDE_DEMO="true" once real activity grows.
import { nowSeconds } from "../portal/core.mjs";

let seeded = false;
const D = "/loopcrew/demo/";
const USERS = [
  ["demo_aaliyah", "aaliyah.demo", "Aaliyah M.", "personal", "Good vibes only. Sunsets, music and my people.", ["Music", "Travel", "Family"], "New York, NY", D + "aaliyah.webp", D + "sunset-banner.webp", "twilight", "Feeling grateful", null],
  ["demo_printqueen", "theprintqueen.demo", "The Print Queen", "business", "Custom apparel, tumblers and print classes. Print. Create. Sell. Repeat.", ["Printmaking", "Fashion", "Small business"], "Atlanta, GA", D + "pq-avatar.webp", D + "pq-banner.webp", "crown", null, { category: "Custom apparel", hours: "Mon–Sat, 10am–6pm", area: "Ships nationwide" }],
  ["demo_printlab", "printlab.demo", "PrintLab Studio", "business", "Learn to design, print and sell your own apparel.", ["Printmaking", "Education", "Entrepreneurship"], "Atlanta, GA", D + "classroom.webp", D + "printclass.webp", "crown", null, { category: "Classes", hours: "Online, any time" }],
  ["demo_kitchen", "honeygarlic.demo", "Honey Garlic Kitchen", "business", "Comfort plates made fresh. Pickup and local delivery.", ["Cooking", "Food", "Local"], "Atlanta, GA", D + "food.webp", D + "salmon.webp", "crown", null, { category: "Food", hours: "Thu–Sun, 11am–7pm", area: "Pickup" }],
  ["demo_glow", "glowbyjade.demo", "Jade Glow", "creator", "GRWM, skincare and everyday beauty.", ["Beauty", "GRWM", "Fashion"], "Houston, TX", D + "hero.webp", D + "beauty.webp", "crown", "Glowing", null],
  ["demo_sparkle", "sparklepro.demo", "Sparkle Pro Cleaning", "business", "Home and office cleaning you can count on.", ["Services", "Home"], "Atlanta, GA", D + "services.webp", null, "crown", null, { category: "Cleaning & services", hours: "Mon–Fri, 8am–5pm" }],
  ["demo_beats", "nightowlbeats.demo", "Night Owl Beats", "creator", "Producer. Late-night sessions and fresh beats.", ["Music", "Hip hop", "Producers"], "Detroit, MI", D + "g3.webp", D + "g3.webp", "twilight", "In the studio", null],
];
const H = 3600;
const POSTS = [
  ["demo_p1", "demo_kitchen", "Today’s special: Honey Garlic Salmon Plate with seasoned veggies and jasmine rice. #SmallBusiness #FoodLovers", [D + "salmon.webp"], 2],
  ["demo_p2", "demo_printlab", "New class alert! Learn how to design, print and sell your own custom apparel. Enroll free in Printmaking 101. #Printmaking #SmallBusiness", [D + "printclass.webp"], 5],
  ["demo_p3", "demo_aaliyah", "Golden hour on the coast. Saving this one forever. #Travel", [D + "g2.webp"], 9],
  ["demo_p4", "demo_glow", "Get ready with me: soft glam in 10 minutes, three brushes, that’s it. #GRWM #Beauty", [D + "beauty.webp"], 12],
  ["demo_p5", "demo_printqueen", "New drop: the Crown Tumbler is here. Link in my storefront. #ShopBlack #Printmaking", [D + "tumbler.webp"], 20],
  ["demo_p6", "demo_beats", "Crowd was on another level last night. New beat pack coming soon. #Music", [D + "g3.webp"], 26],
  ["demo_p7", "demo_aaliyah", "Breakfast of champions. #Wellness", [D + "g4.webp"], 30],
  ["demo_p8", "demo_sparkle", "Fall cleaning slots are open. Message us to book a walkthrough. #SmallBusiness", [D + "services.webp"], 34],
  ["demo_p9", "demo_aaliyah", "Palm trees and pink skies.", [D + "g5.webp"], 48],
  ["demo_p10", "demo_printqueen", "Custom tee orders are open for the holidays. #Printmaking", [D + "tee.webp"], 52],
];
const POLL = ["demo_p11", "demo_glow", "What should my next GRWM be?", { options: ["Date night", "Work day", "Weekend brunch"] }, 15];
const COMMS = [
  ["demo_c1", "cooking-and-food", "Cooking & Food", "Share recipes, plates and kitchen wins.", "Cooking & Food", "demo_kitchen"],
  ["demo_c2", "fashion-and-beauty", "Fashion & Beauty", "Looks, routines and style tips.", "Fashion & Beauty", "demo_glow"],
  ["demo_c3", "music-makers", "Music Makers", "Producers, singers and fans sharing sounds.", "Music", "demo_beats"],
  ["demo_c4", "gaming-crew", "Gaming Crew", "Squad up, share clips and talk games.", "Gaming", "demo_aaliyah"],
  ["demo_c5", "parenting-village", "Parenting Village", "Real talk and support from parents.", "Parenting", "demo_aaliyah"],
  ["demo_c6", "travel-diaries", "Travel Diaries", "Trips, tips and dream spots.", "Travel", "demo_aaliyah"],
  ["demo_c7", "entertainment-tonight", "Entertainment", "Shows, movies and everything pop culture.", "Entertainment", "demo_beats"],
  ["demo_c8", "atlanta-local", "Atlanta Local", "What’s happening around the city.", "Local", "demo_sparkle"],
  ["demo_c9", "entrepreneurs-circle", "Entrepreneurs Circle", "Build, sell and grow together.", "Entrepreneurship", "demo_printqueen"],
  ["demo_c10", "learn-together", "Learn Together", "Classes, tutorials and study buddies.", "Education", "demo_printlab"],
];
const PRODUCTS = [
  ["demo_pr1", "demo_printqueen", "SiteStyles Hoodie", 4999, "Fashion", "Heavyweight black hoodie with the gold crown SiteStyles print.", D + "hoodie.webp"],
  ["demo_pr2", "demo_printqueen", "Lips Graphic Tee", 2999, "Fashion", "Soft cotton tee with a sparkle lips graphic.", D + "tee.webp"],
  ["demo_pr3", "demo_printqueen", "Crown Tumbler", 2499, "Home", "Insulated tumbler with gold crown.", D + "tumbler.webp"],
  ["demo_pr4", "demo_glow", "Soft Glam Brush Set", 3400, "Beauty", "The three brushes from my GRWM videos.", D + "beauty.webp"],
  ["demo_pr5", "demo_kitchen", "Honey Garlic Salmon Plate", 1800, "Food", "Salmon, seasoned veggies and jasmine rice.", D + "salmon.webp"],
];
const LESSONS = [["Getting Started", 6], ["Design Setup", 8], ["Printing Methods", 11], ["Press & Finish", 8], ["Sell Your Products", 10]];

export async function seedDemo(env) {
  if (seeded) return;
  if (await env.DB.prepare("SELECT 1 FROM lc_users WHERE id='demo_aaliyah'").first()) { seeded = true; return; }
  const t = nowSeconds(), S = [];
  const q = (sql, ...a) => S.push(env.DB.prepare(sql).bind(...a));
  for (const [id, handle, name, type, bio, interests, loc, avatar, banner, theme, mood, biz] of USERS)
    q("INSERT OR IGNORE INTO lc_users (id,handle,name,type,bio,interests,location,avatar,banner,theme,mood,biz,demo,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,?)", id, handle, name, type, bio, JSON.stringify(interests), loc, avatar, banner, theme, mood, biz ? JSON.stringify(biz) : null, t - 40 * 86400);
  for (const [id, uid, body, media, hours] of POSTS) {
    q("INSERT OR IGNORE INTO lc_posts (id,user_id,kind,body,media,status,publish_at,created_at,demo) VALUES (?,?,?,?,?,'published',?,?,1)", id, uid, "photo", body, JSON.stringify(media.map(m => ({ m, t: "image" }))), t - hours * H, t - hours * H);
    for (const tag of [...body.matchAll(/#([A-Za-z0-9_]{2,40})/g)].map(m => m[1].toLowerCase())) q("INSERT OR IGNORE INTO lc_tags (post_id,tag,created_at) VALUES (?,?,?)", id, tag, t - hours * H);
  }
  q("INSERT OR IGNORE INTO lc_posts (id,user_id,kind,body,poll,media,status,publish_at,created_at,demo) VALUES (?,?,?,?,?,'[]','published',?,?,1)", POLL[0], POLL[1], "poll", POLL[2], JSON.stringify(POLL[3]), t - POLL[4] * H, t - POLL[4] * H);
  for (const [id, slug, name, about, topic, owner] of COMMS) {
    q("INSERT OR IGNORE INTO lc_communities (id,slug,name,about,topic,privacy,owner,demo,created_at) VALUES (?,?,?,?,?,'public',?,1,?)", id, slug, name, about, topic, owner, t - 30 * 86400);
    q("INSERT OR IGNORE INTO lc_members (community_id,user_id,role,joined_at) VALUES (?,?,'owner',?)", id, owner, t - 30 * 86400);
    q("INSERT OR IGNORE INTO lc_posts (id,user_id,community_id,kind,body,media,status,publish_at,created_at,demo) VALUES (?,?,?,'post',?,'[]','published',?,?,1)", id + "_welcome", owner, id, "Welcome to " + name + "! This is an example community showing what Loop Crew communities look like. Real ones are started by members.", t - 29 * 86400, t - 29 * 86400);
  }
  for (const [id, uid, name, price, cat, about, img] of PRODUCTS)
    q("INSERT OR IGNORE INTO lc_products (id,user_id,name,price_cents,category,about,image,demo,created_at) VALUES (?,?,?,?,?,?,?,1,?)", id, uid, name, price, cat, about, img, t - 20 * 86400);
  q("UPDATE lc_posts SET products=? WHERE id='demo_p5'", JSON.stringify(["demo_pr3"]));
  q("UPDATE lc_posts SET products=? WHERE id='demo_p1'", JSON.stringify(["demo_pr5"]));
  q("INSERT OR IGNORE INTO lc_classes (id,user_id,title,about,cover,demo,created_at) VALUES (?,?,?,?,?,1,?)", "demo_class1", "demo_printlab", "Printmaking 101: Design, Print & Sell", "A step-by-step class showing how to create custom apparel and products and start a print business. Example class: lessons have no video yet.", D + "classroom.webp", t - 20 * 86400);
  LESSONS.forEach(([title, min], i) => q("INSERT OR IGNORE INTO lc_lessons (id,class_id,title,minutes,notes,pos) VALUES (?,?,?,?,?,?)", "demo_l" + (i + 1), "demo_class1", title, min, "Example lesson.", i));
  for (const [a, b] of [["demo_aaliyah", "demo_glow"], ["demo_aaliyah", "demo_beats"], ["demo_glow", "demo_printqueen"], ["demo_printqueen", "demo_printlab"], ["demo_kitchen", "demo_sparkle"]])
    q("INSERT OR IGNORE INTO lc_follows (follower,followee,status,created_at) VALUES (?,?,'active',?)", a, b, t - 10 * 86400);
  q("INSERT OR IGNORE INTO lc_top10 (owner,member,status,pos,created_at) VALUES ('demo_aaliyah','demo_glow','approved',0,?)", t);
  q("INSERT OR IGNORE INTO lc_top10 (owner,member,status,pos,created_at) VALUES ('demo_glow','demo_aaliyah','approved',0,?)", t);
  q("INSERT OR IGNORE INTO lc_playlists (id,user_id,title,items,created_at) VALUES ('demo_pl1','demo_aaliyah','Sunday Reset',?,?)", JSON.stringify([{ title: "Example track one", artist: "Example artist" }, { title: "Example track two", artist: "Example artist" }]), t);
  await env.DB.batch(S);
  seeded = true;
}
