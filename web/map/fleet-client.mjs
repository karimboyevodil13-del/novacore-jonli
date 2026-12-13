// Frontend fleet client (Issue #4, Claude). No network calls of its own except through an injected loader.
// Aligns PR #6 provider snapshots (backend 0.1-draft) with the shared envelope of PR #7 (1.0-draft).
// When #7 merges, STATUSES / LEGACY_STATUS / epoch should be imported from web/data/fleet-contract.mjs.

export const SCHEMA_VERSION = "1.0-draft";
export const STATUSES = Object.freeze(["line_free", "line_order", "charging", "repair", "rest", "impound", "accident", "offline", "unknown"]);
export const LEGACY_STATUS = Object.freeze({ job: "line_order", on: "line_free", chg: "charging", rep: "repair", dam: "rest", jar: "impound" });
export const ROAD = Object.freeze(["line_free", "line_order"]);
export const YARD = Object.freeze(["repair", "rest", "impound", "accident"]);

// Who is trusted for which kind of status (park rule: yard statuses come from kassa/doska, road statuses from Yandex).
const YARD_AUTHORITY = ["kassa", "doska", "taxi_park_os", "manual"];
const ROAD_AUTHORITY = ["yandex", "live_control", "gps"];
const POSITION_AUTHORITY = ["gps", "yandex", "live_control"];

// Freshness depends on how often a source can update. LIVE CONTROL syncs about every 15 min,
// so a single 3-minute rule would mark every LIVE CONTROL record stale. Provisional, not SLAs.
export const FRESHNESS_POLICY = Object.freeze({
  gps: { freshMs: 60e3, staleMs: 5 * 60e3 },
  yandex: { freshMs: 3 * 60e3, staleMs: 15 * 60e3 },
  live_control: { freshMs: 20 * 60e3, staleMs: 45 * 60e3 },
  demo: { freshMs: 3 * 60e3, staleMs: 15 * 60e3 },
  default: { freshMs: 3 * 60e3, staleMs: 15 * 60e3 }
});

export function epoch(value) {
  if (typeof value !== "string" || !/(Z|[+-]\d\d:\d\d)$/.test(value)) return null;
  const n = Date.parse(value);
  return Number.isFinite(n) ? n : null;
}

export function freshness(ts, source, now) {
  const p = FRESHNESS_POLICY[source] || FRESHNESS_POLICY.default;
  const t = epoch(ts), n = typeof now === "number" ? now : epoch(now);
  if (t === null || n === null || t > n + 5000) return "offline"; // 5 s clock-skew tolerance
  const age = n - t;
  return age <= p.freshMs ? "fresh" : age <= p.staleMs ? "stale" : "offline";
}

export function canonicalStatus(s) {
  if (STATUSES.includes(s)) return s;
  return LEGACY_STATUS[s] || "unknown";
}

export function canAnimate(v, mode, now) {
  return mode === "demo" && v.position !== null && ROAD.includes(v.status) &&
    freshness(v.telemetryTs, v.telemetrySource, now) === "fresh";
}

const int = x => (Number.isSafeInteger(x) && x >= 0 ? x : null);
const normShift = x => ({ shiftId: x.shiftId ?? null, driverRef: x.driverRef ?? null, driverDisplay: x.driverDisplay ?? null,
  start: x.start ?? null, end: x.end ?? null, kassaUzs: int(x.kassaUzs), orders: int(x.orders), lastOrderTs: epoch(x.lastOrderTs) !== null ? x.lastOrderTs : null });
const latest = list => list.reduce((a, b) => (epoch(b.ts) > epoch(a.ts) ? b : a));

/**
 * Merge PR #6 provider snapshots into one shared envelope.
 * - An offline snapshot never deletes vehicles: their previous record (with original timestamps) is kept.
 * - Mixing demo and live snapshots is rejected.
 * - Unknown branches are dropped and counted, never guessed.
 */
export function normalizeSnapshots(snapshots, { branches, previous = null, now, yardPrecedence = "always" }) {
  // yardPrecedence: "always" — direktor qoidasi (25.11.2026, doska): hovli holati kassa/doskadan, Yandex'dan ustun.
  //                 "newer"  — hovli holati faqat yo'ldagi signaldan yangiroq bo'lsa ustun (qoida qayta ko'rib chiqilsa).
  if (!Array.isArray(snapshots) || !snapshots.length) throw Error("no snapshots");
  const modes = new Set(snapshots.map(s => s.mode));
  if (modes.size !== 1 || !["demo", "live"].includes([...modes][0])) throw Error("mode mixing or invalid mode");
  const mode = [...modes][0];
  if (previous && previous.mode !== mode) throw Error("mode changed: refusing to mix with previous envelope");
  const branchIds = new Set(branches.map(b => b.branchId));
  const prevById = new Map((previous?.vehicles || []).map(v => [v.vehicleId, v]));
  const cand = new Map();
  const sources = [];
  let rejected = 0;

  for (const s of snapshots) {
    sources.push({ source: s.source, freshness: s.freshness, errorCode: s.errorCode ?? null, observedAt: s.observedAt ?? null });
    if (s.freshness === "offline" || !Array.isArray(s.vehicles)) continue;
    for (const v of s.vehicles) {
      if (!v || typeof v.vehicleId !== "string" || !branchIds.has(v.branchId) || epoch(v.observedAt) === null) { rejected++; continue; }
      if (mode === "demo" && !v.vehicleId.startsWith("demo-")) { rejected++; continue; }
      const list = cand.get(v.vehicleId) || cand.set(v.vehicleId, []).get(v.vehicleId);
      list.push({ source: s.source, ts: v.observedAt, status: canonicalStatus(v.status), branchId: v.branchId,
        position: v.position ?? null, shift: v.shift ?? null, label: v.label ?? null });
    }
  }

  const vehicles = [];
  const ids = new Set([...prevById.keys(), ...cand.keys()]);
  for (const id of ids) {
    const prev = prevById.get(id) || null, list = cand.get(id);
    if (!list) { vehicles.push(prev); continue; } // only known from before: keep as-is, it will age into stale/offline
    const yard = list.filter(c => YARD_AUTHORITY.includes(c.source) && YARD.includes(c.status));
    const road = list.filter(c => ROAD_AUTHORITY.includes(c.source) && c.status !== "unknown");
    const y = yard.length ? latest(yard) : null, r = road.length ? latest(road) : null;
    const yardWins = y && (!r || yardPrecedence === "always" || epoch(y.ts) >= epoch(r.ts));
    const chosen = yardWins ? y : r || latest(list);
    const pos = list.filter(c => c.position && POSITION_AUTHORITY.includes(c.source));
    const p = pos.length ? latest(pos) : null;
    const sh = list.filter(c => c.shift);
    vehicles.push({
      vehicleId: id,
      label: chosen.label || prev?.label || id,
      branchId: chosen.branchId,
      model: prev?.model ?? null,
      companyId: prev?.companyId ?? null,
      status: chosen.status,
      statusSource: chosen.source,
      statusTs: chosen.ts,
      position: p ? { lat: p.position.lat, lon: p.position.lon, headingDeg: p.position.headingDeg ?? null, speedKmh: p.position.speedKmh ?? null, accuracyM: p.position.accuracyM ?? null } : prev?.position ?? null,
      telemetrySource: p ? p.source : prev?.telemetrySource ?? chosen.source,
      telemetryTs: p ? p.ts : prev?.telemetryTs ?? null,
      shift: sh.length ? normShift(latest(sh).shift) : prev?.shift ?? null,
      flags: []
    });
  }
  const nowIso = typeof now === "string" ? now : new Date(now).toISOString();
  return { envelope: { schemaVersion: SCHEMA_VERSION, mode, generatedAt: nowIso, branches, vehicles, staff: previous?.staff || [] }, sources, rejected };
}

/** Ingress check for a shared envelope (shape only, NOT authorization). Replace with #7 validateFleet after merge. */
export function checkEnvelope(env) {
  const bad = m => { throw Object.assign(Error("invalid envelope: " + m), { code: "INVALID_PAYLOAD" }); };
  if (!env || env.schemaVersion !== SCHEMA_VERSION) bad("schemaVersion");
  if (!["demo", "live"].includes(env.mode)) bad("mode");
  if (!Array.isArray(env.vehicles) || !Array.isArray(env.branches)) bad("arrays");
  const ids = new Set();
  for (const v of env.vehicles) {
    if (!v || typeof v.vehicleId !== "string" || ids.has(v.vehicleId)) bad("vehicleId");
    ids.add(v.vehicleId);
    if (!STATUSES.includes(v.status)) bad("status");
    if (env.mode === "demo" && !/^demo-[a-z0-9-]+$/i.test(v.vehicleId)) bad("demo must be synthetic");
    if (env.mode === "live" && (v.vehicleId.startsWith("demo-") || v.statusSource === "demo" || v.telemetrySource === "demo")) bad("live/demo mixing");
    if (v.position != null && (!(Math.abs(v.position.lat) <= 90) || !(Math.abs(v.position.lon) <= 180) || epoch(v.telemetryTs) === null)) bad("position");
  }
  return env;
}

/** Null-aware summary. A missing value makes the total "incomplete" (value null), never zero. */
export function summarize(vehicles, now) {
  const byStatus = Object.fromEntries(STATUSES.map(s => [s, 0]));
  const byFreshness = { fresh: 0, stale: 0, offline: 0, noTelemetry: 0 };
  for (const v of vehicles) {
    byStatus[v.status] = (byStatus[v.status] || 0) + 1;
    if (v.telemetryTs == null) byFreshness.noTelemetry++; // joylashuv umuman kelmagan — "offline" bilan aralashtirilmaydi
    else byFreshness[freshness(v.telemetryTs, v.telemetrySource, now)]++;
  }
  const sum = key => {
    const vals = vehicles.map(v => v.shift?.[key] ?? null);
    const known = vals.filter(x => Number.isSafeInteger(x) && x >= 0);
    return { value: vals.length && known.length === vals.length ? known.reduce((a, b) => a + b, 0) : null, known: known.length, total: vals.length };
  };
  return { total: vehicles.length, byStatus, byFreshness, kassaUzs: sum("kassaUzs"), orders: sum("orders") };
}

/** Polling client: loading → ready/empty; failures → offline (last known kept) or error;
 *  401/403 → unauthorized: last data PURGED, polling stops; mode change → data purged, never mixed.
 *  Each request gets an AbortSignal; a timed-out or stopped request can never update the UI (generation guard). */
export class FleetClient {
  constructor({ load, onUpdate, intervalMs = 15000, timeoutMs = 8000, maxBackoffMs = 120000,
    now = () => Date.now(), schedule = (f, ms) => setTimeout(f, ms), cancel = t => clearTimeout(t), random = Math.random }) {
    Object.assign(this, { load, onUpdate, intervalMs, timeoutMs, maxBackoffMs, now, schedule, cancel, random });
    this.state = "idle"; this.failures = 0; this.last = null; this.lastSuccessAt = null; this.timer = null; this.running = false;
    this.gen = 0; this.ctrl = null;
  }
  start() { if (this.running) return; this.running = true; this.gen++; this.emit("loading"); this.tick(); }
  stop() {
    this.running = false; this.gen++;
    if (this.timer) this.cancel(this.timer); this.timer = null;
    if (this.ctrl) this.ctrl.abort(); this.ctrl = null;
  }
  purge() { this.last = null; this.lastSuccessAt = null; }
  emit(state, error = null) {
    this.state = state;
    this.onUpdate?.({ state, envelope: this.last, failures: this.failures, lastSuccessAt: this.lastSuccessAt, error });
  }
  next(ms) { if (this.running) this.timer = this.schedule(() => this.tick(), ms); }
  async tick() {
    const gen = this.gen, ctrl = typeof AbortController === "function" ? new AbortController() : null;
    this.ctrl = ctrl;
    let to;
    try {
      const env = await Promise.race([
        this.load(this.last, { signal: ctrl?.signal }),
        new Promise((_, rej) => { to = this.schedule(() => { ctrl?.abort(); rej(Object.assign(Error("timeout"), { code: "TIMEOUT" })); }, this.timeoutMs); })
      ]);
      this.cancel(to);
      if (gen !== this.gen || !this.running) return; // eskirgan javob — e'tiborsiz
      if (this.last && env.mode !== this.last.mode) {
        this.purge(); this.failures++;
        this.emit("error", "MODE_MIXING");
        this.next(this.intervalMs);
        return;
      }
      this.last = env; this.failures = 0; this.lastSuccessAt = this.now();
      this.emit(env.vehicles.length ? "ready" : "empty");
      this.next(this.intervalMs);
    } catch (e) {
      this.cancel(to);
      if (gen !== this.gen || !this.running) return;
      const status = e.status ?? null, code = e.code || (status ? "HTTP_" + status : "SOURCE_UNAVAILABLE");
      if (status === 401 || status === 403) { this.purge(); this.emit("unauthorized", "AUTH_FAILED"); this.stop(); return; }
      this.failures++;
      this.emit(this.last ? "offline" : "error", code);
      const base = e.retryAfterMs ?? Math.min(this.maxBackoffMs, this.intervalMs * 2 ** this.failures);
      this.next(Math.round(base * (0.8 + this.random() * 0.4)));
    }
  }
}

/** Loader for a future authenticated same-origin endpoint. Accepts the shared envelope or PR #6 snapshots. */
export function httpLoader(url, { branches, fetchImpl = fetch }) {
  return async (previous, { signal } = {}) => {
    const r = await fetchImpl(url, { credentials: "same-origin", headers: { Accept: "application/json" }, signal });
    if (!r.ok) {
      const ra = Number(r.headers?.get?.("Retry-After"));
      throw Object.assign(Error("HTTP " + r.status), { status: r.status, retryAfterMs: Number.isFinite(ra) && ra > 0 ? ra * 1000 : undefined });
    }
    const body = await r.json();
    const now = new Date().toISOString();
    if (body && body.schemaVersion === SCHEMA_VERSION && Array.isArray(body.vehicles)) return checkEnvelope(body);
    const snaps = Array.isArray(body) ? body : Array.isArray(body?.snapshots) ? body.snapshots : [body];
    return checkEnvelope(normalizeSnapshots(snaps, { branches, previous, now }).envelope);
  };
}

/** Synthetic PR #6-shaped snapshots for UI testing of fresh/stale/offline. Never real data. */
export function mockBackendLoader({ branches, scenario = "ok", count = 24, seed = 11 }) {
  let calls = 0;
  return async previous => {
    calls++;
    let s = seed + calls;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const nowMs = Date.now();
    const age = scenario === "stale" ? 3 * 60e3 : 0; // GPS uchun 1–5 daq = eskirgan
    if (scenario === "offline" || (scenario === "flaky" && calls % 3 === 0)) throw Object.assign(Error("mock offline"), { code: "SOURCE_UNAVAILABLE" });
    if (scenario === "unauthorized") throw Object.assign(Error("mock 401"), { status: 401 });
    const iso = ms => new Date(ms).toISOString();
    const legacy = ["job", "on", "chg", "rep", "dam", "jar"];
    const yandex = [], gps = [], park = [];
    for (let i = 1; i <= count; i++) {
      const id = "demo-" + String(i).padStart(3, "0"), b = branches[i % branches.length];
      const st = legacy[Math.floor(rnd() * legacy.length)];
      const t = nowMs - age - Math.floor(rnd() * 20e3);
      yandex.push({ vehicleId: id, branchId: b.branchId, status: st, observedAt: iso(t), freshness: "fresh",
        shift: { kassaUzs: i % 7 === 0 ? null : Math.round(200 + rnd() * 500) * 1000, orders: i % 7 === 0 ? null : Math.floor(rnd() * 20) } });
      if (["job", "on"].includes(st)) gps.push({ vehicleId: id, branchId: b.branchId, status: "unknown", observedAt: iso(t),
        freshness: "fresh", position: { lat: b.location.lat + (rnd() - .5) * .06, lon: b.location.lon + (rnd() - .5) * .08, headingDeg: Math.floor(rnd() * 360), speedKmh: Math.floor(rnd() * 50) } });
      if (i % 5 === 0) park.push({ vehicleId: id, branchId: b.branchId, status: "rep", observedAt: iso(t), freshness: "fresh" });
    }
    const snap = (source, vehicles) => ({ schemaVersion: "0.1-draft", mode: "demo", source, freshness: "fresh",
      observedAt: iso(nowMs - age), receivedAt: iso(nowMs), vehicles, errorCode: null });
    return normalizeSnapshots([snap("yandex", yandex), snap("gps", gps), snap("taxi_park_os", park)],
      { branches, previous, now: iso(nowMs) }).envelope;
  };
}
