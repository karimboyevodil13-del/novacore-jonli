import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fitGarage,branchFromHash} from './framing.mjs';
import {GARAGES} from './layout.mjs';
test('branch links and unknown fragments',()=>{
 for(const g of GARAGES)assert.equal(branchFromHash('#'+g.id,GARAGES),g.id);
 for(const h of ['','#bad','#constructor'])assert.equal(branchFromHash(h,GARAGES),'salar');
});
for(const g of GARAGES)test(g.id+' overview fits mobile, tablet and wide screens',()=>{
 const w=g.width+16,d=g.depth+16;
 for(const aspect of [.45,.72,1,1.6,2.4]){
  const [a,b,c]=fitGarage(w,d,aspect);
  const r=Math.hypot(a,b-4,c),h=Math.hypot(a,c);
  for(const x of [-w/2,w/2])for(const y of [-1,9])for(const z of [-d/2,d/2]){
    const depth=r-(a*x+(b-4)*(y-4)+c*z)/r;
    const half=depth*Math.tan(47*Math.PI/360);
    assert(depth>.5 && depth<1000);
    assert(Math.abs((x*c-z*a)/h)<half*aspect*.92);
    assert(Math.abs(((y-4)*h-(a*x+c*z)*(b-4)/h)/r)<half*.78);
  }
 }
});
