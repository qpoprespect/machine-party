"use strict";
// Headless smoke test: boots server.js on a free port and drives it over HTTP and WebSocket.
const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { spawn } = require("node:child_process");
const net = require("node:net");
const http = require("node:http");
const path = require("node:path");
const WebSocket = require("ws");

let server, port;

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on("error", reject);
    s.listen(0, () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
}

function get(urlPath) {
  return new Promise((resolve, reject) => {
    http.get({ host: "127.0.0.1", port, path: urlPath }, res => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", c => { body += c; });
      res.on("end", () => resolve({ status: res.statusCode, type: res.headers["content-type"] || "", body }));
    }).on("error", reject);
  });
}

/* A ws client that queues every message so tests can await the next one matching a predicate. */
function connect() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const queue = [], waiters = [];
    ws.on("message", raw => {
      const m = JSON.parse(raw.toString());
      const i = waiters.findIndex(w => w.pred(m));
      if (i >= 0) { const [w] = waiters.splice(i, 1); clearTimeout(w.timer); w.resolve(m); } else queue.push(m);
    });
    const c = {
      ws,
      send: m => ws.send(JSON.stringify(m)),
      next(pred, ms = 15000) {
        const p = typeof pred === "string" ? (m => m.t === pred) : pred;
        const i = queue.findIndex(p);
        if (i >= 0) return Promise.resolve(queue.splice(i, 1)[0]);
        return new Promise((res, rej) => {
          const w = { pred: p, resolve: res };
          w.timer = setTimeout(() => { waiters.splice(waiters.indexOf(w), 1); rej(new Error(`timed out waiting for ${pred}`)); }, ms);
          waiters.push(w);
        });
      },
      drop(t) { for (let i = queue.length - 1; i >= 0; i--) if (queue[i].t === t) queue.splice(i, 1); },
      close() { return new Promise(r => { if (ws.readyState === WebSocket.CLOSED) return r(); ws.once("close", r); ws.close(); }); }
    };
    ws.once("open", () => resolve(c));
    ws.once("error", reject);
  });
}

before(async () => {
  port = await freePort();
  server = spawn(process.execPath, [path.join(__dirname, "..", "server.js")], {
    env: Object.assign({}, process.env, { PORT: String(port), MP_ORDER: "chug,sort", MP_ROUNDS: "1" }),
    stdio: ["ignore", "pipe", "pipe"]
  });
  let log = "";
  server.stderr.on("data", d => { log += d; });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("server did not start:\n" + log)), 15000);
    server.stdout.on("data", d => {
      log += d;
      if (log.includes("Death Party listening on")) { clearTimeout(timer); resolve(); }
    });
    server.once("exit", code => { clearTimeout(timer); reject(new Error(`server exited (${code}):\n${log}`)); });
  });
});

after(() => { if (server && server.exitCode === null) server.kill(); });

test("serves /healthz and the HTML page", { timeout: 10000 }, async () => {
  const h = await get("/healthz");
  assert.strictEqual(h.status, 200);
  assert.strictEqual(h.body, "ok");
  const page = await get("/");
  assert.strictEqual(page.status, 200);
  assert.match(page.type, /text\/html/);
  assert.match(page.body, /<html/i);
});

test("create with bots, join by code, reject a wrong code", { timeout: 20000 }, async () => {
  const host = await connect();
  const guest = await connect();
  const stranger = await connect();
  try {
    host.send({ t: "create", name: "Host", bots: 2 });
    const joined = await host.next("joined");
    assert.match(joined.code, /^[A-Z]{4}$/);
    assert.ok(joined.token);
    assert.strictEqual(joined.me, 0);
    const room = await host.next("room");
    assert.strictEqual(room.code, joined.code);
    assert.strictEqual(room.players.length, 3);
    assert.strictEqual(room.players.filter(p => p.bot).length, 2);

    guest.send({ t: "join", code: joined.code.toLowerCase(), name: "Guest" });
    const gj = await guest.next("joined");
    assert.strictEqual(gj.code, joined.code);
    assert.strictEqual(gj.me, 3);
    const groom = await guest.next("room");
    assert.strictEqual(groom.players.length, 4);
    assert.ok(groom.players.some(p => p.name === "Guest" && !p.bot));
    await host.next(m => m.t === "room" && m.players.length === 4);

    stranger.send({ t: "join", code: "0000", name: "Lost" });
    const err = await stranger.next(m => m.t === "error" || m.t === "joined");
    assert.strictEqual(err.t, "error");
  } finally {
    await Promise.all([host.close(), guest.close(), stranger.close()]);
  }
});

test("a full match plays through to final with consistent scores", { timeout: 200000 }, async () => {
  const c = await connect();
  let masher;
  try {
    c.send({ t: "create", name: "Player", bots: 2 });
    const { me } = await c.next("joined");
    c.send({ t: "start" });

    const gains = {};
    const played = [];
    for (let i = 0; i < 2; i++) {
      const mini = await c.next("mini", 30000);
      played.push(mini.g);
      assert.strictEqual(mini.idx, i);
      assert.strictEqual(mini.total, 2);
      /* the round waits in a briefing until every player presses READY */
      assert.strictEqual(mini.brief, true);
      c.send({ t: "ready" });
      await c.next("go", 10000);
      if (mini.g === "chug") masher = setInterval(() => c.send({ t: "chug" }), 60);
      await c.next("snap", 30000);
      const res = await c.next("results", 90000);
      clearInterval(masher); masher = null;
      assert.strictEqual(res.g, mini.g);
      assert.strictEqual(res.rows.length, 3);
      for (const r of res.rows) gains[r.id] = (gains[r.id] || 0) + r.gain;
      c.drop("snap");
    }
    assert.deepStrictEqual(played, ["chug", "sort"]);

    const fin = await c.next("final", 30000);
    assert.strictEqual(fin.rows.length, 3);
    assert.ok(fin.rows.some(r => r.id === me));
    for (const r of fin.rows) assert.strictEqual(r.total, gains[r.id], `total for player ${r.id}`);
    for (let i = 1; i < fin.rows.length; i++) assert.ok(fin.rows[i - 1].total >= fin.rows[i].total, "final rows sorted by total");
  } finally {
    clearInterval(masher);
    await c.close();
  }
});

test("rejoin with the token returns the player to the same room", { timeout: 20000 }, async () => {
  const a = await connect();
  a.send({ t: "create", name: "Comeback", bots: 2 });
  const joined = await a.next("joined");
  await a.next("room");
  await a.close();

  const b = await connect();
  try {
    b.send({ t: "rejoin", code: joined.code, token: joined.token });
    const again = await b.next(m => m.t === "joined" || m.t === "gone");
    assert.strictEqual(again.t, "joined");
    assert.strictEqual(again.code, joined.code);
    assert.strictEqual(again.me, joined.me);
    assert.strictEqual(again.token, joined.token);
    const room = await b.next("room");
    assert.strictEqual(room.code, joined.code);
    assert.strictEqual(room.players.length, 3);
    const mine = room.players.find(p => p.id === joined.me);
    assert.strictEqual(mine.name, "Comeback");
    assert.strictEqual(mine.connected, true);

    b.send({ t: "rejoin", code: joined.code, token: "not-a-token" });
    assert.strictEqual((await b.next(m => m.t === "gone" || m.t === "joined")).t, "gone");
  } finally {
    await b.close();
  }
});
