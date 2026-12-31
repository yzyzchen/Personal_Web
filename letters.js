/* Letters as a pick-and-place task: drag one away, or knock it loose with a
   click, and a robot arm reaches down and puts it back. Two letters loose at
   once bring out both arms.

   In HTML, add the attribute to any piece of text:
     <h2 data-letters>Skills</h2>             the arm hangs just above the text
     <h1 data-letters=".hero">...</h1>        it reaches down from the top edge
                                              of the closest .hero instead
   In JavaScript, for text added later:
     const name = Letters.mount(element, { area: ".hero", demo: 14 });
     name.knock(0);                           knock the first letter loose
   demo is the letter that falls by itself the first time the text is seen
   (random if left out, false for none).

   Does nothing for visitors who ask for reduced motion (no "fx" on <html>). */
(function () {
  "use strict";

  const root = document.documentElement;
  const mounted = new WeakMap();

  function mount(title, options) {
    if (!title || !root.classList.contains("fx")) return null;
    if (mounted.has(title)) return mounted.get(title);
    const opts = options || {};
    const edge = opts.area ? title.closest(opts.area) : null;    // arms come out of this block's top edge
    const area = edge || title.parentElement;                    // or hang from a small mount above the text
    if (!area) return null;
    if (getComputedStyle(area).position === "static") area.style.position = "relative";
    if (window.I18n) window.I18n.own(title);
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    if (!ctx) return null;
    canvas.className = edge ? "letters-fx" : "letters-fx is-hung";
    canvas.setAttribute("aria-hidden", "true");
    area.append(canvas);

    const ease = (u) => u * u * u * (10 - 15 * u + 6 * u * u);
    const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
    const arms = [arm(-1), arm(1)];
    const BASE = edge ? -12 : 3, AWAY = edge ? -30 : 16;         // where an arm is fixed, and where it folds up to
    let scale = 1, letters = [], raw = "", raf = 0, last = 0, drag = null, built = 0;

    function arm(side) { return { side, job: null, phase: "home", t: 0, x: 0, y: 0, fx: 0, fy: 0, bx: 0, grip: 0, out: 0 }; }

    /* ---- one span per letter, set exactly where the font had put it ---- */
    function split() {
      for (const a of arms) Object.assign(a, { job: null, phase: "home", t: 0, out: 0 });
      drag = null; letters = [];
      raw = title.innerHTML;
      title.setAttribute("aria-label", title.textContent.replace(/\s+/g, " ").trim());
      const size = (el) => parseFloat(getComputedStyle(el).fontSize) || 16;
      const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT), nodes = [];
      while (walker.nextNode()) if (walker.currentNode.data.trim()) nodes.push(walker.currentNode);
      scale = clamp(size(title) / 80, 0.4, 1);     // small print gets a small arm
      const range = document.createRange(), made = [];
      for (const node of nodes) {
        const text = node.data, em = size(node.parentElement), xs = [];
        for (let i = 0; i < text.length; i++) { range.setStart(node, i); range.setEnd(node, i + 1); xs.push(range.getBoundingClientRect().left); }
        const frag = document.createDocumentFragment();
        let word = null, k = 0;
        [...text].forEach((ch) => {
          const i = k; k += ch.length;
          if (!ch.trim()) { word = null; frag.append(" "); return; }
          if (!word) { word = document.createElement("span"); word.className = "ltr-word"; word.setAttribute("aria-hidden", "true"); word.x = xs[i]; frag.append(word); }
          const el = document.createElement("span");
          el.className = "ltr"; el.textContent = ch;
          word.append(el);
          made.push({ el, word, dx: xs[i] - word.x, em, x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, loose: false, held: null, floor: 0 });
        });
        node.replaceWith(frag);
      }
      // letters in their own boxes lose their kerning; put it back in ems
      let shift = 0, word = null;
      const got = made.map((l) => l.el.getBoundingClientRect().left - l.word.getBoundingClientRect().left);
      made.forEach((l, i) => {
        if (l.word !== word) { word = l.word; shift = 0; }
        const fix = l.dx - got[i] - shift;
        if (Math.abs(fix) > 0.05 && Math.abs(fix) < l.em * 0.3) { l.el.style.marginLeft = (fix / l.em).toFixed(4) + "em"; shift += fix; }
      });
      letters = made;
      for (const l of letters) l.el.addEventListener("pointerdown", (e) => grab(e, l));
    }

    /* ---- geometry, in the canvas's own coordinates ---- */
    function home(l) {
      // where the letter belongs, whatever transform it has now
      const o = canvas.getBoundingClientRect(), t = l.el.style.transform;
      l.el.style.transform = "none";
      const r = l.el.getBoundingClientRect();
      l.el.style.transform = t;
      return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height * 0.36, w: r.width, h: r.height, H: o.height, W: o.width };
    }
    function place(l) { l.el.style.transform = l.x || l.y || l.r ? `translate(${l.x.toFixed(2)}px, ${l.y.toFixed(2)}px) rotate(${l.r.toFixed(4)}rad)` : ""; }
    function loosen(l) {
      if (l.loose) return;
      l.loose = true; l.at = home(l); l.el.classList.add("is-loose");
    }
    function free(l) {
      for (const a of arms) if (a.job === l) { a.job = null; a.phase = "back"; a.t = 0; a.fx = a.x; a.fy = a.y; }
      l.held = null;
    }

    function knock(l, power) {
      loosen(l); free(l);
      l.fly = true;
      const s = Math.sqrt(scale) * power;
      l.vx = (Math.random() - 0.5) * 240 * s; l.vy = -(170 + Math.random() * 90) * s; l.vr = (Math.random() - 0.5) * 7 * power;
      l.floor = l.y + l.at.h * (0.16 + Math.random() * 0.2);
      wake();
    }

    function grab(e, l) {
      if (e.pointerType === "mouse" && e.button) return;
      e.preventDefault();
      loosen(l); free(l);
      l.fly = false;
      drag = { l, id: e.pointerId, sx: e.clientX - l.x, sy: e.clientY - l.y, x: e.clientX, y: e.clientY, moved: false };
      try { l.el.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
      l.el.classList.add("is-held");
      wake();
    }
    window.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const l = drag.l;
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) drag.moved = true;
      if (!drag.moved) return;
      const nx = clamp(e.clientX - drag.sx, 10 - l.at.x, l.at.W - 10 - l.at.x);
      l.r = clamp(l.r + (nx - l.x) * 0.006, -0.6, 0.6);
      l.x = nx; l.y = clamp(e.clientY - drag.sy, 24 - l.at.y, l.at.H - 40 * scale - l.at.y);
      place(l);
    });
    function drop(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const { l, moved } = drag;
      drag = null; l.el.classList.remove("is-held");
      if (!moved && e.type !== "pointercancel") knock(l, 1);
      else l.rest = 0.35;
      wake();
    }
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", drop);

    /* ---- the arms ---- */
    function step(dt) {
      let busy = false;
      for (const l of letters) {
        if (!l.loose) continue;
        busy = true;
        if (l.fly) {
          l.vy += 900 * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.r += l.vr * dt;
          l.x = clamp(l.x, 14 - l.at.x, l.at.W - 14 - l.at.x);
          if (l.vy > 0 && l.y > l.floor) {
            l.y = l.floor;
            if (l.vy < 90) { l.fly = false; l.rest = 0.25; } else { l.vy *= -0.35; l.vx *= 0.5; l.vr *= 0.4; }
          }
          place(l);
        } else if (l.rest > 0) l.rest -= dt;
      }
      for (const a of arms) {
        if (!a.job) {
          const waiting = letters.filter((l) => l.loose && !l.fly && !(l.rest > 0) && !l.held && !(drag && drag.l === l));
          if (waiting.length && (a.phase === "home" || a.phase === "back")) {
            // each arm takes the letter on its own side first
            waiting.sort((p, q) => (p.at.x + p.x - q.at.x - q.x) * -a.side);
            const l = waiting[0];
            a.job = l; l.held = a;
            if (a.phase === "home") { a.bx = clamp(l.at.x + l.x + a.side * 70 * scale, 30, l.at.W - 30); a.x = a.bx; a.y = AWAY; }
            a.phase = "reach"; a.t = 0; a.fx = a.x; a.fy = a.y;
          }
        }
        if (a.phase === "home") continue;
        busy = true;
        a.t += dt;
        a.out += ((a.phase === "back" && a.t > 0.3 ? 0 : 1) - a.out) * (1 - Math.exp(-14 * dt));
        const l = a.job;
        const go = (x, y, T) => { const u = Math.min(1, a.t / T), k = ease(u); a.x = a.fx + (x - a.fx) * k; a.y = a.fy + (y - a.fy) * k; return u; };
        const next = (phase) => { a.phase = phase; a.t = 0; a.fx = a.x; a.fy = a.y; };
        a.grip += ((a.phase === "close" || a.phase === "carry" || a.phase === "seat" ? 1 : 0) - a.grip) * (1 - Math.exp(-18 * dt));
        if (a.phase === "reach") {
          a.r0 = l.r;
          if (go(l.at.x + l.x, l.at.y + l.y, 0.6) >= 1) next("close");
        } else if (a.phase === "close") {
          if (a.t > 0.16) next("carry");
        } else if (a.phase === "carry") {
          // up and over, turning the letter upright on the way
          const u = go(l.at.x, l.at.y - 16 * scale, 0.7), k = ease(u);
          a.y -= Math.sin(Math.PI * k) * 12 * scale;
          l.x = a.x - l.at.x; l.y = a.y - l.at.y; l.r = a.r0 * (1 - k); place(l);
          if (u >= 1) next("seat");
        } else if (a.phase === "seat") {
          const u = go(l.at.x, l.at.y, 0.26);
          l.x = 0; l.y = a.y - l.at.y; l.r = 0; place(l);
          if (u >= 1) {
            l.x = l.y = l.r = 0; l.loose = false; l.held = null; place(l);
            l.el.classList.remove("is-loose"); l.el.classList.add("is-set");
            setTimeout(() => l.el.classList.remove("is-set"), 700);
            a.job = null; next("back");
          }
        } else if (a.phase === "back") {
          if (go(a.bx, AWAY, 0.55) >= 1) a.phase = "home";
        }
      }
      return busy;
    }

    function draw() {
      const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const cs = getComputedStyle(root), ink = cs.getPropertyValue("--ink").trim(), bg = cs.getPropertyValue("--bg").trim(), goal = cs.getPropertyValue("--goal").trim();
      ctx.lineCap = ctx.lineJoin = "round";
      for (const a of arms) {
        if (a.phase === "home") continue;
        const hy = a.y - 22 * scale, dx = a.x - a.bx, dy = hy - BASE, d = Math.max(Math.hypot(dx, dy), 1);
        const L = Math.max(78 * scale, d / 2 + 1), ang = Math.atan2(dy, dx) - Math.acos(Math.min(1, d / (2 * L))) * a.side;
        const ex = a.bx + Math.cos(ang) * L, ey = BASE + Math.sin(ang) * L;
        ctx.strokeStyle = ink;
        if (!edge) {
          ctx.globalAlpha = a.out;
          ctx.lineWidth = 5 * scale; ctx.beginPath(); ctx.moveTo(a.bx - 16 * scale, 3); ctx.lineTo(a.bx + 16 * scale, 3); ctx.stroke();
        }
        ctx.lineWidth = 6 * scale;
        ctx.beginPath(); ctx.moveTo(a.bx, BASE); ctx.lineTo(ex, ey); ctx.lineTo(a.x, hy); ctx.stroke();
        ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(ex, ey, 3 * scale, 0, Math.PI * 2); ctx.fill();
        // the gripper opens to the letter it is after
        const half = (a.job ? clamp(a.job.at.w / 2, 7 * scale, 34) : 14 * scale) + (2 + 7 * (1 - a.grip)) * scale;
        ctx.lineWidth = 5 * scale; ctx.beginPath(); ctx.moveTo(a.x - half, hy + 3 * scale); ctx.lineTo(a.x + half, hy + 3 * scale); ctx.stroke();
        ctx.lineWidth = 3 * scale; ctx.beginPath();
        for (const s of [-1, 1]) { ctx.moveTo(a.x + s * half, hy + 3 * scale); ctx.lineTo(a.x + s * half, hy + 26 * scale); }
        ctx.stroke();
        ctx.fillStyle = goal; ctx.fillRect(a.x - 3 * scale, hy - 3 * scale, 6 * scale, 6 * scale);
        ctx.globalAlpha = 1;
      }
    }

    function frame(now) {
      raf = 0;
      const dt = clamp((now - last) / 1000, 0.001, 0.04);
      last = now;
      const busy = step(dt);
      draw();
      if (busy) raf = requestAnimationFrame(frame);
    }
    function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

    /* ---- (re)build when the text or the typeface changes ---- */
    function build(restore) {
      const id = ++built;
      if (restore && raw) title.innerHTML = raw;
      raw = "";
      const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      return ready.then(() => { if (id === built) split(); });
    }
    document.addEventListener("langchange", () => build(false));
    document.addEventListener("stylechange", () => build(true));
    window.addEventListener("resize", () => { for (const l of letters) if (l.loose) l.at = home(l); });

    // the first time the text is on screen, a letter comes loose by itself to show the idea
    function show() {
      if (!letters.length || drag || letters.some((l) => l.loose)) return;
      const at = typeof opts.demo === "number" ? opts.demo : Math.floor(Math.random() * letters.length);
      knock(letters[Math.min(at, letters.length - 1)], 0.8);
    }
    build(false).then(() => {
      if (opts.demo === false) return;
      const seen = new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting) return;
        seen.disconnect();
        setTimeout(show, opts.delay || 700);
      }, { threshold: 1, rootMargin: "0px 0px -8% 0px" });
      seen.observe(title);
    });

    // right-click on a letter (menu.js)
    title.addEventListener("menuitems", (e) => {
      const l = letters.find((k) => k.el === e.target);
      if (!l) return;
      const tr = (text) => (window.I18n ? window.I18n.t(text) : text);
      e.detail.head = "“" + l.el.textContent + "”";
      e.detail.add(tr("Knock this letter loose"), () => knock(l, 1), "i-poke");
      e.detail.add(tr("Knock them all loose"), () => letters.forEach((k, i) => setTimeout(() => { if (letters.includes(k)) knock(k, 1); }, i * 40)), "i-nut");
    });

    const handle = { knock(i) { if (letters[i]) knock(letters[i], 1); } };
    mounted.set(title, handle);
    return handle;
  }

  window.Letters = { mount };
  document.querySelectorAll("[data-letters]").forEach((el) => {
    const demo = el.dataset.lettersDemo;
    mount(el, { area: el.dataset.letters || null, demo: demo ? +demo : undefined, delay: el.tagName === "H1" ? 1500 : 700 });
  });
})();
