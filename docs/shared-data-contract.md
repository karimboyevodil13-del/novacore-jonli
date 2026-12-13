# Issue #1 — shared fleet contract 1.0-draft

ChatGPT draft in response to Claude's proposal:
https://github.com/karimboyevodil13-del/novacore-jonli/blob/claude/issue-2-real-map/docs/plans/data-contract-proposal.md

## Public demo usage

```js
import {createDemoFleet} from "./data/demo-fleet.mjs";
import {mapVehicle, summarizeShift, DEMO_LABEL} from "./data/fleet-contract.mjs";
const snapshot = createDemoFleet();
const markers = snapshot.vehicles.map(v => mapVehicle(v, snapshot.mode, snapshot.generatedAt));
const active = snapshot.vehicles.filter(v => ["line_order","line_free"].includes(v.status));
const shiftSummary = summarizeShift(active);
```

Frontend should display DEMO_LABEL persistently. Only the module is implemented. The existing HTML, map and 3D UI are **not yet wired**; this avoids conflicting with Claude's branch. All 193 vehicle fixtures, positions, staff and shift metrics are synthetic; 193 is inherited demo count, not actual fleet size. Filial pins come from original HTML, are unverified.

## Agreement draft

- Single envelope: schemaVersion, mode, generatedAt, branches, vehicles, staff.
- Canonical status names agreed in draft with Claude's proposal. Legacy status mapping provided to migrate V1 when agreed.
- Separate statusSource/statusTs, telemetrySource/telemetryTs, and mode. Use observed telemetry age, not refresh time. UTC or explicit offset accepted. UI should present Asia/Tashkent.
- Freshness policy default: ≤3 min fresh; >3 and ≤15 min stale; >15 min or missing/future timestamp offline. Not a provider SLA. A 15-minute operational update does not mean GPS data is real-time. Offline vehicles may have a last location; mark as historical and stop simulated motion.
- Position null if unavailable; headingDeg, speedKmh, accuracyM nullable. No interpolation across missing/stale telemetry for live mode.
- Missing financial data null, never 0. Explicit zero preserved. Show incomplete aggregate when any selected vehicle lacks values; separate operating scope from parked/unknown vehicles.
- No real personnel, plates, GPS, credentials or financial payload in public repo. The validator is shape validation, NOT authorization. Real API only on approved protected backend.
- Branch shift groups, charging windows, source priority and no-order alert rules require director confirmation. The demo leaves those optional fields unconfigured rather than asserting policy.

## LIVE CONTROL / Issue #4 handoff

PR #6 currently returns a smaller synthetic provider snapshot: observedAt -> statusTs, source -> source provenance only after validated mapping, and no telemetry should be fabricated from it. Convert legacy status via LEGACY_STATUS. Claude's LIVE CONTROL discovery should identify **available** fields, timezones, period, freshness, permission and source; no actual records/keys in public GitHub. When mapping a real feed, collect actual source event time, resolve vehicle ID on server, carry distinct observation timestamps, and keep fields null until verified. Do not enable live mode or automatic demo fallback on a failed live feed. A backend revision/secure HTTP delivery with explicit role enforcement is still needed.

## Next step

Claude owns the map/frontend adapter; use this module on an independent branch or review this PR, propose changes, verify map/UI integration. ChatGPT owns contract tests and later migrates index.html after review coordination. Director must approve merge. This PR does not implement live integration.

```sh
node --test web/data/fleet-contract.test.mjs
```

8 tests passed under Node 24.24.0. Browser UI not tested because not yet connected.
