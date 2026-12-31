/* The two games in the Play section, drawn and steered:
     maze   the visitor races an MPPI robot, both seeing only a few cells (maze.js)
     haul   one part, narrow doors, up to five visitors pulling it (haul.js)
   The server in together.js runs the hauling puzzle, so everybody sees the same
   one, and it checks and times what goes on the leaderboards (guest.js). With no
   server both still work, alone and unrecorded. */
(function () {
  "use strict";

  const Toys = window.Toys, Maze = window.Maze, Haul = window.Haul, Guest = window.Guest, Together = window.Together;
  if (!Toys || !Maze || !Haul || !Guest) return;
  const tr = (text, ...args) => (window.I18n ? window.I18n.t(text, ...args) : text.replace(/\{(\d)\}/g, (m, i) => args[i]));
  const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
  const $ = (sel, el) => el.querySelector(sel);
  const mono = () => getComputedStyle(document.documentElement).getPropertyValue("--mono") || "monospace";

  // fit a w by h floor under the text; on a phone it is turned to stand upright
  function fit(v, w, h) {
    // room for the text above the floor: one line, or two on a phone
    const turn = v.W < 520, TOP = turn ? 52 : 34, W = v.W - 16, H = v.H - TOP - 10, s = turn ? Math.min(W / h, H / w) : Math.min(W / w, H / h);
    const ox = (v.W - (turn ? h : w) * s) / 2, oy = TOP + (H - (turn ? w : h) * s) / 2;
    return {
      s, turn,
      apply(ctx) { if (turn) { ctx.translate(ox + h * s, oy); ctx.rotate(Math.PI / 2); } else ctx.translate(ox, oy); ctx.scale(s, s); },
      out: (x, y) => (turn ? [ox + (h - y) * s, oy + x * s] : [ox + x * s, oy + y * s]),
      into: (x, y) => (turn ? [(y - oy) / s, h - (x - ox) / s] : [(x - ox) / s, (y - oy) / s]),
      way: (dx, dy) => (turn ? [dy, -dx] : [dx, dy]),      // a direction on the screen, on the floor
    };
  }
  function tag(ctx, x, y, text, hue, right) {
    ctx.font = "600 10.5px " + mono();
    const w = ctx.measureText(text).width + 10, u = clamp(x + 9, 2, right - w - 2);
    ctx.fillStyle = `hsl(${hue} 75% 36%)`; ctx.beginPath(); ctx.roundRect(u, y - 20, w, 16, 4); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillText(text, u + 5, y - 8.5);
  }
  const parts = (figure) => { const canvas = $("canvas", figure), hud = $(".toy-hud", figure); let shown = ""; return { canvas, say(text) { if (text !== shown) hud.textContent = shown = text; } }; };

  /* =========================================================
     The maze race
  ========================================================= */
  function mountMaze(figure) {
    const { canvas, say } = parts(figure), buttons = [...figure.querySelectorAll("[data-race]")];
    const keys = new Set(), WAYS = { ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowUp: [0, -1], d: [1, 0], s: [0, 1], a: [-1, 0], w: [0, -1] };
    let phase = "demo", mode = "normal", maze = null, me = null, fan = null, bot = null, ticket = null;
    let count = 0, wait = 0, pointer = null, stick = null, f = null, note = "", tries = 0, finger = false;
    const seed = () => Math.floor(Math.random() * 2 ** 31);

    function demo() { phase = "demo"; mode = "normal"; maze = Maze.make(mode, seed()); bot = Maze.robot(maze, seed()); me = null; wait = 2.5; if (view) refit(); }
    async function race(which) {
      const turn = ++tries;
      mode = which; phase = "count"; count = 3; note = ""; pointer = stick = null; ticket = null; keys.clear();
      Guest.key(); Guest.game(which);
      // the server picks the maze, so that nobody has seen it before the clock runs
      const got = await Promise.race([Guest.ask({ do: "race", mode }).catch(() => null), new Promise((r) => setTimeout(r, 2500, null))]);
      if (turn !== tries) return;
      ticket = got && got.id ? got : null;
      maze = Maze.make(mode, ticket ? ticket.seed : seed());
      me = Maze.racer(maze); fan = Maze.fan(maze, me.sight, seed()); bot = Maze.robot(maze, seed());
      count = 3;
      refit(); driving(true);
    }
    function driving(on) {
      canvas.classList.toggle("is-driving", on);
      if (Together) Together.quiet = on;
      for (const b of buttons) b.setAttribute("aria-pressed", on && b.dataset.race === mode);
    }
    async function finish() {
      phase = "over"; wait = 9; driving(false);
      const t = Guest.time(me.ms);
      note = bot.done ? tr("The robot won by {0}. Your time: {1}", Guest.time(me.ms - bot.ms), t) : tr("You beat the robot! Your time: {0}", t);
      if (!ticket) return;
      const data = await Guest.ask({ do: "finish", id: ticket.id, ms: me.ms, trace: me.trace }).catch(() => null);
      ticket = null;
      if (data && data.run) Guest.finished(data.run, mode, data);
    }

    // which way the visitor wants to go, on the floor
    function wish() {
      let x = 0, y = 0;
      for (const k of keys) { x += WAYS[k][0]; y += WAYS[k][1]; }
      if (x || y) return f.way(x, y);
      if (stick) return f.way(stick.x / 26, stick.y / 26);
      if (!pointer) return [0, 0];
      const [u, v] = f.into(pointer.x, pointer.y);
      return [(u - me.x) * 2.2, (v - me.y) * 2.2];
    }

    const refit = () => { f = fit(view, maze.cols, maze.rows); };
    const view = Toys.stage(canvas, {
      layout(v) { if (maze) f = fit(v, maze.cols, maze.rows); },
      pose() { if (maze) for (let i = 0; i < 260 && !bot.done; i++) bot.step(1 / 60); },
      step(dt) {
        if (!maze) return;
        if (phase === "count") { if (me && (count -= dt) <= 0) phase = "race"; return; }
        if (phase === "race") {
          const [x, y] = wish();
          me.step(dt, x, y); fan.step(dt, me.x, me.y, x, y); bot.step(dt);
          if (me.done) finish();
          return;
        }
        bot.step(dt);
        if (bot.done && (wait -= dt) <= 0) demo();
      },
      draw(v) { if (maze && f) paint(v); },
    });
    if (!view) return;
    demo();
    if (view.still.matches) { for (let i = 0; i < 260 && !bot.done; i++) bot.step(1 / 60); }
    view.repaint();

    function paint(v) {
      const { ctx, colors: c } = v, { cols, rows } = maze, own = me || bot, { sight } = own, fade = me && phase !== "over" ? Maze.MODES[mode].fade * 1000 : 0, all = phase === "over";
      ctx.save(); f.apply(ctx);
      const px = 1 / f.s, cell = (k) => [k % cols, Math.floor(k / cols)];
      // how well each cell is remembered: 1 in view, 0 not at all
      const clearAt = (k) => { if (all) return 1; const t = sight.seen[k]; if (t < 0) return 0; const age = own.ms - t; return age < 60 ? 1 : fade ? clamp(0.75 * (1 - age / fade), 0, 1) : 0.62; };
      ctx.fillStyle = c.rule;
      for (let k = 0; k < cols * rows; k++) {
        const m = clearAt(k), [x, y] = cell(k);
        if (m < 1) { ctx.globalAlpha = 0.6 * (1 - m); ctx.fillRect(x - px * 0.3, y - px * 0.3, 1 + px * 0.6, 1 + px * 0.6); }
      }
      // walls, as far as they have been seen
      ctx.strokeStyle = c.ink; ctx.lineWidth = Math.max(0.1, 2 * px); ctx.lineCap = "round";
      const known = all ? maze.walls : sight.known;
      for (let k = 0; k < cols * rows; k++) {
        const m = clearAt(k), [x, y] = cell(k), w = known[k];
        if (!m || !w) continue;
        ctx.globalAlpha = m < 1 ? Math.min(1, m + 0.1) : 1;
        ctx.beginPath();
        if (w & 1) { ctx.moveTo(x + 1, y); ctx.lineTo(x + 1, y + 1); }
        if (w & 2) { ctx.moveTo(x, y + 1); ctx.lineTo(x + 1, y + 1); }
        if (w & 4) { ctx.moveTo(x, y); ctx.lineTo(x, y + 1); }
        if (w & 8) { ctx.moveTo(x, y); ctx.lineTo(x + 1, y); }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.strokeRect(0, 0, cols, rows);

      // the flag
      const [gx, gy] = maze.goal, beat = v.still.matches ? 0 : Math.sin(performance.now() / 260) * 0.05;
      ctx.strokeStyle = c.goal; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.arc(gx, gy, 0.36 + beat, 0, 7); ctx.stroke();
      ctx.fillStyle = c.goal; ctx.fillRect(gx - 0.14, gy - 0.14, 0.28, 0.28);

      // the ways one of them could go on, and the one in the middle of them
      const rollouts = (r, color, on) => {
        const line = (k) => { const b = k * (r.H + 1) * 2; ctx.moveTo(r.paths[b], r.paths[b + 1]); for (let t = 1; t <= r.H; t++) ctx.lineTo(r.paths[b + t * 2], r.paths[b + t * 2 + 1]); };
        ctx.strokeStyle = color; ctx.lineWidth = px; ctx.globalAlpha = 0.28 * on; ctx.beginPath();
        for (let k = 1; k < r.K; k++) line(k);
        ctx.stroke();
        ctx.lineWidth = 2 * px; ctx.globalAlpha = 0.9 * on; ctx.beginPath(); line(0); ctx.stroke();
        ctx.globalAlpha = 1;
      };

      // where both have been, once it is over
      if (all) {
        const line = (list, k, color, dash) => { ctx.strokeStyle = color; ctx.lineWidth = 2 * px; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(...maze.start); for (let i = 0; i < list.length; i += 2) ctx.lineTo(list[i] / k, list[i + 1] / k); ctx.stroke(); ctx.setLineDash([]); };
        ctx.globalAlpha = 0.55; line(bot.trail, 1, c.muted, [3 * px, 4 * px]); line(me.trace, 100, c.goal, []); ctx.globalAlpha = 1;
      }
      // the robot, if it is in sight, with the rollouts it is choosing from
      if (!me || all || sight.seen[Math.floor(bot.y) * cols + Math.floor(bot.x)] >= me.ms - 60) {
        if (!bot.done && phase !== "count") {
          rollouts(bot, c.ink, 1);
        }
        ctx.save(); ctx.translate(bot.x, bot.y); ctx.rotate(bot.th);
        ctx.fillStyle = c.ink; ctx.beginPath(); ctx.roundRect(-0.2, -0.17, 0.4, 0.34, 0.09); ctx.fill();
        ctx.fillStyle = c.surface; ctx.beginPath(); ctx.arc(0.09, 0, 0.075, 0, 7); ctx.fill();
        ctx.restore();
      }
      if (me) {
        if (phase === "race") rollouts(fan, c.goal, fan.on);
        ctx.fillStyle = c.goal; ctx.beginPath(); ctx.arc(me.x, me.y, Maze.BODY, 0, 7); ctx.fill();
        ctx.strokeStyle = c.surface; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.arc(me.x, me.y, Maze.BODY * 0.55, 0, 7); ctx.stroke();
      }
      ctx.restore();

      if (phase === "count" && me) {
        ctx.font = "700 64px " + mono(); ctx.textAlign = "center"; ctx.fillStyle = c.goal;
        ctx.fillText(Math.max(1, Math.ceil(count)), v.W / 2, v.H / 2 + 24); ctx.textAlign = "left";
      }
      if (phase === "race") say(Guest.time(me.ms) + " · " + (bot.done ? tr("the robot is out, keep going") : tr("robot: {0} cells from the flag as the crow flies", Math.round(Math.hypot(bot.x - gx, bot.y - gy)))));
      else if (phase === "count") say(tr(!finger ? "Get ready: steer with the mouse, the arrow keys or WASD" : "Get ready: put a finger down and push the way you want to go"));
      else if (phase === "over") say(note);
      else say(tr("Demo · the robot only knows the walls it has seen"));
    }

    /* ---- steering ---- */
    canvas.addEventListener("pointermove", (e) => { const p = view.local(e); if (stick && e.pointerId === stick.id) { stick.x = p.x - stick.x0; stick.y = p.y - stick.y0; } else if (e.pointerType === "mouse") pointer = p; });
    canvas.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" || !canvas.classList.contains("is-driving") || stick) return;
      const p = view.local(e);
      stick = { id: e.pointerId, x0: p.x, y0: p.y, x: 0, y: 0 };
      canvas.setPointerCapture(e.pointerId);
    });
    const lift = (e) => { if (stick && e.pointerId === stick.id) stick = null; };
    canvas.addEventListener("pointerup", lift);
    canvas.addEventListener("pointercancel", lift);
    canvas.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") pointer = null; });
    canvas.addEventListener("touchstart", (e) => { if (canvas.classList.contains("is-driving")) e.preventDefault(); }, { passive: false });
    const press = (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (e.type === "keyup") { keys.delete(k); return; }
      if (!WAYS[k] || !canvas.classList.contains("is-driving") || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, textarea")) return;
      e.preventDefault(); keys.add(k); pointer = null;
    };
    document.addEventListener("keydown", press);
    document.addEventListener("keyup", press);
    window.addEventListener("blur", () => keys.clear());

    for (const b of buttons) b.addEventListener("pointerdown", (e) => { finger = e.pointerType !== "mouse"; });
    for (const b of buttons) b.addEventListener("click", () => { if (!view.still.matches) { canvas.parentElement.scrollIntoView({ block: "nearest", behavior: "smooth" }); race(b.dataset.race); } });
    canvas.addEventListener("menuitems", (e) => {
      e.detail.head = "maze.py";
      if (!view.still.matches) for (const b of buttons) e.detail.add(tr(b.dataset.race === "hard" ? "Race the hard maze" : "Race the normal maze"), () => b.click(), "i-flag");
    });
    window.Arena = Object.assign(window.Arena || {}, { maze: { race, get fan() { return fan; }, get phase() { return phase; }, get me() { return me; }, get bot() { return bot; }, get maze() { return maze; }, get view() { return f; } } });
  }

  /* =========================================================
     Hauling
  ========================================================= */
  function mountHaul(figure) {
    const { canvas, say } = parts(figure), LAG = 100;
    const levels = [...figure.querySelectorAll("[data-level]")], act = (name) => $(`[data-act=${name}]`, figure);
    let own = Haul.create(0);                // the puzzle in this browser, when there is no server
    let frames = [], now = null, alone = false, seen = false, asked = null;
    let pull = null, sent = 0, answer = -1, wait = 0, won = null, wonAt = 0, f = null;

    const online = () => !!(Together && Together.linked);
    const level = () => (online() && now ? now.lv : own.level);

    /* ---- the server's puzzle ---- */
    function look() {
      if (!Together) return;
      const w = !online() || !seen ? "" : alone ? "solo" : "main";
      if (w === asked) return;
      asked = w; frames = []; now = null; pull = null;
      if (!online()) { asked = null; relabel(); return; }
      if (w) Together.send({ t: "key", k: Guest.key() });
      Together.send({ t: "look", w });
    }
    if (Together) {
      Together.on("h", (m) => {
        if (!asked) return;
        if (now && m.lv !== now.lv) { frames = []; answer = -1; pull = null; }
        frames.push({ at: performance.now(), s: m });
        if (frames.length > 12) frames.shift();
        if (!now || frames.length === 1) { const fresh = !now || now.lv !== m.lv; now = m; if (fresh) { relabel(); view.repaint(); } }
      });
      Together.on("wait", () => { pull = null; wait = 4; });
      Together.on("won", (m) => { won = m; wonAt = performance.now(); if (m.run) Guest.finished(m.run, "haul" + (m.level + 1)); });
      document.addEventListener("roomchange", () => { asked = null; look(); relabel(); });
    }
    function advance() {
      const t = performance.now() - LAG;
      while (frames.length > 2 && frames[1].at <= t) frames.shift();
      const [a, b] = frames;
      if (!a) return;
      if (!b) { now = a.s; return; }
      const u = clamp((t - a.at) / (b.at - a.at || 1), 0, 1), mix = (p, q) => p + (q - p) * u, old = new Map(a.s.pulls.map((p) => [p[0], p]));
      // a reset puts the part back at once
      if (Math.abs(b.s.x - a.s.x) > 60 || b.s.ms < a.s.ms) { now = u < 1 ? a.s : b.s; return; }
      now = Object.assign({}, b.s, { x: mix(a.s.x, b.s.x), y: mix(a.s.y, b.s.y), a: mix(a.s.a, b.s.a), ms: mix(a.s.ms, b.s.ms), pulls: b.s.pulls.map((p) => { const o = old.get(p[0]); return o ? p.map((v, i) => (i > 1 ? mix(o[i], v) : v)) : p; }) });
    }
    const local = () => ({ lv: own.level, x: own.x, y: own.y, a: own.a, ms: own.ms, on: own.started, done: own.done, n: own.pulls.size, bump: own.bump, pulls: [] });

    /* ---- pulling ---- */
    const place = (s, px, py) => { const c = Math.cos(s.a), n = Math.sin(s.a); return [s.x + px * c - py * n, s.y + px * n + py * c]; };
    function hit(s, x, y) {
      let best = null, bd = Haul.R + 6 + 9 / f.s;
      for (const b of Haul.LEVELS[s.lv].load) {
        const p = place(s, b[0], b[1]), q = place(s, b[2], b[3]), dx = q[0] - p[0], dy = q[1] - p[1], u = clamp(((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy), 0, 1);
        const gx = p[0] + dx * u, gy = p[1] + dy * u, d = Math.hypot(x - gx, y - gy);
        if (d < bd) { const c = Math.cos(s.a), n = Math.sin(s.a), rx = gx - s.x, ry = gy - s.y; bd = d; best = { gx: rx * c + ry * n, gy: ry * c - rx * n, at: [gx, gy] }; }
      }
      return best;
    }
    const state = () => (online() ? now : local());
    function down(e) {
      if (view.still.matches || (e.pointerType === "mouse" && e.button) || pull) return;
      const s = state(), p = view.local(e);
      if (!s || s.done) return;
      const [x, y] = f.into(p.x, p.y), g = hit(s, x, y);
      if (!g) return;
      e.preventDefault(); canvas.setPointerCapture(e.pointerId);
      pull = { id: e.pointerId, x, y, gx: g.gx, gy: g.gy }; answer = -1; won = null;
      if (Together) Together.quiet = true;
      // hold it where it is on screen: the server's own is a moment further on
      if (online()) { Together.send({ t: "g", x: g.at[0], y: g.at[1] }); sent = 0; } else own.grab("me", g.at[0], g.at[1], 6);
      canvas.style.cursor = "grabbing";
    }
    function drag(e) {
      const p = view.local(e), [x, y] = f.into(p.x, p.y);
      if (pull && pull.id === e.pointerId) { pull.x = x; pull.y = y; } else if (!pull && e.pointerType === "mouse") { const s = state(); canvas.style.cursor = s && !s.done && !view.still.matches && hit(s, x, y) ? "grab" : ""; }
    }
    function up(e) {
      if (!pull || pull.id !== e.pointerId) return;
      release();
    }
    function release() {
      pull = null; canvas.style.cursor = "";
      if (Together) Together.quiet = false;
      if (online()) Together.send({ t: "d" });
      own.drop("me");
    }
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", drag);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    // a finger on the part pulls it; anywhere else it still scrolls the page
    canvas.addEventListener("touchstart", (e) => { const s = state(); if (!s || view.still.matches) return; for (const t of e.changedTouches) { const p = view.local(t); if (hit(s, ...f.into(p.x, p.y))) { e.preventDefault(); return; } } }, { passive: false });

    const view = Toys.stage(canvas, {
      layout(v) { f = fit(v, Haul.W, Haul.H); },
      step(dt) {
        wait = Math.max(0, wait - dt);
        if (answer >= 0) { answer += dt * 9; if (answer > Haul.LEVELS[level()].way.length + 8) { answer = -1; relabel(); } }
        if (online()) {
          advance();
          // the server let go for them, after a long time without moving
          if (pull && now) { if (now.pulls.some((p) => p[0] === Together.id)) pull.held = performance.now(); else if (pull.held && performance.now() - pull.held > 700) release(); }
          if (pull && performance.now() - sent > 50) { sent = performance.now(); Together.send({ t: "m", x: Math.round(clamp(pull.x, -390, 1190)), y: Math.round(clamp(pull.y, -390, 790)) }); }
        } else {
          if (pull) own.move("me", pull.x, pull.y);
          const was = own.done;
          own.step(dt);
          if (own.done && !was) { release(); won = { level: own.level, ms: own.ms, n: 1 }; wonAt = performance.now(); }
          if (own.done && performance.now() - wonAt > 5000) { own = Haul.create((own.level + 1) % Haul.LEVELS.length); relabel(); }
        }
        crowd();
      },
      draw(v) { const s = state(); if (f) { if (s) paint(v, s); else say(tr("Connecting…")); } },
    });
    if (!view) return;

    function paint(v, s) {
      const { ctx, colors: c } = v, L = Haul.LEVELS[s.lv], px = 1 / f.s;
      if (s.done && pull) release();
      ctx.save(); f.apply(ctx); ctx.lineCap = "round";
      // the far side, where it has to go
      ctx.fillStyle = c.goal; ctx.globalAlpha = 0.1; ctx.fillRect(L.goal, 0, Haul.W - L.goal, Haul.H);
      ctx.globalAlpha = 0.4; ctx.strokeStyle = c.goal; ctx.lineWidth = 1.5 * px; ctx.setLineDash([5 * px, 6 * px]);
      ctx.beginPath(); for (let i = 0; i < 3; i++) { const x = (L.goal + Haul.W) / 2 - 24 + i * 20; ctx.moveTo(x, Haul.H / 2 - 16); ctx.lineTo(x + 14, Haul.H / 2); ctx.lineTo(x, Haul.H / 2 + 16); }
      ctx.setLineDash([]); ctx.lineWidth = 3; ctx.stroke(); ctx.globalAlpha = 1;
      ctx.strokeStyle = c.ink; ctx.lineWidth = 2 * px; ctx.strokeRect(0, 0, Haul.W, Haul.H);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, Haul.W, Haul.H); ctx.clip(); ctx.lineWidth = Haul.WALL * 2; ctx.beginPath(); for (const w of L.walls) { ctx.moveTo(w[0], w[1]); ctx.lineTo(w[2], w[3]); } ctx.stroke(); ctx.restore();

      const shape = (x, y, a, width, color, dash) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round"; if (dash) ctx.setLineDash(dash); ctx.beginPath(); for (const b of L.load) { ctx.moveTo(b[0], b[1]); ctx.lineTo(b[2], b[3]); } ctx.stroke(); ctx.restore(); };
      if (answer >= 0) {
        const i = clamp(answer, 0, L.way.length - 1.001), k = Math.floor(i), u = i - k, p = L.way[k], q = L.way[k + 1];
        ctx.globalAlpha = 0.5; shape(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u, Haul.R * 1.3, c.muted); ctx.globalAlpha = 1;
      }
      shape(s.x, s.y, s.a, Haul.R * 2, s.bump > 0.5 ? c.stop : c.ink);
      shape(s.x, s.y, s.a, Haul.R * 2 - 4, c.goal);
      shape(s.x, s.y, s.a, 1.2, c.path);

      // everybody who pulls: a cable from their grip to their little robot
      const me = online() && Together.id, all = s.pulls.filter((p) => p[0] !== me).map((p) => ({ name: tr(Guest.PARTS[p[1]]), hue: Guest.HUES[p[1]], g: [p[2], p[3]], to: [p[4], p[5]] }));
      if (pull && !s.done) all.push({ name: tr("you"), hue: online() ? Guest.HUES[Together.part] : 150, g: place(s, pull.gx, pull.gy), to: [pull.x, pull.y] });
      for (const p of all) {
        const col = `hsl(${p.hue} 75% 45%)`;
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(...p.g); ctx.lineTo(...p.to); ctx.stroke();
        ctx.fillStyle = c.surface; ctx.beginPath(); ctx.arc(p.g[0], p.g[1], 4, 0, 7); ctx.fill(); ctx.stroke();
        ctx.save(); ctx.translate(...p.to); ctx.rotate(Math.atan2(p.to[1] - p.g[1], p.to[0] - p.g[0]));
        ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(-9, -7, 18, 14, 4); ctx.fill(); ctx.fillStyle = c.ink; ctx.fillRect(-6, -9.5, 12, 3); ctx.fillRect(-6, 6.5, 12, 3); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(4, 0, 2.6, 0, 7); ctx.fill(); ctx.restore();
      }
      ctx.restore();
      for (const p of all) { const q = f.out(...p.to); tag(ctx, q[0], q[1], p.name, p.hue, v.W); }

      const lv = tr("Level {0}", s.lv + 1);
      if (won && s.done) say(tr(won.n > 1 ? "Through! {0}, with {1} people" : "Through! {0}, all alone", Guest.time(won.ms), won.n));
      else if (s.done) say(tr("Through! The next level is on its way"));
      else if (wait > 0) say(tr("Five are pulling, and that is all the room there is. Try again in a moment."));
      else if (answer >= 0) say(tr("{0} · one way to do it", lv));
      else if (!s.on) say(tr("{0} · get the part to the other side: grab it anywhere and pull", lv));
      else say([lv, Guest.time(s.ms), s.n > 1 ? tr("{0} pulling", s.n) : "", pull ? "" : tr("grab it anywhere, let go, grab it again")].filter(Boolean).join(" · "));
    }

    /* ---- buttons ---- */
    let busy = null;
    // the level belongs to whoever is pulling: with others there, nobody can take it away
    function crowd() {
      const s = state(), others = !!(online() && s && (s.n > 1 || (s.n === 1 && !s.pulls.some((p) => p[0] === Together.id) && !mineLately)) && !alone);
      if (pull) { mineLately = true; clearTimeout(crowd.t); crowd.t = setTimeout(() => { mineLately = false; }, 19000); }
      if (others !== busy) { busy = others; for (const b of [...levels, act("again")]) b.disabled = others; }
    }
    let mineLately = false;
    function relabel() {
      const lv = level();
      for (const b of levels) b.setAttribute("aria-pressed", +b.dataset.level === lv);
      act("alone").hidden = !online();
      act("alone").setAttribute("aria-pressed", alone);
      $(".dyn", act("alone")).textContent = tr(alone ? "Join the others" : "Play alone");
      Guest.game("haul" + (lv + 1));
    }
    function go(n) { answer = -1; won = null; if (online()) Together.send({ t: "lv", n }); else { own = Haul.create(n); relabel(); view.repaint(); } }
    for (const b of levels) b.addEventListener("click", () => go(+b.dataset.level));
    act("again").addEventListener("click", () => go(level()));
    act("answer").addEventListener("click", () => { if (!view.still.matches) answer = answer >= 0 ? -1 : 0; });
    act("alone").addEventListener("click", () => { alone = !alone; asked = null; look(); });
    document.addEventListener("langchange", relabel);
    canvas.addEventListener("menuitems", (e) => {
      e.detail.head = "haul.py";
      if (view.still.matches) return;
      e.detail.add(tr("Start this level over"), () => act("again").click(), "i-dice");
      e.detail.add(tr("Show the answer"), () => act("answer").click(), "i-flag");
    });
    new IntersectionObserver((entries) => { seen = entries[0].isIntersecting; if (!seen && pull) release(); look(); }, { rootMargin: "80px 0px" }).observe(canvas);
    relabel();
    window.Arena = Object.assign(window.Arena || {}, { haul: { get state() { return state(); }, get view() { return f; }, get online() { return online(); } } });
  }

  /* ---- links from the figures further up: straight to the game, and into it ---- */
  function jump(figure) {
    const stage = $(".toy-stage", figure), to = () => stage.scrollIntoView({ block: "center", behavior: "instant" });
    // things above it may still load and push it down; keep it in place until the visitor scrolls
    let hold = true;
    const free = () => { hold = false; };
    for (const type of ["wheel", "touchmove", "keydown", "pointerdown"]) window.addEventListener(type, free, { once: true, passive: true });
    to();
    for (const t of [120, 400, 900, 1600]) setTimeout(() => { if (hold) to(); }, t);
    stage.classList.remove("is-found"); void stage.offsetWidth; stage.classList.add("is-found");
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a[data-play]"), figure = a && document.querySelector(`[data-toy=${a.dataset.play}]`);
    if (!figure || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    jump(figure);
    if (a.dataset.play === "maze") window.Arena.maze.race("normal");
  });

  const maze = document.querySelector("[data-toy=maze]"), haul = document.querySelector("[data-toy=haul]");
  if (maze) mountMaze(maze);
  if (haul) mountHaul(haul);
})();
