const test=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/LiveTwin.gs','utf8');
const html=fs.readFileSync(__dirname+'/Operations.html','utf8');
const pass='ab12'.repeat(9);
function setup(i=0){
 const people=[0,1,2,3].map(n=>({email:'user'+n+'@example.invalid',name:'Test '+n}));
 const who=people[i]?.email||'extra@example.invalid';
 const rows=[[],[who,'rahbar','','HA']];
 const props={ROOM_SEATS:JSON.stringify(people),COURT_OWNER_EMAIL:people[0].email,COURT_PRIVATE_ID:'private',LIVE_CONTROL_ID:'live'};
 const ctx={Session:{getActiveUser:()=>({getEmail:()=>who})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},
 CacheService:{getUserCache:()=>({get:k=>k==='room:'+pass?people[0].email:null})},
 SpreadsheetApp:{openById:id=>({getId:()=>id,getSheetByName:()=>({getDataRange:()=>({getDisplayValues:()=>rows}),getLastRow:()=>2,getRange:()=>({getDisplayValues:()=>[['ID','Sud','Holat','Keyingi sana'],['mock','test','x','-']]})})})}};
 vm.runInNewContext(source,ctx);
 ctx.getLiveSnapshot=()=>JSON.stringify({mode:'live',scope:'ALL',source:{dataTs:null},vehicles:[]});
 return {ctx,props,rows,people};
}
test('four seats get the same room without exposing email addresses',()=>{
 for(let i=0;i<4;i++){
  const {ctx}=setup(i),d=ctx.getOperations();
  a.equal(d.seat.index,i);a.equal(d.seat.legal,i===0);a.equal(d.seat.names.length,4);
  a.ok(!JSON.stringify(d).includes('@'));
  if(i)a.throws(()=>ctx.getPrivateCases(pass),/AUTH_FAILED/);
 }
});
test('extra leader, manager, duplicate, inactive and missing config fail closed',()=>{
 a.throws(()=>setup(4).ctx.getOperations(),/AUTH_FAILED/);
 const {ctx,rows,props}=setup();
 rows[1]=[rows[1][0],'menejer','SALAR','HA'];a.equal(ctx.ltAccess_().branch,'SALAR');
 a.throws(()=>ctx.getOperations(),/AUTH_FAILED/);a.throws(()=>ctx.getPrivateCases(pass),/AUTH_FAILED/);
 rows[1][1]='rahbar';rows[1][3]='';a.equal(ctx.ltAccess_(),null);
 rows[1][3]='HA';rows.push(rows[1]);a.equal(ctx.ltAccess_(),null);
 rows.pop();props.ROOM_SEATS='[]';a.equal(ctx.ltAccess_(),null);
});
test('court requires active owner, private file and current room session',()=>{
 const {ctx,props,rows}=setup();
 a.throws(()=>ctx.getPrivateCases(''),/AUTH_FAILED/);
 a.throws(()=>ctx.getPrivateCases('abcd'.repeat(9)),/AUTH_FAILED/);
 a.equal(ctx.getPrivateCases(pass).rows[0][0],'mock');
 props.COURT_PRIVATE_ID='live';a.equal(ctx.getPrivateCases(pass).state,'unavailable');
 delete props.COURT_PRIVATE_ID;a.equal(ctx.getPrivateCases(pass).state,'unconfigured');
 rows[1][3]='YOQ';a.throws(()=>ctx.getPrivateCases(pass),/AUTH_FAILED/);
});
for(const width of [390,1440])test('room render, rotation, filter, late case and revocation at '+width,()=>{
 const nodes={},noop=()=>{},context=new Proxy({createLinearGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]||noop});
 function el(){return {style:{},clientWidth:width,append:noop,getContext:()=>context,replaceChildren(){this.textContent=''},setAttribute:noop,showModal(){this.open=true},close(){this.open=false}}}
 const doc={getElementById:id=>nodes[id]??=el(),createElement:el,addEventListener:noop};
 const run={withSuccessHandler(f){this.ok=f;return this},withFailureHandler(f){this.fail=f;return this},getOperations(){this.load=this.ok;this.reject=this.fail},getPrivateCases(){this.court=this.ok}};
 vm.runInNewContext(html.split('<script>')[1].split('</script>')[0].replace('<?= pass ?>',pass),{document:doc,window:{addEventListener:noop},google:{script:{run}},setTimeout:noop,clearTimeout:noop});
 const d=setup().ctx.getOperations();d.ts=new Date().toISOString();d.rows=[{branch:'salar',shift:{cash:100,orders:3,mins:33}},{branch:'olmazor',shift:null}];
 run.load(d);a.equal(nodes.cars.textContent,2);a.equal(nodes.sum.textContent,'100');
 nodes.pin0.onclick();a.equal(nodes.cars.textContent,1);a.equal(nodes.v1.textContent,'100');nodes.screen1.onclick();a.ok(nodes.info.open);a.match(nodes.heading.textContent,/Salar/);nodes.dismiss.onclick();a.ok(!nodes.info.open);nodes.all.onclick();a.equal(nodes.v0.textContent,2);
 nodes.right.onclick();nodes.zoom.onclick();nodes.branch.value='olmazor';nodes.branch.onchange();
 a.equal(nodes.cars.textContent,1);a.equal(nodes.sum.textContent,'—');
 nodes.law.onclick();run.reject();run.court({state:'ok',rows:[['mock']]});
 a.ok(nodes.room.hidden);a.equal(nodes.files.textContent,'');a.ok(!nodes.cases.open);
});
test('Tashkent before noon: today is accepted; tomorrow and invalid calendar dates rejected',()=>{
 const {ctx}=setup(),RealDate=Date;
 ctx.Date=class extends RealDate{constructor(...args){super(...(args.length?args:['2026-12-15T20:10:00Z']))}};
 ctx.Utilities={parseDate:s=>new RealDate(s.slice(0,10)+'T12:00:00+05:00'),formatDate:d=>new RealDate(+d+18000000).toISOString().slice(0,10)};
 ctx.CacheService.getScriptCache=()=>({get:key=>key});
 a.equal(ctx.getDayReport('2026-12-16'),'lt:rep:ALL:2026-12-16');
 for(const day of ['2026-12-17','2026-11-31','2020-01-01'])a.throws(()=>ctx.getDayReport(day),/Sana/);
});
