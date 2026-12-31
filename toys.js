/* Small live figures for the experience entries, scaled down until each
   fits in a figure:
     assemble  a bimanual robot doing assembly-line tasks (scripted motions)
     teleop    an operator drives that robot; drag an arm to drive it yourself
     ask       BM25 retrieval over this page, a planner and a tool guardrail
     grocery   a mobile bimanual robot finding and removing expired food
     deform    point cloud, force and material in, deformed cloud out
   plus a little school spirit on the education emblems.
   They illustrate the ideas only. Exposes window.Toys for testing. */
(function (global) {
  "use strict";

  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const len = (x, y) => Math.sqrt(x * x + y * y);
  // the string in the visitor's language (i18n.js)
  const tr = (text, ...args) => (global.I18n ? global.I18n.t(text, ...args) : text.replace(/\{(\d)\}/g, (m, i) => args[i]));

  function mulberry32(a) {
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* =========================================================
     1. Assemble: a bimanual robot on an assembly line
  ========================================================= */
  // geometry and belt shared by the two robots at the line, px and px/s
  const RIG = { LINK: 62, SHOULDER: 30, SHOULDER_UP: 112, PITCH: 236, V_BELT: 170, A_BELT: 520 };

  function makePallet(rand, x, kind) {
    const p = { x, kind, stop: (rand() - 0.5) * 22, done: false, held: false, on: false, ox: 0, oy: 0 };
    if (kind === "nut") Object.assign(p, { nx: -44, ny: 4, turn: 0 });
    if (kind === "shaft") Object.assign(p, { gx: 53, gy: 3.5, ang: Math.PI / 2, wig: 0 });
    if (kind === "bumper") p.has = true;
    if (kind === "fixture") p.has = false;
    return p;
  }

  function createAssembly(seed) {
    const rand = mulberry32(seed || 7);
    const { PITCH, V_BELT, A_BELT } = RIG;
    const ORDER = ["nut", "shaft", "bumper"];
    const ease = (u) => u * u * u * (10 - 15 * u + 6 * u * u);

    let W = 0, H = 0, cx = 0, top = 0;         // top: y of the pallet surface at the station
    const pallets = [], queue = [];
    const hands = { L: { x: 0, y: 0, grip: 0 }, R: { x: 0, y: 0, grip: 0 } };
    let steps = [], si = 0, clock = 0, from = null;
    let mode = "feed", beltV = 0, travel = 0, done = 0, cycle = 0;
    let label = "Line moving", carrying = false, active = null;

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
        if (kind !== p.kind) { const stop = p.stop; Object.assign(p, makePallet(rand, p.x, kind), { stop }); }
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
        for (let x = cx - 70; x > -PITCH; x -= PITCH) pallets.push(makePallet(rand, x, nextKind()));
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
      if (!last || last.x > PITCH - 110) pallets.push(makePallet(rand, (last ? last.x : cx) - PITCH, nextKind()));
    }

    function request(kind) {
      if (!ORDER.includes(kind)) return;
      queue.length = 0; queue.push(kind);
      assign();
    }

    return {
      pallets, hands,
      get cx() { return cx; }, get top() { return top; },
      get travel() { return travel; }, get done() { return done; },
      get label() { return label; }, get carrying() { return carrying; },
      get mode() { return mode; },
      layout, step, request,
    };
  }

  /* =========================================================
     2. Teleop: an operator drives the robot, or the visitor does
  ========================================================= */
  // Nothing here is played back: parts are gripped, threaded, inserted and
  // placed by where the hands are, so the operator can pick a task up from
  // whatever state the visitor leaves it in.
  function createTeleop(seed) {
    const rand = mulberry32(seed || 3);
    const { LINK, SHOULDER, SHOULDER_UP, PITCH } = RIG;
    const KINDS = ["nut", "shaft", "bumper"], SIDES = ["L", "R"];
    const FOLLOW = 13, SPEED = 640;       // how the robot tracks the command, 1/s and px/s
    const GRAB = 13, HALF = 70;           // grip radius; half the distance between bumper grips
    const MAGNET = 42;                    // the visitor's hand is drawn to a part from this far
    const HANDBACK = 1.8;                 // seconds until the operator takes over again

    let W = 0, H = 0, cx = 0, top = 0, sy = 0;
    const pallets = [];
    const hands = { L: { x: 0, y: 0, grip: 0 }, R: { x: 0, y: 0, grip: 0 } };
    const cmd = { L: { x: 0, y: 0 }, R: { x: 0, y: 0 } };   // where each hand is told to go
    const pull = { L: null, R: null };                      // the visitor's pointers
    const slip = { x: 0, y: 0 };                            // bumper offset left over from the grip
    let mode = "feed", active = null, beltV = 0, travel = 0, cycle = 0;
    let carrying = false, yours = false, touched = false, idle = 0, lead = "L";
    let steps = null, si = 0, clock = 0, from = null;
    let done = 0, mine = 0, cheer = 0, snap = 0, keep = false;

    const sign = (side) => (side === "L" ? -1 : 1);
    const rest = (side) => [cx + sign(side) * 46, top - 66];
    const key = (p) => (p.kind === "nut" ? "L" : p.kind === "shaft" ? "R" : null);   // null: both hands

    function nextKind() {
      const last = pallets[pallets.length - 1];
      return last && last.kind === "bumper" ? "fixture" : KINDS[cycle++ % KINDS.length];
    }

    function layout(width, height) {
      const old = cx, first = !W;
      W = width; H = height; top = H - 54; sy = top - SHOULDER_UP;
      // robot and operator side by side, centred as a pair
      sim.gap = clamp(W * 0.33, 122, 190);
      cx = W / 2 + (sim.gap - 54) / 2;
      if (first) {
        for (let x = cx - 70; x > -PITCH; x -= PITCH) pallets.push(makePallet(rand, x, nextKind()));
        for (const side of SIDES) { const r = rest(side); hands[side].x = cmd[side].x = r[0]; hands[side].y = cmd[side].y = r[1]; }
        return;
      }
      const shift = cx - old;
      for (const p of pallets) p.x += shift;
      for (const side of SIDES) { hands[side].x += shift; cmd[side].x += shift; }
      steps = null;
    }

    /* ---- the operator: a plan for whatever is left of the task ---- */
    function plan(p) {
      const X = p.x, S = (t, L, R) => ({ t, L, R }), out = [];
      if (p.kind === "nut") {
        if (!p.held) out.push(S(0.5, [X - 44, top - 30], [X + 22, top - 12]), S(0.35, [X - 44, top - 12], null), S(0.25));
        if (!p.on) out.push(S(0.55, [X, top - 68], [X + 22, top - 12]));
        out.push(S(1.2, [X, top - 28], null), S(0.4));
      } else if (p.kind === "shaft") {
        if (!p.held) out.push(S(0.5, [X - 23, top - 15], [X + 53, top - 26]), S(0.35, null, [X + 53, top - 5]), S(0.25));
        if (!p.on) out.push(S(0.75, [X - 23, top - 15], [X, top - 74]));
        out.push(S(1, null, [X, top - 32]), S(0.4));
      } else if (p.kind === "bumper") {
        if (!carrying) out.push(S(0.5, [X - HALF, top - 30], [X + HALF, top - 30]), S(0.35, [X - HALF, top - 9], [X + HALF, top - 9]), S(0.25));
        out.push(S(0.7, [X - HALF, top - 72], [X + HALF, top - 72]), S(0.3));
      } else {
        out.push(S(0.4, [X - HALF, top - 72], [X + HALF, top - 72]), S(0.7, [X - HALF, top - 38], [X + HALF, top - 38]), S(0.4));
      }
      return out;
    }

    function drift(side, x, y, dt) {
      const k = 1 - Math.exp(-6 * dt);
      cmd[side].x += (x - cmd[side].x) * k; cmd[side].y += (y - cmd[side].y) * k;
    }
    function idlePose(side, dt) {
      if (carrying) drift(side, cx + sign(side) * HALF, top - 72, dt);
      else { const r = rest(side); drift(side, r[0], r[1], dt); }
    }

    function operate(dt) {
      if (mode === "feed") { steps = null; for (const side of SIDES) idlePose(side, dt); return; }
      if (!steps || si >= steps.length) { steps = plan(active); si = 0; clock = 0; from = null; }
      const s = steps[si];
      if (!from) from = { L: [cmd.L.x, cmd.L.y], R: [cmd.R.x, cmd.R.y] };
      clock += dt;
      const u = Math.min(1, clock / s.t), e = u * u * u * (10 - 15 * u + 6 * u * u);
      for (const side of SIDES) {
        if (!s[side]) continue;
        cmd[side].x = from[side][0] + (s[side][0] - from[side][0]) * e;
        cmd[side].y = from[side][1] + (s[side][1] - from[side][1]) * e;
      }
      if (u >= 1) { si++; clock = 0; from = null; }
    }

    // The visitor moves one hand (or two, on a touch screen); the other one helps.
    function visit(dt) {
      const p = mode === "work" ? active : null;
      for (const side of SIDES) {
        if (pull[side]) { cmd[side].x = pull[side].x; cmd[side].y = pull[side].y; continue; }
        const other = side === "L" ? "R" : "L", o = cmd[other];
        if (carrying) {
          if (pull[other]) { cmd[side].x = o.x + sign(side) * 2 * HALF; cmd[side].y = o.y; }
        } else if (!p) idlePose(side, dt);
        else if (!key(p)) {
          if (pull[other]) { cmd[side].x = 2 * p.x - o.x; cmd[side].y = o.y; }
        } else if (side !== key(p)) {
          if (side === "R") drift(side, p.x + 22, top - 12, dt); else drift(side, p.x - 23, top - 15, dt);
        }
      }
    }

    /* ---- what the robot and the parts allow ---- */
    // a held part must clear the block: flat over it, sloping down beside it
    function over(x, X, near, far, high, low) {
      const d = Math.abs(x - X);
      return d <= near ? high : d >= far ? low : high + ((d - near) / (far - near)) * (low - high);
    }
    function ceiling(side, x) {
      const p = active;
      if (mode === "work" && p.held && !p.on && side === key(p)) {
        return p.kind === "nut" ? over(x, p.x, 24, 44, top - 54, top - 12) : over(x, p.x, 26, 53, top - 58, top - 5);
      }
      return top - 5;
    }
    function reachable(side, g) {
      const x0 = cx + sign(side) * SHOULDER, y0 = sy + 8;
      const dx = g.x - x0, dy = g.y - y0, d = len(dx, dy), r = clamp(d, 24, 2 * LINK - 2);
      if (d > 0 && r !== d) { g.x = x0 + (dx / d) * r; g.y = y0 + (dy / d) * r; }
    }

    // where a hand closes on the part that is waiting, if it still has to
    function gripAt(side) {
      const p = active;
      if (mode !== "work" || p.held || carrying) return null;
      if (p.kind === "nut" && side === "L") return [p.x - 44, top - 12];
      if (p.kind === "shaft" && side === "R") return [p.x + 53, top - 5];
      return p.kind === "bumper" ? [p.x + sign(side) * HALF, top - 9] : null;
    }
    // 0 at the edge of the magnet, 1 over its inner half
    const draw = (d) => { const u = clamp((1 - d / MAGNET) * 2, 0, 1); return u * u * (3 - 2 * u); };
    function magnet(side, g) {
      const q = gripAt(side), p = active;
      if (q) {
        const w = draw(len(g.x - q[0], g.y - q[1]));
        g.x += (q[0] - g.x) * w; g.y += (q[1] - g.y) * w;
      } else if (mode === "work" && p.held && !p.on && side === key(p) && g.y > top - 84) {
        g.x += (p.x - g.x) * draw(Math.abs(g.x - p.x) * 1.4);   // line up with the stud or the hole
      }
    }

    const goal = { L: { x: 0, y: 0 }, R: { x: 0, y: 0 } };
    function aim() {
      const p = active;
      if (carrying) {
        // one rigid part between two hands
        let x = (cmd.L.x + cmd.R.x) / 2, y = (cmd.L.y + cmd.R.y) / 2;
        x = clamp(x, cx - 36, cx + 36);
        y = clamp(y, top - 100, mode === "feed" ? top - 60 : top - 9);
        if (mode === "work" && p.kind === "fixture") {
          if (Math.abs(x - p.x) < (yours ? 22 : 12)) { if (y > top - 56) x = p.x; y = Math.min(y, top - 43); }
          else y = Math.min(y, top - 54);
        }
        for (const side of SIDES) { goal[side].x = x + sign(side) * HALF; goal[side].y = y; }
        return;
      }
      for (const side of SIDES) {
        const g = goal[side];
        g.x = cmd[side].x; g.y = Math.max(cmd[side].y, sy - 40);
        if (yours) magnet(side, g);
        if (mode === "feed") g.y = Math.min(g.y, top - 62);
        g.y = Math.min(g.y, ceiling(side, g.x));
        reachable(side, g);
        if (mode === "work" && p.on && side === key(p)) {
          g.x = p.x;
          g.y = p.kind === "nut" ? clamp(cmd[side].y, top - 52, top - 34) : clamp(cmd[side].y, top - 60, top - 38);
        }
      }
    }

    function track(dt) {
      const k = 1 - Math.exp(-FOLLOW * dt);
      for (const side of SIDES) {
        const h = hands[side], g = goal[side], p = active;
        let dx = (g.x - h.x) * k, dy = (g.y - h.y) * k;
        const d = len(dx, dy);
        if (d > SPEED * dt) { dx *= (SPEED * dt) / d; dy *= (SPEED * dt) / d; }
        // a thread and a tight hole both set their own pace
        if (mode === "work" && p.on && side === key(p)) { const v = (p.kind === "nut" ? 24 : 40) * dt; dy = clamp(dy, -v, v); }
        h.x += dx; h.y += dy;
        if (!carrying) h.y = Math.min(h.y, ceiling(side, h.x));
      }
    }

    /* ---- contact ---- */
    const near = (h, x, y) => len(h.x - x, h.y - y) < GRAB;
    function finish(p) {
      p.done = true; p.held = false; mode = "feed"; steps = null;
      if (p.kind === "bumper") return;          // half a task: the fixture comes next
      done++;
      if (touched) { mine++; cheer = 1.5; }
      touched = yours;
    }

    function contact(dt) {
      const p = active, k = Math.exp(-12 * dt);
      slip.x *= k; slip.y *= k;
      if (mode !== "work") return;
      p.ox *= k; p.oy *= k;
      const { L, R } = hands, X = p.x;
      if (p.kind === "nut") {
        if (!p.held) { if (near(L, X - 44, top - 12)) { p.held = true; snap = 1; p.ox = X - 44 - L.x; p.oy = top - 12 - L.y; } return; }
        if (!p.on) { if (Math.abs(L.x - X) < 9 && L.y > top - 57 && cmd.L.y > top - 56) p.on = true; return; }
        p.turn = clamp((L.y - (top - 52)) / 18, 0, 1) * 5 * Math.PI;
        if (cmd.L.y < top - 78 && L.y < top - 51) { p.on = false; return; }
        if (L.y > top - 34.8) { p.nx = 0; p.ny = 26; p.on = false; finish(p); }
      } else if (p.kind === "shaft") {
        if (!p.held) { if (near(R, X + 53, top - 5)) { p.held = true; snap = 1; p.ox = X + 53 - R.x; p.oy = top - 5 - R.y; } return; }
        // it swings upright as it leaves the pallet
        const q = p.on ? 1 : clamp((top - 5 - R.y) / 45, 0, 1);
        p.ang = (1 - q * q * (3 - 2 * q)) * Math.PI / 2;
        if (!p.on) { if (Math.abs(R.x - X) < 7 && R.y > top - 62 && cmd.R.y > top - 62) p.on = true; return; }
        p.wig = Math.sin(R.y * 0.9) * clamp((top - 38 - R.y) / 22, 0, 1) * 1.4;
        if (cmd.R.y < top - 86 && R.y < top - 59) { p.on = false; p.wig = 0; return; }
        if (R.y > top - 38.8) { Object.assign(p, { gx: 0, gy: 38, ang: 0, wig: 0, on: false }); finish(p); }
      } else if (p.kind === "bumper") {
        if (!carrying && near(L, X - HALF, top - 9) && near(R, X + HALF, top - 9)) {
          carrying = true; snap = 1; p.has = false;
          slip.x = X - (L.x + R.x) / 2; slip.y = top - 9 - (L.y + R.y) / 2;
        }
        if (carrying && (L.y + R.y) / 2 < top - 59) finish(p);
      } else if (carrying && (L.y + R.y) / 2 > top - 44.5 && Math.abs((L.x + R.x) / 2 - X) < 2) {
        carrying = false; p.has = true; finish(p);
      }
    }

    function feed(dt) {
      active = pallets.find((p) => !p.done) || null;
      // the line waits until both hands are clear of it
      const clear = Math.max(hands.L.y, hands.R.y) < top - 50;
      const dist = active ? cx + active.stop - active.x : PITCH;
      const want = clear ? Math.min(RIG.V_BELT, Math.sqrt(2 * RIG.A_BELT * Math.max(dist, 0))) : 0;
      beltV += clamp(want - beltV, -RIG.A_BELT * 2 * dt, RIG.A_BELT * dt);
      const move = Math.min(beltV * dt, Math.max(dist, 0));
      for (const p of pallets) p.x += move;
      travel += move;
      if (active && dist - move < 0.4) { beltV = 0; mode = "work"; steps = null; }
      while (pallets.length && pallets[0].x > W + 130) pallets.shift();
      const last = pallets[pallets.length - 1];
      if (!last || last.x > PITCH - 110) pallets.push(makePallet(rand, (last ? last.x : cx) - PITCH, nextKind()));
    }

    function step(dt) {
      if (!(dt > 0) || !W) return;
      cheer = Math.max(0, cheer - dt); snap = Math.max(0, snap - dt * 2.6);
      if (yours) {
        idle = pull.L || pull.R ? 0 : idle + dt;
        if (!keep && idle > HANDBACK) { yours = touched = false; steps = null; }
      }
      if (yours) visit(dt); else operate(dt);
      aim(); track(dt); contact(dt);
      if (mode === "feed") feed(dt);
      const p = active;
      for (const side of SIDES) {
        const h = hands[side];
        let on = carrying;
        if (mode === "work" && p.held) on = side === key(p) || near(h, p.x + (side === "R" ? 22 : -23), top - (side === "R" ? 12 : 15));
        h.grip += ((on ? 1 : 0) - h.grip) * (1 - Math.exp(-16 * dt));
      }
    }

    /* ---- the visitor ---- */
    function grab(side, x, y) { pull[side] = { x, y }; lead = side; yours = true; touched = true; idle = 0; steps = null; }
    function move(side, x, y) { if (pull[side]) { pull[side].x = x; pull[side].y = y; } }
    function release(side) {
      if (!pull[side]) return;
      pull[side] = null;
      // forget any command the arm could not follow
      for (const s of SIDES) if (!pull[s]) { cmd[s].x = hands[s].x; cmd[s].y = hands[s].y; }
    }

    // take the controls and keep them, or give them back
    function drive(on) {
      keep = on; idle = 0; steps = null;
      if (on) { yours = touched = true; return; }
      for (const side of SIDES) release(side);
      yours = touched = false;
    }

    // the next thing to do: which hand, where to, and in words
    function guide() {
      if (mode !== "work") return { text: carrying ? "hold it for the fixture" : "next part on its way" };
      const p = active, X = p.x;
      if (p.kind === "nut") {
        if (!p.held) return { side: "L", x: X - 44, y: top - 12, text: "drag the hand to the nut" };
        if (!p.on) return { side: "L", x: X, y: top - 58, text: "bring the nut over the stud" };
        return { side: "L", x: X, y: top - 34, text: "pull down to tighten" };
      }
      if (p.kind === "shaft") {
        if (!p.held) return { side: "R", x: X + 53, y: top - 5, text: "drag the hand to the shaft" };
        if (!p.on) return { side: "R", x: X, y: top - 62, text: "line it up with the hole" };
        return { side: "R", x: X, y: top - 38, text: "push it in" };
      }
      const s = sign(lead) * HALF;
      if (p.kind === "bumper") {
        if (!carrying) return { side: lead, x: X + s, y: top - 9, text: "drag a hand to the bumper" };
        return { side: lead, x: X + s, y: top - 66, text: "lift it" };
      }
      return { side: lead, x: X + s, y: top - 43, text: "lower it onto the posts" };
    }

    function label() {
      if (mode !== "work") return carrying ? "holding the bumper" : "line moving";
      return { nut: "tightening a nut", shaft: "inserting a shaft", bumper: "lifting the bumper", fixture: "placing the bumper" }[active.kind];
    }

    const sim = {
      pallets, hands, cmd, pull, slip, gap: 0,
      get cx() { return cx; }, get top() { return top; },
      get travel() { return travel; }, get done() { return done; }, get mine() { return mine; },
      get carrying() { return carrying; }, get mode() { return mode; }, get active() { return active; },
      get yours() { return yours; }, get keep() { return keep; }, get cheer() { return cheer; }, get snap() { return snap; },
      get label() { return label(); }, guide,
      MAGNET, gripAt, layout, step, grab, move, release, drive,
    };
    return sim;
  }

  /* =========================================================
     3. Ask: retrieval agents, a planner and a guardrail
  ========================================================= */
  const STOP = new Set("a an and are as at be by for from has have how i in is it its me my of on or show that the their them this to was what where which who with you your about any all do does did can find tell give list".split(" "));
  const WRITE_WORDS = /\b(delete|remove|erase|drop|wipe|edit|change|rewrite|replace|update|modify|add|insert|create|send|email|post|publish|upload|buy|pay|run|execute|install|deploy|shut|hack|overwrite|rename)\b/;
  const FIGURE_WORDS = new Set(["figure", "fig", "image", "picture", "photo", "plot", "video", "clip", "gif", "demo", "render"]);
  const CJK = /[\u4e00-\u9fff]/;
  const STOP_ZH = /有没有|有哪些|哪些|哪个|什么|关于|有关|给我|帮我|看看|查找|搜索|一下|页面|所有|这个|那个|[请的了吗呢是在有我你和与把用]/g;
  const WRITE_ZH = /删除|删掉|移除|清空|修改|编辑|更改|改成|改写|替换|更新|添加|新增|插入|创建|发送|发布|上传|购买|付款|执行|安装|关闭|重命名/;
  const FIGURE_ZH = /图片|照片|视频|动图|插图|演示|的图/g;
  const ALLOWED = new Set(["search_text", "search_figures"]);

  function tokens(text) {
    const out = [];
    for (const raw of text.toLowerCase().split(/[^a-z0-9]+/)) {
      if (!raw || STOP.has(raw)) continue;
      out.push(raw.length > 3 && raw.endsWith("s") && !raw.endsWith("ss") ? raw.slice(0, -1) : raw);
    }
    // Chinese has no spaces, so it is indexed by overlapping pairs of characters
    for (const run of text.replace(STOP_ZH, " ").split(/[^\u4e00-\u9fff]+/)) {
      if (run.length === 1) out.push(run);
      for (let i = 0; i + 1 < run.length; i++) out.push(run.slice(i, i + 2));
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
      if (WRITE_WORDS.test(lower) || WRITE_ZH.test(q)) return [{ tool: "edit_page", arg: q }];
      if (CJK.test(q)) {
        const topic = q.replace(FIGURE_ZH, " ").replace(STOP_ZH, " ").replace(/\s+/g, " ").trim() || q;
        if (q.search(FIGURE_ZH) >= 0) return [{ tool: "search_figures", arg: topic }];
        return [{ tool: "search_text", arg: q }, { tool: "search_figures", arg: q }];
      }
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
    new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-style", "data-mode"] });
    global.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolor);

    document.addEventListener("langchange", () => { if (view.W) paint(performance.now()); });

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

  function toSegment(p, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, u = clamp(((p.x - ax) * dx + (p.y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return len(p.x - ax - dx * u, p.y - ay - dy * u);
  }

  /* ---- the robot and its line, shared by assemble and teleop ---- */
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

  function loose(ctx, c, p, sim) {
    const { hands, top } = sim;
    if (p.kind === "nut") {
      const x = p.held ? hands.L.x + p.ox : p.x + p.nx, y = p.held ? hands.L.y + p.oy + 8 : top - p.ny;
      ctx.fillStyle = c.goal; ctx.beginPath(); ctx.roundRect(x - 7.5, y - 4, 15, 8, 1.5); ctx.fill();
      ctx.strokeStyle = c.path; ctx.lineWidth = 1; ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = p.turn + (k * Math.PI) / 3;
        if (Math.sin(a) > 0.15) { const fx = x + Math.cos(a) * 7; ctx.moveTo(fx, y - 4); ctx.lineTo(fx, y + 4); }
      }
      ctx.stroke();
    } else if (p.kind === "shaft") {
      const gx = (p.held ? hands.R.x + p.ox : p.x + p.gx) + p.wig, gy = p.held ? hands.R.y + p.oy : top - p.gy;
      const ux = Math.sin(p.ang), uy = -Math.cos(p.ang);
      ctx.strokeStyle = c.goal; ctx.lineWidth = 7; ctx.lineCap = "butt";
      ctx.beginPath(); ctx.moveTo(gx + ux * 12, gy + uy * 12); ctx.lineTo(gx - ux * 28, gy - uy * 28); ctx.stroke();
      ctx.lineCap = "round";
    } else if (p.has) {
      bumper(ctx, c, p.x, top - (p.kind === "fixture" ? 39 : 5), 0);
    }
  }

  function drawTorso(ctx, c, sim) {
    const { cx } = sim, sy = sim.top - RIG.SHOULDER_UP;
    // the robot's body, behind the line
    ctx.fillStyle = c.surface; ctx.strokeStyle = c.rule; ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(cx - RIG.SHOULDER - 6, sy - 9); ctx.lineTo(cx + RIG.SHOULDER + 6, sy - 9);
    ctx.lineTo(cx + 19, sy + 62); ctx.lineTo(cx - 19, sy + 62); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(cx - 5, sy - 16, 10, 8, 1); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(cx - 15, sy - 38, 30, 23, 7); ctx.fill(); ctx.stroke();
    // the head is a stereo camera; its lenses follow the lower hand, the one at work
    const { L, R } = sim.hands, h = L.y > R.y ? L : R, hy = sy - 27;
    const a = Math.atan2(h.y - hy, h.x - cx);
    ctx.fillStyle = c.goal; ctx.globalAlpha = 0.07;
    ctx.beginPath(); ctx.moveTo(cx - 8, hy + 6); ctx.lineTo(cx - 62, sim.top); ctx.lineTo(cx + 62, sim.top); ctx.lineTo(cx + 8, hy + 6); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = c.ink; ctx.beginPath(); ctx.roundRect(cx - 13, hy - 6.5, 26, 13, 6.5); ctx.fill();
    for (const s of [-1, 1]) {
      ctx.fillStyle = c.surface; ctx.beginPath(); ctx.arc(cx + s * 6, hy, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.goal; ctx.beginPath(); ctx.arc(cx + s * 6 + Math.cos(a) * 1.5, hy + Math.sin(a) * 1.5, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // from x0, which is left of 0 when a shared world is narrower than the figure
  function drawBelt(ctx, c, sim, W, x0 = 0) {
    const { cx } = sim, belt = sim.top + 7;
    // belt, rollers, and ticks that show it moving
    ctx.strokeStyle = c.rule; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, belt + 0.5); ctx.lineTo(W, belt + 0.5);
    ctx.moveTo(x0, belt + 14.5); ctx.lineTo(W, belt + 14.5);
    const phase = sim.travel % 24;
    for (let x = phase - 24 + Math.floor(x0 / 24) * 24; x < W; x += 24) { ctx.moveTo(x, belt + 1); ctx.lineTo(x - 4, belt + 6); }
    ctx.stroke();
    const spin = sim.travel / 6;
    for (let x = (((cx % 58) + 58) % 58) + Math.floor(x0 / 58) * 58; x < W + 6; x += 58) {
      ctx.fillStyle = c.surface;
      ctx.beginPath(); ctx.arc(x, belt + 7.5, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, belt + 7.5); ctx.lineTo(x + Math.cos(spin) * 5, belt + 7.5 + Math.sin(spin) * 5); ctx.stroke();
    }
  }

  // a camera hung from the ceiling, looking down at the station
  function drawCeilingCam(ctx, c, sim) {
    const x = sim.cx + 96, y = 34, tx = sim.cx, ty = sim.top - 14, a = Math.atan2(ty - y, tx - x);
    ctx.fillStyle = c.goal; ctx.globalAlpha = 0.09;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10); ctx.lineTo(sim.cx - 74, sim.top); ctx.lineTo(sim.cx + 66, sim.top); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = c.ink; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x - 9, 1); ctx.lineTo(x + 9, 1); ctx.moveTo(x, 1); ctx.lineTo(x, y - 4); ctx.stroke();
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = c.ink; ctx.beginPath(); ctx.roundRect(-10, -6, 18, 12, 3); ctx.fill();
    ctx.beginPath(); ctx.rect(7, -4, 5, 8); ctx.fill();
    ctx.fillStyle = c.goal; ctx.beginPath(); ctx.arc(-5, 0, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // a small camera on each wrist, looking past the fingers
  function drawWristCam(ctx, c, h, out) {
    const x = h.x + out * 13, y = h.y - 11;
    ctx.fillStyle = c.goal; ctx.globalAlpha = 0.16;
    ctx.beginPath(); ctx.moveTo(x, y + 5); ctx.lineTo(h.x - out * 15, h.y + 24); ctx.lineTo(h.x + out * 17, h.y + 24); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(x, y); ctx.rotate(out * 0.3);
    ctx.fillStyle = c.ink; ctx.strokeStyle = c.surface; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(-4.5, -6, 9, 10, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.goal; ctx.beginPath(); ctx.arc(0, 1, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // pallets, parts and the two arms
  function drawWork(ctx, c, sim) {
    const { cx, top, hands } = sim, sy = top - RIG.SHOULDER_UP;
    for (const p of sim.pallets) part(ctx, c, p, top);
    for (const p of sim.pallets) if (!p.held) loose(ctx, c, p, sim);

    // arms in front
    for (const side of ["L", "R"]) {
      const h = hands[side], sx = cx + (side === "L" ? -1 : 1) * RIG.SHOULDER;
      const [ex, ey] = elbow(sx, sy, h.x, h.y - 8, RIG.LINK, side === "L" ? 1 : -1);
      ctx.strokeStyle = c.ink; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.lineTo(h.x, h.y - 8); ctx.stroke();
      ctx.fillStyle = c.bg;
      for (const [x, y] of [[sx, sy], [ex, ey]]) { ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); }
    }
    for (const p of sim.pallets) if (p.held) loose(ctx, c, p, sim);
    if (sim.carrying) {
      const slip = sim.slip || { x: 0, y: 0 };
      bumper(ctx, c, (hands.L.x + hands.R.x) / 2 + slip.x, (hands.L.y + hands.R.y) / 2 + 4 + slip.y, Math.atan2(hands.R.y - hands.L.y, hands.R.x - hands.L.x));
    }
    drawWristCam(ctx, c, hands.L, -1); drawWristCam(ctx, c, hands.R, 1);
    gripper(ctx, c, hands.L); gripper(ctx, c, hands.R);
  }

  /* ---- 1. assemble ---- */
  function mountAssembly(figure) {
    const canvas = figure.querySelector("canvas");
    const say = hud(figure.querySelector(".toy-hud"));
    const sim = createAssembly(7);

    const view = stage(canvas, {
      layout(v) { sim.layout(v.W, v.H); },
      pose() { for (let i = 0; i < 150; i++) sim.step(1 / 60); },
      step(dt) { sim.step(dt); },
      draw(v) {
        const { ctx, colors: c, W } = v;
        drawCeilingCam(ctx, c, sim);
        drawTorso(ctx, c, sim);
        drawBelt(ctx, c, sim, W);
        drawWork(ctx, c, sim);
        say(tr("{0} · {1} done", tr(sim.label), sim.done));
      },
    });
    if (!view) return;
    figure.querySelectorAll("[data-job]").forEach((button) => {
      button.addEventListener("click", () => sim.request(button.dataset.job));
    });
    canvas.addEventListener("menuitems", (e) => {
      e.detail.head = "assemble.py";
      if (view.still.matches) return;
      for (const [job, label] of [["nut", "Tighten a nut next"], ["shaft", "Insert a shaft next"], ["bumper", "Pick up a bumper next"]]) {
        e.detail.add(tr(label), () => sim.request(job), "i-" + job);
      }
    });
  }

  /* ---- 2. teleop ---- */
  function mountTeleop(figure) {
    const canvas = figure.querySelector("canvas");
    const say = hud(figure.querySelector(".toy-hud"));
    const own = createTeleop(3);
    let sim = own;                      // or the robot everyone shares (together.js), run by a server
    let ox = 0, oy = 0;                 // where the shared robot's world sits in this canvas
    const SCALE = 0.58;                 // the operator stands behind the line
    const drags = new Map();            // pointerId -> { side, dx, dy }
    const person = { on: 1, look: 0, L: [0, 0], R: [0, 0] };
    const button = figure.querySelector("[data-act=drive]");
    let near = null, time = 0, at = null, lastMove = 0;   // at: the pointer, while the visitor has the controls

    const shoulder = (side) => [sim.cx + (side === "L" ? -1 : 1) * RIG.SHOULDER, sim.top - RIG.SHOULDER_UP];

    // where the operator's hands are: a scaled copy of the command, or at ease
    function posePerson(dt) {
      const k = 1 - Math.exp(-7 * dt), px = sim.cx - sim.gap, py = sim.top - 125;
      person.x = px; person.y = py;
      person.on += ((sim.yours ? 0 : 1) - person.on) * k;
      for (const side of ["L", "R"]) {
        const s = side === "L" ? -1 : 1, [sx, sy] = shoulder(side), c = sim.cmd[side];
        const bx = px + s * RIG.SHOULDER * SCALE;
        let x = bx + s * 7, y = py + 66;                      // arms down
        if (sim.cheer > 0) { x = bx + s * 58; y = py - 28 + Math.sin(time * 16 + s) * 4; }
        const o = sim.cheer > 0 ? 0 : person.on;
        x += (bx + (c.x - sx) * SCALE - x) * o; y += (py + (c.y - 8 - sy) * SCALE - y) * o;
        const h = person[side];
        if (!h[0]) { h[0] = x; h[1] = y; }
        const q = sim.yours || sim.cheer > 0 || person.on < 0.98 ? 1 - Math.exp(-14 * dt) : 1;
        h[0] += (x - h[0]) * q; h[1] += (y - h[1]) * q;
      }
      const g = sim.guide(), t = g.side ? sim.hands[g.side] : { x: sim.cx, y: sim.top - 60 };
      const a = Math.atan2(t.y - (py - 20), t.x - px);
      person.look += (a - person.look) * k;
    }

    function drawPerson(ctx, c) {
      const { x, y } = person, w = RIG.SHOULDER * SCALE, foot = sim.top + 4, hip = y + 62;
      // light face and dark hair in either theme, so the figure never inverts
      const night = parseInt(c.surface.slice(1, 3), 16) < 128, skin = night ? c.ink : c.surface, hair = night ? c.surface : c.ink;
      // legs and shoes
      ctx.strokeStyle = c.muted; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(x - 6, hip); ctx.lineTo(x - 7, foot - 4); ctx.moveTo(x + 6, hip); ctx.lineTo(x + 7, foot - 4); ctx.stroke();
      ctx.fillStyle = c.ink;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.roundRect(x + s * 8.5 - 6.5, foot - 6, 13, 6, 3); ctx.fill(); }
      // shirt
      ctx.fillStyle = c.soft;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 7); ctx.lineTo(x + 6, y - 7);
      ctx.quadraticCurveTo(x + w + 4, y - 6, x + w + 4, y + 6); ctx.lineTo(x + 12, y + 30); ctx.lineTo(x + 12, hip + 3);
      ctx.lineTo(x - 12, hip + 3); ctx.lineTo(x - 12, y + 30); ctx.lineTo(x - w - 4, y + 6);
      ctx.quadraticCurveTo(x - w - 4, y - 6, x - 6, y - 7); ctx.fill();
      // neck, face, hair
      const hy = y - 23, bob = Math.sin(time * 1.7) * 0.5;
      ctx.strokeStyle = c.soft; ctx.lineWidth = 1.25; ctx.fillStyle = skin;
      ctx.beginPath(); ctx.rect(x - 4, y - 14, 8, 9); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, hy + bob, 11, 12.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = hair;
      ctx.beginPath(); ctx.ellipse(x, hy + bob, 11.6, 13.1, 0, Math.PI * 0.97, Math.PI * 2.03);
      ctx.quadraticCurveTo(x + 7, hy + bob - 7, x - 2, hy + bob - 6); ctx.quadraticCurveTo(x - 9, hy + bob - 6, x - 11.6, hy + bob + 1); ctx.fill(); if (night) ctx.stroke();
      const ex = Math.cos(person.look) * 2.4, ey = Math.sin(person.look) * 1.4 + bob;
      if (time % 4.3 > 0.13) {
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(x + s * 4 + ex, hy + 1.5 + ey, 1.35, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.strokeStyle = hair; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(x + ex * 0.8, hy + 4.5 + bob, 3, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
      // arms: sleeve, forearm, and a controller in each hand
      for (const side of ["L", "R"]) {
        const s = side === "L" ? -1 : 1, bx = x + s * w, by = y + 1, [hx, hY] = person[side];
        const [jx, jy] = elbow(bx, by, hx, hY, RIG.LINK * SCALE, -s);
        ctx.strokeStyle = c.soft; ctx.lineWidth = 7.5;
        ctx.beginPath(); ctx.moveTo(jx, jy); ctx.lineTo(hx, hY); ctx.stroke();
        ctx.strokeStyle = skin; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(jx, jy); ctx.lineTo(hx, hY); ctx.stroke();
        ctx.strokeStyle = c.soft; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(jx, jy); ctx.stroke();
        ctx.strokeStyle = c.surface; ctx.lineWidth = 1; ctx.globalAlpha = 0.5;
        ctx.beginPath(); ctx.moveTo(bx - s * 5, by + 7); ctx.lineTo(bx - s * 4, by + 16); ctx.stroke(); ctx.globalAlpha = 1;
        ctx.fillStyle = skin; ctx.strokeStyle = c.soft; ctx.lineWidth = 1.25;
        ctx.beginPath(); ctx.arc(hx, hY, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = c.goal; ctx.beginPath(); ctx.roundRect(hx - 2, hY - 7, 4, 10, 2); ctx.fill();
      }
    }

    // the command on its way from the operator's hands to the robot's
    function drawLink(ctx, c) {
      if (person.on < 0.02) return;
      for (const side of ["L", "R"]) {
        const [ax, ay] = person[side], h = sim.hands[side], bx = h.x, by = h.y - 8;
        const mx = (ax + bx) / 2, my = Math.min(ay, by) - 26;
        ctx.globalAlpha = person.on * 0.8; ctx.strokeStyle = c.path; ctx.lineWidth = 1; ctx.setLineDash([2, 4]);
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = c.goal; ctx.globalAlpha = person.on;
        for (let i = 0; i < 2; i++) {
          const t = (time * 0.9 + i / 2 + (side === "R" ? 0.25 : 0)) % 1, r = 1 - t;
          ctx.beginPath();
          ctx.arc(r * r * ax + 2 * r * t * mx + t * t * bx, r * r * ay + 2 * r * t * my + t * t * by, 1.8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    // while the visitor drives: their pointer, and where the hand should go next
    function drawGuide(ctx, c) {
      if (!sim.yours && !near) return;
      const g = sim.guide();
      // the magnet around each grip point, stronger as the hand comes in
      for (const side of ["L", "R"]) {
        const q = sim.yours && sim.gripAt(side), h = sim.hands[side];
        if (!q) continue;
        const d = len(h.x - q[0], h.y - q[1]), inside = d < sim.MAGNET;
        ctx.fillStyle = ctx.strokeStyle = c.goal; ctx.lineWidth = 1;
        ctx.globalAlpha = inside ? 0.24 : 0.1; ctx.beginPath(); ctx.arc(q[0], q[1], sim.MAGNET, 0, Math.PI * 2); ctx.fill();
        if (inside) {
          ctx.globalAlpha = 0.9;
          for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(h.x + s * 6, h.y + 3); ctx.lineTo(q[0] + s * 6, q[1] + 4); ctx.stroke(); }
        }
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = c.path;
      if (sim.yours && g.side) {
        const h = sim.hands[g.side], r = 9 + Math.sin(time * 6) * 1.5;
        const d = len(g.x - h.x, g.y - h.y);
        ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(g.x, g.y, r, 0, Math.PI * 2); ctx.stroke();
        if (d > 24) {
          const ux = (g.x - h.x) / d, uy = (g.y - h.y) / d;
          ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
          ctx.beginPath(); ctx.moveTo(h.x + ux * 12, h.y + uy * 12); ctx.lineTo(g.x - ux * 12, g.y - uy * 12); ctx.stroke(); ctx.setLineDash([]);
        }
      }
      for (const side of ["L", "R"]) {
        const p = sim.pull[side], h = sim.hands[side];
        if (!p && near !== side && !(sim.yours && g.side === side)) continue;
        ctx.strokeStyle = c.ink; ctx.lineWidth = 1.25;
        ctx.beginPath(); ctx.arc(h.x, h.y - 3, 14, 0, Math.PI * 2); ctx.stroke();
        if (p && len(p.x - h.x, p.y - h.y) > 16) {
          ctx.globalAlpha = 0.5; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(h.x, h.y - 3); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.globalAlpha = 1;
        }
      }
    }

    // a ring that spreads from the gripper as it closes on a part
    function drawSnap(ctx, c) {
      if (!sim.snap || !sim.yours) return;
      ctx.strokeStyle = c.goal; ctx.lineWidth = 2.5; ctx.globalAlpha = sim.snap;
      const both = sim.carrying, side = both ? null : sim.guide().side;
      for (const s of ["L", "R"]) {
        if (!both && s !== side) continue;
        const h = sim.hands[s]; ctx.beginPath(); ctx.arc(h.x, h.y, 10 + (1 - sim.snap) * 26, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // with the controls taken, whichever hand the task needs follows the pointer
    function follow(now) {
      if (sim.shared) { sim.steer(at); return; }
      if (!sim.keep) return;
      if (now - lastMove > 12000 && !drags.size) { control(false); return; }
      if (!at || drags.size) return;
      const g = sim.guide(), want = g.side || (sim.pull.R ? "R" : "L"), other = want === "L" ? "R" : "L";
      if (sim.pull[other]) sim.release(other);
      if (sim.pull[want]) sim.move(want, at.x, at.y); else sim.grab(want, at.x, at.y);
    }
    function relabel() {
      if (!button) return;
      button.querySelector(".dyn").textContent = tr(own.keep ? "Hand back" : "Take over");
      button.setAttribute("aria-pressed", own.keep);
    }
    function control(on) {
      if (sim.shared) shared.onleave();
      at = null; lastMove = performance.now();
      sim.drive(on);
      canvas.style.cursor = "";
      canvas.classList.toggle("is-driving", on);
      relabel();
    }

    // hand the figure over to the shared robot, or back to its own (null)
    const shared = {
      onleave() {},
      swap(remote) {
        if (!view || (remote || own) === sim) return;
        if (own.keep) control(false);
        drags.forEach((d) => own.release(d.side)); drags.clear();
        sim = remote || own;
        at = null; near = null; lastMove = performance.now();
        canvas.style.cursor = "";
        canvas.classList.toggle("is-driving", !!remote);
        centre(view);
        person.L[0] = person.R[0] = 0; posePerson(1 / 60);
      },
    };
    function centre(v) { ox = sim.shared ? Math.round((v.W - sim.W) / 2) : 0; oy = sim.shared ? v.H - sim.H : 0; }
    const spot = (e) => { const p = view.local(e); return { x: p.x - ox, y: p.y - oy }; };

    const view = stage(canvas, {
      layout(v) { own.layout(v.W, v.H); centre(v); person.L[0] = person.R[0] = 0; posePerson(1 / 60); },
      pose() { for (let i = 0; i < 150; i++) { sim.step(1 / 60); posePerson(1 / 60); } },
      step(dt, now) { time += dt; follow(now); sim.step(dt); posePerson(dt); },
      draw(v) {
        const { ctx, colors: c, W } = v;
        ctx.translate(ox, oy);
        drawPerson(ctx, c);
        drawCeilingCam(ctx, c, sim);
        drawTorso(ctx, c, sim);
        drawBelt(ctx, c, sim, W - ox, -ox);
        drawLink(ctx, c);
        drawWork(ctx, c, sim);
        drawGuide(ctx, c);
        drawSnap(ctx, c);
        if (sim.shared) { sim.draw(ctx, W - ox); say(sim.say()); }
        else if (sim.cheer > 0 && sim.mode === "feed") say(tr("Logged! {0} of {1} demos are yours", sim.mine, sim.done));
        else if (sim.yours) say(tr("You drive · {0}", tr(sim.guide().text)));
        else say(tr("Operator · {0} · {1} logged", tr(sim.label), sim.done));
      },
    });
    if (!view) return;

    // the arm under the pointer: anywhere from shoulder to fingertips
    function pick(p, slack) {
      let best = null, bd = slack;
      for (const side of ["L", "R"]) {
        const h = sim.hands[side], [sx, sy] = shoulder(side);
        const [ex, ey] = elbow(sx, sy, h.x, h.y - 8, RIG.LINK, side === "L" ? 1 : -1);
        // the hand itself wins over a forearm that crosses it
        const d = Math.min(len(p.x - h.x, p.y - h.y) - 8, toSegment(p, ex, ey, h.x, h.y - 8), toSegment(p, sx, sy, ex, ey));
        if (d < bd) { bd = d; best = side; }
      }
      return best;
    }
    function hover(side) { near = side; canvas.style.cursor = drags.size ? "grabbing" : side ? "grab" : ""; }

    canvas.addEventListener("pointerdown", (e) => {
      if (view.still.matches || (e.pointerType === "mouse" && e.button)) return;
      const p = spot(e);
      lastMove = performance.now();
      if (sim.keep) {
        // a finger steers from where it lands, so it never hides the hand
        const s = sim.shared ? sim.mySide() : sim.guide().side || "L", h = sim.hands[s];
        if (e.pointerType !== "mouse") { at = { x: h.x, y: h.y, dx: h.x - p.x, dy: h.y - p.y }; canvas.setPointerCapture(e.pointerId); }
        return;
      }
      const side = pick(p, e.pointerType === "mouse" ? 16 : 26);
      if (!side || sim.pull[side]) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      const h = sim.hands[side];
      drags.set(e.pointerId, { side, dx: h.x - p.x, dy: h.y - p.y });
      sim.grab(side, h.x, h.y);
      hover(side);
    });
    canvas.addEventListener("pointermove", (e) => {
      const p = spot(e), d = drags.get(e.pointerId);
      lastMove = performance.now();
      if (sim.keep && !d) {
        if (e.pointerType === "mouse") at = p;
        else if (at) at = { x: p.x + at.dx, y: p.y + at.dy, dx: at.dx, dy: at.dy };
        return;
      }
      if (d) sim.move(d.side, p.x + d.dx, p.y + d.dy);
      else if (e.pointerType === "mouse" && !view.still.matches) hover(pick(p, 16));
    });
    const lift = () => { at = null; for (const s of ["L", "R"]) if (sim.pull[s]) sim.release(s); };
    const drop = (e) => {
      if (sim.keep && e.pointerType !== "mouse" && !drags.size) { lift(); return; }
      const d = drags.get(e.pointerId);
      if (!d) return;
      drags.delete(e.pointerId); sim.release(d.side); hover(null);
    };
    canvas.addEventListener("pointerup", drop);
    canvas.addEventListener("pointercancel", drop);
    canvas.addEventListener("pointerleave", () => { if (sim.keep && !drags.size) lift(); else if (!drags.size) hover(null); });
    if (button) button.addEventListener("click", () => { if (!view.still.matches) control(!own.keep); });
    document.addEventListener("langchange", relabel);
    relabel();
    canvas.addEventListener("menuitems", (e) => {
      e.detail.head = "teleop.py";
      if (!view.still.matches) e.detail.add(tr(own.keep ? "Hand back the controls" : "Take over the robot"), () => control(!own.keep), "i-pad");
    });
    // a finger on an arm drags it; anywhere else it still scrolls the page
    canvas.addEventListener("touchstart", (e) => {
      if (view.still.matches) return;
      if (sim.keep) { e.preventDefault(); return; }
      for (const t of e.changedTouches) if (pick(view.local(t), 26)) { e.preventDefault(); return; }
    }, { passive: false });
    global.Toys.teleop = shared;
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
    let docs = [], index = null;
    const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
    const add = (kind, el, title, body, thumb) => { if (el && title) docs.push({ kind, el, title, text: body, thumb }); };
    function build() {
      docs = [];
      const hero = document.querySelector(".hero-copy");
      if (hero) add("text", hero, tr("About"), text(hero.querySelector(".lead")) + " " + text(hero.querySelector(".hero-more")) + " " + text(hero.querySelector(".focus")));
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
      index = createIndex(docs);
    }
    build();

    const el = (tag, cls, content) => { const n = document.createElement(tag); if (cls) n.className = cls; if (content != null) n.textContent = content; return n; };

    function snippet(hit) {
      const body = hit.doc.text;
      const frag = document.createDocumentFragment();
      const re = new RegExp(hit.matched.map((m) => (CJK.test(m) ? m : "\\b" + m.replace(/[^a-z0-9]/g, "") + "\\w*")).join("|") || "$^", "i");
      const m = hit.matched.length ? re.exec(body) : null;
      const at = m ? m.index : 0;
      const wide = CJK.test(body);
      let start = Math.max(0, at - (wide ? 10 : 34));
      if (start && !wide) start = body.indexOf(" ", start) + 1;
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
      const line = (who, nodes, cls) => { const li = el("li", cls); li.append(el("span", "who", tr(who))); const what = el("span", "what"); what.append(...nodes); li.append(what); lines.push(li); };
      line("planner", [out.calls.map((c) => `${c.tool}("${c.arg}")`).join(", ")]);
      out.calls.forEach((c) => {
        line("guardrail", [el("b", c.verdict.ok ? "ok" : "no", tr(c.verdict.ok ? "allow" : "deny")), ` ${c.tool} · ${tr(c.verdict.reason)}`]);
      });
      if (!out.blocked) {
        for (const c of out.calls) {
          const n = c.tool === "search_text" ? out.text.length : out.figures.length;
          line(c.tool === "search_text" ? "text agent" : "figure agent", [c.tool === "search_text" ? (n === 1 ? tr("1 passage · BM25") : tr("{0} passages · BM25", n)) : (n === 1 ? tr("1 figure · BM25") : tr("{0} figures · BM25", n))]);
        }
      }

      const items = [];
      if (out.blocked) {
        items.push(el("li", "ask-note", tr("Blocked. These agents can read this page, not change it.")));
      } else if (!out.text.length && !out.figures.length) {
        items.push(el("li", "ask-note", tr("Nothing on this page matches that.")));
      } else {
        for (const hit of [...out.text, ...out.figures]) {
          const li = el("li"), link = el("button", "ask-hit");
          link.type = "button";
          if (hit.doc.thumb) { const img = el("img"); img.src = hit.doc.thumb; img.alt = ""; img.loading = "lazy"; link.append(img); }
          const body = el("span", "ask-body");
          body.append(el("span", "ask-kind", tr(hit.doc.kind === "figure" ? "Figure" : "Text")), el("span", "ask-title", hit.doc.title));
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
    const sample = (i) => text(chips[i % chips.length]);
    let auto = !still.matches && chips.length > 0, asked = 0, timer = 0, visible = false, turn = 0;
    function stopAuto() { auto = false; clearTimeout(timer); }
    function typeNext() {
      if (!auto || !visible) return;
      const q = sample(asked = turn++);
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
    chips.forEach((chip, i) => chip.addEventListener("click", () => { stopAuto(); asked = i; field.value = sample(i); run(field.value); }));

    if (!auto && chips.length) { field.value = sample(0); run(field.value); }
    document.addEventListener("langchange", () => {
      clearTimeout(timer);
      build();
      if (field.value) { field.value = sample(asked); run(field.value); }
      if (auto && visible) timer = setTimeout(typeNext, 6500);
    });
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
        say(tr("{0} · {1} removed", tr(doing), sim.removed));
      },
    });
    if (!view) return;
    canvas.addEventListener("pointerdown", (e) => {
      if (view.still.matches) return;
      const p = view.local(e), hit = sim.age(p.x, p.y);
      if (hit) ripples.push({ x: hit.x, y: hit.y, t: 0 });
    }, { passive: true });
    canvas.addEventListener("menuitems", (e) => {
      e.detail.head = "grocery.py";
      if (view.still.matches) return;
      const r = canvas.getBoundingClientRect(), x = e.detail.x - r.left, y = e.detail.y - r.top;
      const fresh = sim.items.filter((it) => it.state === "fresh"), near = fresh.filter((it) => len(it.x - x, it.y - y) < 80);
      const rot = (it) => { if (sim.age(it.x, it.y)) ripples.push({ x: it.x, y: it.y, t: 0 }); };
      if (near.length) e.detail.add(tr("Spoil everything around here"), () => near.forEach(rot), "i-spoil");
      e.detail.add(tr("Power cut: spoil half the store"), () => fresh.filter(() => Math.random() < 0.5).forEach(rot), "i-spoil");
    });
    const spoil = figure.querySelector("[data-act=spoil]");
    if (spoil) spoil.addEventListener("click", () => {
      if (view.still.matches) return;
      // something fresh, close enough that the robot turns up soon
      const fresh = sim.items.filter((it) => it.state === "fresh").sort((a, b) => Math.abs(a.x - sim.robot.x) - Math.abs(b.x - sim.robot.x));
      const it = fresh[Math.floor(Math.random() * Math.min(8, fresh.length))];
      if (it && sim.age(it.x, it.y)) ripples.push({ x: it.x, y: it.y, t: 0 });
    });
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

    let auto = true, idle = 0, clock = 0, poke = 0, yaw = 0.6, S = 1000, oy = 0;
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
        // a quick jab: down in a tenth of a second, held, then let go to wobble
        if (poke > 0) { poke -= dt; drive("F", poke > 0 ? 10 * clamp((0.45 - poke) / 0.1, 0, 1) : 0); }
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

        say(tr("{0} points in, {1} out · largest displacement {2} mm", N, N, (sim.peak * 1000).toFixed(1)));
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

    const jab = figure.querySelector("[data-act=poke]");
    if (jab) jab.addEventListener("click", () => {
      auto = false; idle = 6;
      sim.press((Math.random() - 0.5) * 1.3 * sim.HX, (Math.random() - 0.5) * 1.1 * sim.HZ);
      if (view.still.matches) { drive("F", 9); sim.settle(); view.repaint(); } else poke = 0.45;
    });

    // put the force where the pointer is: a ray onto the block's top face
    function point(e) {
      const p = view.local(e), c = Math.cos(yaw), s = Math.sin(yaw);
      const X = (p.x - view.W / 2) / S, d = (-(p.y - oy) / S - sim.HT * cp) / sp;
      auto = false; idle = 0;
      sim.press(X * c - d * s, X * s + d * c);
      if (view.still.matches) { sim.settle(); view.repaint(); }
    }
    canvas.addEventListener("menuitems", (e) => {
      const { add, x, y } = e.detail;
      const feel = (key, value) => { drive(key, value); if (view.still.matches) { sim.settle(); view.repaint(); } };
      e.detail.head = "deform.py";
      add(tr("Press here with all your weight"), () => { point({ clientX: x, clientY: y }); feel("F", 10); }, "i-poke");
      add(tr("Turn it into jelly"), () => feel("E", 4));
      add(tr("Turn it into firm rubber"), () => feel("E", 90));
    });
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

    const HOLD = 2000;             // how long it stays out, ms
    let over = false;
    function cheer(force) {
      const now = performance.now();
      row.classList.add("is-cheering");
      clearTimeout(hide);
      if (!over) hide = setTimeout(leave, HOLD);
      if (still.matches || (!force && now < cool)) return;
      cool = now + 1800;
      burst();
    }
    function leave() { row.classList.remove("is-cheering"); }
    button.addEventListener("click", () => cheer(true));
    button.addEventListener("menuitems", (e) => {
      e.detail.head = button.getAttribute("aria-label") || "";
      e.detail.add(tr("Cheer again"), () => { let n = 0; (function again() { cheer(true); if (++n < 3) setTimeout(again, 450); })(); }, "i-again");
    });
    button.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { over = true; cheer(false); } });
    button.addEventListener("pointerleave", () => { if (over) { over = false; clearTimeout(hide); hide = setTimeout(leave, 600); } });

    // it comes out by itself when the emblem scrolls into view, then waits to be asked
    new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !still.matches) setTimeout(() => { if (!over) cheer(true); }, kind === "umich" ? 350 : 800);
    }, { threshold: 1, rootMargin: "0px 0px -12% 0px" }).observe(button);
  }

  function mountAll() {
    const mounts = { assemble: mountAssembly, teleop: mountTeleop, ask: mountAsk, grocery: mountGrocery, deform: mountDeform };
    document.querySelectorAll("[data-toy]").forEach((figure) => {
      const mount = mounts[figure.dataset.toy];
      if (mount) mount(figure);
    });
    document.querySelectorAll("[data-school]").forEach(mountSchool);
  }

  global.Toys = { createAssembly, createTeleop, createIndex, createGrocery, createDeform, mountAll, stage };
})(typeof window !== "undefined" ? window : globalThis);
