"""Provider-neutral, synthetic-only contract for issue #4. No network or secrets."""
from __future__ import annotations

import asyncio
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Literal, Protocol

Source = Literal["yandex", "gps", "taxi_park_os"]
SOURCES = ("yandex", "gps", "taxi_park_os")
STATUSES = ("job", "on", "chg", "rep", "dam", "jar", "unknown")
BRANCHES = ("salar", "olmazor", "sergili")
SCHEMA_VERSION = "0.1-draft"


def utc(value: datetime) -> str:
    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError("timestamp must include timezone")
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


@dataclass(frozen=True)
class Vehicle:
    vehicle_id: str
    branch_id: str
    status: str
    observed_at: datetime

    def payload(self) -> dict:
        if not self.vehicle_id.startswith("demo-"):
            raise ValueError("this mock contract only accepts synthetic IDs")
        if self.branch_id not in BRANCHES or self.status not in STATUSES:
            raise ValueError("invalid branch/status")
        return {"vehicleId": self.vehicle_id, "branchId": self.branch_id,
                "status": self.status, "observedAt": utc(self.observed_at)}


@dataclass(frozen=True)
class Snapshot:
    source: Source
    observed_at: datetime
    vehicles: tuple[Vehicle, ...]

    def payload(self, now: datetime, stale_after_seconds: int = 60) -> dict:
        if self.source not in SOURCES or stale_after_seconds <= 0:
            raise ValueError("invalid source/freshness policy")
        utc(now)
        utc(self.observed_at)
        age = (now - self.observed_at).total_seconds()
        if age < 0:
            raise ValueError("future snapshot timestamp")
        rows = [v.payload() for v in self.vehicles]
        if len({r["vehicleId"] for r in rows}) != len(rows):
            raise ValueError("duplicate vehicle IDs")
        if any(v.observed_at > self.observed_at for v in self.vehicles):
            raise ValueError("future vehicle timestamp")
        stale = age >= stale_after_seconds
        for v, row in zip(self.vehicles, rows):
            row["freshness"] = ("stale" if stale or
                                 (now - v.observed_at).total_seconds() >= stale_after_seconds
                                 else "fresh")
        return {"schemaVersion": SCHEMA_VERSION, "mode": "demo",
                "source": self.source, "freshness": "stale" if stale else "fresh",
                "observedAt": utc(self.observed_at), "receivedAt": utc(now),
                "vehicles": rows, "errorCode": None}


class ReadOnlyAdapter(Protocol):
    source: Source

    async def read(self, now: datetime) -> Snapshot: ...


@dataclass(frozen=True)
class MockAdapter:
    source: Source

    async def read(self, now: datetime) -> Snapshot:
        return Snapshot(self.source, now, (
            Vehicle("demo-001", "salar", "job", now),
            Vehicle("demo-002", "olmazor", "chg", now - timedelta(seconds=5)),
            Vehicle("demo-003", "sergili", "unknown", now),
        ))


def offline(source: Source, now: datetime, code: str) -> dict:
    return {"schemaVersion": SCHEMA_VERSION, "mode": "demo", "source": source,
            "freshness": "offline", "observedAt": None, "receivedAt": utc(now),
            "vehicles": [], "errorCode": code}


async def read_snapshot(adapter: ReadOnlyAdapter, now: datetime, *,
                        timeout_seconds: float = 1, attempts: int = 2,
                        stale_after_seconds: int = 60) -> dict:
    """Bounded retry for transient read failures; never exposes raw exceptions."""
    if adapter.source not in SOURCES or not (0 < timeout_seconds <= 10) or not (1 <= attempts <= 3):
        raise ValueError("invalid adapter/retry policy")
    if stale_after_seconds <= 0:
        raise ValueError("invalid freshness policy")
    utc(now)
    for attempt in range(attempts):
        try:
            snapshot = await asyncio.wait_for(adapter.read(now), timeout_seconds)
            if snapshot.source != adapter.source:
                raise ValueError("source mismatch")
            return snapshot.payload(now, stale_after_seconds)
        except (TimeoutError, ConnectionError):
            if attempt + 1 < attempts:
                await asyncio.sleep(0.01 * (2 ** attempt))
        except (ValueError, TypeError, AttributeError, OverflowError):
            return offline(adapter.source, now, "INVALID_PAYLOAD")
    return offline(adapter.source, now, "SOURCE_UNAVAILABLE")
