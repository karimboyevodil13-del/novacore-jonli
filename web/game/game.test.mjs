import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import * as C from "./career.mjs"; import * as P from "./physics.mjs"; import { Net, layout, rng, CHUNK } from "./net.mjs"; import * as T from "./trip.mjs"; import { Traffic } from "./traffic.mjs";
globalThis.window = {}; await import("../map/road-graph.js"); const NC = globalThis.window.NC;
const raw = JSON.parse(fs.readFileSync(new URL("../data/roads-tashkent.demo.json", import.meta.url))), net = new Net(raw), graph = new NC.RoadGraph(raw);
const good = { km: 2.5, fare: 30000, sec: 200, expect: 300, hits: 0, speeding: 0 };

test("karyera: ijaradan uch filialgacha yo‘l bor", () => {
  const s = C.newCareer(), r = rng(1); assert.equal(C.buyCar(s, "chaqqon").ok, false);
  let n = 0; const trip = () => { C.settle(s, { ...good, fare: C.fare(s, 2.2) }); n++; if (n % 4 === 0) C.endShift(s, r); };
  while (!C.buyCar(s, "chaqqon").ok) { trip(); assert.ok(n < 60, "birinchi mashina juda qiyin"); }
  const first = n; C.drive(s, s.cars[0].uid);
  while (!C.buyLicense(s).ok) { trip(); assert.ok(n < 200); }
  while (!s.won) { trip(); const nb = C.BRANCH_IDS[s.branches.length]; if (nb) C.openBranch(s, nb); if (s.money > 900000 || s.branches.length === 3) { const b = C.buyCar(s, "karvon"); if (b.ok) C.hire(s, b.car.uid, r); } assert.ok(n < 900, "maqsadga yetib bo‘lmayapti"); }
  console.log("safarlar: birinchi mashina", first, "· yakun", n); assert.equal(s.branches.length, 3);
});
test("baho: urilish va kechikish jazolanadi, toza safarda choychaqa", () => {
  const s = C.newCareer(), a = C.settle(s, good); assert.equal(a.stars, 5); assert.ok(a.tip > 0);
  const b = C.settle(s, { ...good, hits: 3, sec: 700 }); assert.ok(b.stars < 2); assert.equal(b.tip, 0);
});
test("qarz: kredit mashinasi qaytariladi, pul cheksiz minusga ketmaydi", () => {
  const s = C.newCareer(); s.money = 1e6; s.xp = 1e4; C.buyCar(s, "karvon"); C.drive(s, s.cars[0].uid); s.money = -9e5; C.closeDay(s, () => .5); assert.equal(s.cars.length, 0); assert.equal(s.active, "ijara"); assert.equal(s.money, 0);
});
test("saqlash: aylanma va buzilgan fayl", () => {
  const s = C.newCareer(); s.money = 1e7; s.xp = 1e4; C.buyCar(s, "saroy"); assert.deepEqual(C.restore(JSON.stringify(s)), s);
  for (const x of ["", "{", "null", "{\"v\":99}"]) assert.equal(C.restore(x), null);
  const z = C.restore(JSON.stringify({ v: 1, money: "x", active: 7, cars: [{ type: "__proto__", uid: 1 }, null], rating: 99 })); assert.equal(z.cars.length, 0); assert.equal(z.active, "ijara"); assert.equal(z.rating, 5); C.activeSpec(z);
});
test("kun 06:00 da yopiladi, yollangan haydovchi daromad beradi", () => {
  const s = C.newCareer(); assert.equal(C.day(s), 1); s.t = 1799.5; assert.equal(C.day(s), 1); const r = C.tick(s, 1, () => .5); assert.equal(r.rent, C.RENT); assert.equal(C.day(s), 2);
});
const env = { mu: 1, off: false, power: 1 }, sp = C.CARS.ijara, run = (b, i, t, e = env) => { for (let k = 0; k < t * 120; k++) P.step(b, { gas: 0, brake: 0, steer: 0, hand: false, ...i }, e, sp, 1 / 120); return b; };
test("fizika: tezlanish, tormoz, to‘xtash, orqaga, chap/o‘ng", () => {
  const b = P.newBody(); let t = 0; while (b.u < 27.8 && t < 40) { run(b, { gas: 1 }, .1); t += .1; } assert.ok(t > 7 && t < 16, `0-100: ${t}`);
  const z = b.z; run(b, { brake: 1 }, 5); assert.ok(b.z - z > 35 && b.z - z < 60, `tormoz ${b.z - z}`);
  run(b, { brake: 1 }, 3); assert.ok(b.u < -2); run(b, {}, 20); assert.equal(b.u, 0);
  const c = P.newBody(); run(c, { gas: 1 }, 2); run(c, { gas: .3, steer: 1 }, 1); assert.ok(c.x < 0 && c.h < 0, "z+ ga qarab o‘ng tomon = -x");
  assert.equal(run(P.newBody(), { gas: 1 }, 3, { ...env, power: 0 }).u, 0, "yoqilg‘isiz yurmaydi");
});
test("fizika: yomg‘irda tormoz yo‘li uzunroq", () => { const d = mu => { const b = P.newBody(); b.vz = 20; const e = { ...env, mu }; run(b, { brake: 1 }, 8, e); return b.z; }; assert.ok(d(.6) > d(1) * 1.4); });
test("to‘qnashuv: devordan o‘tib ketmaydi", () => { const b = P.newBody(0, -20, 0); b.vz = 30; let m = 0; for (let k = 0; k < 240; k++) { P.step(b, { gas: 1, brake: 0, steer: 0, hand: false }, env, sp, 1 / 120); m = Math.max(m, P.hitBox(b, { x: 0, z: 0, ux: 1, uz: 0, hw: 10, hd: 5 })); } assert.ok(m > 25); assert.ok(b.z < -5); });
test("shahar: binolar yo‘l ustida emas, bir xil natija", () => {
  let n = 0; for (const [i, j] of [[0, 0], [3, -5], [-15, -20], [22, -29], [-10, 36], [-12, 10]]) { const a = layout(net, i, j); n += a.B.length; assert.deepEqual(a.B, layout(net, i, j).B);
    for (const b of a.B) for (let u = -1; u <= 1; u += .25) for (let v = -1; v <= 1; v += .5) { const g = net.near(b.x + b.ux * b.hw * u - b.uz * b.hd * v, b.z + b.uz * b.hw * u + b.ux * b.hd * v); assert.ok(!g || g.gap > .5, `bino yo‘lda ${g?.gap}`); } }
  assert.ok(n > 60, `bino kam ${n}`);
});
test("POI: 3 filial va shoxobchalar, to‘xtash joyi yo‘lda", () => { const b = net.pois.filter(p => p.type === "branch"), f = net.pois.filter(p => p.type === "fuel"); assert.equal(b.length, 3); assert.ok(f.length >= 20, f.length); for (const p of [...b, ...f]) { assert.ok(net.near(p.sx, p.sz).gap < 0); assert.ok(net.near(p.x, p.z).gap > 10); } });
test("buyurtma va marshrut: uzluksiz, tugaydi", () => {
  const r = rng(4); for (const p of net.pois.filter(p => p.type === "branch")) for (let k = 0; k < 8; k++) { const b = { x: p.sx, z: p.sz, h: p.sh }, o = T.makeOffer(net, graph, b, r); assert.ok(o, p.id); assert.ok(o.km >= .7 && o.km < 6.1); const q = T.route(net, graph, b, o.from), e = q.pts.at(-1); assert.ok(Math.hypot(e.x - net.nodes[o.from][0], e.z - net.nodes[o.from][1]) < 3); const pr = T.progress(q, e.x, e.z); assert.ok(pr.s >= 0); } });
test("burilish tomoni", () => { const f = (x) => T.finish([{ x: 0, z: 0 }, { x: 0, z: 100 }, { x, z: 100 }]); assert.equal(T.nextTurn(f(100), 20).side, "chapga"); assert.equal(T.nextTurn(f(-100), 20).side, "o‘ngga"); });
test("trafik: harakatlanadi, yo‘lda qoladi, tiqilib qolmaydi", () => {
  const p = net.pois[0], b = { x: p.x, z: p.z, h: 0, u: 0 }, t = new Traffic(net, 30, rng(9)); let moved = 0, off = 0, n = 0;
  for (let k = 0; k < 60 * 90; k++) { t.update(1 / 60, b); if (k > 1200 && k % 60 === 0) for (const c of t.cars) { n++; if (c.v > 1) moved++; if (net.near(c.x, c.z)?.gap > .5) off++; } }
  assert.ok(t.cars.length > 20, t.cars.length); assert.ok(moved / n > .6, `harakatda ${moved / n}`); assert.ok(off / n < .03, `yo‘ldan chiqqan ${off / n}`);
});
test("trafik: turib qolgan o‘yinchini aylanib o‘tadi, abadiy kutmaydi", () => {
  const e = net.edges.find(e => e.cls === 3 && !e.ow && e.len > 300), q = net.at(e, 150, 1, net.laneOff(e, 0)), b = { x: q.x, z: q.z, h: q.h + 1.5, u: 0 }, t = new Traffic(net, 0, rng(3)), s = net.at(e, 110, 1, net.laneOff(e, 0));
  const c = { id: 1, e, dir: 1, lane: 0, d: 110, x: s.x, z: s.z, h: s.h, v: 6, pref: 1, stuck: 0, halt: 0 }; c.nx = t.next(c); t.cars.push(c); let halted = false, gap = 99;
  for (let k = 0; k < 60 * 25 && c.e === e && c.d < 175; k++) { t.update(1 / 60, b); if (c.v < .3) halted = true; gap = Math.min(gap, Math.hypot(c.x - b.x, c.z - b.z)); } assert.ok(halted, "avval to‘xtashi kerak"); assert.ok(c.e !== e || c.d >= 175, `o‘tolmadi ${c.d}`); assert.ok(gap > 2, `tegib o‘tdi ${gap}`);
});
test("buyurtmalar zanjiri: marshrut yiqilmaydi, keskin orqaga burilish kam", () => {
  const r = rng(8); let n = 0, u = 0, none = 0; for (const p of net.pois.filter(p => p.type === "branch")) { let b = { x: p.sx, z: p.sz, h: p.sh };
    for (let k = 0; k < 50; k++) { const o = T.makeOffer(net, graph, b, r); if (!o) { none++; continue; } for (const t of [o.from, o.to]) { const R = T.route(net, graph, b, t); assert.ok(R); n++; if (T.sharp(R)) u++; b = T.poseAt(R, R.len - 16); } } }
  assert.ok(none < 8, `buyurtma topilmadi ${none}`); assert.ok(u / n < .04, `orqaga burilish ${u}/${n}`);
});
test("marshrut: istalgan tugun ustidan hisoblanadi", () => { const r = rng(5); for (let k = 0; k < 250; k++) { const i = graph.active[Math.floor(r() * graph.active.length)], p = net.nodes[i]; T.route(net, graph, { x: p[0], z: p[1], h: r() * 6 }, graph.active[Math.floor(r() * graph.active.length)]); } });
test("navigator uzun to‘g‘ri yo‘ldan keyin ham marshrutni yo‘qotmaydi", () => { const r = T.finish([{ x: 0, z: 0 }, { x: 0, z: 900 }, { x: 300, z: 900 }]); for (let s = 0; s < 1200; s += 5) { const p = T.poseAt(r, s), q = T.progress(r, p.x, p.z); assert.ok(q.off < 1 && Math.abs(q.s - s) < 1, `${s}: ${q.off}`); } });
test("trafik: butun shahar bo‘ylab yiqilmaydi", () => { const r = rng(12); for (let k = 0; k < 60; k++) { const e = net.edges[Math.floor(r() * net.edges.length)], q = net.at(e, e.len / 2), t = new Traffic(net, 25, r); for (let i = 0; i < 400; i++) t.update(.05, { ...q, u: 0 }); for (const c of t.cars) assert.ok(Number.isFinite(c.x + c.z + c.h + c.v)); } });
