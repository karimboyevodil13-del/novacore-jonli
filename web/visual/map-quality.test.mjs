import test from "node:test";
import assert from "node:assert/strict";
import {MapQuality,drawVehicleMarker} from "./map-quality.mjs";
test("loading -> real tiles -> partial -> fallback -> retry",()=>{
 const q=new MapQuality("Street");
 assert.equal(q.state().quality,"loading");
 q.tileLoaded();assert.equal(q.state().quality,"ready");
 q.tileFailed();assert.equal(q.state().quality,"partial");assert.equal(q.state().retry,true);
 q.useFallback();assert.equal(q.state().quality,"fallback");
 q.tileLoaded();assert.equal(q.state().quality,"fallback");
 q.reset();assert.equal(q.state().quality,"loading");
});
test("no ready status from fallback without explicit retry",()=>{
 const q=new MapQuality();q.tileFailed();q.useFallback();assert.match(q.state().label,/Soddalashtirilgan/);
});
test("marker rejects invalid coordinates",()=>assert.equal(drawVehicleMarker({}, {x:NaN,y:0}),false));
test("marker balances context even when stale",()=>{
 let saves=0,restores=0;const ctx=new Proxy({}, {get:(o,p)=>p==="save"?()=>saves++:p==="restore"?()=>restores++:()=>{},set:(o,p,v)=>(o[p]=v,true)});
 assert.equal(drawVehicleMarker(ctx,{x:1,y:2,headingDeg:90,stale:true}),true);
 assert.equal(saves,1);assert.equal(restores,1);
});
