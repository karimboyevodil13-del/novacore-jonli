/* Karyera iqtisodi: haydovchi → o'z mashinasi → park → filiallar. DOM va Three.js'siz, sof mantiq.
   Barcha narx, ism va modellar o'yin uchun to'qilgan — Novacore'ning haqiqiy ko'rsatkichlari emas. */
export const SAVE_VERSION = 1;
export const DAY_REAL_SEC = 1440;                // o'yindagi 1 sutka = 24 daqiqa
export const MIN_PER_SEC = 1440 / DAY_REAL_SEC;
export const DAY_START = 360;                    // hisob-kitob har kuni 06:00 da
export const RENT = 50000, LICENSE = 800000, LICENSE_LEVEL = 4, DEBT_LIMIT = -400000;
export const START_FUEL = 12, TOW = 60000, GOAL_CARS = 12;

export const CARS = {
  ijara:   { name: "Novacore Start", body: "sedan", tariff: "Ekonom",  k: 1,    hp: 105, mass: 1150, tank: 45, use: 14, unit: "l",   price: 12000, color: 0xf2f2ee },
  chaqqon: { name: "Chaqqon",        body: "hatch", tariff: "Ekonom",  k: 1.05, hp: 82,  mass: 900,  tank: 35, use: 10, unit: "l",   price: 12000, color: 0xd8b23a, down: 450000,  daily: 45000,  days: 15, earn: 110000, level: 2 },
  karvon:  { name: "Karvon",         body: "sedan", tariff: "Ekonom+", k: 1.2,  hp: 118, mass: 1200, tank: 50, use: 12, unit: "l",   price: 12000, color: 0x3f6f8f, down: 700000,  daily: 65000,  days: 20, earn: 150000, level: 3 },
  saroy:   { name: "Saroy",          body: "sedan", tariff: "Komfort", k: 1.5,  hp: 160, mass: 1420, tank: 60, use: 14, unit: "l",   price: 12000, color: 0x23272e, down: 1400000, daily: 110000, days: 25, earn: 240000, level: 4 },
  yashin:  { name: "Yashin EV",      body: "hatch", tariff: "Komfort", k: 1.7,  hp: 204, mass: 1650, tank: 60, use: 18, unit: "kVt·s", price: 2500, color: 0x4fb3a5, down: 2200000, daily: 150000, days: 25, earn: 330000, level: 5, ev: true },
  bahodir: { name: "Bahodir",        body: "suv",   tariff: "Biznes",  k: 2.1,  hp: 230, mass: 1850, tank: 65, use: 17, unit: "l",   price: 12000, color: 0x4a2030, down: 3000000, daily: 190000, days: 25, earn: 390000, level: 6 },
};
export const BRANCH_COST = [1500000, 2500000, 4000000];
export const BRANCH_LEVEL = [5, 6, 7];
export const BRANCH_IDS = ["salar", "olmazor", "sergili"];

const ok = msg => ({ ok: true, msg }), no = msg => ({ ok: false, msg });
export const som = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " so‘m";
export const levelXp = l => 30 * l * (l - 1);
export const level = s => { let l = 1; while (s.xp >= levelXp(l + 1)) l++; return l; };
export const day = s => Math.floor((s.t - DAY_START) / 1440) + 1;
export const clock = s => { const m = Math.floor(s.t % 1440); return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };

export function newCareer() {
  return {
    v: SAVE_VERSION, money: 100000, xp: 0, rating: 4.8, t: 480, uid: 0, active: "ijara",
    rental: { fuel: START_FUEL, damage: 0 }, cars: [], licensed: false, branches: [],
    stats: { trips: 0, km: 0, income: 0, fines: 0, hits: 0, best: 0 }, log: [], pos: null, won: false,
  };
}

const num = (x, d, lo = -1e12, hi = 1e12) => (typeof x === "number" && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);

/** Saqlangan o'yinni tekshirib tiklaydi; buzilgan bo'lsa null. */
export function restore(text) {
  let r; try { r = JSON.parse(text); } catch { return null; }
  if (!r || typeof r !== "object" || r.v !== SAVE_VERSION) return null;
  const s = newCareer();
  s.money = num(r.money, s.money); s.xp = num(r.xp, 0, 0); s.rating = num(r.rating, 4.8, 1, 5); s.t = num(r.t, 480, 0);
  s.rental = { fuel: num(r.rental?.fuel, START_FUEL, 0, CARS.ijara.tank), damage: num(r.rental?.damage, 0, 0, 100) };
  s.cars = (Array.isArray(r.cars) ? r.cars : []).filter(c => c && Object.hasOwn(CARS, c.type) && CARS[c.type].down).map(c => ({
    uid: num(c.uid, 0, 1), type: c.type, left: num(c.left, 0, 0, 99), fuel: num(c.fuel, 10, 0, CARS[c.type].tank), damage: num(c.damage, 0, 0, 100),
    driver: c.driver ? { name: String(c.driver.name).slice(0, 24), skill: num(c.driver.skill, 1, .5, 1.5) } : null,
  })).filter((c, i, a) => c.uid && a.findIndex(o => o.uid === c.uid) === i);
  s.uid = Math.max(num(r.uid, 0, 0), ...s.cars.map(c => c.uid), 0);
  s.licensed = r.licensed === true; s.won = r.won === true;
  s.branches = BRANCH_IDS.filter(b => Array.isArray(r.branches) && r.branches.includes(b));
  for (const k in s.stats) s.stats[k] = num(r.stats?.[k], 0, 0);
  s.log = (Array.isArray(r.log) ? r.log : []).slice(-12).map(l => String(l).slice(0, 160));
  const a = s.cars.find(c => c.uid === r.active); s.active = a && !a.driver ? a.uid : "ijara";
  if (Array.isArray(r.pos) && r.pos.length === 3 && r.pos.every(Number.isFinite)) s.pos = r.pos;
  return s;
}

/** Hozir haydalayotgan mashina holati ({fuel, damage}) va modeli. */
export const activeCar = s => (s.active === "ijara" ? s.rental : s.cars.find(c => c.uid === s.active));
export const activeSpec = s => CARS[s.active === "ijara" ? "ijara" : activeCar(s).type];
export const capacity = s => (s.licensed ? 2 + 5 * s.branches.length : 0);
export const working = s => s.cars.filter(c => c.driver).length;
export const rank = s => (s.branches.length >= 3 ? "Toshkent park egasi" : s.branches.length ? "Filial egasi" : s.licensed ? "Kichik park egasi" : s.cars.length ? "O‘z mashinasidagi haydovchi" : "Ijarachi haydovchi");

/** Keyingi maqsad — bosh ekranda ko'rsatiladi. */
export function goal(s) {
  if (!s.cars.length) return { text: `O‘z mashinangizni oling: ${som(CARS.chaqqon.down)} boshlang‘ich to‘lov, 2-daraja`, p: Math.min(1, Math.max(0, s.money / CARS.chaqqon.down)) };
  if (!s.licensed) return { text: `Park litsenziyasi: ${som(LICENSE)}, ${LICENSE_LEVEL}-daraja`, p: Math.min(1, Math.max(0, s.money / LICENSE)) };
  const n = s.branches.length;
  if (n < 3) return { text: `${n + 1}-filialni oching: ${som(BRANCH_COST[n])}, ${BRANCH_LEVEL[n]}-daraja`, p: Math.min(1, Math.max(0, s.money / BRANCH_COST[n])) };
  return { text: `Liniyada ${GOAL_CARS} ta mashina: hozir ${working(s)}`, p: Math.min(1, working(s) / GOAL_CARS) };
}

const note = (s, m) => { s.log.push(`${day(s)}-kun ${clock(s)} · ${m}`); if (s.log.length > 12) s.log.shift(); };

export function buyCar(s, type) {
  const c = CARS[type]; if (!c?.down) return no("Bunday mashina yo‘q");
  if (level(s) < c.level) return no(`${c.level}-daraja kerak`);
  if (s.money < c.down) return no(`Yana ${som(c.down - s.money)} kerak`);
  const cap = Math.max(1, capacity(s) + 1); // +1 — o'zingiz haydaydigan mashina
  if (s.cars.length >= cap) return no(s.licensed ? "Joy yo‘q: yangi filial oching" : "Ikkinchi mashina uchun park litsenziyasi kerak");
  s.money -= c.down;
  const car = { uid: ++s.uid, type, left: c.days, fuel: c.tank * .5, damage: 0, driver: null };
  s.cars.push(car); note(s, `${c.name} olindi`);
  return { ...ok(`${c.name} sizniki! Kuniga ${som(c.daily)}, ${c.days} kun`), car };
}

export function sellPrice(car) { const c = CARS[car.type]; return Math.max(0, Math.round((c.down + c.daily * (c.days - car.left)) * .55 - car.damage * 3000)); }
export function sellCar(s, uid) {
  const i = s.cars.findIndex(c => c.uid === uid); if (i < 0) return no("Mashina topilmadi");
  if (s.active === uid) return no("Avval boshqa mashinaga o‘ting");
  const p = sellPrice(s.cars[i]), n = CARS[s.cars[i].type].name; s.cars.splice(i, 1); s.money += p; note(s, `${n} sotildi`);
  return ok(`${n} sotildi: +${som(p)}`);
}

export function drive(s, id) {
  if (id !== "ijara") { const c = s.cars.find(c => c.uid === id); if (!c) return no("Mashina topilmadi"); if (c.driver) return no("Bu mashinada haydovchi ishlayapti"); }
  s.active = id; return ok(`${activeSpec(s).name} tayyor`);
}

export function buyLicense(s) {
  if (s.licensed) return no("Litsenziya bor");
  if (!s.cars.length) return no("Avval o‘z mashinangiz bo‘lsin");
  if (level(s) < LICENSE_LEVEL) return no(`${LICENSE_LEVEL}-daraja kerak`);
  if (s.money < LICENSE) return no(`Yana ${som(LICENSE - s.money)} kerak`);
  s.money -= LICENSE; s.licensed = true; note(s, "Park litsenziyasi olindi"); return ok("Park ochildi! Endi haydovchi yollash mumkin");
}

export function openBranch(s, id) {
  if (!BRANCH_IDS.includes(id)) return no("Bunday filial yo‘q");
  if (!s.licensed) return no("Avval park litsenziyasi kerak");
  if (s.branches.includes(id)) return no("Filial allaqachon sizniki");
  const n = s.branches.length;
  if (level(s) < BRANCH_LEVEL[n]) return no(`${BRANCH_LEVEL[n]}-daraja kerak`);
  if (s.money < BRANCH_COST[n]) return no(`Yana ${som(BRANCH_COST[n] - s.money)} kerak`);
  s.money -= BRANCH_COST[n]; s.branches.push(id); note(s, "Yangi filial ochildi"); return ok("Filial ochildi: +5 mashina joyi");
}

export function hire(s, uid, rnd = Math.random) {
  const c = s.cars.find(c => c.uid === uid); if (!c) return no("Mashina topilmadi");
  if (!s.licensed) return no("Avval park litsenziyasi kerak");
  if (c.driver) return no("Haydovchi bor");
  if (s.active === uid) return no("Bu mashinani hozir o‘zingiz haydayapsiz");
  if (working(s) >= capacity(s)) return no("Joy yo‘q: yangi filial oching");
  c.driver = { name: `Bot haydovchi №${100 + Math.floor(rnd() * 900)}`, skill: .8 + rnd() * .4 };
  return ok(`${c.driver.name} ishga olindi`);
}
export function fire(s, uid) { const c = s.cars.find(c => c.uid === uid); if (!c?.driver) return no("Haydovchi yo‘q"); c.driver = null; return ok("Haydovchi bo‘shatildi"); }

/** Yoqilg'i quyish. amount yo'q bo'lsa — to'la yoki pul yetganicha. */
export function refuel(s, amount = Infinity) {
  const c = activeCar(s), sp = activeSpec(s), q = Math.min(amount, sp.tank - c.fuel, Math.max(0, s.money) / sp.price);
  if (sp.tank - c.fuel < .1) return no("Bak to‘la"); if (q < .1) return no("Pul yetmaydi");
  c.fuel += q; s.money -= q * sp.price; return ok(`+${q.toFixed(1)} ${sp.unit}: ${som(q * sp.price)}`);
}
export const repairCost = s => Math.round(activeCar(s).damage * 2500 * activeSpec(s).k);
export function repair(s) {
  const c = activeCar(s), p = repairCost(s); if (c.damage < 1) return no("Mashina soz"); if (s.money < p) return no(`Ta’mir ${som(p)}`);
  s.money -= p; c.damage = 0; return ok(`Ta’mirlandi: ${som(p)}`);
}
/** Evakuator: qarzga ham ishlaydi, o'yinchi yo'lda qolib ketmasin. */
export function tow(s) { const c = activeCar(s); s.money -= TOW; c.damage = Math.min(c.damage, 30); c.fuel = Math.max(c.fuel, 5); return ok(`Evakuator: ${som(TOW)}`); }
export function fine(s, kmh, limit) { const over = kmh - limit, p = over > 40 ? 60000 : over > 20 ? 30000 : 15000; s.money -= p; s.stats.fines += p; note(s, `Jarima ${som(p)}`); return p; }

export const fare = (s, km) => Math.round((20000 + 10000 * km) * activeSpec(s).k * (s.rating >= 4.5 ? 1.1 : 1) / 500) * 500;

/** Safar yakuni: baho, choychaqa, tajriba. trip = {km, fare, sec, expect, hits, speeding} */
export function settle(s, trip) {
  const late = Math.max(0, trip.sec / trip.expect - 1);
  const stars = Math.max(1, Math.min(5, 5 - trip.hits * .7 - Math.min(1.5, trip.speeding * .03) - Math.min(1.5, late * 2)));
  const tip = Math.round(trip.fare * (stars >= 4.7 ? .15 : stars >= 4.2 ? .05 : 0) / 500) * 500;
  const before = level(s), xp = Math.round((10 + trip.km * 4) * stars / 5);
  s.money += trip.fare + tip; s.xp += xp; s.rating = s.rating * .9 + stars * .1;
  s.stats.trips++; s.stats.income += trip.fare + tip; s.stats.hits += trip.hits; s.stats.best = Math.max(s.stats.best, trip.fare + tip);
  return { stars, tip, xp, total: trip.fare + tip, up: level(s) > before ? level(s) : 0 };
}

/** Kunlik hisob-kitob: ijara, bo'lib to'lash, yollangan haydovchilar tushumi. */
export function closeDay(s, rnd = Math.random) {
  const r = { income: 0, rent: 0, credit: 0, repairs: 0, events: [] };
  if (s.active === "ijara") r.rent = RENT;
  for (const c of s.cars) {
    const sp = CARS[c.type];
    if (c.left > 0) { r.credit += sp.daily; if (!--c.left) r.events.push(`${sp.name}: to‘lov tugadi, mashina to‘liq sizniki`); }
    if (c.driver) {
      if (rnd() < .07) { const p = Math.round(sp.earn * .5); r.repairs += p; r.events.push(`${sp.name} buzildi, ta’mir ${som(p)}`); }
      else r.income += Math.round(sp.earn * c.driver.skill * (.85 + rnd() * .3));
    }
  }
  r.net = r.income - r.rent - r.credit - r.repairs; s.money += r.net;
  if (s.money < DEBT_LIMIT) {
    const i = s.cars.findLastIndex(c => c.left > 0);
    if (i >= 0) { const c = s.cars.splice(i, 1)[0]; if (s.active === c.uid) s.active = "ijara"; r.events.push(`Qarz sababli ${CARS[c.type].name} qaytarib olindi`); }
    else { s.rating = Math.max(1, s.rating - .8); r.events.push("Qarzingiz kechildi, lekin reyting tushdi"); }
    s.money = Math.max(s.money, 0);
  }
  if (!s.won && s.branches.length >= 3 && working(s) >= GOAL_CARS) { s.won = true; r.events.push("Karyera cho‘qqisi: siz Toshkent park egasisiz!"); }
  note(s, `Kun yakuni ${r.net >= 0 ? "+" : "−"}${som(Math.abs(r.net))}`);
  return r;
}

/** Vaqtni suradi; 06:00 dan o'tilsa kunlik hisobotni qaytaradi. */
export function tick(s, sec, rnd) { const d = day(s); s.t += sec * MIN_PER_SEC; return day(s) > d ? closeDay(s, rnd) : null; }
/** Smenani yopish: keyingi 06:00 gacha o'tkazadi. */
export function endShift(s, rnd) { s.t = DAY_START + day(s) * 1440; return closeDay(s, rnd); }
