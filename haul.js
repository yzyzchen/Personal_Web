/* The hauling puzzle: a part too long for the doors has to be turned through
   them, by one visitor or by five, each pulling it from wherever they took
   hold. After the piano-movers experiment in Dreyer et al., "Comparing
   cooperative geometric puzzle solving in ants versus humans", PNAS 2025.

   This file is the physics and the levels, with no page in it: arena.js draws
   it, and the server that times the runs uses the same code.
   Exposes Haul = { create(level), LEVELS, W, H, R, WALL }. */
(function (global) {
  "use strict";

  const W = 720, H = 300;              // the floor, px
  const R = 8, WALL = 5;               // half the thickness of the part and of the walls
  const PULL = 95;                     // speed one visitor alone can reach, px/s
  const DAMP = 7, SPIN = 48;           // 1/s; the part's radius of gyration, px
  const SOFT = 9;                      // a pull reaches full strength this far from the grip

  // a wall across the floor at x with a door from y0 to y1
  const door = (x, y0, y1) => [[x, 0, x, y0], [x, y1, x, H]];
  // load: the part's bars around its centre. way: a solution, as x, y, angle
  const LEVELS = [
    { load: [[-31, -70, -31, 70], [-31, 0, 99, 0]], walls: [...door(250, 145, 265), ...door(385, 172.5, 297.5)], start: [115, 150, Math.PI], goal: 390, way: [[116,152,3.14],[132,152,3.14],[147,153,3.14],[155,160,3.13],[156,167,2.95],[156,168,2.62],[156,168,2.27],[156,168,1.92],[158,168,1.62],[165,168,1.42],[173,168,1.25],[181,168,1.06],[189,168,0.9],[200,168,0.79],[210,168,0.65],[219,168,0.51],[229,168,0.37],[239,168,0.25],[249,168,0.11],[259,168,-0.02],[265,169,-0.21],[270,174,-0.34],[274,183,-0.41],[278,190,-0.51],[285,192,-0.67],[294,192,-0.82],[304,192,-0.96],[315,192,-1.07],[325,192,-1.2],[336,192,-1.31],[347,192,-1.42],[357,192,-1.55],[366,192,-1.71],[370,192,-1.96],[374,192,-2.22],[378,192,-2.48],[383,192,-2.73],[389,192,-2.95],[398,192,-3.09],[412,192,-3.14],[428,192,-3.14],[444,192,-3.14],[460,192,-3.14],[476,192,-3.14],[492,192,-3.14],[500,192,-3.14]] },
    { load: [[-58, -65, -58, 65], [-58, 0, 82, 0], [82, -35, 82, 35]], walls: [...door(220, 180, 290), ...door(385, 30, 140), ...door(520, 50, 170)], start: [115, 150, Math.PI], goal: 525, way: [[116,152,3.14],[116,168,3.14],[116,184,3.14],[116,194,3.02],[116,196,2.71],[116,196,2.36],[117,196,2.03],[122,196,1.8],[130,196,1.62],[139,196,1.47],[149,196,1.32],[158,196,1.18],[166,196,1],[170,196,0.74],[180,196,0.61],[196,196,0.61],[209,198,0.59],[217,200,0.45],[223,200,0.25],[233,200,0.1],[245,200,0.02],[257,199,-0.05],[261,194,-0.2],[263,187,-0.35],[265,181,-0.52],[271,180,-0.72],[279,180,-0.89],[290,180,-1.01],[302,180,-1.1],[316,180,-1.13],[329,177,-1.13],[332,164,-1.13],[332,148,-1.13],[332,133,-1.12],[332,125,-0.95],[335,124,-0.69],[348,124,-0.61],[364,124,-0.61],[375,122,-0.56],[382,120,-0.4],[389,120,-0.2],[399,120,-0.07],[412,120,0],[421,123,0.1],[423,127,0.3],[422,128,0.56],[420,131,0.8],[420,143,0.89],[423,153,0.96],[429,156,1.11],[438,156,1.26],[448,156,1.4],[458,156,1.53],[468,156,1.66],[479,156,1.77],[489,156,1.89],[499,156,2.02],[504,156,2.27],[505,155,2.58],[511,153,2.74],[517,152,2.95],[525,152,3.13],[540,152,3.14],[556,152,3.14],[572,152,3.14],[583,152,3.24],[590,152,3.44],[601,152,3.55],[616,152,3.58],[624,152,3.58]] },
    { load: [[-21, -60, -21, 60], [-21, 0, 74, 0]], walls: [...door(225, 130, 250), ...door(320, 55, 165), ...door(420, 87.5, 192.5), ...door(515, 147.5, 262.5)], start: [115, 150, Math.PI], goal: 520, way: [[116,152,3.14],[132,152,3.14],[148,152,3.14],[158,158,3.14],[160,172,3.14],[160,182,3.02],[160,184,2.71],[160,184,2.36],[160,184,2.01],[160,184,1.66],[160,184,1.31],[160,184,0.96],[166,184,0.74],[178,186,0.7],[186,192,0.65],[191,200,0.59],[198,207,0.54],[209,211,0.52],[224,212,0.52],[234,206,0.52],[237,195,0.56],[240,185,0.64],[243,176,0.71],[248,170,0.82],[255,168,0.97],[265,168,1.12],[274,168,1.26],[284,168,1.4],[294,167,1.52],[299,163,1.66],[302,154,1.75],[305,146,1.85],[309,144,2.08],[313,144,2.34],[317,144,2.59],[323,144,2.8],[331,144,2.98],[343,144,3.07],[355,144,3.15],[360,144,3.4],[363,144,3.68],[374,143,3.76],[380,136,3.84],[380,127,4],[380,118,4.15],[379,108,4.26],[373,104,4.38],[361,104,4.48],[353,100,4.56],[349,92,4.64],[342,88,4.75],[334,88,4.94],[329,86,5.12],[327,81,5.32],[323,80,5.56],[320,81,5.83],[320,85,6.1],[320,94,6.25],[320,108,6.28],[320,124,6.28],[321,137,6.33],[326,140,6.51],[331,136,6.64],[337,128,6.71],[343,119,6.72],[348,108,6.72],[357,101,6.72],[372,100,6.72],[386,102,6.72],[395,106,6.66],[403,108,6.53],[413,108,6.38],[420,108,6.2],[425,109,5.96],[429,114,5.81],[431,124,5.75],[434,135,5.7],[438,144,5.62],[442,150,5.51],[449,152,5.35],[458,152,5.2],[467,152,5.05],[477,152,4.91],[487,152,4.79],[494,157,4.69],[497,167,4.61],[500,172,4.45],[505,172,4.21],[511,172,3.99],[516,172,3.75],[523,172,3.55],[532,172,3.4],[543,172,3.3],[557,172,3.24],[572,172,3.23],[588,172,3.23],[604,172,3.23]] },
  ];

  const len = (x, y) => Math.sqrt(x * x + y * y);
  // the point of segment s nearest to (x, y)
  function nearest(x, y, s) {
    const dx = s[2] - s[0], dy = s[3] - s[1], L = dx * dx + dy * dy;
    const u = L ? Math.min(Math.max(((x - s[0]) * dx + (y - s[1]) * dy) / L, 0), 1) : 0;
    return [s[0] + dx * u, s[1] + dy * u];
  }

  function create(level) {
    const L = LEVELS[level], pulls = new Map();       // who -> { gx, gy on the part, x, y pointer }
    let [x, y, a] = L.start, vx = 0, vy = 0, w = 0, ms = 0, started = false, done = false, bump = 0;

    const turn = (px, py) => { const c = Math.cos(a), s = Math.sin(a); return [px * c - py * s, px * s + py * c]; };
    const toFloor = (px, py) => { const q = turn(px, py); return [x + q[0], y + q[1]]; };
    const bars = () => L.load.map((b) => [...toFloor(b[0], b[1]), ...toFloor(b[2], b[3])]);

    // push the part out of whatever it overlaps: by `deep`, along (nx, ny), at (px, py)
    function push(px, py, nx, ny, deep) {
      const rx = px - x, ry = py - y, t = rx * ny - ry * nx, k = deep / (1 + (t * t) / (SPIN * SPIN));
      x += nx * k; y += ny * k; a += (t * k) / (SPIN * SPIN);
    }
    function touch(px, py, qx, qy, room) {             // (px, py) on the part, (qx, qy) on the wall
      const dx = px - qx, dy = py - qy, d = len(dx, dy);
      if (d >= room || !d) return 0;
      push(px, py, dx / d, dy / d, room - d);
      return room - d;
    }
    function contacts() {
      let worst = 0;
      for (let i = 0; i < L.load.length; i++) {
        for (const wall of L.walls) {
          const b = bars()[i];
          if (Math.min(b[0], b[2]) - wall[0] > R + WALL || wall[0] - Math.max(b[0], b[2]) > R + WALL) continue;
          // two bars that do not cross are closest at an end of one of them
          for (const k of [0, 2]) {
            const c = bars()[i], q = nearest(c[k], c[k + 1], wall);
            worst = Math.max(worst, touch(c[k], c[k + 1], q[0], q[1], R + WALL));
            const e = bars()[i], p = nearest(wall[k], wall[k + 1], e);
            worst = Math.max(worst, touch(p[0], p[1], wall[k], wall[k + 1], R + WALL));
          }
        }
        for (const k of [0, 2]) {
          const c = bars()[i];
          if (c[k] < R) push(c[k], c[k + 1], 1, 0, R - c[k]);
          if (c[k] > W - R) push(c[k], c[k + 1], -1, 0, c[k] - W + R);
          if (c[k + 1] < R) push(c[k], c[k + 1], 0, 1, R - c[k + 1]);
          if (c[k + 1] > H - R) push(c[k], c[k + 1], 0, -1, c[k + 1] - H + R);
        }
      }
      return worst;
    }

    function tick(h) {
      let fx = 0, fy = 0, t = 0;
      for (const p of pulls.values()) {
        const [gx, gy] = toFloor(p.gx, p.gy), dx = p.x - gx, dy = p.y - gy, d = len(dx, dy);
        if (d < 0.5) continue;
        const f = Math.min(d / SOFT, 1) / d;
        fx += dx * f; fy += dy * f; t += (gx - x) * dy * f - (gy - y) * dx * f;
      }
      const A = PULL * DAMP, k = Math.exp(-DAMP * h);
      vx = vx * k + fx * A * h; vy = vy * k + fy * A * h; w = w * k + (t * A * h) / (SPIN * SPIN);
      // slow enough that nothing can jump over a wall in one tick
      const v = len(vx, vy), most = 340;
      if (v > most) { vx *= most / v; vy *= most / v; }
      w = Math.min(Math.max(w, -3), 3);
      const x0 = x, y0 = y, a0 = a;
      x += vx * h; y += vy * h; a += w * h;
      let hit = 0;
      for (let i = 0; i < 10; i++) { const deep = contacts(); hit = Math.max(hit, deep); if (deep < 0.01) break; }
      bump = Math.max(bump * Math.exp(-6 * h), Math.min(hit, 1));
      vx = (x - x0) / h; vy = (y - y0) / h; w = (a - a0) / h;
      if (started) ms += h * 1000;
      if (bars().every((b) => b[0] > L.goal + R && b[2] > L.goal + R)) done = true;
    }

    return {
      level, pulls, bars, toFloor,
      get x() { return x; }, get y() { return y; }, get a() { return a; },
      get ms() { return ms; }, get done() { return done; }, get started() { return started; }, get bump() { return bump; },
      step(dt) { for (; dt > 1e-6 && !done; dt -= 1 / 120) tick(Math.min(dt, 1 / 120)); },
      // take hold where (px, py) touches the part, or near enough
      grab(who, px, py, slack) {
        let best = null, bd = R + (slack || 10);
        for (const b of bars()) { const q = nearest(px, py, b), d = len(px - q[0], py - q[1]); if (d < bd) { bd = d; best = q; } }
        if (!best || done) return false;
        const c = Math.cos(a), s = Math.sin(a), dx = best[0] - x, dy = best[1] - y;
        pulls.set(who, { gx: dx * c + dy * s, gy: dy * c - dx * s, x: px, y: py });
        started = true;
        return true;
      },
      move(who, px, py) { const p = pulls.get(who); if (p) { p.x = px; p.y = py; } },
      drop(who) { pulls.delete(who); },
      set(nx, ny, na) { x = nx; y = ny; a = na; },
    };
  }

  global.Haul = { create, LEVELS, W, H, R, WALL };
})(typeof window !== "undefined" ? window : globalThis);
