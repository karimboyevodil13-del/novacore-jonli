import { respond, whenText, EXAMPLES, STATUS } from "./brain.mjs";
import { Memo } from "./memo.mjs";
import { Ring } from "./ring.mjs";
import { UNSUPPORTED, Voice, wakeText } from "./voice.mjs";

const $ = id => document.getElementById(id);
const el = (tag, text, props = {}) => { const e = Object.assign(document.createElement(tag), props); if (text != null) e.textContent = text; return e; };
const storage = (() => { try { return window.localStorage; } catch { return null; } })();
const memo = new Memo(storage), ring = new Ring($("ring"));
const view = { kind: "map", branchId: null };
const ctx = { memo, view, pending: null, last: null, saidDemo: false };
const pageOf = f => { try { return f.contentWindow.location.pathname; } catch { return ""; } };
const control = () => { try { return $("map").contentWindow.NC?.control ?? null; } catch { return null; } };
const fleet = () => { const e = control()?.env; return e?.vehicles.length ? e : null; };
let awakeUntil = 0, hlTimer, todayKey;

/* ---------- park paneli ---------- */
function showView(kind) {
  view.kind = kind; $("map").hidden = kind !== "map"; $("garage").hidden = kind !== "garage";
}
function inGarage(run) { // garaj sahifasi tayyor bo'lgach bajaradi
  const f = $("garage");
  if (f.dataset.ready && pageOf(f).endsWith("/garage.html")) run(f.contentWindow);
  else f.addEventListener("load", () => { f.dataset.ready = "1"; run(f.contentWindow); }, { once: true });
}
function act(a) {
  if (a.type === "map") { showView("map"); view.branchId = a.branchId === "all" ? null : a.branchId; control()?.show(a); }
  if (a.type === "vehicle") { showView("map"); control()?.select(a.vehicleId); }
  if (a.type === "garage") {
    const id = a.branchId ?? view.branchId ?? "salar", f = $("garage");
    showView("garage"); view.branchId = id;
    if (!f.dataset.ready || !pageOf(f).endsWith("/garage.html")) { delete f.dataset.ready; f.src = "garage.html#" + id; }
    else if (f.contentWindow.location.hash !== "#" + id) f.contentWindow.location.hash = id;
    inGarage(w => setTimeout(() => {
      if (a.camera) w.document.querySelector(`[data-view="${a.camera}"]`)?.click();
      if (a.light) w.document.getElementById(a.light)?.click();
    }, 60));
  }
}
// Xarita kartasidagi "3D garaj" havolasi xarita oynasini almashtirmasin
$("map").addEventListener("load", () => {
  if (pageOf($("map")).endsWith("/map.html")) return;
  const hash = $("map").contentWindow.location.hash.slice(1);
  $("map").src = "map.html";
  act({ type: "garage", branchId: hash || null });
});

/* ---------- javob ---------- */
function showCard(r) {
  const box = $("card"); box.replaceChildren(); box.hidden = !r; if (!r) return;
  if (!r.problemsOnly) {
    const t = el("table"), head = el("tr"), body = el("tbody");
    head.append(el("th"), ...r.rows.map(x => el("th", x.name, { scope: "col" })));
    const rows = [["Jami", "total"], ...Object.entries(STATUS).filter(([k]) => r.rows.some(x => x[k])).map(([k, s]) => [s.name, k, s.color])];
    for (const [name, key, color] of rows) {
      const tr = el("tr"), th = el("th", null, { scope: "row" });
      if (color) { const i = el("i"); i.style.background = color; th.append(i); }
      th.append(name); tr.append(th, ...r.rows.map(x => el("td", x[key]))); body.append(tr);
    }
    const th = el("thead"); th.append(head); t.append(th, body);
    box.append(el("h2", (r.demo ? "Demo hisobot, " : "Hisobot, ") + new Date(r.at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })), t);
  }
  box.append(el("h2", r.problems.length ? "E'tibor talab qiladi" : "Muammo topilmadi"));
  const ul = el("ul");
  for (const p of r.problems) { const li = el("li"), s = el("span", p.text); s.append(el("small", p.where)); li.append(s); ul.append(li); }
  box.append(ul);
}
function showMemo() {
  const box = $("memo"); box.replaceChildren(); box.hidden = !memo.reminders.length && !memo.tasks.length;
  const group = (title, items, text, sub, label) => {
    if (!items.length) return;
    const ul = el("ul");
    items.forEach((x, i) => {
      const li = el("li"), s = el("span", text(x, i)), b = el("button", label, { className: "del" });
      if (sub) s.append(el("small", sub(x)));
      b.setAttribute("aria-label", `${label}: ${x.text}`); b.onclick = () => { memo.remove(x.id); showMemo(); };
      li.append(s, b); ul.append(li);
    });
    box.append(el("h2", title), ul);
  };
  group("Eslatmalar", memo.reminders, r => r.text, r => whenText(r.at, Date.now()), "O'chirish");
  group("Vazifalar", memo.tasks, (t, i) => `${i + 1}. ${t.text}`, null, "Bajarildi");
}
function highlight(ids, figure) {
  clearTimeout(hlTimer); ring.highlight(ids);
  $("figure").textContent = figure ?? ""; $("figure").hidden = figure == null; $("mic").toggleAttribute("hidden", figure != null);
  if (ids || figure != null) hlTimer = setTimeout(() => highlight(null, null), 15000);
}
const error = msg => { $("error").textContent = msg ?? ""; $("error").hidden = !msg; };
function say(text, ask) {
  $("say").textContent = text;
  // Savol berilgan bo'lsa, javobni "Jarvis" so'zisiz kutamiz
  voice.speak(text, ask && voice.supported ? () => { awakeUntil = Date.now() + 12000; voice.listen(); } : null);
}
function run(alternatives) {
  error(null);
  ctx.now = Date.now(); ctx.fleet = fleet();
  // Nutq tanish bir nechta variant beradi: birinchi tushunilganini olamiz
  let text = alternatives[0], r;
  for (const a of alternatives) {
    const trial = { ...ctx, memo: new Memo(), pending: ctx.pending };
    if (ctx.pending || respond(a, trial).ok) { text = a; break; }
  }
  r = respond(text, ctx);
  $("you").textContent = "“" + text + "”";
  r.actions.forEach(act);
  if (r.actions.length) document.querySelector(".stage").scrollIntoView({ block: "nearest", behavior: ring.still.matches ? "auto" : "smooth" });
  highlight(r.highlight, r.figure); showCard(r.card); showMemo();
  if (r.card && !r.card.problemsOnly) markToday();
  if (r.silent) { $("say").textContent = ""; voice.hush(); voice.resume(); } else say(r.say, r.ask);
}

/* ---------- ovoz ---------- */
const LABEL = { idle: "Gapirish", listening: "Eshityapman", speaking: "To'xtatish" };
const HINT = { idle: "Halqani bosing va gapiring", listening: "Gapiring", speaking: "Bo'lish uchun halqani bosing" };
const voice = new Voice({
  state(s) {
    ring.state = s; $("orb").dataset.state = s; $("state").textContent = LABEL[s];
    $("hint").textContent = voice?.handsFree && s !== "speaking" ? "“Jarvis” deb boshlang, masalan: Jarvis, hisobot" : HINT[s];
    if (s === "listening" && !voice.handsFree) { $("you").textContent = ""; error(null); }
  },
  interim(t) { if (!voice.handsFree || Date.now() < awakeUntil || wakeText(t) !== null) $("you").textContent = t; },
  heard(list) {
    if (!voice.handsFree) return run(list);
    const woke = list.map(wakeText).filter(t => t !== null);
    if (woke.length) { awakeUntil = 0; run(woke); }
    else if (Date.now() < awakeUntil) { awakeUntil = 0; run(list); }
  },
  error(msg) { $("free").checked = voice.handsFree; error(msg); }
});
$("orb").onclick = () => {
  voice.unlock();
  if (voice.speaking) { voice.hush(); voice.resume(); }
  else if (voice.rec && !voice.handsFree) voice.stop();
  else { awakeUntil = Date.now() + 12000; voice.listen(); }
};
$("free").onchange = e => {
  voice.unlock();
  if (!voice.supported) { e.target.checked = false; error(UNSUPPORTED); return; }
  error(null); voice.setHandsFree(e.target.checked);
  if (!e.target.checked) $("hint").textContent = HINT.idle;
};
$("try").append(...EXAMPLES.map(t => { const li = el("li"), b = el("button", t); b.onclick = () => { voice.unlock(); scrollTo({ top: 0 }); run([t]); }; li.append(b); return li; }));

function voiceNote() {
  const v = voice.voice(), n = $("voicenote");
  const text = !window.speechSynthesis ? "Bu brauzer ovoz chiqarib o'qimaydi, javoblar matnda ko'rinadi."
    : !v ? "Qurilmada o'zbekcha ovoz topilmadi, talaffuz buzilishi mumkin. Microsoft Edge'da tabiiy o'zbekcha ovoz bor."
    : /^tr/i.test(v.lang) ? "Qurilmada o'zbekcha ovoz yo'q, turkcha ovoz o'qiydi. Microsoft Edge'da tabiiy o'zbekcha ovoz bor." : null;
  n.textContent = text ?? ""; n.hidden = !text;
}
window.speechSynthesis?.addEventListener?.("voiceschanged", voiceNote); voiceNote();
if (!voice.supported) error(UNSUPPORTED);

/* ---------- kunlik hisobot va eslatmalar ---------- */
const TODAY = "novacore-jarvis-report-day";
const dayOf = () => new Date().toDateString();
function markToday() { todayKey = dayOf(); $("today").hidden = true; try { storage.setItem(TODAY, todayKey); } catch { /* saqlanmasa, keyingi ochilishda yana taklif qilamiz */ } }
try { todayKey = storage?.getItem(TODAY); } catch { /* storage yopiq */ }
$("today").onclick = () => { voice.unlock(); run(["kunlik hisobot"]); };

function tick() {
  const f = fleet(); ring.fleet = f;
  $("today").hidden = !f || todayKey === dayOf();
  $("badge").hidden = !!f && f.mode !== "demo";
  // Gap yoki tinglash o'rtasida bo'lmaymiz; doim tinglashda fon tinglash eslatmaga xalaqit bermaydi
  if (voice.speaking || (voice.rec && !voice.handsFree)) return;
  const due = memo.takeDue(Date.now());
  if (due.length) {
    $("you").textContent = ""; showMemo();
    const late = r => Date.now() - r.at > 120000 ? ` (${whenText(r.at, Date.now())} edi)` : "";
    say("Eslatma: " + due.map(r => r.text + late(r)).join("; ") + ".");
  }
}
showMemo(); voice.on.state("idle"); tick(); setInterval(tick, 1000);
