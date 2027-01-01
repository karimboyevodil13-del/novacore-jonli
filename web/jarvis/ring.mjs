// Halqa: har bir chiziq — bitta mashina, rangi — holati, uch yoy — uch filial.
import { STATUS } from "./brain.mjs";
const TAU = Math.PI * 2, GAP = .13;

export class Ring {
  constructor(canvas) {
    this.c = canvas; this.g = canvas.getContext("2d"); this.state = "idle"; this.hl = null;
    this.still = matchMedia("(prefers-reduced-motion: reduce)");
    new ResizeObserver(() => this.size()).observe(canvas); this.size();
    const loop = t => { if (!document.hidden) this.draw(this.still.matches ? 0 : t / 1000); this.still.matches ? setTimeout(() => requestAnimationFrame(loop), 400) : requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  size() { const d = Math.min(devicePixelRatio || 1, 2), s = this.c.clientWidth || 280; this.c.width = this.c.height = s * d; this.s = s; this.g.setTransform(d, 0, 0, d, 0, 0); }
  highlight(ids) { this.hl = ids ? new Set(ids) : null; }
  draw(t) {
    const { g, s, fleet } = this, c = s / 2, R = c * .86;
    g.clearRect(0, 0, s, s); g.lineCap = "round";
    if (!fleet?.vehicles.length) {
      g.strokeStyle = "#33465a"; g.lineWidth = 2;
      for (let i = 0; i < 96; i++) this.tick(c, i / 96 * TAU, R - 8, R);
      return;
    }
    const n = fleet.vehicles.length, groups = fleet.branches.map(b => fleet.vehicles.filter(v => v.branchId === b.branchId));
    const step = (TAU - GAP * groups.length) / n; let a = -Math.PI / 2 + GAP / 2, i = 0;
    g.lineWidth = Math.max(1.3, R * step * .5);
    groups.forEach((list, k) => {
      const start = a;
      for (const v of list) {
        const on = !this.hl || this.hl.has(v.vehicleId);
        let len = s * .045;
        if (this.hl && on) len = s * .085;
        if (this.state === "listening") len += s * .022 * (1 + Math.sin(t * 7 + i * .55) * Math.sin(t * 3.1 + i * .17));
        if (this.state === "speaking") len += s * .03 * Math.abs(Math.sin(t * 5 - i * .2) * Math.sin(t * 2.3 + i * .05));
        g.globalAlpha = on ? 1 : .18; g.strokeStyle = (STATUS[v.status] ?? STATUS.unknown).color;
        this.tick(c, a, R - len, R); a += step; i++;
      }
      g.globalAlpha = 1; this.label(fleet.branches[k].name, c, (start + a - step) / 2, c * .955); a += GAP;
    });
  }
  tick(c, a, r1, r2) { const g = this.g, x = Math.cos(a), y = Math.sin(a); g.beginPath(); g.moveTo(c + x * r1, c + y * r1); g.lineTo(c + x * r2, c + y * r2); g.stroke(); }
  label(text, c, mid, r) { // yoy bo'ylab yozuv; pastki yarmida teskari o'girilmaydi
    const g = this.g, low = Math.sin(mid) > 0, dir = low ? -1 : 1;
    g.font = "600 11px Inter, system-ui, sans-serif"; g.fillStyle = "#b9c7d8"; g.textAlign = "center"; g.textBaseline = "middle";
    const w = [...text].map(ch => g.measureText(ch).width + .6), sum = w.reduce((x, y) => x + y, 0); let a = mid - dir * sum / r / 2;
    [...text].forEach((ch, i) => { a += dir * w[i] / r / 2; g.save(); g.translate(c + Math.cos(a) * r, c + Math.sin(a) * r); g.rotate(a + dir * Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); a += dir * w[i] / r / 2; });
  }
}
