/* The counters behind like.js and visits.js, a Cloudflare Worker with a D1
   database.
     GET   /        ->  {"count": n}
     POST  /        {"n": how many}  ->  the new {"count": n}
     GET   /visits  ->  {"total": n, "today": n}
     POST  /visits  ->  the same, with one more visit
   It keeps numbers only, nothing about who came or who pressed. Deploy with
   "npx wrangler deploy" in this folder. */
const SITES = ["https://yz-c.com", "https://www.yz-c.com"];
const MOST = 50;                       // likes in one request, as in like.js

// the day where the site's owner lives, as 2027-01-01
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit" }).format(new Date());

async function visits(db, add) {
  const day = today();
  if (add) {
    const one = db.prepare("INSERT INTO visits (day, count) VALUES (?1, 1) ON CONFLICT (day) DO UPDATE SET count = count + 1 RETURNING count");
    const [all, now] = await db.batch([one.bind("total"), one.bind(day)]);
    return { total: all.results[0].count, today: now.results[0].count };
  }
  const { results } = await db.prepare("SELECT day, count FROM visits WHERE day IN ('total', ?1)").bind(day).all();
  const of = (key) => { const row = results.find((r) => r.day === key); return row ? row.count : 0; };
  return { total: of("total"), today: of(day) };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const headers = { "Content-Type": "application/json", "Cache-Control": "no-store", "Vary": "Origin" };
    if (SITES.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });

    const path = new URL(request.url).pathname;
    if (path !== "/" && path !== "/visits") return reply(404, { error: "/ or /visits" });

    if (request.method === "GET") {
      if (path === "/visits") return reply(200, await visits(env.DB, false));
      const row = await env.DB.prepare("SELECT count FROM likes WHERE id = 1").first();
      return reply(200, { count: row ? row.count : 0 });
    }
    if (request.method !== "POST") return reply(405, { error: "GET or POST" });
    if (!SITES.includes(origin)) return reply(403, { error: "only from the site itself" });
    if (path === "/visits") return reply(200, await visits(env.DB, true));
    let n;
    try { n = JSON.parse((await request.text()).slice(0, 200)).n; } catch (e) { /* refused below */ }
    if (!Number.isInteger(n) || n < 1 || n > MOST) return reply(400, { error: "n must be a whole number from 1 to " + MOST });
    // one statement, so likes that arrive together are all counted
    const row = await env.DB.prepare("INSERT INTO likes (id, count) VALUES (1, ?1) ON CONFLICT (id) DO UPDATE SET count = count + ?1 RETURNING count").bind(n).first();
    return reply(200, { count: row.count });
  },
};
