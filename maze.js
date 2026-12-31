/* The maze race: a visitor against an MPPI robot, and neither can see further
   than a few cells. The robot plans on the walls it has seen so far, takes
   everything else for open floor, and replans when that turns out wrong.

   No page in here: arena.js draws it, and the server replays a finished run
   against the same maze before it goes on the leaderboard. One cell is 1.
   Exposes Maze = { MODES, make, eyes, racer, fan, robot, check }. */
(function (global) {
  "use strict";

  const BODY = 0.2, POST = 0.06;         // radius of a racer; half the thickness of a wall
  const REACHED = 0.45;                  // this close to the flag is there
  const MODES = {
    normal: { cols: 21, rows: 9, view: 2.7, speed: 3, robot: 0.85, loops: 0.4, way: [34, 52], fade: 0 },
    hard: { cols: 29, rows: 13, view: 1.9, speed: 3.6, robot: 1, loops: 0.3, way: [58, 90], fade: 5 },
  };
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const len = (x, y) => Math.sqrt(x * x + y * y);

  function random(a) {
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---- the maze: walls[cell] has bit d set if there is a wall toward DIRS[d] ---- */
  function make(mode, seed) {
    const M = MODES[mode], { cols, rows } = M, N = cols * rows, rand = random(seed);
    const side = (c, d) => { const x = c % cols + DIRS[d][0], y = Math.floor(c / cols) + DIRS[d][1]; return x < 0 || y < 0 || x >= cols || y >= rows ? -1 : y * cols + x; };
    for (;;) {
      const walls = new Uint8Array(N).fill(15), been = new Uint8Array(N), stack = [Math.floor(rand() * N)];
      const open = (c, d) => { walls[c] &= ~(1 << d); walls[side(c, d)] &= ~(1 << ((d + 2) % 4)); };
      been[stack[0]] = 1;
      while (stack.length) {
        const c = stack[stack.length - 1], ways = [0, 1, 2, 3].filter((d) => side(c, d) >= 0 && !been[side(c, d)]);
        if (!ways.length) { stack.pop(); continue; }
        const d = ways[Math.floor(rand() * ways.length)];
        open(c, d); been[side(c, d)] = 1; stack.push(side(c, d));
      }
      // open some dead ends, so that there is more than one way and more to decide
      for (let c = 0; c < N; c++) {
        if (![7, 11, 13, 14].includes(walls[c]) || rand() > M.loops) continue;
        const ways = [0, 1, 2, 3].filter((d) => walls[c] >> d & 1 && side(c, d) >= 0);
        if (ways.length) open(c, ways[Math.floor(rand() * ways.length)]);
      }
      const start = Math.floor(rand() * rows) * cols, goal = Math.floor(rand() * rows) * cols + cols - 1;
      const maze = { mode, seed, cols, rows, walls, start: [0.5, Math.floor(start / cols) + 0.5], goal: [cols - 0.5, Math.floor(goal / cols) + 0.5] };
      maze.way = field(maze, walls)[start];
      if (maze.way >= M.way[0] && maze.way <= M.way[1]) return maze;
    }
  }

  // steps to the flag from every cell, given these walls
  function field(maze, walls) {
    const { cols, rows, goal } = maze, far = new Int16Array(cols * rows).fill(-1);
    let edge = [Math.floor(goal[1]) * cols + Math.floor(goal[0])];
    far[edge[0]] = 0;
    for (let n = 1; edge.length; n++) {
      const next = [];
      for (const c of edge) {
        for (let d = 0; d < 4; d++) {
          if (walls[c] >> d & 1) continue;
          const x = c % cols + DIRS[d][0], y = Math.floor(c / cols) + DIRS[d][1], k = y * cols + x;
          if (x >= 0 && y >= 0 && x < cols && y < rows && far[k] < 0) { far[k] = n; next.push(k); }
        }
      }
      edge = next;
    }
    return far;
  }

  // is there a wall between two points? walks through the cells on the way
  function clear(maze, x0, y0, x1, y1) {
    const { cols, walls } = maze, dx = x1 - x0, dy = y1 - y0;
    let cx = Math.floor(x0), cy = Math.floor(y0);
    const ex = Math.floor(x1), ey = Math.floor(y1);
    for (let guard = 0; (cx !== ex || cy !== ey) && guard < 200; guard++) {
      const tx = dx > 0 ? (cx + 1 - x0) / dx : dx < 0 ? (cx - x0) / dx : Infinity;
      const ty = dy > 0 ? (cy + 1 - y0) / dy : dy < 0 ? (cy - y0) / dy : Infinity;
      const d = tx < ty ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
      if (Math.min(tx, ty) > 1) return true;
      if (walls[cy * cols + cx] >> d & 1) return false;
      cx += DIRS[d][0]; cy += DIRS[d][1];
    }
    return true;
  }

  /* ---- what somebody has seen ---- */
  function eyes(maze) {
    const { cols, rows, walls } = maze, view = MODES[maze.mode].view, N = cols * rows;
    const seen = new Float64Array(N).fill(-1);         // when each cell was last in view
    const known = new Uint8Array(N);                   // walls seen so far, the same bits as maze.walls
    for (let c = 0; c < N; c++) {                      // the outer wall is no secret
      if (c % cols === cols - 1) known[c] |= 1;
      if (c >= N - cols) known[c] |= 2;
      if (c % cols === 0) known[c] |= 4;
      if (c < cols) known[c] |= 8;
    }
    // true if a wall turned up that was not known
    function look(x, y, t) {
      let news = false;
      const x0 = Math.max(0, Math.floor(x - view)), x1 = Math.min(cols - 1, Math.floor(x + view));
      const y0 = Math.max(0, Math.floor(y - view)), y1 = Math.min(rows - 1, Math.floor(y + view));
      for (let j = y0; j <= y1; j++) {
        for (let i = x0; i <= x1; i++) {
          if (len(i + 0.5 - x, j + 0.5 - y) > view) continue;
          let ok = false;
          for (const [a, b] of [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) if (clear(maze, x, y, i + a, j + b)) { ok = true; break; }
          if (!ok) continue;
          const c = j * cols + i;
          seen[c] = t;
          if ((known[c] | walls[c]) === known[c]) continue;
          known[c] |= walls[c]; news = true;
          for (let d = 0; d < 4; d++) {
            const u = i + DIRS[d][0], v = j + DIRS[d][1];
            if (walls[c] >> d & 1 && u >= 0 && v >= 0 && u < cols && v < rows) known[v * cols + u] |= 1 << ((d + 2) % 4);
          }
        }
      }
      return news;
    }
    return { seen, known, look };
  }

  // room around a point: to the walls of its cell, and to the posts at the corners
  function room(maze, walls, x, y) {
    const cx = clamp(Math.floor(x), 0, maze.cols - 1), cy = clamp(Math.floor(y), 0, maze.rows - 1), w = walls[cy * maze.cols + cx], u = x - cx, v = y - cy;
    let d = Math.min(len(u, v), len(1 - u, v), len(u, 1 - v), len(1 - u, 1 - v));
    if (w & 1) d = Math.min(d, 1 - u);
    if (w & 2) d = Math.min(d, 1 - v);
    if (w & 4) d = Math.min(d, u);
    if (w & 8) d = Math.min(d, v);
    return d - POST;
  }
  // slide a body along whatever it ran into
  function settle(maze, p) {
    for (let k = 0; k < 3; k++) {
      const cx = clamp(Math.floor(p.x), 0, maze.cols - 1), cy = clamp(Math.floor(p.y), 0, maze.rows - 1), w = maze.walls[cy * maze.cols + cx], r = BODY + POST;
      if (w & 1) p.x = Math.min(p.x, cx + 1 - r);
      if (w & 2) p.y = Math.min(p.y, cy + 1 - r);
      if (w & 4) p.x = Math.max(p.x, cx + r);
      if (w & 8) p.y = Math.max(p.y, cy + r);
      for (const [a, b] of [[cx, cy], [cx + 1, cy], [cx, cy + 1], [cx + 1, cy + 1]]) {
        const dx = p.x - a, dy = p.y - b, d = len(dx, dy);
        if (d < r && d > 0) { p.x = a + (dx / d) * r; p.y = b + (dy / d) * r; }
      }
    }
  }
  const there = (maze, p) => len(p.x - maze.goal[0], p.y - maze.goal[1]) < REACHED;

  /* ---- the visitor: goes where it is told, at most at full speed ---- */
  function racer(maze) {
    const speed = MODES[maze.mode].speed, sight = eyes(maze);
    const me = { x: maze.start[0], y: maze.start[1], ms: 0, done: false, trace: [], sight, step };
    let due = 100;
    sight.look(me.x, me.y, 0);
    // (dx, dy): which way, and up to 1 how fast
    function step(dt, dx, dy) {
      if (me.done) return;
      const d = Math.max(len(dx, dy), 1), n = 3;
      for (let i = 0; i < n; i++) { me.x += (dx / d) * speed * (dt / n); me.y += (dy / d) * speed * (dt / n); settle(maze, me); }
      me.ms += dt * 1000;
      if (me.ms >= due || there(maze, me)) { due += 100; me.trace.push(Math.round(me.x * 100), Math.round(me.y * 100)); }
      sight.look(me.x, me.y, me.ms);
      me.done = there(maze, me);
    }
    return me;
  }

  /* what the visitor could do next, drawn like the robot's rollouts: K ways to
     go on from here, spread around the way they are heading, that end at the
     walls they know of. Path 0 is straight on. Only for show; it steers nothing. */
  function fan(maze, sight, seed) {
    const K = 40, H = 18, DT = 0.05, rand = random(seed || 9), speed = MODES[maze.mode].speed;
    const paths = new Float32Array(K * (H + 1) * 2), bend = new Float32Array(K * 3), out = { paths, K, H, on: 0, step };
    const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(6.2831853 * rand());
    let vx = 0, vy = 0;
    function step(dt, x0, y0, dx, dy) {
      const d = Math.max(len(dx, dy), 1), k0 = 1 - Math.exp(-14 * dt), rho = Math.exp(-dt / 0.22), mix = Math.sqrt(1 - rho * rho);
      vx += ((dx / d) * speed - vx) * k0; vy += ((dy / d) * speed - vy) * k0;
      const v = len(vx, vy), th0 = Math.atan2(vy, vx);
      out.on = clamp(v / speed, 0, 1);
      for (let k = 0; k < K; k++) {
        for (let i = 0; i < 3; i++) bend[k * 3 + i] = k ? rho * bend[k * 3 + i] + mix * gauss() : 0;
        const b = k * (H + 1) * 2, w = bend[k * 3] * 1.9, w2 = bend[k * 3 + 1] * 3.2, s = v * clamp(1 + bend[k * 3 + 2] * 0.25, 0.3, 1.15);
        let x = x0, y = y0, th = th0, stop = false;
        paths[b] = x; paths[b + 1] = y;
        for (let t = 0; t < H; t++) {
          th += (w + w2 * (t / H - 0.3)) * DT;
          const u = x + Math.cos(th) * s * DT, q = y + Math.sin(th) * s * DT;
          if (!stop && room(maze, sight.known, u, q) < BODY - 0.02) stop = true;
          if (!stop) { x = u; y = q; }
          paths[b + t * 2 + 2] = x; paths[b + t * 2 + 3] = y;
        }
      }
    }
    return out;
  }

  /* ---- the robot: a unicycle steered by MPPI over the map it has so far ---- */
  function robot(maze, seed) {
    const K = 48, GUIDED = 4, H = 18, DT = 0.05, W_MAX = 8, rand = random(seed || 5), sight = eyes(maze);
    const top = MODES[maze.mode].speed * MODES[maze.mode].robot;
    const U = new Float32Array(H * 2), E = new Float32Array(K * H * 2), cost = new Float32Array(K), paths = new Float32Array(K * (H + 1) * 2);
    const me = { x: maze.start[0], y: maze.start[1], th: 0, v: 0, ms: 0, done: false, replans: 0, trail: [], sight, paths, K, H, step };
    const { cols } = maze;
    let far = null, shift = 0;
    const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(6.2831853 * rand());
    const see = () => { if (sight.look(me.x, me.y, me.ms) || !far) { far = field(maze, sight.known); me.replans++; } };
    see();

    // the way still to go from (x, y): to the opening into the next cell, and on from there
    function toGo(x, y) {
      const cx = Math.floor(x), cy = Math.floor(y), c = cy * cols + cx;
      if (!far[c]) return len(x - maze.goal[0], y - maze.goal[1]);
      let best = 1e3;
      for (let d = 0; d < 4; d++) {
        if (sight.known[c] >> d & 1) continue;
        const n = far[c + DIRS[d][0] + DIRS[d][1] * cols];
        if (n < 0 || n >= far[c]) continue;
        best = Math.min(best, len(x - cx - 0.5 - DIRS[d][0] * 0.5, y - cy - 0.5 - DIRS[d][1] * 0.5) + n + 0.5);
      }
      return best;
    }

    // where the shortest known way leaves this cell, a little beyond the opening
    function exit(x, y) {
      const cx = Math.floor(x), cy = Math.floor(y), c = cy * cols + cx;
      if (!far[c]) return maze.goal;
      let best = 1e3, to = maze.goal;
      for (let d = 0; d < 4; d++) {
        if (sight.known[c] >> d & 1) continue;
        const [a, b] = DIRS[d], n = far[c + a + b * cols];
        if (n < 0 || n >= far[c]) continue;
        const px = cx + 0.5 + a * 0.5, py = cy + 0.5 + b * 0.5, g = len(x - px, y - py) + n;
        if (g < best) { best = g; to = [px + a * 0.25, py + b * 0.25]; }
      }
      return to;
    }

    // Plain sampling cannot make up its mind in a dead end: left turns and
    // right turns average out. So a few samples steer for the way out instead.
    function rollout(k, wild) {
      let x = me.x, y = me.y, th = me.th, S = 0;
      const steer = k >= 1 && k <= GUIDED;
      const b = k * (H + 1) * 2;
      paths[b] = x; paths[b + 1] = y;
      for (let t = 0; t < H; t++) {
        if (steer) {
          const to = exit(x, y), off = Math.atan2(to[1] - y, to[0] - x) - th, e = Math.atan2(Math.sin(off), Math.cos(off)), i = (k * H + t) * 2;
          E[i] = (top * Math.max(0, Math.cos(e)) ** 2 * (0.6 + 0.1 * k) - U[t * 2]) / (wild * 0.9) + E[i] * 0.1;
          E[i + 1] = (clamp(e * 9, -W_MAX, W_MAX) - U[t * 2 + 1]) / (wild * 4.5) + E[i + 1] * 0.1;
        }
        const v = clamp(U[t * 2] + E[(k * H + t) * 2] * wild * 0.9, 0, top), w = clamp(U[t * 2 + 1] + E[(k * H + t) * 2 + 1] * wild * 4.5, -W_MAX, W_MAX);
        th += w * DT; x += Math.cos(th) * v * DT; y += Math.sin(th) * v * DT;
        const gap = room(maze, sight.known, x, y) - BODY;
        // stop where it would hit something, and pay for the rest of the horizon
        if (gap < -0.02) { S += (H - t) * toGo(x, y) * 0.25; for (; t < H; t++) { paths[b + t * 2 + 2] = x; paths[b + t * 2 + 3] = y; } S += 40; break; }
        paths[b + t * 2 + 2] = x; paths[b + t * 2 + 3] = y;
        S += toGo(x, y) * 0.25 + Math.max(0, 0.12 - gap) * 4;
      }
      return S + toGo(x, y) * 4;
    }

    function step(dt) {
      if (me.done) return;
      for (shift += dt; shift >= DT; shift -= DT) { U.copyWithin(0, 2); }
      for (let k = 0; k < K; k++) {
        let a = 0, b = 0;
        for (let t = 0; t < H; t++) { a = t ? 0.75 * a + 0.66 * gauss() : gauss(); b = t ? 0.75 * b + 0.66 * gauss() : gauss(); const i = (k * H + t) * 2; E[i] = k ? a : 0; E[i + 1] = k ? b : 0; }
      }
      let lo = Infinity;
      for (let k = 0; k < K; k++) { cost[k] = rollout(k, k % 4 === 3 ? 1.8 : 1); lo = Math.min(lo, cost[k]); }
      let sum = 0;
      for (let k = 0; k < K; k++) { cost[k] = Math.exp((lo - cost[k]) / 0.8); sum += cost[k]; }
      for (let t = 0; t < H; t++) {
        let dv = 0, dw = 0;
        for (let k = 0; k < K; k++) { const i = (k * H + t) * 2, s = (k % 4 === 3 ? 1.8 : 1) * cost[k] / sum; dv += E[i] * 0.9 * s; dw += E[i + 1] * 4.5 * s; }
        U[t * 2] = clamp(U[t * 2] + dv, 0, top); U[t * 2 + 1] = clamp(U[t * 2 + 1] + dw, -W_MAX, W_MAX);
      }
      me.v = U[0]; me.th += U[1] * dt;
      me.x += Math.cos(me.th) * me.v * dt; me.y += Math.sin(me.th) * me.v * dt;
      settle(maze, me);
      me.ms += dt * 1000;
      const n = me.trail.length;
      if (!n || len(me.x - me.trail[n - 2], me.y - me.trail[n - 1]) > 0.15) me.trail.push(me.x, me.y);
      see();
      me.done = there(maze, me);
    }
    return me;
  }

  /* ---- did this run really happen? positions every 0.1 s, in hundredths ---- */
  function check(mode, seed, trace, ms) {
    if (!MODES[mode] || !Array.isArray(trace) || trace.length < 20 || trace.length > 12000 || trace.length % 2) return false;
    if (Math.abs(ms - trace.length * 50) > 160) return false;
    const maze = make(mode, seed), most = MODES[mode].speed * 0.1 * 1.35 + 0.03, even = MODES[mode].speed * 1.03;
    let [x, y] = maze.start, way = 0;
    for (let i = 0; i < trace.length; i += 2) {
      const u = trace[i] / 100, v = trace[i + 1] / 100;
      if (!(u > 0 && v > 0 && u < maze.cols && v < maze.rows)) return false;
      const d = len(u - x, v - y);
      way += d;
      // one sample can be late by a frame, but not the whole run
      if (d > most || way > even * (i / 2 + 1) * 0.1 + 0.4 || !clear(maze, x, y, u, v) || room(maze, maze.walls, u, v) < BODY - 0.03) return false;
      x = u; y = v;
    }
    return len(x - maze.goal[0], y - maze.goal[1]) < REACHED + 0.02;
  }

  global.Maze = { MODES, make, field, eyes, racer, fan, robot, check, clear, BODY };
})(typeof window !== "undefined" ? window : globalThis);
