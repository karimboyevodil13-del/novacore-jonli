/* Ovozlar WebAudio bilan hosil qilinadi, tashqi fayl yo'q. */
export class Sound {
  constructor() { this.on = true; }
  start() {
    if (this.c) { this.c.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.c = new A(); this.out = c.createGain(); this.out.gain.value = this.on ? .5 : 0; this.out.connect(c.destination);
    this.lp = c.createBiquadFilter(); this.lp.type = "lowpass"; this.eg = c.createGain(); this.eg.gain.value = 0; this.lp.connect(this.eg).connect(this.out);
    this.osc = [["sawtooth", 1, .5], ["square", .5, .35], ["sawtooth", 2.01, .12]].map(([t, k, g]) => { const o = c.createOscillator(), v = c.createGain(); o.type = t; v.gain.value = g; o.connect(v).connect(this.lp); o.start(); return [o, k]; });
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = (type, f) => { const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; q.type = type; q.frequency.value = f; g.gain.value = 0; s.connect(q).connect(g).connect(this.out); s.start(); return g; };
    this.road = n("lowpass", 420); this.skid = n("bandpass", 1500);
  }
  set(on) { this.on = on; if (this.c) this.out.gain.setTargetAtTime(on ? .5 : 0, this.c.currentTime, .05); }
  drive(u, gas, slip, ev, run) {
    if (!this.c) return; const t = this.c.currentTime, v = Math.abs(u), step = 9; let r = v < 3 ? v / 3 * .4 : .38 + (v % step) / step * .5; if (v > 36) r = .9;
    const f = ev ? 90 + v * 14 : 32 + r * 95; for (const [o, k] of this.osc) o.frequency.setTargetAtTime(f * k, t, .06);
    this.lp.frequency.setTargetAtTime(ev ? 700 : 260 + r * 500 + gas * 500, t, .08); this.eg.gain.setTargetAtTime(run ? (ev ? .03 : .1) * (.6 + gas * .7) : 0, t, .08);
    this.road.gain.setTargetAtTime(run ? Math.min(.35, v * .009) : 0, t, .1); this.skid.gain.setTargetAtTime(run && slip > 1.4 ? Math.min(.3, slip * .05) : 0, t, .05);
  }
  beep(list, type = "sine", vol = .16) { if (!this.c) return; let t = this.c.currentTime; for (const [f, d] of list) { const o = this.c.createOscillator(), g = this.c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(this.out); o.start(t); o.stop(t + d); t += d * .7; } }
  crash(v) { if (!this.c) return; const s = this.c.createBufferSource(), g = this.c.createGain(), b = this.c.createBuffer(1, 9000, this.c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < 9000; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / 9000) ** 3; s.buffer = b; g.gain.value = Math.min(.9, v * .07); s.connect(g).connect(this.out); s.start(); }
}
