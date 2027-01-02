/* Mashina modellari koddan yasaladi (o'zimizniki, tashqi aktivsiz). Model +z ga qaraydi. */
import * as T from "three";
const col = new T.Color();

/** Geometriyalarni bitta bo'yalgan meshga yig'adi. */
export function merge(parts) {
  const P = [], N = [], C = [];
  for (const [g, c] of parts) { const q = g.index ? g.toNonIndexed() : g; P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); col.set(c); for (let i = 0; i < q.attributes.position.count; i++) C.push(col.r, col.g, col.b); }
  const o = new T.BufferGeometry(); o.setAttribute("position", new T.Float32BufferAttribute(P, 3)); o.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); o.setAttribute("color", new T.Float32BufferAttribute(C, 3)); return o;
}
export const box = (w, h, d, x = 0, y = 0, z = 0, ry = 0) => new T.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z);
const beam = (a, b, w, h) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), m = new T.Matrix4().lookAt(A, B, new T.Vector3(0, 1, 0)).setPosition(A.clone().add(B).multiplyScalar(.5)); return new T.BoxGeometry(w, h, A.distanceTo(B)).applyMatrix4(m); };

function loft(rings) { // har bir halqa: [[x,y,z],...] chapdan o'ngga
  const n = rings[0].length, P = rings.flat(2), I = [];
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j + 1 < n; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; I.push(a, b, c, b, d, c); }
  for (const [r, f] of [[0, 1], [rings.length - 1, 0]]) { const base = P.length / 3; P.push(...rings[r].flat()); for (let j = 1; j + 1 < n; j++) I.push(...(f ? [base, base + j + 1, base + j] : [base, base + j, base + j + 1])); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// pastdan tepaga, chap yon → tom → o'ng yon
const ring = (z, w, lo, hi) => { const h = hi - lo, s = [[.9, 0], [.985, .1], [1, .42], [.985, .7], [.93, .9], [.8, .985]]; return [...s.map(([a, b]) => [w * a, lo + h * b, z]), [0, hi + .025, z], ...s.toReversed().map(([a, b]) => [-w * a, lo + h * b, z])]; };

const SHAPES = {
  sedan: { L: 4.5, wb: [-1.3, 1.38], r: .32, body: [[-2.24, .68, .44, .8], [-2.19, .8, .33, .95], [-1.9, .86, .27, 1], [-1.2, .88, .24, 1], [0, .89, .22, .97], [1, .88, .22, .93], [1.6, .86, .25, .85], [2.05, .8, .29, .74], [2.21, .7, .34, .66], [2.26, .6, .42, .58]], cab: [[-1.72, .98], [-1.02, 1.39], [-.35, 1.45], [.28, 1.42], [1.12, .93]] },
  hatch: { L: 3.9, wb: [-1.2, 1.2], r: .31, body: [[-1.95, .7, .42, .86], [-1.9, .8, .32, 1], [-1.6, .85, .26, 1.03], [0, .87, .23, 1], [.9, .86, .24, .97], [1.45, .84, .27, .89], [1.8, .77, .31, .77], [1.95, .66, .36, .67], [1.99, .56, .42, .58]], cab: [[-1.84, 1.02], [-1.5, 1.45], [-.6, 1.53], [.2, 1.49], [1.12, .96]] },
  suv: { L: 4.6, wb: [-1.35, 1.4], r: .38, body: [[-2.28, .74, .5, .95], [-2.22, .86, .4, 1.12], [-1.8, .92, .34, 1.16], [0, .94, .32, 1.14], [1.1, .93, .32, 1.1], [1.7, .91, .34, 1.04], [2.1, .86, .38, .93], [2.26, .76, .44, .8], [2.3, .64, .5, .7]], cab: [[-2.12, 1.14], [-1.75, 1.66], [-.6, 1.73], [.25, 1.69], [1.1, 1.09]] },
};
const cache = {};
function parts(type) {
  if (cache[type]) return cache[type];
  const S = SHAPES[type], L = S.L / 2, top = S.cab[2][1], W = S.body[3][1], dark = 0x15181c, chrome = 0xaab2b8;
  const gl = S.cab.map(([z, y], i) => { const e = i === 0 || i === 4, b = W - .09, t = e ? b * .93 : W * .7, lo = .9; return [[b, lo, z], [b, lo + .06, z], [e ? t : (b + t) / 2 + .02, e ? y : (lo + y) / 2 + .03, z], [t, e ? y : y - .05, z], [t * .85, y, z], [0, y + .02, z], [-t * .85, y, z], [-t, e ? y : y - .05, z], [-(e ? t : (b + t) / 2 + .02), e ? y : (lo + y) / 2 + .03, z], [-b, lo + .06, z], [-b, lo, z]]; });
  const paint = [loft(S.body.map(b => ring(...b)))], R = W * .72;
  paint.push(loft(S.cab.slice(1, 4).map(([z, y]) => [[R, y - .07, z], [R * .97, y - .005, z], [R * .6, y + .022, z], [0, y + .034, z], [-R * .6, y + .022, z], [-R * .97, y - .005, z], [-R, y - .07, z]])));
  const a = S.cab, mid = (a[2][0] + a[3][0]) / 2 - .1;
  for (const s of [1, -1]) {
    paint.push(beam([s * (W - .12), a[4][1], a[4][0]], [s * R * .97, a[3][1] - .03, a[3][0]], .06, .07), beam([s * (W - .12), a[0][1], a[0][0]], [s * R * .97, a[1][1] - .03, a[1][0]], .07, .16), beam([s * (W - .075), .97, mid], [s * R, top - .05, mid], .05, .09), box(.16, .12, .1, s * (W + .1), a[4][1] + .09, a[4][0] - .28));
  }
  const misc = [[box(W * 1.5, .09, .06, 0, S.body[7][2] + .1, L - .02), dark], [box(W * .9, .08, .05, 0, S.body[7][3] - .1, L - .015), dark], [box(W * .92, .02, .055, 0, S.body[7][3] - .05, L - .01), chrome], [box(.52, .12, .02, 0, S.body[7][2] + .14, L + .02), 0xf4f4f4], [box(.58, .17, .02, 0, .66, -L), dark], [box(.52, .12, .02, 0, .66, -L - .012), 0xf4f4f4], [box(W * 1.5, .12, .08, 0, .36, -L + .03), dark], [box(W * 1.7, .1, S.L * .55, 0, S.body[4][2] + .02, 0), dark]];
  for (const s of [1, -1]) { for (const z of [.12, -.72]) misc.push([box(.02, .03, .15, s * (W + .005), S.body[4][3] - .12, z), chrome]); misc.push([box(.012, .5, .012, s * (W - .002), .68, mid), dark]);
    for (const z of S.wb) misc.push([new T.CylinderGeometry(S.r + .07, S.r + .07, .1, 24).rotateZ(Math.PI / 2).translate(s * (W - .035), S.r, z), 0x0b0c0e]); }
  const front = [], rear = [];
  for (const s of [1, -1]) { front.push([new T.SphereGeometry(1, 12, 8).scale(.19, .085, .13).translate(s * W * .68, S.body[7][3] - .09, L - .13), 0xffffff]); rear.push([box(.26, .15, .07, s * W * .72, S.body[1][3] - .14, -L + .04), 0xffffff]); }
  const wh = [[new T.CylinderGeometry(S.r, S.r, .2, 24).rotateZ(Math.PI / 2), 0x131416], [new T.CylinderGeometry(S.r * .66, S.r * .66, .21, 20).rotateZ(Math.PI / 2), 0x50565c], [new T.CylinderGeometry(S.r * .16, S.r * .16, .225, 10).rotateZ(Math.PI / 2), 0xc9ced2]];
  for (let k = 0; k < 5; k++) wh.push([box(.218, S.r * 1.16, S.r * .17).rotateX(k * Math.PI / 5), 0xc2c8cc]);
  const wheel = merge(wh), still = S.wb.flatMap(z => [1, -1].map(s => wheel.clone().translate(s * (W - .09), S.r, z)));
  return cache[type] = { S, W, top, paint: merge(paint.map(g => [g, 0xffffff])), glass: loft(gl), misc: merge(misc), front: merge(front), rear: merge(rear), wheel, still };
}

export class CarKit {
  constructor() {
    this.glass = new T.MeshStandardMaterial({ color: 0x0c1216, roughness: .08, metalness: .6 });
    this.misc = new T.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .35 });
    this.front = new T.MeshStandardMaterial({ color: 0xe9eef0, emissive: 0xfff3d0, emissiveIntensity: .1, roughness: .2 });
    this.rear = new T.MeshStandardMaterial({ color: 0x7d1016, emissive: 0xff1a10, emissiveIntensity: .15, roughness: .3 });
    this.brake = this.rear.clone(); this.brake.emissiveIntensity = 3; this.paints = new Map();
    this.sign = new T.MeshStandardMaterial({ color: 0xffb21a, emissive: 0xff9d00, emissiveIntensity: .25 });
  }
  paint(c) { if (!this.paints.has(c)) this.paints.set(c, new T.MeshPhysicalMaterial({ color: c, roughness: .34, metalness: .25, clearcoat: 1, clearcoatRoughness: .08 })); return this.paints.get(c); }
  night(n) { this.front.emissiveIntensity = .1 + n * 3.5; this.rear.emissiveIntensity = .15 + n * .9; this.sign.emissiveIntensity = .25 + n * 1.2; }
  make(type, color, { player = false, taxi = false } = {}) {
    const p = parts(type), g = new T.Group(), body = new T.Group(); g.add(body); g.userData = { body, wheels: [], r: p.S.r };
    const add = (geo, m, par = body, sh = false) => { const o = new T.Mesh(geo, m); o.castShadow = sh; o.receiveShadow = sh && player; par.add(o); return o; };
    add(p.paint, this.paint(color), body, true); add(p.glass, this.glass, body, true); add(p.misc, this.misc); add(p.front, this.front); g.userData.rear = add(p.rear, this.rear);
    if (taxi) { add(box(.5, .16, .2, 0, p.top + .12, -.25), this.sign); for (const s of [1, -1]) for (let k = 0; k < 16; k++) add(SQ, k & 1 ? this.chk1 ??= new T.MeshStandardMaterial({ color: 0x15181c }) : this.sign).position.set(s * (p.W + .004), .6 + (k >> 3) * .07, -.95 + (k & 7) * .14 + (k >> 3 & 1) * .07); }
    if (player) for (const z of p.S.wb) for (const s of [1, -1]) { const q = new T.Group(); q.position.set(s * (p.W - .09), p.S.r, z); q.userData.front = z > 0; g.add(q); q.userData.spin = add(p.wheel, this.misc, q, true); g.userData.wheels.push(q); }
    else add(cache[type].stillM ??= mergeRaw(p.still), this.misc, g);
    return g;
  }
}
const SQ = box(.012, .07, .07);
const mergeRaw = gs => { const o = new T.BufferGeometry(); for (const k of ["position", "normal", "color"]) { const a = gs.flatMap(g => [...g.attributes[k].array]); o.setAttribute(k, new T.Float32BufferAttribute(a, 3)); } return o; };
