import * as THREE from "three";
import * as C from "./career.mjs";
import { step, newBody, hitBox, hitCircle } from "./physics.mjs";
import { Net, LIMIT, CHUNK, hash } from "./net.mjs";
import * as Trip from "./trip.mjs";
import { Traffic } from "./traffic.mjs";
import { City, Sky } from "./city.mjs";
import { CarKit, merge, box } from "./cars3d.mjs";
import { Sound } from "./sound.mjs";

const $ = id => document.getElementById(id), NC = window.NC, KEY = "novacore-karyera-v1", OPT = "novacore-karyera-opt";
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k in e && k !== "style") e[k] = v; else e.setAttribute(k, v); e.append(...kids.flat(Infinity).filter(x => x != null && x !== false)); return e; };
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* xotira yopiq — o'yin saqlanmasdan davom etadi */ } } };
const coarse = matchMedia("(pointer:coarse)").matches, calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const Q = { past: { view: 2, shadow: 0, cars: 14, px: 1 }, orta: { view: 3, shadow: 1024, cars: 26, px: 1.5 }, yuqori: { view: 4, shadow: 2048, cars: 40, px: 2 } };
const opt = Object.assign({ q: coarse ? "past" : "orta", sound: true }, (() => { try { return JSON.parse(store.get(OPT)) || {}; } catch { return {}; } })()); if (!Object.hasOwn(Q, opt.q)) opt.q = "orta";

let S, net, graph, R, scene, cam, city, sky, kit, traffic, car, body, mode = "menu", camMode = 0, camH = 0, trip = null, offer = null, offerIn = 5, route = null, prog = null, limit = 60, limIn = 0, camCool = 0, hitCool = 0, saveIn = 5, poi = null, stuckTold = false, stuckT = 0, wet = false, person, beacon, ribbon, head, pics = new Map();
const snd = new Sound(); snd.on = opt.sound; const keys = {}, rnd = Math.random;

const TO = $("toasts"); // ochiq oyna ustida ham ko'rinishi uchun ko'chirib yuriladi
const toast = (m, c = "") => { const d = el("div", { className: c, textContent: m }); TO.append(d); while (TO.children.length > 3) TO.firstChild.remove(); setTimeout(() => d.remove(), 4200); };
const say = r => { toast(r.msg, r.ok ? "good" : "bad"); if (r.ok) snd.beep([[660, .12], [880, .18]]); else snd.beep([[220, .2]]); return r.ok; };
const save = () => { S.pos = [body.x, body.z, body.h]; store.set(KEY, JSON.stringify(S)); };

// ---------- sahna ----------
function boot3d() {
  const q = Q[opt.q]; R = new THREE.WebGLRenderer({ canvas: $("view"), antialias: opt.q !== "past", powerPreference: "high-performance" });
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .95; R.shadowMap.enabled = q.shadow > 0; R.shadowMap.type = THREE.PCFSoftShadowMap; R.setPixelRatio(Math.min(devicePixelRatio, q.px));
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(58, 1, .3, 4200); sky = new Sky(scene, R, q); city = new City(scene, net, q); kit = new CarKit(); traffic = new Traffic(net, q.cars, rnd);
  head = new THREE.SpotLight(0xfff0cc, 0, 70, .5, .6, 1.1); scene.add(head, head.target);
  person = new THREE.Mesh(merge([[new THREE.CapsuleGeometry(.2, .55, 4, 10).translate(0, 1.15, 0), 0xc8553d], [new THREE.SphereGeometry(.13, 12, 10).translate(0, 1.72, 0), 0xc89a78], [box(.13, .85, .15, .1, .42, 0), 0x2b3642], [box(.13, .85, .15, -.1, .42, 0), 0x2b3642], [box(.09, .6, .1, .27, 1.72, 0), 0xc8553d], [box(.09, .6, .1, -.27, 1.15, 0), 0xc8553d]]), new THREE.MeshStandardMaterial({ vertexColors: true })); person.castShadow = true;
  beacon = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 14, 24, 1, true).translate(0, 7, 0), new THREE.MeshBasicMaterial({ color: 0xffb21a, transparent: true, opacity: .26, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  ribbon = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x63d3c3, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide })); ribbon.frustumCulled = false; scene.add(person, beacon, ribbon); person.visible = beacon.visible = false;
  $("view").addEventListener("webglcontextlost", e => { e.preventDefault(); save(); $("bootMsg").textContent = "Grafika to‘xtab qoldi. O‘yin saqlandi."; $("retry").hidden = false; $("retry").onclick = () => location.reload(); document.body.classList.add("loading"); mode = "dead"; });
  const fit = () => { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener("resize", fit); fit();
}
function setCar() { if (car) scene.remove(car); const s = C.activeSpec(S); car = kit.make(s.body, s.color, { player: true, taxi: true }); scene.add(car); }
function place(x, z, h) { body = newBody(x, z, h); camH = h; for (const p of pics.values()) scene.remove(p); pics.clear(); traffic.cars = []; traffic.id = 0; city.update(x, z, true); }
function unstick() { // qisilib qolgan mashinani eng yaqin qatorga, harakat yo'nalishida qo'yadi
  if (Math.abs(body.u) > 2) return; const n = net.nearFar(body.x, body.z), dir = n.e.ow || Math.sin(body.h) * n.seg.tx + Math.cos(body.h) * n.seg.tz >= 0 ? 1 : -1, q = net.at(n.e, dir > 0 ? n.s : n.e.len - n.s, dir, net.laneOff(n.e, n.e.lanes - 1));
  body = newBody(q.x, q.z, q.h); camH = q.h; stuckT = 0; traffic.cars = traffic.cars.filter(c => { const far = Math.hypot(c.x - q.x, c.z - q.z) > 9; if (!far) { scene.remove(pics.get(c)); pics.delete(c); } return far; }); toast("Mashina yo‘lga qaytarildi");
}
const toBranch = () => { const b = net.pois.filter(p => p.type === "branch").sort((a, b) => Math.hypot(a.x - body.x, a.z - body.z) - Math.hypot(b.x - body.x, b.z - body.z))[0]; place(b.sx, b.sz, b.sh); };

// ---------- buyurtma ----------
function stopAt(r) { // manzil: marshrut oxiridan 16 m oldin, o'ng chekkada
  const s = Math.max(0, r.len - 16); let i = 0; while (i + 2 < r.pts.length && r.pts[i + 1].s < s) i++; const a = r.pts[i], b = r.pts[i + 1], L = b.s - a.s || 1, t = (s - a.s) / L, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, n = net.nearFar(x, z), tx = (b.x - a.x) / L, tz = (b.z - a.z) / L, o = n.e.w / 2 - 1.6;
  return { x: n.x - tz * o, z: n.z + tx * o, px: n.x - tz * (o + 3), pz: n.z + tx * (o + 3), tx, tz };
}
function aim(node) { const r = Trip.route(net, graph, body, node); if (!r) return false; route = r; prog = null; if (trip && trip.phase !== "free" && !trip.spot) trip.spot = stopAt(r); drawRibbon(); return true; }
function accept() { if (!offer || trip?.phase === "ride") return; trip = { ...offer, phase: "to", sec: 0, hits: 0, speeding: 0, spot: null }; offer = null; if (!aim(trip.from)) { trip = null; return; } snd.beep([[520, .1], [780, .16]]); job(); }
function decline() { if (!offer) return; offer = null; offerIn = 4 + rnd() * 6; job(); }
function cancel() { if (!trip) return; if (trip.phase !== "free") { S.rating = Math.max(1, S.rating - (trip.phase === "ride" ? .25 : .08)); toast("Buyurtma bekor qilindi, reyting tushdi", "bad"); } trip = null; route = null; offerIn = 6; drawRibbon(); job(); }
function arrive() {
  if (trip.phase === "to") { trip.phase = "ride"; trip.sec = 0; trip.hits = 0; trip.spot = null; if (!aim(trip.to)) { trip = null; route = null; toast("Yo‘l topilmadi, buyurtma yopildi", "bad"); } else toast("Mijoz o‘tirdi. Yumshoq haydang"); snd.beep([[440, .1], [660, .14]]); job(); return; }
  const r = C.settle(S, trip); toast(`+${C.som(r.total)}${r.tip ? " (choychaqa bilan)" : ""} · baho ${r.stars.toFixed(1)} · +${r.xp} XP`, "good"); if (r.up) toast(`${r.up}-daraja! Yangi imkoniyatlar: Park`, "good"); snd.beep([[660, .1], [880, .1], [1100, .25]]); trip = null; route = null; offerIn = 5 + rnd() * 5; drawRibbon(); job(); save();
}
function job() {
  const J = $("job"); J.replaceChildren();
  if (trip) {
    const t = { to: ["Mijozga boring", `Safar ${trip.km?.toFixed(1)} km`], ride: ["Mijoz mashinada", "Manzilda o‘ng chekkada to‘xtang"], free: ["Yo‘nalish belgilandi", "Xaritadagi nuqtagacha"] }[trip.phase];
    J.append(el("h2", { textContent: t[0] }), el("p", { textContent: t[1] }), trip.fare ? el("strong", { textContent: C.som(trip.fare) }) : "", el("button", { textContent: trip.phase === "free" ? "Yo‘nalishni o‘chirish" : "Bekor qilish", onclick: cancel }));
  } else if (offer) J.append(el("h2", { textContent: "Yangi buyurtma" }), el("strong", { textContent: C.som(offer.fare) }), el("p", { textContent: `Mijozgacha ${(offer.approach.len / 1000).toFixed(1)} km, safar ${offer.km.toFixed(1)} km` }), el("div", { className: "row" }, el("button", { className: "main", textContent: coarse ? "Olish" : "Olish (Enter)", onclick: accept }), el("button", { textContent: "O‘tkazish", onclick: decline })));
}
function drawRibbon() {
  const P = []; if (route) { const s0 = prog?.s || 0; let w = 0; for (let i = route.i; i + 1 < route.pts.length && route.pts[i].s < s0 + 420; i++) { let a = route.pts[i]; const b = route.pts[i + 1]; if (i === route.i) { const t = (s0 - a.s) / (b.s - a.s || 1); a = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; } const L = Math.hypot(b.x - a.x, b.z - a.z); if (L < .01) continue; w = .55; const nx = -(b.z - a.z) / L * w, nz = (b.x - a.x) / L * w, q = [[a.x + nx, a.z + nz], [a.x - nx, a.z - nz], [b.x + nx, b.z + nz], [b.x - nx, b.z - nz]]; for (const k of [0, 1, 2, 2, 1, 3]) P.push(q[k][0], .1, q[k][1]); } }
  ribbon.geometry.dispose(); ribbon.geometry = new THREE.BufferGeometry(); ribbon.geometry.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); ribbon.visible = P.length > 0;
}

// ---------- o'yin qadami ----------
let acc = 0, tenth = 0, ribT = 0;
function play(dt) {
  const spec = C.activeSpec(S), st = C.activeCar(S), input = { gas: keys.gas ? 1 : 0, brake: keys.brake ? 1 : 0, steer: (keys.right ? 1 : 0) - (keys.left ? 1 : 0), hand: !!keys.hand };
  const n = net.near(body.x, body.z), off = !n || n.gap > 2.6, power = st.fuel <= 0 || st.damage >= 100 ? 0 : st.damage > 60 ? .65 : 1, env = { mu: wet ? .66 : 1, off, power }; let imp = 0, soft = 0;
  acc = Math.min(acc + dt, .1); const near = [...city.near(body.x, body.z)];
  while (acc > 1 / 120) {
    acc -= 1 / 120; step(body, input, env, spec, 1 / 120);
    for (const L of near) { for (const b of L.B) if (Math.abs(b.x - body.x) < b.R + 4 && Math.abs(b.z - body.z) < b.R + 4) imp = Math.max(imp, hitBox(body, b)); for (const t of L.T) if (Math.abs(t.x - body.x) < 4 && Math.abs(t.z - body.z) < 4) imp = Math.max(imp, hitCircle(body, t.x, t.z, .25)); }
    for (const p of net.pois) if (Math.abs(p.x - body.x) < 20 && Math.abs(p.z - body.z) < 20) { const c = Math.cos(p.h), s = Math.sin(p.h), B = p.type === "cam" ? null : p.type === "branch" ? [-4.5, 8, 3.5] : [-6.5, 3.5, 2]; if (B) imp = Math.max(imp, hitBox(body, { x: p.x + s * B[0], z: p.z + c * B[0], ux: c, uz: -s, hw: B[1], hd: B[2] })); else imp = Math.max(imp, hitCircle(body, p.x, p.z, .2)); }
    for (const m of net.marks) imp = Math.max(imp, hitCircle(body, m.x, m.z, { tower: 20, chorsu: 34, hotel: 11 }[m.type]));
    for (const c of traffic.cars) if (Math.abs(c.x - body.x) < 6 && Math.abs(c.z - body.z) < 6) for (const k of [-1.2, 1.2]) { const v = hitCircle(body, c.x + Math.sin(c.h) * k, c.z + Math.cos(c.h) * k, .85, Math.sin(c.h) * c.v, Math.cos(c.h) * c.v); if (v > .5) { c.halt = 3; c.v = 0; } soft = Math.max(soft, v); }
  }
  imp = Math.max(imp, soft); hitCool -= dt;
  if (imp > 2.2 && hitCool <= 0) { hitCool = .8; st.damage = Math.min(100, st.damage + imp * imp * .09); snd.crash(imp); if (trip?.phase === "ride") trip.hits++; if (imp > 7) toast("Urildingiz! Mashina shikastlandi", "bad"); }
  const km = Math.abs(body.u) * dt / 1000; S.stats.km += km; st.fuel = Math.max(0, st.fuel - km * spec.use / 100 * (.7 + input.gas * .7) - dt * .00015);
  traffic.update(dt, body, c => { scene.remove(pics.get(c)); pics.delete(c); });
  const kmh = Math.abs(body.u) * 3.6; if (n && n.gap < 1) { if (LIMIT[n.e.cls] === limit) limIn = 0; else if ((limIn += dt) > .9) { limit = LIMIT[n.e.cls]; limIn = 0; } }
  camCool -= dt; if (camCool <= 0 && kmh > limit + 10) for (const p of net.pois) if (p.type === "cam" && Math.hypot(p.sx - body.x, p.sz - body.z) < p.r + 3) { camCool = 15; toast(`Kamera: ${Math.round(kmh)} km/soat, jarima ${C.som(C.fine(S, kmh, limit))}`, "bad"); snd.beep([[1400, .05], [1400, .05]], "square", .08); }
  if (trip) { trip.sec += dt; if (trip.phase === "ride" && kmh > limit + 10) trip.speeding += dt; }
  if (!trip || trip.phase === "free") { if (offer) { if ((offer.ttl -= dt) < 0) decline(); } else if ((offerIn -= dt) < 0) { offer = Trip.makeOffer(net, graph, body, rnd); offerIn = S.rating < 3 ? 25 : 8; if (offer) { offer.fare = C.fare(S, offer.km); offer.ttl = 22; snd.beep([[740, .1], [990, .14]]); job(); } } }
  if (route) {
    prog = Trip.progress(route, body.x, body.z); if (prog.off > 45 || (prog.off > 14 && n && n.gap < 0 && (route.lost = (route.lost || 0) + dt) > 2.5)) { const node = trip.phase === "to" ? trip.from : trip.to; if (!aim(node)) route.lost = -5; } else if (prog.off < 12) route.lost = 0;
    if ((ribT -= dt) < 0) { ribT = .4; drawRibbon(); }
    if (trip.phase === "free") { if (prog && prog.left < 20) { toast("Yetib keldingiz", "good"); trip = null; route = null; drawRibbon(); job(); } } else if (trip.spot && Math.hypot(trip.spot.x - body.x, trip.spot.z - body.z) < 9 && kmh < 2.5) arrive();
  }
  poi = net.pois.find(p => p.type !== "cam" && (Math.hypot(p.sx - body.x, p.sz - body.z) < 13 || Math.hypot(p.x - body.x, p.z - body.z) < 15)) || null; if (kmh > 6) poi = null;
  if (power === 0 && kmh < 2) { if (!stuckTold) { stuckTold = true; toast(st.fuel <= 0 ? "Yoqilg‘i tugadi" : "Mashina yurmayapti", "bad"); } } else stuckTold = false;
  stuckT = (input.gas || input.brake) && power > 0 && kmh < 1.2 ? stuckT + dt : kmh > 4 ? 0 : stuckT;
  const d = C.tick(S, dt, rnd); if (d) report(d, false);
  wet = hash(Math.floor(S.t / 300), 77) < .16; if ((saveIn -= dt) < 0) { saveIn = 10; save(); }
  snd.drive(body.u, input.gas, body.slip, spec.ev, power > 0); car.userData.rear.material = input.brake || input.hand ? kit.brake : kit.rear;
}
function report(d, dlg) { const was = d.events.some(e => e.includes("qaytarib olindi")); if (was) setCar(); if (!dlg) { toast(`Kun yakuni: ${d.net >= 0 ? "+" : "−"}${C.som(Math.abs(d.net))}`, d.net >= 0 ? "good" : "bad"); d.events.slice(0, 2).forEach(e => toast(e)); } save(); }

// ---------- kadr ----------
let bob = 0;
function draw(dt) {
  car.position.set(body.x, .05, body.z); car.rotation.y = body.h; const U = car.userData; U.body.rotation.x += ((mode === "play" ? -Math.max(-9, Math.min(5, body.accel)) * .0045 : 0) - U.body.rotation.x) * Math.min(1, dt * 7); U.body.rotation.z += (-Math.max(-9, Math.min(9, body.u * Math.tan(body.steer) / 2.6 * body.u)) * .0055 - U.body.rotation.z) * Math.min(1, dt * 7);
  for (const w of U.wheels) { if (w.userData.front) w.rotation.y = -body.steer; if (mode === "play") w.userData.spin.rotation.x += body.u * dt / U.r; }
  for (const c of traffic.cars) { let p = pics.get(c); if (!p) { const k = hash(c.id, 5), type = k < .5 ? "sedan" : k < .8 ? "hatch" : "suv"; p = kit.make(type, [0xf4f4f0, 0xf4f4f0, 0xe4e6e6, 0x1c1f23, 0x8d959a, 0x5a6b78, 0x8c2f2b, 0x34506b, 0xc7b58e][Math.floor(hash(c.id, 6) * 9)], { taxi: hash(c.id, 7) < .14 }); pics.set(c, p); scene.add(p); } p.position.set(c.x, .05, c.z); p.rotation.y = c.h; p.userData.rear.material = c.brake ? kit.brake : kit.rear; }
  const sp = trip?.spot; beacon.visible = !!sp; person.visible = trip?.phase === "to" && !!sp; if (sp) { beacon.position.set(sp.x, 0, sp.z); beacon.material.color.setHex(trip.phase === "to" ? 0xffb21a : 0x63d3c3); person.position.set(sp.px, 0, sp.pz); person.rotation.y = Math.atan2(body.x - sp.px, body.z - sp.pz); bob += dt; if (!calm) person.rotation.z = Math.sin(bob * 4) * .05; }
  const F = [Math.sin(body.h), Math.cos(body.h)], v = Math.abs(body.u), look = new THREE.Vector3();
  if (mode !== "play" && mode !== "pause") { const a = body.h + .62 + (calm ? 0 : Math.sin(performance.now() / 9000) * .12); cam.position.set(body.x + Math.sin(a) * 6.6, 1.5, body.z + Math.cos(a) * 6.6); const side = innerWidth > 900 ? 1.9 : 0; look.set(body.x - Math.cos(a) * side, .8, body.z + Math.sin(a) * side); cam.lookAt(look); cam.fov = 46; }
  else if (camMode === 1) { cam.position.set(body.x + F[0] * .55, 1.28, body.z + F[1] * .55); cam.lookAt(body.x + F[0] * 30, 1, body.z + F[1] * 30); cam.fov = 66; }
  else {
    let dh = body.h - camH; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); camH += dh * (1 - Math.exp(-dt * (calm ? 20 : 4.2))); const top = camMode === 2; let D = top ? 15 : (cam.aspect < 1 ? 8.2 : 6.3) + (calm ? 0 : v * .035); const H = top ? 26 : cam.aspect < 1 ? 3.1 : 2.45, h = camH;
    if (!top) outer: for (let d = 2.5; d <= D; d += .6) for (const L of city.near(body.x, body.z)) for (const b of L.B) { const x = body.x - Math.sin(h) * d - b.x, z = body.z - Math.cos(h) * d - b.z; if (Math.abs(x * b.ux + z * b.uz) < b.hw + .4 && Math.abs(-x * b.uz + z * b.ux) < b.hd + .4) { D = Math.max(2.4, d - .6); break outer; } }
    cam.position.set(body.x - Math.sin(h) * D, H, body.z - Math.cos(h) * D); cam.lookAt(body.x + F[0] * 3, 1.1, body.z + F[1] * 3); cam.fov = 58 + (calm ? 0 : Math.min(12, v * .3));
  }
  cam.updateProjectionMatrix(); const night = sky.update(S.t, cam.position, body, wet, dt); city.setNight(night, wet); kit.night(night); head.intensity = night * 480; head.position.set(body.x + F[0] * 2, .9, body.z + F[1] * 2); head.target.position.set(body.x + F[0] * 22, .1, body.z + F[1] * 22);
  city.update(body.x, body.z); R.render(scene, cam);
}
function hud() {
  const s = C.level(S), a = C.activeCar(S), sp = C.activeSpec(S), kmh = Math.round(Math.abs(body.u) * 3.6), lo = C.levelXp(s);
  $("money").textContent = C.som(S.money); $("lvl").textContent = `${s}-daraja · reyting ${S.rating.toFixed(2)}`; $("xp").style.width = (S.xp - lo) / (C.levelXp(s + 1) - lo) * 100 + "%"; $("when").textContent = `${C.day(S)}-kun, ${C.clock(S)}${wet ? ", yomg‘ir" : ""}`;
  $("kmh").textContent = kmh; $("speed").classList.toggle("over", kmh > limit + 5); $("limit").textContent = limit; for (const [id, v] of [["fuel", a.fuel / sp.tank], ["cond", 1 - a.damage / 100]]) { $(id).style.width = v * 100 + "%"; $(id).parentNode.classList.toggle("low", v < .15); }
  const N = $("nav"); N.hidden = !route; if (route && prog) { const t = Trip.nextTurn(route, prog.s), left = Math.max(0, prog.left - 16), m = d => d > 950 ? (d / 1000).toFixed(1) + " km" : Math.round(d / 10) * 10 + " m"; $("navDist").textContent = m(t ? t.dist : left); $("navText").textContent = t ? (t.side === "orqaga" ? "orqaga buriling" : t.side + " buriling") : left < 60 ? "manzil yaqin, to‘xtang" : "to‘g‘riga"; }
  const st = C.activeCar(S), dead = (st.fuel <= 0 || st.damage >= 100) && kmh < 3, A = $("act"); A.hidden = !(poi || dead || stuckT > 3); if (!A.hidden && !poi && !dead) A.textContent = (coarse ? "" : "R · ") + "Yo‘lga qaytish"; else if (!A.hidden) A.textContent = (coarse ? "" : "E · ") + (dead && !poi ? `Evakuator (${C.som(C.TOW)})` : poi.type === "branch" ? `${poi.name}: garaj va ta’mir` : "Yoqilg‘i yoki zaryad"); mini();
}
function act() { const st = C.activeCar(S); if (poi?.type === "branch") park("garaj"); else if (poi) fuelDlg(); else if ((st.fuel <= 0 || st.damage >= 100) && Math.abs(body.u) < 1) { if (trip && trip.phase !== "free") cancel(); trip = route = null; say(C.tow(S)); toBranch(); drawRibbon(); job(); } else if (stuckT > 3) unstick(); }

const dot = (g, x, y, c, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = "#10191d"; g.stroke(); };
const PC = { branch: "#ffb21a", fuel: "#63d3c3", cam: "#ff7a66" };
function mini() {
  const c = $("mini"), g = c.getContext("2d"), K = .75; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#172328"; g.fillRect(0, 0, 360, 360); g.translate(180, 230); g.rotate(body.h - Math.PI); g.scale(K, K); g.translate(-body.x, -body.z); g.lineCap = "round"; g.strokeStyle = "#50656d";
  const ci = Math.floor(body.x / CHUNK), cj = Math.floor(body.z / CHUNK); for (let i = ci - 2; i <= ci + 2; i++) for (let j = cj - 2; j <= cj + 2; j++) { const s = city.chunks.get(i + ":" + j)?.L.segs; if (s) for (const q of s) { g.lineWidth = Math.max(5, q.e.w); g.beginPath(); g.moveTo(q.ax, q.az); g.lineTo(q.bx, q.bz); g.stroke(); } }
  if (route) { g.strokeStyle = "#63d3c3"; g.lineWidth = 8; g.beginPath(); g.moveTo(body.x, body.z); for (let i = route.i + 1; i < route.pts.length && route.pts[i].s < (prog?.s || 0) + 900; i++) g.lineTo(route.pts[i].x, route.pts[i].z); g.stroke(); }
  for (const p of net.pois) if (Math.hypot(p.x - body.x, p.z - body.z) < 420) dot(g, p.sx, p.sz, PC[p.type], p.type === "cam" ? 7 : 12); if (trip?.spot) dot(g, trip.spot.x, trip.spot.z, "#fff", 13);
  g.setTransform(1, 0, 0, 1, 180, 230); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(0, -15); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.fill();
}

// ---------- oynalar ----------
const D = $("dlg"); let onClose = null;
function open(kids, cls = "", close = resume) { D.className = cls; D.replaceChildren(...kids.flat(Infinity).filter(Boolean)); onClose = close; for (const k in keys) keys[k] = false; if (mode === "play") mode = "pause"; D.append(TO); if (!D.open) D.showModal(); D.scrollTop = 0; snd.drive(0, 0, 0, false, false); }
D.addEventListener("cancel", e => { e.preventDefault(); onClose?.(); });
function resume() { document.body.append(TO); D.close(); mode = "play"; $("hud").hidden = false; snd.start(); job(); document.activeElement?.blur(); }
const headr = (t, sub) => el("div", { className: "head" }, el("div", {}, el("h2", { textContent: t }), sub && el("p", { textContent: sub })), el("button", { textContent: "Yopish", onclick: () => onClose?.() }));
const btn = (t, f, o = {}) => el("button", { textContent: t, onclick: f, ...o });
const goalBox = () => { const g = C.goal(S); return el("div", { className: "goal" }, el("h3", { textContent: S.won ? "Karyera yakunlandi. Erkin davom eting" : "Keyingi maqsad" }), el("p", { textContent: g.text }), el("i", { className: "bar" }, el("i", { style: `width:${g.p * 100}%` }))); };

function menu() {
  const has = S.stats.km > .01 || S.stats.trips > 0; if (mode !== "play" && mode !== "pause") $("hud").hidden = true;
  const sel = el("select", { ariaLabel: "Grafika", onchange: e => { opt.q = e.target.value; store.set(OPT, JSON.stringify(opt)); save(); location.reload(); } }, [["past", "Yengil"], ["orta", "O‘rta"], ["yuqori", "Yuqori"]].map(([v, t]) => el("option", { value: v, textContent: t, selected: v === opt.q })));
  open([el("h1", { textContent: "Novacore Karyera" }), el("p", { textContent: has ? `${C.rank(S)}, ${C.level(S)}-daraja, ${C.som(S.money)}` : "Ijaraga olingan mashinadan Toshkent park egasigacha." }), goalBox(),
    el("div", { className: "stack" }, btn(has ? "Davom etish" : "Smenani boshlash", resume, { className: "main", autofocus: true }), btn("Boshqaruv va qoidalar", help), has && btn("Yangi karyera", () => open([el("h2", { textContent: "Karyera o‘chirilsinmi?" }), el("p", { textContent: "Pul, mashinalar va filiallar qaytmaydi." }), el("div", { className: "stack" }, btn("O‘chirish va yangidan boshlash", fresh), btn("Ortga", menu, { className: "main" }))], "menu", menu)),
      el("div", { className: "set" }, el("span", { textContent: "Ovoz" }), btn(opt.sound ? "Yoqilgan" : "O‘chirilgan", e => { opt.sound = !opt.sound; snd.set(opt.sound); store.set(OPT, JSON.stringify(opt)); e.target.textContent = opt.sound ? "Yoqilgan" : "O‘chirilgan"; })), el("div", { className: "set" }, el("span", { textContent: "Grafika (sahifa yangilanadi)" }), sel)),
    el("small", { className: "src" }, "Yo‘llar: © ", el("a", { href: "https://www.openstreetmap.org/copyright", target: "_blank", rel: "noopener", textContent: "OpenStreetMap" }), " ishtirokchilari, ODbL. Binolar, narxlar va mashinalar o‘yin uchun to‘qilgan.")], "menu");
}
function fresh() { S = C.newCareer(); trip = offer = route = null; offerIn = 5; const b = net.pois[0]; place(b.sx, b.sz, b.sh); setCar(); drawRibbon(); save(); mode = "menu"; menu(); }
function help() {
  open([headr("Boshqaruv va qoidalar"), el("table", {}, [["Haydash", "W A S D yoki strelkalar"], ["Qo‘l tormozi", "Probel"], ["Kamera", "C"], ["Signal", "H"], ["Xarita / Park / Menyu", "M / P / Esc"], ["Amal (garaj, yoqilg‘i)", "E"], ["Qisilib qolsangiz, yo‘lga qaytish", "R"], ["Buyurtmani olish / o‘tkazish", "Enter / X"]].map(r => el("tr", {}, r.map(t => el("td", { textContent: t }))))),
    el("p", { textContent: "Telefonda tugmalar ekranda chiqadi. Mijozni sariq ustun yonida, o‘ng chekkada to‘xtab oling. Urilish, tezlikni oshirish va kechikish bahoni tushiradi. Kameralar jarima yozadi. Har kuni 06:00 da ijara, bo‘lib to‘lash va park daromadi hisoblanadi." })], "", menu);
}
function fuelDlg() {
  const c = C.activeCar(S), s = C.activeSpec(S); const go = a => { say(C.refuel(S, a)); fuelDlg(); };
  open([headr(s.ev ? "Zaryadlash" : "Yoqilg‘i quyish", `${c.fuel.toFixed(1)} / ${s.tank} ${s.unit}, 1 ${s.unit} ${C.som(s.price)}. Sizda ${C.som(S.money)}`), el("div", { className: "stack" }, btn(`10 ${s.unit}: ${C.som(10 * s.price)}`, () => go(10), { className: "main" }), btn(`To‘la: ${C.som((s.tank - c.fuel) * s.price)}`, () => go()))]);
}
function park(tab = "garaj") {
  const at = poi?.type === "branch", re = () => park(tab), lv = C.level(S), need = at ? "" : "Mashina almashtirish va ta’mir filialda bo‘ladi.", busy = trip && trip.phase !== "free"; let body_;
  const swap = id => { if (busy) return toast("Avval buyurtmani yakunlang", "bad"); if (say(C.drive(S, id))) setCar(); re(); }, hex = c => "#" + c.toString(16).padStart(6, "0");
  const item = (c, t, p, acts) => el("div", { className: "item" }, c != null && el("i", { className: "sw", style: `background:${hex(c)}` }), el("div", {}, el("h3", { textContent: t }), el("p", { textContent: p })), el("div", { className: "acts" }, acts));
  if (tab === "garaj") {
    const a = C.activeCar(S);
    body_ = [need && el("p", { textContent: need }), at && el("div", { className: "stack" }, a.damage >= 1 && btn(`Ta’mirlash: ${C.som(C.repairCost(S))}`, () => { say(C.repair(S)); re(); }), btn("Smenani yopish, ertaga 06:00", () => { if (busy) return toast("Avval buyurtmani yakunlang", "bad"); const d = C.endShift(S, rnd); report(d, true); dayDlg(d); })),
      item(C.CARS.ijara.color, C.CARS.ijara.name, `Ijara, kuniga ${C.som(C.RENT)}. Holati ${Math.round(100 - S.rental.damage)}%`, [S.active === "ijara" ? "Haydayapsiz" : at && btn("Haydash", () => swap("ijara"))]),
      S.cars.map(c => { const s = C.CARS[c.type]; return item(s.color, s.name, `${c.left ? `${c.left} kun × ${C.som(s.daily)}` : "To‘liq sizniki"}. Holati ${Math.round(100 - c.damage)}%${c.driver ? `. ${c.driver.name}, mahorat ${Math.round(c.driver.skill * 100)}%` : ""}`, S.active === c.uid ? ["Haydayapsiz"] : [!c.driver && at && btn("Haydash", () => swap(c.uid)), S.licensed && !c.driver && btn("Haydovchi yollash", () => { say(C.hire(S, c.uid)); re(); }), c.driver && btn("Bo‘shatish", () => { say(C.fire(S, c.uid)); re(); }), !c.driver && btn(`Sotish: ${C.som(C.sellPrice(c))}`, () => { say(C.sellCar(S, c.uid)); re(); })]); })];
  } else if (tab === "salon") body_ = Object.entries(C.CARS).filter(([, c]) => c.down).map(([k, c]) => item(c.color, `${c.name}, ${c.hp} o.k.`, `${c.tariff}: tarif ×${c.k}. Keyin kuniga ${C.som(c.daily)}, ${c.days} kun. Haydovchi bilan kuniga taxminan ${C.som(c.earn)}`, [btn(lv < c.level ? `${c.level}-daraja kerak` : C.som(c.down), () => { say(C.buyCar(S, k)); re(); }, { disabled: lv < c.level, className: lv >= c.level && S.money >= c.down ? "main" : "" })]));
  else if (tab === "biznes") { const n = S.branches.length; body_ = [el("p", { textContent: S.licensed ? `Liniyada ${C.working(S)} / ${C.capacity(S)} mashina. Har bir filial yana 5 ta joy beradi.` : "Litsenziya olgach, mashinalaringizga haydovchi yollaysiz va ular har kuni daromad keltiradi." }), !S.licensed && item(null, "Park litsenziyasi", `${C.LICENSE_LEVEL}-daraja va o‘z mashinangiz kerak`, [btn(C.som(C.LICENSE), () => { say(C.buyLicense(S)); re(); }, { className: "main" })]), net.pois.filter(p => p.type === "branch").map(p => item(null, `${p.name} filiali`, S.branches.includes(p.id) ? "Sizniki" : n < 3 ? `${C.BRANCH_LEVEL[n]}-daraja kerak` : "", [S.branches.includes(p.id) ? "Ishlayapti" : btn(C.som(C.BRANCH_COST[n]), () => { say(C.openBranch(S, p.id)); re(); }, { disabled: !S.licensed })]))]; }
  else body_ = [goalBox(), el("table", {}, [["Safarlar", S.stats.trips], ["Yurilgan yo‘l", S.stats.km.toFixed(1) + " km"], ["Safarlardan tushum", C.som(S.stats.income)], ["Eng yaxshi safar", C.som(S.stats.best)], ["Jarimalar", C.som(S.stats.fines)], ["Mijoz bilan urilishlar", S.stats.hits]].map(r => el("tr", {}, r.map(t => el("td", { textContent: t }))))), S.log.toReversed().map(l => el("p", { textContent: l }))];
  open([headr("Park", `${C.rank(S)}, ${lv}-daraja, ${C.som(S.money)}`), el("div", { className: "tabs", role: "tablist" }, [["garaj", "Garaj"], ["salon", "Salon"], ["biznes", "Biznes"], ["hisob", "Natija"]].map(([k, t]) => btn(t, () => park(k), { role: "tab", ariaSelected: String(k === tab) }))), body_]);
}
function dayDlg(d) { const f = n => (n < 0 ? "−" : "") + C.som(Math.abs(n)); open([headr("Kun yakuni", `Endi ${C.day(S)}-kun, 06:00`), el("table", {}, [["Yollangan haydovchilar", d.income], ["Ijara", -d.rent], ["Bo‘lib to‘lash", -d.credit], ["Ta’mir", -d.repairs], ["Jami", d.net], ["Hisobingizda", S.money]].map(([a, b]) => el("tr", {}, el("td", { textContent: a }), el("td", { textContent: f(b) })))), d.events.map(e => el("p", { textContent: e })), el("div", { className: "stack" }, btn("Yangi smena", resume, { className: "main" }))]); }

let base = null; const MB = {};
function bigMap() {
  if (!base) {
    const xs = net.nodes.map(n => n[0]).sort((a, b) => a - b), zs = net.nodes.map(n => n[1]).sort((a, b) => a - b), lo = a => a[Math.floor(a.length * .003)], hi = a => a[Math.floor(a.length * .997)], w = Math.max(hi(xs) - lo(xs), hi(zs) - lo(zs)) * 1.06;
    MB.s = 1400 / w; MB.x0 = (lo(xs) + hi(xs) - w) / 2; MB.z0 = (lo(zs) + hi(zs) - w) / 2; base = el("canvas", { width: 1400, height: 1400 }); const g = base.getContext("2d"); g.fillStyle = "#172328"; g.fillRect(0, 0, 1400, 1400); g.lineCap = "round"; for (let k = 5; k >= 1; k--) { g.strokeStyle = { 1: "#c2a25a", 2: "#8fa3aa", 3: "#647a82", 4: "#465a61", 5: "#3a4c53" }[k]; g.lineWidth = { 1: 3, 2: 2.4, 3: 1.7, 4: 1.1, 5: .9 }[k]; g.beginPath(); for (const e of net.edges) if (e.cls === k) for (let i = 0; i < e.p.length; i += 2) g[i ? "lineTo" : "moveTo"]((e.p[i] - MB.x0) * MB.s, (e.p[i + 1] - MB.z0) * MB.s); g.stroke(); } }
  const c = el("canvas", { id: "big", width: 1400, height: 1400, ariaLabel: "Shahar xaritasi" }), g = c.getContext("2d"), P = (x, z) => [(x - MB.x0) * MB.s, (z - MB.z0) * MB.s]; g.drawImage(base, 0, 0); g.font = "600 26px system-ui"; g.fillStyle = "#eef3f2";
  if (route) { g.strokeStyle = "#63d3c3"; g.lineWidth = 6; g.beginPath(); g.moveTo(...P(body.x, body.z)); for (const q of route.pts.slice(route.i + 1)) g.lineTo(...P(q.x, q.z)); g.stroke(); }
  for (const p of net.pois) if (p.type !== "cam") { const q = P(p.sx, p.sz); dot(g, ...q, PC[p.type], p.type === "branch" ? 12 : 6); if (p.type === "branch") { g.fillStyle = "#eef3f2"; g.fillText(p.name, q[0] + 18, q[1] + 8); } } for (const m of net.marks) { const q = P(m.x, m.z); dot(g, ...q, "#eef3f2", 6); g.fillStyle = "#a4b4b5"; g.fillText(m.name, q[0] + 12, q[1] + 8); }
  const q = P(body.x, body.z); dot(g, ...q, "#fff", 13); dot(g, ...q, "#3d7bd9", 8);
  c.onclick = e => { if (trip && trip.phase !== "free") return toast("Buyurtma paytida yo‘nalish o‘zgarmaydi", "bad"); const r = c.getBoundingClientRect(), s = Math.min(r.width, r.height), x = (e.clientX - r.left - (r.width - s) / 2) / s * 1400 / MB.s + MB.x0, z = (e.clientY - r.top - (r.height - s) / 2) / s * 1400 / MB.s + MB.z0; let n = -1, b = 1e9; for (const i of graph.active) { const d = Math.hypot(net.nodes[i][0] - x, net.nodes[i][1] - z); if (d < b) { b = d; n = i; } } trip = { phase: "free", to: n }; if (!aim(n)) { trip = route = null; drawRibbon(); return toast("U yerga yo‘l topilmadi", "bad"); } resume(); };
  const nearest = net.pois.filter(p => p.type === "fuel").sort((a, b) => Math.hypot(a.x - body.x, a.z - body.z) - Math.hypot(b.x - body.x, b.z - body.z))[0], go = p => { const e = net.nearFar(p.sx, p.sz); trip = { phase: "free", to: e.s < e.e.len / 2 ? e.e.from : e.e.to }; if (!aim(trip.to)) { trip = route = null; toast("Yo‘l topilmadi", "bad"); } resume(); };
  open([headr("Xarita", "Yo‘nalish belgilash uchun nuqtani bosing"), !(trip && trip.phase !== "free") && el("div", { className: "tabs", style: "flex-wrap:wrap" }, btn("Eng yaqin yoqilg‘i", () => go(nearest)), net.pois.filter(p => p.type === "branch").map(p => btn(p.name, () => go(p)))), c, el("small", { className: "src", textContent: "© OpenStreetMap ishtirokchilari, ODbL 1.0" })]);
}

// ---------- boshqaruv ----------
const MAP = { KeyW: "gas", ArrowUp: "gas", KeyS: "brake", ArrowDown: "brake", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right", Space: "hand" };
addEventListener("keydown", e => {
  if (mode !== "play" || e.ctrlKey || e.metaKey || e.altKey) return; const k = MAP[e.code]; if (k) { keys[k] = true; e.preventDefault(); return; } if (e.repeat) return;
  const f = { KeyC: () => { camMode = (camMode + 1) % 3; }, KeyH: () => snd.beep([[410, .35]], "square", .12), KeyM: bigMap, KeyP: () => park(), Escape: menu, KeyE: act, KeyR: unstick, Enter: accept, KeyX: decline }[e.code]; if (f) { e.preventDefault(); f(); }
});
addEventListener("keyup", e => { const k = MAP[e.code]; if (k) keys[k] = false; }); addEventListener("blur", () => { for (const k in keys) keys[k] = false; });
document.addEventListener("visibilitychange", () => { if (document.hidden && S && body && mode !== "dead") { save(); if (mode === "play") menu(); } });
addEventListener("pagehide", () => { if (S && body && mode !== "dead") save(); });
for (const b of document.querySelectorAll("[data-key]")) { const set = v => e => { e.preventDefault(); keys[b.dataset.key] = v; b.classList.toggle("on", v); }; b.addEventListener("pointerdown", e => { b.setPointerCapture(e.pointerId); set(true)(e); }); for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(n, set(false)); b.addEventListener("contextmenu", e => e.preventDefault()); }
for (const b of document.querySelectorAll("[data-do]")) b.onclick = () => ({ map: bigMap, park: () => park(), menu })[b.dataset.do](); $("act").onclick = act;

// ---------- ishga tushirish ----------
let last = 0;
function frame(t) { if (mode === "dead") return; requestAnimationFrame(frame); const dt = Math.min(.1, (t - last) / 1000 || 0); last = t; if (mode === "play") play(dt); draw(dt); if ((tenth -= dt) < 0) { tenth = .1; if (!$("hud").hidden) hud(); } }
async function start() {
  window.__booted = true; $("retry").hidden = true; $("bootMsg").textContent = "Shahar yuklanmoqda…";
  try { const d = await NC.loadRoadGraph("../data/roads-tashkent.demo.json"); graph = d.graph; net = new Net(d.raw); } catch (e) { console.warn(e); $("bootMsg").textContent = "Yo‘l xaritasi yuklanmadi. Internetni tekshirib, qayta urining."; $("retry").hidden = false; $("retry").onclick = start; return; }
  try { boot3d(); } catch (e) { console.warn(e); $("bootMsg").textContent = "Bu qurilmada 3D grafika (WebGL 2) ishlamayapti. Brauzerni yangilang yoki boshqa qurilmada oching."; return; }
  S = C.restore(store.get(KEY)) || C.newCareer(); const b = net.pois[0]; let p = [b.sx, b.sz, b.sh]; if (S.pos) { const n = net.near(S.pos[0], S.pos[1]); if (n && n.gap < 12) p = S.pos; }
  place(...p); setCar(); document.body.classList.remove("loading"); menu(); requestAnimationFrame(frame);
  if (location.hash === "#test") window.__game = { get S() { return S; }, get body() { return body; }, get trip() { return trip; }, get offer() { return offer; }, get route() { return route; }, get mode() { return mode; }, traffic, net, R, keys, place, accept, play, drawOnce: () => draw(.016), setCar, hud, arrive, aim, unstick, set wet(v) { wet = v; }, set cam(v) { camMode = v; } };
}
start();
