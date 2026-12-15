import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSnapshots, summarize, freshness, canAnimate, canonicalStatus, FleetClient, httpLoader, mockBackendLoader } from "./fleet-client.mjs";

const NOW = "2026-01-01T00:00:00Z";
const ago = s => new Date(Date.parse(NOW) - s * 1000).toISOString();
const branches = [
  { branchId: "salar", name: "Salar", location: { lat: 41.37, lon: 69.34, verified: true } },
  { branchId: "olmazor", name: "Olmazor", location: { lat: 41.35, lon: 69.23, verified: true } }
];
const snap = (source, vehicles, extra = {}) => ({ schemaVersion: "0.1-draft", mode: "demo", source, freshness: "fresh", observedAt: NOW, receivedAt: NOW, vehicles, errorCode: null, ...extra });
const v = (id, status, extra = {}) => ({ vehicleId: id, branchId: "salar", status, observedAt: NOW, freshness: "fresh", ...extra });

test("PR #6 legacy statuses become canonical", () => {
  assert.equal(canonicalStatus("job"), "line_order");
  assert.equal(canonicalStatus("jar"), "impound");
  assert.equal(canonicalStatus("line_free"), "line_free");
  assert.equal(canonicalStatus("weird"), "unknown");
  const { envelope } = normalizeSnapshots([snap("yandex", [v("demo-1", "job")])], { branches, now: NOW });
  assert.equal(envelope.schemaVersion, "1.0-draft");
  assert.equal(envelope.vehicles[0].status, "line_order");
  assert.equal(envelope.vehicles[0].statusSource, "yandex");
  assert.equal(envelope.vehicles[0].position, null, "no position is invented");
  assert.equal(envelope.vehicles[0].telemetryTs, null);
});

test("yard status from park system wins over Yandex road status", () => {
  const { envelope } = normalizeSnapshots([
    snap("yandex", [v("demo-1", "job")]),
    snap("taxi_park_os", [v("demo-1", "rep", { observedAt: ago(600) })])
  ], { branches, now: NOW });
  assert.equal(envelope.vehicles[0].status, "repair");
  assert.equal(envelope.vehicles[0].statusSource, "taxi_park_os");
  assert.equal(envelope.vehicles[0].statusTs, ago(600), "original event time is kept");
});

test("position only from GPS/Yandex with its own timestamp", () => {
  const { envelope } = normalizeSnapshots([
    snap("yandex", [v("demo-1", "on")]),
    snap("gps", [v("demo-1", "unknown", { observedAt: ago(30), position: { lat: 41.3, lon: 69.3, headingDeg: 90, speedKmh: 40 } })])
  ], { branches, now: NOW });
  const x = envelope.vehicles[0];
  assert.equal(x.status, "line_free");
  assert.equal(x.telemetrySource, "gps");
  assert.equal(x.telemetryTs, ago(30));
  assert.equal(x.position.accuracyM, null);
});

test("offline snapshot keeps previous vehicles with original timestamps", () => {
  const first = normalizeSnapshots([snap("gps", [v("demo-1", "on", { observedAt: ago(10), position: { lat: 41.3, lon: 69.3 } })])], { branches, now: NOW }).envelope;
  const later = new Date(Date.parse(NOW) + 600e3).toISOString();
  const { envelope, sources } = normalizeSnapshots([snap("gps", [], { freshness: "offline", observedAt: null, errorCode: "SOURCE_UNAVAILABLE" })], { branches, previous: first, now: later });
  assert.equal(envelope.vehicles.length, 1, "offline is not zero vehicles");
  assert.equal(envelope.vehicles[0].telemetryTs, ago(10));
  assert.equal(freshness(envelope.vehicles[0].telemetryTs, "gps", later), "offline");
  assert.equal(sources[0].errorCode, "SOURCE_UNAVAILABLE");
});

test("demo/live mixing, unknown branch and non-demo IDs are rejected", () => {
  assert.throws(() => normalizeSnapshots([snap("yandex", []), snap("gps", [], { mode: "live" })], { branches, now: NOW }), /mixing/);
  const r = normalizeSnapshots([snap("yandex", [v("demo-1", "job", { branchId: "nowhere" }), v("real-1", "job")])], { branches, now: NOW });
  assert.equal(r.envelope.vehicles.length, 0);
  assert.equal(r.rejected, 2);
});

test("freshness is source-specific (LIVE CONTROL syncs ~15 min)", () => {
  assert.equal(freshness(ago(10 * 60), "gps", NOW), "offline");
  assert.equal(freshness(ago(10 * 60), "yandex", NOW), "stale");
  assert.equal(freshness(ago(10 * 60), "live_control", NOW), "fresh");
  assert.equal(freshness(ago(-60), "gps", NOW), "offline", "future time is not trusted");
  assert.equal(freshness(null, "gps", NOW), "offline");
});

test("only fresh demo road vehicles animate", () => {
  const base = { status: "line_order", position: { lat: 1, lon: 1 }, telemetrySource: "demo", telemetryTs: NOW };
  assert.equal(canAnimate(base, "demo", NOW), true);
  assert.equal(canAnimate(base, "live", NOW), false);
  assert.equal(canAnimate({ ...base, telemetryTs: ago(400) }, "demo", NOW), false);
  assert.equal(canAnimate({ ...base, status: "repair" }, "demo", NOW), false);
});

test("KPI: missing value makes total incomplete, explicit zero stays zero", () => {
  const s = summarize([{ status: "line_order", telemetryTs: NOW, telemetrySource: "demo", shift: { kassaUzs: 0, orders: 0 } }], NOW);
  assert.equal(s.kassaUzs.value, 0);
  const t = summarize([{ status: "line_order", shift: { kassaUzs: 100, orders: 1 } }, { status: "rest", shift: null }], NOW);
  assert.equal(t.kassaUzs.value, null);
  assert.deepEqual([t.kassaUzs.known, t.kassaUzs.total], [1, 2]);
  assert.equal(t.byFreshness.noTelemetry, 2, "no telemetry is not counted as offline");
  assert.equal(summarize([], NOW).orders.value, null);
});

function fakeClock() {
  const q = []; let t = 0;
  return {
    now: () => t,
    schedule: (f, ms) => { const h = { f, at: t + ms }; q.push(h); return h; },
    cancel: h => { const i = q.indexOf(h); if (i >= 0) q.splice(i, 1); },
    pending: () => q.map(h => h.at - t).sort((a, b) => a - b),
    async advance(ms) { t += ms; for (const h of q.filter(h => h.at <= t)) { this.cancel(h); h.f(); } await new Promise(r => setImmediate(r)); }
  };
}

test("client: loading → ready, failure → offline with last known, backoff grows, recovers", async () => {
  const c = fakeClock(), states = [];
  let fail = false;
  const env = { schemaVersion: "1.0-draft", mode: "demo", vehicles: [{}], branches: [], staff: [] };
  const client = new FleetClient({ load: async () => { if (fail) throw Error("x"); return env; }, onUpdate: u => states.push(u.state),
    intervalMs: 1000, timeoutMs: 500, random: () => .5, ...c });
  client.start(); await new Promise(r => setImmediate(r));
  assert.deepEqual(states, ["loading", "ready"]);
  fail = true; await c.advance(1000);
  assert.equal(states.at(-1), "offline"); assert.equal(client.last, env);
  assert.equal(c.pending()[0], 2000, "backoff 2× interval");
  await c.advance(2000); assert.equal(c.pending()[0], 4000, "backoff 4× interval");
  fail = false; await c.advance(4000);
  assert.equal(states.at(-1), "ready"); assert.equal(client.failures, 0);
  client.stop();
});

test("client: first failure is error, 401 stops polling, empty list is 'empty'", async () => {
  const c = fakeClock(), states = [];
  const a = new FleetClient({ load: async () => { throw Error("down"); }, onUpdate: u => states.push(u.state), random: () => .5, ...c });
  a.start(); await new Promise(r => setImmediate(r)); a.stop();
  assert.equal(states.at(-1), "error");
  const b = new FleetClient({ load: async () => { throw Object.assign(Error("no"), { status: 401 }); }, onUpdate: u => states.push(u.state), ...c });
  b.start(); await new Promise(r => setImmediate(r));
  assert.equal(states.at(-1), "unauthorized"); assert.equal(b.running, false);
  const e = new FleetClient({ load: async () => ({ mode: "demo", vehicles: [] }), onUpdate: u => states.push(u.state), ...c });
  e.start(); await new Promise(r => setImmediate(r)); e.stop();
  assert.equal(states.at(-1), "empty");
});

test("client: timeout counts as failure", async () => {
  const c = fakeClock(), states = [];
  const client = new FleetClient({ load: () => new Promise(() => {}), onUpdate: u => states.push(u.state), timeoutMs: 100, random: () => .5, ...c });
  client.start(); await c.advance(100); client.stop();
  assert.equal(states.at(-1), "error");
});

test("httpLoader: honours Retry-After and normalizes PR #6 snapshots", async () => {
  const r429 = httpLoader("/api", { branches, fetchImpl: async () => ({ ok: false, status: 429, headers: { get: () => "30" } }) });
  await assert.rejects(r429(null), e => e.status === 429 && e.retryAfterMs === 30000);
  const ok = httpLoader("/api", { branches, fetchImpl: async () => ({ ok: true, json: async () => [snap("yandex", [v("demo-1", "chg")])] }) });
  const env = await ok(null);
  assert.equal(env.vehicles[0].status, "charging");
});

test("mock backend loader produces a valid demo envelope and scenarios", async () => {
  const env = await mockBackendLoader({ branches, count: 10 })(null);
  assert.equal(env.mode, "demo");
  assert.ok(env.vehicles.every(x => x.vehicleId.startsWith("demo-")));
  assert.ok(env.vehicles.some(x => x.status === "repair"), "park system yard status applied");
  const stale = await mockBackendLoader({ branches, scenario: "stale", count: 10 })(null);
  const withPos = stale.vehicles.filter(x => x.position);
  assert.ok(withPos.length && withPos.every(x => freshness(x.telemetryTs, x.telemetrySource, Date.now()) === "stale"));
  await assert.rejects(mockBackendLoader({ branches, scenario: "offline" })(null));
});

/* --- ChatGPT review fixes (PR #11) --- */
import { checkEnvelope } from "./fleet-client.mjs";

test("fix 1: 401/403 purges last authorized data", async () => {
  const c = fakeClock(), ups = [];
  let deny = false;
  const env = { schemaVersion: "1.0-draft", mode: "demo", vehicles: [{}], branches: [], staff: [] };
  const client = new FleetClient({ load: async () => { if (deny) throw Object.assign(Error("x"), { status: 403 }); return env; }, onUpdate: u => ups.push(u), intervalMs: 1000, random: () => .5, ...c });
  client.start(); await new Promise(r => setImmediate(r));
  deny = true; await c.advance(1000);
  const u = ups.at(-1);
  assert.equal(u.state, "unauthorized"); assert.equal(u.envelope, null); assert.equal(u.error, "AUTH_FAILED");
  assert.equal(client.last, null); assert.equal(c.pending().length, 0, "no further polling");
});

test("fix 2: timeout aborts the request; a late answer after stop/start is ignored", async () => {
  const c = fakeClock(), states = [];
  const signals = [], resolvers = [];
  const client = new FleetClient({ load: (_, o) => { signals.push(o.signal); return new Promise(r => { resolvers.push(r); }); },
    onUpdate: u => states.push(u.state), timeoutMs: 100, random: () => .5, ...c });
  client.start(); await c.advance(100);
  assert.equal(signals[0].aborted, true, "AbortController fired on timeout");
  client.stop(); client.start();
  assert.equal(signals.length, 2);
  const before = states.length;
  resolvers[0]({ mode: "demo", vehicles: [{}] }); await new Promise(r => setImmediate(r)); // first (timed-out) request answers late
  assert.equal(states.slice(before).includes("ready"), false, "stale in-flight result did not update UI");
  client.stop();
});

test("fix 3: yard precedence 'newer' lets a newer road signal win", () => {
  const snaps = [snap("yandex", [v("demo-1", "job")]), snap("taxi_park_os", [v("demo-1", "rep", { observedAt: ago(600) })])];
  assert.equal(normalizeSnapshots(snaps, { branches, now: NOW }).envelope.vehicles[0].status, "repair", "director rule: always");
  const n = normalizeSnapshots(snaps, { branches, now: NOW, yardPrecedence: "newer" }).envelope.vehicles[0];
  assert.equal(n.status, "line_order"); assert.equal(n.statusSource, "yandex");
  const newerYard = [snap("yandex", [v("demo-1", "job", { observedAt: ago(900) })]), snap("taxi_park_os", [v("demo-1", "rep", { observedAt: ago(60) })])];
  assert.equal(normalizeSnapshots(newerYard, { branches, now: NOW, yardPrecedence: "newer" }).envelope.vehicles[0].status, "repair");
});

test("fix 4: mode change purges data; ingress validation rejects bad envelopes", async () => {
  const c = fakeClock(), ups = [];
  let mode = "demo";
  const client = new FleetClient({ load: async () => ({ mode, vehicles: [{}] }), onUpdate: u => ups.push(u), intervalMs: 1000, random: () => .5, ...c });
  client.start(); await new Promise(r => setImmediate(r));
  mode = "live"; await c.advance(1000);
  assert.equal(ups.at(-1).state, "error"); assert.equal(ups.at(-1).error, "MODE_MIXING"); assert.equal(ups.at(-1).envelope, null);
  client.stop();
  const good = { schemaVersion: "1.0-draft", mode: "demo", branches: [], vehicles: [{ vehicleId: "demo-1", status: "line_free", position: null }] };
  assert.equal(checkEnvelope(good), good);
  assert.throws(() => checkEnvelope({ ...good, vehicles: [{ vehicleId: "real-1", status: "line_free" }] }), /synthetic/);
  assert.throws(() => checkEnvelope({ ...good, mode: "live", vehicles: [{ vehicleId: "demo-1", status: "line_free" }] }), /mixing/);
  assert.throws(() => checkEnvelope({ ...good, vehicles: [{ vehicleId: "demo-1", status: "job" }] }), /status/);
  assert.throws(() => checkEnvelope({ ...good, vehicles: [{ vehicleId: "demo-1", status: "line_free", position: { lat: 99, lon: 0 }, telemetryTs: NOW }] }), /position/);
});
