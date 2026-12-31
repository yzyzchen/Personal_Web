/* The like counter behind like.js, a Cloudflare Worker with a D1 database.
     GET   ->  {"count": n}
     POST  {"n": how many}  ->  the new {"count": n}
   It keeps one number and nothing about who pressed. Deploy with
   "npx wrangler deploy" in this folder. */
const SITES = ["https://yz-c.com", "https://www.yz-c.com"];
const MOST = 50;                       // likes in one request, as in like.js

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const headers = { "Content-Type": "application/json", "Cache-Control": "no-store", "Vary": "Origin" };
    if (SITES.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });

    if (request.method === "GET") {
      const row = await env.DB.prepare("SELECT count FROM likes WHERE id = 1").first();
      return reply(200, { count: row ? row.count : 0 });
    }
    if (request.method !== "POST") return reply(405, { error: "GET or POST" });
    if (!SITES.includes(origin)) return reply(403, { error: "only from the site itself" });
    let n;
    try { n = JSON.parse((await request.text()).slice(0, 200)).n; } catch (e) { /* refused below */ }
    if (!Number.isInteger(n) || n < 1 || n > MOST) return reply(400, { error: "n must be a whole number from 1 to " + MOST });
    // one statement, so likes that arrive together are all counted
    const row = await env.DB.prepare("INSERT INTO likes (id, count) VALUES (1, ?1) ON CONFLICT (id) DO UPDATE SET count = count + ?1 RETURNING count").bind(n).first();
    return reply(200, { count: row.count });
  },
};
