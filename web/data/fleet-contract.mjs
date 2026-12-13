// Shared draft contract for #1 / #2 / #3 / #4 / #5. No network calls.
export const SCHEMA_VERSION = "1.0-draft";
export const STATUSES = Object.freeze([
  "line_free", "line_order", "charging", "repair", "rest",
  "impound", "accident", "offline", "unknown"
]);
export const LEGACY_STATUS = Object.freeze({
  job: "line_order", on: "line_free", chg: "charging",
  rep: "repair", dam: "rest", jar: "impound"
});
export const DEMO_LABEL = "DEMO · SINOV MA’LUMOTLARI";
const SOURCES = ["demo", "yandex", "gps", "taxi_park_os", "live_control", "kassa", "doska", "manual"];
const allowed = (s, values) => values.includes(s);

export function epoch(value) {
  if (typeof value !== "string" || !/(Z|[+-]\d\d:\d\d)$/.test(value)) return null;
  const n = Date.parse(value);
  return Number.isFinite(n) ? n : null;
}

export function telemetryFreshness(telemetryTs, now = new Date().toISOString(), policy = {}) {
  const { freshMs = 180000, staleMs = 900000 } = policy;
  if (!(freshMs > 0 && staleMs > freshMs)) throw Error("Invalid freshness policy");
  const time = epoch(telemetryTs), timeNow = epoch(now);
  if (time === null || timeNow === null || time > timeNow) return "offline";
  const age = timeNow - time;
  return age <= freshMs ? "fresh" : age <= staleMs ? "stale" : "offline";
}

const isNumber = n => typeof n === "number" && Number.isFinite(n);
const finiteRange = (n, min, max) => isNumber(n) && n >= min && n <= max;
const optionalRange = (n, min, max) => n === null || finiteRange(n, min, max);
const present = (s) => typeof s === "string" && s.length > 0;
const optionalTime = s => s === null || epoch(s) !== null;
const optionalInteger = n => n === null || (Number.isSafeInteger(n) && n >= 0);
function check(condition, message) {
  if (!condition) throw Error(message);
}

// Validates the shared shape; this DOES NOT authenticate live data.
// A future approved backend is responsible for auth, scope and provenance.
export function validateFleet(fleet) {
  check(fleet && fleet.schemaVersion === SCHEMA_VERSION, "schemaVersion mismatch");
  check(allowed(fleet.mode, ["demo", "live"]), "invalid mode");
  check(epoch(fleet.generatedAt) !== null, "generatedAt must include timezone");
  for (const key of ["branches", "vehicles", "staff"]) check(Array.isArray(fleet[key]), key + " must be array");
  const branchIds = new Set();
  for (const b of fleet.branches) {
    check(present(b.branchId) && !branchIds.has(b.branchId), "duplicate/invalid branch");
    check(present(b.name), "branch name required");
    branchIds.add(b.branchId);
    if (b.location !== null) {
      check(b.location && finiteRange(b.location.lat, -90, 90) && finiteRange(b.location.lon, -180, 180) &&
        typeof b.location.verified === "boolean", "branch location invalid");
    }
  }
  const vehicleIds = new Set();
  for (const v of fleet.vehicles) {
    check(present(v.vehicleId) && !vehicleIds.has(v.vehicleId), "duplicate/invalid vehicle ID");
    vehicleIds.add(v.vehicleId);
    check(branchIds.has(v.branchId), "unknown vehicle branch");
    check(allowed(v.status, STATUSES), "invalid vehicle status");
    check(allowed(v.statusSource, SOURCES) && allowed(v.telemetrySource, SOURCES), "unknown source");
    check(optionalTime(v.statusTs) && optionalTime(v.telemetryTs), "invalid event timestamps");
    check(Array.isArray(v.flags), "flags must be array");
    if (v.position !== null) {
      const p = v.position;
      check(p && finiteRange(p.lat,-90,90) && finiteRange(p.lon,-180,180) &&
        optionalRange(p.headingDeg,0,359.999999) && optionalRange(p.speedKmh,0,400) &&
        (p.accuracyM === null || (isNumber(p.accuracyM) && p.accuracyM >= 0)), "invalid position");
      check(epoch(v.telemetryTs) !== null, "position requires telemetry timestamp");
    }
    if (v.shift !== null) {
      check(v.shift && optionalInteger(v.shift.kassaUzs) && optionalInteger(v.shift.orders) &&
        optionalTime(v.shift.lastOrderTs), "invalid shift metrics");
    }
    if (fleet.mode === "demo") {
      check(/^demo-[a-z0-9-]+$/i.test(v.vehicleId) &&
        typeof v.label === "string" && v.label.toLowerCase() === v.vehicleId.toLowerCase() &&
        (v.shift === null || (v.shift.driverDisplay === null &&
          (v.shift.driverRef === null || /^demo-[a-z0-9-]+$/i.test(v.shift.driverRef)))), "demo must be synthetic");
    } else {
      check(!v.vehicleId.startsWith("demo-") && v.statusSource !== "demo" && v.telemetrySource !== "demo", "live/demo mixing not allowed");
    }
  }
  const staffIds = new Set();
  for (const s of fleet.staff) {
    check(present(s.staffId) && !staffIds.has(s.staffId) && branchIds.has(s.branchId), "invalid staff");
    staffIds.add(s.staffId);
    if (fleet.mode === "demo") check(s.staffId.startsWith("demo-") && s.display?.startsWith("DEMO "), "demo staff must be synthetic");
  }
  return fleet;
}

export function mapVehicle(vehicle, mode, now, policy) {
  const freshness = telemetryFreshness(vehicle.telemetryTs, now, policy);
  return {
    vehicleId: vehicle.vehicleId, branchId: vehicle.branchId, label: vehicle.label,
    status: vehicle.status, position: vehicle.position,
    telemetryTs: vehicle.telemetryTs, telemetrySource: vehicle.telemetrySource,
    source: mode, freshness,
    // Last position may be displayed as historical; never continue animating stale/offline.
    canAnimate: mode === "demo" && vehicle.telemetrySource === "demo" && freshness === "fresh" && vehicle.position !== null &&
      ["line_order","line_free"].includes(vehicle.status)
  };
}

// Null stays null; if any selected vehicle lacks a metric the total is incomplete.
export function summarizeShift(vehicles) {
  const sum = key => {
    const values = vehicles.map(v => v.shift?.[key] ?? null);
    return { value: values.length && values.every(optionalInteger) && values.every(v => v !== null)
      ? values.reduce((a,b) => a+b,0) : null, known: values.filter(v => v !== null).length, total: values.length };
  };
  return { kassaUzs: sum("kassaUzs"), orders: sum("orders") };
}
