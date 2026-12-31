/* The hero's two entrances.
     flow   the portrait is sampled from Gaussian noise along the straight
            path flow matching uses, x_t = (1 - t) noise + t photo, by Euler
            steps on the velocity (photo - x) / (1 - t)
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
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

  /* =========================================================
     Portrait: noise to photo
  ========================================================= */
  function mountFlow(figure) {
    const img = figure.querySelector("img"), frame = figure.querySelector("picture");
    const button = figure.querySelector(".flow-btn");
    if (!img || !frame) return;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.className = "flow";
    canvas.setAttribute("aria-hidden", "true");
    frame.append(canvas);

    const DURATION = 2.8;          // seconds from t = 0 to t = 1
    let w = 0, h = 0, x = null, x1 = null, frameData = null;
    let t = 1, raf = 0, last = 0, ready = false;

    function gauss() {
      let u, v, s;
      do { u = Math.random() * 2 - 1; v = Math.random() * 2 - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
      return u * Math.sqrt((-2 * Math.log(s)) / s);
    }

    function label() {
      if (button) button.textContent = t < 1 ? "t = " + t.toFixed(2) : "Resample";
    }

    function paint() {
      const d = frameData.data;
      for (let i = 0, j = 0; i < x.length; i += 3, j += 4) { d[j] = x[i]; d[j + 1] = x[i + 1]; d[j + 2] = x[i + 2]; }
      ctx.putImageData(frameData, 0, 0);
    }

    // x_0: a fresh sample of Gaussian noise at the size the photo is shown
    function sample() {
      const cw = Math.max(1, img.clientWidth), ch = Math.max(1, img.clientHeight);
      const scale = Math.min(Math.min(window.devicePixelRatio || 1, 2), Math.sqrt(420000 / (cw * ch)));
      w = Math.round(cw * scale); h = Math.round(ch * scale);
      canvas.width = w; canvas.height = h;
      x = new Float32Array(w * h * 3);
      for (let i = 0; i < x.length; i++) x[i] = 128 + 96 * gauss();
      frameData = ctx.createImageData(w, h);
      for (let j = 3; j < frameData.data.length; j += 4) frameData.data[j] = 255;
      x1 = null; t = 0;
      paint(); label();
      figure.classList.remove("flow-done");
      figure.classList.add("flow-on");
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
      figure.classList.add("flow-done");
      label();
    }

    // one Euler step of dx/dt = (x_1 - x) / (1 - t)
    function step(now) {
      const dt = Math.min(Math.max((now - last) / 1000, 0.001), 0.05) / DURATION;
      last = now;
      const next = Math.min(1, t + dt), k = (next - t) / (1 - t);
      for (let i = 0; i < x.length; i++) x[i] += k * (x1[i] - x[i]);
      t = next;
      paint(); label();
      if (t < 1) raf = requestAnimationFrame(step); else finish();
    }

    function run(delay) {
      if (raf || (t < 1 && t > 0)) return;
      sample();
      const go = () => {
        if (!target()) { finish(); return; }
        setTimeout(() => { last = performance.now(); raf = requestAnimationFrame(step); }, delay);
      };
      if (img.complete && img.naturalWidth) go();
      else { img.addEventListener("load", go, { once: true }); img.addEventListener("error", finish, { once: true }); }
      ready = true;
    }

    canvas.addEventListener("click", () => run(120));
    if (button) button.addEventListener("click", () => { if (ready) run(120); });
    run(650);
  }

  /* =========================================================
     Introduction: draft, verify, correct
  ========================================================= */
  // what the small model gets wrong, and what the large model writes instead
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
    const toks = [];
    const used = new Set();
    for (const para of paras) {
      const words = para.textContent.trim().split(/\s+/);
      para.textContent = "";
      words.forEach((word, i) => {
        const tok = document.createElement("span"), inner = document.createElement("span");
        tok.className = "tok is-hidden";
        inner.className = "w";
        inner.textContent = word;
        tok.append(inner);
        if (SLIPS[word] && !used.has(word)) { used.add(word); tok.dataset.draft = SLIPS[word]; }
        if (i) para.append(" ");
        para.append(tok);
        toks.push(tok);
      });
    }
    const slips = toks.filter((tok) => tok.dataset.draft).length;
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
      if (stat) stat.textContent = `${accepted} accepted · ${corrected} corrected`;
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
    run();
  }

  const portrait = document.querySelector(".portrait");
  if (portrait) mountFlow(portrait);
  const copy = document.querySelector(".hero-copy");
  if (copy) mountSpec(copy);
})();
