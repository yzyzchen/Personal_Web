/* Fig. 1: a live MPPI planner.
   A unicycle robot samples K control sequences, rolls each one out, and
   follows their cost-weighted average. A coarse cost-to-go field (Dijkstra
   from the goal) keeps it out of local minima behind obstacles.
   Exposes window.Planner = { createSim, mount }. */
(function (global) {
  "use strict";

  const K = 56;        // rollouts per iteration
  const H = 26;        // horizon steps
  const DT = 0.05;     // seconds per horizon step
  const R = 6;         // robot radius, px
  const CELL = 12;     // cost-to-go grid spacing, px
  const MARGIN = 16;   // soft clearance around obstacles, px
  const W_MAX = 5;     // max turn rate, rad/s
  const GAP = 46;      // narrowest corridor left beside an obstacle, px
  const BIG = 1e6;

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

  function createSim(seed) {
    const rand = mulberry32(seed || 7);
    let spare = null;
    function gauss() {
      if (spare !== null) { const s = spare; spare = null; return s; }
      let u, v, s;
      do { u = rand() * 2 - 1; v = rand() * 2 - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
      const m = Math.sqrt((-2 * Math.log(s)) / s);
      spare = v * m;
      return u * m;
    }

    let W = 0, Hh = 0, vMax = 240;
    let obstacles = [];
    const extras = [], gone = new Set();           // added and removed by the visitor
    const robot = { x: 0, y: 0, th: 0, v: 0 };
    const goal = { x: 0, y: 0 };

    const U = new Float32Array(H * 2);             // nominal controls [v, w]
    const E = new Float32Array(K * H * 2);         // unit noise, smooth across frames
    const paths = new Float32Array(K * (H + 1) * 2);
    const lens = new Uint8Array(K);                // points drawn per rollout
    const hit = new Uint8Array(K);                 // rollout ran into something
    const costs = new Float32Array(K);
    const weights = new Float32Array(K);
    const plan = new Float32Array((H + 1) * 2);
    let planLen = 0;
    let shiftClock = 0;
    let arrived = false;
    let stallClock = 0, stallDist = 0;

    // cost-to-go grid
    let gw = 0, gh = 0, field = new Float64Array(0), blocked = new Uint8Array(0);
    let toll = new Float32Array(0);                // >1 near obstacles: prefer open space

    /* ---------- geometry ---------- */
    function obstacleDist(x, y, only) {
      let d = BIG;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        if (only && o !== only) continue;
        let di;
        if (o.kind === "circle") {
          di = len(x - o.x, y - o.y) - o.r;
        } else {
          const dx = x - o.x, dy = y - o.y;
          const px = Math.abs(dx * o.cos + dy * o.sin) - (o.hw - o.r);
          const py = Math.abs(-dx * o.sin + dy * o.cos) - (o.hh - o.r);
          di = len(px > 0 ? px : 0, py > 0 ? py : 0) + Math.min(Math.max(px, py), 0) - o.r;
        }
        if (di < d) d = di;
      }
      return d;
    }

    // distance to the nearest obstacle or wall (negative inside)
    function clearance(x, y) {
      const wall = Math.min(x, W - x, y, Hh - y);
      return Math.min(wall, obstacleDist(x, y));
    }

    function layout(width, height) {
      if (W && Hh) {
        const sx = width / W, sy = height / Hh;
        robot.x *= sx; robot.y *= sy;
        goal.x *= sx; goal.y *= sy;
      }
      W = width; Hh = height;
      vMax = clamp(W * 0.3, 190, 380);
      obstacles = [];
      const r0 = mulberry32(23);
      const n = clamp(Math.round(W / 230), 2, 8);
      const lanes = [0.3, 0.7, 0.44, 0.24, 0.72, 0.5, 0.28, 0.68];
      for (let i = 0; i < n; i++) {
        const x = W * (0.16 + (0.76 * (i + 0.5 + (r0() - 0.5) * 0.3)) / n);
        const lane = Hh * (lanes[i % lanes.length] + (r0() - 0.5) * 0.1);
        const s = clamp(Hh * (0.13 + r0() * 0.07), 22, 54);
        const pick = i % 3;
        const a = (r0() - 0.5) * 1.3;
        const hw = pick === 1 ? s * 1.5 : s * 0.62;
        const hh = pick === 1 ? s * 0.62 : s * 1.25;
        // keep a passable gap between every obstacle and both walls
        const reach = pick === 0 ? s : Math.abs(hw * Math.sin(a)) + Math.abs(hh * Math.cos(a));
        const y = clamp(lane, Math.min(reach + GAP, Hh / 2), Math.max(Hh - reach - GAP, Hh / 2));
        if (gone.has(i)) continue;
        if (pick === 0) obstacles.push({ id: i, kind: "circle", x, y, r: s });
        else obstacles.push({ id: i, kind: "box", x, y, hw, hh, r: Math.min(hw, hh) * 0.35, a, cos: Math.cos(a), sin: Math.sin(a) });
      }
      for (const e of extras) obstacles.push(Object.assign({}, e.shape, { extra: e, x: e.u * W, y: e.v * Hh }));
      survey();
      setGoal(goal.x || W * 0.92, goal.y || Hh * 0.42);
    }

    // rebuild the grid around the obstacles, and nudge the robot out of any it is in
    function survey() {
      gw = Math.ceil(W / CELL) + 1;
      gh = Math.ceil(Hh / CELL) + 1;
      field = new Float64Array(gw * gh);
      blocked = new Uint8Array(gw * gh);
      toll = new Float32Array(gw * gh);
      const tight = R + 3 + CELL / 2;
      for (let j = 0; j < gh; j++) {
        for (let i = 0; i < gw; i++) {
          const c = clearance(i * CELL, j * CELL);
          blocked[j * gw + i] = c < tight ? 1 : 0;
          toll[j * gw + i] = 1 + 1.2 * clamp(1 - (c - tight) / 34, 0, 1);
        }
      }
      if (clearance(robot.x, robot.y) < R + 2) {
        const p = freePoint(robot.x, robot.y);
        robot.x = p.x; robot.y = p.y; robot.v = 0;
        U.fill(0);
      }
      arrived = false;
    }

    /* ---------- the visitor's own changes to the course ---------- */
    function obstacleAt(x, y) {
      return obstacles.find((o) => obstacleDist(x, y, o) < 4) || null;
    }
    // false, and nothing changes, if it would shut the robot off from the goal
    function addObstacle(x, y) {
      const s = clamp(Hh * 0.1, 18, 40), a = (rand() - 0.5) * 1.6, wide = rand() < 0.5;
      const hw = wide ? s * 1.4 : s * 0.7, hh = wide ? s * 0.6 : s * 1.1;
      const shape = rand() < 0.45 ? { kind: "circle", r: s } : { kind: "box", hw, hh, r: Math.min(hw, hh) * 0.35, a, cos: Math.cos(a), sin: Math.sin(a) };
      const e = { u: x / W, v: y / Hh, shape }, was = { x: robot.x, y: robot.y }, aim = { x: goal.x, y: goal.y };
      extras.push(e);
      layout(W, Hh);
      if (toGo(robot.x, robot.y) < 2000) return true;
      extras.pop();
      robot.x = was.x; robot.y = was.y;
      goal.x = aim.x; goal.y = aim.y;
      layout(W, Hh);
      return false;
    }
    function removeObstacle(o) {
      if (o.extra) extras.splice(extras.indexOf(o.extra), 1); else gone.add(o.id);
      layout(W, Hh);
    }
    function resetObstacles() { extras.length = 0; gone.clear(); layout(W, Hh); }

    // nearest point with room for the robot, searching outward
    function freePoint(x, y) {
      const need = R + 5;
      x = clamp(x, need, W - need); y = clamp(y, need, Hh - need);
      if (clearance(x, y) >= need) return { x, y };
      for (let rad = 6; rad < Math.max(W, Hh); rad += 6) {
        const steps = Math.max(8, Math.round(rad / 3));
        let best = null, bestD = BIG;
        for (let s = 0; s < steps; s++) {
          const a = (s / steps) * Math.PI * 2;
          const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
          if (px < need || py < need || px > W - need || py > Hh - need) continue;
          if (clearance(px, py) >= need) {
            const d = len(px - x, py - y);
            if (d < bestD) { bestD = d; best = { x: px, y: py }; }
          }
        }
        if (best) return best;
      }
      return { x, y };
    }

    /* ---------- cost-to-go (Dijkstra on an 8-connected grid) ---------- */
    const heapIds = [], heapKeys = [];
    function heapPush(id, key) {
      let i = heapIds.length;
      heapIds.push(id); heapKeys.push(key);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapKeys[p] <= key) break;
        heapIds[i] = heapIds[p]; heapKeys[i] = heapKeys[p];
        i = p;
      }
      heapIds[i] = id; heapKeys[i] = key;
    }
    function heapPop() {
      const top = heapIds[0];
      const id = heapIds.pop(), key = heapKeys.pop();
      const n = heapIds.length;
      if (n > 0) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= n) break;
          if (c + 1 < n && heapKeys[c + 1] < heapKeys[c]) c++;
          if (heapKeys[c] >= key) break;
          heapIds[i] = heapIds[c]; heapKeys[i] = heapKeys[c];
          i = c;
        }
        heapIds[i] = id; heapKeys[i] = key;
      }
      return top;
    }

    function solveField() {
      field.fill(BIG);
      heapIds.length = 0; heapKeys.length = 0;
      // seed every free node close to the goal with its straight-line distance
      const ci = Math.round(goal.x / CELL), cj = Math.round(goal.y / CELL);
      for (let j = Math.max(0, cj - 3); j <= Math.min(gh - 1, cj + 3); j++) {
        for (let i = Math.max(0, ci - 3); i <= Math.min(gw - 1, ci + 3); i++) {
          const id = j * gw + i;
          const d = len(i * CELL - goal.x, j * CELL - goal.y);
          if (blocked[id] || d > CELL * 2.6) continue;
          field[id] = d;
          heapPush(id, d);
        }
      }
      const diag = CELL * Math.SQRT2;
      while (heapIds.length) {
        const key = heapKeys[0];
        const id = heapPop();
        if (key > field[id]) continue;
        const i = id % gw, j = (id - i) / gw;
        for (let dj = -1; dj <= 1; dj++) {
          const nj = j + dj;
          if (nj < 0 || nj >= gh) continue;
          for (let di = -1; di <= 1; di++) {
            if (!di && !dj) continue;
            const ni = i + di;
            if (ni < 0 || ni >= gw) continue;
            const nid = nj * gw + ni;
            if (blocked[nid]) continue;
            const nd = key + (di && dj ? diag : CELL) * 0.5 * (toll[id] + toll[nid]);
            if (nd < field[nid] - 1e-9) { field[nid] = nd; heapPush(nid, nd); }
          }
        }
      }
    }

    // distance to the goal along free space, bilinear over the grid
    function toGo(x, y) {
      const e = len(x - goal.x, y - goal.y);
      if (e < CELL * 2.5) return e;
      const fx = clamp(x / CELL, 0, gw - 1.001), fy = clamp(y / CELL, 0, gh - 1.001);
      const i = Math.floor(fx), j = Math.floor(fy);
      const tx = fx - i, ty = fy - j;
      const id = j * gw + i;
      let a = field[id], b = field[id + 1], c = field[id + gw], d = field[id + gw + 1];
      const lo = Math.min(a, b, c, d);
      if (lo >= BIG) return e + 2000;
      const cap = lo + CELL * 1.5;
      if (a > cap) a = cap;
      if (b > cap) b = cap;
      if (c > cap) c = cap;
      if (d > cap) d = cap;
      return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
    }

    function setGoal(x, y) {
      const p = freePoint(x, y);
      if (len(p.x - robot.x, p.y - robot.y) > 14) { arrived = false; stallClock = 0; }
      goal.x = p.x; goal.y = p.y;
      solveField();
    }

    function randomGoal() {
      for (let tries = 0; tries < 60; tries++) {
        const x = W * (0.05 + rand() * 0.9), y = Hh * (0.14 + rand() * 0.72);
        if (clearance(x, y) < R + 14) continue;
        if (Math.abs(x - robot.x) < W * 0.3) continue;
        setGoal(x, y);
        return;
      }
      setGoal(robot.x < W / 2 ? W * 0.92 : W * 0.08, Hh * 0.5);
    }

    /* ---------- MPPI ---------- */
    function refreshNoise(dt) {
      // Ornstein-Uhlenbeck in time so the fan sways instead of flickering,
      // and correlated along the horizon so each rollout is a smooth arc.
      const rho = Math.exp(-dt / 0.22), mix = Math.sqrt(1 - rho * rho);
      const beta = 0.78, bmix = Math.sqrt(1 - beta * beta);
      for (let k = 0; k < K; k++) {
        let pv = 0, pw = 0;
        const base = k * H * 2;
        for (let t = 0; t < H; t++) {
          const nv = t ? beta * pv + bmix * gauss() : gauss();
          const nw = t ? beta * pw + bmix * gauss() : gauss();
          pv = nv; pw = nw;
          E[base + t * 2] = rho * E[base + t * 2] + mix * nv;
          E[base + t * 2 + 1] = rho * E[base + t * 2 + 1] + mix * nw;
        }
      }
    }

    function rollout(k, sv, sw) {
      let x = robot.x, y = robot.y, th = robot.th;
      const pb = k * (H + 1) * 2, eb = k * H * 2;
      paths[pb] = x; paths[pb + 1] = y;
      let S = 0, n = 1, d = 0;
      hit[k] = 0;
      for (let t = 0; t < H; t++) {
        const v = clamp(U[t * 2] + E[eb + t * 2] * sv, 0, vMax);
        const w = clamp(U[t * 2 + 1] + E[eb + t * 2 + 1] * sw, -W_MAX, W_MAX);
        th += w * DT;
        x += v * Math.cos(th) * DT;
        y += v * Math.sin(th) * DT;
        paths[pb + n * 2] = x; paths[pb + n * 2 + 1] = y;
        n++;
        const c = clearance(x, y) - R;
        if (c < 0) { hit[k] = 1; lens[k] = n; return 120 * (H - t); }
        if (c < MARGIN) { const m = 1 - c / MARGIN; S += 30 * m * m; }
        d = toGo(x, y);
        S += d * DT + 0.02 * w * w;
      }
      lens[k] = n;
      return S + 2.2 * d;
    }

    function iterate(dt) {
      const near = clamp(len(goal.x - robot.x, goal.y - robot.y) / 90, 0.2, 1);
      const sv = vMax * 0.3 * near, sw = 1.9;
      refreshNoise(dt);
      let lo = Infinity, mean = 0, clear = 0;
      for (let k = 0; k < K; k++) {
        const S = rollout(k, sv, sw);
        costs[k] = S;
        if (hit[k]) continue;
        clear++;
        if (S < lo) lo = S;
        mean += S;
      }
      let sum = 0;
      if (clear) {
        // weigh only the rollouts that stayed clear
        const lambda = Math.max(1.5, 0.12 * (mean / clear - lo));
        for (let k = 0; k < K; k++) {
          weights[k] = hit[k] ? 0 : Math.exp(-(costs[k] - lo) / lambda);
          sum += weights[k];
        }
      } else {
        // boxed in: prefer whichever rollout lasted longest
        for (let k = 0; k < K; k++) if (costs[k] < lo) lo = costs[k];
        for (let k = 0; k < K; k++) { weights[k] = Math.exp(-(costs[k] - lo) / 60); sum += weights[k]; }
      }
      const gain = 0.4;
      for (let t = 0; t < H; t++) {
        let dv = 0, dw = 0;
        for (let k = 0; k < K; k++) {
          const wk = weights[k] / sum;
          dv += wk * E[(k * H + t) * 2];
          dw += wk * E[(k * H + t) * 2 + 1];
        }
        U[t * 2] = clamp(U[t * 2] + gain * dv * sv, 0, vMax);
        U[t * 2 + 1] = clamp(U[t * 2 + 1] + gain * dw * sw, -W_MAX, W_MAX);
      }
      // light smoothing along the horizon
      for (let t = 1; t < H - 1; t++) {
        U[t * 2 + 1] = 0.2 * U[(t - 1) * 2 + 1] + 0.6 * U[t * 2 + 1] + 0.2 * U[(t + 1) * 2 + 1];
      }
      let wmax = 0;
      for (let k = 0; k < K; k++) { weights[k] /= sum; if (weights[k] > wmax) wmax = weights[k]; }
      for (let k = 0; k < K; k++) weights[k] /= wmax;
    }

    function rollPlan() {
      let x = robot.x, y = robot.y, th = robot.th;
      plan[0] = x; plan[1] = y; planLen = 1;
      for (let t = 0; t < H; t++) {
        th += U[t * 2 + 1] * DT;
        x += U[t * 2] * Math.cos(th) * DT;
        y += U[t * 2] * Math.sin(th) * DT;
        if (clearance(x, y) < R) break;
        plan[planLen * 2] = x; plan[planLen * 2 + 1] = y;
        planLen++;
      }
    }

    function step(dt) {
      if (!(dt > 0)) return;
      const dist = len(goal.x - robot.x, goal.y - robot.y);
      stallClock += dt;
      if (Math.abs(dist - stallDist) > 3) { stallDist = dist; stallClock = 0; }
      if (arrived || dist < 7 || (dist < 30 && stallClock > 0.8)) {
        arrived = true;
        robot.v *= Math.exp(-dt / 0.05);
        U.fill(0);
        lens.fill(0);
        planLen = 0;
        return;
      }
      arrived = false;
      iterate(dt);
      // execute the first control
      const v = U[0], w = U[1];
      const th = robot.th + w * dt;
      const nx = robot.x + v * Math.cos(th) * dt, ny = robot.y + v * Math.sin(th) * dt;
      robot.th = th;
      if (clearance(nx, ny) >= R) { robot.x = nx; robot.y = ny; robot.v = v; }
      else { robot.v = 0; U[0] *= 0.5; }
      shiftClock += dt;
      while (shiftClock >= DT) {
        shiftClock -= DT;
        U.copyWithin(0, 2);
        U[(H - 1) * 2] *= 0.9;
        U[(H - 1) * 2 + 1] = 0;
      }
      rollPlan();
    }

    return {
      K, H, DT, R,
      robot, goal, paths, lens, weights, plan,
      get planLen() { return planLen; },
      get arrived() { return arrived; },
      get obstacles() { return obstacles; },
      layout, setGoal, randomGoal, step, clearance,
      obstacleAt, addObstacle, removeObstacle, resetObstacles,
      get changed() { return extras.length + gone.size > 0; },
      place(x, y, th) { const p = freePoint(x, y); robot.x = p.x; robot.y = p.y; robot.th = th || 0; robot.v = 0; U.fill(0); arrived = false; },
    };
  }

  /* ---------- canvas view ---------- */
  function mount(canvas, options) {
    const opts = options || {};
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const sim = createSim(5);
    const area = opts.pointerArea || canvas;
    const still = global.matchMedia("(prefers-reduced-motion: reduce)");

    let W = 0, Hh = 0, dpr = 1;
    let colors = null, hatch = null;
    let raf = 0, last = 0, onScreen = true;
    let lastInput = -1e9, goalSetAt = 0, arrivedAt = 0, pulseAt = -1e9;
    const TRAIL = 80;
    const trail = new Float32Array(TRAIL * 2);
    let trailLen = 0, trailHead = 0, trailTick = 0;

    function readColors() {
      const cs = getComputedStyle(canvas);
      const get = (name, fallback) => (cs.getPropertyValue(name) || fallback).trim() || fallback;
      colors = {
        ink: get("--ink", "#111"),
        soft: get("--ink-2", "#555"),
        rule: get("--rule-strong", "#ccc"),
        bg: get("--bg", "#fff"),
        goal: get("--goal", "#12b35a"),
        path: get("--goal-ink", "#0a6e3a"),
      };
      const p = document.createElement("canvas");
      p.width = p.height = 8 * dpr;
      const c = p.getContext("2d");
      c.scale(dpr, dpr);
      c.strokeStyle = colors.rule;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-2, 6); c.lineTo(6, -2);
      c.moveTo(2, 10); c.lineTo(10, 2);
      c.stroke();
      hatch = ctx.createPattern(p, "repeat");
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const w = Math.round(rect.width), h = Math.round(rect.height);
      if (!w || !h || (w === W && h === Hh)) return;
      const first = !W;
      W = w; Hh = h;
      dpr = Math.min(global.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(Hh * dpr);
      readColors();
      sim.layout(W, Hh);
      if (first) sim.place(W * 0.05, Hh * 0.55, 0);
      trailLen = 0;
      if (still.matches) poseStill();
      draw(performance.now());
    }

    // one frozen frame for reduced motion: part-way through a run
    function poseStill() {
      sim.place(W * 0.05, Hh * 0.55, 0);
      sim.setGoal(W * 0.93, Hh * 0.45);
      trailLen = 0; trailHead = 0;
      for (let i = 0; i < 70; i++) { sim.step(1 / 60); if (i % 2 === 0) pushTrail(); }
    }

    function pushTrail() {
      trail[trailHead * 2] = sim.robot.x;
      trail[trailHead * 2 + 1] = sim.robot.y;
      trailHead = (trailHead + 1) % TRAIL;
      if (trailLen < TRAIL) trailLen++;
    }

    function drawObstacles() {
      for (const o of sim.obstacles) {
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.beginPath();
        if (o.kind === "circle") ctx.arc(0, 0, o.r, 0, Math.PI * 2);
        else { ctx.rotate(o.a); ctx.roundRect(-o.hw, -o.hh, o.hw * 2, o.hh * 2, o.r); }
        ctx.fillStyle = colors.bg;
        ctx.fill();
        ctx.restore();
        // hatch in page space so every obstacle shares one grain
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.beginPath();
        if (o.kind === "circle") ctx.arc(0, 0, o.r, 0, Math.PI * 2);
        else { ctx.rotate(o.a); ctx.roundRect(-o.hw, -o.hh, o.hw * 2, o.hh * 2, o.r); }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = hatch;
        ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.beginPath();
        if (o.kind === "circle") ctx.arc(0, 0, o.r, 0, Math.PI * 2);
        else { ctx.rotate(o.a); ctx.roundRect(-o.hw, -o.hh, o.hw * 2, o.hh * 2, o.r); }
        ctx.strokeStyle = colors.soft;
        ctx.globalAlpha = 0.7;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
    }

    function draw(now) {
      if (!colors) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, Hh);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      drawObstacles();

      const r = sim.robot, g = sim.goal;
      const far = clamp(len(g.x - r.x, g.y - r.y) / 70, 0, 1);

      // where it has been
      if (trailLen > 1) {
        ctx.strokeStyle = colors.soft;
        ctx.lineWidth = 1.25;
        ctx.setLineDash([1, 5]);
        const start = (trailHead - trailLen + TRAIL) % TRAIL;
        const bands = 5, per = Math.ceil(trailLen / bands);
        for (let b = 0; b < bands; b++) {
          const from = b * per, to = Math.min(trailLen - 1, (b + 1) * per);
          if (from >= to) break;
          ctx.globalAlpha = 0.12 + 0.5 * ((b + 1) / bands);
          ctx.beginPath();
          for (let i = from; i <= to; i++) {
            const idx = ((start + i) % TRAIL) * 2;
            if (i === from) ctx.moveTo(trail[idx], trail[idx + 1]);
            else ctx.lineTo(trail[idx], trail[idx + 1]);
          }
          if (b === bands - 1) ctx.lineTo(r.x, r.y);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      // sampled rollouts, darker where the cost was lower
      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 1;
      const stride = (sim.H + 1) * 2;
      for (let k = 0; k < sim.K; k++) {
        const n = sim.lens[k];
        if (n < 2) continue;
        ctx.globalAlpha = (0.07 + 0.33 * Math.sqrt(sim.weights[k])) * far;
        ctx.beginPath();
        const b = k * stride;
        ctx.moveTo(sim.paths[b], sim.paths[b + 1]);
        for (let i = 1; i < n; i++) ctx.lineTo(sim.paths[b + i * 2], sim.paths[b + i * 2 + 1]);
        ctx.stroke();
      }

      // the plan it is following
      if (sim.planLen > 1) {
        ctx.globalAlpha = far;
        ctx.strokeStyle = colors.path;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sim.plan[0], sim.plan[1]);
        for (let i = 1; i < sim.planLen; i++) ctx.lineTo(sim.plan[i * 2], sim.plan[i * 2 + 1]);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // goal: the green target
      const since = (now - pulseAt) / 600;
      if (since >= 0 && since < 1) {
        ctx.globalAlpha = (1 - since) * 0.6;
        ctx.strokeStyle = colors.goal;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(g.x, g.y, 8 + since * 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = colors.goal;
      ctx.fillRect(g.x - 5, g.y - 5, 10, 10);
      ctx.strokeStyle = colors.goal;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(g.x - 12, g.y); ctx.lineTo(g.x - 8, g.y);
      ctx.moveTo(g.x + 8, g.y); ctx.lineTo(g.x + 12, g.y);
      ctx.moveTo(g.x, g.y - 12); ctx.lineTo(g.x, g.y - 8);
      ctx.moveTo(g.x, g.y + 8); ctx.lineTo(g.x, g.y + 12);
      ctx.stroke();

      // robot
      ctx.beginPath();
      ctx.arc(r.x, r.y, sim.R + 2.5, 0, Math.PI * 2);
      ctx.fillStyle = colors.bg;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r.x, r.y, sim.R, 0, Math.PI * 2);
      ctx.fillStyle = colors.ink;
      ctx.fill();
      ctx.strokeStyle = colors.bg;
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(r.x + Math.cos(r.th) * 1.5, r.y + Math.sin(r.th) * 1.5);
      ctx.lineTo(r.x + Math.cos(r.th) * (sim.R - 0.5), r.y + Math.sin(r.th) * (sim.R - 0.5));
      ctx.stroke();
    }

    function frame(now) {
      raf = 0;
      // the first frame's timestamp can precede the wake-up call
      const dt = clamp((now - last) / 1000, 0.001, 0.05);
      last = now;
      // with no visitor input, wander between goals so the figure stays alive
      if (now - lastInput > 4500) {
        if (sim.arrived && !arrivedAt) arrivedAt = now;
        if ((arrivedAt && now - arrivedAt > 1100) || now - goalSetAt > 9000) {
          sim.randomGoal();
          goalSetAt = now; arrivedAt = 0; pulseAt = now;
        }
      }
      if (!sim.arrived) arrivedAt = 0;
      sim.step(dt);
      if (!sim.arrived && ++trailTick % 2 === 0) pushTrail();
      draw(now);
      schedule();
    }

    function schedule() {
      if (!raf && onScreen && !document.hidden && !still.matches && W) {
        raf = requestAnimationFrame(frame);
      }
    }
    function wake() { last = performance.now(); schedule(); }

    function point(e, pulse) {
      if (still.matches || !W) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left, y = e.clientY - rect.top;
      sim.setGoal(clamp(x, 0, W), clamp(y, 0, Hh));
      lastInput = goalSetAt = performance.now();
      arrivedAt = 0;
      if (pulse) pulseAt = lastInput;
    }

    area.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") point(e, false); }, { passive: true });
    canvas.addEventListener("pointerdown", (e) => point(e, true), { passive: true });

    // right-click: rearrange the course (menu.js)
    canvas.addEventListener("menuitems", (e) => {
      const tr = (text) => (global.I18n ? global.I18n.t(text) : text);
      const rect = canvas.getBoundingClientRect(), x = e.detail.x - rect.left, y = e.detail.y - rect.top;
      const o = sim.obstacleAt(x, y), add = e.detail.add;
      const redraw = () => { trailLen = 0; draw(performance.now()); wake(); };
      e.detail.head = tr("Fig. 1") + " · MPPI";
      if (o) add(tr("Remove this obstacle"), () => { sim.removeObstacle(o); redraw(); });
      else {
        add(tr("Drop an obstacle here"), () => { const ok = sim.addObstacle(x, y); redraw(); if (!ok) return tr("That would wall the robot in"); }, "i-nut");
        add(tr("Put the robot here"), () => { sim.place(x, y, sim.robot.th); redraw(); }, "i-pin");
      }
      if (sim.changed) add(tr("Restore the course"), () => { sim.resetObstacles(); redraw(); }, "i-again");
    });

    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver((entries) => {
      onScreen = entries[0].isIntersecting;
      if (onScreen) wake();
    }).observe(canvas);
    document.addEventListener("visibilitychange", wake);
    still.addEventListener("change", () => { if (still.matches) { poseStill(); draw(performance.now()); } else wake(); });

    const recolor = () => { if (W) { readColors(); draw(performance.now()); } };
    new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-style", "data-mode"] });
    global.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolor);

    resize();
    goalSetAt = performance.now();
    wake();
    return sim;
  }

  global.Planner = { createSim, mount };
})(typeof window !== "undefined" ? window : globalThis);
