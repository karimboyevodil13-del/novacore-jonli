/* Navigatsiya va buyurtmalar. Marshrut — web/map/road-graph.js dagi A*. */
import { toXZ } from "./net.mjs";

/** Mashina turgan joydan node gacha marshrut: [{x,z,cls}] va uzunligi. Boshlanishi — harakat yo'nalishidagi keyingi tugun. */
export function route(net, graph, b, node) {
  const n = net.nearFar(b.x, b.z); if (!n) return null;
  const fwd = n.e.ow || Math.sin(b.h) * n.seg.tx + Math.cos(b.h) * n.seg.tz >= 0, start = fwd ? n.e.to : n.e.from;
  const pts = [{ x: n.x, z: n.z, cls: n.e.cls }], e = n.e;
  for (let i = fwd ? 0 : e.cum.length - 1; i >= 0 && i < e.cum.length; i += fwd ? 1 : -1) if (fwd ? e.cum[i] > n.s : e.cum[i] < n.s) pts.push({ x: e.p[2 * i], z: e.p[2 * i + 1], cls: e.cls });
  if (start !== node) {
    const conv = g => g && g.length > 1 && finish(g.map(q => { const [x, z] = toXZ(q.lat, q.lon); return { x, z, cls: q.cls }; })), k = fwd ? e.p.length - 4 : 2; // kelingan yo'lning oldingi nuqtasi
    let g = conv(graph.route(start, node));
    const turns = r => Math.hypot(r.pts[1].x - e.p[k], r.pts[1].z - e.p[k + 1]) < .6;
    if (!g || turns(g)) { // darhol orqaga burilish o'rniga aylanib o'tish, farqi 1.5 km dan oshmasa
      let best = null;
      for (const q of net.out[start]) {
        if (q.e === e) continue; const to = q.dir > 0 ? q.e.to : q.e.from, r = to === node ? null : conv(graph.route(to, node)); if (!r && to !== node) continue;
        const leg = []; for (let i = q.dir > 0 ? 0 : q.e.cum.length - 1; i >= 0 && i < q.e.cum.length; i += q.dir) leg.push({ x: q.e.p[2 * i], z: q.e.p[2 * i + 1], cls: q.e.cls });
        if (r && Math.hypot(r.pts[1].x - leg.at(-2).x, r.pts[1].z - leg.at(-2).z) < .5) continue; // yana orqaga qaytaradi
        const c = finish([...leg, ...(r ? r.pts.slice(1) : [])]); if (c.len > 0 && (!best || c.len < best.len)) best = c;
      }
      if (best && (!g || best.len < g.len + 1500)) g = best;
    }
    if (!g) return null; pts.push(...g.pts.slice(1));
  }
  return finish(pts);
}
export function finish(pts) { let L = 0; pts[0].s = 0; for (let i = 1; i < pts.length; i++) pts[i].s = L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); return { pts, len: L, i: 0 }; }

/** Marshrutdagi o'rin: qolgan masofa va og'ish. i indeksi faqat oldinga suriladi. */
export function progress(r, x, z) {
  let bd = Infinity, bi = r.i, bt = 0; const lim = Math.max(r.s || 0, r.pts[r.i].s) + 250; // bo'lak uzun bo'lsa ham keyingisi ko'rinsin
  for (let i = r.i; i + 1 < r.pts.length && r.pts[i].s < lim; i++) {
    const a = r.pts[i], b = r.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)), d = Math.hypot(a.x + dx * t - x, a.z + dz * t - z);
    if (d < bd - .01) { bd = d; bi = i; bt = t; }
  }
  r.i = bi; const s = r.s = r.pts[bi].s + bt * ((r.pts[bi + 1]?.s ?? r.pts[bi].s) - r.pts[bi].s);
  return { off: bd, s, left: r.len - s };
}

/** Keyingi burilish: {dist, side: "chapga"|"o‘ngga"|"orqaga"} yoki null. */
export function nextTurn(r, s, ahead = 400) {
  const dirAt = d => { let i = 0; while (i + 2 < r.pts.length && r.pts[i + 1].s <= d) i++; const a = r.pts[i], b = r.pts[i + 1]; return Math.atan2(b.x - a.x, b.z - a.z); };
  for (let d = s + 6; d < Math.min(r.len - 14, s + ahead); d += 8) {
    let k = dirAt(d + 14) - dirAt(d - 6); k = Math.atan2(Math.sin(k), Math.cos(k));
    if (Math.abs(k) > .7) return { dist: d - s, side: Math.abs(k) > 2.5 ? "orqaga" : k > 0 ? "chapga" : "o‘ngga" };
  }
  return null;
}

/** Marshrutning s masofasidagi o'rin va yo'nalish. */
export function poseAt(r, s) { s = Math.max(0, s); let i = 0; while (i + 2 < r.pts.length && r.pts[i + 1].s < s) i++; const a = r.pts[i], b = r.pts[i + 1], t = (s - a.s) / (b.s - a.s || 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, h: Math.atan2(b.x - a.x, b.z - a.z) }; }
/** Kelgan yo'lidan darhol ortga qaytish (180°) bormi. */
export function sharp(r) { for (let i = 1; i + 1 < r.pts.length; i++) { const [a, b, c] = r.pts.slice(i - 1, i + 2), ux = b.x - a.x, uz = b.z - a.z, vx = c.x - b.x, vz = c.z - b.z, l = Math.hypot(ux, uz) * Math.hypot(vx, vz); if (l > .25 && (ux * vx + uz * vz) / l < -.97) return true; } return false; }

/** Yaqin atrofdan yangi buyurtma: odatda olish 1 km gacha, safar 1–6 km. */
export function makeOffer(net, graph, b, rnd) {
  const pick = (x, z, lo, hi) => { for (let t = 0; t < 400; t++) { const n = graph.active[Math.floor(rnd() * graph.active.length)], p = net.nodes[n], d = Math.hypot(p[0] - x, p[1] - z); if (d > lo && d < hi && net.deg[n] > 2) return n; } return -1; };
  for (let t = 0; t < 16; t++) { // siyrak hududda qidiruv kengayib boradi
    const from = pick(b.x, b.z, 150, 800 + t * 200); if (from < 0) continue;
    const p = net.nodes[from], to = pick(p[0], p[1], 700, 2300 + t * 150); if (to < 0) continue;
    const a = route(net, graph, b, from); if (!a || a.len < 40 || a.len > 2600 + t * 250) continue;
    const r = route(net, graph, poseAt(a, a.len - 16), to); if (!r || r.len < 700 || r.len > 6000) continue;
    if (t < 11 && (sharp(a) || sharp(r))) continue; // keskin orqaga burilishli yo'l — faqat boshqa iloj bo'lmasa
    return { from, to, approach: a, km: r.len / 1000, expect: r.len / 7.5 + 35 };
  }
  return null;
}
