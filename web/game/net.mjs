/* OSM yo'l grafini metrga o'tkazadi, fazoviy indeks, POI va bo'lak (chunk) joylashuvi. Three.js'siz. */
export const ORIGIN = [41.3111, 69.2797];
const KX = 111320 * Math.cos(ORIGIN[0] * Math.PI / 180), KZ = 110574;
export const toXZ = (lat, lon) => [(lon - ORIGIN[1]) * KX, (ORIGIN[0] - lat) * KZ];
export const CHUNK = 250, CELL = 60;
export const LIMIT = { 1: 70, 2: 60, 3: 60, 4: 50, 5: 30 }; // o'yin qoidasi, rasmiy belgi emas
const W2 = { 1: 16, 2: 15, 3: 12, 4: 8, 5: 7 }, W1 = { 1: 11, 2: 10.5, 3: 7.5, 4: 7, 5: 4.5 };

export function rng(a) { a |= 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hash = (a, b = 0, c = 0) => rng(Math.imul(a + 1, 73856093) ^ Math.imul(b + 7, 19349663) ^ Math.imul(c + 13, 83492791))();
const key = (i, j) => (i + 4096) * 8192 + j + 4096;

export class Net {
  constructor(raw) {
    this.nodes = raw.nodes.map(n => toXZ(n[0], n[1]));
    this.deg = new Uint8Array(raw.nodes.length);
    this.segs = []; this.grid = new Map(); this.byChunk = new Map();
    this.edges = raw.edges.map((e, id) => {
      const [from, to, cls, ow, , mid] = e, p = [...this.nodes[from]];
      for (let i = 0; i < mid.length; i += 2) p.push(...toXZ(mid[i], mid[i + 1]));
      p.push(...this.nodes[to]); this.deg[from]++; this.deg[to]++;
      const cum = [0]; for (let i = 2; i < p.length; i += 2) cum.push(cum.at(-1) + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
      const w = (ow ? W1 : W2)[cls], lanes = ow ? Math.max(1, Math.floor(w / 3.2)) : cls <= 3 ? 2 : 1; // bir yo'nalishdagi qatorlar
      return { id, from, to, cls, ow: !!ow, p, cum, len: cum.at(-1), w, lanes, lw: ow ? w / lanes : w / 2 / lanes };
    });
    for (const e of this.edges) for (let i = 0; i + 1 < e.cum.length; i++) {
      const L = e.cum[i + 1] - e.cum[i]; if (L < .05) continue;
      const n = Math.ceil(L / CELL), ax = e.p[2 * i], az = e.p[2 * i + 1], dx = e.p[2 * i + 2] - ax, dz = e.p[2 * i + 3] - az;
      for (let k = 0; k < n; k++) this.addSeg({ e, ax: ax + dx * k / n, az: az + dz * k / n, bx: ax + dx * (k + 1) / n, bz: az + dz * (k + 1) / n, s: e.cum[i] + L * k / n, l: L / n, tx: dx / L, tz: dz / L });
    }
    this.out = this.nodes.map(() => []);
    for (const e of this.edges) { this.out[e.from].push({ e, dir: 1 }); if (!e.ow) this.out[e.to].push({ e, dir: -1 }); }
    this.pois = this.makePois();
  }
  addSeg(s) {
    this.segs.push(s);
    const put = (m, k) => { const a = m.get(k); if (a) a.push(s); else m.set(k, [s]); };
    for (let i = Math.floor(Math.min(s.ax, s.bx) / CELL); i <= Math.floor(Math.max(s.ax, s.bx) / CELL); i++)
      for (let j = Math.floor(Math.min(s.az, s.bz) / CELL); j <= Math.floor(Math.max(s.az, s.bz) / CELL); j++) put(this.grid, key(i, j));
    put(this.byChunk, key(Math.floor((s.ax + s.bx) / 2 / CHUNK), Math.floor((s.az + s.bz) / 2 / CHUNK)));
  }
  /** Eng yaqin yo'l: gap — yo'l chetigacha masofa (manfiy = yo'l ustida). r — kataklar radiusi. */
  near(x, z, r = 1) {
    const gi = Math.floor(x / CELL), gj = Math.floor(z / CELL); let best = null, bg = Infinity;
    for (let i = gi - r; i <= gi + r; i++) for (let j = gj - r; j <= gj + r; j++) {
      const a = this.grid.get(key(i, j)); if (!a) continue;
      for (const s of a) {
        const t = Math.max(0, Math.min(s.l, (x - s.ax) * s.tx + (z - s.az) * s.tz)), px = s.ax + s.tx * t, pz = s.az + s.tz * t, d = Math.hypot(x - px, z - pz), g = d - s.e.w / 2;
        if (g < bg) { bg = g; best = { gap: g, d, x: px, z: pz, s: s.s + t, seg: s, e: s.e }; }
      }
    }
    return best;
  }
  nearFar(x, z) { for (let r = 1; r < 40; r *= 2) { const n = this.near(x, z, r); if (n) return n; } return null; }
  /** Yo'l bo'ylab d masofadagi nuqta, off — harakat yo'nalishidan o'ngga siljish. */
  at(e, d, dir = 1, off = 0) {
    d = Math.max(0, Math.min(e.len, dir > 0 ? d : e.len - d));
    let i = 0, hi = e.cum.length - 2; while (i < hi) { const m = (i + hi + 1) >> 1; if (e.cum[m] <= d) i = m; else hi = m - 1; }
    const L = e.cum[i + 1] - e.cum[i] || 1, tx = (e.p[2 * i + 2] - e.p[2 * i]) / L * dir, tz = (e.p[2 * i + 3] - e.p[2 * i + 1]) / L * dir, k = (d - e.cum[i]);
    return { x: e.p[2 * i] + tx * dir * k - tz * off, z: e.p[2 * i + 1] + tz * dir * k + tx * off, h: Math.atan2(tx, tz), tx, tz };
  }
  laneOff(e, lane) { return e.ow ? -e.w / 2 + (lane + .5) * e.lw : (lane + .5) * e.lw; }

  spot(type, x, z, extra) { // yo'l yonidan bo'sh joy: bino, yo'l bo'yidagi to'xtash nuqtasi
    const c = this.nearFar(x, z); if (!c) return null;
    for (const D of [0, 20, -20, 45, -45, 80, -80, 120, -120]) for (const side of [1, -1]) {
      const a = this.at(c.e, c.s + D, 1, side * (c.e.w / 2 + 13)); if (this.near(a.x, a.z).gap < 11) continue;
      const sd = c.e.ow ? 1 : side, lane = this.at(c.e, c.s + D, 1, (c.e.ow ? side : sd) * (c.e.w / 2 - 1.8));
      return { type, x: a.x, z: a.z, h: Math.atan2(lane.x - a.x, lane.z - a.z), sx: lane.x, sz: lane.z, sh: c.e.ow || side > 0 ? a.h : a.h + Math.PI, ...extra };
    }
    return null;
  }
  makePois() {
    const out = [], r = rng(20270102);
    for (const [id, name, la, lo] of [["salar", "Salar", 41.375502, 69.348696], ["olmazor", "Olmazor", 41.354011, 69.230578], ["sergili", "Sergili", 41.22976, 69.249284]]) {
      const p = this.spot("branch", ...toXZ(la, lo), { id, name }); if (p) out.push(p);
    }
    for (let t = 0; t < 1500 && out.length < 33; t++) {
      const e = this.edges[Math.floor(r() * this.edges.length)]; if (e.cls > 3 || e.len < 80) continue;
      const m = this.at(e, e.len / 2); if (out.some(p => Math.hypot(p.x - m.x, p.z - m.z) < 1700)) continue;
      const p = this.spot("fuel", m.x, m.z, { name: "Yoqilg‘i va zaryad" }); if (p) out.push(p);
    }
    const cams = [];
    for (let t = 0; t < 4000 && cams.length < 90; t++) {
      const e = this.edges[Math.floor(r() * this.edges.length)]; if (e.cls > 2 || e.len < 150) continue;
      const m = this.at(e, e.len / 2, 1, e.w / 2 + 1); if (cams.some(p => Math.hypot(p.x - m.x, p.z - m.z) < 900)) continue;
      const c = this.at(e, e.len / 2); cams.push({ type: "cam", x: m.x, z: m.z, h: m.h, sx: c.x, sz: c.z, r: e.w / 2 + 2 });
    }
    this.marks = [["tower", 41.34535, 69.28473, "Teleminora"], ["chorsu", 41.32655, 69.23525, "Chorsu"], ["hotel", 41.31165, 69.28265, "Mehmonxona"]].map(([type, la, lo, name]) => { const [x, z] = toXZ(la, lo); return { type, x, z, name, r: 45 }; })
      .map(m => { for (let k = 0; k < 400; k++) { const a = k * .7, R = k * .8, x = m.x + Math.cos(a) * R, z = m.z + Math.sin(a) * R, n = this.near(x, z); if (!n || n.gap > (m.type === "tower" ? 14 : 30)) return { ...m, x, z }; } return m; });
    return [...out, ...cams];
  }
}

/** Bir bo'lakdagi sintetik binolar, daraxt va chiroqlar. Haqiqiy bino konturlari emas. */
export function layout(net, ci, cj) {
  const segs = net.byChunk.get(key(ci, cj)) || [], B = [], T = [], L = [], cx = (ci + .5) * CHUNK, cz = (cj + .5) * CHUNK;
  const pois = net.pois.filter(p => p.type !== "cam" && Math.abs(p.x - cx) < 320 && Math.abs(p.z - cz) < 320), marks = net.marks.filter(p => Math.abs(p.x - cx) < 320 && Math.abs(p.z - cz) < 320);
  const inside = (x, z) => Math.floor(x / CHUNK) === ci && Math.floor(z / CHUNK) === cj;
  const busy = (x, z, r) => pois.some(p => Math.hypot(p.x - x, p.z - z) < 17 + r || Math.hypot(p.sx - x, p.sz - z) < 9 + r) || marks.some(p => Math.hypot(p.x - x, p.z - z) < p.r + r);
  const each = (gap, f) => { for (const s of segs) for (let k = Math.ceil(s.s / gap); k * gap < s.s + s.l; k++) f(s, k, s.ax + s.tx * (k * gap - s.s), s.az + s.tz * (k * gap - s.s)); };
  for (const row of [0, 1]) each(27, (s, k, px, pz) => {
    for (const side of [1, -1]) {
      const r = rng(Math.imul(s.e.id + 1, 7919) ^ Math.imul(k + 3, 104729) ^ (side + 2) * 31 ^ row * 977);
      if (r() < (row ? .25 : .12)) continue;
      const dc = Math.hypot(px, pz), tall = !row && s.e.cls <= 3 && r() < (dc < 3500 ? .8 : dc < 8000 ? .5 : .28);
      const floors = tall ? (dc < 2500 && r() < .25 ? 10 + Math.floor(r() * 9) : 4 + Math.floor(r() * 6)) : 1 + Math.floor(r() * 2);
      const hw = (tall ? 3 + Math.floor(r() * 2) : 2 + Math.floor(r() * 2)) * 3, hd = (tall ? 2 : 1.5 + Math.floor(r() * 2) * .5) * 3;
      const off = s.e.w / 2 + 7 + r() * 3 + hd + row * 27, x = px - s.tz * off * side, z = pz + s.tx * off * side;
      if (!inside(x, z)) continue;
      const R = Math.hypot(hw, hd); if (busy(x, z, R) || B.some(b => Math.hypot(b.x - x, b.z - z) < (b.R + R) * .88)) continue;
      const ux = s.tx, uz = s.tz; let clear = net.near(x, z).gap > hd + 2;
      for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (clear && (a || b)) { const g = net.near(x + ux * hw * a - uz * hd * b, z + uz * hw * a + ux * hd * b); if (g && g.gap < 3.2) clear = false; }
      if (clear) B.push({ x, z, ux, uz, hw, hd, R, h: floors * 3 + .6, floors, c: r(), u: Math.floor(r() * 8) });
    }
  });
  each(11, (s, k, px, pz) => {
    for (const side of [1, -1]) {
      const r = rng(Math.imul(s.e.id + 5, 6151) ^ Math.imul(k + 1, 49157) ^ (side + 2)); if (r() < .35) continue;
      const off = s.e.w / 2 + 3.6 + r() * 1.5, x = px - s.tz * off * side, z = pz + s.tx * off * side;
      if (inside(x, z) && net.near(x, z).gap > 2.6 && !busy(x, z, 0) && !B.some(b => Math.hypot(b.x - x, b.z - z) < b.R * .8)) T.push({ x, z, s: .75 + r() * .6, c: r() });
    }
  });
  each(38, (s, k, px, pz) => {
    const side = k & 1 ? 1 : -1, off = s.e.w / 2 + 1.1, x = px - s.tz * off * side, z = pz + s.tx * off * side;
    if (inside(x, z) && net.near(x, z).gap > .8) L.push({ x, z, h: Math.atan2(s.tz * side, -s.tx * side) });
  });
  return { segs, B, T, L };
}
