// Ovoz: tanish (SpeechRecognition) va o'qish (speechSynthesis). Ikkalasi ham brauzerniki; kalit kerak emas.
import { fold, speakable } from "./uzbek.mjs";

export const wakeText = text => {
  const m = /(?:^|\s)(?:d?j[ae]r?vi[sz]|garvis|djarviz)\w*[\s,.!?]*/.exec(fold(text));
  // fold belgilar sonini o'zgartirishi mumkin (kirill, apostrof), shuning uchun so'z bo'yicha kesamiz
  return m ? String(text).trim().split(/\s+/).slice(fold(text).slice(0, m.index + m[0].length).trim().split(/\s+/).length).join(" ") : null;
};

const ERRORS = {
  "not-allowed": "Mikrofonga ruxsat berilmagan. Brauzer manzil qatoridagi qulf belgisidan ruxsat bering.",
  "service-not-allowed": "Bu brauzer ovoz tanish xizmatiga ruxsat bermadi. Chrome'da ochib ko'ring.",
  "audio-capture": "Mikrofon topilmadi. Mikrofonni ulab, qayta bosing.",
  "language-not-supported": "Bu brauzer o'zbekcha nutqni tanimaydi. Chrome'da ochib ko'ring.",
  network: "Ovoz tanish xizmatiga ulanib bo'lmadi. Internetni tekshiring."
};
export const UNSUPPORTED = "Bu brauzerda ovoz tanish yo'q. Chrome'da oching yoki pastdagi tayyor buyruqlarni bosing.";

export class Voice {
  /** on: { state(name), interim(text), heard(alternatives), error(message) } */
  constructor(on, w = window) {
    this.on = on; this.w = w; this.R = w.SpeechRecognition || w.webkitSpeechRecognition || null;
    this.rec = null; this.handsFree = false; this.speaking = false; this.fails = 0; this.turn = 0;
  }
  get supported() { return !!this.R; }

  listen() {
    if (!this.R) { this.on.error(UNSUPPORTED); return; }
    this.hush(); this.stop();
    const rec = this.rec = new this.R(), mine = () => this.rec === rec;
    let error = null, got = false;
    Object.assign(rec, { lang: "uz-UZ", interimResults: true, maxAlternatives: 3, continuous: false });
    rec.onstart = () => mine() && this.on.state("listening");
    rec.onresult = e => {
      if (!mine()) return;
      const r = e.results[e.results.length - 1];
      if (!r.isFinal) { this.on.interim(r[0].transcript); return; }
      got = true; this.fails = 0; this.rec = null; rec.abort();
      this.on.state("idle");
      this.on.heard(Array.from(r, a => a.transcript).filter(Boolean));
      this.resume();
    };
    rec.onerror = e => { error = e.error; };
    rec.onend = () => {
      if (!mine() || got) return;
      this.rec = null; this.on.state("idle");
      if (error && ERRORS[error] && !(error === "network" && this.handsFree && ++this.fails < 4)) {
        this.handsFree = false; this.on.error(ERRORS[error]); return;
      }
      if (!this.handsFree && error !== "aborted") this.on.error("Hech narsa eshitilmadi. Halqani bosib, qayta ayting.");
      this.resume();
    };
    try { rec.start(); } catch { this.rec = null; this.on.state("idle"); this.on.error("Mikrofon band. Birozdan keyin qayta bosing."); }
  }
  /** Doim tinglash rejimida navbatdagi tinglashni boshlaydi; Jarvis gapirayotganda o'zini eshitmaydi. */
  resume() {
    clearTimeout(this.timer);
    if (this.handsFree) this.timer = setTimeout(() => { if (this.handsFree && !this.speaking && !this.rec) this.listen(); }, 350 * (1 + this.fails * 4));
  }
  stop() { clearTimeout(this.timer); const r = this.rec; this.rec = null; if (r) { try { r.abort(); } catch { /* allaqachon to'xtagan */ } this.on.state("idle"); } }
  setHandsFree(on) { this.handsFree = on; this.fails = 0; on ? this.listen() : this.stop(); }

  voice() {
    const all = this.w.speechSynthesis?.getVoices() ?? [];
    return all.find(v => /^uz/i.test(v.lang)) ?? all.find(v => /^tr/i.test(v.lang)) ?? null;
  }
  /** iOS/Chrome: birinchi ovoz foydalanuvchi bosishi ichida "ochilishi" kerak. */
  unlock() {
    const s = this.w.speechSynthesis; if (!s || this.unlocked) return;
    this.unlocked = true; const u = new this.w.SpeechSynthesisUtterance(" "); u.volume = 0; s.speak(u);
  }
  hush() { this.turn++; clearTimeout(this.guard); this.w.speechSynthesis?.cancel(); if (this.speaking) { this.speaking = false; this.on.state("idle"); } }
  /** then — gap tugagach chaqiriladi (savol berilgan bo'lsa javobni tinglash uchun). */
  speak(text, then) {
    this.stop(); this.hush();
    const s = this.w.speechSynthesis, turn = this.turn;
    const finish = () => {
      if (turn !== this.turn || !this.speaking) return;
      clearTimeout(this.guard); this.speaking = false; this.on.state("idle"); then ? then() : this.resume();
    };
    if (!text || !s) { then && text ? then() : this.resume(); return; }
    const v = this.voice(), lang = v?.lang ?? "uz-UZ";
    // Uzun gapni Chrome 15 soniyada uzib qo'yadi — gaplarga bo'lamiz
    const parts = text.match(/[^.!?]+[.!?]*/g) ?? [text];
    this.speaking = true; this.on.state("speaking");
    parts.forEach((p, i) => {
      const u = new this.w.SpeechSynthesisUtterance(speakable(p.trim(), lang));
      u.lang = lang; if (v) u.voice = v;
      if (i === parts.length - 1) u.onend = finish;
      u.onerror = finish; s.speak(u);
    });
    this.guard = setTimeout(() => { if (turn === this.turn) { s.cancel(); finish(); } }, 6000 + text.length * 160);
  }
}
