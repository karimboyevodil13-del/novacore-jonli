import asyncio
import json
import unittest
from datetime import datetime, timedelta, timezone
from backend.fleet_contract import MockAdapter, Snapshot, Vehicle, read_snapshot

NOW = datetime(2026, 1, 1, tzinfo=timezone.utc)


class ContractTests(unittest.IsolatedAsyncioTestCase):
    async def test_three_sources_are_explicitly_demo(self):
        for source in ("yandex", "gps", "taxi_park_os"):
            result = await read_snapshot(MockAdapter(source), NOW)
            self.assertEqual(result["mode"], "demo")
            self.assertEqual(result["source"], source)
            self.assertEqual(result["freshness"], "fresh")
            self.assertEqual(len(result["vehicles"]), 3)
            self.assertTrue(all(v["vehicleId"].startswith("demo-") for v in result["vehicles"]))
            json.dumps(result)

    async def test_stale(self):
        older = NOW - timedelta(seconds=60)
        result = Snapshot("gps", older, (Vehicle("demo-1", "salar", "job", older),)).payload(NOW)
        self.assertEqual(result["freshness"], "stale")
        self.assertEqual(result["vehicles"][0]["freshness"], "stale")

    async def test_individual_vehicle_is_stale(self):
        result = Snapshot("gps", NOW, (
            Vehicle("demo-1", "salar", "job", NOW - timedelta(seconds=61)),
        )).payload(NOW)
        self.assertEqual(result["freshness"], "fresh")
        self.assertEqual(result["vehicles"][0]["freshness"], "stale")

    async def test_timeout_and_bounded_retry(self):
        class Slow:
            source = "gps"
            calls = 0
            async def read(self, now):
                self.calls += 1
                await asyncio.sleep(1)
        adapter = Slow()
        result = await read_snapshot(adapter, NOW, timeout_seconds=0.001, attempts=2)
        self.assertEqual(adapter.calls, 2)
        self.assertEqual(result["freshness"], "offline")
        self.assertEqual(result["vehicles"], [])
        self.assertIsNone(result["observedAt"])

    async def test_transient_then_success(self):
        class Flaky:
            source = "yandex"
            calls = 0
            async def read(self, now):
                self.calls += 1
                if self.calls == 1:
                    raise ConnectionError("private details must not leak")
                return await MockAdapter(self.source).read(now)
        adapter = Flaky()
        result = await read_snapshot(adapter, NOW)
        self.assertEqual(adapter.calls, 2)
        self.assertEqual(result["freshness"], "fresh")
        self.assertIsNone(result["errorCode"])

    async def test_invalid_payload_is_rejected(self):
        for bad in (
            Snapshot("gps", NOW, (Vehicle("not-demo", "salar", "job", NOW),)),
            Snapshot("gps", NOW, (Vehicle("demo-1", "salar", "invalid", NOW),)),
            Snapshot("gps", NOW + timedelta(seconds=1), ()),
            Snapshot("yandex", NOW, ()),
            Snapshot("gps", NOW, (Vehicle("demo-1", "salar", "job", NOW),) * 2),
        ):
            class Bad:
                source = "gps"
                async def read(self, now):
                    return bad
            result = await read_snapshot(Bad(), NOW)
            self.assertEqual(result["errorCode"], "INVALID_PAYLOAD")
            self.assertEqual(result["vehicles"], [])

    async def test_naive_timestamp_rejected(self):
        with self.assertRaises(ValueError):
            await read_snapshot(MockAdapter("gps"), datetime(2026, 1, 1))


if __name__ == "__main__":
    unittest.main()
