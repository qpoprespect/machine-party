"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, "public");
const MIN_PLAYERS = 2, MAX_PLAYERS = 5;
const INTRO_MS = 12500, RESULTS_MS = 8000, TICK_MS = 66;
/* briefing: the round waits until every connected player presses READY (bots are ready at once);
   then GO_MS covers the round card + countdown. BRIEF_MAX is a fallback so an AFK player can't hang the match. */
const GO_MS = 6200, BRIEF_MAX = 60000, NOT_YET = 1e15;

const GAMES = {
  press:  { title: "Press Panic",    dur: 40, rule: "The presses are warming up. Stay off the red tiles.", hint: "Move: WASD or arrows" },
  belt:   { title: "Shredder Belt",  dur: 45, rule: "The belt only goes one way. Shove people. Stay out of the shredder.", hint: "Move: WASD or arrows   Shove: SPACE" },
  laser:  { title: "Spin Cycle",     dur: 40, rule: "Something is spinning and it is not friendly. Jump it.", hint: "Move: WASD or arrows   Jump: SPACE" },
  barrel: { title: "Hot Barrel",     dur: 75, rule: "Whoever holds the barrel when it pops is done. Touch someone to pass it.", hint: "Move: WASD or arrows" },
  sniper: { title: "Sniper Alley",   dur: 45, rule: "One of you is the sniper up in the tower. Everyone else must reach the door under it. Hide behind the junk.", hint: "Runners: WASD   Sniper: mouse to look, click to shoot, right-click or Z to scope" },
  mines:  { title: "Dead Ground",    dur: 55, rule: "A minefield. Your sonar pings every 2 seconds. A shredder tractor is coming. Lose your legs once, you crawl. Twice, you're done. Mines hurt everyone nearby.", hint: "Move: WASD or arrows   Keep moving east" },
  chug:   { title: "Chug Off",       dur: 30, rule: "Mash SPACE to chug your beer. First to finish wins. Then everyone smashes their bottle over the winner's head. Winning is a mistake.", hint: "Mash SPACE (or tap ACT)" },
  sort:   { title: "Sort-O-Matic",   dur: 28, rule: "Match the colours to the chutes. Lowest score gets recycled.", hint: "Chutes: A S D  (or J K L, or tap)" },
  dark:   { title: "Last Bulb",      dur: 42, rule: "The bulbs are dying. When the lights go out, be standing under one that's still on. Something lives in the dark.", hint: "Move: WASD or arrows   Shove: SPACE   Flickering = doomed" }
};
function mulberry(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function genMines(seed) {
  const r = mulberry(seed), out = []; let tries = 0;
  while (out.length < 22 && tries++ < 3000) {
    const x = 330 + r() * 580, y = 140 + r() * 360;
    if (out.every(m => (m.x - x) ** 2 + (m.y - y) ** 2 > 72 * 72)) out.push({ x, y, boom: false });
  }
  return out;
}
/* Last Bulb: same schedule as MODES.dark on the client (mulberry === rng) */
const DARK_BULBS = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) DARK_BULBS.push({ x: 180 + c * 200, y: 190 + r * 135 });
function genDark(seed, dur) {
  const r = mulberry(seed), out = []; let t = 2.5, i = 0;
  while (t < dur + 2) {
    const calm = Math.max(0.8, 2.2 - i * 0.15), warn = Math.max(1.7, 2.2 - i * 0.06), len = 1.4;
    const n = Math.max(1, 5 - Math.floor(i * 0.6)), rad = Math.max(50, 84 - i * 4), safe = [];
    while (safe.length < n) { const v = Math.floor(r() * DARK_BULBS.length); if (safe.indexOf(v) < 0) safe.push(v); }
    out.push({ s: t, warnAt: t + calm, at: t + calm + warn, len, safe, rad });
    t += calm + warn + len; i++;
  }
  return out;
}
const darkSafe = (cy, x, y) => cy.safe.some(b => (DARK_BULBS[b].x - x) ** 2 + (DARK_BULBS[b].y - y) ** 2 < cy.rad * cy.rad);
const CHUG_GOAL = 45, NHAT = 15, NCOL = 12;
const look = (v, max, d) => (Number.isInteger(v) && v >= 0 && v < max ? v : d);
const tractorX = t => -90 + 11 * t + 0.17 * t * t;
const ORDER_OVERRIDE = (process.env.MP_ORDER || "").split(",").filter(k => GAMES[k]);
const rooms = new Map();

/* ---------- helpers ---------- */
const now = () => Date.now();
const rnd = n => crypto.randomInt(n);
function makeCode() {
  const L = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  for (;;) { let c = ""; for (let i = 0; i < 4; i++) c += L[rnd(L.length)]; if (!rooms.has(c)) return c; }
}
function cleanName(s) { return String(s || "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 14) || "Worker"; }
const BOT_NAMES = ["Rusty", "Bolt", "Gizmo", "Clank", "Rivet", "Pip", "Cog", "Nut"];
function addBot(room) {
  const used = room.players.map(p => p.name);
  const name = "BOT-" + (BOT_NAMES.find(n => !used.includes("BOT-" + n)) || room.players.length);
  const id = room.players.length;
  room.players.push({ id, name, bot: true, token: "", connected: true, hat: rnd(9), col: rnd(8), bio: rnd(6) + 8 * rnd(4), total: 0, alive: false, x: 0, y: 0, air: 0, face: 1, s: 0 });
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function send(p, msg) { if (p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(msg)); }
function broadcast(room, msg) { const s = JSON.stringify(msg); room.players.forEach(p => { if (p.ws && p.ws.readyState === 1) p.ws.send(s); }); }
const alive = room => room.players.filter(p => p.alive);

/* Keep only the players that pass `keep`, renumber ids 0..n-1, and keep the host
   role on the same player object. If the host is gone (or was somehow a bot), it
   passes to the first connected human, then to any human; -1 if there is none.
   Pending lobby drop timers of removed players are cancelled. */
function reindex(room, keep) {
  const host = room.players.find(p => p.id === room.hostId && !p.bot);
  if (keep) {
    room.players.forEach(p => { if (!keep(p)) { clearTimeout(p.dropTimer); p.dropTimer = null; } });
    room.players = room.players.filter(keep);
  }
  room.players.forEach((p, i) => { p.id = i; });
  const next = host && room.players.includes(host) ? host
    : room.players.find(p => !p.bot && p.connected) || room.players.find(p => !p.bot);
  room.hostId = next ? next.id : -1;
  return next;
}

function roomMsg(room) {
  return {
    t: "room", code: room.code, phase: room.phase, min: MIN_PLAYERS, max: MAX_PLAYERS,
    players: room.players.map(p => ({ id: p.id, name: p.name, bot: !!p.bot, host: p.id === room.hostId, connected: p.connected, hat: p.hat, col: p.col, bio: p.bio, total: p.total }))
  };
}
function pushRoom(room) { room.players.forEach(p => send(p, Object.assign(roomMsg(room), { me: p.id }))); }

function spawns(g, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    if (g === "chug") out.push({ x: Math.round(480 + (i - (n - 1) / 2) * 70), y: 330 });
    else if (g === "mines") out.push({ x: 190 + (i % 2) * 54, y: Math.round(170 + (i / Math.max(1, n - 1)) * 320) });
    else if (g === "sniper") out.push({ x: 48 + (i % 2) * 38, y: Math.round(236 + (i / Math.max(1, n - 1)) * 210) });
    else if (g === "belt") out.push({ x: 560 + (i % 4) * 90, y: 170 + Math.floor(i / 4) * 160 + (i % 4) * 28 });
    /* laser: just behind each beam's sweep (beams start at angles 0 and PI and turn towards +angle),
       alternating sides and spaced outwards, so nobody spawns on a beam and each has ~2s before one arrives */
    else if (g === "laser") { const la = (i % 2 ? Math.PI : 0) - 0.5, r = 150 + Math.floor(i / 2) * 60; out.push({ x: Math.round(480 + Math.cos(la) * r), y: Math.round(330 + Math.sin(la) * r) }); }
    else if (g === "dark") out.push({ x: Math.round(200 + i * (560 / Math.max(1, n - 1))), y: 325 });
    else if (g === "sort") out.push({ x: Math.round(150 + i * ((660) / Math.max(1, n - 1 || 1))), y: 525 });
    else out.push({ x: Math.round(480 + Math.cos(a) * 280), y: Math.round(322 + Math.sin(a) * 150) });
  }
  return out;
}

/* ---------- game flow ---------- */
function startMatch(room) {
  if (room.players.filter(p => p.connected).length < MIN_PLAYERS) return;
  reindex(room, p => p.connected);
  room.players.forEach(p => { p.total = 0; });
  room.order = ORDER_OVERRIDE.length ? ORDER_OVERRIDE : shuffle(Object.keys(GAMES));
  room.idx = 0;
  startMini(room);
}

/* ---- anti-cheat for client-reported results (sniper shots, sort scores) ---- */
const SN_BAND = { y0: 216, y1: 470 }, SN_EYE = [12.2, 4.75, (340 - 322) / 40];
const SN_KINDS = [{ w: 54, h: 54, k: "crate" }, { w: 40, h: 40, k: "barrel" }, { w: 96, h: 30, k: "shelf" }, { w: 64, h: 44, k: "junk" }, { w: 50, h: 70, k: "stack" }, { w: 70, h: 34, k: "pallet" }];
const SN_HH = { stack: 2.4, shelf: 1.7, pallet: 0.9, barrel: 1.3 };
/* body points the client raycasts against: [height, sphere radius] */
const SN_BODY = [[1.68, 0.4], [1.05, 0.55], [0.4, 0.45]];
const SHOT_TOL = 40, POS_HIST_MS = 600;
/* port of the obstacle generation in MODES.sniper (public/index.html); world boxes in metres */
function genSniperObs(seed) {
  const r = mulberry(seed), obs = []; let tries = 0;
  while (obs.length < 17 && tries < 400) {
    tries++;
    const kd = SN_KINDS[Math.floor(r() * SN_KINDS.length)], x = 150 + r() * (700 - kd.w), y = SN_BAND.y0 + 30 + r() * (SN_BAND.y1 - SN_BAND.y0 - 60 - kd.h);
    if (obs.some(o => x < o.x + o.w + 44 && x + kd.w > o.x - 44 && y < o.y + o.h + 44 && y + kd.h > o.y - 44)) continue;
    obs.push({ x, y, w: kd.w, h: kd.h, k: kd.k, hh: SN_HH[kd.k] || 1.4 });
  }
  obs.forEach(o => { o.min = [(o.x - 480) / 40, 0, (o.y - 322) / 40]; o.max = [(o.x + o.w - 480) / 40, o.hh, (o.y + o.h - 322) / 40]; });
  return obs;
}
/* slab test: does the segment a->b pass through the box before reaching b? */
function segHitsBox(a, b, mn, mx) {
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i++) {
    const d = b[i] - a[i];
    if (Math.abs(d) < 1e-9) { if (a[i] < mn[i] || a[i] > mx[i]) return false; continue; }
    let u = (mn[i] - a[i]) / d, v = (mx[i] - a[i]) / d;
    if (u > v) { const w = u; u = v; v = w; }
    if (u > t0) t0 = u;
    if (v < t1) t1 = v;
    if (t0 > t1) return false;
  }
  return t1 >= 0 && t0 < 0.999;
}
/* true if some part of a runner standing at (x, y) is visible from the tower eye */
function runnerExposed(obs, x, y) {
  const wx = (x - 480) / 40, wz = (y - 322) / 40;
  return SN_BODY.some(([h, rad]) => [0, -0.6, 0.6].some(k => {
    const pt = [wx, h, wz + k * rad];
    return !obs.some(o => segHitsBox(SN_EYE, pt, o.min, o.max));
  }));
}
function trackPos(p) {
  const t = now();
  if (!p.hist) p.hist = [];
  p.hist.push({ t, x: p.x, y: p.y });
  while (p.hist.length && t - p.hist[0].t > POS_HIST_MS) p.hist.shift();
}
/* a shot at target o, reported at (x, y), is accepted if some recent position of o is near the
   reported point and exposed to the tower (allows for latency between the sniper's view and ours) */
function shotPlausible(mini, o, x, y) {
  if (!isFinite(x) || !isFinite(y)) return false;
  if (!mini.obs) mini.obs = genSniperObs(mini.seed);
  const t = now(), cand = [{ x: o.x, y: o.y }].concat((o.hist || []).filter(h => t - h.t <= POS_HIST_MS));
  return cand.some(c => Math.hypot(c.x - x, c.y - y) <= SHOT_TOL && runnerExposed(mini.obs, c.x, c.y));
}
/* sort: an item can be sorted once it is inside the press zone (x <= 940); mirrors MODES.sort */
function sortReachable(mini, tSec) {
  if (!mini.sortT0) {
    const t0s = []; let tt = 1.2, i = 0;
    while (tt < mini.dur) { t0s.push(tt); tt += Math.max(0.5, 1.05 - i * 0.028); i++; }
    mini.sortT0 = t0s;
  }
  const D = t => { t = Math.max(0, t); return 300 * t + 3 * t * t; };
  return mini.sortT0.filter(t0 => t0 <= tSec && D(tSec) - D(t0) >= 40).length;
}
const SORT_SLACK = 2, SORT_STEP = 3;
function sortScore(mini, p, s) {
  const cap = sortReachable(mini, (now() - mini.startAt) / 1000 + 0.5) + SORT_SLACK;
  const want = Math.max(-99, Math.min(cap, Math.round(s)));
  return Math.max(p.s - SORT_STEP, Math.min(p.s + SORT_STEP, want));
}

function startMini(room) {
  const g = room.order[room.idx], def = GAMES[g], n = room.players.length;
  const sp = spawns(g, n), startAt = NOT_YET;
  room.phase = "mini";
  room.players.forEach((p, i) => { p.ready = !!p.bot || !p.connected; p.alive = p.connected; p.out = false; p.deathAt = null; p.s = 0; p.x = sp[i].x; p.y = sp[i].y; p.air = 0; p.face = 1; p.lastShove = 0; p.stage = 0; p.inv = 0; p.chug = 0; p.lastTap = 0; if (p.bot) p.ai = botInit(def); });
  const mini = { brief: true, briefAt: now(), g, seed: rnd(2147483647), startAt, dur: def.dur, over: false, endTimer: null, deaths: [], holder: null, fuseEnd: 0, fuseLen: 12000, graceUntil: 0, won: -1, sniper: -1, aim: { x: 480, y: 340 }, lastShot: 0 };
  if (g === "mines") mini.mines = genMines(mini.seed);
  if (g === "sniper") { const c = room.players.filter(p => p.alive); mini.sniper = c.length ? c[rnd(c.length)].id : 0; }
  room.mini = mini;
  mini.msg = {
    t: "mini", g, title: def.title, rule: def.rule, hint: def.hint, seed: mini.seed, startAt, dur: def.dur,
    idx: room.idx, total: room.order.length, introLen: INTRO_MS / 1000, spawns: sp, sniper: mini.sniper, now: now(), brief: true, ready: readyIds(room)
  };
  room.players.forEach(p => send(p, Object.assign({}, mini.msg, { now: now() })));
  if (g === "barrel") {
    const a = alive(room);
    mini.holder = a[rnd(a.length)].id;
    mini.fuseEnd = startAt + mini.fuseLen;
  }
  room.players.filter(p => !p.alive).forEach(p => killPlayer(room, p, "quit", true));
  pushRoom(room);
}
const readyIds = room => room.players.filter(p => p.ready).map(p => p.id);
function markReady(room, p) {
  const mini = room.mini;
  if (!mini || !mini.brief || p.ready) return;
  p.ready = true; mini.msg.ready = readyIds(room);
  broadcast(room, { t: "ready", ids: mini.msg.ready });
  checkReady(room);
}
function checkReady(room) {
  const mini = room.mini;
  if (!mini || !mini.brief || mini.over) return;
  if (!room.players.every(p => p.ready || !p.connected) && now() - mini.briefAt < BRIEF_MAX) return;
  const startAt = now() + GO_MS, def = GAMES[mini.g];
  mini.brief = false; mini.startAt = startAt;
  mini.msg.brief = false; mini.msg.startAt = startAt; mini.msg.ready = room.players.map(p => p.id);
  if (mini.g === "barrel") mini.fuseEnd = startAt + mini.fuseLen;
  mini.timer = setTimeout(() => endMini(room), GO_MS + def.dur * 1000 + 600);
  broadcast(room, { t: "go", startAt, now: now() });
}

/* ---------- bots (see bots.js) ---------- */
const { botInit, botTick } = require("./bots")({ killPlayer, broadcast, checkEnd, declareWin, now, rnd, mulberry, CHUG_GOAL, GAMES, genDark, darkSafe, DARK_BULBS });
function killPlayer(room, p, cause, silent) {
  const mini = room.mini;
  if (!p.alive && !silent) return;
  p.alive = false; p.deathAt = now();
  const ev = { t: "died", id: p.id, cause, x: p.x, y: p.y };
  mini.deaths.push(ev);
  if (!silent) broadcast(room, ev);
  if (mini.g === "barrel" && mini.holder === p.id) pickHolder(room);
  checkEnd(room);
}
function hurt(room, p, src) {
  if (!p.alive || now() < p.inv) return;
  p.stage++; p.inv = now() + (src === "mow" ? 1600 : 1200);
  if (p.stage >= 2) killPlayer(room, p, src === "mow" ? "mow" : "mine");
  else broadcast(room, { t: "ev", k: "maim", id: p.id, src, x: Math.round(p.x), y: Math.round(p.y) });
}
function declareWin(room, p) {
  const mini = room.mini;
  if (!mini || mini.won >= 0 || mini.over) return;
  mini.won = p.id;
  broadcast(room, { t: "ev", k: "chugwin", id: p.id });
  mini.smashTimer = setTimeout(() => {
    if (mini.over) return;
    broadcast(room, { t: "ev", k: "smash", id: p.id });
    killPlayer(room, p, "bottle");
    if (!mini.endTimer) mini.endTimer = setTimeout(() => endMini(room), 2800);
  }, 2800);
}
function checkEnd(room) {
  const mini = room.mini;
  if (!mini || mini.over || mini.endTimer || mini.g === "sort") return;
  if (mini.g === "sniper") {
    const sn = room.players[mini.sniper];
    const left = room.players.filter(p => p.alive && !p.out && p.id !== mini.sniper).length;
    if (left === 0 || !sn || !sn.alive) mini.endTimer = setTimeout(() => endMini(room), 1800);
    return;
  }
  if (alive(room).length <= 1) mini.endTimer = setTimeout(() => endMini(room), 2400);
}
function pickHolder(room) {
  const mini = room.mini, a = alive(room);
  if (a.length < 2) { mini.holder = -1; return; }
  mini.holder = a[rnd(a.length)].id;
  mini.fuseLen = Math.max(4500, mini.fuseLen * 0.8);
  mini.fuseEnd = Math.max(now(), mini.startAt) + mini.fuseLen + 1200;
  mini.graceUntil = now() + 1500;
}

function endMini(room) {
  const mini = room.mini;
  if (!mini || mini.over) return;
  mini.over = true;
  clearTimeout(mini.timer); clearTimeout(mini.endTimer); clearTimeout(mini.smashTimer);
  if (mini.g === "sort") {
    const live = alive(room);
    if (live.length) {
      const min = Math.min.apply(null, live.map(p => p.s));
      const max = Math.max.apply(null, live.map(p => p.s));
      if (min !== max) live.filter(p => p.s === min).forEach(p => killPlayer(room, p, "recycled"));
    }
  }
  if (mini.g === "sniper") {
    const sn = room.players[mini.sniper];
    if (sn && sn.alive) room.players.filter(p => p.alive && !p.out && p.id !== mini.sniper).forEach(p => killPlayer(room, p, "late"));
  }
  /* points = how many players you outlasted; deaths within 300ms count as simultaneous */
  const dead = room.players.filter(p => !p.alive && p.deathAt).sort((a, b) => a.deathAt - b.deathAt);
  const groups = []; let last = -1e12;
  dead.forEach(p => { if (p.deathAt - last > 300) groups.push([]); groups[groups.length - 1].push(p); last = p.deathAt; });
  let before = 0;
  const gain = {};
  groups.forEach(gr => { gr.forEach(p => { gain[p.id] = before; }); before += gr.length; });
  room.players.forEach(p => { if (p.alive) gain[p.id] = dead.length; if (gain[p.id] == null) gain[p.id] = 0; p.total += gain[p.id]; });
  const rows = room.players.map(p => ({ id: p.id, gain: gain[p.id], total: p.total, alive: p.alive }));
  mini.results = { t: "results", g: mini.g, title: GAMES[mini.g].title, rows, idx: room.idx, total: room.order.length, nextIn: RESULTS_MS };
  room.phase = "results";
  broadcast(room, mini.results);
  pushRoom(room);
  room.nextTimer = setTimeout(() => {
    room.idx++;
    if (room.idx >= room.order.length) finishMatch(room); else startMini(room);
  }, RESULTS_MS);
}

function finishMatch(room) {
  room.phase = "final";
  const rows = room.players.map(p => ({ id: p.id, name: p.name, total: p.total, hat: p.hat, col: p.col })).sort((a, b) => b.total - a.total);
  room.finalMsg = { t: "final", rows };
  broadcast(room, room.finalMsg);
  pushRoom(room);
}

/* ---------- tick: snapshots and barrel logic ---------- */
function tickRoom(room) {
  if (room.phase !== "mini" || !room.mini) return;
  const mini = room.mini, t = now();
  if (mini.brief) checkReady(room); /* picks up disconnects and the AFK fallback */
  if (mini.g === "barrel" && t >= mini.startAt && !mini.over) {
    let h = room.players[mini.holder];
    if (!h || !h.alive) { pickHolder(room); h = room.players[mini.holder]; }
    if (h && h.alive) {
      if (t >= mini.fuseEnd) {
        killPlayer(room, h, "boom");
      } else if (t >= mini.graceUntil) {
        for (const o of room.players) {
          if (o === h || !o.alive) continue;
          const dx = o.x - h.x, dy = o.y - h.y;
          if (dx * dx + dy * dy < 40 * 40) { mini.holder = o.id; mini.graceUntil = t + 900; break; }
        }
      }
    }
  }
  if (mini.g === "chug" && t >= mini.startAt + 22000 && mini.won < 0 && !mini.over) {
    const a = alive(room);
    if (a.length) declareWin(room, a.slice().sort((x, y) => y.chug - x.chug)[0]);
  }
  if (mini.g === "mines" && t >= mini.startAt && !mini.over) {
    const tt = (t - mini.startAt) / 1000, fx = tractorX(tt);
    mini.mines.forEach((m, i) => {
      if (m.boom) return;
      const stepper = room.players.find(p => p.alive && (p.x - m.x) ** 2 + (p.y - m.y) ** 2 < 24 * 24);
      if (!stepper) return;
      m.boom = true;
      broadcast(room, { t: "ev", k: "boom", i, x: Math.round(m.x), y: Math.round(m.y) });
      room.players.forEach(p => { if (p.alive && (p.x - m.x) ** 2 + (p.y - m.y) ** 2 < 78 * 78) hurt(room, p, "mine"); });
    });
    room.players.forEach(p => { if (p.alive && p.x < fx) hurt(room, p, "mow"); });
  }
  if (room.players.some(p => p.bot)) botTick(room, TICK_MS / 1000);
  const snap = { t: "snap", p: room.players.map(p => [p.id, Math.round(p.x), Math.round(p.y), p.air, p.face, p.s, p.out ? 2 : p.alive ? 1 : 0, p.stage | 0]), now: t };
  if (mini.g === "barrel") snap.b = { h: mini.holder, fe: mini.fuseEnd };
  if (mini.g === "chug") snap.b = { c: room.players.map(p => p.chug | 0), w: mini.won };
  if (mini.g === "sniper") snap.b = { ax: Math.round(mini.aim.x), ay: Math.round(mini.aim.y) };
  broadcast(room, snap);
}

/* ---------- connections ---------- */
function attach(room, p, ws) {
  if (p.ws && p.ws !== ws) { try { p.ws.close(); } catch (e) {} }
  p.ws = ws; p.connected = true; clearTimeout(p.dropTimer);
  ws.room = room; ws.player = p;
  send(p, { t: "joined", code: room.code, token: p.token, me: p.id });
  pushRoom(room);
  if (room.phase === "mini" && room.mini) {
    send(p, Object.assign({}, room.mini.msg, { now: now() }));
    room.mini.deaths.forEach(ev => send(p, Object.assign({ replay: 1 }, ev)));
  } else if (room.phase === "results" && room.mini && room.mini.results) send(p, room.mini.results);
  else if (room.phase === "final" && room.finalMsg) send(p, room.finalMsg);
}

function removeFromLobby(room, p) {
  if (!room.players.includes(p)) return;
  if (!reindex(room, x => x !== p)) { room.players.forEach(x => clearTimeout(x.dropTimer)); rooms.delete(room.code); return; }
  pushRoom(room);
}

function onMessage(ws, raw) {
  let m; try { m = JSON.parse(raw); } catch (e) { return; }
  if (!m || typeof m.t !== "string") return;
  const tmp = { ws };

  if (m.t === "ping") return send(tmp, { t: "pong", c: m.c, s: now() });
  if (m.t === "create") {
    const code = makeCode();
    const p = { id: 0, name: cleanName(m.name), token: crypto.randomBytes(12).toString("hex"), connected: true, hat: look(m.hat, NHAT, 0), col: look(m.col, NCOL, 0), bio: look(m.bio, 32, 0), total: 0, alive: false, x: 0, y: 0, air: 0, face: 1, s: 0 };
    const room = { code, players: [p], hostId: 0, phase: "lobby", born: now(), mini: null };
    for (let i = 0, nb = Math.min(4, Math.max(0, m.bots | 0)); i < nb; i++) addBot(room);
    rooms.set(code, room); attach(room, p, ws); return;
  }
  if (m.t === "join") {
    const room = rooms.get(String(m.code || "").toUpperCase().trim());
    if (!room) return send(tmp, { t: "error", msg: "No room with that code. Check the letters." });
    if (room.phase !== "lobby") return send(tmp, { t: "error", msg: "That match is already running." });
    if (room.players.length >= MAX_PLAYERS) return send(tmp, { t: "error", msg: "That room is full (5 players)." });
    const id = room.players.length;
    const p = { id, name: cleanName(m.name), token: crypto.randomBytes(12).toString("hex"), connected: true, hat: look(m.hat, NHAT, id % 9), col: look(m.col, NCOL, id % 8), bio: look(m.bio, 32, (id * 11) % 32), total: 0, alive: false, x: 0, y: 0, air: 0, face: 1, s: 0 };
    room.players.push(p); attach(room, p, ws); return;
  }
  if (m.t === "rejoin") {
    const room = rooms.get(String(m.code || "").toUpperCase());
    const p = room && room.players.find(x => x.token === m.token);
    if (!p) return send(tmp, { t: "gone" });
    attach(room, p, ws); return;
  }

  const room = ws.room, p = ws.player;
  if (!room || !p) return;
  const mini = room.mini, playing = room.phase === "mini" && mini && !mini.over;

  if (m.t === "start" && p.id === room.hostId && room.phase === "lobby") {
    if (room.players.filter(x => x.connected).length < MIN_PLAYERS) return send(p, { t: "error", msg: "You need at least 2 players." });
    startMatch(room);
  } else if (m.t === "addbot" && p.id === room.hostId && room.phase === "lobby") {
    if (room.players.length >= MAX_PLAYERS) return send(p, { t: "error", msg: "The room is full." });
    addBot(room); pushRoom(room);
  } else if (m.t === "kickbot" && p.id === room.hostId && room.phase === "lobby") {
    const b = room.players.slice().reverse().find(x => x.bot);
    if (b) { reindex(room, x => x !== b); pushRoom(room); }
  } else if (m.t === "pos" && playing && p.alive) {
    const x = +m.x, y = +m.y;
    if (isFinite(x) && isFinite(y)) { p.x = Math.max(-40, Math.min(1000, x)); p.y = Math.max(0, Math.min(540, y)); if (mini.g === "sniper") trackPos(p); }
    p.air = m.a ? 1 : 0; p.face = m.f < 0 ? -1 : 1;
    if (mini.g === "sniper" && p.id === mini.sniper && isFinite(+m.ax) && isFinite(+m.ay)) mini.aim = { x: Math.max(0, Math.min(960, +m.ax)), y: Math.max(0, Math.min(540, +m.ay)) };
    if (mini.g === "sort" && isFinite(+m.s)) p.s = sortScore(mini, p, +m.s);
  } else if (m.t === "chug" && playing && mini.g === "chug" && p.alive && mini.won < 0 && now() >= mini.startAt && now() - p.lastTap >= 45) {
    p.lastTap = now(); p.chug++;
    if (p.chug >= CHUG_GOAL) declareWin(room, p);
  } else if (m.t === "die" && playing && p.alive && now() >= mini.startAt - 300) {
    const ok = { press: ["squish"], belt: ["shred"], laser: ["laser"], dark: ["dark"] }[mini.g];
    if (ok && ok.includes(m.cause)) killPlayer(room, p, m.cause);
  } else if (m.t === "shoot" && playing && mini.g === "sniper" && p.id === mini.sniper && p.alive && now() >= mini.startAt && now() - mini.lastShot > 1000) {
    mini.lastShot = now();
    const ids = Array.isArray(m.ids) ? m.ids.slice(0, 1) : [];
    broadcast(room, { t: "ev", k: "shot", x: Math.round(+m.x) || 0, y: Math.round(+m.y) || 0 });
    ids.forEach(id => { const o = room.players[id | 0]; if (o && o.alive && !o.out && o.id !== mini.sniper && shotPlausible(mini, o, +m.x, +m.y)) killPlayer(room, o, "shot"); });
  } else if (m.t === "escape" && playing && mini.g === "sniper" && p.alive && !p.out && p.id !== mini.sniper && p.x > 860 && now() >= mini.startAt) {
    p.out = true;
    broadcast(room, { t: "ev", k: "escaped", id: p.id });
    checkEnd(room);
  } else if (m.t === "ev" && playing && p.alive && m.k === "shove" && mini.g === "belt") {
    if (now() - p.lastShove > 500) { p.lastShove = now(); room.players.forEach(o => { if (o !== p) send(o, { t: "ev", k: "shove", id: p.id, x: Math.round(p.x), y: Math.round(p.y) }); }); }
  } else if (m.t === "ev" && playing && p.alive && m.k === "shove" && mini.g === "dark") {
    if (now() - p.lastShove > 500) { p.lastShove = now(); room.players.forEach(o => { if (o !== p) send(o, { t: "ev", k: "shove", id: p.id, x: Math.round(p.x), y: Math.round(p.y) }); }); }
  } else if (m.t === "ready" && room.phase === "mini" && mini && mini.brief) {
    markReady(room, p);
  } else if (m.t === "again" && p.id === room.hostId && room.phase === "final") {
    clearTimeout(room.nextTimer);
    reindex(room, x => x.connected);
    room.players.forEach(x => { x.total = 0; });
    room.phase = "lobby"; room.mini = null; pushRoom(room);
  } else if (m.t === "leave") {
    ws.room = null; ws.player = null; p.connected = false;
    if (room.phase === "lobby") removeFromLobby(room, p);
    else { if (playing && p.alive) killPlayer(room, p, "quit"); pushRoom(room); }
  }
}

function onClose(ws) {
  const room = ws.room, p = ws.player;
  if (!room || !p || p.ws !== ws) return;
  p.connected = false;
  if (room.phase === "lobby") {
    clearTimeout(p.dropTimer);
    p.dropTimer = setTimeout(() => {
      p.dropTimer = null;
      if (!p.connected && room.phase === "lobby" && rooms.get(room.code) === room && room.players.includes(p)) removeFromLobby(room, p);
    }, 30000);
  } else if (room.phase === "mini" && room.mini && !room.mini.over && p.alive) {
    killPlayer(room, p, "quit");
  }
  pushRoom(room);
}

/* ---------- http + websocket ---------- */
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".m4a": "audio/mp4", ".wav": "audio/wav" };
const server = http.createServer((req, res) => {
  const url = req.url.split("?")[0];
  if (url === "/healthz") { res.writeHead(200, { "content-type": "text/plain" }); return res.end("ok"); }
  const file = path.normalize(path.join(PUBLIC, url === "/" ? "index.html" : url === "/favicon.ico" ? "favicon.png" : url));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("Not found"); }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(buf);
  });
});
const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 8 * 1024 });
wss.on("connection", ws => {
  ws.isAlive = true;
  ws.on("pong", () => { ws.isAlive = true; });
  ws.on("message", raw => onMessage(ws, raw.toString()));
  ws.on("close", () => onClose(ws));
  ws.on("error", () => {});
});
setInterval(() => { wss.clients.forEach(ws => { if (!ws.isAlive) return ws.terminate(); ws.isAlive = false; try { ws.ping(); } catch (e) {} }); }, 25000);
setInterval(() => rooms.forEach(tickRoom), TICK_MS);
setInterval(() => {
  const t = now();
  rooms.forEach((room, code) => {
    if (room.players.some(p => p.connected && !p.bot)) room.last = t;
    else if (t - (room.last || room.born) > 10 * 60 * 1000) { clearTimeout(room.nextTimer); if (room.mini) { clearTimeout(room.mini.timer); clearTimeout(room.mini.endTimer); } rooms.delete(code); }
  });
}, 60000);

server.listen(PORT, () => console.log("Death Party listening on " + PORT));
