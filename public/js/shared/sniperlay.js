/* ---- Sniper Alley layout ----
   One copy, used by the browser (games/sniper.js) and by the server (server.js anti-cheat, bots.js),
   so the cover everyone sees is the cover the server checks. No imports: the caller passes rng(seed).
   Coordinates are floor pixels (40 px = 1 m), like the other games; x runs from the start line to the door. */
export const SN = {
  X0: 24, X1: 2990, Y0: 216, Y1: 470,          /* the alley */
  DOOR: { x: 2935, y0: 292, y1: 388 },          /* step into this to escape */
  TX: 3000, TY: 340, EYE: 6.4,                   /* the sniper's nest sits over the door; eye height in metres */
  RUN: 128, CROUCH: 56,                          /* runner speeds, px/s */
  GRACE: 4                                       /* seconds at the start before the rifle can fire */
};
/* cover kinds; hh is height in metres. Anything under STAND_H hides you only while you crouch. */
export const KINDS = [
  /* long pieces stand across the alley (narrow in x, long in y): the tower looks straight down it */
  { w: 54, h: 54, k: "crate", hh: 1.15 }, { w: 40, h: 40, k: "barrel", hh: 1.05 }, { w: 30, h: 96, k: "shelf", hh: 1.9 },
  { w: 44, h: 64, k: "junk", hh: 1.2 }, { w: 50, h: 70, k: "stack", hh: 2.4 }, { w: 34, h: 70, k: "pallet", hh: 1.0 },
  { w: 26, h: 130, k: "wall", hh: 2.8 }, { w: 24, h: 100, k: "low", hh: 1.05 }
];
/* body points the shooter can hit: [height m, sphere radius m] */
export const BODY_STAND = [[1.68, .4], [1.05, .55], [.4, .45]];
export const BODY_CROUCH = [[.92, .38], [.6, .45], [.3, .4]];
export const body = crouch => (crouch ? BODY_CROUCH : BODY_STAND);

export function genObs(r) {
  const obs = []; let tries = 0;
  while (obs.length < 44 && tries < 2000) {
    tries++;
    const kd = KINDS[Math.floor(r() * KINDS.length)];
    const x = 170 + r() * (SN.DOOR.x - 330 - kd.w), y = SN.Y0 + 26 + r() * (SN.Y1 - SN.Y0 - 52 - kd.h);
    let ok = true;
    for (let i = 0; i < obs.length && ok; i++) { const o = obs[i]; if (x < o.x + o.w + 46 && x + kd.w > o.x - 46 && y < o.y + o.h + 46 && y + kd.h > o.y - 46) ok = false; }
    if (ok) obs.push({ x, y, w: kd.w, h: kd.h, k: kd.k, hh: kd.hh });
  }
  obs.forEach(o => { o.min = [(o.x - 480) / 40, 0, (o.y - 322) / 40]; o.max = [(o.x + o.w - 480) / 40, o.hh, (o.y + o.h - 322) / 40]; });
  return obs;
}
/* the sniper's eye, world metres */
export const EYE = [(SN.TX - 8 - 480) / 40, SN.EYE, (SN.TY - 322) / 40];

/* slab test: does segment a->b pass through the box before it reaches b? */
export function segHitsBox(a, b, mn, mx) {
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
  return t1 >= 0 && t0 < .999;
}
/* can the tower see any part of a runner at (x, y)? Crouching uses the lower body points. */
export function seen(obs, x, y, crouch) {
  const wx = (x - 480) / 40, wz = (y - 322) / 40;
  return body(crouch).some(([h, rad]) => [0, -.6, .6].some(k => {
    const pt = [wx, h, wz + k * rad];
    return !obs.some(o => segHitsBox(EYE, pt, o.min, o.max));
  }));
}
