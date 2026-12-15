/* DEMO avtopark generatori — data contract taklifi shaklida (docs/plans/data-contract-proposal.md).
   Vaqtinchalik: Issue #1 (ChatGPT) demo modulini tayyorlagach, shu fayl o'rniga o'sha ishlatiladi.
   Hamma qiymat SINTETIK: raqam, haydovchi, kassa — haqiqiy emas. */
(function (NC) {
  "use strict";
  let seed = 20261213;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)];

  const MODELS = ["BYD Chazor", "BYD Yuan Up", "BYD Song", "GAC Aion", "Geely", "Hongqi EQM5", "Leapmotor"];
  const COMPANIES = ["co-a", "co-a", "co-a", "co-b", "co-c"];
  const PLAN = { salar: 80, olmazor: 85, sergili: 28 };

  function statusDraw() {
    const r = rnd();
    return r < .42 ? "line_order" : r < .64 ? "line_free" : r < .74 ? "charging" : r < .84 ? "repair" : r < .95 ? "rest" : r < .98 ? "impound" : "accident";
  }

  NC.makeDemoFleet = function (branches) {
    const now = new Date();
    const iso = d => NC.isoLocal(d);
    const vehicles = [];
    let n = 0;
    branches.forEach(b => {
      for (let i = 0; i < (PLAN[b.branchId] || 20); i++) {
        n++;
        const status = statusDraw();
        const onLine = status === "line_order" || status === "line_free";
        const kassa = onLine || status === "charging" ? Math.round(150 + rnd() * 650) * 1000 : 0;
        const id = String(n).padStart(3, "0");
        const g = b.shiftGroups[Math.floor(rnd() * b.shiftGroups.length)];
        vehicles.push({
          vehicleId: "demo-" + id,
          label: "DEMO-" + id,
          model: pick(MODELS),
          companyId: pick(COMPANIES), // ichki kod, nomi backend konfiguratsiyasida
          branchId: b.branchId,
          shiftGroupId: g.groupId,
          tariff: rnd() < .15 ? "premier" : "comfort_plus",
          status,
          statusSource: "demo",
          statusTs: iso(now),
          position: {
            // hovlidagilar filial yonida; liniyadagilar filialdan 0–6 km radiusda boshlaydi
            lat: b.location.lat + (onLine ? (rnd() - .5) * .09 : (rnd() - .5) * .0012),
            lon: b.location.lon + (onLine ? (rnd() - .5) * .11 : (rnd() - .5) * .0016),
            headingDeg: Math.round(rnd() * 360), speedKmh: 0, accuracyM: null
          },
          telemetrySource: "demo",
          telemetryTs: iso(now),
          shift: {
            shiftId: "demo-shift-" + id,
            driverRef: "demo-driver-" + id,
            driverDisplay: null, // #7 qoidasi: public demoda FIO yo'q
            kassaUzs: kassa,
            orders: Math.floor(kassa / 38000),
            lastOrderTs: onLine ? iso(new Date(now - rnd() * 40 * 60000)) : null
          },
          flags: []
        });
      }
    });
    return { schemaVersion: "1.0-draft", mode: "demo", generatedAt: iso(now), branches, vehicles, staff: [] };
  };

  NC.isoLocal = function (d) {
    const t = new Date(d.getTime() + 5 * 3600000).toISOString().slice(0, 19);
    return t + "+05:00";
  };
})(window.NC = window.NC || {});
