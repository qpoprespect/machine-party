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
  belt:   { title: "Shredder Belt",  dur: 55, rule: "A small conveyor over a pit of saws. The belt drags you into the shredder and crates ride in from the other end, right across the whole belt. Step off the side and you fall in the saws. Shove people.", hint: "Move: WASD or arrows   Shove: SPACE" },
  laser:  { title: "Spin Cycle",     dur: 40, rule: "Run around freely. Then lasers grow out of the middle one by one and start to spin. Jump them. They keep spinning faster and faster.", hint: "Move: WASD or arrows   Jump: SPACE" },
  barrel: { title: "Hot Barrel",     dur: 75, rule: "Whoever holds the barrel when it pops is done. Touch someone to pass it.", hint: "Move: WASD or arrows" },
  sniper: { title: "Sniper Trench",   dur: 95, rule: "A prison break. Everyone runs up a long trench full of cover towards the gate. One of you is the sniper in the tower above the woods. Hide behind the cover, then run.", hint: "Runners: WASD   Sniper: mouse to look, click to shoot, right-click or Z to scope" },
  shower: { title: "Shower Time",   dur: 57, rule: "Four showers, far apart. Walk into one and stand there. When the timer runs out you freeze. Anyone not in a shower dies. The giant then picks a shower. Anyone inside it dies. ", hint: "Move: WASD or arrows   Stand inside a shower stall" },
  mines:  { title: "Dead Ground",    dur: 60, rule: "A long minefield with a shredder tractor behind you. Press SPACE to fire your sonar and spot the mines. Lose your legs once, you crawl. Twice, you're done. Mines hurt everyone nearby. Reach the exit truck at the far end to survive.", hint: "Move: WASD or arrows   Sonar: SPACE (or the button)" },
  chug:   { title: "Chug Off",       dur: 30, rule: "Mash SPACE to chug your beer. First to finish wins the round. Everyone who lost smashes their bottle over the winner's head, and the winner takes it.", hint: "Mash SPACE (or tap ACT)" },
  sort:   { title: "Sort-O-Matic",   dur: 28, rule: "Match the colours to the chutes. Lowest score gets recycled.", hint: "Chutes: A S D  (or J K L, or tap)" },
  roulette: { title: "Russian Roulette", dur: 140, rule: "A table in a sewer. One of you holds the gun, and everyone else goes blind. One chamber is live, the rest are blanks. Shoot yourself and hit a blank and you go again. Shoot someone else and miss, and the gun goes to someone at random. Last one alive wins.", hint: "Gun holder: click a player or press 1-5.  Press SPACE to shoot yourself." },
  yard:   { title: "Prison Yard Riot", dur: 70, rule: "Lights out in the yard. Grab a brick off the ground and throw it at someone: one hit and they're done. A searchlight sweeps the yard, and the guard in the tower shoots anyone he keeps in the beam. Last one standing wins.", hint: "Move: WASD or arrows   Throw: SPACE (or click where to throw)" },
  chair:  { title: "Execution Chair", dur: 150, rule: "Five levers on the wall and one of them is wired to the chair. Whoever is in the chair pulls a lever. Pull the live one and you fry. Pull a dead one and it's burned out, and you pick who sits down next. Every burned lever makes the next seat worse.", hint: "Pull: click a lever or press 1-5   Pick the next victim: click them or press 1-5" },
  dark:   { title: "Last Bulb",      dur: 42, rule: "The bulbs are dying. When the lights go out, be standing under one that's still on. Something lives in the dark.", hint: "Move: WASD or arrows   Shove: SPACE   Flickering = doomed" }
};
function mulberry(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/* Shower Time: stall i is centred at 200+140i (half width 62), y 110..292; the cycle timeline is shared with the client */
const SH_CYC = 4, shCx = i => 135 + 230 * i;
function shT(c) {
  let start = 0, lock = 10, strike = 13.8;
  for (let i = 1; i <= c; i++) { start = strike + 2.6; lock = start + 6.5; strike = lock + 3.8; }
  return { start, lock, strike, next: strike + 2.6 };
}
function shStall(p) { for (let i = 0; i < 4; i++) if (Math.abs(p.x - shCx(i)) < 62 && p.y > 110 && p.y < 292) return i; return -1; }
const SN0 = -3000;
/* Sniper Trench cover, generated from the seed exactly like the client does, so the server can tell who is really hidden */
function genSnObs(seed) {
  const r = mulberry(seed), obs = []; const kinds=[{w:54,h:54,k:"crate",hh:2.4},{w:54,h:54,k:"crate",hh:2.4},{w:96,h:34,k:"bags",hh:1.3},{w:96,h:34,k:"bags",hh:1.3},{w:96,h:34,k:"bags",hh:1.3},{w:60,h:46,k:"drums",hh:2.1},{w:60,h:46,k:"drums",hh:2.1},{w:60,h:46,k:"drums",hh:2.1},{w:50,h:60,k:"stack",hh:3.0},{w:92,h:40,k:"cart",hh:1.7},{w:92,h:40,k:"cart",hh:1.7},{w:80,h:36,k:"slab",hh:1.8},{w:80,h:40,k:"planks",hh:1.0},{w:64,h:44,k:"junk",hh:2.4}];
  const Y0 = 216, Y1 = 470, x0 = SN0 + 190, x1 = 850, N = 220, step = (x1 - x0) / N; let band = 1;
  for (let i = 0; i < N; i++) {
    for (let tr = 0; tr < 14; tr++) {
      const kd = kinds[Math.floor(r() * kinds.length)];
      band = (band + 1 + Math.floor(r() * 2)) % 3;
      const x = Math.min(x1 - kd.w, x0 + (i + r()) * step), sp = (Y1 - Y0 - 12 - kd.h) / 3, y = Y0 + 6 + band * sp + r() * sp;
      let ok = true;
      for (let j = Math.max(0, obs.length - 14); j < obs.length && ok; j++) { const o = obs[j]; if (x < o.x + o.w + 40 && x + kd.w > o.x - 40 && y < o.y + o.h + 40 && y + kd.h > o.y - 40) ok = false; }
      if (ok) { obs.push({ x, y, w: kd.w, h: kd.h, k: kd.k, hh: kd.hh }); break; }
    }
  }
  return obs;
}
/* the sniper's eye is at (968,340), 4.75 up. A target at (px,py) is covered if some obstacle's top is still above the sight line where it leaves the box */
const SN_EYE = { x: 968, y: 340, h: 4.75 };
function snHidden(obs, px, py, th) {
  const dx = px - SN_EYE.x, dy = py - SN_EYE.y;
  for (const o of obs) {
    let u0 = 0, u1 = 1;
    const clip = (p, q) => { if (p === 0) return q >= 0; const t = q / p; if (p < 0) { if (t > u1) return false; if (t > u0) u0 = t; } else { if (t < u0) return false; if (t < u1) u1 = t; } return true; };
    if (clip(-dx, SN_EYE.x - o.x) && clip(dx, o.x + o.w - SN_EYE.x) && clip(-dy, SN_EYE.y - o.y) && clip(dy, o.y + o.h - SN_EYE.y)) {
      if (u1 > u0 && SN_EYE.h + (th - SN_EYE.h) * u1 < o.hh) return true;
    }
  }
  return false;
}
function snAmmo(mini) { if (mini.reloadUntil && now() >= mini.reloadUntil) { mini.ammo = 5; mini.reloadUntil = 0; } return mini.reloadUntil ? 0 : mini.ammo; }
function snHit(room, o) { if ((o.stage | 0) >= 1) killPlayer(room, o, "shot"); else { o.stage = 1; broadcast(room, { t: "ev", k: "maim", id: o.id, src: "shot", x: Math.round(o.x), y: Math.round(o.y) }); } }
const snVisible = (obs, p) => (p.cr ? [1.0, 0.4] : [1.7, 1.05, 0.4]).some(th => !snHidden(obs, p.x, p.y, th)); /* Sniper Alley start line; keep in step with the client */
const MLEN = 2900, MEXIT = 2620; /* keep in step with the client */
function genMines(seed) {
  const r = mulberry(seed), out = []; let tries = 0;
  while (out.length < 84 && tries++ < 12000) {
    const x = 330 + r() * (MLEN - 330 - 480), e = r(), y = e < 0.17 ? 128 + r() * 30 : e > 0.83 ? 486 + r() * 30 : 128 + r() * 388;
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
const tractorX = t => -200 + 50 * t + 0.3 * t * t;
const NGAMES = +(process.env.MP_GAMES || 5), ROUNDS = +(process.env.MP_ROUNDS || 1); /* a match = 5 random mini-games (set MP_ROUNDS to repeat each) */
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

function roomMsg(room) {
  return {
    t: "room", code: room.code, phase: room.phase, min: MIN_PLAYERS, max: MAX_PLAYERS,
    off: room.off || [], games: Object.keys(GAMES).map(k => ({ k, title: GAMES[k].title })),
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
    else if (g === "shower") out.push({ x: Math.round(480 + (i - (n - 1) / 2) * 90), y: 430 });
    else if (g === "sniper") out.push({ x: SN0 + 24 + (i % 2) * 38, y: Math.round(236 + (i / Math.max(1, n - 1)) * 210) });
    else if (g === "roulette") { const seat = ({ 1: [0], 2: [0, 2], 3: [0, 2, 3], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4] })[Math.min(5, n)][i % 5], sa = seat / 5 * Math.PI * 2 - Math.PI / 2; out.push({ x: Math.round(480 + Math.cos(sa) * 84), y: Math.round(322 + Math.sin(sa) * 84) }); }
    else if (g === "chair") { const f = n === 1 ? 0.5 : i / (n - 1), aa = Math.PI * (0.14 + 0.72 * f); out.push({ x: Math.round(480 + Math.cos(aa) * 250), y: Math.round(300 + Math.sin(aa) * 125) }); }
    else if (g === "yard") out.push({ x: Math.round(480 + Math.cos(a) * 300), y: Math.round(322 + Math.sin(a) * 170) });
    else if (g === "belt") out.push({ x: 660 + (i % 2) * 50, y: 246 + i * 32 });
    else if (g === "laser") out.push({ x: Math.round(480 + Math.cos(a) * 190), y: Math.round(322 + Math.sin(a) * 140) });
    else if (g === "dark") out.push({ x: Math.round(200 + i * (560 / Math.max(1, n - 1))), y: 325 });
    else if (g === "sort") out.push({ x: Math.round(150 + i * ((660) / Math.max(1, n - 1 || 1))), y: 525 });
    else out.push({ x: Math.round(480 + Math.cos(a) * 280), y: Math.round(322 + Math.sin(a) * 150) });
  }
  return out;
}

/* ---------- game flow ---------- */
function startMatch(room) {
  room.players = room.players.filter(p => p.connected);
  if (room.players.length < MIN_PLAYERS) return;
  room.players.forEach((p, i) => { p.id = i; p.total = 0; });
  if (!room.players.some(p => p.id === room.hostId)) room.hostId = 0;
  const pool = Object.keys(GAMES).filter(k => !(room.off || []).includes(k));
  let picks = ORDER_OVERRIDE.length ? ORDER_OVERRIDE : [];
  if (!picks.length) { /* five different games when the pool allows it; a small pool just repeats games */
    while (picks.length < NGAMES) picks = picks.concat(shuffle(pool.length ? pool : Object.keys(GAMES)));
    picks = picks.slice(0, NGAMES);
  }
  room.order = []; room.meta = [];
  picks.forEach((g, gi) => { for (let ri = 0; ri < ROUNDS; ri++) { room.order.push(g); room.meta.push({ gi, ri, games: picks.length, rounds: ROUNDS }); } });
  room.idx = 0;
  startMini(room);
}

function startMini(room) {
  const g = room.order[room.idx], def = GAMES[g], n = room.players.length;
  const sp = spawns(g, n), startAt = NOT_YET;
  room.phase = "mini";
  room.players.forEach((p, i) => { p.ready = !!p.bot || !p.connected; p.alive = p.connected; p.out = false; p.deathAt = null; p.s = 0; p.x = sp[i].x; p.y = sp[i].y; p.air = 0; p.cr = 0; p.face = 1; p.lastShove = 0; p.stage = 0; p.inv = 0; p.chug = 0; p.lastTap = 0; p.hold = false; if (p.bot) p.ai = botInit(def); });
  const meta = room.meta[room.idx], repeat = meta.ri > 0;
  const mini = { brief: !repeat, briefAt: now(), g, seed: rnd(2147483647), startAt, dur: def.dur, over: false, endTimer: null, deaths: [], holder: null, fuseEnd: 0, fuseLen: 12000, graceUntil: 0, won: -1, sniper: -1, aim: { x: 480, y: 340 }, lastShot: 0, ammo: 5, reloadUntil: 0 };
  if (g === "roulette") { mini.rr = { holder: -1, chamber: rrLoad(), pos: 0, pending: null, nextAct: 0, deadline: 0, botAt: 0, started: false }; const c = room.players.filter(p => p.alive); mini.rr.holder = c.length ? c[rnd(c.length)].id : 0; }
  if (g === "yard") {
    const rr = mulberry(mini.seed); mini.yd = { items: [], proj: [], nid: 0, nextItem: 0, exp: {}, last: 0 };
    for (let k = 0; k < 7; k++) mini.yd.items.push({ id: mini.yd.nid++, x: Math.round(120 + rr() * 720), y: Math.round(150 + rr() * 350) });
  }
  if (g === "chair") { const c0 = room.players.filter(p => p.alive); mini.ec = { sitter: c0.length ? c0[rnd(c0.length)].id : 0, burned: [false, false, false, false, false], live: rnd(5), phase: "pull", nextAct: 0, deadline: 0, pending: null, started: false, botAt: 0 }; }
  if (g === "mines") mini.mines = genMines(mini.seed);
  if (g === "sniper") mini.obs = genSnObs(mini.seed);
  if (g === "sniper") { const c = room.players.filter(p => p.alive); mini.sniper = c.length ? c[rnd(c.length)].id : 0; }
  room.mini = mini;
  mini.msg = {
    t: "mini", g, title: def.title, rule: def.rule, hint: def.hint, seed: mini.seed, startAt, dur: def.dur,
    idx: room.idx, total: room.order.length, gi: meta.gi, ri: meta.ri, games: meta.games, rounds: meta.rounds, introLen: INTRO_MS / 1000, spawns: sp, sniper: mini.sniper, holder: mini.rr ? mini.rr.holder : -1, sitter: mini.ec ? mini.ec.sitter : -1, items: mini.yd ? mini.yd.items : null, now: now(), brief: !repeat, ready: readyIds(room)
  };
  if (repeat) { /* same game again: no briefing, straight to the round card and countdown */
    mini.startAt = now() + GO_MS; mini.msg.startAt = mini.startAt; mini.msg.introLen = GO_MS / 1000; mini.msg.ready = room.players.map(p => p.id);
    mini.timer = setTimeout(() => endMini(room), GO_MS + def.dur * 1000 + 600);
  }
  room.players.forEach(p => send(p, Object.assign({}, mini.msg, { now: now() })));
  if (g === "barrel") {
    const a = alive(room);
    mini.holder = a[rnd(a.length)].id;
    mini.fuseEnd = mini.startAt + mini.fuseLen;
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

function botInit(def) {
  return { dieAt: Math.random() < 0.65 ? 4 + Math.random() * (def.dur - 8) : Infinity, rate: 4.5 + Math.random() * 3.5, acc: 0, sRate: 0.45 + Math.random() * 0.4,
    sloppy: Math.random() < 0.3, tx: 0, ty: 0, retarget: 0, pause: 0, nextShot: 0, ty2: 120 + Math.random() * 300 };
}
function botGo(p, tx, ty, sp, dt) {
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  if (d < 2) return;
  const st = Math.min(d, sp * dt);
  p.x += dx / d * st; p.y += dy / d * st;
  if (Math.abs(dx) > 1) p.face = dx < 0 ? -1 : 1;
}
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
function botTick(room, dt) {
  const mini = room.mini, t = now();
  if (t < mini.startAt || mini.over) return;
  const el = (t - mini.startAt) / 1000;
  for (const p of room.players) {
    if (!p.bot || !p.alive || p.out) continue;
    const a = p.ai;
    if (mini.g === "press" || mini.g === "belt" || mini.g === "laser") {
      if (t >= a.retarget) { a.retarget = t + 1200 + Math.random() * 1500; a.tx = 300 + Math.random() * 360; a.ty = 200 + Math.random() * 250; }
      botGo(p, a.tx, a.ty, 110, dt);
      if (el >= a.dieAt) killPlayer(room, p, { press: "squish", belt: "shred", laser: "laser" }[mini.g]);
    } else if (mini.g === "barrel") {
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
    } else if (mini.g === "sniper") {
      if (p.id === mini.sniper) {
        if (t >= a.nextShot) {
          a.nextShot = t + 1800 + Math.random() * 1800;
          const tg = room.players.filter(o => o.alive && !o.out && o.id !== p.id && snVisible(mini.obs, o));
          if (tg.length) {
            const o = tg[rnd(tg.length)];
            mini.aim = { x: o.x, y: o.y }; mini.lastShot = t;
            broadcast(room, { t: "ev", k: "shot", x: Math.round(o.x), y: Math.round(o.y) });
            if (Math.random() < 0.12) snHit(room, o);
          }
        }
      } else {
        if (t >= a.retarget) { a.retarget = t + 700 + Math.random() * 1400; a.pause = Math.random() < 0.35; a.ty = clampN(p.y + (Math.random() - 0.5) * 120, 240, 440); }
        if (!a.pause) botGo(p, 940, a.ty, 95, dt);
        if (p.x > 860) { p.out = true; broadcast(room, { t: "ev", k: "escaped", id: p.id }); checkEnd(room); }
      }
    } else if (mini.g === "shower") {
      const sh = mini.sh || { c: 0, stage: 0 };
      if (a.shc !== sh.c) { a.shc = sh.c; a.sx = shCx(rnd(4)) + (Math.random() - 0.5) * 70; a.sy = 160 + Math.random() * 100; a.jit = Math.random() * 2; }
      if (sh.stage === 0) botGo(p, a.sx, a.sy, 120, dt);
    } else if (mini.g === "yard") {
      const yd = mini.yd, sl = slPos(el), foes = room.players.filter(o => o !== p && o.alive);
      const ds = Math.hypot(p.x - sl.x, p.y - sl.y);
      if (ds < sl.r + 40) botGo(p, p.x + (p.x - sl.x), p.y + (p.y - sl.y), 125, dt);
      else if (!p.hold && yd.items.length) { const it = yd.items.reduce((b, o) => (Math.hypot(o.x - p.x, o.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? o : b)); botGo(p, it.x, it.y, 110, dt); }
      else if (p.hold && foes.length) {
        const f = foes.reduce((b, o) => (Math.hypot(o.x - p.x, o.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? o : b)), d = Math.hypot(f.x - p.x, f.y - p.y);
        if (d > 210) botGo(p, f.x, f.y, 100, dt);
        else if (t >= (a.nextShot || (a.nextShot = t + 2200 + Math.random() * 2500))) { a.nextShot = t + 1400 + Math.random() * 1400; const ang = Math.atan2(f.y - p.y, f.x - p.x) + (Math.random() - 0.5) * 0.9; ydThrow(room, p, Math.cos(ang), Math.sin(ang)); }
      } else if (t >= a.retarget) { a.retarget = t + 1500; a.tx = 150 + Math.random() * 660; a.ty = 160 + Math.random() * 340; }
      else botGo(p, a.tx, a.ty, 70, dt);
    } else if (mini.g === "mines") {
      let vx = 1, vy = (a.ty2 - p.y) / 200;
      const reach = a.sloppy ? 42 : 100;
      for (const m of mini.mines) {
        if (m.boom) continue;
        const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
        if (d < reach && m.x > p.x - 30) { const w = 1 - d / reach; vx += dx / (d || 1) * 1.2 * w; vy += (dy === 0 ? 1 : dy / d) * 3.2 * w; }
      }
      vx = Math.max(vx, 0.25);
      if (p.x >= MEXIT) { p.out = true; broadcast(room, { t: "ev", k: "escaped", id: p.id }); checkEnd(room); continue; }
      const n = Math.hypot(vx, vy) || 1, sp = p.stage ? 56 : 105;
      p.x = clampN(p.x + vx / n * sp * dt, 40, MLEN - 120); p.y = clampN(p.y + vy / n * sp * dt, 110, 520);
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
    broadcast(room, { t: "ev", k: "smash", id: p.id }); /* everyone else smashes their bottle on the winner's head, and the winner shrugs it off */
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
  if (mini.g === "mines") {
    if (!room.players.some(p => p.alive && !p.out)) mini.endTimer = setTimeout(() => endMini(room), 2200);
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

/* ---------- Russian Roulette: six chambers, one live; the cylinder is reloaded after every death ---------- */
function rrLoad() { const c = [false, false, false, false, false, false]; c[rnd(6)] = true; return c; }
function rrSetHolder(room, id, t) {
  const mini = room.mini, r = mini.rr;
  r.holder = id; r.nextAct = t + 1800; r.deadline = t + 1800 + 9000; r.botAt = 0;
  mini.msg.holder = id;
  broadcast(room, { t: "ev", k: "rrgun", id });
}
function rrFire(room, h, targetId, t) {
  const r = room.mini.rr, tg = room.players[targetId];
  if (!tg || !tg.alive || r.pending) return;
  r.pending = { by: h.id, target: targetId, at: t + 1000 };
  broadcast(room, { t: "ev", k: "rraim", by: h.id, target: targetId });
}
function rrTick(room, t) {
  const mini = room.mini, r = mini.rr;
  if (!r.started) { r.started = true; rrSetHolder(room, r.holder, t); return; }
  if (r.pending) {
    if (t < r.pending.at) return;
    const { by, target } = r.pending; r.pending = null;
    const live = r.chamber[r.pos]; r.pos++;
    broadcast(room, { t: "ev", k: "rrshot", by, target, live });
    const tg = room.players[target], me = room.players[by];
    if (live) { if (tg) killPlayer(room, tg, "bang"); r.chamber = rrLoad(); r.pos = 0; }
    if (mini.over || mini.endTimer) return;
    const a = alive(room);
    let next = by;
    if (!me || !me.alive) next = a[rnd(a.length)].id;
    else if (!live && target !== by) { const o = a.filter(x => x.id !== by); next = o[rnd(o.length)].id; }
    rrSetHolder(room, next, t);
    return;
  }
  const h = room.players[r.holder];
  if (!h || !h.alive) { const a = alive(room); if (a.length) rrSetHolder(room, a[rnd(a.length)].id, t); return; }
  if (t < r.nextAct) return;
  if (h.bot) {
    if (!r.botAt) r.botAt = t + 900 + Math.random() * 1800;
    if (t >= r.botAt) { const o = alive(room).filter(x => x.id !== h.id); rrFire(room, h, Math.random() < 0.3 || !o.length ? h.id : o[rnd(o.length)].id, t); }
  } else if (t >= r.deadline) rrFire(room, h, h.id, t);
}
/* ---------- Prison Yard Riot ---------- */
function slPos(t) { const u = t * (0.6 + t * 0.012); return { x: 480 + 330 * Math.sin(u * 0.9), y: 322 + 170 * Math.sin(u * 1.3 + 1), r: 64 }; }
function ydTick(room, t) {
  const mini = room.mini, yd = mini.yd, dt = Math.min(0.2, (t - (yd.last || t)) / 1000); yd.last = t;
  const el = (t - mini.startAt) / 1000;
  if (!yd.nextItem) yd.nextItem = t + 3500;
  if (t >= yd.nextItem && yd.items.length < 8) {
    yd.nextItem = t + 3500; const it = { id: yd.nid++, x: Math.round(120 + Math.random() * 720), y: Math.round(150 + Math.random() * 350) };
    yd.items.push(it); broadcast(room, { t: "ev", k: "yitem", id: it.id, x: it.x, y: it.y });
  }
  for (const p of room.players) {
    if (!p.alive || p.hold) continue;
    const i = yd.items.findIndex(it => Math.hypot(it.x - p.x, it.y - p.y) < 30);
    if (i >= 0) { const it = yd.items.splice(i, 1)[0]; p.hold = true; broadcast(room, { t: "ev", k: "ypick", id: p.id, item: it.id }); }
  }
  for (let k = yd.proj.length - 1; k >= 0; k--) {
    const b = yd.proj[k]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    const hit = room.players.find(o => o.alive && o.id !== b.by && Math.hypot(o.x - b.x, o.y - b.y) < 26);
    if (hit || b.life <= 0 || b.x < -20 || b.x > 980 || b.y < 60 || b.y > 560) {
      yd.proj.splice(k, 1); broadcast(room, { t: "ev", k: "yhit", id: b.id, x: Math.round(b.x), y: Math.round(b.y), hit: !!hit });
      if (hit) killPlayer(room, hit, "brick");
    }
  }
  const sl = slPos(el);
  for (const p of room.players) {
    if (!p.alive) continue;
    const inb = Math.hypot(p.x - sl.x, p.y - sl.y) < sl.r;
    yd.exp[p.id] = inb ? (yd.exp[p.id] || 0) + dt : Math.max(0, (yd.exp[p.id] || 0) - dt * 2);
    if (yd.exp[p.id] >= 1.7) killPlayer(room, p, "spotlight");
  }
}
function ydThrow(room, p, dx, dy) {
  const mini = room.mini, yd = mini.yd; if (!p.hold) return;
  const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; p.hold = false;
  const b = { id: yd.nid++, by: p.id, x: p.x, y: p.y, vx: dx * 520, vy: dy * 520, life: 1.0 };
  yd.proj.push(b); broadcast(room, { t: "ev", k: "ythrow", id: b.id, by: p.id, x: Math.round(p.x), y: Math.round(p.y), dx: +dx.toFixed(3), dy: +dy.toFixed(3) });
}
/* ---------- Execution Chair ---------- */
function ecSit(room, id, t) {
  const mini = room.mini, ec = mini.ec;
  ec.sitter = id; ec.phase = "pull"; ec.nextAct = t + 1800; ec.deadline = t + 1800 + 10000; ec.botAt = 0; mini.msg.sitter = id;
  broadcast(room, { t: "ev", k: "ecsit", id, burned: ec.burned });
}
function ecTick(room, t) {
  const mini = room.mini, ec = mini.ec;
  if (!ec.started) { ec.started = true; ecSit(room, ec.sitter, t); return; }
  if (ec.pending) {
    if (t < ec.pending.at) return;
    const pd = ec.pending; ec.pending = null;
    if (pd.kind === "pull") {
      const live = pd.lever === ec.live;
      broadcast(room, { t: "ev", k: "ecpull", by: pd.by, lever: pd.lever, live });
      if (live) {
        const me = room.players[pd.by]; if (me) killPlayer(room, me, "fry");
        ec.burned = [false, false, false, false, false]; ec.live = rnd(5);
        if (mini.over || mini.endTimer) return;
        const a = alive(room); ecSit(room, a[rnd(a.length)].id, t + 1400);
      } else {
        ec.burned[pd.lever] = true; ec.phase = "pass"; ec.nextAct = t + 700; ec.deadline = t + 700 + 10000; ec.botAt = 0;
        broadcast(room, { t: "ev", k: "ecphase", phase: "pass", burned: ec.burned });
      }
    } else {
      broadcast(room, { t: "ev", k: "ecpass", by: pd.by, target: pd.target });
      ecSit(room, pd.target, t);
    }
    return;
  }
  const s = room.players[ec.sitter];
  if (!s || !s.alive) { const a = alive(room); if (a.length) ecSit(room, a[rnd(a.length)].id, t); return; }
  if (t < ec.nextAct) return;
  const auto = s.bot ? (ec.botAt || (ec.botAt = t + 900 + Math.random() * 1500)) <= t : t >= ec.deadline;
  if (!auto) return;
  if (ec.phase === "pull") {
    const open = [0, 1, 2, 3, 4].filter(i => !ec.burned[i]);
    ec.pending = { kind: "pull", by: s.id, lever: open[rnd(open.length)], at: t + 1000 };
    broadcast(room, { t: "ev", k: "ecaim", by: s.id, lever: ec.pending.lever });
  } else {
    const o = alive(room).filter(x => x.id !== s.id);
    if (!o.length) return;
    ec.pending = { kind: "pass", by: s.id, target: o[rnd(o.length)].id, at: t + 700 };
  }
}
const PTS = 50; /* points per player you outlasted; last place scores nothing */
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
  if (mini.g === "mines") room.players.filter(p => p.alive && !p.out).forEach(p => killPlayer(room, p, "mow"));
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
  if (mini.g === "chug") room.players.forEach(p => { gain[p.id] = room.players.filter(o => o.chug < p.chug).length; });
  room.players.forEach(p => { if (mini.g !== "chug" && p.alive) gain[p.id] = dead.length; if (gain[p.id] == null) gain[p.id] = 0; gain[p.id] *= PTS; p.total += gain[p.id]; });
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
      const stepper = room.players.find(p => p.alive && !p.out && (p.x - m.x) ** 2 + (p.y - m.y) ** 2 < 24 * 24);
      if (!stepper) return;
      m.boom = true;
      broadcast(room, { t: "ev", k: "boom", i, x: Math.round(m.x), y: Math.round(m.y) });
      room.players.forEach(p => { if (p.alive && !p.out && (p.x - m.x) ** 2 + (p.y - m.y) ** 2 < 78 * 78) hurt(room, p, "mine"); });
    });
    room.players.forEach(p => { if (p.alive && !p.out && p.x < fx) hurt(room, p, "mow"); });
  }
  if (mini.g === "shower" && t >= mini.startAt && !mini.over) {
    const tt = (t - mini.startAt) / 1000, sh = mini.sh || (mini.sh = { c: 0, stage: 0 });
    if (sh.c < SH_CYC) {
      const T = shT(sh.c);
      if (sh.stage === 0 && tt >= T.lock) {
        sh.stage = 1;
        const occ = []; room.players.forEach(p => { if (p.alive) { const s = shStall(p); if (s >= 0 && !occ.includes(s)) occ.push(s); } });
        sh.stall = occ.length && Math.random() < 0.8 ? occ[rnd(occ.length)] : rnd(4);
        broadcast(room, { t: "ev", k: "shlock", c: sh.c, stall: sh.stall });
        room.players.forEach(p => { if (p.alive && shStall(p) < 0) killPlayer(room, p, "late"); });
      } else if (sh.stage === 1 && tt >= T.strike) {
        sh.stage = 2;
        broadcast(room, { t: "ev", k: "shstrike", c: sh.c, stall: sh.stall });
        room.players.forEach(p => { if (p.alive && shStall(p) === sh.stall) killPlayer(room, p, "shower"); });
      } else if (sh.stage === 2 && tt >= T.next) { sh.c++; sh.stage = 0; }
    }
  }
  if (mini.g === "roulette" && t >= mini.startAt && !mini.over) rrTick(room, t);
  if (mini.g === "yard" && t >= mini.startAt && !mini.over) ydTick(room, t);
  if (mini.g === "chair" && t >= mini.startAt && !mini.over) ecTick(room, t);
  if (room.players.some(p => p.bot)) botTick(room, TICK_MS / 1000);
  const snap = { t: "snap", p: room.players.map(p => [p.id, Math.round(p.x), Math.round(p.y), p.air, p.face, p.s, p.out ? 2 : p.alive ? 1 : 0, p.stage | 0, p.cr ? 1 : 0]), now: t };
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
  const wasHost = p.id === room.hostId, host = room.players[room.hostId];
  room.players = room.players.filter(x => x !== p);
  room.players.forEach((x, i) => { x.id = i; });
    if (!room.players.some(x => !x.bot)) { rooms.delete(room.code); return; }
  room.hostId = wasHost ? (room.players.find(x => x.connected && !x.bot) || room.players.find(x => !x.bot)).id : host.id;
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
  } else if (m.t === "games" && p.id === room.hostId && room.phase === "lobby") {
    const off = Array.isArray(m.off) ? m.off.filter(k => GAMES[k]).slice(0, 40) : [];
    if (off.length >= Object.keys(GAMES).length) return send(p, { t: "error", msg: "Leave at least one game on." });
    room.off = Array.from(new Set(off)); pushRoom(room);
  } else if (m.t === "addbot" && p.id === room.hostId && room.phase === "lobby") {
    if (room.players.length >= MAX_PLAYERS) return send(p, { t: "error", msg: "The room is full." });
    addBot(room); pushRoom(room);
  } else if (m.t === "kickbot" && p.id === room.hostId && room.phase === "lobby") {
    const b = room.players.slice().reverse().find(x => x.bot);
    if (b) { room.players = room.players.filter(x => x !== b); room.players.forEach((x, i) => { x.id = i; }); room.hostId = room.players.find(x => !x.bot).id; pushRoom(room); }
  } else if (m.t === "pos" && playing && p.alive) {
    const x = +m.x, y = +m.y, frozen = mini.g === "shower" && mini.sh && mini.sh.stage >= 1;
    if (isFinite(x) && isFinite(y) && !frozen) { p.x = Math.max(-4000, Math.min(3200, x)); p.y = Math.max(0, Math.min(540, y)); }
    p.cr = mini.g === "sniper" && m.c ? 1 : 0; p.air = m.a ? 1 : 0; p.face = m.f < 0 ? -1 : 1;
    if (mini.g === "sniper" && p.id === mini.sniper && isFinite(+m.ax) && isFinite(+m.ay)) mini.aim = { x: Math.max(-4000, Math.min(1100, +m.ax)), y: Math.max(0, Math.min(540, +m.ay)) };
    if (mini.g === "sort" && isFinite(+m.s)) p.s = Math.max(-99, Math.min(999, Math.round(+m.s)));
  } else if (m.t === "chug" && playing && mini.g === "chug" && p.alive && mini.won < 0 && now() >= mini.startAt && now() - p.lastTap >= 45) {
    p.lastTap = now(); p.chug++;
    if (p.chug >= CHUG_GOAL) declareWin(room, p);
  } else if (m.t === "die" && playing && p.alive && now() >= mini.startAt - 300) {
    const ok = { press: ["squish"], belt: ["shred"], laser: ["laser"], dark: ["dark"] }[mini.g];
    if (ok && ok.includes(m.cause)) killPlayer(room, p, m.cause);
  } else if (m.t === "shoot" && playing && mini.g === "sniper" && p.id === mini.sniper && p.alive && now() >= mini.startAt && now() - mini.lastShot > 1000 && snAmmo(mini) > 0) {
    mini.lastShot = now(); mini.ammo--; if (mini.ammo <= 0) mini.reloadUntil = now() + 2800;
    const ids = Array.isArray(m.ids) ? m.ids.slice(0, 8) : [];
    broadcast(room, { t: "ev", k: "shot", x: Math.round(+m.x) || 0, y: Math.round(+m.y) || 0, h: Math.max(0, Math.min(8, +m.h || 0)) });
    ids.forEach(id => { const o = room.players[id | 0]; if (o && o.alive && !o.out && o.id !== mini.sniper && snVisible(mini.obs, o)) snHit(room, o); });
  } else if (m.t === "reload" && playing && mini.g === "sniper" && p.id === mini.sniper && mini.ammo < 5 && !mini.reloadUntil) {
    mini.reloadUntil = now() + 2800; mini.ammo = 0;
  } else if (m.t === "rr" && playing && mini.g === "roulette" && p.alive && mini.rr.holder === p.id && !mini.rr.pending && now() >= mini.startAt && now() >= mini.rr.nextAct) {
    rrFire(room, p, (m.target | 0) >= 0 && (m.target | 0) < room.players.length ? m.target | 0 : p.id, now());
  } else if (m.t === "throw" && playing && mini.g === "yard" && p.alive && p.hold && now() >= mini.startAt && isFinite(+m.dx) && isFinite(+m.dy)) {
    ydThrow(room, p, +m.dx, +m.dy);
  } else if (m.t === "ec" && playing && mini.g === "chair" && p.alive && mini.ec.sitter === p.id && !mini.ec.pending && now() >= mini.startAt && now() >= mini.ec.nextAct) {
    const ec = mini.ec;
    if (ec.phase === "pull") {
      const lv = m.lever | 0;
      if (lv >= 0 && lv < 5 && !ec.burned[lv]) { ec.pending = { kind: "pull", by: p.id, lever: lv, at: now() + 1000 }; broadcast(room, { t: "ev", k: "ecaim", by: p.id, lever: lv }); }
    } else {
      const tg = room.players[m.target | 0];
      if (tg && tg.alive && tg.id !== p.id) ec.pending = { kind: "pass", by: p.id, target: tg.id, at: now() + 700 };
    }
  } else if (m.t === "escape" && playing && p.alive && !p.out && now() >= mini.startAt && ((mini.g === "sniper" && p.id !== mini.sniper && p.x > 860) || (mini.g === "mines" && p.x >= MEXIT - 30))) {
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
    room.players = room.players.filter(x => x.connected);
    room.players.forEach((x, i) => { x.id = i; x.total = 0; });
    room.hostId = room.players.some(x => x.id === room.hostId) ? room.hostId : 0;
    room.phase = "lobby"; room.mini = null; pushRoom(room);
  } else if (m.t === "leave") {
    ws.room = null; ws.player = null; p.connected = false;
    if (room.phase === "lobby") removeFromLobby(room, p);
    else { if (playing && p.alive) killPlayer(room, p, "quit"); pushRoom(room); }
  }
}

const DROP_GRACE_MS = 20000;
function onClose(ws) {
  const room = ws.room, p = ws.player;
  if (!room || !p || p.ws !== ws) return;
  p.connected = false;
  if (room.phase === "lobby") {
    p.dropTimer = setTimeout(() => { if (!p.connected && rooms.has(room.code)) removeFromLobby(room, p); }, 30000);
  } else if (room.phase === "mini" && room.mini && !room.mini.over && p.alive) {
    /* a dropped connection (phone sleeping, wifi blip, proxy hiccup) gets a grace period to come back before the player is killed */
    p.dropTimer = setTimeout(() => { if (!p.connected && room.mini && !room.mini.over && p.alive) killPlayer(room, p, "quit"); }, DROP_GRACE_MS);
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
  ws.on("message", raw => { try { onMessage(ws, raw.toString()); } catch (e) { console.error("message error", e); } });
  ws.on("close", () => onClose(ws));
  ws.on("error", () => {});
});
/* heartbeat: a connection is only dropped after missing three pings in a row, so a slow or busy phone is not kicked */
setInterval(() => { wss.clients.forEach(ws => { ws.missed = ws.isAlive ? 0 : (ws.missed || 0) + 1; if (ws.missed >= 3) return ws.terminate(); ws.isAlive = false; try { ws.ping(); } catch (e) {} }); }, 25000);
setInterval(() => rooms.forEach(room => { try { tickRoom(room); } catch (e) { console.error("tick error", e); } }), TICK_MS);
/* one bad message or timer must never take the whole server (and every match on it) down */
process.on("uncaughtException", e => console.error("uncaught", e));
process.on("unhandledRejection", e => console.error("unhandled", e));
setInterval(() => {
  const t = now();
  rooms.forEach((room, code) => {
    if (room.players.some(p => p.connected && !p.bot)) room.last = t;
    else if (t - (room.last || room.born) > 10 * 60 * 1000) { clearTimeout(room.nextTimer); if (room.mini) { clearTimeout(room.mini.timer); clearTimeout(room.mini.endTimer); } rooms.delete(code); }
  });
}, 60000);

server.listen(Number(PORT), "0.0.0.0", () => console.log("Death Party listening on " + PORT));
