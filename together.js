/* Visitors who are here at the same time: their cursors on the page, and one
   robot in Fig. 3 that two of them drive together, a hand each.
   A small server keeps the room and runs the robot; this file only shows it.
   Its address is data-room on <html>. Without it, or alone on the page, nothing
   here is visible. No names, no text: everyone gets a random robot part.
   The hauling puzzle (arena.js) uses the same connection: Together.send(msg) and
   Together.on(type, fn), and "roomchange" on document when it opens or closes. */
(function () {
  "use strict";

  const root = document.documentElement;
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const URL_ = local ? "ws://127.0.0.1:8788/" : root.dataset.room;
  if (!URL_ || !window.WebSocket || !window.Guest || !root.classList.contains("fx") || (navigator.webdriver && !window.TOGETHER_TEST)) return;

  const tr = (text, ...args) => (window.I18n ? window.I18n.t(text, ...args) : text.replace(/\{(\d)\}/g, (m, i) => args[i]));
  const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
  const { PARTS: NAMES, HUES } = window.Guest;
  const make = (tag, cls) => { const el = document.createElement(tag); el.className = cls; return el; };

  let ws = null, tries = 0, me = null, count = 1, drivers = 0, hidden = false, asleep = 0;
  try { hidden = localStorage.getItem("cursors") === "off"; } catch (e) { /* private mode */ }
  const say = (msg) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); };

  /* ---- where a cursor is: which block of the page, and how far across it ---- */
  // pages differ in width, language and style, so pixels would mean nothing
  const anchors = [...document.querySelectorAll(".hero-copy, .portrait, .stage, .pillar, .role .row-body, .project, .skill, .edu, #like, .footer")];
  function locate(e) {
    const el = e.target.closest ? e.target.closest(".hero-copy, .portrait, .stage, .pillar, .role .row-body, .project, .skill, .edu, #like, .footer") : null;
    const a = anchors.indexOf(el);
    if (a < 0) return null;
    const r = el.getBoundingClientRect();
    return { a, x: +((e.clientX - r.left) / r.width).toFixed(4), y: +((e.clientY - r.top) / r.height).toFixed(4) };
  }
  function place(m) {
    const el = anchors[m.a], r = el && el.getBoundingClientRect();
    return r && r.width && r.height ? [r.left + window.scrollX + m.x * r.width, r.top + window.scrollY + m.y * r.height] : null;
  }

  /* ---- the others' cursors: little grippers with a name ---- */
  const layer = make("div", "peers dyn");
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);
  const peers = new Map();
  function peer(m) {
    let p = peers.get(m.id);
    if (!p) {
      const el = make("div", "peer"), tag = make("span", "");
      el.style.setProperty("--hue", HUES[m.name % HUES.length]);
      el.innerHTML = '<svg viewBox="0 0 22 24" width="22" height="24"><path d="M11 1v6M4 22v-9q0-6 7-6t7 6v9" fill="none" stroke="var(--bg)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M11 1v6M4 22v-9q0-6 7-6t7 6v9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      el.append(tag); layer.append(el);
      p = { el, tag, name: m.name };
      peers.set(m.id, p);
    }
    p.tag.textContent = tr(NAMES[p.name] || NAMES[0]);
    clearTimeout(p.off);
    p.off = setTimeout(() => p.el.classList.remove("is-on"), 8000);
    return p;
  }
  function show(m) {
    if (hidden) return;
    const at = place(m);
    if (!at) return;
    const p = peer(m), jump = !p.el.classList.contains("is-on");
    p.last = m;
    if (jump) p.el.style.transition = "none";
    p.el.style.transform = `translate(${clamp(at[0], 0, root.scrollWidth - 70).toFixed(1)}px, ${at[1].toFixed(1)}px)`;
    if (jump) { void p.el.offsetWidth; p.el.style.transition = ""; }
    p.el.classList.add("is-on");
    if (m.t === "k") { p.el.classList.remove("is-click"); void p.el.offsetWidth; p.el.classList.add("is-click"); }
  }
  function drop(id) { const p = peers.get(id); if (p) { clearTimeout(p.off); p.el.remove(); peers.delete(id); } }
  window.addEventListener("resize", () => peers.forEach((p) => { if (p.last && p.el.classList.contains("is-on")) show(Object.assign({}, p.last, { t: "c" })); }));

  /* ---- this visitor's cursor, sent only when somebody is there to see it ---- */
  let next = null, timer = 0;
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || count < 2 || hidden || window.Together.quiet) return;
    next = e;
    if (!timer) timer = setTimeout(() => { timer = 0; const at = next && !seat.joined && !window.Together.quiet && locate(next); if (at) say(Object.assign({ t: "c" }, at)); }, 90);
  }, { passive: true });
  document.addEventListener("pointerdown", (e) => {
    if (count < 2 || hidden || seat.joined || window.Together.quiet) return;
    const at = locate(e);
    if (at) say(Object.assign({ t: "k" }, at));
  }, { passive: true });
  root.addEventListener("pointerleave", () => { next = null; if (count > 1 && !hidden) say({ t: "off" }); });

  /* ---- how many are here; press it to switch the cursors off and on ---- */
  const pill = make("button", "here dyn");
  pill.type = "button"; pill.hidden = true;
  document.body.append(pill);
  function paint() {
    pill.hidden = count < 2;
    pill.textContent = "";
    const words = make("span", ""), [before, after] = tr("{0} here now", "|").split("|");
    words.textContent = after + (hidden ? " · " + tr("cursors off") : "");
    pill.append(make("i", ""), before + count, words);
    pill.setAttribute("aria-label", tr("{0} here now", count));
    pill.setAttribute("aria-pressed", !hidden);
    pill.title = tr(hidden ? "Show everyone's cursors" : "Hide the cursors, yours too");
    if (button) {
      button.hidden = !ws || !me;
      button.querySelector("span").textContent = seat.joined ? tr("Leave the robot") : drivers ? tr("Join in · {0} at the robot", drivers) : tr("Drive it together");
      button.setAttribute("aria-pressed", seat.joined);
    }
  }
  pill.addEventListener("click", () => {
    hidden = !hidden;
    try { localStorage.setItem("cursors", hidden ? "off" : "on"); } catch (e) { /* private mode */ }
    if (hidden) { say({ t: "off" }); [...peers.keys()].forEach(drop); }
    paint();
  });

  /* ---- the shared robot, drawn by Fig. 3 from what the server sends ---- */
  const fig = window.Toys && window.Toys.teleop;
  const button = document.querySelector("[data-act=together]");
  const seat = { joined: false, side: "", ahead: 0 };
  const LAG = 110;                         // ms behind the newest frame, so there are always two to blend
  let frames = [], now = null, pointer = null, sent = 0, lastSent = "";

  // numbers move smoothly between two frames, everything else jumps
  function blend(a, b, u) {
    if (typeof b === "number" && typeof a === "number") return a + (b - a) * u;
    if (Array.isArray(b)) return a && a.length === b.length ? b.map((v, i) => blend(a[i], v, u)) : b;
    if (b && typeof b === "object") { const o = {}; for (const k in b) o[k] = a ? blend(a[k], b[k], u) : b[k]; return o; }
    return b;
  }
  function mix(a, b, u) {
    const o = blend(a, b, u), old = new Map(a.pallets.map((p) => [p.id, p]));
    o.pallets = b.pallets.map((p) => blend(old.get(p.id), p, u));
    for (const k of ["done", "mine", "cx", "top", "gap", "by", "guide"]) o[k] = b[k];
    return o;
  }
  const xy = (q) => (q ? { x: q[0], y: q[1] } : null);
  const remote = {
    shared: true, W: 560, H: 248, MAGNET: 42, keep: true,
    step() {
      const t = performance.now() - LAG;
      while (frames.length > 2 && frames[1].at <= t) frames.shift();
      const [a, b] = frames;
      if (!a) return;
      now = b ? mix(a.s, b.s, clamp((t - a.at) / (b.at - a.at || 1), 0, 1)) : a.s;
      remote.pull = { L: xy(now.pull.L), R: xy(now.pull.R) };
      if (pointer && performance.now() - sent > 45) push();
    },
    layout() { /* the server's world has one size */ },
    // which hand is this visitor's, for a finger that steers from where the hand is
    mySide() { const g = now.guide.side; return seat.side === "LR" ? g || "L" : seat.side || "L"; },
    guide() { return now.guide; },
    gripAt(side) { return now.grips[side]; },
    steer(p) { const was = pointer; pointer = seat.side ? p : null; if (was && !pointer) { lastSent = ""; say({ t: "u" }); } },
    grab() {}, move() {}, release() {}, drive() {},
    say() {
      if (!seat.side) return tr("Watching · {0} ahead of you", seat.ahead);
      if (now.cheer > 0 && now.mode === "feed") return tr("Done together: {0}", now.mine);
      const who = tr({ L: "Left hand", R: "Right hand", LR: "Both hands" }[seat.side]);
      // a nut or a shaft takes one hand, and it may be the other visitor's
      const p = now.mode === "work" && now.pallets.find((q) => !q.done);
      const theirs = p && /nut|shaft/.test(p.kind) && seat.side !== "LR" && now.guide.side !== seat.side;
      return who + " · " + tr(!now.yours ? "move over the robot to drive" : theirs ? "the other hand's turn" : now.guide.text);
    },
    // whose pointer is whose
    draw(ctx, right) {
      ctx.font = "600 10.5px " + (getComputedStyle(root).getPropertyValue("--mono") || "monospace");
      for (const s of ["L", "R"]) {
        const p = remote.pull[s], n = now.by[s];
        if (!p || n < 0) continue;
        const text = me && n === me.name && (seat.side === s || seat.side === "LR") ? tr("you") : tr(NAMES[n]);
        const w = ctx.measureText(text).width + 10, x = Math.min(p.x + 8, right - w - 4);
        ctx.fillStyle = `hsl(${HUES[n]} 75% 42%)`;
        ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.roundRect(x, p.y - 19, w, 16, 4); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.fillText(text, x + 5, p.y - 7.5);
      }
    },
  };
  for (const k of ["hands", "cmd", "slip", "pallets", "travel", "cx", "top", "gap", "done", "mine", "carrying", "mode", "yours", "cheer", "snap", "label"]) {
    Object.defineProperty(remote, k, { get: () => now[k] });
  }
  function push() {
    const text = JSON.stringify({ t: "p", x: Math.round(pointer.x), y: Math.round(pointer.y) });
    // a still hand only says so now and then
    if (text === lastSent && performance.now() - sent < 3000) return;
    lastSent = text; sent = performance.now();
    if (ws && ws.readyState === 1) ws.send(text);
  }
  function join(on) {
    if (on === seat.joined || !fig) return;
    seat.joined = on;
    if (on) { frames = []; now = null; next = null; say({ t: "off" }); say({ t: "join" }); }
    else { say({ t: "leave" }); pointer = null; seat.side = ""; fig.swap(null); }
    paint();
  }
  if (button) button.addEventListener("click", () => join(!seat.joined));
  if (fig) fig.onleave = () => join(false);

  /* ---- the connection ---- */
  const heard = {}, changed = () => document.dispatchEvent(new Event("roomchange"));
  const HANDLE = {
    hi(m) { me = m; count = m.n; drivers = m.drivers; tries = 0; changed(); },
    n(m) { count = m.n; if (count < 2) [...peers.keys()].forEach(drop); },
    c: show, k: show,
    off(m) { const p = peers.get(m.id); if (p) p.el.classList.remove("is-on"); },
    room(m) { drivers = m.drivers; },
    seat(m) { if (m.out) { if (seat.joined) join(false); return; } if (!seat.joined) return; seat.side = m.side; seat.ahead = m.ahead; if (!m.side) pointer = null; },
    s(m) {
      if (!seat.joined) return;
      frames.push({ at: performance.now(), s: m });
      if (frames.length > 12) frames.shift();
      if (!now) { now = m; remote.pull = { L: xy(m.pull.L), R: xy(m.pull.R) }; fig.swap(remote); }
    },
  };
  function connect() {
    if (ws || document.hidden) return;
    const mine = ws = new WebSocket(URL_);
    mine.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch (err) { return; }
      if (mine !== ws) return;
      if (heard[m.t]) { heard[m.t](m); return; }
      if (!HANDLE[m.t]) return;
      HANDLE[m.t](m);
      if (m.t !== "s" && m.t !== "c" && m.t !== "k" && m.t !== "off") paint();
    };
    mine.onclose = () => {
      if (mine !== ws) return;
      const was = me;
      if (seat.joined) join(false);
      ws = me = null; count = 1; drivers = 0;
      changed();
      [...peers.keys()].forEach(drop);
      paint();
      // try again a few times, further apart each time; a full or missing room stays quiet
      if (!asleep && ++tries < (was ? 7 : 4)) setTimeout(connect, 1500 * 2 ** tries * (0.7 + Math.random() * 0.6));
    };
  }
  // a tab nobody looks at leaves the room after a minute
  let away = 0;
  document.addEventListener("visibilitychange", () => {
    clearTimeout(away);
    if (document.hidden) away = setTimeout(() => { asleep = 1; if (ws) ws.close(); }, 60000);
    else { if (asleep) { asleep = 0; tries = 0; } connect(); }
  });
  document.addEventListener("langchange", () => { paint(); peers.forEach((p) => { p.tag.textContent = tr(NAMES[p.name]); }); });
  setTimeout(connect, 1500);

  window.Together = {
    quiet: false, send: say, on(type, fn) { heard[type] = fn; },          // quiet: the pointer is busy in a game
    get linked() { return !!me; }, get id() { return me && me.id; }, get part() { return me ? me.name : 0; },
    get me() { return me && tr(NAMES[me.name]); }, get count() { return count; }, get drivers() { return drivers; },
    get seat() { return seat; }, get frame() { return now; }, join,
  };
})();
