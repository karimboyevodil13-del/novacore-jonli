import test from "node:test";
import assert from "node:assert/strict";
import { createDemoFleet } from "../data/demo-fleet.mjs";
import { respond, buildReport, findProblems, money, EXAMPLES } from "./brain.mjs";
import { Memo, parseWhen } from "./memo.mjs";
import { normalize, numberWords, speakable } from "./uzbek.mjs";

const now = new Date(2026, 11, 16, 14, 0).getTime();
const fleet = () => createDemoFleet({ now: new Date(now).toISOString() });
const ctx = (o = {}) => ({ fleet: fleet(), memo: new Memo(), now, view: { kind: "map" }, saidDemo: true, ...o });
const count = (b, s) => fleet().vehicles.filter(v => (!b || v.branchId === b) && (!s || v.status === s)).length;
const clock = (h, m = 0, day = 16) => new Date(2026, 11, day, h, m).getTime();

test("son so'zlari, kirill va apostrof variantlari", () => {
  assert.equal(normalize("o‘n besh daqiqa"), "15 daqiqa");
  assert.equal(normalize("ikki yuz o'ttiz besh ming"), "235000");
  assert.equal(normalize("yigirma beshta"), "25ta");
  assert.equal(normalize("ўн икки машина"), "12 mashina");
  assert.equal(normalize("besh olti"), "5 6");
  assert.equal(numberWords(193), "yuz to'qson uch");
  assert.equal(speakable("soat 18:05, 54,3 million"), "soat o'n sakkiz nol besh, ellik to'rt butun uch million");
  assert.equal(speakable("bo'sh 3 ta", "tr-TR"), "böş uç ta");
});
test("savol: filial + holat", () => {
  for (const q of ["Sergilida nechta mashina bo'sh?", "Jarvis, sergilida nechta boʻsh mashina bor", "Сергилида нечта машина бўш"]) {
    const r = respond(q, ctx()); assert.equal(r.figure, count("sergili", "line_free"), q); assert.equal(r.highlight.length, r.figure);
  }
  assert.equal(respond("remontda nechta mashina", ctx()).figure, count(null, "repair"));
  assert.equal(respond("nechta mashina bor", ctx()).figure, 193);
  assert.equal(respond("zakazda nechta mashina", ctx()).figure, count(null, "line_order"));
  assert.match(respond("bugun nechta zakaz bajarildi", ctx()).say, /ta zakaz bajargan/);
});
test("davom savoli va taqqoslash", () => {
  const c = ctx(); respond("Salarda nechta zaryadda", c);
  assert.equal(respond("Olmazorda-chi?", c).figure, count("olmazor", "charging"));
  const max = Math.max(...["salar", "olmazor", "sergili"].map(b => count(b, "repair")));
  assert.equal(respond("Qaysi filialda remont ko'p?", ctx()).figure, max);
});
test("panelni boshqarish", () => {
  const a = (q, o) => respond(q, ctx(o)).actions[0];
  assert.deepEqual(a("Olmazorni ko'rsat"), { type: "map", branchId: "olmazor", status: null });
  assert.deepEqual(a("faqat zaryaddagilarni qoldir"), { type: "map", branchId: "all", status: "charging" });
  assert.deepEqual(a("hammasini ko'rsat"), { type: "map", branchId: "all", status: null });
  assert.deepEqual(a("Salar garajini och"), { type: "garage", branchId: "salar", camera: null });
  const g = { view: { kind: "garage", branchId: "sergili" } };
  assert.deepEqual(a("servisni ko'rsat", g), { type: "garage", branchId: "sergili", camera: "service" });
  assert.equal(a("tungi rejim", g).light, "night");
  assert.equal(a("xaritani och", g).type, "map");
  assert.equal(a("12-mashinani ko'rsat").vehicleId, "demo-012");
  assert.match(respond("999-mashina qayerda", ctx()).say, /topilmadi/);
});
test("ma'lumot yuklanmasa raqam to'qimaydi, panel baribir ochiladi", () => {
  const r = respond("nechta mashina bo'sh", ctx({ fleet: null }));
  assert.equal(r.ok, false); assert.equal(r.figure, null);
  assert.equal(respond("Salarni ko'rsat", ctx({ fleet: null })).actions.length, 1);
});
test("hisobot: demo belgisi, jami mos, to'liq bo'lmagan kassa aytilmaydi", () => {
  const f = fleet(), r = buildReport(f, now);
  assert.match(r.say, /^Demo hisobot/); assert.equal(r.rows.reduce((a, x) => a + x.total, 0), 193); assert.ok(r.cash);
  f.vehicles.find(v => v.status === "line_order").shift.kassaUzs = null;
  const p = buildReport(f, now); assert.equal(p.cash, null); assert.match(p.say, /to'liq emas/);
  assert.match(respond("kassa qancha", ctx({ fleet: f })).say, /to'liq emas/);
  assert.equal(respond("Salar hisoboti", ctx()).card.total, 80);
  assert.equal(money(54320000), "54,3 million so'm");
});
test("muammolar va demo ogohlantirishi bir marta", () => {
  assert.ok(findProblems(fleet(), now).some(p => p.ids.length === count(null, "impound")));
  const c = ctx({ saidDemo: false });
  assert.match(respond("qanday muammolar bor", c).say, /^Demo/); assert.doesNotMatch(respond("nechta mashina bor", c).say, /^Demo/);
});
test("vaqtni tushunish", () => {
  const w = s => parseWhen(s, now);
  assert.deepEqual(w("10 daqiqadan keyin kassani tekshirishni eslat"), { at: now + 6e5, text: "kassani tekshirishni" });
  assert.equal(w("yarim soatdan keyin eslat").at, now + 18e5);
  assert.equal(w("bir yarim soatdan keyin eslat").at, now + 54e5);
  assert.equal(w("1 soat 20 daqiqadan keyin eslat").at, now + 48e5);
  assert.equal(w("soat olti yarimda eslat").at, clock(18, 30));
  assert.equal(w("soat 18:15 da Salarga borish").at, clock(18, 15));
  assert.equal(w("soat o'n olti o'ttizda eslat").at, clock(16, 30));
  assert.equal(w("ertaga ertalab soat 9 da eslat yig'ilish").at, clock(9, 0, 17));
  assert.equal(w("ertaga ertalab soat 9 da eslat yig'ilish").text, "yig'ilish");
  assert.equal(w("kechqurun 8 da eslat").at, clock(20));
  assert.equal(w("ertalab soat 9 da eslat").at, clock(9, 0, 17));
  assert.equal(w("soat 25 da eslat").at, null);
  assert.equal(w("mashinani eslat").at, null);
});
test("eslatma suhbati, tasdiq va vazifalar", () => {
  const c = ctx();
  assert.ok(respond("Kassani tekshirishni eslat", c).ask);
  respond("20 daqiqadan keyin", c);
  assert.deepEqual(c.memo.reminders.map(r => [r.text, r.at]), [["Kassani tekshirishni", now + 12e5]]);
  respond("eslatmalarni o'chir", c); respond("yo'q", c); assert.equal(c.memo.reminders.length, 1);
  respond("eslatmalarni o'chir", c); respond("ha", c); assert.equal(c.memo.reminders.length, 0);
  respond("Vazifa qo'sh: hujjatlarni tayyorlash", c); assert.equal(c.memo.tasks[0].text, "hujjatlarni tayyorlash");
  respond("birinchi vazifa bajarildi", c); assert.equal(c.memo.tasks.length, 0);
  assert.match(respond("kalendarimda nima bor", c).say, /hali ulanmagan/);
});
test("saqlash: qayta yuklash, buzilgan yozuv, taqiqlangan storage", () => {
  const m = new Map(), s = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  new Memo(s).remind("a", now - 1); const again = new Memo(s);
  assert.equal(again.takeDue(now).length, 1); assert.equal(new Memo(s).reminders.length, 0);
  assert.equal(new Memo({ getItem: () => "{buzuq" }).tasks.length, 0);
  assert.equal(new Memo({ getItem: () => null, setItem() { throw Error("yo'q"); } }).addTask("x"), false);
});
test("barcha ekrandagi misollar tushuniladi; begona gap tushunilmaydi", () => {
  for (const e of EXAMPLES) assert.equal(respond(e, ctx()).ok, true, e);
  for (const e of ["bugun havo ajoyib ekan", "kitob o'qish foydali"]) assert.equal(respond(e, ctx()).ok, false, e);
});
