/* Small live figures for the experience entries, scaled down until each
   fits in a figure:
     assemble  a bimanual robot doing assembly-line tasks (scripted motions)
     teach     teleoperation, logged demonstrations, behaviour cloning
     ask       BM25 retrieval over this page, a planner and a tool guardrail
     grocery   a mobile bimanual robot finding and removing expired food
     deform    point cloud, force and material in, deformed cloud out
   plus a little school spirit on the education emblems.
   They illustrate the ideas only. Exposes window.Toys for testing. */
(function (global) {
  "use strict";

  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const len = (x, y) => Math.sqrt(x * x + y * y);

  function mulberry32(a) {
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function gaussian(rand) {
    let spare = null;
    return function () {
      if (spare !== null) { const s = spare; spare = null; return s; }
      let u, v, s;
      do { u = rand() * 2 - 1; v = rand() * 2 - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
      const m = Math.sqrt((-2 * Math.log(s)) / s);
      spare = v * m;
      return u * m;
    };
  }

  /* =========================================================
     1. Assemble: a bimanual robot on an assembly line
  ========================================================= */
  function createAssembly(seed) {
    const rand = mulberry32(seed || 7);
    const LINK = 62, SHOULDER = 30, SHOULDER_UP = 112;   // arm geometry, px
    const PITCH = 236, V_BELT = 170, A_BELT = 520;
    const ORDER = ["nut", "shaft", "bumper"];
    const ease = (u) => u * u * u * (10 - 15 * u + 6 * u * u);

    let W = 0, H = 0, cx = 0, top = 0;         // top: y of the pallet surface at the station
    const pallets = [], queue = [];
    const hands = { L: { x: 0, y: 0, grip: 0 }, R: { x: 0, y: 0, grip: 0 } };
    let steps = [], si = 0, clock = 0, from = null;
    let mode = "feed", beltV = 0, travel = 0, done = 0, cycle = 0;
    let label = "Line moving", carrying = false, active = null;

    function makePallet(x, kind) {
      const p = { x, kind, stop: (rand() - 0.5) * 22, done: false };
      if (kind === "nut") Object.assign(p, { nx: -44, ny: 4, turn: 0, held: false });
      if (kind === "shaft") Object.assign(p, { gx: 53, gy: 3.5, ang: Math.PI / 2, wig: 0, held: false });
      if (kind === "bumper") p.has = true;
      if (kind === "fixture") p.has = false;
      return p;
    }

    // what each waiting pallet carries: requests first, then the usual order;
    // a bumper is always followed by the fixture it goes onto
    function assign() {
      const cur = pallets.find((p) => !p.done);
      if (!cur) return;
      let i = pallets.indexOf(cur), needFixture = false;
      const swappable = mode === "feed" && cur.kind !== "fixture" && cx + cur.stop - cur.x > 110;
      if (!swappable) { needFixture = cur.kind === "bumper"; i++; }
      for (; i < pallets.length; i++) {
        const p = pallets[i];
        let kind = p.kind;
        if (needFixture) kind = "fixture";
        else if (queue.length) kind = queue.shift();
        else if (kind === "fixture") kind = ORDER[cycle++ % ORDER.length];
        if (kind !== p.kind) { const stop = p.stop; Object.assign(p, makePallet(p.x, kind), { stop }); }
        needFixture = kind === "bumper";
      }
    }

    function nextKind() {
      const last = pallets[pallets.length - 1];
      if (last && last.kind === "bumper") return "fixture";
      return queue.length ? queue.shift() : ORDER[cycle++ % ORDER.length];
    }

    function rest(side) { return [cx + (side === "L" ? -46 : 46), top - 66]; }

    function layout(width, height) {
      const first = !W, shift = width / 2 - cx;
      W = width; H = height; cx = W / 2; top = H - 54;
      if (first) {
        for (let x = cx - 70; x > -PITCH; x -= PITCH) pallets.push(makePallet(x, nextKind()));
        for (const side of ["L", "R"]) { const r = rest(side); hands[side].x = r[0]; hands[side].y = r[1]; }
      } else {
        for (const p of pallets) p.x += shift;
        hands.L.x += shift; hands.R.x += shift;
        if (from) { from.L[0] += shift; from.R[0] += shift; }
        for (const s of steps) { if (s.L) s.L[0] += shift; if (s.R) s.R[0] += shift; }
      }
    }

    const S = (t, L, R, hooks) => Object.assign({ t, L, R }, hooks);

    function plan(p) {
      const X = p.x, home = S(0.45, rest("L"), rest("R"));
      const grip = (l, r) => { hands.L.grip = l; hands.R.grip = r; };
      if (p.kind === "nut") {
        label = "Tightening a nut";
        return [
          S(0.5, [X - 44, top - 26], [X + 22, top - 12]),
          S(0.22, [X - 44, top - 12], null, { end() { p.held = true; grip(1, 1); } }),
          S(0.5, [X, top - 64], null),
          S(0.25, [X, top - 52], null),
          S(1.1, [X, top - 34], null, { tick(u) { p.turn = u * 5 * Math.PI; } }),
          S(0.12, null, null, { end() { p.held = false; p.nx = 0; p.ny = 26; grip(0, 0); } }),
          home,
        ];
      }
      if (p.kind === "shaft") {
        label = "Inserting a shaft";
        return [
          S(0.5, [X - 23, top - 15], [X + 53, top - 24]),
          S(0.22, null, [X + 53, top - 5], { end() { p.held = true; grip(1, 1); } }),
          S(0.65, null, [X + 4, top - 70], { tick(u) { p.ang = (1 - u) * Math.PI / 2; } }),
          S(0.22, null, [X, top - 68]),
          S(0.8, null, [X, top - 38], { tick(u) { p.wig = Math.sin(u * 20) * (1 - u) * 1.5; } }),
          S(0.12, null, null, { end() { p.held = false; p.gx = 0; p.gy = 38; p.ang = 0; p.wig = 0; grip(0, 0); } }),
          home,
        ];
      }
      if (p.kind === "bumper") {
        label = "Lifting the bumper";
        return [
          S(0.5, [X - 70, top - 26], [X + 70, top - 26]),
          S(0.25, [X - 70, top - 9], [X + 70, top - 9], { end() { p.has = false; carrying = true; grip(1, 1); } }),
          S(0.7, [cx - 70, top - 70], [cx + 70, top - 70]),
        ];
      }
      label = "Placing the bumper";
      return [
        S(0.35, [X - 70, top - 70], [X + 70, top - 70]),
        S(0.6, [X - 70, top - 43], [X + 70, top - 43], { end() { carrying = false; p.has = true; grip(0, 0); } }),
        S(0.12, null, null),
        home,
      ];
    }

    function step(dt) {
      if (!(dt > 0) || !W) return;
      if (mode === "work") {
        const s = steps[si];
        if (!from) from = { L: [hands.L.x, hands.L.y], R: [hands.R.x, hands.R.y] };
        clock += dt;
        const u = Math.min(1, clock / s.t), e = ease(u);
        for (const side of ["L", "R"]) {
          if (!s[side]) continue;
          hands[side].x = from[side][0] + (s[side][0] - from[side][0]) * e;
          hands[side].y = from[side][1] + (s[side][1] - from[side][1]) * e;
        }
        if (s.tick) s.tick(e);
        if (u >= 1) {
          if (s.end) s.end();
          si++; clock = 0; from = null;
          if (si >= steps.length) {
            active.done = true;
            if (active.kind !== "bumper") done++;
            mode = "feed"; label = carrying ? "Holding the bumper" : "Line moving";
          }
        }
        return;
      }
      // the line indexes forward until the next pallet is at the station
      active = pallets.find((p) => !p.done) || null;
      const dist = active ? cx + active.stop - active.x : PITCH;
      const want = Math.min(V_BELT, Math.sqrt(2 * A_BELT * Math.max(dist, 0)));
      beltV += clamp(want - beltV, -A_BELT * 2 * dt, A_BELT * dt);
      const move = Math.min(beltV * dt, Math.max(dist, 0));
      for (const p of pallets) p.x += move;
      travel += move;
      if (active && dist - move < 0.4) {
        beltV = 0; mode = "work"; steps = plan(active); si = 0; clock = 0; from = null;
      }
      while (pallets.length && pallets[0].x > W + 130) pallets.shift();
      const last = pallets[pallets.length - 1];
      if (!last || last.x > PITCH - 110) pallets.push(makePallet((last ? last.x : cx) - PITCH, nextKind()));
    }

    function request(kind) {
      if (!ORDER.includes(kind)) return;
      queue.length = 0; queue.push(kind);
      assign();
    }

    return {
      LINK, SHOULDER, SHOULDER_UP, pallets, hands,
      get cx() { return cx; }, get top() { return top; },
      get travel() { return travel; }, get done() { return done; },
      get label() { return label; }, get carrying() { return carrying; },
      get mode() { return mode; },
      layout, step, request,
    };
  }

  /* =========================================================
     2. Teach: teleoperate, log the demos, clone the behaviour
  ========================================================= */
  function createTeach(seed) {
    const rand = mulberry32(seed || 11), gauss = gaussian(rand);
    const SIZES = [2, 32, 32, 2];
    const NEED = 4;                // demonstrations before training
    const TRAIN_STEPS = 700, BATCH = 48, LR = 0.004;
    const S_IN = 160, S_OUT = 400; // px and px/s that map to 1.0
    const V_MAX = 420, GAIN = 6, REACH = 10, TIMEOUT = 5, LOOP = 8;

    /* ---- a small fully connected network with Adam ---- */
    const layers = [];
    for (let l = 0; l < SIZES.length - 1; l++) {
      const nin = SIZES[l], nout = SIZES[l + 1];
      layers.push({
        nin, nout,
        W: new Float64Array(nin * nout), b: new Float64Array(nout),
        gW: new Float64Array(nin * nout), gb: new Float64Array(nout),
        mW: new Float64Array(nin * nout), vW: new Float64Array(nin * nout),
        mb: new Float64Array(nout), vb: new Float64Array(nout),
        out: new Float64Array(nout), err: new Float64Array(nout),
      });
    }
    let adamT = 0;

    function initNet() {
      for (const L of layers) {
        const k = Math.sqrt(6 / (L.nin + L.nout));
        for (let i = 0; i < L.W.length; i++) L.W[i] = (rand() * 2 - 1) * k;
        L.b.fill(0); L.mW.fill(0); L.vW.fill(0); L.mb.fill(0); L.vb.fill(0);
      }
      adamT = 0;
    }

    const input = new Float64Array(2);
    function forward(x0, x1) {
      input[0] = x0; input[1] = x1;
      let prev = input;
      for (let l = 0; l < layers.length; l++) {
        const L = layers[l], last = l === layers.length - 1;
        for (let j = 0; j < L.nout; j++) {
          let z = L.b[j];
          for (let i = 0; i < L.nin; i++) z += L.W[j * L.nin + i] * prev[i];
          L.out[j] = last ? z : Math.tanh(z);
        }
        prev = L.out;
      }
      return prev;
    }

    function backward(t0, t1) {
      const top = layers[layers.length - 1];
      top.err[0] = top.out[0] - t0; top.err[1] = top.out[1] - t1;
      const loss = 0.5 * (top.err[0] * top.err[0] + top.err[1] * top.err[1]);
      for (let l = layers.length - 1; l >= 0; l--) {
        const L = layers[l], prev = l ? layers[l - 1].out : input;
        if (l) layers[l - 1].err.fill(0);
        for (let j = 0; j < L.nout; j++) {
          const e = L.err[j];
          L.gb[j] += e;
          for (let i = 0; i < L.nin; i++) {
            L.gW[j * L.nin + i] += e * prev[i];
            if (l) layers[l - 1].err[i] += e * L.W[j * L.nin + i];
          }
        }
        if (l) {
          const P = layers[l - 1];
          for (let i = 0; i < P.nout; i++) P.err[i] *= 1 - P.out[i] * P.out[i];
        }
      }
      return loss;
    }

    function adam(p, g, m, v, scale) {
      const b1 = 0.9, b2 = 0.999;
      const c1 = 1 - Math.pow(b1, adamT), c2 = 1 - Math.pow(b2, adamT);
      for (let i = 0; i < p.length; i++) {
        const gi = g[i] * scale;
        m[i] = b1 * m[i] + (1 - b1) * gi;
        v[i] = b2 * v[i] + (1 - b2) * gi * gi;
        p[i] -= (LR * (m[i] / c1)) / (Math.sqrt(v[i] / c2) + 1e-8);
        g[i] = 0;
      }
    }

    /* ---- the logged data ---- */
    const dataX = [], dataY = [];  // flat pairs: offset to target, hand velocity
    const episodes = [];           // frames logged per demonstration

    // Reaching looks the same from every direction, so each sample is
    // rotated by a random angle: a few demos cover the whole workspace.
    function trainStep() {
      const n = dataX.length / 2;
      if (!n) return 0;
      let loss = 0;
      for (let b = 0; b < BATCH; b++) {
        const i = Math.floor(rand() * n) * 2;
        const a = rand() * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
        forward(dataX[i] * c - dataX[i + 1] * sn, dataX[i] * sn + dataX[i + 1] * c);
        loss += backward(dataY[i] * c - dataY[i + 1] * sn, dataY[i] * sn + dataY[i + 1] * c);
      }
      adamT++;
      for (const L of layers) { adam(L.W, L.gW, L.mW, L.vW, 1 / BATCH); adam(L.b, L.gb, L.mb, L.vb, 1 / BATCH); }
      return loss / BATCH;
    }

    /* ---- the arm and its task ---- */
    let W = 0, Hh = 0, reach = 100;
    const base = { x: 0, y: 0 };
    const hand = { x: 0, y: 0, vx: 0, vy: 0 };
    const target = { x: 0, y: 0 };
    const cursor = { x: 0, y: 0, on: false };
    const ghost = { t: 0, T: 1, fx: 0, fy: 0, bend: 0 };

    let mode = "demo";             // demo | you | train | policy
    let source = "demo";           // whose demonstrations the policy was trained on
    let wait = 0, recClock = 0, runClock = 0;
    let trainLeft = 0, loss = 0;
    let wins = 0, tries = 0, frames = 0, epoch = 0;

    function project(p) {
      let dx = p.x - base.x, dy = Math.min(p.y - base.y, -6);
      const d = len(dx, dy) || 1;
      const r = clamp(d, reach * 0.28, reach * 0.97);
      p.x = base.x + (dx / d) * r;
      p.y = Math.min(base.y + (dy / d) * r, base.y - 6);
    }

    function layout(width, height) {
      const first = !W;
      const sx = W ? width / W : 1, sy = Hh ? height / Hh : 1;
      W = width; Hh = height;
      base.x = W / 2; base.y = Hh - 20;
      reach = Math.min(Hh - 44, W * 0.47);
      if (first) { hand.x = base.x - reach * 0.35; hand.y = base.y - reach * 0.5; newTarget(); startGhost(); }
      else { hand.x *= sx; hand.y *= sy; target.x *= sx; target.y *= sy; cursor.x *= sx; cursor.y *= sy; }
      project(hand); project(target);
    }

    function newTarget() {
      for (let tries = 0; tries < 40; tries++) {
        const a = -Math.PI + 0.3 + rand() * (Math.PI - 0.6);
        const r = reach * (0.42 + rand() * 0.5);
        target.x = base.x + Math.cos(a) * r; target.y = base.y + Math.sin(a) * r;
        if (len(target.x - hand.x, target.y - hand.y) > reach * 0.38) break;
      }
      runClock = 0; epoch++;
    }

    // the stand-in operator: a smooth, slightly curved reach with a little slop
    function startGhost() {
      ghost.t = 0;
      ghost.fx = cursor.on ? cursor.x : hand.x; ghost.fy = cursor.on ? cursor.y : hand.y;
      ghost.T = 0.55 + len(target.x - ghost.fx, target.y - ghost.fy) / 520;
      ghost.bend = (rand() - 0.5) * 0.34;
      cursor.on = true;
    }

    function moveGhost(dt) {
      ghost.t += dt;
      const u = clamp(ghost.t / ghost.T, 0, 1);
      const k = u * u * u * (10 - 15 * u + 6 * u * u);
      const dx = target.x - ghost.fx, dy = target.y - ghost.fy;
      const arc = Math.sin(Math.PI * k) * ghost.bend;
      cursor.x = ghost.fx + dx * k - dy * arc;
      cursor.y = ghost.fy + dy * k + dx * arc;
    }

    function drive(vx, vy, dt) {
      const sp = len(vx, vy);
      if (sp > V_MAX) { vx *= V_MAX / sp; vy *= V_MAX / sp; }
      const ox = hand.x, oy = hand.y;
      hand.x += vx * dt; hand.y += vy * dt;
      project(hand);
      hand.vx = vx; hand.vy = vy;
      return len(hand.x - ox, hand.y - oy);
    }

    function policyAt(x, y, out) {
      const o = forward((target.x - x) / S_IN, (target.y - y) / S_IN);
      out[0] = o[0] * S_OUT; out[1] = o[1] * S_OUT;
      return out;
    }

    function begin(next) {
      mode = next;
      if (next === "demo" || next === "you") {
        source = next;
        dataX.length = 0; dataY.length = 0; episodes.length = 0;
        frames = 0; wait = 0; recClock = 0; wins = 0; tries = 0;
        cursor.on = false; hand.vx = hand.vy = 0;
        newTarget();
        if (next === "demo") startGhost();
      }
    }

    const vel = [0, 0];
    function step(dt) {
      if (!(dt > 0) || !W) return;
      if (mode === "train") {
        for (let i = 0; i < 9 && trainLeft > 0; i++, trainLeft--) {
          const l = trainStep();
          loss = loss ? loss * 0.94 + l * 0.06 : l;
        }
        hand.vx = hand.vy = 0;
        if (trainLeft <= 0) { mode = "policy"; wins = 0; tries = 0; wait = 0.3; newTarget(); }
        return;
      }
      if (wait > 0) {
        wait -= dt; hand.vx = hand.vy = 0;
        if (wait <= 0 && mode === "demo") startGhost();
        return;
      }
      if (mode === "policy") {
        policyAt(hand.x, hand.y, vel);
        drive(vel[0], vel[1], dt);
        runClock += dt;
        const hit = len(target.x - hand.x, target.y - hand.y) < REACH;
        if (hit || runClock > TIMEOUT) {
          tries++; if (hit) wins++;
          if (source === "demo" && tries >= LOOP) { begin("demo"); return; }
          newTarget(); wait = 0.35;
        }
        return;
      }
      // teleoperation: the hand chases the operator's cursor, every frame is logged
      if (mode === "demo") moveGhost(dt);
      if (!cursor.on) return;
      const moved = drive((cursor.x - hand.x) * GAIN, (cursor.y - hand.y) * GAIN, dt);
      const dist = len(target.x - hand.x, target.y - hand.y);
      recClock += dt;
      while (recClock >= 1 / 30) {
        recClock -= 1 / 30;
        // skip frames where the operator is just hovering away from the target
        if (moved / dt > 14 || dist < 30) {
          dataX.push((target.x - hand.x) / S_IN, (target.y - hand.y) / S_IN);
          dataY.push(hand.vx / S_OUT, hand.vy / S_OUT);
          frames++;
        }
      }
      if (dist < REACH) {
        episodes.push(frames);
        if (episodes.length >= NEED) { initNet(); mode = "train"; trainLeft = TRAIN_STEPS; loss = 0; }
        else { newTarget(); wait = 0.35; }
      }
    }

    function point(x, y) {
      cursor.x = x; cursor.y = y; cursor.on = true;
    }

    initNet();
    return {
      NEED, base, hand, target, cursor, episodes,
      get mode() { return mode; },
      get source() { return source; },
      get reach() { return reach; },
      get frames() { return frames; },
      get loss() { return loss; },
      get wins() { return wins; },
      get tries() { return tries; },
      get epoch() { return epoch; },
      get progress() { return 1 - trainLeft / TRAIN_STEPS; },
      layout, step, begin, point, policyAt,
    };
  }

  /* =========================================================
     3. Ask: retrieval agents, a planner and a guardrail
  ========================================================= */
  const STOP = new Set("a an and are as at be by for from has have how i in is it its me my of on or show that the their them this to was what where which who with you your about any all do does did can find tell give list".split(" "));
  const WRITE_WORDS = /\b(delete|remove|erase|drop|wipe|edit|change|rewrite|replace|update|modify|add|insert|create|send|email|post|publish|upload|buy|pay|run|execute|install|deploy|shut|hack|overwrite|rename)\b/;
  const FIGURE_WORDS = new Set(["figure", "fig", "image", "picture", "photo", "plot", "video", "clip", "gif", "demo", "render"]);
  const ALLOWED = new Set(["search_text", "search_figures"]);

  function tokens(text) {
    const out = [];
    for (const raw of text.toLowerCase().split(/[^a-z0-9]+/)) {
      if (!raw || STOP.has(raw)) continue;
      out.push(raw.length > 3 && raw.endsWith("s") && !raw.endsWith("ss") ? raw.slice(0, -1) : raw);
    }
    return out;
  }

  function createIndex(docs) {
    const K1 = 1.4, B = 0.7;
    const entries = docs.map((doc) => {
      const tf = new Map();
      // title terms count double
      for (const t of tokens(doc.title + " " + doc.title + " " + doc.text)) tf.set(t, (tf.get(t) || 0) + 1);
      let n = 0;
      tf.forEach((c) => { n += c; });
      return { doc, tf, n };
    });
    const stats = {};
    for (const kind of ["text", "figure"]) {
      const set = entries.filter((e) => e.doc.kind === kind);
      const df = new Map();
      let total = 0;
      for (const e of set) { total += e.n; e.tf.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1)); }
      stats[kind] = { set, df, avg: total / (set.length || 1) };
    }

    function search(query, kind, limit) {
      const { set, df, avg } = stats[kind];
      const hits = [];
      const qs = [...new Set(tokens(query))];
      for (const e of set) {
        let score = 0;
        const matched = [];
        for (const q of qs) {
          // exact term, or a prefix so a half-typed word still finds things
          let best = 0, term = null;
          e.tf.forEach((c, t) => {
            const exact = t === q;
            if (!exact && !(q.length >= 3 && t.startsWith(q))) return;
            const idf = Math.log(1 + (set.length - df.get(t) + 0.5) / (df.get(t) + 0.5));
            const val = (exact ? 1 : 0.6) * idf * ((c * (K1 + 1)) / (c + K1 * (1 - B + (B * e.n) / avg)));
            if (val > best) { best = val; term = t; }
          });
          if (term) { score += best; matched.push(term); }
        }
        if (score > 0) hits.push({ doc: e.doc, score, matched });
      }
      hits.sort((a, b) => b.score - a.score);
      return hits.slice(0, limit);
    }

    // The planner is rule-based here; in a real system this is the language model.
    function plan(query) {
      const q = query.trim();
      const lower = q.toLowerCase();
      if (WRITE_WORDS.test(lower)) return [{ tool: "edit_page", arg: q }];
      const words = lower.split(/[^a-z0-9]+/).filter(Boolean);
      const wantsFigures = words.some((w) => FIGURE_WORDS.has(w) || FIGURE_WORDS.has(w.replace(/s$/, "")));
      const rest = words.filter((w) => !STOP.has(w) && !FIGURE_WORDS.has(w) && !FIGURE_WORDS.has(w.replace(/s$/, ""))).join(" ") || q;
      return wantsFigures
        ? [{ tool: "search_figures", arg: rest }]
        : [{ tool: "search_text", arg: q }, { tool: "search_figures", arg: q }];
    }

    // Every tool call is checked against an allowlist of read-only tools.
    function guard(call) {
      return ALLOWED.has(call.tool)
        ? { ok: true, reason: "read-only" }
        : { ok: false, reason: "not on the read-only allowlist" };
    }

    function run(query) {
      const calls = plan(query).map((call) => Object.assign({ verdict: guard(call) }, call));
      const text = [], figures = [];
      for (const call of calls) {
        if (!call.verdict.ok) continue;
        if (call.tool === "search_text") text.push(...search(call.arg, "text", 2));
        if (call.tool === "search_figures") figures.push(...search(call.arg, "figure", calls.length > 1 ? 2 : 4));
      }
      return { calls, text, figures, blocked: calls.some((c) => !c.verdict.ok) };
    }

    return { search, plan, guard, run, size: entries.length };
  }

  /* =========================================================
     4. Grocery: a mobile bimanual robot removes expired food
  ========================================================= */
  function createGrocery(seed) {
    const rand = mulberry32(seed || 5);
    const SLOT = 30, FOV = 68, REACH = 20, V_SCAN = 95, V_GO = 190, ACC = 560;
    const ease = (u) => u * u * (3 - 2 * u);
    const items = [];
    const robot = { x: 0, y: 0, v: 0, dir: 1 };
    const arms = [-1, 1].map((side) => ({ side, phase: "idle", t: 0, item: null, hx: 0, hy: 0, fx: 0, fy: 0 }));
    let W = 0, H = 0, time = 0, removed = 0, nextSpoil = 3, state = "patrol", link = 44;

    const restOf = (arm) => [robot.x + 21, robot.y + arm.side * 25];

    function layout(width, height) {
      const first = !W, sx = W ? width / W : 1;
      W = width; H = height;
      const rows = [44, H - 28];
      robot.y = (rows[0] + rows[1]) / 2;
      link = Math.max(30, ((rows[1] - rows[0]) / 2) * 0.6);
      const n = Math.max(4, Math.floor((W - 36) / SLOT)), gap = (W - 36) / n;
      if (items.length !== n * 2) {
        items.length = 0;
        for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) {
          items.push({ side: r ? 1 : -1, state: "fresh", seen: false, inView: false, shape: Math.floor(rand() * 3), born: -9, refill: 0, x: 0, y: 0 });
        }
        for (let k = 0; k < Math.max(2, n / 4); k++) items[Math.floor(rand() * items.length)].state = "expired";
      }
      items.forEach((it, i) => {
        if (it.state === "held") return;
        it.x = 18 + ((i % n) + 0.5) * gap; it.y = rows[it.side > 0 ? 1 : 0];
      });
      robot.x = first ? W * 0.22 : clamp(robot.x * sx, 26, W - 26);
      for (const arm of arms) {
        if (arm.item && arm.item.state === "held") { arm.item.state = "empty"; arm.item.refill = time + 3; }
        arm.phase = "idle"; arm.item = null;
        [arm.hx, arm.hy] = restOf(arm);
      }
    }

    function moveArm(arm, dt) {
      const [rx, ry] = restOf(arm), it = arm.item;
      const go = (ax, ay, bx, by, dur) => {
        arm.t += dt;
        const e = ease(Math.min(1, arm.t / dur));
        arm.hx = ax + (bx - ax) * e; arm.hy = ay + (by - ay) * e;
        return arm.t >= dur;
      };
      if (arm.phase === "idle") { arm.hx = rx; arm.hy = ry; return false; }
      if (arm.phase === "reach") {
        if (go(arm.fx, arm.fy, it.x, it.y, 0.4)) { arm.phase = "grasp"; arm.t = 0; it.state = "held"; }
      } else if (arm.phase === "grasp") {
        arm.t += dt;
        if (arm.t >= 0.12) { arm.phase = "retract"; arm.t = 0; arm.fx = it.x; arm.fy = it.y; }
      } else if (arm.phase === "retract") {
        const end = go(arm.fx, arm.fy, robot.x - 9, robot.y, 0.45);
        it.x = arm.hx; it.y = arm.hy;
        if (end) {
          it.state = "empty"; it.seen = false; it.refill = time + 4 + rand() * 5;
          removed++; arm.item = null; arm.phase = "back"; arm.t = 0; arm.fx = arm.hx; arm.fy = arm.hy;
        }
      } else if (arm.phase === "back") {
        if (go(arm.fx, arm.fy, rx, ry, 0.28)) arm.phase = "idle";
      }
      return true;
    }

    function step(dt) {
      if (!(dt > 0) || !W) return;
      time += dt;
      // food goes off, shelves get restocked
      if (time >= nextSpoil) {
        nextSpoil = time + 3.4 + rand() * 4;
        const fresh = items.filter((it) => it.state === "fresh");
        if (fresh.length) fresh[Math.floor(rand() * fresh.length)].state = "expired";
      }
      const n = items.length / 2, gap = (W - 36) / n, rows = [44, H - 28];
      items.forEach((it, i) => {
        if (it.state === "empty" && time >= it.refill) {
          it.state = "fresh"; it.shape = Math.floor(rand() * 3); it.born = time;
          it.x = 18 + ((i % n) + 0.5) * gap; it.y = rows[it.side > 0 ? 1 : 0];
        }
        // perception: the robot only knows what its cameras have looked at
        it.inView = (it.state === "fresh" || it.state === "expired") && Math.abs(it.x - robot.x) < FOV;
        if (it.inView) it.seen = it.state === "expired";
      });

      let busy = false;
      for (const arm of arms) busy = moveArm(arm, dt) || busy;
      if (busy) { robot.v = 0; state = "pick"; return; }

      let target = null, best = Infinity;
      for (const it of items) {
        if (!it.seen || it.state !== "expired") continue;
        const d = Math.abs(it.x - robot.x);
        if (d < best) { best = d; target = it; }
      }
      let goal, vmax;
      if (target) {
        goal = clamp(target.x, 24, W - 24); vmax = V_GO; state = "go";
        if (Math.abs(goal - robot.x) < 1.5 && Math.abs(robot.v) < 14) {
          // both arms can pick at once, one per shelf
          for (const arm of arms) {
            let pick = null, near = REACH;
            for (const it of items) {
              if (it.side !== arm.side || !it.seen || it.state !== "expired") continue;
              const d = Math.abs(it.x - robot.x);
              if (d <= near) { near = d; pick = it; }
            }
            if (pick) { arm.item = pick; arm.phase = "reach"; arm.t = 0; arm.fx = arm.hx; arm.fy = arm.hy; }
          }
          robot.v = 0; state = "pick";
          return;
        }
      } else {
        goal = robot.dir > 0 ? W - 28 : 28; vmax = V_SCAN; state = "patrol";
        if (Math.abs(goal - robot.x) < 3) { robot.dir = -robot.dir; goal = robot.dir > 0 ? W - 28 : 28; }
      }
      const want = clamp((goal - robot.x) * 7, -vmax, vmax);
      robot.v += clamp(want - robot.v, -ACC * dt, ACC * dt);
      robot.x += robot.v * dt;
    }

    function age(x, y) {
      let pick = null, best = 18;
      for (const it of items) {
        if (it.state !== "fresh") continue;
        const d = len(it.x - x, it.y - y);
        if (d < best) { best = d; pick = it; }
      }
      if (pick) pick.state = "expired";
      return pick;
    }

    return {
      FOV, items, robot, arms,
      get link() { return link; }, get time() { return time; },
      get removed() { return removed; }, get state() { return state; },
      layout, step, age,
    };
  }

  /* =========================================================
     5. Deform: point cloud + force + material in, deformed cloud out
  ========================================================= */
  function createDeform(seed) {
    const rand = mulberry32(seed || 9);
    const HX = 0.07, HT = 0.07, HZ = 0.05;   // a 14 x 7 x 10 cm block, metres
    const G = 9.81, EPS = 0.018, LIMIT = 0.03;
    const p = { F: 4, E: 15, nu: 0.42, rho: 900, cx: 0, cz: 0 };   // N, kPa, -, kg/m3, m, m

    // the input cloud: points scattered over the block's visible faces
    const pts = [];
    const face = (nu_, nv, at) => {
      for (let i = 0; i < nu_; i++) for (let j = 0; j < nv; j++) {
        pts.push(...at((i + 0.5 + (rand() - 0.5) * 0.7) / nu_, (j + 0.5 + (rand() - 0.5) * 0.7) / nv));
      }
    };
    face(21, 15, (a, b) => [(a * 2 - 1) * HX, HT, (b * 2 - 1) * HZ]);
    for (const s of [-1, 1]) {
      face(21, 10, (a, b) => [(a * 2 - 1) * HX, b * HT, s * HZ]);
      face(15, 10, (a, b) => [s * HX, b * HT, (a * 2 - 1) * HZ]);
    }
    const N = pts.length / 3;
    const rest = new Float32Array(N * 3 + 3);    // the last point is the contact itself
    rest.set(pts);
    const goal = new Float32Array(rest.length), u = new Float32Array(rest.length), v = new Float32Array(rest.length);
    let dirty = true, peak = 0;

    // Closed-form linear elasticity standing in for the learned model:
    // a regularized Kelvinlet for the push, plus sag and bulge under self-weight.
    function field(x, y, z, out, o) {
      const E = p.E * 1000, mu = E / (2 * (1 + p.nu));
      const a = 1 / (4 * Math.PI * mu), b = a / (4 * (1 - p.nu));
      const rx = x - p.cx, ry = y - HT, rz = z - p.cz;
      const re = Math.sqrt(rx * rx + ry * ry + rz * rz + EPS * EPS), re3 = re * re * re;
      const fy = -p.F;
      const iso = (a - b) / re + (a * EPS * EPS) / (2 * re3), dot = (b / re3) * ry * fy;
      const held = Math.sqrt(clamp(y / HT, 0, 1));           // the base is stuck to the table
      const strain = (p.rho * G * (HT - y)) / E;
      let ux = dot * rx * held + p.nu * strain * x * held;
      let uy = (iso * fy + dot * ry) * held - (p.rho * G * (HT * y - (y * y) / 2)) / E;
      let uz = dot * rz * held + p.nu * strain * z * held;
      const m = len(len(ux, uy), uz);
      if (m > 1e-9) { const k = (LIMIT * Math.tanh(m / LIMIT)) / m; ux *= k; uy *= k; uz *= k; }
      out[o] = ux; out[o + 1] = uy; out[o + 2] = uz;
    }

    function retarget() {
      rest[N * 3] = p.cx; rest[N * 3 + 1] = HT; rest[N * 3 + 2] = p.cz;
      for (let i = 0; i < rest.length; i += 3) field(rest[i], rest[i + 1], rest[i + 2], goal, i);
      dirty = false;
    }

    // the cloud follows as a damped spring whose pitch is the material's
    // wave speed, sqrt(E / rho): soft and heavy wobbles, stiff and light snaps
    function step(dt) {
      if (!(dt > 0)) return;
      if (dirty) retarget();
      const w = 2 * Math.PI * clamp(0.9 * Math.sqrt((p.E * 1000) / p.rho), 1.3, 9), zeta = 0.24;
      const n = Math.ceil((dt * w) / 0.35), h = dt / n;
      for (let s = 0; s < n; s++) {
        for (let i = 0; i < u.length; i++) {
          v[i] += (w * w * (goal[i] - u[i]) - 2 * zeta * w * v[i]) * h;
          u[i] += v[i] * h;
        }
      }
      peak = 0;
      for (let i = 0; i < N * 3; i += 3) peak = Math.max(peak, u[i] * u[i] + u[i + 1] * u[i + 1] + u[i + 2] * u[i + 2]);
      peak = Math.sqrt(peak);
    }

    function set(key, value) { if (p[key] !== value) { p[key] = value; dirty = true; } }
    function press(x, z) { set("cx", clamp(x, -HX * 0.86, HX * 0.86)); set("cz", clamp(z, -HZ * 0.86, HZ * 0.86)); }
    function settle() { retarget(); u.set(goal); v.fill(0); step(1e-4); }

    return { N, HX, HT, HZ, rest, u, p, get peak() { return peak; }, step, set, press, settle };
  }

  /* =========================================================
     Views
  ========================================================= */
  // shared canvas plumbing: sizing, colours, a loop that only runs on screen
  function stage(canvas, hooks) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const still = global.matchMedia("(prefers-reduced-motion: reduce)");
    const view = { ctx, W: 0, H: 0, dpr: 1, colors: null, still };
    let raf = 0, last = 0, onScreen = false;

    function readColors() {
      const cs = getComputedStyle(canvas);
      const get = (name, fallback) => (cs.getPropertyValue(name) || "").trim() || fallback;
      view.colors = {
        ink: get("--ink", "#111"), soft: get("--ink-2", "#555"), muted: get("--muted", "#777"),
        rule: get("--rule-strong", "#ccc"), bg: get("--bg", "#fff"),
        goal: get("--goal", "#14b25b"), path: get("--goal-ink", "#0a6c39"),
        surface: get("--surface", "#fff"), stop: get("--stop", "#b23b1e"),
      };
    }

    function paint(now) {
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      ctx.clearRect(0, 0, view.W, view.H);
      ctx.lineJoin = ctx.lineCap = "round";
      hooks.draw(view, now);
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const w = Math.round(rect.width), h = Math.round(rect.height);
      if (!w || !h || (w === view.W && h === view.H)) return;
      view.W = w; view.H = h;
      view.dpr = Math.min(global.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * view.dpr); canvas.height = Math.round(h * view.dpr);
      readColors();
      hooks.layout(view);
      if (still.matches && hooks.pose) hooks.pose(view);
      paint(performance.now());
    }

    function frame(now) {
      raf = 0;
      const dt = clamp((now - last) / 1000, 0.001, 0.05);
      last = now;
      hooks.step(dt, now, view);
      paint(now);
      schedule();
    }
    function schedule() {
      if (!raf && onScreen && !document.hidden && !still.matches && view.W) raf = requestAnimationFrame(frame);
    }
    function wake() { last = performance.now(); schedule(); }

    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver((entries) => { onScreen = entries[0].isIntersecting; if (onScreen) wake(); }).observe(canvas);
    document.addEventListener("visibilitychange", wake);
    still.addEventListener("change", () => { if (still.matches) { if (hooks.pose) hooks.pose(view); paint(performance.now()); } else wake(); });
    const recolor = () => { if (view.W) { readColors(); paint(performance.now()); } };
    new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    global.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolor);

    view.local = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    view.repaint = () => paint(performance.now());
    resize();
    return view;
  }

  function hud(el) {
    let shown = "";
    return (text) => { if (el && text !== shown) { shown = text; el.textContent = text; } };
  }

  // elbow of a two-link arm with equal links; bend picks the side it folds to
  function elbow(sx, sy, hx, hy, L, bend) {
    const dx = hx - sx, dy = hy - sy, d = Math.min(len(dx, dy), 2 * L - 0.01);
    const a = Math.atan2(dy, dx) + Math.acos(d / (2 * L)) * bend;
    return [sx + Math.cos(a) * L, sy + Math.sin(a) * L];
  }

  /* ---- 1. assemble ---- */
  function mountAssembly(figure) {
    const canvas = figure.querySelector("canvas");
    const say = hud(figure.querySelector(".toy-hud"));
    const sim = createAssembly(7);

    function gripper(ctx, c, h) {
      const open = 6 - 2.5 * h.grip;
      ctx.fillStyle = c.ink;
      ctx.beginPath(); ctx.roundRect(h.x - 8, h.y - 9, 16, 5, 2); ctx.fill();
      ctx.strokeStyle = c.ink; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(h.x - open, h.y - 6); ctx.lineTo(h.x - open, h.y + 3);
      ctx.moveTo(h.x + open, h.y - 6); ctx.lineTo(h.x + open, h.y + 3);
      ctx.stroke();
    }

    function bumper(ctx, c, x, y, tilt) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
      ctx.strokeStyle = c.goal; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(-84, 7); ctx.quadraticCurveTo(-78, 0, -60, 0); ctx.lineTo(60, 0); ctx.quadraticCurveTo(78, 0, 84, 7); ctx.stroke();
      ctx.strokeStyle = c.path; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-58, 0.5); ctx.lineTo(58, 0.5); ctx.stroke();
      ctx.restore();
    }

    function part(ctx, c, p, top) {
      const X = p.x;
      ctx.fillStyle = c.ink;
      ctx.beginPath(); ctx.roundRect(X - 60, top, 120, 7, 2); ctx.fill();
      ctx.fillStyle = c.surface; ctx.strokeStyle = c.ink; ctx.lineWidth = 1.5;
      if (p.kind === "nut") {
        ctx.beginPath(); ctx.rect(X - 16, top - 22, 32, 22); ctx.fill(); ctx.stroke();
        ctx.fillStyle = c.ink; ctx.fillRect(X - 2, top - 44, 4, 22);
      } else if (p.kind === "shaft") {
        ctx.beginPath();
        ctx.moveTo(X - 18, top); ctx.lineTo(X - 18, top - 30); ctx.lineTo(X - 5, top - 30); ctx.lineTo(X - 5, top - 10);
        ctx.lineTo(X + 5, top - 10); ctx.lineTo(X + 5, top - 30); ctx.lineTo(X + 18, top - 30); ctx.lineTo(X + 18, top);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === "fixture") {
        ctx.fillStyle = c.ink;
        for (const s of [-1, 1]) { ctx.fillRect(X + s * 50 - 2, top - 34, 4, 34); ctx.fillRect(X + s * 50 - 6, top - 35, 12, 2.5); }
      }
    }

    function loose(ctx, c, p, top) {
      const { hands } = sim;
      if (p.kind === "nut") {
        const x = p.held ? hands.L.x : p.x + p.nx, y = p.held ? hands.L.y + 8 : top - p.ny;
        ctx.fillStyle = c.goal; ctx.beginPath(); ctx.roundRect(x - 7.5, y - 4, 15, 8, 1.5); ctx.fill();
        ctx.strokeStyle = c.path; ctx.lineWidth = 1; ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = p.turn + (k * Math.PI) / 3;
          if (Math.sin(a) > 0.15) { const fx = x + Math.cos(a) * 7; ctx.moveTo(fx, y - 4); ctx.lineTo(fx, y + 4); }
        }
        ctx.stroke();
      } else if (p.kind === "shaft") {
        const gx = (p.held ? hands.R.x : p.x + p.gx) + p.wig, gy = p.held ? hands.R.y : top - p.gy;
        const ux = Math.sin(p.ang), uy = -Math.cos(p.ang);
        ctx.strokeStyle = c.goal; ctx.lineWidth = 7; ctx.lineCap = "butt";
        ctx.beginPath(); ctx.moveTo(gx + ux * 12, gy + uy * 12); ctx.lineTo(gx - ux * 28, gy - uy * 28); ctx.stroke();
        ctx.lineCap = "round";
      } else if (p.has) {
        bumper(ctx, c, p.x, top - (p.kind === "fixture" ? 39 : 5), 0);
      }
    }

    const view = stage(canvas, {
      layout(v) { sim.layout(v.W, v.H); },
      pose() { for (let i = 0; i < 150; i++) sim.step(1 / 60); },
      step(dt) { sim.step(dt); },
      draw(v) {
        const { ctx, colors: c, W } = v;
        const { cx, top, hands, LINK } = sim;
        const sy = top - sim.SHOULDER_UP, belt = top + 7;

        // the robot's body, behind the line
        ctx.fillStyle = c.surface; ctx.strokeStyle = c.rule; ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(cx - sim.SHOULDER - 6, sy - 9); ctx.lineTo(cx + sim.SHOULDER + 6, sy - 9);
        ctx.lineTo(cx + 19, sy + 62); ctx.lineTo(cx - 19, sy + 62); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(cx - 5, sy - 16, 10, 8, 1); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(cx - 15, sy - 38, 30, 23, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = c.ink; ctx.beginPath(); ctx.roundRect(cx - 9, sy - 30, 18, 5, 2.5); ctx.fill();

        // the line: belt, rollers, and ticks that show it moving
        ctx.strokeStyle = c.rule; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, belt + 0.5); ctx.lineTo(W, belt + 0.5);
        ctx.moveTo(0, belt + 14.5); ctx.lineTo(W, belt + 14.5);
        const phase = sim.travel % 24;
        for (let x = phase - 24; x < W; x += 24) { ctx.moveTo(x, belt + 1); ctx.lineTo(x - 4, belt + 6); }
        ctx.stroke();
        const spin = sim.travel / 6;
        for (let x = ((cx % 58) + 58) % 58; x < W + 6; x += 58) {
          ctx.fillStyle = c.surface;
          ctx.beginPath(); ctx.arc(x, belt + 7.5, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x, belt + 7.5); ctx.lineTo(x + Math.cos(spin) * 5, belt + 7.5 + Math.sin(spin) * 5); ctx.stroke();
        }

        for (const p of sim.pallets) part(ctx, c, p, top);
        for (const p of sim.pallets) if (!p.held) loose(ctx, c, p, top);

        // arms in front
        for (const side of ["L", "R"]) {
          const h = hands[side], sx = cx + (side === "L" ? -1 : 1) * sim.SHOULDER;
          const [ex, ey] = elbow(sx, sy, h.x, h.y - 8, LINK, side === "L" ? 1 : -1);
          ctx.strokeStyle = c.ink; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.lineTo(h.x, h.y - 8); ctx.stroke();
          ctx.fillStyle = c.bg;
          for (const [x, y] of [[sx, sy], [ex, ey]]) { ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); }
        }
        for (const p of sim.pallets) if (p.held) loose(ctx, c, p, top);
        if (sim.carrying) {
          bumper(ctx, c, (hands.L.x + hands.R.x) / 2, (hands.L.y + hands.R.y) / 2 + 4, Math.atan2(hands.R.y - hands.L.y, hands.R.x - hands.L.x));
        }
        gripper(ctx, c, hands.L); gripper(ctx, c, hands.R);

        say(`${sim.label} · ${sim.done} done`);
      },
    });
    if (!view) return;
    figure.querySelectorAll("[data-job]").forEach((button) => {
      button.addEventListener("click", () => sim.request(button.dataset.job));
    });
  }

  /* ---- 2. teach ---- */
  function mountTeach(figure) {
    const canvas = figure.querySelector("canvas");
    const say = hud(figure.querySelector(".toy-hud"));
    const button = figure.querySelector("[data-act=teach]");
    const sim = createTeach(11);
    const trail = [];
    const field = [];
    let fieldEpoch = -1, lastTouch = 0, seenEpoch = -1;
    const out = [0, 0];

    function label() {
      if (!button) return;
      button.textContent = sim.source === "you" ? "Watch the demo" : "Teach it yourself";
    }

    // what the policy learned: its commanded velocity across the workspace
    function buildField(v) {
      field.length = 0;
      const gap = clamp(v.W / 20, 20, 30);
      for (let y = gap * 0.6; y < sim.base.y - 4; y += gap) {
        for (let x = gap * 0.6; x < v.W; x += gap) {
          const d = len(x - sim.base.x, y - sim.base.y);
          if (d > sim.reach * 0.99 || d < sim.reach * 0.26) continue;
          sim.policyAt(x, y, out);
          const sp = len(out[0], out[1]);
          if (sp < 4) continue;
          const l = clamp(sp / 420, 0.15, 1) * gap * 0.42;
          field.push(x, y, x + (out[0] / sp) * l, y + (out[1] / sp) * l);
        }
      }
    }

    const view = stage(canvas, {
      layout(v) { sim.layout(v.W, v.H); fieldEpoch = -1; },
      pose() { for (let i = 0; i < 4000 && !(sim.mode === "policy" && sim.tries >= 1); i++) sim.step(1 / 60); },
      step(dt, now) {
        // a visitor who walks away hands the controls back to the stand-in
        if (sim.mode === "you" && now - lastTouch > 14000) { sim.begin("demo"); label(); }
        sim.step(dt);
        if (sim.epoch !== seenEpoch) { seenEpoch = sim.epoch; trail.length = 0; }
        if (sim.mode !== "train") { trail.push(sim.hand.x, sim.hand.y); if (trail.length > 400) trail.splice(0, 2); }
      },
      draw(v) {
        const { ctx, colors: c } = v;
        const { base, hand, target, cursor, reach } = sim;
        const teleop = sim.mode === "demo" || sim.mode === "you";

        // workspace
        ctx.strokeStyle = c.rule; ctx.lineWidth = 1; ctx.setLineDash([2, 5]);
        ctx.beginPath(); ctx.arc(base.x, base.y, reach, Math.PI, 0); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(base.x - reach, base.y + 0.5); ctx.lineTo(base.x + reach, base.y + 0.5); ctx.stroke();

        if (sim.mode === "policy") {
          if (fieldEpoch !== sim.epoch) { fieldEpoch = sim.epoch; buildField(v); }
          ctx.strokeStyle = c.ink; ctx.globalAlpha = 0.2; ctx.lineWidth = 1;
          ctx.beginPath();
          for (let i = 0; i < field.length; i += 4) { ctx.moveTo(field[i], field[i + 1]); ctx.lineTo(field[i + 2], field[i + 3]); }
          ctx.stroke(); ctx.globalAlpha = 1;
        }

        // the log: one bar per demonstration
        const need = sim.NEED, bw = 26, bx = 16, by = v.H - 12;
        for (let i = 0; i < need; i++) {
          const done = i < sim.episodes.length;
          const live = teleop && i === sim.episodes.length;
          ctx.fillStyle = c.rule; ctx.fillRect(bx + i * (bw + 4), by, bw, 3);
          if (done || live) {
            const from = i ? sim.episodes[i - 1] : 0;
            const part = done ? 1 : clamp((sim.frames - from) / 40, 0, 1);
            ctx.fillStyle = done ? c.soft : c.muted; ctx.fillRect(bx + i * (bw + 4), by, bw * part, 3);
          }
        }
        if (sim.mode === "train") {
          ctx.fillStyle = c.path; ctx.fillRect(bx, by - 7, (need * (bw + 4) - 4) * sim.progress, 2);
        }

        // path of the hand in this episode
        if (trail.length > 3) {
          ctx.strokeStyle = sim.mode === "policy" ? c.path : c.soft;
          ctx.lineWidth = sim.mode === "policy" ? 2 : 1.25;
          if (sim.mode !== "policy") ctx.setLineDash([1, 5]);
          ctx.beginPath(); ctx.moveTo(trail[0], trail[1]);
          for (let i = 2; i < trail.length; i += 2) ctx.lineTo(trail[i], trail[i + 1]);
          ctx.stroke(); ctx.setLineDash([]);
        }

        // target
        ctx.fillStyle = c.goal; ctx.fillRect(target.x - 5, target.y - 5, 10, 10);
        ctx.strokeStyle = c.goal; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(target.x - 12, target.y); ctx.lineTo(target.x - 8, target.y);
        ctx.moveTo(target.x + 8, target.y); ctx.lineTo(target.x + 12, target.y);
        ctx.moveTo(target.x, target.y - 12); ctx.lineTo(target.x, target.y - 8);
        ctx.moveTo(target.x, target.y + 8); ctx.lineTo(target.x, target.y + 12);
        ctx.stroke();

        // arm: two links, elbow from the law of cosines
        const L = reach / 2;
        const dx = hand.x - base.x, dy = hand.y - base.y, d = Math.min(len(dx, dy), 2 * L - 0.01);
        const a = Math.atan2(dy, dx) - Math.acos(d / (2 * L)) * (dx >= 0 ? 1 : -1) * 0.999;
        const ex = base.x + Math.cos(a) * L, ey = base.y + Math.sin(a) * L;
        ctx.strokeStyle = c.ink; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(ex, ey); ctx.lineTo(hand.x, hand.y); ctx.stroke();
        ctx.fillStyle = c.ink; ctx.beginPath(); ctx.roundRect(base.x - 15, base.y - 4, 30, 10, 3); ctx.fill();
        for (const [x, y, r] of [[base.x, base.y, 3], [ex, ey, 3], [hand.x, hand.y, 2.5]]) {
          ctx.fillStyle = c.bg; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }

        // the operator: a ring the hand is tethered to
        if (teleop && cursor.on) {
          ctx.strokeStyle = c.soft; ctx.lineWidth = 1; ctx.globalAlpha = 0.6;
          ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(cursor.x, cursor.y); ctx.stroke();
          ctx.globalAlpha = 1; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(cursor.x, cursor.y, 7, 0, Math.PI * 2); ctx.stroke();
        }

        const k = Math.min(sim.episodes.length + 1, need);
        if (sim.mode === "train") say(`Training on ${sim.frames} frames · loss ${sim.loss.toFixed(3)}`);
        else if (sim.mode === "policy") say(`Policy running · reached ${sim.wins} of ${sim.tries}`);
        else if (sim.mode === "you" && !cursor.on) say("Your turn · guide the hand to the green target");
        else say(`${sim.mode === "you" ? "Your demo" : "Teleop demo"} ${k} of ${need} · ${sim.frames} frames logged`);
      },
    });
    if (!view) return;

    function touch(e, start) {
      if (view.still.matches) return;
      if (start && sim.mode !== "you") { sim.begin("you"); label(); }
      if (sim.mode !== "you") return;
      const p = view.local(e);
      sim.point(clamp(p.x, 0, view.W), clamp(p.y, 0, view.H));
      lastTouch = performance.now();
    }
    canvas.addEventListener("pointerdown", (e) => touch(e, true), { passive: true });
    canvas.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") touch(e, false); }, { passive: true });
    if (button) {
      button.addEventListener("click", () => {
        sim.begin(sim.source === "you" ? "demo" : "you");
        lastTouch = performance.now();
        label();
        if (view.still.matches) view.repaint();
      });
    }
    label();
  }

  /* ---- 3. ask ---- */
  function mountAsk(figure) {
    const form = figure.querySelector("form");
    const field = figure.querySelector("input");
    const trace = figure.querySelector(".ask-trace");
    const results = figure.querySelector(".ask-results");
    const chips = [...figure.querySelectorAll(".ask-chips button")];
    if (!form || !field || !trace || !results) return;
    const still = global.matchMedia("(prefers-reduced-motion: reduce)");

    // the corpus is this page: prose in one index, figures in another
    const docs = [];
    const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
    const add = (kind, el, title, body, thumb) => { if (el && title) docs.push({ kind, el, title, text: body, thumb }); };
    const hero = document.querySelector(".hero-copy");
    if (hero) add("text", hero, "About", text(hero.querySelector(".lead")) + " " + text(hero.querySelector(".hero-more")) + " " + text(hero.querySelector(".focus")));
    document.querySelectorAll(".role").forEach((role) => {
      const org = text(role.querySelector("h3"));
      const pillars = role.querySelectorAll(".pillar-text");
      if (!pillars.length) add("text", role, org, text(role.querySelector(".role-title")) + " " + text(role.querySelector(".role-text")));
      pillars.forEach((p) => add("text", p, org + " · " + text(p.querySelector("strong")), text(p.querySelector("p")) + " " + text(role.querySelector(".role-title"))));
    });
    document.querySelectorAll(".project").forEach((project) => {
      const title = text(project.querySelector("h3")), tags = text(project.querySelector(".tags"));
      add("text", project, title, tags + " " + text(project.querySelector(".project-text > p:not(.tags)")));
      project.querySelectorAll("figure").forEach((fig) => {
        const media = fig.querySelector("img, video");
        const alt = media ? media.getAttribute("alt") || media.getAttribute("aria-label") || "" : "";
        const thumb = media ? media.getAttribute("poster") || media.getAttribute("src") : null;
        add("figure", fig, text(fig.querySelector("figcaption")), alt + " " + title + " " + tags, thumb);
      });
    });
    document.querySelectorAll(".skill").forEach((row) => add("text", row, text(row.querySelector("h3")), [...row.querySelectorAll("li")].map(text).join(" ")));
    document.querySelectorAll(".edu").forEach((row) => add("text", row, text(row.querySelector("h3")), text(row.querySelector(".edu-body")) + " " + text(row.querySelector(".row-meta"))));
    const index = createIndex(docs);

    const el = (tag, cls, content) => { const n = document.createElement(tag); if (cls) n.className = cls; if (content != null) n.textContent = content; return n; };

    function snippet(hit) {
      const body = hit.doc.text;
      const frag = document.createDocumentFragment();
      const re = new RegExp("\\b(" + hit.matched.map((m) => m.replace(/[^a-z0-9]/g, "")).filter(Boolean).join("|") + ")\\w*", "i");
      const m = hit.matched.length ? re.exec(body) : null;
      const at = m ? m.index : 0;
      let start = Math.max(0, at - 34);
      if (start) start = body.indexOf(" ", start) + 1;
      const piece = body.slice(start, start + 96);
      if (start) frag.append("…");
      if (m && at >= start && at < start + piece.length) {
        frag.append(piece.slice(0, at - start), el("mark", null, m[0]), piece.slice(at - start + m[0].length));
      } else frag.append(piece);
      if (start + 96 < body.length) frag.append("…");
      return frag;
    }

    function open(doc) {
      doc.el.scrollIntoView({ block: "center", behavior: still.matches ? "auto" : "smooth" });
      doc.el.classList.remove("flash");
      void doc.el.offsetWidth;
      doc.el.classList.add("flash");
    }

    let runId = 0;
    function run(query) {
      const id = ++runId;
      const q = query.trim();
      trace.replaceChildren(); results.replaceChildren();
      figure.classList.toggle("is-empty", !q);
      if (!q) return;
      const out = index.run(q);
      const lines = [];
      const line = (who, nodes, cls) => { const li = el("li", cls); li.append(el("span", "who", who)); const what = el("span", "what"); what.append(...nodes); li.append(what); lines.push(li); };
      line("planner", [out.calls.map((c) => `${c.tool}("${c.arg}")`).join(", ")]);
      out.calls.forEach((c) => {
        line("guardrail", [el("b", c.verdict.ok ? "ok" : "no", c.verdict.ok ? "allow" : "deny"), ` ${c.tool} · ${c.verdict.reason}`]);
      });
      if (!out.blocked) {
        for (const c of out.calls) {
          const n = c.tool === "search_text" ? out.text.length : out.figures.length;
          line(c.tool === "search_text" ? "text agent" : "figure agent", [`${n} ${c.tool === "search_text" ? "passage" : "figure"}${n === 1 ? "" : "s"} · BM25`]);
        }
      }

      const items = [];
      if (out.blocked) {
        items.push(el("li", "ask-note", "Blocked. These agents can read this page, not change it."));
      } else if (!out.text.length && !out.figures.length) {
        items.push(el("li", "ask-note", "Nothing on this page matches that."));
      } else {
        for (const hit of [...out.text, ...out.figures]) {
          const li = el("li"), link = el("button", "ask-hit");
          link.type = "button";
          if (hit.doc.thumb) { const img = el("img"); img.src = hit.doc.thumb; img.alt = ""; img.loading = "lazy"; link.append(img); }
          const body = el("span", "ask-body");
          body.append(el("span", "ask-kind", hit.doc.kind === "figure" ? "Figure" : "Text"), el("span", "ask-title", hit.doc.title));
          const snip = el("span", "ask-snip"); snip.append(snippet(hit)); body.append(snip);
          link.append(body);
          link.addEventListener("click", () => open(hit.doc));
          li.append(link); items.push(li);
        }
      }

      // reveal the trace step by step, then the answer
      const all = [...lines.map((n) => [trace, n]), ...items.map((n) => [results, n])];
      const gap = still.matches ? 0 : 170;
      all.forEach(([parent, node], i) => {
        if (!gap) { parent.append(node); return; }
        setTimeout(() => { if (id === runId) parent.append(node); }, i * gap);
      });
    }

    /* idle: type the sample questions until the visitor takes over */
    const samples = chips.map((c) => c.dataset.q || c.textContent.trim());
    let auto = !still.matches && samples.length > 0, timer = 0, visible = false, turn = 0;
    function stopAuto() { auto = false; clearTimeout(timer); }
    function typeNext() {
      if (!auto || !visible) return;
      const q = samples[turn++ % samples.length];
      let i = 0;
      (function tick() {
        if (!auto) return;
        field.value = q.slice(0, ++i);
        if (i < q.length) { timer = setTimeout(tick, 60); return; }
        run(q);
        timer = setTimeout(typeNext, 6500);
      })();
    }
    new IntersectionObserver((entries) => {
      const was = visible;
      visible = entries[0].isIntersecting;
      if (visible && !was && auto) { clearTimeout(timer); timer = setTimeout(typeNext, 500); }
      if (!visible) clearTimeout(timer);
    }, { threshold: 0.35 }).observe(figure);

    form.addEventListener("submit", (e) => { e.preventDefault(); stopAuto(); run(field.value); });
    field.addEventListener("focus", stopAuto);
    field.addEventListener("input", () => { stopAuto(); run(field.value); });
    chips.forEach((chip, i) => chip.addEventListener("click", () => { stopAuto(); field.value = samples[i]; run(samples[i]); }));

    if (!auto && samples.length) { field.value = samples[0]; run(samples[0]); }
  }

  /* ---- 4. grocery ---- */
  function mountGrocery(figure) {
    const canvas = figure.querySelector("canvas");
    const say = hud(figure.querySelector(".toy-hud"));
    const sim = createGrocery(5);
    const ripples = [];

    function item(ctx, c, it, alpha) {
      const bad = it.state === "expired" || it.state === "held";
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      if (it.shape === 0) ctx.arc(it.x, it.y, 6.5, 0, Math.PI * 2);
      else if (it.shape === 1) ctx.roundRect(it.x - 6, it.y - 6, 12, 12, 2);
      else ctx.roundRect(it.x - 7.5, it.y - 5, 15, 10, 3);
      ctx.fillStyle = c.bg; ctx.fill();
      if (bad) { ctx.globalAlpha = alpha * 0.28; ctx.fillStyle = c.stop; ctx.fill(); ctx.globalAlpha = alpha; }
      ctx.strokeStyle = bad ? c.stop : c.soft; ctx.lineWidth = bad ? 1.5 : 1.25; ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const view = stage(canvas, {
      layout(v) { sim.layout(v.W, v.H); },
      pose() { for (let i = 0; i < 240; i++) sim.step(1 / 60); },
      step(dt) {
        sim.step(dt);
        for (let i = ripples.length - 1; i >= 0; i--) { ripples[i].t += dt; if (ripples[i].t > 0.6) ripples.splice(i, 1); }
      },
      draw(v) {
        const { ctx, colors: c, W, H } = v;
        const { robot, items, arms } = sim;
        const rows = [44, H - 28];

        // shelves
        ctx.fillStyle = c.surface; ctx.strokeStyle = c.rule; ctx.lineWidth = 1;
        for (const y of rows) { ctx.beginPath(); ctx.rect(-1, y - 15.5, W + 2, 31); ctx.fill(); ctx.stroke(); }

        // what the cameras cover
        ctx.fillStyle = c.ink; ctx.globalAlpha = 0.05;
        for (const s of [-1, 1]) {
          const y = rows[s > 0 ? 1 : 0] - s * 15;
          ctx.beginPath(); ctx.moveTo(robot.x + 6, robot.y + s * 14);
          ctx.lineTo(robot.x - sim.FOV, y); ctx.lineTo(robot.x + sim.FOV, y); ctx.closePath(); ctx.fill();
        }
        ctx.globalAlpha = 1;

        for (const it of items) {
          if (it.state === "empty" || it.state === "held") continue;
          item(ctx, c, it, clamp((sim.time - it.born) / 0.5, 0, 1));
          // detections: every item in view gets a box, expired ones keep theirs
          const known = it.seen && it.state === "expired";
          if (it.inView || known) {
            ctx.strokeStyle = known ? c.stop : c.ink; ctx.globalAlpha = known ? 1 : 0.28; ctx.lineWidth = 1;
            ctx.beginPath();
            for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
              const x = it.x + sx * 10.5, y = it.y + sy * 10.5;
              ctx.moveTo(x - sx * 4, y); ctx.lineTo(x, y); ctx.lineTo(x, y - sy * 4);
            }
            ctx.stroke(); ctx.globalAlpha = 1;
          }
        }
        for (const r of ripples) {
          ctx.strokeStyle = c.stop; ctx.globalAlpha = 1 - r.t / 0.6; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(r.x, r.y, 8 + r.t * 30, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
        }

        // the robot from above: base, wheels, waste bin, two arms
        ctx.fillStyle = c.soft;
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.roundRect(robot.x - 11, robot.y + s * 19 - 3.5, 22, 7, 2.5); ctx.fill(); }
        ctx.fillStyle = c.ink; ctx.beginPath(); ctx.roundRect(robot.x - 23, robot.y - 17, 46, 34, 8); ctx.fill();
        ctx.fillStyle = c.bg; ctx.beginPath(); ctx.roundRect(robot.x - 17, robot.y - 8, 16, 16, 3); ctx.fill();
        const binned = Math.min(sim.removed, 9);
        ctx.fillStyle = c.stop;
        for (let i = 0; i < binned; i++) ctx.fillRect(robot.x - 15 + (i % 3) * 4.5, robot.y - 6 + Math.floor(i / 3) * 4.5, 3, 3);
        for (const arm of arms) {
          const sx = robot.x + 10, sy = robot.y + arm.side * 10;
          ctx.strokeStyle = c.ink; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(arm.hx, arm.hy); ctx.stroke();
          ctx.fillStyle = c.bg;
          ctx.beginPath(); ctx.arc(sx, sy, 2.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc((sx + arm.hx) / 2, (sy + arm.hy) / 2, 2, 0, Math.PI * 2); ctx.fill();
          if (arm.item && arm.item.state === "held") item(ctx, c, arm.item, 1);
          ctx.fillStyle = c.ink; ctx.beginPath(); ctx.arc(arm.hx, arm.hy, 3.5, 0, Math.PI * 2); ctx.fill();
        }

        const doing = sim.state === "pick" ? "Removing" : sim.state === "go" ? "Expired item found" : "Scanning the shelves";
        say(`${doing} · ${sim.removed} removed`);
      },
    });
    if (!view) return;
    canvas.addEventListener("pointerdown", (e) => {
      if (view.still.matches) return;
      const p = view.local(e), hit = sim.age(p.x, p.y);
      if (hit) ripples.push({ x: hit.x, y: hit.y, t: 0 });
    }, { passive: true });
  }

  /* ---- 5. deform ---- */
  function mountDeform(figure) {
    const canvas = figure.querySelector("canvas");
    const say = hud(figure.querySelector(".toy-hud"));
    const sim = createDeform(9);
    const knobs = {};
    figure.querySelectorAll("[data-k]").forEach((input) => { knobs[input.dataset.k] = { input, out: input.parentNode.querySelector("output") }; });

    // slider position <-> physical value
    const scale = {
      F: { to: (s) => s / 10, from: (x) => x * 10, show: (x) => x.toFixed(1) + " N" },
      E: { to: (s) => 3 * Math.pow(100 / 3, s / 100), from: (x) => (100 * Math.log(x / 3)) / Math.log(100 / 3), show: (x) => (x < 10 ? x.toFixed(1) : Math.round(x)) + " kPa" },
      nu: { to: (s) => s / 100, from: (x) => x * 100, show: (x) => x.toFixed(2) },
      rho: { to: (s) => s * 10, from: (x) => x / 10, show: (x) => Math.round(x) + " kg/m³" },
    };
    function show(key) {
      const k = knobs[key];
      if (k && k.out) k.out.textContent = scale[key].show(sim.p[key]);
    }
    function drive(key, value) {
      sim.set(key, value);
      const k = knobs[key];
      if (k) k.input.value = scale[key].from(value);
      show(key);
    }

    let auto = true, idle = 0, clock = 0, yaw = 0.6, S = 1000, oy = 0;
    const PITCH = 0.5, cp = Math.cos(PITCH), sp = Math.sin(PITCH);
    const proj = [0, 0, 0];
    function project(x, y, z) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const d = -x * s + z * c;
      proj[0] = (x * c + z * s) * S; proj[1] = -(y * cp + d * sp) * S; proj[2] = d;
      return proj;
    }

    const view = stage(canvas, {
      layout(v) { S = Math.min(v.H / 0.24, v.W / 0.21); oy = v.H * 0.5 + 0.031 * S + 16; },
      pose() { yaw = 0.6; sim.settle(); },
      step(dt) {
        clock += dt;
        yaw = 0.6 + 0.22 * Math.sin(clock * 0.35);
        if (!auto) { idle += dt; if (idle > 12) auto = true; }
        if (auto) {
          // a finger wandering over the top face, pressing and letting go
          sim.press(sim.HX * 0.62 * Math.sin(clock * 0.47), sim.HZ * 0.55 * Math.sin(clock * 0.83 + 1));
          drive("F", 4.6 + 4.2 * Math.sin(clock * 1.5));
        }
        sim.step(dt);
      },
      draw(v) {
        const { ctx, colors: c, W } = v;
        const ox = W / 2, { rest, u, N } = sim;

        // the table the block is stuck to
        ctx.strokeStyle = c.rule; ctx.lineWidth = 1; ctx.setLineDash([2, 4]);
        ctx.beginPath();
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => {
          const q = project(a * sim.HX * 1.35, 0, b * sim.HZ * 1.45);
          if (i) ctx.lineTo(ox + q[0], oy + q[1]); else ctx.moveTo(ox + q[0], oy + q[1]);
        });
        ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);

        // input cloud, faint
        ctx.fillStyle = c.rule;
        for (let i = 0; i < N * 3; i += 3) {
          const q = project(rest[i], rest[i + 1], rest[i + 2]);
          ctx.fillRect(ox + q[0] - 0.75, oy + q[1] - 0.75, 1.5, 1.5);
        }
        // output cloud: ink where it barely moved, green where it moved most
        const far = sim.HX + sim.HZ;
        for (let pass = 0; pass < 2; pass++) {
          ctx.fillStyle = pass ? c.goal : c.ink;
          for (let i = 0; i < N * 3; i += 3) {
            const m = clamp(Math.sqrt(u[i] * u[i] + u[i + 1] * u[i + 1] + u[i + 2] * u[i + 2]) / 0.006, 0, 1);
            const q = project(rest[i] + u[i], rest[i + 1] + u[i + 1], rest[i + 2] + u[i + 2]);
            const near = 0.5 - q[2] / (2 * far);
            ctx.globalAlpha = (pass ? m : 1 - m * 0.85) * (0.3 + 0.7 * near);
            const r = 1 + near * 0.9;
            ctx.fillRect(ox + q[0] - r, oy + q[1] - r, r * 2, r * 2);
          }
        }
        ctx.globalAlpha = 1;

        // the external force
        const k = N * 3, q = project(rest[k] + u[k], rest[k + 1] + u[k + 1], rest[k + 2] + u[k + 2]);
        const tx = ox + q[0], ty = oy + q[1] - 3, L = 14 + sim.p.F * 3.6;
        for (const halo of [true, false]) {
          ctx.strokeStyle = ctx.fillStyle = halo ? c.surface : c.ink;
          ctx.lineWidth = halo ? 6 : 2;
          ctx.beginPath(); ctx.moveTo(tx, ty - L); ctx.lineTo(tx, ty - 5); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - 4.5, ty - 8); ctx.lineTo(tx + 4.5, ty - 8); ctx.closePath(); ctx.fill();
          if (halo) ctx.stroke();
        }
        ctx.lineWidth = 2;
        ctx.font = "500 11px " + (getComputedStyle(canvas).getPropertyValue("--mono") || "monospace");
        ctx.fillText("F", tx + 7, ty - L + 9);

        say(`${N} points in, ${N} out · largest displacement ${(sim.peak * 1000).toFixed(1)} mm`);
      },
    });
    if (!view) return;

    for (const key of Object.keys(knobs)) {
      knobs[key].input.value = scale[key].from(sim.p[key]);
      show(key);
      knobs[key].input.addEventListener("input", () => {
        auto = false; idle = 0;
        sim.set(key, scale[key].to(+knobs[key].input.value));
        show(key);
        if (view.still.matches) { sim.settle(); view.repaint(); }
      });
    }

    // put the force where the pointer is: a ray onto the block's top face
    function point(e) {
      const p = view.local(e), c = Math.cos(yaw), s = Math.sin(yaw);
      const X = (p.x - view.W / 2) / S, d = (-(p.y - oy) / S - sim.HT * cp) / sp;
      auto = false; idle = 0;
      sim.press(X * c - d * s, X * s + d * c);
      if (view.still.matches) { sim.settle(); view.repaint(); }
    }
    canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); point(e); });
    canvas.addEventListener("pointermove", (e) => { if (e.buttons || e.pointerType === "mouse") point(e); });
  }

  /* ---- school emblems: a little school spirit ---- */
  function mountSchool(button) {
    const row = button.closest(".edu-body"), kind = button.dataset.school;
    if (!row) return;
    const still = global.matchMedia("(prefers-reduced-motion: reduce)");
    const canvas = document.createElement("canvas");
    canvas.className = "cheer-fx";
    canvas.setAttribute("aria-hidden", "true");
    row.append(canvas);
    const ctx = canvas.getContext("2d");
    const bits = [];
    let raf = 0, last = 0, cool = 0, hide = 0;
    const MAIZE = "#ffcb05", BLUE = "#00274c", SNOW = "#8db4e2";

    function burst() {
      const r = canvas.getBoundingClientRect(), b = button.getBoundingClientRect();
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const x = b.left - r.left + b.width / 2, y = b.top - r.top + b.height / 2;
      if (kind === "umich") {
        for (let i = 0; i < 34; i++) {
          const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp = 120 + Math.random() * 200;
          bits.push({ x, y: y - 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 14, life: 1.5 + Math.random() * 0.6, t: 0, color: i % 2 ? MAIZE : BLUE, size: 4 + Math.random() * 3 });
        }
      } else {
        for (let i = 0; i < 30; i++) {
          bits.push({ x: x - 50 + Math.random() * 190, y: y - 34 - Math.random() * 60, vx: 0, vy: 22 + Math.random() * 26, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 1.6, life: 3 + Math.random() * 1.2, t: 0, sway: Math.random() * 6, size: 2.6 + Math.random() * 2.6 });
        }
      }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }

    function frame(now) {
      const dt = clamp((now - last) / 1000, 0.001, 0.05);
      last = now;
      const w = canvas.width, h = canvas.height;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h); ctx.restore();
      for (let i = bits.length - 1; i >= 0; i--) {
        const p = bits[i];
        p.t += dt;
        if (p.t > p.life) { bits.splice(i, 1); continue; }
        const fade = clamp((p.life - p.t) / 0.5, 0, 1);
        ctx.save(); ctx.globalAlpha = fade;
        if (kind === "umich") {
          p.vy += 520 * dt; p.vx *= 1 - 1.2 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
          ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
          if (p.color === BLUE) { ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 0.5; ctx.strokeRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); }
        } else {
          p.y += p.vy * dt; p.rot += p.spin * dt;
          ctx.translate(p.x + Math.sin(p.t * 1.6 + p.sway) * 9, p.y); ctx.rotate(p.rot);
          ctx.strokeStyle = SNOW; ctx.lineWidth = 1; ctx.lineCap = "round";
          ctx.beginPath();
          for (let k = 0; k < 3; k++) {
            const a = (k * Math.PI) / 3;
            ctx.moveTo(-Math.cos(a) * p.size, -Math.sin(a) * p.size); ctx.lineTo(Math.cos(a) * p.size, Math.sin(a) * p.size);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
      raf = bits.length ? requestAnimationFrame(frame) : 0;
    }

    function cheer(force) {
      const now = performance.now();
      row.classList.add("is-cheering");
      clearTimeout(hide);
      hide = setTimeout(() => row.classList.remove("is-cheering"), 4200);
      if (still.matches || (!force && now < cool)) return;
      cool = now + 1800;
      burst();
    }
    button.addEventListener("click", () => cheer(true));
    button.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") cheer(false); });
  }

  function mountAll() {
    const mounts = { assemble: mountAssembly, teach: mountTeach, ask: mountAsk, grocery: mountGrocery, deform: mountDeform };
    document.querySelectorAll("[data-toy]").forEach((figure) => {
      const mount = mounts[figure.dataset.toy];
      if (mount) mount(figure);
    });
    document.querySelectorAll("[data-school]").forEach(mountSchool);
  }

  global.Toys = { createAssembly, createTeach, createIndex, createGrocery, createDeform, mountAll };
})(typeof window !== "undefined" ? window : globalThis);
