/* The hero's two entrances.
     flow   the portrait is sampled from Gaussian noise along the straight
            path flow matching uses, x_t = (1 - t) noise + t photo, by Euler
            steps on the velocity (photo - x) / (1 - t)
            the slider moves along that path; let go and sampling goes on
     spec   the introduction is written the way speculative decoding writes:
            a small model drafts a few tokens, a large model checks them,
            keeps the ones it agrees with and corrects the first it does not
   Both are animations of the method over known content: no model runs here.
   They only start when <html> has the class "fx" (set in the head when the
   visitor has not asked for reduced motion). */
(function () {
  "use strict";

  const root = document.documentElement;
  if (!root.classList.contains("fx")) return;
  const tr = (text, ...args) => (window.I18n ? window.I18n.t(text, ...args) : text.replace(/\{(\d)\}/g, (m, i) => args[i]));
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

  /* =========================================================
     Portrait: noise to photo
  ========================================================= */
  function mountFlow(figure) {
    const img = figure.querySelector("img"), frame = figure.querySelector("picture");
    const button = figure.querySelector(".flow-btn"), bar = figure.querySelector(".flow-bar input");
    const seed = figure.querySelector(".flow-seed"), prompt = figure.querySelector(".flow-prompt");
    const clocks = figure.querySelectorAll(".flow-t");
    const wires = figure.querySelector(".flow-wires"), paths = wires ? wires.querySelectorAll("path") : [];
    if (!img || !frame) return;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.className = "flow";
    canvas.setAttribute("aria-hidden", "true");
    frame.append(canvas);

    const DURATION = 2.8;          // seconds from t = 0 to t = 1
    let w = 0, h = 0, x = null, x0 = null, x1 = null, frameData = null;
    let t = 0, raf = 0, last = 0, timer = 0, held = false;

    function gauss() {
      let u, v, s;
      do { u = Math.random() * 2 - 1; v = Math.random() * 2 - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
      return u * Math.sqrt((-2 * Math.log(s)) / s);
    }

    function show() {
      const text = t.toFixed(2);
      for (const el of clocks) el.textContent = "t = " + text;
      if (bar) {
        if (!held) bar.value = t;
        bar.style.setProperty("--p", t);
        bar.setAttribute("aria-valuetext", "t = " + text);
      }
    }

    function paint() {
      const d = frameData.data;
      for (let i = 0, j = 0; i < x.length; i += 3, j += 4) { d[j] = x[i]; d[j + 1] = x[i + 1]; d[j + 2] = x[i + 2]; }
      ctx.putImageData(frameData, 0, 0);
    }

    function size() {
      const cw = Math.max(1, img.clientWidth), ch = Math.max(1, img.clientHeight);
      const scale = Math.min(Math.min(window.devicePixelRatio || 1, 2), Math.sqrt(420000 / (cw * ch)));
      return [Math.round(cw * scale), Math.round(ch * scale)];
    }

    // x_0: a fresh sample of Gaussian noise at the size the photo is shown
    function sample() {
      [w, h] = size();
      canvas.width = w; canvas.height = h;
      x0 = new Float32Array(w * h * 3);
      for (let i = 0; i < x0.length; i++) x0[i] = 128 + 96 * gauss();
      x = x0.slice();
      frameData = ctx.createImageData(w, h);
      for (let j = 3; j < frameData.data.length; j += 4) frameData.data[j] = 255;
      t = 0;
      paint(); paintSeed(); show();
      figure.classList.remove("flow-done");
      figure.classList.add("flow-on");
    }

    // the small picture is that same noise, scaled down: every k-th pixel of it
    function paintSeed() {
      if (!seed) return;
      const sw = 48, sh = Math.max(1, Math.round((sw * h) / w)), sctx = seed.getContext("2d");
      seed.width = sw; seed.height = sh;
      const out = sctx.createImageData(sw, sh);
      for (let r = 0; r < sh; r++) for (let c = 0; c < sw; c++) {
        const i = (Math.floor((r * h) / sh) * w + Math.floor((c * w) / sw)) * 3, j = (r * sw + c) * 4;
        out.data[j] = x0[i]; out.data[j + 1] = x0[i + 1]; out.data[j + 2] = x0[i + 2]; out.data[j + 3] = 255;
      }
      sctx.putImageData(out, 0, 0);
    }

    // x_1: the photo, cropped the way CSS crops it (object-fit: cover)
    function target() {
      const nw = img.naturalWidth, nh = img.naturalHeight;
      if (!nw || !nh) return false;
      const pos = getComputedStyle(img).objectPosition.split(" ").map((v) => parseFloat(v) / 100);
      const px = isFinite(pos[0]) ? pos[0] : 0.5, py = isFinite(pos[1]) ? pos[1] : 0.5;
      const sw = Math.min(nw, (nh * w) / h), sh = Math.min(nh, (nw * h) / w);
      const off = document.createElement("canvas");
      off.width = w; off.height = h;
      const octx = off.getContext("2d");
      octx.drawImage(img, (nw - sw) * px, (nh - sh) * py, sw, sh, 0, 0, w, h);
      let data;
      try { data = octx.getImageData(0, 0, w, h).data; } catch (err) { return false; }
      x1 = new Float32Array(w * h * 3);
      for (let i = 0, j = 0; i < x1.length; i += 3, j += 4) { x1[i] = data[j]; x1[i + 1] = data[j + 1]; x1[i + 2] = data[j + 2]; }
      return true;
    }

    function finish() {
      t = 1; raf = 0;
      figure.classList.remove("flow-running");
      figure.classList.add("flow-done");
      show();
    }

    // one Euler step of dx/dt = (x_1 - x) / (1 - t)
    function step(now) {
      const dt = Math.min(Math.max((now - last) / 1000, 0.001), 0.05) / DURATION;
      last = now;
      const next = Math.min(1, t + dt), k = (next - t) / (1 - t);
      for (let i = 0; i < x.length; i++) x[i] += k * (x1[i] - x[i]);
      t = next;
      paint(); show();
      if (t < 1) raf = requestAnimationFrame(step); else finish();
    }

    function stop() {
      clearTimeout(timer); cancelAnimationFrame(raf); raf = 0;
      figure.classList.remove("flow-running");
    }
    // keep sampling from wherever t is now
    function resume(delay) {
      stop();
      if (t >= 1) { finish(); return; }
      timer = setTimeout(() => { figure.classList.add("flow-running"); last = performance.now(); raf = requestAnimationFrame(step); }, delay);
    }

    // x_t on the straight path from this noise to the photo
    function seek(to) {
      if (!x1) return;
      stop();
      const [nw, nh] = size();
      if (nw !== w || nh !== h) { sample(); target(); }
      t = Math.min(Math.max(to, 0), 1);
      for (let i = 0; i < x.length; i++) x[i] = x0[i] + t * (x1[i] - x0[i]);
      figure.classList.remove("flow-done");
      paint(); show();
    }

    function run(delay) { stop(); sample(); if (target()) resume(delay); else finish(); }

    // two lines from the small noise to the photo it becomes
    function wire() {
      if (!seed || paths.length < 2) return;
      const f = figure.getBoundingClientRect(), a = seed.getBoundingClientRect(), b = frame.getBoundingClientRect();
      let ends;
      if (a.right <= b.left) ends = [[a.right, a.top, b.left, b.top], [a.right, a.bottom, b.left, b.bottom]];
      else if (a.left >= b.right) ends = [[a.left, a.top, b.right, b.top], [a.left, a.bottom, b.right, b.bottom]];
      else ends = [[a.left, a.top, b.left, b.bottom], [a.right, a.top, b.right, b.bottom]];
      ends.forEach(([x1, y1, x2, y2], i) => {
        paths[i].setAttribute("d", `M${(x1 - f.left).toFixed(1)} ${(y1 - f.top).toFixed(1)}L${(x2 - f.left).toFixed(1)} ${(y2 - f.top).toFixed(1)}`);
      });
    }

    // the instruction is typed while the first noise is on screen
    let typing = 0;
    function type(text) {
      const id = ++typing;
      let n = 0;
      (function next() { if (id !== typing) return; prompt.textContent = text.slice(0, n) || "\u00a0"; if (n++ < text.length) setTimeout(next, 32); })();
    }

    if (bar) {
      const let_go = () => { if (held) { held = false; resume(60); } };
      bar.addEventListener("pointerdown", () => { if (!x1) return; held = true; stop(); });
      bar.addEventListener("input", () => { seek(+bar.value); if (!held) resume(700); });   // arrow keys pause, then go on
      bar.addEventListener("pointerup", let_go);
      bar.addEventListener("pointercancel", let_go);
      bar.addEventListener("change", let_go);
    }
    canvas.addEventListener("click", () => { if (x1) run(120); });
    // right-click on the photo (menu.js)
    figure.addEventListener("menuitems", (e) => {
      if (!x1 || !frame.contains(e.target)) return;
      const { add } = e.detail;
      e.detail.head = tr("Flow matching") + " · t = " + t.toFixed(2);
      add(tr("Back to pure noise"), () => seek(0), "i-dice");
      add(tr("Stop halfway, at t = 0.50"), () => seek(0.5));
      if (t < 1) add(tr("Denoise from here"), () => resume(60), "i-arrow");
      add(tr("Sample again from new noise"), () => run(120), "i-again");
    });
    if (button) button.addEventListener("click", () => { if (x1) run(120); });

    sample();
    wire();
    if (window.ResizeObserver) new ResizeObserver(wire).observe(figure);
    if (prompt) {
      type(prompt.textContent);
      document.addEventListener("langchange", () => { typing++; wire(); });
    }
    const go = () => { if (target()) resume(700); else finish(); };
    if (img.complete && img.naturalWidth) go();
    else { img.addEventListener("load", go, { once: true }); img.addEventListener("error", finish, { once: true }); }
  }

  /* =========================================================
     Introduction: draft, verify, correct
  ========================================================= */
  // what the small model gets wrong, and what the large model writes instead
  const SLIPS_ZH = { "研发": "研究", "世界": "视界", "真实": "虚拟", "推理": "推测", "协调": "协作" };
  const SLIPS = { "build": "make", "world": "word", "hardware.": "robots.", "collection,": "cleaning,", "coordinate": "connect" };
  const GAMMA = 7;                 // tokens drafted per round
  const DRAFT_MS = 22, VERIFY_MS = 12;

  function mountSpec(copy) {
    const paras = [...copy.querySelectorAll(".lead, .hero-more")];
    const legend = copy.querySelector(".spec");
    const stat = legend && legend.querySelector(".spec-stat");
    const replay = legend && legend.querySelector(".spec-replay");
    if (!paras.length) return;

    // one span per word; the text itself is left as it was
    let toks = [], slips = 0;
    function split(text) {
      if (!/[\u4e00-\u9fff]/.test(text)) return text.split(/(\s+)/);
      // Chinese has no spaces: cut it into words, or characters where that is not supported
      const cut = window.Intl && Intl.Segmenter ? [...new Intl.Segmenter("zh", { granularity: "word" }).segment(text)].map((s) => s.segment) : [...text];
      return cut.reduce((out, w) => { if (out.length && /^[，。、：；（）]/.test(w)) out[out.length - 1] += w; else out.push(w); return out; }, []);
    }
    function cutUp() {
      const used = new Set(), table = root.lang.startsWith("zh") ? SLIPS_ZH : SLIPS;
      toks = [];
      for (const para of paras) {
        const words = split(para.textContent.replace(/\s+/g, " ").trim());
        para.textContent = "";
        for (const word of words) {
          if (!word.trim()) { para.append(word); continue; }
          const tok = document.createElement("span"), inner = document.createElement("span");
          tok.className = "tok is-hidden";
          inner.className = "w";
          inner.textContent = word;
          tok.append(inner);
          const end = word.match(/[，。、：；（）]*$/)[0], slip = table[word] || table[word.slice(0, word.length - end.length)];
          if (slip && !used.has(slip)) { used.add(slip); tok.dataset.draft = slip === table[word] ? slip : slip + end; }
          para.append(tok);
          toks.push(tok);
        }
      }
      slips = toks.filter((tok) => tok.dataset.draft).length;
    }
    cutUp();
    const cursor = document.createElement("i");
    cursor.className = "spec-cur";
    cursor.setAttribute("aria-hidden", "true");

    let runId = 0, running = false;

    function who(name) {
      if (name) cursor.dataset.who = name; else cursor.remove();
      if (legend) legend.dataset.who = name || "";
    }
    function place(tok) {
      if (cursor.parentNode !== tok.parentNode) tok.parentNode.append(cursor);
      cursor.style.transform = `translate(${tok.offsetLeft + tok.offsetWidth + 9}px, ${tok.offsetTop + tok.offsetHeight * 0.54}px)`;
    }
    function tally(accepted, corrected) {
      if (stat) stat.textContent = tr("{0} accepted · {1} corrected", accepted, corrected);
    }
    function settle() {
      runId++; running = false;
      for (const tok of toks) tok.className = "tok";
      who(null);
      tally(toks.length - slips, slips);
      copy.classList.remove("spec-running");
    }

    async function run() {
      const id = ++runId;
      const live = () => id === runId;
      running = true;
      copy.classList.add("spec-running");
      for (const tok of toks) tok.className = "tok is-hidden";
      const fixed = new Set();
      let p = 0, accepted = 0;
      tally(0, 0);
      await sleep(420);
      while (live() && p < toks.length) {
        const end = Math.min(p + GAMMA, toks.length);
        // the small model drafts
        who("small");
        for (let i = p; i < end; i++) {
          toks[i].className = "tok is-draft" + (toks[i].dataset.draft && !fixed.has(i) ? " has-alt" : "");
          place(toks[i]);
          await sleep(DRAFT_MS);
          if (!live()) return;
        }
        await sleep(80);
        if (!live()) return;
        // the large model checks the draft and keeps the prefix it agrees with
        who("large");
        let bad = -1;
        for (let i = p; i < end; i++) {
          if (toks[i].dataset.draft && !fixed.has(i)) { bad = i; break; }
          toks[i].className = "tok";
          tally(++accepted, fixed.size);
          await sleep(VERIFY_MS);
          if (!live()) return;
        }
        if (bad < 0) { p = end; await sleep(60); continue; }
        // first disagreement: drop the rest of the draft, write the right token
        for (let i = bad + 1; i < end; i++) toks[i].className = "tok is-hidden";
        toks[bad].className = "tok has-alt is-wrong";
        place(toks[bad]);
        await sleep(340);
        if (!live()) return;
        toks[bad].className = "tok is-fixed";
        fixed.add(bad);
        tally(accepted, fixed.size);
        const done = toks[bad];
        setTimeout(() => { if (done.className === "tok is-fixed") done.className = "tok"; }, 1100);
        await sleep(220);
        p = bad + 1;
      }
      if (live()) { await sleep(200); if (live()) settle(); }
    }

    copy.classList.add("spec-on");
    for (const para of paras) para.addEventListener("click", () => { if (running) settle(); });
    if (replay) replay.addEventListener("click", run);
    document.addEventListener("langchange", () => { cursor.remove(); cutUp(); run(); });
    run();
  }

  const portrait = document.querySelector(".portrait");
  if (portrait) mountFlow(portrait);
  const copy = document.querySelector(".hero-copy");
  if (copy) mountSpec(copy);
})();
