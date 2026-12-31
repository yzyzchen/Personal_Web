/* The right-click menu. What it offers depends on what was clicked: figures add
   their own actions by listening for "menuitems" on themselves:

     figure.addEventListener("menuitems", (e) => {
       e.detail.add("Do something here", () => { ... }, "i-poke");
     });

   e.detail also has x, y (client position) and head (the menu's title). An
   action may return a text, shown for a moment where the click was.
   The browser's own menu stays on Shift + right-click, in text fields and in
   embedded videos. On a touch screen, a double tap on a figure or on the photo
   opens the same menu as a sheet at the bottom; a long press is left alone. */
(function () {
  "use strict";

  const root = document.documentElement;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const tr = (text, ...args) => (window.I18n ? window.I18n.t(text, ...args) : text.replace(/\{(\d)\}/g, (m, i) => args[i]));
  const lively = () => root.classList.contains("fx");
  const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; };
  const clean = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
  const short = (s) => (s.length > 24 ? s.slice(0, 23) + "…" : s);
  const press = (sel) => { const b = $(sel); if (b) b.click(); };

  let touch = false, back = null, spot = { x: 0, y: 0 };

  /* ---- the menu itself ---- */
  const menu = make("div", "ctx dyn");
  menu.hidden = true;
  menu.tabIndex = -1;
  menu.setAttribute("role", "menu");
  const shade = make("div", "ctx-shade");      // on touch: takes the tap that closes the menu
  const mark = make("i", "ctx-mark");          // and shows which spot the menu is about
  shade.hidden = true;
  shade.append(mark);
  document.body.append(shade, menu);

  const rows = () => [...menu.querySelectorAll("button")];
  function close(refocus) {
    if (menu.hidden) return;
    menu.hidden = shade.hidden = true;
    if (refocus && back && back.isConnected) back.focus({ preventScroll: true });
    back = null;
  }
  function row({ label, fn, icon }) {
    const b = make("button");
    b.type = "button"; b.tabIndex = -1;
    b.setAttribute("role", "menuitem");
    if (icon) {
      const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), use = document.createElementNS(NS, "use");
      svg.setAttribute("class", "icon"); svg.setAttribute("aria-hidden", "true"); use.setAttribute("href", "#" + icon);
      svg.append(use); b.append(svg);
    } else b.append(make("i"));
    b.append(make("span", null, label));
    b.addEventListener("click", () => { close(true); const said = fn(); if (typeof said === "string") toast(said); });
    b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") b.focus({ preventScroll: true }); });
    return b;
  }
  function open(groups, head, x, y, byKey, sheet) {
    back = document.activeElement;
    menu.replaceChildren(make("p", "ctx-head", head));
    menu.setAttribute("aria-label", head);
    groups.filter((g) => g.length).forEach((g, i) => { if (i) { const line = make("hr"); menu.append(line); } menu.append(...g.map(row)); });
    if (!sheet) menu.append(make("p", "ctx-foot", tr("Shift + right-click: browser menu")));
    menu.classList.toggle("is-sheet", !!sheet);
    menu.hidden = false;
    menu.scrollTop = 0;
    if (sheet) {
      shade.hidden = false;
      mark.style.left = x + "px"; mark.style.top = y + "px";
      menu.style.left = menu.style.top = "";
      menu.classList.remove("is-top");
      menu.classList.toggle("is-top", y > menu.offsetTop - 30);      // never over the spot itself
      menu.focus({ preventScroll: true });
      return;
    }
    const w = menu.offsetWidth, h = menu.offsetHeight, W = root.clientWidth, H = window.innerHeight;
    menu.style.left = Math.max(8, x + w + 8 > W ? x - w : x) + "px";
    menu.style.top = Math.max(8, Math.min(y, H - h - 8)) + "px";
    (byKey ? rows()[0] : menu).focus({ preventScroll: true });
  }
  menu.addEventListener("keydown", (e) => {
    const all = rows(), at = all.indexOf(document.activeElement), n = all.length;
    const to = { ArrowDown: (at + 1) % n, ArrowUp: at < 1 ? n - 1 : at - 1, Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); all[to].focus({ preventScroll: true }); }
    else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); e.stopPropagation(); close(true); }
  });
  document.addEventListener("pointerdown", (e) => { touch = e.pointerType === "touch"; if (!menu.contains(e.target)) close(false); }, true);
  window.addEventListener("scroll", () => close(false), { passive: true });
  window.addEventListener("resize", () => close(false));
  window.addEventListener("blur", () => close(false));

  // a right button press is for the menu only, never for grabbing or poking
  for (const type of ["pointerdown", "pointerup"]) {
    window.addEventListener(type, (e) => {
      if (e.pointerType === "mouse" && (e.button === 2 || (e.button === 0 && e.ctrlKey)) && e.target.closest && e.target.closest("canvas, .ltr")) {
        if (type === "pointerdown") { touch = false; if (!menu.contains(e.target)) close(false); }
        e.stopImmediatePropagation();
      }
    }, true);
  }

  /* ---- a word where the click was ---- */
  const note = make("div", "ctx-note dyn");
  note.setAttribute("role", "status");
  document.body.append(note);
  let noteOff = 0;
  function toast(text) {
    note.textContent = text;
    note.classList.add("is-on");
    note.style.left = Math.min(Math.max(spot.x, 90), root.clientWidth - 90) + "px";
    note.style.top = Math.max(spot.y - 14, 40) + "px";
    clearTimeout(noteOff);
    noteOff = setTimeout(() => note.classList.remove("is-on"), 1900);
  }
  function copy(text) {
    if (!navigator.clipboard) return tr("The browser did not allow copying");
    navigator.clipboard.writeText(text).then(() => toast(tr("Copied")), () => toast(tr("The browser did not allow copying")));
  }

  // hand a question to the agents in Fig. 4
  function ask(words) {
    const field = $("[data-toy=ask] input");
    if (!field) return;
    field.value = words;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.closest("[data-toy]").scrollIntoView({ behavior: lively() ? "smooth" : "auto", block: "center" });
  }

  /* ---- send a robot: it drives in from the nearest side, parks, and leaves ---- */
  let trip = 0, bot = null;
  function send(x, y) {
    if (bot) bot.remove();
    const id = ++trip, W = root.clientWidth, side = x < W / 2 ? -1 : 1;
    bot = make("canvas", "ctx-bot");
    bot.setAttribute("aria-hidden", "true");
    document.body.append(bot);
    const H = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2), ctx = bot.getContext("2d");
    if (!ctx) { bot.remove(); bot = null; return; }
    bot.width = W * dpr; bot.height = H * dpr;
    const css = getComputedStyle(root), color = (n) => css.getPropertyValue(n).trim();
    const ink = color("--ink"), bg = color("--bg"), goal = color("--goal");
    const y0 = window.scrollY, me = bot, trail = [];
    const r = { x: side < 0 ? -20 : W + 20, y: Math.min(Math.max(y + (Math.random() < 0.5 ? -1 : 1) * 150, 60), H - 60), th: side < 0 ? 0 : Math.PI, v: 0 };
    let target = { x, y }, parked = 0, last = performance.now();
    (function frame(now) {
      if (id !== trip) return;
      const dt = Math.min(Math.max((now - last) / 1000, 0.001), 0.04);
      last = now;
      const dx = target.x - r.x, dy = target.y - r.y, d = Math.hypot(dx, dy);
      if (parked > 0) { parked -= dt; r.th += 9 * dt * (parked > 0.5 ? 1 : 0); if (parked <= 0) target = { x: side < 0 ? -60 : W + 60, y: r.y + 60 }; }
      else if (d < 5) { if (target.x !== x) { me.remove(); if (bot === me) bot = null; return; } parked = 1.3; r.v = 0; }
      else {
        const turn = Math.atan2(Math.sin(Math.atan2(dy, dx) - r.th), Math.cos(Math.atan2(dy, dx) - r.th));
        r.th += Math.max(-7 * dt, Math.min(7 * dt, turn));
        const want = Math.min(520, d * 4 + 30) * Math.max(0.08, Math.cos(turn));
        r.v += (want - r.v) * (1 - Math.exp(-7 * dt));
        r.x += Math.cos(r.th) * r.v * dt; r.y += Math.sin(r.th) * r.v * dt;
        trail.push([r.x, r.y]); if (trail.length > 70) trail.shift();
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.translate(0, y0 - window.scrollY);              // it stays on the page, not on the screen
      ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.setLineDash([2, 6]); ctx.globalAlpha = 0.5;
      ctx.beginPath(); trail.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      if (target.x === x) { ctx.fillStyle = goal; ctx.fillRect(x - 5, y - 5, 10, 10); }
      ctx.translate(r.x, r.y); ctx.rotate(r.th);
      ctx.fillStyle = ink; ctx.strokeStyle = bg; ctx.lineWidth = 2;
      for (const s of [-1, 1]) ctx.fillRect(-6, s * 11 - 2.5, 12, 5);
      ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = goal; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(5.5, s * 3.6, 1.9, 0, Math.PI * 2); ctx.fill(); }
      requestAnimationFrame(frame);
    })(last);
  }

  /* ---- things any page has ---- */
  const STYLES = ["terminal", "paper", "blueprint", "pop"];
  function common(e, add) {
    const link = e.target.closest("a[href]"), clip = $("video", e.target.closest(".zoom") || document.createElement("i"));
    const picked = String(window.getSelection()).trim().replace(/\s+/g, " ");
    if (picked) {
      add(tr("Copy"), () => copy(picked));
      add(tr("Ask the agents about “{0}”", short(picked)), () => ask(picked.slice(0, 80)), "i-poke");
    }
    if (clip) {
      add(tr("Enlarge"), () => clip.closest(".zoom").click(), "i-arrow");
      add(clip.playbackRate < 1 ? tr("Normal speed") : tr("Slow motion"), () => { clip.playbackRate = clip.playbackRate < 1 ? 1 : 0.25; }, "i-again");
    }
    if (link) {
      const name = short(clean(link));
      if (link.closest(".keys")) add(tr("Ask the agents about “{0}”", name), () => ask(name), "i-poke");
      if (/^https?:/.test(link.href)) add(tr("Open in a new tab"), () => { window.open(link.href, "_blank", "noopener"); }, "i-arrow");
      add(tr("Copy link"), () => copy(link.href));
      return name;
    }
    return picked ? tr("Selection") : "";
  }
  function site(add, sheet) {
    const { x, y } = spot, now = root.dataset.style || "paper", next = STYLES[(STYLES.indexOf(now) + 1) % STYLES.length];
    if (lively()) add(tr("Send a robot here"), () => send(x, y), "i-pin");
    if (sheet) return;                       // a phone has buttons for the rest, and little room
    if (now === "terminal") add(tr("Open the shell"), () => { const b = $(".term-open"); if (b && b.getAttribute("aria-expanded") !== "true") b.click(); });
    add(tr("Next style: {0}", tr(next[0].toUpperCase() + next.slice(1))), () => press(`#style-menu input[value=${next}]`), "i-style");
    add(root.dataset.mode === "dark" ? tr("Light mode") : tr("Dark mode"), () => press(".theme-toggle"), root.dataset.mode === "dark" ? "i-sun" : "i-moon");
    add(root.lang.startsWith("zh") ? "English" : "切换到中文", () => press(".lang-toggle"));
    if (window.Like) add(tr("Give this site a like"), () => { document.getElementById("like").scrollIntoView({ behavior: lively() ? "smooth" : "auto", block: "center" }); window.Like.press(1); }, "i-nut");
    if (window.scrollY > 600) add(tr("Back to top"), () => window.scrollTo({ top: 0, behavior: lively() ? "smooth" : "auto" }), "i-up");
  }

  document.addEventListener("contextmenu", (e) => {
    if (menu.contains(e.target)) { e.preventDefault(); return; }
    const el = e.target.closest ? e.target : document.body;
    if (e.shiftKey || touch || el.closest("input, textarea, select, iframe, dialog, [contenteditable]")) { close(false); return; }
    // the menu key gives no pointer position: use the focused element's
    const byKey = e.button !== 2 && !e.ctrlKey, r = el.getBoundingClientRect();
    spot = byKey && !e.clientX && !e.clientY ? { x: Math.max(8, r.left), y: Math.min(Math.max(8, r.bottom), window.innerHeight - 40) } : { x: e.clientX, y: e.clientY };
    e.preventDefault();
    offer(el, byKey, false);
  });

  // gather what can be done with el, at spot
  function offer(el, byKey, sheet) {
    const own = [], shared = [], rest = [];
    const into = (list) => (label, fn, icon) => { list.push({ label, fn, icon }); };
    const detail = { x: spot.x, y: spot.y, head: "", add: into(own) };
    el.dispatchEvent(new CustomEvent("menuitems", { bubbles: true, detail }));
    const name = common({ target: el }, into(shared));
    site(into(rest), sheet);
    open([own, shared, rest], detail.head || name || "yz-c.com", spot.x, spot.y, byKey, sheet);
  }

  /* ---- double tap, the right-click of a touch screen ---- */
  const TAPPABLE = "#planner, .toy:not([data-toy=like], [data-toy=haul]) canvas:not(.is-driving), .portrait picture";
  let down = null, tap = null, mute = 0;
  window.addEventListener("pointerdown", (e) => {
    const el = e.pointerType !== "mouse" && e.isPrimary && e.target.closest && e.target.closest(TAPPABLE);
    down = el ? { el, x: e.clientX, y: e.clientY, at: e.timeStamp } : null;
    if (!down) tap = null;
  }, true);
  window.addEventListener("pointercancel", () => { down = tap = null; }, true);
  window.addEventListener("pointerup", (e) => {
    const d = down;
    down = null;
    if (!d || !e.isPrimary) return;
    const far = (p) => Math.hypot(e.clientX - p.x, e.clientY - p.y);
    if (far(d) > 10 || e.timeStamp - d.at > 300) { tap = null; return; }      // a drag or a press
    if (!tap || tap.el !== d.el || e.timeStamp - tap.at > 380 || far(tap) > 30) { tap = { el: d.el, x: d.x, y: d.y, at: e.timeStamp }; return; }
    const el = d.el, x = tap.x, y = tap.y;
    tap = null;
    mute = performance.now() + 400;
    // after the figure's own handlers have seen the finger lift
    setTimeout(() => { spot = { x, y }; offer(el, false, true); }, 0);
  }, true);
  // the click that follows the second tap belongs to neither the figure nor the menu
  window.addEventListener("click", (e) => {
    if (performance.now() < mute && e.detail) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
})();
