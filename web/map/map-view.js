/* Xarita ko'rinishi (Issue #2 + #4 frontend integratsiyasi).
   Faqat shared contract konvertini o'qiydi. Manba: ?source=demo (standart, simulyatsiya) yoki
   ?source=mock-backend&scenario=ok|stale|offline|flaky|unauthorized (PR #6 shaklidagi sintetik snapshotlar). */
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
  const SRC = { demo: "Simulyatsiya (GPS emas)", gps: "GPS", yandex: "Yandex", taxi_park_os: "TAXI PARK OS", live_control: "LIVE CONTROL", kassa: "Kassa", doska: "Doska", manual: "Qo'lda" };
  const FR = { fresh: "yangi", stale: "eskirgan", offline: "offline" };
  const FALLBACK_BRANCHES = [
    { branchId: "salar", name: "Salar", address: "Universitet ko'chasi, 71A", location: { lat: 41.375502, lon: 69.348696, verified: true }, shiftGroups: [{ groupId: "salar-04", starts: ["04:00", "16:00"] }, { groupId: "salar-11", starts: ["11:00", "23:00"] }] },
    { branchId: "olmazor", name: "Olmazor", address: "G'alaba ko'chasi, 1A", location: { lat: 41.354011, lon: 69.230578, verified: true }, shiftGroups: [{ groupId: "olmazor-04", starts: ["04:00", "16:00"] }] },
    { branchId: "sergili", name: "Sergili", address: "Ilg'or ko'chasi, 4A", location: { lat: 41.22976, lon: 69.249284, verified: true, precision: "building" }, shiftGroups: [{ groupId: "sergili-11", starts: ["11:00", "23:00"] }] }
  ];
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "—" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = n => Math.round(n).toLocaleString("ru-RU").replace(/,/g, " ");
  const hhmm = ms => new Date(ms).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const Q = new URLSearchParams(location.search);
  const SOURCE = Q.get("source") === "mock-backend" ? "mock-backend" : "demo";
  const notes = [];
  let bannerT;
  const banner = msg => { notes.push(msg); const b = $("banner"); b.textContent = notes.join(" · "); b.hidden = false; clearTimeout(bannerT); bannerT = setTimeout(() => { b.hidden = true; }, 9000); };

  let F, env, sim = null, map, roads = null, fBr = "all", fSt = null, sel = null, nowMs = Date.now(), clientState = null;

  async function getJSON(url) { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return r.json(); }
  const fresh = v => F.freshness(v.telemetryTs, v.telemetrySource, nowMs);
  const srcName = s => (SRC[s] || s || "—") + (env.mode === "demo" && s && s !== "demo" ? " (mock)" : "");

  /* ---------- kanvas qatlamlari ---------- */
  function makeCanvas(cls) { const c = document.createElement("canvas"); c.className = cls; map.getContainer().appendChild(c); return c; }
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
    if (fSt && (fSt === "line" ? !LINE(v.status) : v.status !== fSt)) return false;
    if (!v.position) return false;
    return LINE(v.status) || map.getZoom() >= 15 || fSt === v.status || SOURCE !== "demo";
  }
  function drawCars() {
    nowMs = Date.now();
    const g = carG, s = map.getSize(), z = map.getZoom();
    g.clearRect(0, 0, s.x, s.y);
    if (sel && sel.type === "car" && sim) {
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
      const col = (ST[v.status] || ST.unknown)[1], on = sel && sel.type === "car" && sel.id === v.vehicleId, fr = fresh(v);
      // yangi: to'liq rang; eskirgan: kulrang ichi + rangli halqa; offline: bo'sh punktir halqa (tarixiy joy)
      g.fillStyle = fr === "fresh" ? col : fr === "stale" ? "#5f7079" : "transparent";
      g.strokeStyle = on ? "#fff" : fr === "fresh" ? "#041821" : col;
      g.lineWidth = on ? 3 : fr === "fresh" ? 1.4 : 2;
      if (fr === "offline") g.setLineDash([3, 2]);
      const heading = v.position.headingDeg;
      if (z >= 16 && LINE(v.status) && heading != null && fr !== "offline" && NC.visual && g.roundRect) {
        NC.visual.drawVehicleMarker(g, { x: p.x, y: p.y, headingDeg: heading, color: col, selected: on, stale: fr === "stale", size: z >= 17 ? 1.3 : 1 });
      } else if (big && LINE(v.status) && heading != null && fr === "fresh") {
        g.save(); g.translate(p.x, p.y); g.rotate(heading * Math.PI / 180);
        g.beginPath(); g.moveTo(0, -L * .7); g.lineTo(L * .45, L * .5); g.lineTo(0, L * .25); g.lineTo(-L * .45, L * .5); g.closePath();
        g.fill(); g.stroke(); g.restore();
      } else {
        g.beginPath(); g.arc(p.x, p.y, on ? 6 : (z >= 13 ? 4.2 : 3.4), 0, 6.283); g.fill(); g.stroke();
      }
      g.setLineDash([]);
    }
  }

  /* ---------- UI ---------- */
  function stats() {
    const list = env.vehicles.filter(v => fBr === "all" || v.branchId === fBr);
    $("stats").innerHTML = KEYS.map(k => `<button class="st" data-s="${k}" aria-pressed="${fSt === k}"><b style="color:${ST[k][1]}">${list.filter(v => v.status === k).length}</b><span>${ST[k][0]}</span></button>`).join("") +
      `<button class="st" data-s="" aria-pressed="${!fSt}"><b>${list.length}</b><span>Jami</span></button>`;
    const sum = F.summarize(list.filter(v => LINE(v.status)), nowMs), all = F.summarize(list, nowMs);
    const money = sum.kassaUzs.value != null ? fmt(sum.kassaUzs.value) + " so'm" : sum.kassaUzs.total ? `— (to'liq emas: ${sum.kassaUzs.known}/${sum.kassaUzs.total})` : "—";
    const ord = sum.orders.value != null ? fmt(sum.orders.value) : sum.orders.total ? `— (${sum.orders.known}/${sum.orders.total})` : "—";
    $("kpi").innerHTML = `<span>Liniyadagi kassa: <b>${esc(money)}</b></span><span>Zakazlar: <b>${esc(ord)}</b></span>` +
      `<span><i class="fr f"></i>${all.byFreshness.fresh} yangi <i class="fr s"></i>${all.byFreshness.stale} eskirgan <i class="fr o"></i>${all.byFreshness.offline} offline${all.byFreshness.noTelemetry ? " · " + all.byFreshness.noTelemetry + " joylashuvsiz" : ""}</span>`;
  }
  function chips() {
    $("chips").innerHTML = [["all", "Hammasi"]].concat(env.branches.map(b => [b.branchId, b.name]))
      .map(([id, n]) => `<button data-b="${id}" aria-pressed="${fBr === id}">${esc(n)}</button>`).join("");
  }
  function stateUI() {
    const el = $("state");
    if (SOURCE === "demo") { el.dataset.k = "ok"; el.textContent = "Demo simulyatsiya"; return; }
    const u = clientState || { state: "loading" };
    const T = {
      loading: ["wait", "Yuklanmoqda…"],
      ready: ["ok", "Mock backend · " + (u.lastSuccessAt ? hhmm(u.lastSuccessAt) : "")],
      empty: ["warn", "Ma'lumot yo'q (0 ta mashina)"],
      offline: ["bad", "Manba ishlamayapti — oxirgi holat " + (u.lastSuccessAt ? hhmm(u.lastSuccessAt) : "")],
      error: ["bad", "Manbaga ulanib bo'lmadi"],
      unauthorized: ["bad", "Ruxsat yo'q — qayta kiring"]
    }[u.state] || ["wait", u.state];
    el.dataset.k = T[0]; el.textContent = T[1];
  }
  const ago = ts => { const t = F.epoch(ts); if (t == null) return "—"; const m = Math.max(0, Math.round((nowMs - t) / 60000)); return m + " daq oldin"; };
  function renderCard() {
    if (!sel) { $("card").hidden = true; return; }
    let h = "";
    if (sel.type === "car") {
      const v = env.vehicles.find(x => x.vehicleId === sel.id);
      if (!v) { sel = null; $("card").hidden = true; return; }
      const b = env.branches.find(x => x.branchId === v.branchId), st = ST[v.status] || ST.unknown, sh = v.shift || {}, fr = fresh(v);
      const drv = sh.driverDisplay || (sh.driverRef ? "Yashirilgan (" + sh.driverRef + ")" : null);
      h = `<span class="dot" style="background:${st[1]}"></span><span class="tag">${st[0]} · <span class="demo">${env.mode === "demo" ? "DEMO" : "LIVE"}</span></span>
      <h2 id="ctitle">${esc(v.label)}</h2>
      <dl><dt>Model</dt><dd>${esc(v.model)}</dd><dt>MChJ</dt><dd>${esc(COMPANY[v.companyId] || v.companyId)}</dd>
      <dt>Filial</dt><dd>${esc(b && b.name)}</dd><dt>Haydovchi</dt><dd>${esc(drv)}</dd>
      <dt>Tezlik</dt><dd>${LINE(v.status) && v.position && v.position.speedKmh != null ? esc(v.position.speedKmh) + " km/soat" : "—"}</dd>
      <dt>Holat manbasi</dt><dd>${esc(srcName(v.statusSource))}, ${esc(ago(v.statusTs))}</dd>
      <dt>Joylashuv</dt><dd>${v.position ? esc(srcName(v.telemetrySource)) + " · " + FR[fr] + (fr === "fresh" ? "" : ", " + esc(ago(v.telemetryTs))) : "ma'lumot yo'q"}</dd></dl>
      <div class="big"><div><b>${sh.kassaUzs != null ? fmt(sh.kassaUzs) : "—"}</b><span>Kassa, so'm</span></div><div><b>${sh.orders != null ? sh.orders : "—"}</b><span>Zakazlar</span></div><div><b>${esc(ago(sh.lastOrderTs))}</b><span>Oxirgi zakaz</span></div></div>`;
    } else {
      const b = env.branches.find(x => x.branchId === sel.id), list = env.vehicles.filter(v => v.branchId === b.branchId), max = Math.max(1, ...KEYS.map(k => list.filter(v => v.status === k).length));
      h = `<span class="tag">Filial ofisi</span><h2 id="ctitle">${esc(b.name)}</h2>
      <p class="tag" style="margin:4px 0 0">${esc(b.address)} · ${b.location.verified ? "joylashuv tasdiqlangan" : "taxminiy joylashuv"}${b.location.precision === "building" ? " (bino)" : ""}</p>
      <div class="bars">${KEYS.map(k => { const n = list.filter(v => v.status === k).length; return `<div><span style="width:120px">${ST[k][0]}</span><i style="width:${n / max * 50}%;background:${ST[k][1]}"></i><b>${n}</b></div>`; }).join("")}</div>
      <button class="cardlink" id="cfilter" style="border:0">Faqat ${esc(b.name)}ni ko'rsatish</button>
      <a class="cardlink" href="garage.html#${esc(b.branchId)}" style="background:#1d4656;margin-left:6px">3D garaj</a>`;
    }
    $("cbody").innerHTML = h; $("card").hidden = false;
    const f = $("cfilter"); if (f) f.onclick = () => { fBr = sel.id; chips(); stats(); };
  }

  /* ---------- ishga tushirish ---------- */
  async function start() {
    if (typeof L === "undefined") { $("loading").textContent = "Xarita kutubxonasi yuklanmadi. Sahifani qayta oching."; return; }
    F = NC.fleet || await new Promise((res, rej) => {
      document.addEventListener("nc-fleet", () => res(NC.fleet), { once: true });
      setTimeout(() => rej(new Error("fleet-client moduli yuklanmadi")), 8000);
    });
    let branches;
    try { branches = (await getJSON("data/branches.demo.json")).branches; } catch (e) { branches = FALLBACK_BRANCHES; }
    env = SOURCE === "demo" ? NC.makeDemoFleet(branches) : { schemaVersion: F.SCHEMA_VERSION, mode: "demo", generatedAt: new Date().toISOString(), branches, vehicles: [], staff: [] };

    map = L.map("map", { center: [41.31, 69.27], zoom: 12, minZoom: 10, maxZoom: 18, zoomControl: false, preferCanvas: true,
      maxBounds: [[41.05, 68.95], [41.55, 69.6]], attributionControl: true });
    map.attributionControl.setPrefix(false);
    L.control.zoom({ position: "topright", zoomInTitle: "Yaqinlashtirish", zoomOutTitle: "Uzoqlashtirish" }).addTo(map);
    const V = NC.visual;
    const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
    const TILE_OPT = { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' };
    map.fitBounds(L.latLngBounds(branches.map(b => [b.location.lat, b.location.lon])).pad(.25));
    let tiles = null, ok = 0, bad = 0, fell = false, fbTimer = null;
    const quality = V ? V.mountMapQuality(document.querySelector(".mapwrap"), { source: "OpenStreetMap", onRetry: () => addTiles() }) : null;
    const fallback = () => {
      if (fell || ok) return; fell = true;
      if (tiles) map.removeLayer(tiles);
      roadOn = true; roadDirty = true;
      if (quality) quality.useFallback(); else banner("Xarita plitkalari yuklanmadi — OSM ko'cha chizmasi rejimi");
    };
    function addTiles() { // birinchi yuklash va "Qayta urinish"
      if (tiles) map.removeLayer(tiles);
      ok = 0; bad = 0; fell = false; roadOn = false; roadDirty = true; clearTimeout(fbTimer);
      tiles = L.tileLayer(TILE_URL, TILE_OPT).addTo(map);
      tiles.on("tileload", () => { ok++; quality && quality.tileLoaded(); });
      tiles.on("tileerror", () => { quality && quality.tileFailed(); if (++bad >= 6) fallback(); });
      fbTimer = setTimeout(fallback, 7000);
    }
    addTiles();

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

    if (SOURCE === "demo") {
      sim = new NC.Simulator(env, roads && roads.graph);
      $("loading").hidden = true;
    } else {
      // PR #6 shaklidagi sintetik backend: harakat interpolyatsiya qilinmaydi, faqat kelgan nuqtalar ko'rsatiladi
      new F.FleetClient({
        load: F.mockBackendLoader({ branches, scenario: Q.get("scenario") || "ok", count: 60 }),
        intervalMs: 10000, timeoutMs: 5000,
        onUpdate: u => {
          clientState = u;
          // ruxsat bekor qilinsa yoki rejim o'zgarsa klient ma'lumotni tozalaydi — ekranda ham eski holat qolmasin
          env = u.envelope || { ...env, vehicles: [] };
          if (!u.envelope && sel && sel.type === "car") sel = null;
          if (u.state !== "loading") $("loading").hidden = true;
          stateUI(); stats(); if (sel) renderCard();
        }
      }).start();
    }

    /* boshqaruv */
    $("stats").addEventListener("click", e => { const b = e.target.closest(".st"); if (!b) return; const s = b.dataset.s || null; fSt = fSt === s ? null : s; stats(); });
    $("chips").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; fBr = b.dataset.b; chips(); stats(); });
    $("speed").addEventListener("click", e => { const b = e.target.closest("button"); if (!b || !sim) return; sim.speedUp = +b.dataset.x; [...$("speed").children].forEach(x => x.setAttribute("aria-pressed", x === b)); });
    if (!sim) {
      $("speed").hidden = true;
      $("sub").innerHTML = '<span class="demo">DEMO</span> Mock backend (PR #6 shakli): sintetik snapshotlar har 10 s; nuqtalar orasida harakat chizilmaydi.';
    }
    $("cx").onclick = () => { sel = null; renderCard(); };
    addEventListener("keydown", e => { if (e.key === "Escape" && sel) { sel = null; renderCard(); } });
    const tick = () => { $("clock").textContent = new Date().toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" }); };
    tick(); setInterval(tick, 10000);
    setInterval(() => { stats(); stateUI(); if (sel) renderCard(); }, reduce ? 5000 : 1500);
    chips(); stats(); stateUI();

    /* sikl */
    let last = performance.now();
    if (reduce || !sim) {
      if (sim) { sim.step(0, new Date(), 400); setInterval(() => { sim.step(5, new Date(), 400); }, 5000); }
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
    // Ichki boshqaruv (web/jarvis.html shu sahifani iframe'da ochadi)
    NC.control = {
      get env() { return env; },
      show({ branchId = "all", status = null } = {}) {
        fBr = branchId; fSt = status; sel = null; chips(); stats(); renderCard();
        const b = env.branches.find(x => x.branchId === branchId);
        if (b) map.setView([b.location.lat, b.location.lon], 13, { animate: !reduce });
        else map.fitBounds(L.latLngBounds(env.branches.map(x => [x.location.lat, x.location.lon])).pad(.25), { animate: !reduce });
      },
      select(vehicleId) {
        const v = env.vehicles.find(x => x.vehicleId === vehicleId); if (!v) return false;
        fBr = "all"; fSt = null; sel = { type: "car", id: vehicleId }; chips(); stats(); renderCard();
        if (v.position) map.setView([v.position.lat, v.position.lon], 15, { animate: !reduce });
        return true;
      }
    };
    NC._debug = { get env() { return env; }, sim, map, get roads() { return roads; }, get client() { return clientState; } };
  }
  start().catch(e => { $("loading").textContent = "Xatolik: " + e.message; console.error(e); });
})(window.NC = window.NC || {});
