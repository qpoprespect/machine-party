/* ---- Sniper Alley layout ----
   One copy, used by the browser (games/sniper.js) and by the server (server.js anti-cheat, bots.js),
   so the cover everyone sees is the cover the server checks. No imports: the caller passes rng(seed).
   Coordinates are floor pixels (40 px = 1 m), like the other games; x runs from the start line to the door. */
export const SN = {
  X0: 24, X1: 2290, Y0: 216, Y1: 470,          /* the trench floor (about 56 m long, 6 m wide) */
  DOOR: { x: 2235, y0: 292, y1: 388 },          /* step into this to escape */
  TX: 2300, TY: 340, EYE: 8.6,                   /* the sniper's nest sits high over the door; eye height in metres */
  BANK: 4,                                       /* the trench's sloped banks rise this high (metres) */
  RUN: 128, CROUCH: 56,                          /* runner speeds, px/s */
  GRACE: 4                                       /* seconds at the start before the rifle can fire */
};
/* cover kinds; hh is height in metres. Low pieces (about 1 m) hide you only while you crouch.
   Long pieces stand across the trench (narrow in x, long in y): the nest looks straight down it. */
export const KINDS = [
  { w: 54, h: 54, k: "crate", hh: 1.15 }, { w: 40, h: 40, k: "barrel", hh: 1.05 }, { w: 44, h: 44, k: "tires", hh: .95 },
  { w: 24, h: 24, k: "post", hh: 2.7 }, { w: 40, h: 64, k: "block", hh: 2.2 }, { w: 30, h: 96, k: "sandbags", hh: 1.0 },
  { w: 50, h: 60, k: "pallets", hh: 1.3 }, { w: 26, h: 120, k: "wall", hh: 2.6 }, { w: 24, h: 24, k: "post", hh: 2.7 }
];
/* concrete culvert arches across the trench: decoration that also blocks the view, so they are boxes too */
const wz_ = py => (py - 322) / 40, wx_ = px => (px - 480) / 40;
export const ARCH_X = [620, 1180, 1740];
export const ARCHES = [];
ARCH_X.forEach(px => {
  const x0 = wx_(px - 24), x1 = wx_(px + 24), za = wz_(SN.Y0) - 3.2, zb = wz_(SN.Y1) + 3.2;
  ARCHES.push({ min: [x0, 5.8, za], max: [x1, 6.3, zb] });                    /* crown */
  ARCHES.push({ min: [x0, 0, za], max: [x1, 6.3, wz_(SN.Y0) - .25] });        /* legs, on the banks */
  ARCHES.push({ min: [x0, 0, wz_(SN.Y1) + .25], max: [x1, 6.3, zb] });
});
/* body points the shooter can hit: [height m, sphere radius m] */
export const BODY_STAND = [[1.68, .4], [1.05, .55], [.4, .45]];
export const BODY_CROUCH = [[.92, .38], [.6, .45], [.3, .4]];
export const body = crouch => (crouch ? BODY_CROUCH : BODY_STAND);

export function genObs(r) {
  const obs = []; let tries = 0;
  while (obs.length < 50 && tries < 3000) {
    tries++;
    const kd = KINDS[Math.floor(r() * KINDS.length)];
    const x = 160 + r() * (SN.DOOR.x - 300 - kd.w), y = SN.Y0 + 26 + r() * (SN.Y1 - SN.Y0 - 52 - kd.h);
    let ok = true;
    for (let i = 0; i < obs.length && ok; i++) { const o = obs[i]; if (x < o.x + o.w + 40 && x + kd.w > o.x - 40 && y < o.y + o.h + 40 && y + kd.h > o.y - 40) ok = false; }
    if (ARCH_X.some(ax => x < ax + 60 && x + kd.w > ax - 60)) ok = false; /* keep the floor under each arch clear */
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
    return !obs.some(o => segHitsBox(EYE, pt, o.min, o.max)) && !ARCHES.some(o => segHitsBox(EYE, pt, o.min, o.max));
  }));
}
