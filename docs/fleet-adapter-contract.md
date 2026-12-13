# NOVACORE — Issue #4 contract draft 0.1

Status: review requested, not production. This contract is coordinated with #1 (demo/live) and #2 (map); Claude should review before either UI or backend depends on it.

## Boundaries

```
Yandex Fleet / GPS provider / TAXI PARK OS
  -> approved read-only server adapters
  -> normalized records + source-specific freshness
  -> authenticated internal API
  -> Claude's map/dashboard facade
```

The included Python mock has **no network calls, actual vehicle records, identifiers, GPS readings, financial values, credentials or provider-specific API assumptions**. All IDs are synthetic and all responses are mode=demo. No endpoint or adapter for a real provider is implemented. Actual field mappings, permissions, source systems and API documentation need approval and verification first.

## Draft normalized response (mock)

The current executable subset:
```json
{
  "schemaVersion": "0.1-draft",
  "mode": "demo",
  "source": "gps",
  "freshness": "fresh",
  "observedAt": "2026-01-01T00:00:00Z",
  "receivedAt": "2026-01-01T00:00:00Z",
  "vehicles": [{
    "vehicleId": "demo-001",
    "branchId": "salar",
    "status": "job",
    "observedAt": "2026-01-01T00:00:00Z",
    "freshness": "fresh"
  }],
  "errorCode": null
}
```

- `schemaVersion`: version this draft with #1. `mode` is always demo in this prototype. Do not treat a fresh demo reading as real-time data.
- `source`: yandex, gps, taxi_park_os. A source label identifies a simulated adapter; no provider connection exists.
- `vehicleId`: opaque stable internal ID; no plate/driver identifier in public fixtures. No cross-source joins until server-side ID mapping is validated; mock IDs are deliberately shared.
- `branchId`: salar, olmazor, sergili; real assignment must come from an approved registry.
- `status`: job, on, chg, rep, dam, jar, unknown. Draft codes match the V1 UI; actual provider status mapping remains to be verified.
- UTC ISO timestamps: observedAt is source event time; receivedAt is the read evaluation time in this prototype. A live service must capture actual ingestion time. No clock guessing. Future event timestamps rejected in mock.
- Freshness: fresh (<60 seconds by default), stale (>=60 seconds), offline (failed read/invalid data). Each vehicle has its own freshness too. The thresholds are provisional, not production SLAs. Offline is empty with observedAt=null, stable errorCode and no raw exception.
- An empty fresh snapshot means no available records; an offline snapshot means unavailable, not zero vehicles. Never substitute fresh synthetic data for live telemetry.

## Proposed next contract additions (not implemented)

| Owner/source to validate | Proposed data | Contract requirements |
|---|---|---|
| Yandex / fleet API | Orders, operational status, revenue | Stable internal mapping; period and timezone, currency UZS, gross/net definitions confirmed; no inferred amounts |
| GPS provider | WGS84 latitude/longitude, speed km/h, heading degrees, battery percent if provided | Observed timestamp, freshness for position; nullable if unavailable, valid ranges; no fake location |
| TAXI PARK OS | Branch, vehicle registry, shift, settlement | Authorized read-only query, shift ID, business timezone Asia/Tashkent; reconcile by confirmed internal ID |

Do not overwrite a valid field from one source with missing data from another. Keep source provenance and event timestamp per field. Null is unavailable, not zero. No financial formula or authentication mechanism is assumed without the owner’s approval.

## Production security / reliability gate

- Data owner approves each read-only permission, provider account and data mapping; credentials in server secret manager, never repo, browser, issue or logs.
- Authenticate all internal API requests; deny by default. Enforce branch-scoped authorization server-side; director/manager/dispatcher scopes need approval. Test attempts to access another branch or unauthorized financial fields.
- HTTPS, same-origin frontend where feasible, explicit allowlist if cross-origin is needed. No public live route, no public hosting of operational payloads.
- Redact logs and errors; log coarse request ID, connector name, status and latency without sensitive data or raw payloads. No third-party disclosure.
- Per-user and per-provider rate limits with provider-specific budgets. Honor 429/Retry-After; bounded timeout/retry for transient failures only, backoff with jitter, circuit breaker, no retry for 401/403. The mock implements only bounded timeout/retry.
- Avoid excessive polling and keep last authorized cached reading with original timestamp + stale marker. No indefinite retention; retention/access policies must be agreed.
- Tests: authorization, branch isolation, stale/offline, empty, invalid/duplicate data, clock drift, 429, timeout, credential redaction, no accidental demo/live mixing, mobile client.

## Claude handoff

1. Review the draft and propose changes with #1 and #2 compatibility; retain mode and freshness.
2. Own a separate branch (e.g. claude/issue-4-client-review) and proposed `web/` mapping/test files; do not edit the ChatGPT branch.
3. Map branchId/status/vehicleId to UI; show stale and offline explicitly, do not animate stale coordinates. Mock sample lacks position/metrics: keep demo map independent and avoid fake live metrics.
4. Document loading, null, no-data, error, stale/offline and frontend auth boundary. Review production security checklist.
5. Leave GitHub review or Issue #4 comment with branch, PR, test evidence and any contract blockers. Director approval before merging or live integration.

## Run mock tests

```sh
python3 -m unittest backend.test_fleet_contract -v
```

Python standard library, tested with Python 3.12. Current tests exercise 3 mock sources, stale and offline, bounded retries, source mismatch and invalid synthetic records. No live API, HTTP server, RBAC, rate limit, GPS coordinates or actual revenue integration included yet.
