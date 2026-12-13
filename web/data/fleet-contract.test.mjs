import test from "node:test";
import assert from "node:assert/strict";
import {createDemoFleet} from "./demo-fleet.mjs";
import {validateFleet,telemetryFreshness,mapVehicle,summarizeShift,LEGACY_STATUS} from "./fleet-contract.mjs";
const now = "2026-01-01T00:00:00Z";
const fleet = () => createDemoFleet({now});

test("193 synthetic vehicles, 3 branches, deterministic fixture",()=>{
  const f=fleet();
  assert.equal(f.vehicles.length,193); assert.equal(f.branches.length,3);
  assert.equal(f.mode,"demo"); assert.deepEqual(f,fleet());
  assert.ok(f.branches.every(b=>!b.location.verified));
  assert.ok(f.vehicles.every(v=>v.label.startsWith("DEMO-")));
});
test("all six legacy statuses map",()=>assert.deepEqual(Object.keys(LEGACY_STATUS),["job","on","chg","rep","dam","jar"]));
test("freshness boundaries and invalid time",()=>{
  const ago=ms=>new Date(Date.parse(now)-ms).toISOString();
  assert.equal(telemetryFreshness(ago(180000),now),"fresh");
  assert.equal(telemetryFreshness(ago(180001),now),"stale");
  assert.equal(telemetryFreshness(ago(900000),now),"stale");
  assert.equal(telemetryFreshness(ago(900001),now),"offline");
  assert.equal(telemetryFreshness(null,now),"offline");
  assert.equal(telemetryFreshness(ago(-1),now),"offline");
});
test("demo live mix rejected",()=>{
  const f=fleet(); f.mode="live";
  assert.throws(()=>validateFleet(f),/live\/demo mixing/);
});
test("duplicate id and missing branch rejected",()=>{
  const f=fleet(); f.vehicles[1].vehicleId=f.vehicles[0].vehicleId;
  assert.throws(()=>validateFleet(f),/duplicate/);
  const g=fleet(); g.vehicles[0].branchId="invalid";
  assert.throws(()=>validateFleet(g),/branch/);
});
test("invalid coordinate rejected",()=>{
  const f=fleet();const v=f.vehicles.find(v=>v.position);v.position.lat=200;
  assert.throws(()=>validateFleet(f),/invalid position/);
});
test("map facade prevents stale and live animation",()=>{
  const v=fleet().vehicles.find(v=>v.position);
  assert.equal(mapVehicle(v,"demo",now).canAnimate,true);
  assert.equal(mapVehicle(v,"demo","2026-01-01T00:16:00Z").canAnimate,false);
  assert.equal(mapVehicle(v,"live",now).canAnimate,false);
});
test("missing finance is null, explicit zero remains zero",()=>{
  const result=summarizeShift([{shift:{kassaUzs:0,orders:0}}]);
  assert.equal(result.kassaUzs.value,0);
  const incomplete=summarizeShift([{shift:{kassaUzs:50,orders:1}},{shift:null}]);
  assert.equal(incomplete.kassaUzs.value,null);
  assert.equal(incomplete.kassaUzs.known,1);
  assert.equal(summarizeShift([]).orders.value,null);
});

test("mock source provenance remains distinct from demo mode",()=>{const f=fleet();const v=f.vehicles.find(v=>v.position);v.statusSource="yandex";v.telemetrySource="gps";v.label=v.vehicleId;assert.equal(validateFleet(f),f);assert.equal(mapVehicle(v,"demo",now).canAnimate,false);v.label="not-synthetic";assert.throws(()=>validateFleet(f),/demo must be synthetic/)});
test("provider-labelled mock IDs cannot be relabelled live",()=>{const f=fleet();for(const v of f.vehicles){v.statusSource="yandex";v.telemetrySource="gps"}f.mode="live";assert.throws(()=>validateFleet(f),/live\/demo mixing/)});
