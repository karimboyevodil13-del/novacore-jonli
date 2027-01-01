// Shaxsiy eslatma va vazifalar. Faqat shu brauzerda saqlanadi, hech qayerga yuborilmaydi.
import { tokenize } from "./uzbek.mjs";
const KEY = "novacore-jarvis-memo";
const MIN = 60000;

export class Memo {
  constructor(storage = null) {
    this.storage = storage; this.reminders = []; this.tasks = []; this.seq = 1;
    try {
      const d = JSON.parse(storage?.getItem(KEY) || "{}");
      if (Array.isArray(d.reminders)) this.reminders = d.reminders.filter(r => Number.isFinite(r?.at) && typeof r.text === "string");
      if (Array.isArray(d.tasks)) this.tasks = d.tasks.filter(t => typeof t?.text === "string");
    } catch { /* buzilgan yozuv: bo'sh ro'yxatdan boshlaymiz */ }
    this.seq = 1 + Math.max(0, ...[...this.reminders, ...this.tasks].map(x => x.id || 0));
  }
  /** false — saqlab bo'lmadi (maxfiy oyna yoki joy yo'q); ro'yxat xotirada qoladi. */
  save() {
    try { this.storage.setItem(KEY, JSON.stringify({ reminders: this.reminders, tasks: this.tasks })); return true; } catch { return false; }
  }
  remind(text, at) { this.reminders.push({ id: this.seq++, text, at }); this.reminders.sort((a, b) => a.at - b.at); return this.save(); }
  addTask(text) { this.tasks.push({ id: this.seq++, text }); return this.save(); }
  remove(id) { this.reminders = this.reminders.filter(r => r.id !== id); this.tasks = this.tasks.filter(t => t.id !== id); return this.save(); }
  clearReminders() { this.reminders = []; return this.save(); }
  /** Vaqti kelganlarni ro'yxatdan olib qaytaradi. */
  takeDue(now) {
    const due = this.reminders.filter(r => r.at <= now);
    if (due.length) { this.reminders = this.reminders.filter(r => r.at > now); this.save(); }
    return due;
  }
}

/** Gapdan vaqtni ajratadi: {at, text}. at=null — vaqt aytilmagan yoki noto'g'ri. */
export function parseWhen(text, now) {
  const t = tokenize(text), used = new Set(), use = (...i) => i.forEach(x => used.add(x));
  const num = i => /^\d+$/.test(t[i]?.n ?? "") ? +t[i].n : null;
  let at = null;

  const after = t.findIndex((x, i) => i > 0 && /^(keyin|song)$/.test(x.n) && /^(soat|daqiqa|minut)dan$/.test(t[i - 1].n));
  if (after > 0) {
    let mins = 0, i = after - 1;
    use(after);
    while (i >= 0 && /^(soat|daqiqa|minut)(dan|u|yu)?$/.test(t[i].n)) {
      const unit = t[i].n.startsWith("soat") ? 60 : 1; use(i--);
      let q = null;
      if (t[i]?.n === "yarim") { q = .5; use(i--); }
      if (num(i) !== null) { q = (q || 0) + num(i); use(i--); }
      mins += (q ?? 1) * unit;
    }
    if (mins > 0) at = now + mins * MIN;
  } else {
    const word = re => { const i = t.findIndex(x => re.test(x.n)); if (i >= 0) use(i); return i >= 0; };
    const tomorrow = word(/^ertaga$/), today = word(/^bugun$/);
    const am = word(/^(ertalab|tongda)$/), pm = word(/^(kechqurun|kechki|oqshom|tushdan)$/);
    const hm = /^(\d{1,2})[:.](\d\d)(da|ga)?$/;
    let i = t.findIndex(x => /^soat$/.test(x.n)), h = null, m = 0;
    if (i >= 0) use(i++);
    else i = t.findIndex((x, k) => hm.test(x.n) || /^\d{1,2}(da|ga)$/.test(x.n) || (/^\d{1,2}$/.test(x.n) && /^(da|ga)$/.test(t[k + 1]?.n)));
    const full = hm.exec(t[i]?.n ?? "");
    const part = /^(\d{1,2})(da|ga)?$/.exec(t[i]?.n ?? "");
    if (full) { h = +full[1]; m = +full[2]; use(i++); }
    else if (part) {
      h = +part[1]; use(i++);
      if (!part[2]) {
        const mm = /^(\d{1,2})(da|ga)?$/.exec(t[i]?.n ?? "");
        if (/^yarim(da|ga)?$/.test(t[i]?.n ?? "")) { m = 30; use(i++); } else if (mm) { m = +mm[1]; use(i++); }
      }
    }
    if (h !== null && /^(da|ga)$/.test(t[i]?.n ?? "")) use(i);
    if (h !== null && h < 24 && m < 60) {
      if (pm && h < 12) h += 12;
      const d = new Date(now); d.setHours(h, m, 0, 0);
      if (tomorrow) d.setDate(d.getDate() + 1);
      else if (d.getTime() <= now) {
        // "soat 6 da" kunduzi aytilsa — bugun 18:00; u ham o'tgan bo'lsa — ertaga
        if (!am && !pm && h < 12 && d.getTime() + 12 * 60 * MIN > now) d.setHours(h + 12);
        else if (!today) d.setDate(d.getDate() + 1);
      }
      if (d.getTime() > now) at = d.getTime();
    }
  }
  const rest = t.filter((x, i) => !used.has(i) && !/^(eslat\w*|menga|meni|jarvis\w*|deb|deya|iltimos|qoy|qoygin|yubor)$/.test(x.n)).map(x => x.raw).join(" ");
  return { at, text: rest };
}
