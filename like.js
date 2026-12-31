/* Likes: every like is a nut that a robot arm tightens onto a plate. As many
   as you want, and none of them comes off again.

   The count lives on a small server. It answers GET with {"count": n} and
   POST, with {"n": how many} as the body, with the new {"count": n}. Its
   address is data-api on #like in index.html; the local preview uses its own.
   With no server, or one that does not answer, the whole block stays hidden.
   Exposes window.Like = { press(n), ready }. */
(function () {
  "use strict";

  const block = document.getElementById("like");
  if (!block || !window.Toys) return;
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = local ? "/api/likes" : block.dataset.api;
  if (!API) return;

  const tr = (text, ...args) => (window.I18n ? window.I18n.t(text, ...args) : text.replace(/\{(\d)\}/g, (m, i) => args[i]));
  const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
  const canvas = block.querySelector("canvas"), hud = block.querySelector(".toy-hud");
  const out = block.querySelector("output"), button = block.querySelector("[data-act=like]");
  const MOST = 50;                       // likes in one request

  let shown = 0, queue = 0;              // on the counter; pressed but not tightened yet
  let unsent = 0, sending = 0, timer = 0, tries = 0, offline = false;

  /* ---- the server ---- */
  // plain text keeps the browser from asking permission first (no CORS preflight)
  const post = (n) => fetch(API, { method: "POST", keepalive: true, body: JSON.stringify({ n }) }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  function flush() {
    timer = 0;
    if (sending || !unsent) return;
    const n = sending = Math.min(unsent, MOST);
    unsent -= n;
    post(n).then((data) => {
      sending = 0; tries = 0; offline = false;
      const others = data.count - (shown + queue - unsent);     // likes that came in from elsewhere
      if (others > 0) { shown += others; show(); }
      if (unsent) flush();
    }, () => {
      sending = 0; unsent += n;
      if (++tries < 4) timer = setTimeout(flush, 1500 * tries); else offline = true;
    });
  }
  window.addEventListener("pagehide", () => {
    if (unsent && navigator.sendBeacon) { navigator.sendBeacon(API, JSON.stringify({ n: Math.min(unsent, MOST) })); unsent = 0; }
  });

  function show(bump) {
    out.textContent = shown.toLocaleString("en-US");
    if (bump && out.animate && !view.still.matches) out.animate([{ transform: "scale(1.22)" }, { transform: "none" }], { duration: 220, easing: "ease-out" });
  }

  function press(n) {
    n = clamp(Math.floor(n) || 1, 1, MOST);
    queue += n; unsent += n;
    if (offline) { offline = false; tries = 0; }
    if (!timer) timer = setTimeout(flush, 500);
    if (view.still.matches) { shown += queue; filled = (filled + queue) % N; queue = 0; thanks = 3; show(); view.repaint(); }
  }

  /* ---- the cell: a rail, one arm, a tray of nuts and a plate of studs ---- */
  const L = 80, RAIL = 36, TRAY = 34, FIRST = 92;
  let N = 6, gap = 44, bench = 190, filled = 0, slide = 0, thanks = 0, sparks = [], pops = [];
  const arm = { base: 60, x: 60, y: 90, fx: 0, fy: 0, phase: "fetch", t: 0, nut: 0, turn: 0 };     // nut: how many it holds
  const studX = (i) => FIRST + i * gap;
  const ease = (u) => u * u * (3 - 2 * u);

  function begin(phase) { arm.phase = phase; arm.t = 0; arm.fx = arm.x; arm.fy = arm.y; }
  function go(x, y, dt, time) {
    arm.t += dt / time;
    const e = ease(Math.min(1, arm.t));
    arm.x = arm.fx + (x - arm.fx) * e;
    arm.y = arm.fy + (y - arm.fy) * e - Math.sin(Math.PI * Math.min(1, arm.t)) * 22;
    return arm.t >= 1;
  }

  function step(dt) {
    const speed = clamp(queue / 2, 1, 5);          // a queue makes it hurry
    const above = bench - 56, seat = bench - 9;
    thanks = Math.max(0, thanks - dt);
    if (slide > 0) slide = Math.max(0, slide - dt * 2.4 * speed);

    if (arm.phase === "fetch") {
      if (go(TRAY, bench - 22, dt, 0.32 / speed)) { arm.nut = 1; arm.turn = 0; begin("carry"); }
    } else if (arm.phase === "carry") {
      if (go(studX(filled), above, dt, 0.42 / speed) && !slide) begin("ready");
    } else if (arm.phase === "ready") {
      arm.x = studX(filled); arm.y = above + Math.sin(performance.now() / 500) * 2;
      if (queue) { arm.nut = queue > 6 ? Math.ceil(queue / 6) : 1; begin("turn"); }
    } else {
      arm.t += dt / (0.42 / speed);
      const u = Math.min(1, arm.t);
      arm.x = studX(filled); arm.y = arm.fy + (seat - arm.fy) * u; arm.turn = u * 14;
      if (u >= 1) {
        const n = Math.min(arm.nut, queue);
        queue -= n; shown += n; filled++; thanks = 2.6;
        show(true);
        pops.push({ x: arm.x, y: above - 14, t: 0, text: "+" + n });
        for (let i = 0; i < 9; i++) sparks.push({ x: arm.x, y: seat, vx: (Math.random() - 0.5) * 210, vy: -50 - Math.random() * 130, t: 0 });
        arm.nut = 0;
        if (filled >= N) { filled = 0; slide = 1; }
        begin("fetch");
      }
    }
    // the carriage stays short of the counter in the corner
    const want = clamp(arm.x + (arm.x < 150 ? 26 : -26), 40, Math.max(60, view.W - 150));
    arm.base += (want - arm.base) * (1 - Math.exp(-9 * dt * speed));
    for (const s of sparks) { s.t += dt * 2.2; s.vy += 420 * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
    for (const p of pops) p.t += dt * 1.3;
    sparks = sparks.filter((s) => s.t < 1); pops = pops.filter((p) => p.t < 1);
  }

  function nut(ctx, c, x, y, turn, color) {
    ctx.fillStyle = color; ctx.strokeStyle = c.surface; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x - 12, y - 6.5, 24, 13, 2.5); ctx.fill();
    // its edges pass by as it turns
    ctx.beginPath();
    for (let k = 0; k < 3; k++) { const a = ((turn * 0.5 + k / 3) % 1) * Math.PI, ex = x - Math.cos(a) * 12; ctx.moveTo(ex, y - 6); ctx.lineTo(ex, y + 6); }
    ctx.stroke();
  }

  function plate(ctx, c, dx, count) {
    const w = (N - 1) * gap + 48, x0 = studX(0) - 24 + dx;
    ctx.fillStyle = c.ink; ctx.beginPath(); ctx.roundRect(x0, bench, w, 8, 2); ctx.fill();
    for (let i = 0; i < N; i++) {
      const x = studX(i) + dx;
      ctx.strokeStyle = c.soft; ctx.lineWidth = 6; ctx.lineCap = "butt";
      ctx.beginPath(); ctx.moveTo(x, bench); ctx.lineTo(x, bench - 27); ctx.stroke();
      ctx.strokeStyle = c.surface; ctx.lineWidth = 1;
      ctx.beginPath(); for (let y = bench - 24; y < bench - 2; y += 4) { ctx.moveTo(x - 3, y + 1); ctx.lineTo(x + 3, y - 1); } ctx.stroke();
      ctx.lineCap = "round";
      if (i < count) nut(ctx, c, x, bench - 9, 0.15, c.goal);
    }
  }

  function draw(v) {
    const { ctx, colors: c, W, H } = v;
    ctx.strokeStyle = c.rule; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, RAIL); ctx.lineTo(W, RAIL); ctx.moveTo(0, bench + 9); ctx.lineTo(W, bench + 9); ctx.stroke();
    ctx.lineWidth = 1; ctx.beginPath();
    for (let x = 14; x < W; x += 26) { ctx.moveTo(x + 7, bench + 9); ctx.lineTo(x, H); } ctx.stroke();

    // the tray
    ctx.strokeStyle = c.soft; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(TRAY - 24, bench - 16); ctx.lineTo(TRAY - 20, bench + 7); ctx.lineTo(TRAY + 20, bench + 7); ctx.lineTo(TRAY + 24, bench - 16); ctx.stroke();
    nut(ctx, c, TRAY - 5, bench - 1, 0.2, c.soft); nut(ctx, c, TRAY + 4, bench - 14, 0.3, c.soft);

    const away = ease(1 - slide) * (W + 60);
    if (slide > 0) { plate(ctx, c, away, N); plate(ctx, c, away - W - 60, 0); } else plate(ctx, c, 0, filled);

    // the arm
    const wx = arm.x, wy = arm.y - 30, dx = wx - arm.base, dy = wy - RAIL - 9, d = clamp(Math.hypot(dx, dy), 1, 2 * L - 1);
    const a = Math.atan2(dy, dx) + Math.acos(d / (2 * L)) * (dx < 0 ? -1 : 1), ex = arm.base + Math.cos(a) * L, ey = RAIL + 9 + Math.sin(a) * L;
    ctx.fillStyle = c.ink; ctx.beginPath(); ctx.roundRect(arm.base - 18, RAIL - 6, 36, 14, 3); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(arm.base, RAIL + 9); ctx.lineTo(ex, ey); ctx.lineTo(wx, wy); ctx.stroke();
    ctx.fillStyle = c.surface;
    for (const [x, y] of [[arm.base, RAIL + 9], [ex, ey]]) { ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill(); }
    if (arm.nut) for (let k = Math.min(arm.nut, 4) - 1; k >= 0; k--) nut(ctx, c, wx, arm.y - k * 5, arm.turn, c.goal);
    const open = arm.nut ? 14.5 : 19;
    ctx.strokeStyle = c.ink;
    ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx, wy + 6); ctx.stroke();
    ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(wx - open, arm.y + 3); ctx.lineTo(wx - open, wy + 9); ctx.lineTo(wx + open, wy + 9); ctx.lineTo(wx + open, arm.y + 3); ctx.stroke();

    for (const s of sparks) { ctx.globalAlpha = 1 - s.t; ctx.fillStyle = c.goal; ctx.fillRect(s.x - 2, s.y - 2, 4, 4); }
    ctx.font = "600 14px " + (getComputedStyle(canvas).getPropertyValue("--mono") || "monospace"); ctx.textAlign = "center";
    for (const p of pops) { ctx.globalAlpha = 1 - p.t * p.t; ctx.fillStyle = c.path; ctx.fillText(p.text, p.x, p.y - p.t * 26); }
    ctx.globalAlpha = 1; ctx.textAlign = "start";

    const say = offline ? tr("Offline · these only count on your screen") : queue ? tr("Tightening · {0} to go", queue) : thanks ? tr("Thank you! That one stays on.") : tr("Nut ready · waiting for you");
    if (hud.textContent !== say) hud.textContent = say;
  }

  /* ---- shown once the server has answered ---- */
  let view = null;
  fetch(API).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((data) => {
    if (!Number.isFinite(data.count)) return;
    shown = data.count;
    block.hidden = false;
    view = window.Toys.stage(canvas, {
      layout(v) {
        bench = v.H - 42;
        N = clamp(Math.floor((v.W - FIRST - 40) / 46) + 1, 4, 14);
        gap = (v.W - FIRST - 40) / (N - 1);
        filled = slide = 0;
        if (v.still.matches) { arm.x = arm.base = studX(1); arm.y = bench - 56; arm.nut = 1; }
      },
      step, draw,
    });
    if (!view) { block.hidden = true; return; }
    show();
    button.addEventListener("click", () => press(1));
    canvas.addEventListener("click", () => press(1));
    canvas.addEventListener("menuitems", (e) => {
      e.detail.head = "like.py";
      e.detail.add(tr("Tighten one nut"), () => press(1), "i-nut");
      e.detail.add(tr("Tighten ten at once"), () => press(10), "i-nut");
    });
    if (window.Letters) window.Letters.mount(block.querySelector("h2"));
    window.Like = { press, ready: true };
  }).catch(() => { /* no server: nothing to show */ });
})();
