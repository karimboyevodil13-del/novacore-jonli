import { SCHEMA_VERSION, validateFleet } from "./fleet-contract.mjs";

// Inherited prototype branch pins, NOT independently verified.
// Vehicle positions and all finance/staff data are synthetic. Never a real feed.
const BRANCHES = [
  ["salar", "Salar", 41.375502, 69.348696, 80],
  ["olmazor", "Olmazor", 41.354011, 69.230578, 85],
  ["sergili", "Sergili", 41.22976, 69.249284, 28]
];
const MODELS = ["BYD Chazor", "BYD Yuan Up", "BYD Song", "GAC Aion", "Geely", "Hongqi EQM5", "Leapmotor"];
const ROLES = ["menejer", "kassir", "kassir", "operator", "mexanik", "mexanik", "dispetcher"];
const STATUS = r => r < .42 ? "line_order" : r < .64 ? "line_free" : r < .74 ? "charging" :
  r < .84 ? "repair" : r < .96 ? "rest" : "impound";

export function createDemoFleet({ seed = 7, now = new Date().toISOString() } = {}) {
  if (!Number.isSafeInteger(seed) || seed <= 0 || seed >= 2147483647) throw Error("invalid seed");
  const generatedAt = new Date(now).toISOString(), timestamp = new Date(generatedAt).getTime();
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const pick = list => list[Math.floor(rand() * list.length)];
  const branches = [], vehicles = [], staff = [];
  for (const [branchId, name, lat, lon, count] of BRANCHES) {
    branches.push({branchId, name, location: {lat,lon,verified:false},
      shiftGroups: [], chargingWindows: []}); // Operational rules await approval.
    for (let i = 0; i < count; i++) {
      const status = STATUS(rand()), onRoad = ["line_order","line_free"].includes(status);
      const n = String(vehicles.length + 1).padStart(3,"0");
      const kassa = onRoad ? Math.round((180 + rand()*700))*1000 : null;
      const shift = onRoad ? {shiftId:"demo-shift-"+n, driverRef:"demo-driver-"+n,
        driverDisplay:null,start:null,end:null,kassaUzs:kassa,orders:Math.floor(kassa/38000),
        lastOrderTs:new Date(timestamp-Math.floor(rand()*40)*60000).toISOString()} : null;
      vehicles.push({vehicleId:"demo-"+n,label:"DEMO-"+n,model:pick(MODELS),companyId:"demo-co",
        branchId,shiftGroupId:null,tariff:null,status,statusSource:"demo",statusTs:generatedAt,
        position:onRoad?{lat:lat+(rand()-.5)*.02,lon:lon+(rand()-.5)*.02,headingDeg:Math.floor(rand()*360),
          speedKmh:0,accuracyM:null}:null,
        telemetrySource:"demo", telemetryTs:onRoad?generatedAt:null,shift,flags:[]});
    }
    ROLES.forEach((role,i) => staff.push({staffId:"demo-staff-"+branchId+"-"+i,branchId,role,
      onDuty:rand()>.15,display:"DEMO "+role+" "+(i+1)}));
  }
  return validateFleet({schemaVersion:SCHEMA_VERSION,mode:"demo",generatedAt,branches,vehicles,staff});
}
