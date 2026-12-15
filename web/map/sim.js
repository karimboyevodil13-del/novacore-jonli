/* DEMO harakat simulyatori. GPS EMAS — mashinalar OSM ko'chalari bo'ylab sun'iy marshrutda yuradi.
   Kontrakt maydonlarini (position, status, shift) yangilaydi; boshqa modullar faqat konvertni o'qiydi. */
(function (NC) {
  "use strict";
  let seed = 777;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const LINE = s => s === "line_order" || s === "line_free";

  function traffic(date) { // tirbandlik koeffitsienti
    const h = date.getHours() + date.getMinutes() / 60;
    if ((h >= 7.5 && h < 10) || (h >= 17 && h < 20)) return .55;
    if (h >= 22 || h < 6) return 1.15;
    return .85;
  }

  NC.Simulator = function (env, graph) {
    this.env = env; this.graph = graph; this.speedUp = 10;
    this.trips = new Map();
    this.byBranch = {}; env.branches.forEach(b => this.byBranch[b.branchId] = b);
    if (graph) env.vehicles.forEach(v => { // liniyadagilarni boshidanoq yo'lga qo'yamiz
      if (!LINE(v.status) || !v.position) return;
      const q = graph.nodes[graph.nearest(v.position.lat, v.position.lon)];
      v.position.lat = q[0]; v.position.lon = q[1];
    });
  };

  NC.Simulator.prototype.newTrip = function (v) {
    const p = v.position, G = this.graph;
    if (!G) { // grafsiz: soddalashtirilgan to'g'ri chiziqli harakat
      const b = this.byBranch[v.branchId], a = rnd() * 6.283, r = .01 + rnd() * .04;
      const pts = [{ lat: p.lat, lon: p.lon, cls: 3 }, { lat: b.location.lat + Math.cos(a) * r, lon: b.location.lon + Math.sin(a) * r * 1.3, cls: 3 }];
      return this.prepare(pts);
    }
    const from = G.nearest(p.lat, p.lon);
    for (let k = 0; k < 6; k++) {
      // manzil: 1.5–9 km uzoqlikdagi tasodifiy tugun
      const to = G.randomNode(rnd), q = G.nodes[to];
      const d = NC.dist(p.lat, p.lon, q[0], q[1]);
      if (d < 1500 || d > 9000) continue;
      const pts = G.route(from, to, 40000);
      if (pts && pts.length > 1) {
        const n = G.nodes[from];
        if (NC.dist(p.lat, p.lon, n[0], n[1]) > 5) pts.unshift({ lat: p.lat, lon: p.lon, cls: 4 });
        return this.prepare(pts);
      }
    }
    return null;
  };

  NC.Simulator.prototype.prepare = function (pts) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + NC.dist(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon));
    return { pts, cum, s: 0, seg: 1, len: cum[cum.length - 1] };
  };

  // dtSec — real vaqt; speedUp bilan tezlashtiriladi
  NC.Simulator.prototype.step = function (dtSec, now, budgetMs) {
    const tf = traffic(now), budgetStart = performance.now(), isoNow = NC.isoLocal(now);
    for (const v of this.env.vehicles) {
      if (v.position) v.telemetryTs = isoNow; // demo: hamma mashina "signal beradi" (simulyatsiya)
      if (!LINE(v.status)) continue;
      let t = this.trips.get(v.vehicleId);
      if (!t) {
        if (performance.now() - budgetStart > (budgetMs || 8)) continue; // bir kadrda ko'p marshrut hisoblamaymiz
        t = this.newTrip(v);
        if (!t) { // yo'l topilmadi (chekka yoki bir tomonlama berk ko'cha) — filial atrofidagi yo'lga ko'chiramiz
          if (this.graph) { const b = this.byBranch[v.branchId], q = this.graph.nodes[this.graph.nearest(b.location.lat + (rnd() - .5) * .05, b.location.lon + (rnd() - .5) * .06)]; v.position.lat = q[0]; v.position.lon = q[1]; }
          continue;
        }
        this.trips.set(v.vehicleId, t);
      }
      const segCls = t.pts[Math.min(t.seg, t.pts.length - 1)].cls;
      const kmh = NC.roadSpeed(segCls) * tf * (.85 + ((v.vehicleId.charCodeAt(v.vehicleId.length - 1) || 0) % 7) * .04);
      t.s += kmh / 3.6 * dtSec * this.speedUp;
      if (t.s >= t.len) { this.arrive(v, now); continue; }
      while (t.cum[t.seg] < t.s) t.seg++;
      const a = t.pts[t.seg - 1], b = t.pts[t.seg], f = (t.s - t.cum[t.seg - 1]) / ((t.cum[t.seg] - t.cum[t.seg - 1]) || 1);
      v.position.lat = a.lat + (b.lat - a.lat) * f;
      v.position.lon = a.lon + (b.lon - a.lon) * f;
      v.position.headingDeg = (Math.atan2((b.lon - a.lon) * Math.cos(a.lat * Math.PI / 180), b.lat - a.lat) * 180 / Math.PI + 360) % 360;
      v.position.speedKmh = Math.round(kmh);
    }
  };

  NC.Simulator.prototype.arrive = function (v, now) {
    this.trips.delete(v.vehicleId);
    v.position.speedKmh = 0;
    if (v.status === "line_order") { // zakaz tugadi
      v.shift.kassaUzs += Math.round(15 + rnd() * 35) * 1000;
      v.shift.orders += 1;
      v.shift.lastOrderTs = NC.isoLocal(now);
    }
    v.status = rnd() < .65 ? "line_order" : "line_free";
    v.statusTs = NC.isoLocal(now);
  };

  NC.Simulator.prototype.routeOf = function (vehicleId) {
    const t = this.trips.get(vehicleId);
    return t ? t.pts.slice(t.seg - 1).map(p => [p.lat, p.lon]) : null;
  };
})(window.NC = window.NC || {});
