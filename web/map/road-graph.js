/* Yo'l grafi: yuklash, eng yaqin tugun, A* marshrut. Ma'lumot: (c) OpenStreetMap contributors, ODbL. */
(function (NC) {
  "use strict";
  const R = 6371000, rad = Math.PI / 180;
  const SPEED = { 1: 60, 2: 50, 3: 40, 4: 35, 5: 25 }; // km/soat, yo'l turi bo'yicha

  NC.dist = function (aLat, aLon, bLat, bLon) {
    const x = (bLon - aLon) * rad * Math.cos((aLat + bLat) / 2 * rad), y = (bLat - aLat) * rad;
    return Math.sqrt(x * x + y * y) * R;
  };

  function Heap() { this.a = []; }
  Heap.prototype.push = function (k, v) {
    const a = this.a; a.push([k, v]); let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  };
  Heap.prototype.pop = function () {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top;
  };

  NC.RoadGraph = function (data) {
    this.nodes = data.nodes;
    this.edges = data.edges;
    const out = this.out = new Array(data.nodes.length);
    for (let i = 0; i < out.length; i++) out[i] = [];
    data.edges.forEach((e, k) => {
      out[e[0]].push(k * 2);            // oldinga
      if (!e[3]) out[e[1]].push(k * 2 + 1); // ikki tomonlama bo'lsa — teskari
    });
    // tez qidiruv uchun katak indeks
    this.cell = .005; this.grid = new Map();
    data.nodes.forEach((p, i) => {
      if (!out[i].length) return;
      const k = Math.floor(p[0] / this.cell) + ":" + Math.floor(p[1] / this.cell);
      (this.grid.get(k) || this.grid.set(k, []).get(k)).push(i);
    });
    this.active = data.nodes.map((_, i) => i).filter(i => out[i].length);
  };

  NC.RoadGraph.prototype.nearest = function (lat, lon) {
    const c = this.cell, gi = Math.floor(lat / c), gj = Math.floor(lon / c);
    for (let r = 0; r < 12; r++) {
      let best = -1, bd = Infinity;
      for (let i = gi - r; i <= gi + r; i++) for (let j = gj - r; j <= gj + r; j++) {
        const list = this.grid.get(i + ":" + j); if (!list) continue;
        for (const n of list) { const p = this.nodes[n], d = NC.dist(lat, lon, p[0], p[1]); if (d < bd) { bd = d; best = n; } }
      }
      if (best >= 0) return best;
    }
    return this.active[0];
  };

  NC.RoadGraph.prototype.randomNode = function (rnd) { return this.active[Math.floor(rnd() * this.active.length)]; };

  // A*: vaqt bo'yicha eng tez yo'l. Natija: [{lat,lon,cls}] nuqtalar ketma-ketligi
  NC.RoadGraph.prototype.route = function (from, to, maxIter) {
    const N = this.nodes, E = this.edges, goal = N[to];
    const g = new Map([[from, 0]]), prev = new Map(), h = new Heap();
    const hf = n => NC.dist(N[n][0], N[n][1], goal[0], goal[1]) / (60 / 3.6);
    h.push(hf(from), from);
    let it = 0;
    while (h.a.length && it++ < (maxIter || 60000)) {
      const u = h.pop()[1];
      if (u === to) break;
      const gu = g.get(u);
      for (const code of this.out[u]) {
        const e = E[code >> 1], v = code & 1 ? e[0] : e[1];
        const t = gu + e[4] / (SPEED[e[2]] / 3.6);
        if (t < (g.has(v) ? g.get(v) : Infinity)) { g.set(v, t); prev.set(v, code); h.push(t + hf(v), v); }
      }
    }
    if (!prev.has(to)) return null;
    const codes = []; let n = to;
    while (n !== from) { const c = prev.get(n); codes.push(c); const e = E[c >> 1]; n = c & 1 ? e[1] : e[0]; }
    codes.reverse();
    const pts = [{ lat: N[from][0], lon: N[from][1], cls: 3 }];
    for (const c of codes) {
      const e = E[c >> 1], mid = [];
      for (let i = 0; i < e[5].length; i += 2) mid.push([e[5][i], e[5][i + 1]]);
      if (c & 1) mid.reverse();
      const end = N[c & 1 ? e[0] : e[1]];
      mid.forEach(p => pts.push({ lat: p[0], lon: p[1], cls: e[2] }));
      pts.push({ lat: end[0], lon: end[1], cls: e[2] });
    }
    return pts;
  };

  NC.roadSpeed = cls => SPEED[cls] || 30;

  NC.loadRoadGraph = async function (url) {
    const r = await fetch(url, { cache: "force-cache" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const data = await r.json();
    if (!data.nodes || !data.nodes.length) throw new Error("bo'sh graf");
    return { graph: new NC.RoadGraph(data), raw: data };
  };
})(window.NC = window.NC || {});
