import test from "node:test";
import assert from "node:assert/strict";
import {GARAGES,layoutFor,demoStaff} from "./layout.mjs";
test("three distinct fictional garage concepts",()=>{assert.equal(GARAGES.length,3);assert.equal(new Set(GARAGES.map(g=>g.id)).size,3);assert.equal(new Set(GARAGES.map(g=>g.width)).size,3)});
test("15 zones fit within concept footprints",()=>{for(const g of GARAGES){const p=layoutFor(g.id);assert.equal(Object.keys(p.zones).length,5);for(const z of Object.values(p.zones)){assert(Math.abs(z.x)+z.w/2<=p.width/2);assert(Math.abs(z.z)+z.d/2<=p.depth/2)}}});
test("all personnel explicitly synthetic",()=>{const people=GARAGES.flatMap(g=>demoStaff(g.id));assert.equal(people.length,24);assert.equal(new Set(people.map(p=>p.id)).size,24);assert(people.every(p=>p.id.startsWith("demo-")&&p.name.startsWith("DEMO ")))});
test("unknown branch rejected",()=>assert.throws(()=>layoutFor("bad")));
