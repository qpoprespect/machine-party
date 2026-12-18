"use strict";
/* ---------- server-side bots ----------
   The hazards of press, belt, laser and sniper are rebuilt here from mini.seed with the same
   generator the client uses (public/index.html: MODES.press / belt / laser / sniper), so bots
   react to the real slams, crates, beams and sight lines. Each bot has a skill value `sk`
   in [0,1] that sets reaction time, lookahead and how often it blunders.
   All deaths go through deps.killPlayer with the client's cause strings. */

const FL = { x0: 24, y0: 122, x1: 936, y1: 522 };
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

module.exports = function makeBots(deps) {
  const { killPlayer, broadcast, checkEnd, declareWin, now, rnd, mulberry, CHUG_GOAL, GAMES, genDark, darkSafe, DARK_BULBS } = deps;

  /* ===== hazard schedules (ports of the client generators) ===== */
  const PRESS = { COLS: 8, ROWS: 4, TW: 115, TH: 100.5, SLAM: 0.28 };
  function pressWaves(seed, dur) {
    const r = mulberry(seed), waves = []; let t = 2.2, i = 0;
    const { COLS, ROWS } = PRESS;
    while (t < dur + 2) {
      const gap = Math.max(1.0, 1.9 - i * .05), warn = Math.max(.7, 1.25 - i * .025), k = Math.min(5 + Math.floor(i * .8), 20), tiles = [];
      while (tiles.length < k) { const v = Math.floor(r() * COLS * ROWS); if (tiles.indexOf(v) < 0) tiles.push(v); }
      waves.push({ t, warn, tiles }); t += gap; i++;
    }
    return waves;
  }
  const tileXY = v => ({ x: FL.x0 + (v % PRESS.COLS) * PRESS.TW, y: FL.y0 + Math.floor(v / PRESS.COLS) * PRESS.TH });
  /* tile whose kill zone (3px inset, as in the client) contains the point, or -1 */
  function tileAt(x, y) {
    const c = Math.floor((x - FL.x0) / PRESS.TW), r = Math.floor((y - FL.y0) / PRESS.TH);
    if (c < 0 || c >= PRESS.COLS || r < 0 || r >= PRESS.ROWS) return -1;
    const v = r * PRESS.COLS + c, p = tileXY(v);
    return x > p.x + 3 && x < p.x + PRESS.TW - 3 && y > p.y + 3 && y < p.y + PRESS.TH - 3 ? v : -1;
  }

  const beltV = t => Math.min(210, 70 + Math.max(0, t) * 4);
  const beltD = t => { t = Math.max(0, t); return t <= 35 ? 70 * t + 2 * t * t : 4900 + 210 * (t - 35); };
  function beltCrates(seed, dur) {
    const r = mulberry(seed), crates = []; let ct = 1.5, i = 0;
    while (ct < dur + 1) { crates.push({ t0: ct, y: FL.y0 + 24 + r() * (FL.y1 - FL.y0 - 60), w: 44, h: 44 }); ct += Math.max(.8, 1.9 - i * .03); i++; }
    return crates;
  }
  const crateX = (c, t) => 990 - (beltD(t) - beltD(c.t0));

  const LZ = { HX: 480, HY: 322, HR: 38, LEN: 440, KILL: 17 };
  const laserTh = t => { t = Math.max(0, t); const T = 100 / 3; return t <= T ? 1.2 * t + .03 * t * t : 1.2 * T + .03 * T * T + 3.2 * (t - T); };
  function laserBeams(t) { const a = laserTh(t), o = [{ a, f: 1 }, { a: a + Math.PI, f: 1 }]; if (t > 18) o.push({ a: a + Math.PI / 2, f: clampN((t - 18) / 1.6, 0, 1) }); return o; }
  function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, u = clampN(((px - ax) * dx + (py - ay) * dy) / l, 0, 1); return Math.hypot(px - (ax + u * dx), py - (ay + u * dy)); }
  /* would a grounded player standing at (x,y) be hit at time t? (client tests the body at y-8) */
  function laserHits(t, x, y) {
    for (const b of laserBeams(t)) {
      if (b.f < 1) continue;
      const c = Math.cos(b.a), s = Math.sin(b.a);
      if (segDist(x, y - 8, LZ.HX + c * LZ.HR, LZ.HY + s * LZ.HR, LZ.HX + c * LZ.LEN, LZ.HY + s * LZ.LEN) < LZ.KILL) return true;
    }
    return false;
  }
  /* jumping is safe while 0.04 < jumpT <= 0.46 (jumpT counts down from 0.5) */
  const JUMP = 0.5, JUMP_CD = 0.28, SAFE_A = 0.04, SAFE_B = 0.46;

  const SN = { BAND: { x0: 24, x1: 936, y0: 216, y1: 470 }, X: 990, Y: 340, DOOR: { x: 906, y0: 292, y1: 388 } };
  function sniperObs(seed) {
    const r = mulberry(seed), obs = [], B = SN.BAND; let tries = 0;
    const kinds = [{ w: 54, h: 54 }, { w: 40, h: 40 }, { w: 96, h: 30 }, { w: 64, h: 44 }, { w: 50, h: 70 }, { w: 70, h: 34 }];
    while (obs.length < 17 && tries < 400) {
      tries++; const kd = kinds[Math.floor(r() * kinds.length)], x = 150 + r() * (700 - kd.w), y = B.y0 + 30 + r() * (B.y1 - B.y0 - 60 - kd.h); let ok = true;
      for (let i = 0; i < obs.length && ok; i++) { const o = obs[i]; if (x < o.x + o.w + 44 && x + kd.w > o.x - 44 && y < o.y + o.h + 44 && y + kd.h > o.y - 44) ok = false; }
      if (ok) obs.push({ x, y, w: kd.w, h: kd.h });
    }
    return obs;
  }
  /* segment vs axis-aligned rect (Liang-Barsky); pad grows the rect */
  function segHitsRect(x1, y1, x2, y2, o, pad) {
    pad = pad || 0;
    const rx0 = o.x - pad, rx1 = o.x + o.w + pad, ry0 = o.y - pad, ry1 = o.y + o.h + pad;
    let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1;
    const P = [-dx, dx, -dy, dy], Q = [x1 - rx0, rx1 - x1, y1 - ry0, ry1 - y1];
    for (let i = 0; i < 4; i++) {
      if (P[i] === 0) { if (Q[i] < 0) return -1; continue; }
      const u = Q[i] / P[i];
      if (P[i] < 0) { if (u > t1) return -1; if (u > t0) t0 = u; } else { if (u < t0) return -1; if (u < t1) t1 = u; }
    }
    return t0;
  }
  /* the sniper sees a runner if the line from the tower to its body crosses no obstacle footprint */
  const visible = (obs, x, y) => !obs.some(o => segHitsRect(SN.X, SN.Y, x, y - 8, o) >= 0);

  function hazards(mini) {
    if (mini.botHz) return mini.botHz;
    const hz = {};
    if (mini.g === "press") hz.waves = pressWaves(mini.seed, mini.dur);
    if (mini.g === "belt") hz.crates = beltCrates(mini.seed, mini.dur);
    if (mini.g === "sniper") {
      hz.obs = sniperObs(mini.seed);
      /* a hiding spot just west of each obstacle, on the line from the tower through it */
      hz.covers = hz.obs.map(o => {
        const cx = o.x - 16, ocx = o.x + o.w / 2, ocy = o.y + o.h / 2;
        const yb = clampN(SN.Y + (ocy - SN.Y) * (SN.X - cx) / (SN.X - ocx), o.y + 5, o.y + o.h - 5);
        return { o, x: cx, y: clampN(yb + 8, SN.BAND.y0 + 4, SN.BAND.y1 - 4) };
      }).filter(c => !visible(hz.obs, c.x, c.y));
    }
    return (mini.botHz = hz);
  }

  /* ===== shared movement helpers ===== */
  function botGo(p, tx, ty, sp, dt) {
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    if (d < 2) return 0;
    const st = Math.min(d, sp * dt);
    p.x += dx / d * st; p.y += dy / d * st;
    if (Math.abs(dx) > 1) p.face = dx < 0 ? -1 : 1;
    return st;
  }
  /* same push-out as the client's gm.collideRect (body at y-8) */
  function collideRect(p, rx, ry, rw, rh, rad) {
    const cx = clampN(p.x, rx, rx + rw), cy = clampN(p.y - 8, ry, ry + rh), dx = p.x - cx, dy = (p.y - 8) - cy, d = Math.hypot(dx, dy);
    if (d < rad) { if (d > 0.001) { p.x += dx / d * (rad - d); p.y += dy / d * (rad - d); } else p.y -= rad; return true; }
    return false;
  }
  /* bots keep a little distance from other players, like the client does for humans */
  function separate(room, p) {
    for (const o of room.players) {
      if (o === p || !o.alive || o.out || (room.mini.g === "sniper" && o.id === room.mini.sniper)) continue;
      const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy);
      if (d < 26 && d > 0.01) { const k = (26 - d) * .35; p.x += dx / d * k; p.y += dy / d * k; }
    }
  }
  const bound = (p, b) => { p.x = clampN(p.x, b.x0, b.x1); p.y = clampN(p.y, b.y0, b.y1); };

  function botInit(def) {
    const sk = Math.random();
    return { sk, rate: 4.5 + Math.random() * 3.5, acc: 0, sRate: 0.45 + Math.random() * 0.4,
      sloppy: Math.random() < 0.3, tx: 0, ty: 0, retarget: 0, pause: 0, nextShot: 0, ty2: 120 + Math.random() * 300 };
  }

  /* ===== Press Panic ===== */
  function pressBot(room, p, a, el, dt) {
    const hz = hazards(room.mini), waves = hz.waves;
    if (!a.react) a.react = {};
    /* tiles this bot has noticed are warned, with their slam windows */
    const danger = new Map();
    waves.forEach((w, i) => {
      const s = w.t + w.warn, e = s + PRESS.SLAM;
      if (el < w.t || el > e) return;
      if (a.react[i] == null) {
        /* reaction delay for this wave; weak bots sometimes freeze until it is too late */
        a.react[i] = Math.random() < .002 + .03 * (1 - a.sk) * (1 - a.sk) ? w.warn * rand(.75, 1) : rand(.08, .18) + (1 - a.sk) * rand(.05, .35); /* ~40 waves a round */
      }
      if (el >= w.t + a.react[i]) w.tiles.forEach(v => { const d = danger.get(v); danger.set(v, d ? { s: Math.min(d.s, s), e: Math.max(d.e, e) } : { s, e }); });
    });
    const speed = 172 * (.82 + .18 * a.sk);
    /* does walking straight to (x,y) put us inside a tile while it slams? */
    const pathHot = (x, y) => {
      const d = Math.hypot(x - p.x, y - p.y), n = Math.max(1, Math.ceil(d / 8));
      for (let i = 0; i <= n + 4; i++) {
        const f = Math.min(1, i / n), qx = p.x + (x - p.x) * f, qy = p.y + (y - p.y) * f, at = el + d * f / speed + Math.max(0, i - n) * .08;
        const v = tileAt(qx, qy), z = v >= 0 && danger.get(v);
        if (z && at >= z.s - .03 && at <= z.e + .03) return true;
      }
      return false;
    };
    const here = tileAt(p.x, p.y);
    const threatened = (here >= 0 && danger.has(here)) || (a.goal && danger.has(a.goal.v));
    if (!a.goal || danger.has(a.goal.v) || (threatened && !a.goal.flee) || (!danger.size && now() >= a.retarget)) {
      const opts = [];
      for (let v = 0; v < PRESS.COLS * PRESS.ROWS; v++) {
        if (danger.has(v)) continue;
        const o = tileXY(v), m = 14;
        /* flee: the closest point well inside a safe tile. idle: good bots loiter near tile corners
           (three other tiles one step away), weak bots in the middle of a tile */
        let x, y;
        if (threatened) { x = clampN(p.x, o.x + m, o.x + PRESS.TW - m); y = clampN(p.y, o.y + m, o.y + PRESS.TH - m); }
        else if (a.sk > .5) { x = o.x + (p.x < o.x + PRESS.TW / 2 ? m + 4 : PRESS.TW - m - 4); y = o.y + (p.y < o.y + PRESS.TH / 2 ? m + 4 : PRESS.TH - m - 4); }
        else { x = o.x + PRESS.TW / 2; y = o.y + PRESS.TH / 2; }
        opts.push({ v, x, y, d: Math.hypot(x - p.x, y - p.y) });
      }
      opts.sort((x, y) => x.d - y.d);
      /* smart bots skip routes that cross a slamming tile; careless ones sometimes run for a farther tile */
      const ok = a.sk > .3 ? opts.filter(o => !pathHot(o.x, o.y)) : opts, list = ok.length ? ok : opts;
      if (list.length) {
        const i = threatened ? (Math.random() < .3 * (1 - a.sk) ? 1 + rnd(3) : 0) : rnd(4);
        a.goal = Object.assign({ flee: threatened }, list[Math.min(list.length - 1, i)]);
      }
      if (!threatened) a.retarget = now() + 1200 + Math.random() * 2000;
    }
    if (a.goal) botGo(p, a.goal.x, a.goal.y, speed, dt);
    separate(room, p); bound(p, FL);
    for (const w of waves) {
      const s = w.t + w.warn;
      if (el >= s && el <= s + PRESS.SLAM) {
        const v = tileAt(p.x, p.y);
        if (v >= 0 && w.tiles.indexOf(v) >= 0) { killPlayer(room, p, "squish"); return; }
      }
    }
  }

  /* ===== Shredder Belt ===== */
  function beltBot(room, p, a, el, dt) {
    const crates = hazards(room.mini).crates;
    if (a.home == null) {
      a.home = 700 + a.sk * 180 + rand(-40, 20);
      a.look = 140 + a.sk * 260;
      a.think = 0; a.lane = p.y; a.doze = 0; a.seen = {};
    }
    const t = now();
    const live = crates.filter(c => { const x = crateX(c, el); return x >= -60 && x <= 1000; }).map(c => ({ c, x: crateX(c, el) }));
    /* a weak bot can fail to notice a crate until it is right on top of it */
    const noticed = live.filter(k => {
      const i = crates.indexOf(k.c);
      if (a.seen[i] == null) a.seen[i] = Math.random() < .6 * (1 - a.sk) * (1 - a.sk) ? 0 : 1;
      return a.seen[i] || k.x < p.x + 16; /* noticed on contact */
    });
    /* how bad is standing in lane y (feet) given the crates ahead */
    const laneCost = y => {
      let cost = 0; const by = y - 8;
      for (const k of noticed) {
        if (k.x + k.c.w < p.x - 18 || k.x > p.x + a.look) continue;
        if (by > k.c.y - 20 && by < k.c.y + k.c.h + 20) cost += 600 * (1.2 - Math.max(0, k.x - p.x) / a.look);
      }
      return cost;
    };
    if (t >= a.think) {
      a.think = t + (60 + (1 - a.sk) * 380) * rand(.7, 1.3);
      let best = p.y, bc = Infinity;
      for (let y = FL.y0 + 12; y <= FL.y1 - 4; y += 10) {
        /* crossing a crate that is right next to us is not possible */
        let blocked = false;
        for (const k of noticed) if (k.x < p.x + 40 && k.x + k.c.w > p.x - 40 && Math.min(p.y, y) - 8 < k.c.y + k.c.h + 13 && Math.max(p.y, y) - 8 > k.c.y - 13) blocked = true;
        const c = laneCost(y) + Math.abs(y - p.y) * .35 + (blocked ? 900 : 0) + Math.abs(y - 322) * .05;
        if (c < bc) { bc = c; best = y; }
      }
      a.lane = best;
      /* weak bots sometimes zone out and just ride the belt for a moment */
      if (!a.doze && Math.random() < .03 * (1 - a.sk)) a.doze = t + 400 + Math.random() * 1400;
    }
    if (a.doze && t >= a.doze) a.doze = 0;
    if (!a.doze) {
      const dy = a.lane - p.y, dx = a.home - p.x;
      let vx = dx > 8 ? 1 : dx < -8 ? -.3 : 0, vy = Math.abs(dy) > 3 ? Math.sign(dy) * Math.min(1, Math.abs(dy) / 20) : 0;
      if (Math.abs(dy) > 12 && laneCost(p.y) > 0) vx = 0;
      const n = Math.hypot(vx, vy);
      if (n > .01) { p.x += vx / n * 190 * dt; p.y += vy / n * 190 * dt * Math.min(1, n); if (Math.abs(vx) > .1) p.face = vx < 0 ? -1 : 1; }
    }
    p.x -= beltV(el) * dt; /* the belt drags everyone towards the shredder (client: env = -V(t)) */
    separate(room, p);
    for (const k of live) collideRect(p, k.x, k.c.y, k.c.w, k.c.h, 13);
    bound(p, { x0: -30, y0: FL.y0, x1: FL.x1, y1: FL.y1 });
    if (p.x < 58) killPlayer(room, p, "shred");
  }

  /* ===== Spin Cycle ===== */
  function laserBot(room, p, a, el, dt) {
    if (a.R == null) {
      a.mover = a.sk > .12;
      a.R = 95 + rand(0, 15) + (1 - a.sk) * rand(0, 40);
      a.wrel = 1.15 + (1 - a.sk) * rand(.2, 1.4) + rand(0, .25);
      a.jumpAt = -9; a.cdEnd = -9; a.lx = p.x; a.ly = p.y; a.prevEl = el; a.plan = null;
    }
    const jumping = s => s - a.jumpAt >= 0 && s - a.jumpAt < JUMP;
    const safeAt = s => s - a.jumpAt > SAFE_A && s - a.jumpAt <= SAFE_B;
    /* move: orbit the hub turning with the beams, so they sweep past at a relative angular speed `wrel`
       (fast enough that a pass fits inside one jump, slow enough that jump + cooldown fit between passes) */
    const bx = p.x - LZ.HX, by = p.y - 8 - LZ.HY, phi = Math.atan2(by, bx), r = Math.hypot(bx, by);
    if (a.mover) {
      const w = el <= 100 / 3 ? 1.2 + .06 * el : 3.2, sp = 172 * .95;
      const wb = clampN(w - a.wrel, 0, sp / Math.max(r, 60));
      const nphi = phi + wb * dt, nr = r + clampN(a.R - r, -60 * dt, 60 * dt);
      botGo(p, LZ.HX + Math.cos(nphi) * nr, LZ.HY + 8 + Math.sin(nphi) * nr, 172, dt);
    } /* else: a hopeless bot stands where it spawned and just tries to jump everything */
    /* hub push-out, as on the client */
    { const dx = p.x - LZ.HX, dy = p.y - 8 - LZ.HY, d = Math.hypot(dx, dy) || 1; if (d < LZ.HR + 12) { p.x = LZ.HX + dx / d * (LZ.HR + 12); p.y = LZ.HY + 8 + dy / d * (LZ.HR + 12); } }
    separate(room, p); bound(p, FL);
    const vx = (p.x - a.lx) / dt, vy = (p.y - a.ly) / dt;
    /* jump: find the next beam pass along our current path and jump so it lands in the safe window */
    if (el >= a.cdEnd && !jumping(el)) {
      let hit = -1, end = -1;
      for (let s = 0; s <= 1.0; s += .015) {
        const h = laserHits(el + s, p.x + vx * s, p.y + vy * s);
        if (h && hit < 0) hit = s;
        if (hit >= 0 && !h) { end = s; break; }
      }
      if (hit >= 0) {
        const at = el + hit;
        if (!a.plan || Math.abs(a.plan.at - at) > .15) {
          /* decide once per beam pass how well this bot times it: too early, too late, or right */
          const roll = Math.random(), miss = .003 + (1 - a.sk) * (1 - a.sk) * .06; /* ~50 passes a round */
          a.plan = { at, off: roll < miss * .5 ? -rand(.45, .7) : roll < miss ? rand(.06, .2) : 0, lead: rand(.03, .08) + (1 - a.sk) * rand(0, .06) };
        }
        a.plan.at = at;
        let want = hit - SAFE_A - a.plan.lead; /* seconds from now */
        if (end > 0 && want + SAFE_B < end + .02) want = Math.max(end + .02 - SAFE_B, 0);
        want += a.plan.off;
        if (want <= dt * .6) { a.jumpAt = el + Math.max(0, want); a.cdEnd = a.jumpAt + JUMP + JUMP_CD; a.plan = null; }
      }
    }
    p.air = jumping(el) ? 1 : 0;
    /* lethality: sweep the beams across the tick so a fast beam cannot skip over us */
    const t0 = a.prevEl, n = 6;
    for (let i = 1; i <= n; i++) {
      const s = t0 + (el - t0) * i / n, f = i / n;
      if (!safeAt(s) && laserHits(s, a.lx + (p.x - a.lx) * f, a.ly + (p.y - a.ly) * f)) { killPlayer(room, p, "laser"); break; }
    }
    a.lx = p.x; a.ly = p.y; a.prevEl = el;
  }

  /* ===== Sniper Alley ===== */
  function sniperShooter(room, p, a, el, dt) {
    const mini = room.mini, obs = hazards(mini).obs, t = now();
    if (a.slew == null) { a.slew = 260 + a.sk * 420; a.tgt = -1; a.seen = 0; a.nextShot = t + 1500; a.settle = 0; }
    const runners = room.players.filter(o => o.alive && !o.out && o.id !== p.id);
    if (!runners.length) return;
    let tg = room.players[a.tgt];
    if (!tg || !tg.alive || tg.out || tg.id === p.id || (!visible(obs, tg.x, tg.y) && t - a.seen > 900)) {
      /* go for the visible runner nearest the door, else watch the open ground in front of the door */
      const vis = runners.filter(o => visible(obs, o.x, o.y)).sort((x, y) => y.x - x.x);
      tg = vis.length ? (Math.random() < .7 ? vis[0] : vis[rnd(vis.length)]) : null;
      a.tgt = tg ? tg.id : -1; a.seen = t; a.settle = 0;
    }
    const goal = tg ? { x: tg.x, y: tg.y } : { x: 820, y: 340 };
    const d = Math.hypot(goal.x - mini.aim.x, goal.y - mini.aim.y), st = Math.min(d, a.slew * dt);
    if (d > .5) mini.aim = { x: mini.aim.x + (goal.x - mini.aim.x) / d * st, y: mini.aim.y + (goal.y - mini.aim.y) / d * st };
    if (!tg) return;
    const vis = visible(obs, tg.x, tg.y);
    if (vis) a.seen = t;
    if (d < 14) a.settle += dt; else a.settle = 0;
    /* fire once the dot has settled on a runner in the open (reload is 1.4s, like a human sniper) */
    if (vis && t >= a.nextShot && t - mini.lastShot > 1000 && a.settle >= .15 + (1 - a.sk) * .35) {
      a.nextShot = t + 1400 + Math.random() * 900; a.settle = 0;
      const moving = (mini.botMoved && mini.botMoved[tg.id]) > 2; /* px moved last tick */
      const acc = (.5 + .4 * a.sk) * (moving ? .7 : 1);
      const hit = Math.random() < acc;
      const sx = hit ? tg.x : tg.x + rand(18, 40) * (Math.random() < .5 ? -1 : 1), sy = hit ? tg.y : tg.y + rand(-30, 30);
      mini.lastShot = t;
      broadcast(room, { t: "ev", k: "shot", x: Math.round(sx), y: Math.round(sy) });
      if (hit) killPlayer(room, tg, "shot");
    }
  }
  function sniperRunner(room, p, a, el, dt) {
    const mini = room.mini, hz = hazards(mini), t = now();
    if (a.cov === undefined) { a.cov = null; a.wait = 0; a.stuck = 0; a.lx = p.x; a.ly = p.y; a.speed = 172 * (.8 + .2 * a.sk); }
    const atCover = a.cov && Math.hypot(p.x - a.cov.x, p.y - a.cov.y) < 10;
    const late = el > mini.dur - 12 - a.sk * 4;
    const pickNext = () => {
      const ahead = hz.covers.filter(c => c.x > p.x + 35 && c.x - p.x < 330 && c !== a.cov)
        .map(c => ({ c, s: Math.hypot(c.x - p.x, c.y - p.y) + Math.abs(c.y - p.y) * .4 }))
        .sort((x, y) => x.s - y.s);
      a.cov = ahead.length ? ahead[Math.random() < .3 && ahead.length > 1 ? 1 : 0].c : { x: 930, y: 340, door: true };
    };
    if (!a.cov) pickNext();
    else if (atCover) {
      if (a.arrived !== a.cov) { a.arrived = a.cov; a.wait = t + (late ? 100 : 400 + (1 - a.sk) * 600 + Math.random() * 1400); }
      else if (t >= a.wait) {
        /* leave cover? smart bots break right after a shot or while the dot is elsewhere */
        const aimFar = Math.hypot(mini.aim.x - p.x, mini.aim.y - p.y) > 140, justShot = t - mini.lastShot < 700;
        if (late || (a.sk > .4 ? (justShot || aimFar) : Math.random() < .5)) pickNext();
        else a.wait = t + 150 + Math.random() * 350;
      }
    }
    /* route around obstacles: head for a corner of the first one in the way */
    const tgt = a.cov;
    if (tgt && !atCover) {
      /* keep the current corner waypoint until it is reached, so two equal detours cannot make us dither */
      if (a.wp && (a.wp.to !== tgt || Math.hypot(a.wp.x - p.x, a.wp.y - p.y) < 6)) a.wp = null;
      let gx = tgt.x, gy = tgt.y;
      if (a.wp) { gx = a.wp.x; gy = a.wp.y; }
      else {
        let first = null, ft = 2;
        for (const o of hz.obs) { const u = segHitsRect(p.x, p.y - 8, gx, gy - 8, o, 13); if (u >= 0 && u < ft) { ft = u; first = o; } }
        if (first) {
          const m = 20, cs = [[first.x - m, first.y - m], [first.x + first.w + m, first.y - m], [first.x - m, first.y + first.h + m], [first.x + first.w + m, first.y + first.h + m]];
          let best = null, bs = Infinity;
          for (const c of cs) { /* c is a body point; feet are 8px lower */
            if (c[1] + 8 < SN.BAND.y0 || c[1] + 8 > SN.BAND.y1) continue;
            if (Math.hypot(c[0] - p.x, c[1] - (p.y - 8)) < 10 || segHitsRect(p.x, p.y - 8, c[0], c[1], first, 12) >= 0) continue;
            const sc = Math.hypot(c[0] - p.x, c[1] - (p.y - 8)) + Math.hypot(gx - c[0], gy - 8 - c[1]);
            if (sc < bs) { bs = sc; best = c; }
          }
          if (best) { a.wp = { to: tgt, x: best[0], y: best[1] + 8 }; gx = a.wp.x; gy = a.wp.y; }
        }
      }
      botGo(p, gx, gy, a.speed, dt);
    }
    separate(room, p);
    for (const o of hz.obs) collideRect(p, o.x, o.y, o.w, o.h, 13);
    bound(p, SN.BAND);
    /* unstick: if we barely moved while travelling, sidestep */
    if (tgt && !atCover && Math.hypot(p.x - a.lx, p.y - a.ly) < 1) { if ((a.stuck += dt) > .5) { a.stuck = 0; p.y = clampN(p.y + (Math.random() < .5 ? -24 : 24), SN.BAND.y0, SN.BAND.y1); } } else a.stuck = 0;
    a.lx = p.x; a.ly = p.y;
    if (p.x >= SN.DOOR.x && p.y >= SN.DOOR.y0 && p.y <= SN.DOOR.y1) { p.out = true; broadcast(room, { t: "ev", k: "escaped", id: p.id }); checkEnd(room); }
  }

  /* ===== tick ===== */
  function botTick(room, dt) {
    const mini = room.mini, t = now();
    if (t < mini.startAt || mini.over) return;
    const el = (t - mini.startAt) / 1000;
    if (mini.g === "sniper") {
      /* how far everyone moved since last tick, so the bot sniper can tell who is running */
      const last = mini.botLast || {}; mini.botMoved = {}; mini.botLast = {};
      room.players.forEach(o => { const l = last[o.id]; mini.botMoved[o.id] = l ? Math.hypot(o.x - l.x, o.y - l.y) : 0; mini.botLast[o.id] = { x: o.x, y: o.y }; });
    }
    for (const p of room.players) {
      if (!p.bot || !p.alive || p.out) continue;
      const a = p.ai;
      if (mini.g === "press") pressBot(room, p, a, el, dt);
      else if (mini.g === "belt") beltBot(room, p, a, el, dt);
      else if (mini.g === "laser") laserBot(room, p, a, el, dt);
      else if (mini.g === "sniper") { if (p.id === mini.sniper) sniperShooter(room, p, a, el, dt); else sniperRunner(room, p, a, el, dt); }
      else if (mini.g === "barrel") {
        const others = room.players.filter(o => o !== p && o.alive);
        if (!others.length) continue;
        const h = room.players[mini.holder];
        let tx, ty;
        if (h === p) {
          const n = others.reduce((b, o) => ((o.x - p.x) ** 2 + (o.y - p.y) ** 2 < (b.x - p.x) ** 2 + (b.y - p.y) ** 2 ? o : b));
          tx = n.x; ty = n.y;
        } else if (h && h.alive) {
          const dx = p.x - h.x, dy = p.y - h.y, d = Math.hypot(dx, dy) || 1;
          tx = p.x + dx / d * 80 + (Math.random() - 0.5) * 60; ty = p.y + dy / d * 80 + (Math.random() - 0.5) * 60;
          if (tx < 240 || tx > 720) ty += (p.y < 322 ? 1 : -1) * 60;
        } else { tx = p.x; ty = p.y; }
        botGo(p, clampN(tx, 230, 730), clampN(ty, 190, 460), h === p ? 120 : 125, dt);
      } else if (mini.g === "mines") {
        let vx = 1, vy = (a.ty2 - p.y) / 200;
        if (!a.sloppy) for (const m of mini.mines) {
          if (m.boom) continue;
          const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
          if (d < 52 && m.x > p.x - 20) { vx += dx / (d || 1) * 1.5; vy += (dy === 0 ? 1 : dy / d) * 2.4; }
        }
        if (p.x > 900) vx = -0.2;
        const n = Math.hypot(vx, vy) || 1, sp = p.stage ? 38 : 78;
        p.x = clampN(p.x + vx / n * sp * dt, 40, 940); p.y = clampN(p.y + vy / n * sp * dt, 110, 520);
        p.face = vx < 0 ? -1 : 1;
      } else if (mini.g === "chug") {
        if (mini.won >= 0) continue;
        a.acc += a.rate * dt;
        while (a.acc >= 1 && mini.won < 0) { a.acc--; p.chug++; if (p.chug >= CHUG_GOAL) declareWin(room, p); }
      } else if (mini.g === "sort") {
        p.s = Math.floor(el * a.sRate);
      } else if (mini.g === "dark") {
        const cyc = (mini.dark || (mini.dark = genDark(mini.seed, GAMES.dark.dur))).find(c => el < c.at + c.len);
        if (!cyc) continue;
        if (el >= cyc.warnAt) {
          if (a.cyc !== cyc) {
            a.cyc = cyc;
            const pool = Math.random() < 0.2 ? DARK_BULBS.map((b, i) => i) : cyc.safe;
            a.tb = pool.reduce((b, i) => ((DARK_BULBS[i].x - p.x) ** 2 + (DARK_BULBS[i].y - p.y) ** 2 < (DARK_BULBS[b].x - p.x) ** 2 + (DARK_BULBS[b].y - p.y) ** 2 ? i : b), pool[0]);
            const ang = Math.random() * 6.283, rr = Math.random() * cyc.rad * 0.5;
            a.tx = DARK_BULBS[a.tb].x + Math.cos(ang) * rr; a.ty = DARK_BULBS[a.tb].y + Math.sin(ang) * rr;
            a.spd = 125 + Math.random() * 45;
          }
          botGo(p, a.tx, a.ty, a.spd, dt);
          if (t >= a.nextShot && Math.random() < 0.04) {
            const v = room.players.find(o => o !== p && o.alive && !o.bot && (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < 40 * 40);
            if (v) { a.nextShot = t + 1500; broadcast(room, { t: "ev", k: "shove", id: p.id, x: Math.round(p.x), y: Math.round(p.y) }); }
          }
        } else {
          if (t >= a.retarget) { a.retarget = t + 900 + Math.random() * 1200; const b = DARK_BULBS[rnd(DARK_BULBS.length)]; a.tx = b.x + (Math.random() - 0.5) * 80; a.ty = b.y + (Math.random() - 0.5) * 60; }
          botGo(p, a.tx, a.ty, 95, dt);
        }
        if (el >= cyc.at && !darkSafe(cyc, p.x, p.y)) killPlayer(room, p, "dark");
      }
    }
  }

  /* _test: hazard helpers for offline checks of bot deaths against the schedules */
  return { botInit, botGo, botTick, _test: { pressWaves, beltCrates, crateX, laserBeams, laserHits, sniperObs, visible } };
};
