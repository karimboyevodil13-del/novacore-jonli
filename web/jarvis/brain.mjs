// Jarvis 1-bosqich: qoidalar asosidagi "miya". AI va tarmoq yo'q, DOM yo'q.
// respond(text, ctx) → { ok, say, actions[], highlight, figure, card }. 2-bosqichda ok:false javoblar himoyalangan AI backendga uzatilishi mumkin.
import { summarize } from "../map/fleet-client.mjs";
import { normalize, tokenize } from "./uzbek.mjs";
import { parseWhen } from "./memo.mjs";

export const STATUS = Object.freeze({
  line_order: { name: "Zakazda", at: "zakazda", color: "#2ec5ff" },
  line_free: { name: "Bo'sh", at: "liniyada bo'sh", color: "#3ddc84" },
  charging: { name: "Zaryadda", at: "zaryadda", color: "#ffd23f" },
  repair: { name: "Remontda", at: "remontda", color: "#ff8a3d" },
  rest: { name: "Dam", at: "damda", color: "#8aa0ab" },
  impound: { name: "Jarima maydoni", at: "jarima maydonida", color: "#ff2e7e" },
  accident: { name: "DTP", at: "DTPda", color: "#c86bff" },
  offline: { name: "Offline", at: "offline", color: "#5b6b73" },
  unknown: { name: "Noma'lum", at: "holati noma'lum", color: "#5b6b73" }
});
export const EXAMPLES = ["Kunlik hisobot", "Sergilida nechta mashina bo'sh?", "Qanday muammolar bor?", "Olmazorni ko'rsat",
  "Zaryaddagilarni ko'rsat", "Salar garajini och", "Qaysi filialda remont ko'p?", "10 daqiqadan keyin eslat: kassani tekshirish"];
export const IDLE_MINUTES = 30;

const BRANCH = [["salar", /\bs[ao]lar/], ["olmazor", /\b[oa]lma ?zor/], ["sergili", /\bs[ei]rg[eia]l/]];
const STATUS_RE = [
  ["line", /\bliniya|\byolda/], ["line_order", /\b(zakaz|buyurtma)(da|dagi\w*)\b|\bband(lar\w*|i)?\b/],
  ["line_free", /\bbosh(lar\w*|i|ini|da|dagi\w*)?\b/], ["charging", /\bzar[yi]?ad/], ["repair", /\bremont|\btamir|\bservis|\bbuz(uq|ilgan)/],
  ["rest", /\bdam(da|dagi\w*|lar\w*)?\b/], ["impound", /\bjarima|\bshtraf/], ["accident", /\bdtp|\bavari|\bhalokat/], ["offline", /\boff?lay?in|\boffline/]
];
const LINE = s => s === "line_order" || s === "line_free";
const match = (v, st) => !st || (st === "line" ? LINE(v.status) : v.status === st);
const at = st => st === "line" ? "liniyada" : STATUS[st].at;
const hhmm = ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
const find = (table, q) => table.find(([, re]) => re.test(q))?.[0] ?? null;
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
export function money(n) {
  if (n >= 1e6) return String(Math.round(n / 1e5) / 10).replace(".", ",") + " million so'm";
  return Math.round(n / 1000) + " ming so'm";
}
export function whenText(ms, now) {
  const day = d => new Date(d).setHours(0, 0, 0, 0), diff = Math.round((day(ms) - day(now)) / 864e5);
  const date = new Date(ms);
  return (diff === 0 ? "" : diff === 1 ? "ertaga " : `${date.getDate()}.${date.getMonth() + 1} kuni `) + "soat " + hhmm(ms) + " da";
}
const metric = (m, text) => m.value !== null ? text(m.value) : null;

export function findProblems(fleet, now) {
  const out = [], name = id => fleet.branches.find(b => b.branchId === id)?.name ?? id;
  const where = list => {
    const n = {}; list.forEach(v => { n[v.branchId] = (n[v.branchId] || 0) + 1; });
    return Object.entries(n).sort((a, b) => b[1] - a[1]).map(([id, c]) => `${name(id)} ${c}`).join(", ");
  };
  const add = (list, text) => { if (list.length) out.push({ text: text(list.length), where: where(list), ids: list.map(v => v.vehicleId) }); };
  const V = fleet.vehicles;
  add(V.filter(v => v.status === "accident"), n => `${n} ta mashina DTPda`);
  add(V.filter(v => v.status === "impound"), n => `${n} ta mashina jarima maydonida`);
  add(V.filter(v => v.status === "repair"), n => `${n} ta mashina remontda`);
  add(V.filter(v => v.status === "line_free" && v.shift?.lastOrderTs && now - Date.parse(v.shift.lastOrderTs) >= IDLE_MINUTES * 60000),
    n => `${n} ta bo'sh mashina ${IDLE_MINUTES} daqiqadan beri zakazsiz`);
  add(V.filter(v => v.status === "offline" || v.status === "unknown"), n => `${n} ta mashinaning holati noma'lum yoki offline`);
  return out;
}

export function buildReport(fleet, now) {
  const rows = fleet.branches.map(b => {
    const list = fleet.vehicles.filter(v => v.branchId === b.branchId);
    return { name: b.name, total: list.length, line: list.filter(v => LINE(v.status)).length, ...summarize(list, now).byStatus };
  });
  const line = fleet.vehicles.filter(v => LINE(v.status)), sum = summarize(line, now), problems = findProblems(fleet, now);
  const best = [...rows].filter(r => r.total).sort((a, b) => b.line / b.total - a.line / a.total)[0];
  const total = fleet.vehicles.length, all = summarize(fleet.vehicles, now).byStatus;
  const cash = metric(sum.kassaUzs, money), orders = metric(sum.orders, String);
  const say = [
    `${fleet.mode === "demo" ? "Demo hisobot" : "Hisobot"}, soat ${hhmm(now)}.`,
    `Parkda ${total} ta mashina, ${line.length} tasi liniyada, bu ${pct(line.length, total)} foiz.`,
    `${all.line_order} tasi zakazda, ${all.line_free} tasi bo'sh, ${all.charging} tasi zaryadda.`,
    best && rows.length > 1 ? `Liniyaga chiqish eng yuqori filial: ${best.name}, ${pct(best.line, best.total)} foiz.` : "",
    cash ? `Liniyadagi kassa ${cash}${orders ? `, ${orders} ta zakaz` : ""}.` : "Kassa ma'lumoti to'liq emas, shuning uchun jami aytilmaydi.",
    problems.length ? `E'tibor bering: ${problems.slice(0, 3).map(p => p.text).join(", ")}.` : "Muammo topilmadi."
  ].filter(Boolean).join(" ");
  return { say, rows, problems, total, line: line.length, cash, orders, at: now, demo: fleet.mode === "demo" };
}

const reply = (say, extra = {}) => ({ ok: true, say, actions: [], highlight: null, figure: null, card: null, ...extra });
const list = (items, text) => items.slice(0, 5).map(text).join("; ") + (items.length > 5 ? ` va yana ${items.length - 5} ta` : "");
const SAVED = (ok, say) => ok ? say : say + " Lekin brauzer saqlashga ruxsat bermadi, sahifa yopilsa yo'qoladi.";

function personal(text, q, ctx) {
  const { memo, now } = ctx;
  if (/\beslat/.test(q)) {
    if (/eslatma\w*/.test(q) && /ochir|tozala|bekor/.test(q)) {
      if (!memo.reminders.length) return reply("Eslatmalar yo'q.");
      ctx.pending = { kind: "clear" };
      return reply(`${memo.reminders.length} ta eslatma o'chirilsinmi? Ha yoki yo'q deng.`, { ask: true });
    }
    if (/eslatmalar/.test(q) || /^(jarvis )?eslatma\w* (bor|qanday|korsat|oqi)/.test(q)) {
      return reply(memo.reminders.length ? `${memo.reminders.length} ta eslatma bor: ` + list(memo.reminders, r => `${whenText(r.at, now)}, ${r.text}`) + "." : "Eslatmalar yo'q.");
    }
    const w = parseWhen(text, now), what = w.text.replace(/^[:\s]+/, "") || "Eslatma";
    if (w.at === null) { ctx.pending = { kind: "when", text: what }; return reply("Qachon eslatay? Masalan: 20 daqiqadan keyin yoki soat 18:00 da.", { ask: true }); }
    return reply(SAVED(memo.remind(what, w.at), `Xo'p, ${whenText(w.at, now)} eslataman: ${what}.`));
  }
  if (/\bvazifa/.test(q)) {
    const done = /(\d+)(inchi|nchi)? vazifa/.exec(q);
    if (done && /bajar|tayyor|ochir|tugat|qildim/.test(q)) {
      const t = memo.tasks[+done[1] - 1];
      if (!t) return reply(`${done[1]}-vazifa yo'q.`);
      return reply(SAVED(memo.remove(t.id), `Bajarildi: ${t.text}. ${memo.tasks.length} ta vazifa qoldi.`));
    }
    if (/\bqosh|\byangi vazifa|\byoz/.test(q)) {
      const what = tokenize(text).filter(t => !/^(jarvis\w*|vazifa\w*|yangi|qosh\w*|yoz\w*|menga|iltimos):?$/.test(t.n)).map(t => t.raw).join(" ");
      if (!what) { ctx.pending = { kind: "task" }; return reply("Qanday vazifa qo'shay?", { ask: true }); }
      return reply(SAVED(memo.addTask(what), `Vazifa qo'shildi: ${what}.`));
    }
    return reply(memo.tasks.length ? `${memo.tasks.length} ta vazifa: ` + list(memo.tasks, t => `${memo.tasks.indexOf(t) + 1}, ${t.text}`) + "." : "Vazifalar yo'q.");
  }
  if (/\b(kalendar|taqvim|uchrashuv|pochta|gmail|elektron xat)/.test(q)) return reply("Kalendar va pochta hali ulanmagan. Buning uchun Google ruxsati va himoyalangan server kerak. Hozir eslatma va vazifalarni yurita olaman.");
  return null;
}

function resume(text, q, ctx) {
  const p = ctx.pending; ctx.pending = null;
  if (!p) return null;
  if (/\b(bekor|kerak emas|kerakmas|yoq)\b/.test(q)) return reply("Bekor qildim.");
  if (p.kind === "clear") return /^(jarvis )?(ha|xa|mayli|albatta|ochir)\b/.test(q) ? reply(SAVED(ctx.memo.clearReminders(), "Eslatmalar o'chirildi.")) : null;
  if (p.kind === "task") return reply(SAVED(ctx.memo.addTask(text), `Vazifa qo'shildi: ${text}.`));
  const w = parseWhen(text, ctx.now);
  return w.at === null ? null : reply(SAVED(ctx.memo.remind(p.text, w.at), `Xo'p, ${whenText(w.at, ctx.now)} eslataman: ${p.text}.`));
}

const SHOW = /\bkorsat|\boch(ib|gin|ing)?\b|\bqoldir|\bfilt|\bot(kaz|gin|ing)?\b|\byaqinlash|\bboshqa holat/;

function control(q, ctx, branch, status) {
  const f = ctx.fleet, name = f?.branches.find(b => b.branchId === branch)?.name ?? { salar: "Salar", olmazor: "Olmazor", sergili: "Sergili" }[branch];
  const garage = /\bgaraj|\b3 ?d\b|\bhovli/.test(q);
  const inGarage = garage || ctx.view?.kind === "garage";
  if (inGarage && /\b(tun|kunduz)(gi|i)?\b/.test(q)) {
    const night = /\btun/.test(q);
    return reply(night ? "Tungi yoritish." : "Kunduzgi yoritish.", { actions: [{ type: "garage", branchId: branch ?? ctx.view?.branchId, light: night ? "night" : "day" }] });
  }
  if (!SHOW.test(q) && !(garage && !/\bnech|\bqanch/.test(q)) && !/\bhammasi(ni)?$/.test(q)) return null;
  const map = /\b[xh]arita/.test(q);
  if (inGarage && !map) {
    const cam = find([["office", /\bofis/], ["charge", /\bzar[yi]?ad/], ["service", /\bservis|\bremont/], ["showroom", /\bshou?ru?m|\bshowroom/], ["aerial", /\bumumiy|\btepadan/]], q);
    if (garage || cam || (branch && !status)) {
      const id = branch ?? ctx.view?.branchId ?? "salar";
      const title = f?.branches.find(b => b.branchId === id)?.name ?? name ?? "Salar";
      return reply(`${title} garaji${cam ? ", " + { office: "ofis", charge: "zaryadlash zonasi", service: "servis zonasi", showroom: "showroom", aerial: "umumiy ko'rinish" }[cam] : ""}.`, { actions: [{ type: "garage", branchId: id, camera: cam }] });
    }
  }
  if (!branch && !status && !map && !/\bhamma|\bbarcha|\bjami/.test(q)) return null;
  const hit = f ? f.vehicles.filter(v => (!branch || v.branchId === branch) && match(v, status)) : [];
  const what = [name, status && at(status)].filter(Boolean).join(", ");
  return reply(what ? `Xaritada: ${what}${f ? `, ${hit.length} ta mashina` : ""}.` : "Xaritada hamma filiallar.", {
    actions: [{ type: "map", branchId: branch ?? "all", status }],
    highlight: what && f ? hit.map(v => v.vehicleId) : null, figure: what && f ? hit.length : null
  });
}

function vehicle(q, ctx) {
  const m = /\bdemo ?0*(\d+)/.exec(q) || /\b0*(\d+)(?:inchi|nchi)?(?: raqamli)? (?:mashina|avtomobil)/.exec(q);
  if (!m) return null;
  const v = ctx.fleet.vehicles.find(x => +(/(\d+)$/.exec(x.label)?.[1] ?? -1) === +m[1]);
  if (!v) return reply(`${m[1]}-mashina topilmadi.`);
  const b = ctx.fleet.branches.find(x => x.branchId === v.branchId), sh = v.shift;
  return reply(`${m[1]}-mashina, ${v.model}, ${b.name} filiali, ${at(v.status)}.` +
    (LINE(v.status) && Number.isSafeInteger(sh?.kassaUzs) ? ` Smenada ${money(sh.kassaUzs)}, ${sh.orders} ta zakaz.` : ""),
  { actions: [{ type: "vehicle", vehicleId: v.vehicleId }], highlight: [v.vehicleId] });
}

function question(q, ctx, branch, status) {
  const f = ctx.fleet, { now } = ctx;
  let topic = /\bkassa|\bpul|\btushum|\bdaromad/.test(q) ? "cash"
    : !status && /\bzakaz|\bbuyurtma/.test(q) ? "orders"
    : /\bqaysi|\beng\b/.test(q) && !branch ? "compare"
    : status || /\bnech|\bqanch|\bmashina|\bavtomobil/.test(q) ? "count" : null;
  if (!topic && /\bchi$/.test(q) && ctx.last) { topic = ctx.last.topic; status ??= ctx.last.status; }
  if (!topic && branch) topic = "branch";
  if (!topic) return null;
  ctx.last = { topic: topic === "compare" ? "count" : topic, status };
  const pool = f.vehicles.filter(v => !branch || v.branchId === branch), hit = pool.filter(v => match(v, status));
  const where = branch ? f.branches.find(b => b.branchId === branch).name + " filialida" : "Parkda";
  const ids = hit.map(v => v.vehicleId);

  if (topic === "cash" || topic === "orders") {
    const line = pool.filter(v => LINE(v.status)), s = summarize(line, now), m = topic === "cash" ? s.kassaUzs : s.orders;
    if (!line.length) return reply(`${where} liniyada mashina yo'q.`);
    if (m.value === null) return reply(`${where} ma'lumot to'liq emas: ${m.total} ta mashinadan ${m.known} tasi bor, jamini aytmayman.`);
    return reply(topic === "cash" ? `${where} liniyadagi kassa ${money(m.value)}.` : `${where} liniyadagi mashinalar ${m.value} ta zakaz bajargan.`,
      { highlight: line.map(v => v.vehicleId), figure: topic === "orders" ? m.value : null });
  }
  if (topic === "compare") {
    const least = /\bkam\b/.test(q);
    const rows = f.branches.map(b => ({ name: b.name, id: b.branchId, n: hit.filter(v => v.branchId === b.branchId).length })).sort((a, b) => least ? a.n - b.n : b.n - a.n);
    const top = rows.filter(r => r.n === rows[0].n);
    return reply(`Eng ${least ? "kam" : "ko'p"} ${status ? at(status) : "mashina"}: ${top.map(r => r.name).join(" va ")}, ${rows[0].n} ta. ${rows.slice(top.length).map(r => `${r.name} ${r.n} ta`).join(", ")}`.trim().replace(/[.,]?$/, "."),
      { highlight: hit.filter(v => top.some(r => r.id === v.branchId)).map(v => v.vehicleId), figure: rows[0].n });
  }
  if (topic === "branch") {
    const c = summarize(pool, now).byStatus;
    return reply(`${where} ${pool.length} ta mashina: ${c.line_order} tasi zakazda, ${c.line_free} tasi bo'sh, ${c.charging} tasi zaryadda, ${c.repair} tasi remontda.`, { highlight: ids, figure: pool.length });
  }
  if (!hit.length) return reply(`${where} ${at(status ?? "line")} mashina yo'q.`, { highlight: [], figure: 0 });
  return reply(status ? `${where} ${hit.length} ta mashina ${at(status)}, bu ${pct(hit.length, pool.length)} foiz.` : `${where} ${hit.length} ta mashina bor.`, { highlight: ids, figure: hit.length });
}

/** ctx: { fleet|null, memo, now, view:{kind,branchId}, pending, last, saidDemo } — pending/last/saidDemo suhbat davomida yangilanadi. */
export function respond(text, ctx) {
  const q = normalize(text).replace(/^(ey |hey |ok )?jarvis\w* ?/, "").trim();
  if (!q) return reply("Eshitaman.", { ask: true });
  if (/^(toxta|jim|bas|boldi)\b/.test(q)) { ctx.pending = null; return reply("", { silent: true }); }
  const early = resume(text, q, ctx) ?? personal(text, q, ctx);
  if (early) return early;
  if (/\bsoat (necha|qancha)|\bvaqt (necha|qancha)/.test(q)) return reply(`Soat ${hhmm(ctx.now)}.`);
  if (/\bbugun (nechanchi|qaysi kun|qanaqa kun)|\bsana\b/.test(q)) {
    const d = new Date(ctx.now), M = ["yanvar","fevral","mart","aprel","may","iyun","iyul","avgust","sentabr","oktabr","noyabr","dekabr"], D = ["yakshanba","dushanba","seshanba","chorshanba","payshanba","juma","shanba"];
    return reply(`Bugun ${d.getDate()}-${M[d.getMonth()]}, ${D[d.getDay()]}.`);
  }
  if (/^(salom|assalom)/.test(q) && q.split(" ").length < 4) return reply("Salom! Hisobotni aytaymi yoki park bo'yicha savolingiz bormi?");
  if (/\b(rahmat|raxmat)\b/.test(q)) return reply("Arzimaydi.");
  if (/\bnima(lar)? qila ol|\byordam|\bkim ?san/.test(q)) return reply("Men park bo'yicha savollarga javob beraman, xarita va garajlarni ochaman, kunlik hisobot aytaman, eslatma va vazifalarni yuritaman.");

  const branch = find(BRANCH, q), status = find(STATUS_RE, q);
  const wantsReport = /\b[xh]isobot|\bxulosa|\bahvol|\bumumiy holat/.test(q), wantsProblems = /\bmuammo/.test(q);
  if (!wantsReport && !wantsProblems) {
    const isVehicle = /\bdemo ?\d|\d(inchi|nchi)?( raqamli)? (mashina|avtomobil)/.test(q);
    const c = isVehicle ? null : control(q, ctx, branch, status);
    if (c) return c;
  }
  if (!ctx.fleet) return { ...reply("Park ma'lumoti hali yuklanmadi. Birozdan keyin qayta so'rang."), ok: false };
  let r = null;
  if (wantsReport || wantsProblems) {
    const fleet = branch ? { ...ctx.fleet, branches: ctx.fleet.branches.filter(b => b.branchId === branch), vehicles: ctx.fleet.vehicles.filter(v => v.branchId === branch) } : ctx.fleet;
    const rep = buildReport(fleet, ctx.now);
    if (wantsReport) { ctx.saidDemo = true; return reply(rep.say, { card: rep }); }
    r = reply(rep.problems.length ? rep.problems.map(p => `${p.text} (${p.where})`).join(". ") + "." : "Muammo topilmadi.", { card: { ...rep, problemsOnly: true }, highlight: rep.problems.flatMap(p => p.ids) });
  } else r = vehicle(q, ctx) ?? question(q, ctx, branch, status);
  if (!r) return { ...reply("Tushunmadim. Masalan: kunlik hisobot, yoki Sergilida nechta mashina bo'sh, deb so'rang."), ok: false };
  if (ctx.fleet.mode === "demo" && !ctx.saidDemo) { ctx.saidDemo = true; r.say = "Demo ma'lumotga ko'ra: " + r.say; }
  return r;
}
