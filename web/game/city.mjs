/* Shahar ko'rinishi: bo'laklab yuklanadigan yo'l, bino, daraxt, chiroq; osmon va ob-havo. */
import * as T from "three";
import { CHUNK, layout, hash } from "./net.mjs";
import { merge, box } from "./cars3d.mjs";

class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  tri(a, b, c, n, ua, ub, uc, col) { // normal tomonga qarab aylanish tartibini to'g'rilaydi
    const x = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), y = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), z = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (x * n[0] + y * n[1] + z * n[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
    this.p.push(...a, ...b, ...c); this.n.push(...n, ...n, ...n); this.u.push(...ua, ...ub, ...uc); this.c.push(...col, ...col, ...col);
  }
  quad(a, b, c, d, n, uv, col) { this.tri(a, b, c, n, uv[0], uv[1], uv[2], col); this.tri(a, c, d, n, uv[0], uv[2], uv[3], col); }
  mesh(m) { const g = new T.BufferGeometry(); for (const [k, a, s] of [["position", this.p, 3], ["normal", this.n, 3], ["uv", this.u, 2], ["color", this.c, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); return new T.Mesh(g, m); }
}
const UP = [0, 1, 0], W = [1, 1, 1], Z4 = [[0, 0], [0, 0], [0, 0], [0, 0]];
const strip = (B, ax, az, bx, bz, hw, y, col = W) => { const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * hw, nz = (bx - ax) / l * hw, v = [[ax + nx, y, az + nz], [bx + nx, y, bz + nz], [bx - nx, y, bz - nz], [ax - nx, y, az - nz]]; B.quad(...v, UP, v.map(q => [q[0] / 5, q[2] / 5]), col); };
const disc = (B, x, z, r, y, col = W) => { for (let k = 0; k < 10; k++) { const a = k * .6283, b = a + .6283, p = [[x, y, z], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r]]; B.tri(...p, UP, ...p.map(q => [q[0] / 5, q[2] / 5]), col); } };

const canvas = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d")); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
const noise = (base, amp, n = 9000) => canvas(256, 256, g => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); for (let i = 0; i < n; i++) { const v = hash(i, 1) > .5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${hash(i, 2) * amp})`; g.fillRect(hash(i, 3) * 256, hash(i, 4) * 256, 1 + hash(i, 5) * 2, 1 + hash(i, 6) * 2); } });
const BAYS = 8; // bitta tasvirda 8x8 deraza, har biri 3 m
function facade(lit) {
  const t = canvas(1024, 1024, g => {
    g.fillStyle = lit ? "#000" : "#fff"; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < BAYS; i++) for (let j = 0; j < BAYS; j++) {
      const x = i * 128, y = j * 128, on = hash(i, j, 3) < .42, blc = hash(i, 5) < .4;
      if (lit) { if (on) { g.fillStyle = ["#ffd58a", "#ffe9c4", "#cfe2ff", "#ffc46b"][Math.floor(hash(i, j, 4) * 4)]; g.fillRect(x + 32, y + 32, 64, 62); g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(x + 62, y + 32, 4, 62); } continue; }
      g.fillStyle = "rgba(0,0,0,.10)"; g.fillRect(x, y + 122, 128, 6); g.fillRect(x + 126, y, 2, 128);
      g.fillStyle = "#e9e9e6"; g.fillRect(x + 27, y + 27, 74, 72); const s = g.createLinearGradient(x, y + 32, x + 50, y + 94); s.addColorStop(0, "#54707f"); s.addColorStop(1, "#1f2b33"); g.fillStyle = s; g.fillRect(x + 32, y + 32, 64, 62); g.fillStyle = "#e9e9e6"; g.fillRect(x + 62, y + 32, 4, 62);
      if (blc) { g.fillStyle = "rgba(70,80,88,.55)"; g.fillRect(x + 16, y + 76, 96, 34); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x + 16, y + 76, 96, 3); }
      else if (hash(i, j, 8) < .3) { g.fillStyle = "#d5d8d8"; g.fillRect(x + 100, y + 84, 22, 18); g.fillStyle = "#8b9292"; g.fillRect(x + 104, y + 87, 11, 12); }
    }
  }); t.colorSpace = T.SRGBColorSpace; return t;
}
const TONES = [0xd9cdb8, 0xc9c2b4, 0xe3dccb, 0xb9ab96, 0xcfd3d1, 0xd8b998, 0xa9b3b3, 0xe8e2d4].map(c => { const k = new T.Color(c); return [k.r, k.g, k.b]; });
const ROOFS = [0x7d4a38, 0x5f6b70, 0x8b5a42, 0x4f5f58, 0x77716a].map(c => { const k = new T.Color(c); return [k.r, k.g, k.b]; });

export function label(text, color = "#ffb21a", w = 9) {
  const t = canvas(512, 96, g => { g.fillStyle = "#10191d"; g.beginPath(); g.roundRect(2, 2, 508, 92, 16); g.fill(); g.fillStyle = color; g.font = "700 46px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 256, 50, 480); }); t.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.PlaneGeometry(w, w * 96 / 512), new T.MeshBasicMaterial({ map: t, side: T.DoubleSide })); return m;
}

export class City {
  constructor(scene, net, q) {
    this.scene = scene; this.net = net; this.view = q.view; this.chunks = new Map(); this.night = 0;
    const ground = (o, order) => Object.assign(new T.MeshStandardMaterial({ roughness: .95, depthWrite: false, ...o }), { userData: { order } });
    const asphalt = noise("#8d9094", .22), soil = noise("#b9b39a", .16); soil.repeat.set(60, 60);
    this.m = {
      walk: ground({ color: 0xa8a59c, map: noise("#e4e2dc", .1) }, -3), road: ground({ color: 0x8b8b89, map: asphalt, roughness: .85 }, -2), mark: ground({ color: 0xf0f0ea, roughness: .7 }, -1),
      wall: new T.MeshStandardMaterial({ map: facade(false), emissiveMap: facade(true), emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughness: .82 }),
      roof: new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), tree: new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), lamp: new T.MeshStandardMaterial({ color: 0x5b6469, roughness: .6, metalness: .5 }),
      bulb: new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffc878, emissiveIntensity: 0 }),
      pool: new T.MeshBasicMaterial({ map: canvas(128, 128, g => { const r = g.createRadialGradient(64, 64, 2, 64, 64, 63); r.addColorStop(0, "rgba(255,196,110,.62)"); r.addColorStop(1, "rgba(255,190,100,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }),
      poi: new T.MeshStandardMaterial({ vertexColors: true, roughness: .7 }),
    };
    this.ground = new T.Mesh(new T.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), ground({ color: 0x8f9a6b, map: soil })); this.ground.renderOrder = -4; this.ground.receiveShadow = true; scene.add(this.ground);
    const leaf = (r, y, x, z, c) => [new T.IcosahedronGeometry(r, 1).scale(1, .85, 1).translate(x, y, z), c];
    this.g = { tree: merge([[new T.CylinderGeometry(.11, .17, 2.2, 6).translate(0, 1.1, 0), 0x6a5240], leaf(1.35, 3.4, 0, 0, 0x4f7a3a), leaf(1, 4.3, .4, .3, 0x5d8a45), leaf(.95, 3, -.7, .5, 0x446c33), leaf(.85, 3.1, .6, -.7, 0x547f3e)]),
      lamp: merge([[new T.CylinderGeometry(.07, .11, 8, 6).translate(0, 4, 0), 0xffffff], [box(.07, .07, 2, 0, 8, .9), 0xffffff]]), bulb: box(.28, .09, .7, 0, 7.94, 1.7), pool: new T.PlaneGeometry(26, 26).rotateX(-Math.PI / 2).translate(0, .09, 1.9) };
    for (const p of net.pois) this.poi(p); for (const k of net.marks) this.mark(k);
  }
  poi(p) {
    const g = new T.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = p.h; const add = (a, m = this.m.poi) => { const o = new T.Mesh(merge(a), m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    if (p.type === "cam") { add([[box(.14, 5, .14, 0, 2.5, 0), 0x778087], [box(.5, .35, .7, 0, 5.1, 0), 0xe8ecee], [box(.3, .22, .05, 0, 5.1, .36), 0x111111]]); }
    else {
      const s = new T.Mesh(new T.PlaneGeometry(24, 20).rotateX(-Math.PI / 2).translate(0, .04, 2), this.m.road); s.renderOrder = -2; s.receiveShadow = true; g.add(s);
      if (p.type === "branch") {
        add([[box(16, 5, 7, 0, 2.5, -4.5), 0xe6e8e6], [box(16.4, .5, 7.4, 0, 5.1, -4.5), 0x17333a], [box(4, 3.4, .1, -5, 1.7, -.95), 0x28474f], [box(4, 3.4, .1, 0, 1.7, -.95), 0x28474f], [box(3.4, 2.6, .1, 5.2, 1.5, -.95), 0x9fc4cc]]);
        const l = label(`NOVACORE · ${p.name}`, "#ffb21a", 11); l.position.set(0, 6.5, -.8); g.add(l);
      } else {
        add([[box(11, .5, 7, 0, 4.8, 0), 0xf1f2f0], [box(11.1, .22, 7.1, 0, 4.65, 0), 0x1f8f84], [box(.3, 4.6, .3, -4.5, 2.3, 0), 0xbfc6c8], [box(.3, 4.6, .3, 4.5, 2.3, 0), 0xbfc6c8], [box(.8, 1.7, .5, -2, .85, 0), 0x1f8f84], [box(.8, 1.7, .5, 2, .85, 0), 0x1f8f84], [box(7, 3, 4, 0, 1.5, -6.5), 0xe8e4da]]);
        const l = label(p.name, "#7fe3d4", 8); l.position.set(0, 6, 3); g.add(l);
      }
    }
    g.visible = false; this.scene.add(g); p.obj = g;
  }
  mark(k) { // soddalashtirilgan konsept shakllar
    const g = new T.Group(); g.position.set(k.x, 0, k.z); let a = [];
    if (k.type === "tower") { a = [[new T.CylinderGeometry(3.2, 7, 180, 12).translate(0, 90, 0), 0xc9ced0], [new T.CylinderGeometry(10, 6, 9, 20).translate(0, 100, 0), 0x6f8b96], [new T.CylinderGeometry(8, 9, 7, 20).translate(0, 116, 0), 0xb9c4c8], [new T.CylinderGeometry(1, 2.4, 190, 8).translate(0, 275, 0), 0xc4513c]]; for (const t of [0, 2.094, 4.189]) { const c = new T.CylinderGeometry(1.6, 2.6, 105, 8).rotateZ(.26).translate(15, 46, 0).rotateY(t); a.push([c, 0xbfc6c9]); } }
    if (k.type === "chorsu") a = [[new T.CylinderGeometry(33, 34, 8, 32).translate(0, 4, 0), 0xd8c6a0], [new T.SphereGeometry(33, 32, 12, 0, 6.3, 0, Math.PI / 2).scale(1, .62, 1).translate(0, 8, 0), 0x2f8fa8], [new T.CylinderGeometry(6, 7, 4, 16).translate(0, 29, 0), 0xe9dcc0], [new T.SphereGeometry(6, 16, 8, 0, 6.3, 0, Math.PI / 2).scale(1, .6, 1).translate(0, 31, 0), 0x2f8fa8]];
    if (k.type === "hotel") { for (let f = 0; f < 17; f++) a.push([box(76, 2.1, 15, 0, 7 + f * 3.3, 0), 0xe2dac6], [box(74, 1.2, 14, 0, 8.6 + f * 3.3, 0), 0x4a5f6b]); a.push([box(84, 5, 22, 0, 2.5, 0), 0xcfc5ae]); for (let x = -36; x <= 36; x += 6) a.push([box(.7, 56, 15.8, x, 34, 0), 0xeee7d6]); }
    const m = new T.Mesh(merge(a), this.m.poi); m.castShadow = true; g.add(m); this.scene.add(g); k.obj = g;
  }
  build(i, j) {
    const L = layout(this.net, i, j), g = new T.Group(), R = new Buf(), S = new Buf(), M = new Buf(), A = new Buf(), F = new Buf();
    for (const s of L.segs) {
      const e = s.e, hw = e.w / 2;
      if (e.cls <= 4) { strip(S, s.ax, s.az, s.bx, s.bz, hw + 2.3, .02); disc(S, s.ax, s.az, hw + 2.3, .02); disc(S, s.bx, s.bz, hw + 2.3, .02); }
      strip(R, s.ax, s.az, s.bx, s.bz, hw, .04); disc(R, s.ax, s.az, hw, .04); disc(R, s.bx, s.bz, hw, .04);
      const at = (d, o) => [s.ax + s.tx * (d - s.s) - s.tz * o, s.az + s.tz * (d - s.s) + s.tx * o], A0 = Math.max(s.s, 14), A1 = Math.min(s.s + s.l, e.len - 14);
      const line = (o, gap, len) => { for (let k = Math.ceil(A0 / gap); k * gap < A1; k++) { const a = at(k * gap, o), b = at(Math.min(A1, k * gap + len), o); strip(M, ...a, ...b, .075, .05); } };
      if (!e.ow && e.cls <= 4) { if (e.cls <= 2) { line(.16, 6, 6.1); line(-.16, 6, 6.1); } else line(0, 9, 3.5); }
      for (let n = e.ow ? 1 : -e.lanes + 1; n < e.lanes; n++) if (e.ow || n) line(e.ow ? -hw + n * e.lw : n * e.lw, 9, 3);
      if (e.cls <= 3 && e.len > 50) for (const [nd, d] of [[e.from, 9], [e.to, e.len - 9]]) if (this.net.deg[nd] >= 3 && d >= s.s && d < s.s + s.l) for (let o = -hw + .7; o < hw - .3; o += 1.1) strip(M, ...at(d - 1.6, o), ...at(d + 1.6, o), .27, .05); // zebra
    }
    for (const b of L.B) {
      const c = TONES[Math.floor(b.c * 8)], rc = ROOFS[Math.floor(hash(b.c * 1e6 | 0) * 5)], P = (a, d, y) => [b.x + b.ux * b.hw * a - b.uz * b.hd * d, y, b.z + b.uz * b.hw * a + b.ux * b.hd * d];
      for (const [a0, d0, a1, d1, nx, nz, w] of [[-1, -1, 1, -1, b.uz, -b.ux, b.hw], [1, -1, 1, 1, b.ux, b.uz, b.hd], [1, 1, -1, 1, -b.uz, b.ux, b.hw], [-1, 1, -1, -1, -b.ux, -b.uz, b.hd]]) {
        const u0 = b.u / BAYS, u1 = u0 + Math.round(w * 2 / 3) / BAYS, v0 = b.u / BAYS, v1 = v0 + b.h / 3 / BAYS; A.quad(P(a0, d0, 0), P(a1, d1, 0), P(a1, d1, b.h), P(a0, d0, b.h), [nx, 0, nz], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], c);
      }
      if (b.floors < 3) { const t = b.h + 1.7, r1 = [b.x - b.ux * (b.hw - b.hd * .9), t, b.z - b.uz * (b.hw - b.hd * .9)], r2 = [b.x + b.ux * (b.hw - b.hd * .9), t, b.z + b.uz * (b.hw - b.hd * .9)], k = 1.08, q = [P(-k, -k, b.h - .1), P(k, -k, b.h - .1), P(k, k, b.h - .1), P(-k, k, b.h - .1)], s = 1 / Math.hypot(1.8, b.hd), ny = b.hd * s, nn = 1.8 * s;
        F.quad(q[0], q[1], r2, r1, [b.uz * nn, ny, -b.ux * nn], Z4, rc); F.quad(q[2], q[3], r1, r2, [-b.uz * nn, ny, b.ux * nn], Z4, rc); F.tri(q[1], q[2], r2, [b.ux * nn, ny, b.uz * nn], ...Z4.slice(1), rc); F.tri(q[3], q[0], r1, [-b.ux * nn, ny, -b.uz * nn], ...Z4.slice(1), rc);
      } else { F.quad(P(-1, -1, b.h), P(1, -1, b.h), P(1, 1, b.h), P(-1, 1, b.h), UP, Z4, [.42, .42, .41]); for (const [a, d] of [[-.5, 0], [.45, .2]]) { const q = (x, z, y) => { const o = P(a, d, y); return [o[0] + b.ux * x - b.uz * z, y, o[2] + b.uz * x + b.ux * z]; }; for (const [x0, z0, x1, z1, nx, nz] of [[-1.5, -1, 1.5, -1, b.uz, -b.ux], [1.5, -1, 1.5, 1, b.ux, b.uz], [1.5, 1, -1.5, 1, -b.uz, b.ux], [-1.5, 1, -1.5, -1, -b.ux, -b.uz]]) F.quad(q(x0, z0, b.h), q(x1, z1, b.h), q(x1, z1, b.h + 1.8), q(x0, z0, b.h + 1.8), [nx, 0, nz], Z4, [.62, .61, .58]); F.quad(q(-1.5, -1, b.h + 1.8), q(1.5, -1, b.h + 1.8), q(1.5, 1, b.h + 1.8), q(-1.5, 1, b.h + 1.8), UP, Z4, [.45, .45, .44]); } }
    }
    for (const [b, m, cast] of [[S, this.m.walk], [R, this.m.road], [M, this.m.mark], [A, this.m.wall, 1], [F, this.m.roof, 1]]) if (b.p.length) { const o = b.mesh(m); o.renderOrder = m.userData.order || 0; o.castShadow = !!cast; o.receiveShadow = true; g.add(o); }
    const inst = (geo, m, list, f, cast) => { if (!list.length) return; const o = new T.InstancedMesh(geo, m, list.length), x = new T.Object3D(); list.forEach((t, k) => { x.position.set(t.x, 0, t.z); x.rotation.set(0, 0, 0); x.scale.setScalar(1); f(x, t); x.updateMatrix(); o.setMatrixAt(k, x.matrix); }); o.castShadow = !!cast; o.computeBoundingSphere(); g.add(o); return o; };
    inst(this.g.tree, this.m.tree, L.T, (x, t) => { x.rotation.y = t.c * 6.28; x.scale.set(t.s, t.s * (.9 + t.c * .35), t.s); }, 1);
    for (const [a, m] of [[this.g.lamp, this.m.lamp], [this.g.bulb, this.m.bulb], [this.g.pool, this.m.pool]]) inst(a, m, L.L, (x, t) => { x.rotation.y = t.h; });
    this.scene.add(g); return { g, L };
  }
  /** O'yinchi atrofidagi bo'laklarni yuklaydi; all — hammasini birdan (teleport). */
  update(x, z, all) {
    const ci = Math.floor(x / CHUNK), cj = Math.floor(z / CHUNK), V = this.view; this.ground.position.set(Math.round(x / 50) * 50, 0, Math.round(z / 50) * 50); let best = null, bd = 1e9;
    for (let i = ci - V; i <= ci + V; i++) for (let j = cj - V; j <= cj + V; j++) { const k = i + ":" + j; if (this.chunks.has(k)) continue; const d = Math.hypot((i + .5) * CHUNK - x, (j + .5) * CHUNK - z); if (d > (V + .6) * CHUNK) continue; if (all) this.chunks.set(k, this.build(i, j)); else if (d < bd) { bd = d; best = [k, i, j]; } }
    if (best) this.chunks.set(best[0], this.build(best[1], best[2]));
    for (const [k, c] of this.chunks) { const [i, j] = k.split(":").map(Number); if (Math.abs(i - ci) > V + 1 || Math.abs(j - cj) > V + 1) { this.scene.remove(c.g); c.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh) o.geometry.dispose(); }); this.chunks.delete(k); } }
    const far = (V + .5) * CHUNK; for (const p of this.net.pois) p.obj.visible = Math.hypot(p.x - x, p.z - z) < far; for (const p of this.net.marks) p.obj.visible = Math.hypot(p.x - x, p.z - z) < (p.type === "tower" ? 4000 : far);
  }
  /** Yaqin atrofdagi to'siqlar. */
  *near(x, z) { const ci = Math.floor(x / CHUNK), cj = Math.floor(z / CHUNK); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const c = this.chunks.get(i + ":" + j); if (c) yield c.L; } }
  setNight(n, wet) { this.m.wall.emissiveIntensity = n * .9; this.m.bulb.emissiveIntensity = n * 6; this.m.pool.opacity = n; this.m.road.roughness = wet ? .4 : .85; this.m.road.color.setHex(wet ? 0x6a6e73 : 0x8b8b89); }
}

const mix = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t), sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export class Sky {
  constructor(scene, renderer, q) {
    this.scene = scene; this.u = { top: { value: new T.Color() }, low: { value: new T.Color() }, sun: { value: new T.Vector3() }, glow: { value: new T.Color() }, night: { value: 0 } };
    const mat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: this.u, vertexShader: "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "varying vec3 d;uniform vec3 top,low,sun,glow;uniform float night;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}void main(){vec3 n=normalize(d);float s=max(dot(n,sun),0.);vec3 c=mix(low,top,pow(clamp(n.y,0.,1.),.5));c+=glow*(pow(s,900.)*9.+pow(s,12.)*.35);float a=atan(n.x,-n.z);float m=.035+.02*sin(a*7.)+.014*sin(a*17.+1.)+.008*sin(a*41.);m*=smoothstep(-.3,.5,sin(a-.2));if(n.y<m&&n.y>-.02)c=mix(c,mix(low,top,.55)*.8,.55);if(night>.5&&n.y>.05&&h(floor(n*240.))>.9985)c+=(night-.5)*1.2;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" });
    this.dome = new T.Mesh(new T.SphereGeometry(500, 32, 20), mat); this.dome.renderOrder = -10; this.dome.frustumCulled = false; scene.add(this.dome);
    this.sun = new T.DirectionalLight(0xffffff, 3); this.sun.castShadow = q.shadow > 0; const s = this.sun.shadow; s.mapSize.set(q.shadow || 1024, q.shadow || 1024); Object.assign(s.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 420 }); s.bias = -.0004; s.normalBias = .05; scene.add(this.sun, this.sun.target);
    this.hemi = new T.HemisphereLight(0xffffff, 0x777755, 1); scene.add(this.hemi); scene.fog = new T.Fog(0xffffff, 120, q.view * CHUNK * .98);
    this.pm = new T.PMREMGenerator(renderer); this.env = null; this.last = -9; this.wet = null;
    const n = 1400, p = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const x = hash(i, 1) * 50 - 25, y = hash(i, 2) * 22, z = hash(i, 3) * 50 - 25; p.set([x, y, z, x + .05, y + .7, z], i * 6); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); this.rain = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xbfd0dc, transparent: true, opacity: .32 })); this.rain.frustumCulled = false; scene.add(this.rain);
  }
  update(t, cam, focus, wet, dt) {
    const h = t % 1440 / 60, el = Math.sin((h - 5.5) / 14.5 * Math.PI), az = (h - 12.75) / 12 * Math.PI, day = sm(-.08, .3, el), night = 1 - sm(-.14, .14, el), dusk = sm(-.2, .05, el) * (1 - sm(.1, .5, el));
    const e = el > -.06 ? Math.max(.06, el * .95) : .8, a = el > -.06 ? az : .8, dir = new T.Vector3(-Math.sin(a) * Math.sqrt(1 - e * e), e, Math.cos(a) * Math.sqrt(1 - e * e)).normalize(); // quyosh janubdan o'tadi
    let top = mix(0x0b1530, 0x3f7fc0, day), low = mix(0x2a3550, 0xc3d6e2, day).lerp(new T.Color(0xf09a5a), dusk * .75); top.lerp(new T.Color(0x4b4470), dusk * .4); if (wet) { const g = mix(0x141a22, 0x98a2aa, day); top.lerp(g, .8); low.lerp(g, .8); }
    this.u.top.value.copy(top); this.u.low.value.copy(low); this.u.sun.value.copy(dir); this.u.glow.value.copy(el > -.06 ? mix(0xffffff, 0xffa860, dusk) : new T.Color(0x556677)).multiplyScalar(wet ? .1 : el > -.06 ? 1 : .25); this.u.night.value = wet ? 0 : night;
    this.scene.fog.color.copy(low); this.dome.position.copy(cam);
    this.sun.color.copy(el > -.06 ? mix(0xfff4e2, 0xff9d5c, dusk) : new T.Color(0x8fa8d8)); this.sun.intensity = (el > -.06 ? 3.4 * sm(-.06, .25, el) : 1 * sm(.06, .2, -el)) * (wet ? .3 : 1);
    const f = new T.Vector3(Math.round(focus.x / 4) * 4, 0, Math.round(focus.z / 4) * 4); this.sun.target.position.copy(f); this.sun.position.copy(f).addScaledVector(dir, 200);
    this.hemi.color.copy(mix(0x7384ad, 0xe6ebee, day)); this.hemi.groundColor.copy(mix(0x4a4038, 0xa39c84, day)); this.hemi.intensity = 1.7 - day * .15;
    if (Math.abs(t - this.last) > 12 || wet !== this.wet) { this.last = t; this.wet = wet; const s = new T.Scene(), d = this.dome.clone(); d.position.set(0, 0, 0); s.add(d, new T.Mesh(new T.CircleGeometry(400, 24).rotateX(-Math.PI / 2).translate(0, -6, 0), new T.MeshBasicMaterial({ color: mix(0x0c0d10, 0x6d6a5e, day) }))); this.env?.dispose(); this.env = this.pm.fromScene(s, .02, .1, 900); this.scene.environment = this.env.texture; this.scene.environmentIntensity = .25 + day * .3; }
    this.rain.visible = wet; if (wet) { this.ry = ((this.ry || 0) + dt * 17) % 22; this.rain.position.set(cam.x, cam.y - 11 - this.ry, cam.z); this.rain.position.y = cam.y - 9 - this.ry % 11; }
    return night;
  }
}
