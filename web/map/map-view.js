/* Xarita ko'rinishi (Issue #2). Faqat data contract konvertini o'qiydi: demo yoki live farqi yo'q. */
(function (NC) {
  "use strict";
  const ST = {
    line_order: ["Zakazda", "#2ec5ff"], line_free: ["Liniyada, bo'sh", "#3ddc84"], charging: ["Zaryadkada", "#ffd23f"],
    repair: ["Remontda", "#ff8a3d"], rest: ["Dam", "#8aa0ab"], impound: ["Jarima maydoni", "#ff2e7e"],
    accident: ["DTP", "#c86bff"], offline: ["Offline", "#5b6b73"], unknown: ["Noma'lum", "#5b6b73"]
  };
  const KEYS = ["line_order", "line_free", "charging", "repair", "rest", "impound", "accident"];
  const LINE = s => s === "line_order" || s === "line_free";
  const COMPANY = { "co-a": "MChJ A (demo)", "co-b": "MChJ B (demo)", "co-c": "MChJ C (demo)" };
  const FALLBACK_BRANCHES = [
    { branchId: "salar", name: "Salar", address: "Universitet ko'chasi, 71A", location: { lat: 41.375502, lon: 69.348696, verified: true }, shiftGroups: [{ groupId: "salar-04", starts: ["04:00", "16:00"] }, { groupId: "salar-11", starts: ["11:00", "23:00"] }] },
    { branchId: "olmazor", name: "Olmazor", address: "G'alaba ko'chasi, 1A", location: { lat: 41.354011, lon: 69.230578, verified: true }, shiftGroups: [{ groupId: "olmazor-04", starts: ["04:00", "16:00"] }] },
    { branchId: "sergili", name: "Sergili", address: "Ilg'or ko'chasi, 4A", location: { lat: 41.22976, lon: 69.249284, verified: true, precision: "building" }, shiftGroups: [{ groupId: "sergili-11", starts: ["11:00", "23:00"] }] }
  ];
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "—" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = n => Math.round(n).toLocaleString("ru-RU").replace(/,/g, " ");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const notes = [];
  let bannerT;
  const banner = msg => { notes.push(msg); const b = $("banner"); b.textContent = notes.join(" · "); b.hidden = false; clearTimeout(bannerT); bannerT = setTimeout(() => { b.hidden = true; }, 9000); };

  let env, sim, map, roads = null, fBr = "all", fSt = null, sel = null; // sel: {type, id}

  async function getJSON(url) { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return r.json(); }

  /* ---------- kanvas qatlamlari ---------- */
  function makeCanvas(cls) {
    const c = document.createElement("canvas"); c.className = cls;
    map.getContainer().appendChild(c); return c;
  }
  function sizeCanvas(c) {
    const s = map.getSize(), d = Math.min(devicePixelRatio || 1, 2);
    c.width = s.x * d; c.height = s.y * d; c.style.width = s.x + "px"; c.style.height = s.y + "px";
    const g = c.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); return g;
  }

  let roadCv, roadG, roadOn = false, roadDirty = true;
  function drawRoads() {
    roadDirty = false;
    if (!roadOn || !roads) { roadCv.style.display = "none"; return; }
    roadCv.style.display = "";
    const g = roadG, s = map.getSize(), z = map.getZoom(), N = roads.raw.nodes, b = map.getBounds().pad(.1);
    g.clearRect(0, 0, s.x, s.y);
    const style = { 1: ["#5f9fb8", 3], 2: ["#4b8aa3", 2.4], 3: ["#3b7189", 1.8], 4: ["#2f5d72", 1.3], 5: ["#29505f", 1] };
    for (let cls = 5; cls >= 1; cls--) {
      if (z < 12 && cls > 3) continue;
      g.strokeStyle = style[cls][0]; g.lineWidth = style[cls][1] * (z >= 15 ? 1.6 : 1); g.beginPath();
      for (const e of roads.raw.edges) {
        if (e[2] !== cls) continue;
        const a = N[e[0]], c = N[e[1]];
        if (!b.contains([a[0], a[1]]) && !b.contains([c[0], c[1]])) continue;
        let p = map.latLngToContainerPoint([a[0], a[1]]); g.moveTo(p.x, p.y);
        for (let i = 0; i < e[5].length; i += 2) { p = map.latLngToContainerPoint([e[5][i], e[5][i + 1]]); g.lineTo(p.x, p.y); }
        p = map.latLngToContainerPoint([c[0], c[1]]); g.lineTo(p.x, p.y);
      }
      g.stroke();
    }
  }

  let carCv, carG;
  function visible(v) {
    if (fBr !== "all" && v.branchId !== fBr) return false;
    if (fSt && v.status !== fSt) return false;
    if (!v.position) return false;
    return LINE(v.status) || map.getZoom() >= 15 || fSt === v.status;
  }
  function drawCars() {
    const g = carG, s = map.getSize(), z = map.getZoom();
    g.clearRect(0, 0, s.x, s.y);
    // tanlangan mashina marshruti
    if (sel && sel.type === "car") {
      const r = sim.routeOf(sel.id);
      if (r && r.length > 1) {
        g.strokeStyle = "#ffffffaa"; g.lineWidth = 3; g.setLineDash([6, 5]); g.beginPath();
        r.forEach((p, i) => { const q = map.latLngToContainerPoint(p); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); });
        g.stroke(); g.setLineDash([]);
      }
    }
    const big = z >= 14, L = big ? 11 : 0;
    for (const v of env.vehicles) {
      if (!visible(v)) continue;
      const p = map.latLngToContainerPoint([v.position.lat, v.position.lon]);
      if (p.x < -20 || p.y < -20 || p.x > s.x + 20 || p.y > s.y + 20) continue;
      const col = (ST[v.status] || ST.unknown)[1], on = sel && sel.type === "car" && sel.id === v.vehicleId;
      g.fillStyle = col; g.strokeStyle = on ? "#fff" : "#041821"; g.lineWidth = on ? 3 : 1.4;
      if (big && LINE(v.status)) { // yo'nalishli strelka
        g.save(); g.translate(p.x, p.y); g.rotate(v.position.headingDeg * Math.PI / 180);
        g.beginPath(); g.moveTo(0, -L * .7); g.lineTo(L * .45, L * .5); g.lineTo(0, L * .25); g.lineTo(-L * .45, L * .5); g.closePath();
        g.fill(); g.stroke(); g.restore();
      } else {
        g.beginPath(); g.arc(p.x, p.y, on ? 6 : (z >= 13 ? 4.2 : 3.4), 0, 6.283); g.fill(); g.stroke();
      }
    }
  }

  /* ---------- UI ---------- */
  function stats() {
    const list = env.vehicles.filter(v => fBr === "all" || v.branchId === fBr);
    $("stats").innerHTML = KEYS.map(k => `<button class="st" data-s="${k}" aria-pressed="${fSt === k}"><b style="color:${ST[k][1]}">${list.filter(v => v.status === k).length}</b><span>${ST[k][0]}</span></button>`).join("") +
      `<button class="st" data-s="" aria-pressed="${!fSt}"><b>${list.length}</b><span>Jami</span></button>`;
  }
  function chips() {
    $("chips").innerHTML = [["all", "Hammasi"]].concat(env.branches.map(b => [b.branchId, b.name]))
      .map(([id, n]) => `<button data-b="${id}" aria-pressed="${fBr === id}">${esc(n)}</button>`).join("");
  }
  const ago = ts => { if (!ts) return "—"; const m = Math.max(0, Math.round((Date.now() - Date.parse(ts)) / 60000)); return m + " daq oldin"; };
  function renderCard() {
    if (!sel) { $("card").hidden = true; return; }
    let h = "";
    if (sel.type === "car") {
      const v = env.vehicles.find(x => x.vehicleId === sel.id), b = env.branches.find(x => x.branchId === v.branchId), st = ST[v.status] || ST.unknown;
      h = `<span class="dot" style="background:${st[1]}"></span><span class="tag">${st[0]} · <span class="demo">DEMO</span></span>
      <h2 id="ctitle">${esc(v.label)}</h2>
      <dl><dt>Model</dt><dd>${esc(v.model)}</dd><dt>MChJ</dt><dd>${esc(COMPANY[v.companyId] || v.companyId)}</dd>
      <dt>Filial</dt><dd>${esc(b && b.name)}</dd><dt>Haydovchi</dt><dd>${esc(v.shift.driverDisplay)}</dd>
      <dt>Tezlik</dt><dd>${LINE(v.status) ? esc(v.position.speedKmh) + " km/soat" : "—"}</dd><dt>Manba</dt><dd>Simulyatsiya (GPS emas)</dd></dl>
      <div class="big"><div><b>${v.shift.kassaUzs ? fmt(v.shift.kassaUzs) : "—"}</b><span>Kassa, so'm</span></div><div><b>${v.shift.orders || "—"}</b><span>Zakazlar</span></div><div><b>${esc(ago(v.shift.lastOrderTs))}</b><span>Oxirgi zakaz</span></div></div>`;
    } else {
      const b = env.branches.find(x => x.branchId === sel.id), list = env.vehicles.filter(v => v.branchId === b.branchId), max = Math.max(1, ...KEYS.map(k => list.filter(v => v.status === k).length));
      h = `<span class="tag">Filial ofisi</span><h2 id="ctitle">${esc(b.name)}</h2>
      <p class="tag" style="margin:4px 0 0">${esc(b.address)} · ${b.location.verified ? "joylashuv tasdiqlangan" : "taxminiy joylashuv"}${b.location.precision === "building" ? " (bino)" : ""}</p>
      <div class="bars">${KEYS.map(k => { const n = list.filter(v => v.status === k).length; return `<div><span style="width:120px">${ST[k][0]}</span><i style="width:${n / max * 50}%;background:${ST[k][1]}"></i><b>${n}</b></div>`; }).join("")}</div>
      <button class="cardlink" id="cfilter" style="border:0">Faqat ${esc(b.name)}ni ko'rsatish</button>
      <a class="cardlink" href="index.html" style="background:#1d4656;margin-left:6px">3D hovli</a>`;
    }
    $("cbody").innerHTML = h; $("card").hidden = false;
    const f = $("cfilter"); if (f) f.onclick = () => { fBr = sel.id; chips(); stats(); };
  }

  /* ---------- ishga tushirish ---------- */
  async function start() {
    if (typeof L === "undefined") { $("loading").textContent = "Xarita kutubxonasi yuklanmadi. Sahifani qayta oching."; return; }
    let branches;
    try { branches = (await getJSON("data/branches.demo.json")).branches; } catch (e) { branches = FALLBACK_BRANCHES; }
    env = NC.makeDemoFleet(branches);

    map = L.map("map", { center: [41.31, 69.27], zoom: 12, minZoom: 10, maxZoom: 18, zoomControl: false, preferCanvas: true,
      maxBounds: [[41.05, 68.95], [41.55, 69.6]], attributionControl: true });
    map.attributionControl.setPrefix(false);
    L.control.zoom({ position: "topright", zoomInTitle: "Yaqinlashtirish", zoomOutTitle: "Uzoqlashtirish" }).addTo(map);
    const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
    map.fitBounds(L.latLngBounds(branches.map(b => [b.location.lat, b.location.lon])).pad(.25));
    let ok = 0, bad = 0, fell = false;
    const fallback = () => {
      if (fell || ok) return; fell = true; map.removeLayer(tiles); roadOn = true; roadDirty = true;
      banner("Xarita plitkalari yuklanmadi — OSM ko'cha chizmasi rejimi");
    };
    tiles.on("tileload", () => { ok++; });
    tiles.on("tileerror", () => { if (++bad >= 6) fallback(); });
    setTimeout(fallback, 7000);

    roadCv = makeCanvas("roadlayer"); roadG = sizeCanvas(roadCv);
    carCv = makeCanvas("carlayer"); carG = sizeCanvas(carCv);
    map.on("resize", () => { roadG = sizeCanvas(roadCv); carG = sizeCanvas(carCv); roadDirty = true; });
    map.on("move zoom", () => { roadDirty = true; });

    env.branches.forEach(b => {
      L.marker([b.location.lat, b.location.lon], {
        title: b.name + " filiali", alt: b.name, riseOnHover: true, zIndexOffset: 1000,
        icon: L.divIcon({ className: "pin", html: `<div><i></i><b>${esc(b.name)}</b></div>`, iconSize: [90, 44], iconAnchor: [45, 14] })
      }).addTo(map).on("click", () => { sel = { type: "office", id: b.branchId }; renderCard(); });
    });

    map.on("click", e => {
      const p = e.containerPoint; let best = null, bd = 16;
      for (const v of env.vehicles) {
        if (!visible(v)) continue;
        const q = map.latLngToContainerPoint([v.position.lat, v.position.lon]), d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < bd) { bd = d; best = v; }
      }
      sel = best ? { type: "car", id: best.vehicleId } : null; renderCard();
    });

    try { roads = await NC.loadRoadGraph("data/roads-tashkent.demo.json"); }
    catch (e) { banner("Ko'cha grafi yuklanmadi — soddalashtirilgan harakat"); }
    sim = new NC.Simulator(env, roads && roads.graph);
    $("loading").hidden = true;

    /* boshqaruv */
    $("stats").addEventListener("click", e => { const b = e.target.closest(".st"); if (!b) return; const s = b.dataset.s || null; fSt = fSt === s ? null : s; stats(); });
    $("chips").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; fBr = b.dataset.b; chips(); stats(); });
    $("speed").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; sim.speedUp = +b.dataset.x; [...$("speed").children].forEach(x => x.setAttribute("aria-pressed", x === b)); });
    $("cx").onclick = () => { sel = null; renderCard(); };
    addEventListener("keydown", e => { if (e.key === "Escape" && sel) { sel = null; renderCard(); } });
    const tick = () => { $("clock").textContent = new Date().toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" }); };
    tick(); setInterval(tick, 10000);
    setInterval(() => { stats(); if (sel) renderCard(); }, reduce ? 5000 : 1500);
    chips(); stats();

    /* sikl */
    let last = performance.now();
    if (reduce) {
      sim.step(0, new Date(), 400);
      setInterval(() => { sim.step(5, new Date(), 400); drawCars(); }, 5000);
      const idle = () => { if (roadDirty) drawRoads(); drawCars(); requestAnimationFrame(idle); };
      requestAnimationFrame(idle);
    } else {
      const loop = t => {
        const dt = Math.min(.25, (t - last) / 1000); last = t;
        sim.step(dt, new Date());
        if (roadDirty) drawRoads();
        drawCars();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
    NC._debug = { env, sim, map, get roads() { return roads; } };
  }
  start().catch(e => { $("loading").textContent = "Xatolik: " + e.message; console.error(e); });
})(window.NC = window.NC || {});
