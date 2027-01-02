/* Atrofdagi mashinalar: yo'l bo'ylab, o'z qatorida, oldidagiga va o'yinchiga yo'l beradi. */
import { LIMIT } from "./net.mjs";
const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Traffic {
  constructor(net, n, rnd) { this.net = net; this.rnd = rnd; this.cars = []; this.max = n; this.id = 0; }
  next(c) { // tugundan keyingi yo'l, orqaga qaytmasdan
    const node = c.dir > 0 ? c.e.to : c.e.from, o = this.net.out[node].filter(q => q.e !== c.e);
    const q = o.length ? o[Math.floor(this.rnd() * o.length)] : this.net.out[node][0]; if (!q) return null;
    const a = this.net.at(c.e, c.e.len, c.dir), b = this.net.at(q.e, 0, q.dir); return { ...q, turn: Math.abs(ang(a.h - b.h)) };
  }
  spawn(p, lo, hi) {
    for (let t = 0; t < 12; t++) {
      const a = this.rnd() * 6.283, R = lo + this.rnd() * (hi - lo), n = this.net.near(p.x + Math.sin(a) * R, p.z + Math.cos(a) * R); if (!n || n.e.len < 30) continue;
      if (Math.hypot(n.x - p.x, n.z - p.z) < lo) continue;
      const dir = n.e.ow || this.rnd() < .5 ? 1 : -1, lane = Math.floor(this.rnd() * n.e.lanes), d = dir > 0 ? n.s : n.e.len - n.s, q = this.net.at(n.e, d, dir, this.net.laneOff(n.e, lane));
      if (this.cars.some(c => Math.hypot(c.x - q.x, c.z - q.z) < 12)) continue;
      const c = { id: ++this.id, e: n.e, dir, lane, d, x: q.x, z: q.z, h: q.h, v: 6, pref: .7 + this.rnd() * .3, stuck: 0, halt: 0, nx: null }; c.nx = this.next(c); if (!c.nx) continue; this.cars.push(c); return c;
    }
    return null;
  }
  update(dt, p, removed) {
    this.cars = this.cars.filter(c => { const keep = c.nx && Math.hypot(c.x - p.x, c.z - p.z) < 430; if (!keep) removed?.(c); return keep; });
    if (this.cars.length < this.max) this.spawn(p, this.id < this.max ? 35 : 180, 380);
    for (const c of this.cars) {
      const left = c.e.len - c.d; let want = LIMIT[c.e.cls] / 3.6 * c.pref;
      if (c.nx.turn > .5) want = Math.min(want, 5 + Math.max(0, left - 6) * .35);
      const fx = Math.sin(c.h), fz = Math.cos(c.h), look = 7 + c.v * 1.4; let block = false;
      const see = (x, z, h, v, id) => {
        const dx = x - c.x, dz = z - c.z, f = dx * fx + dz * fz; if (f < 0 || f > look + 5) return;
        if (Math.abs(-dx * fz + dz * fx) > 1.9) return;
        if (id && Math.abs(ang(h - c.h)) > 1.1 && (id > c.id || c.stuck > 3)) return; // chorrahada navbat
        block = true; want = Math.min(want, Math.max(0, (f - 6.5) * .7 + Math.max(0, v) * .6));
      };
      for (const o of this.cars) if (o !== c) see(o.x, o.z, o.h, o.v, o.id);
      const wait = block; c.pass = Math.max(0, (c.pass || 0) - dt);
      if (!c.pass) { see(p.x, p.z, p.h, p.u, 0); if (block && !wait && c.stuck > 3 && Math.abs(p.u) < 1) c.pass = 7; } // turib qolgan o'yinchini aylanib o'tadi
      else want = Math.min(want, 3);
      c.side = (c.side || 0) + ((c.pass ? -3.4 : 0) - (c.side || 0)) * Math.min(1, dt * 1.6);
      if (c.halt > 0) { c.halt -= dt; want = 0; }
      c.v += Math.max(-9 * dt, Math.min(2.4 * dt, want - c.v)); c.v = Math.max(0, c.v); c.stuck = block && c.v < .5 ? c.stuck + dt : 0;
      c.brake = want < c.v - .5; c.d += c.v * dt;
      if (c.d >= c.e.len) { c.d -= c.e.len; c.e = c.nx.e; c.dir = c.nx.dir; c.lane = Math.min(c.lane, c.e.lanes - 1); c.nx = this.next(c); if (!c.nx) continue; }
      const q = this.net.at(c.e, c.d, c.dir, this.net.laneOff(c.e, c.lane) + c.side), k = 1 - Math.exp(-dt * 7), oh = c.h;
      c.x += Math.sin(q.h) * c.v * dt * (1 - k) + (q.x - c.x) * k; c.z += Math.cos(q.h) * c.v * dt * (1 - k) + (q.z - c.z) * k; c.h = oh + ang(q.h - oh) * (1 - Math.exp(-dt * 6));
    }
  }
}
