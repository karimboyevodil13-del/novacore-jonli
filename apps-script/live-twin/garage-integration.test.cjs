const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const scene=fs.readFileSync(__dirname+'/GarageScene.html','utf8');
const html=fs.readFileSync(__dirname+'/LiveTwinPage.html','utf8');
const ids=['salar','olmazor','sergili'];
function setup(branch=''){
 const nodes={},buttons=['',...ids].map(view=>({dataset:{view},setAttribute(){}}));
 function el(){return {value:'',style:{},dataset:{},classList:{toggle(){}},setAttribute(k,v){this[k]=v},appendChild(){},append(x){this.child=x},replaceChildren(){this.child=null;this.innerHTML=''},querySelectorAll(){return []},addEventListener(k,f){this[k]=f}}}
 const doc={getElementById(id){return nodes[id]??=el()},createElement:el,head:el()};
 doc.getElementById('garageNav').querySelectorAll=()=>buttons;
 const run={withSuccessHandler(f){this.ok=f;return this},withFailureHandler(f){this.fail=f;return this},getLiveSnapshot(){this.snapshot=this.ok},getDayReport(day){this.day=day;this.reply=this.ok}};
 const src=html.split('<script>').at(-1).split('</script>')[0]
 .replace(/<\?!= JSON.stringify\(role\) \?>/,JSON.stringify(branch?'menejer':'rahbar'))
 .replace(/<\?!= JSON.stringify\(branch\) \?>/,JSON.stringify(branch))
 .replace(/<\?!= Utilities.*?\?>/,Buffer.from(scene).toString('base64'));
 vm.runInNewContext(src,{document:doc,google:{script:{run}},addEventListener(){},setTimeout(){},atob,TextDecoder});
 const env={mode:'live',scope:branch||'ALL',source:{ageMin:null},branches:ids.filter(id=>!branch||id===branch.toLowerCase()).map(branchId=>({branchId})),vehicles:[]};
 env.vehicles=env.branches.map(({branchId},i)=>({branchId,label:'test-'+branchId,vehicleId:'test-'+branchId,status:'line_order',flags:[],shift:{driverDisplay:'private-fixture',kassaUzs:i+1,orders:0}}));
 run.ok(JSON.stringify(env));
 return {nodes,buttons,run,env,click(id){nodes.garageNav.click({target:{closest:()=>buttons.find(b=>b.dataset.view===id)}})}};
}
test('garage JS compiles without external module imports',()=>{new vm.Script(scene.split('<script type="module">')[1].split('</script>')[0]);});
for(const id of ids)test('branch '+id+' filters rows, totals, isolated scene and map return',()=>{
 const {nodes,click}=setup();click(id);
 assert.ok(nodes.garageHost.child.srcdoc.includes('let branch="'+id+'"'));
 assert.equal(nodes.garageHost.child.sandbox,'allow-scripts');
 assert.ok(!nodes.garageHost.child.srcdoc.includes('private-fixture'));
 assert.ok(nodes.list.innerHTML.includes('test-'+id));
 assert.equal((nodes.list.innerHTML.match(/class="car"/g)||[]).length,1);
 assert.ok(nodes.kpi.innerHTML.includes('<b>'+(ids.indexOf(id)+1)+' so'));
 click('');assert.equal(nodes.garageHost.child,null);
});
test('manager scope and denial clear prior data',()=>{
 const {nodes,buttons,run,click}=setup('SALAR');assert.ok(buttons[2].hidden);
 click('olmazor');assert.ok(!nodes.garageHost?.child);click('salar');
 run.fail(Error('AUTH_FAILED'));assert.equal(nodes.list.innerHTML,'');assert.equal(nodes.kpi.innerHTML,'');assert.equal(nodes.garageHost.child,null);assert.ok(nodes.card.hidden);
});
test('wrong role scope or demo cannot populate live UI',()=>{
 for(const change of [{scope:'ALL'},{mode:'demo'}]){const {nodes,run,env}=setup('SALAR');run.ok(JSON.stringify({...env,...change}));assert.equal(nodes.list.innerHTML,'')}
});
test('fresh 20/30 alerts, ranking, branch filtering and offline suppression',()=>{
 const {nodes,env,run,click}=setup();
 env.source.dataTs=new Date().toISOString();
 env.vehicles.forEach((v,i)=>v.shift.idleMinutes=[19,20,30][i]);
 run.ok(JSON.stringify(env));nodes.ask.value='30 daqiqa';run.ok(JSON.stringify(env));
 assert.match(nodes.answer.textContent,/1 ta.*test-sergili/);
 assert.match(nodes.watch.innerHTML,/30 daq.*20 daq/);
 assert.doesNotMatch(nodes.watch.innerHTML,/test-salar/);
 assert.match(nodes.leaders.innerHTML,/test-sergili.*test-olmazor.*test-salar/);
 click('olmazor');assert.match(nodes.answer.textContent,/0 ta/);
 assert.doesNotMatch(nodes.leaders.innerHTML,/test-salar|test-sergili/);
 run.fail(Error('network'));assert.doesNotMatch(nodes.watch.innerHTML,/test-/);
 run.fail(Error('AUTH_FAILED'));assert.equal(nodes.leaders.innerHTML,'');assert.equal(nodes.answer.textContent,'');
});
test('stale and missing money are not current alerts or zero revenue',()=>{
 const {nodes,run,env}=setup('SALAR');
 env.vehicles[0].shift={idleMinutes:31,kassaUzs:null};
 env.source.dataTs=new Date(Date.now()-25*60000).toISOString();
 run.ok(JSON.stringify(env));
 assert.match(nodes.watch.innerHTML,/to‘xtatildi/);
 assert.match(nodes.branchKPIs.innerHTML,/<b>—<\/b>/);
 assert.doesNotMatch(nodes.leaders.innerHTML,/test-salar/);
});
test('GPS clocks: tracker 1/5, Yandex 5/15, invalid points rejected',()=>{
 const api={};vm.runInNewContext(html.slice(html.indexOf('function gpsAge('),html.indexOf('function directorReport(')),api);
 const now=Date.now(),v={telemetrySource:'gps',position:{lat:41,lon:69},telemetryTs:new Date(now).toISOString()};
 for(const [source,fresh,expire] of [['gps',1,5],['yandex',5,15]]){
  v.telemetrySource=source;
  assert.ok(api.gpsFresh(v,api.gpsAge(v,now+fresh*60000)));
  const grey=api.gpsAge(v,now+fresh*60000+1);
  assert.ok(grey>fresh&&!api.gpsFresh(v,grey));
  assert.equal(api.gpsAge(v,now+expire*60000),null);
 }
 for(const change of [{position:{lat:91,lon:69}},{telemetrySource:'demo'},{telemetryTs:null},{telemetryTs:'bad'}])assert.equal(api.gpsAge({...v,...change},now),null);
 assert.equal(api.gpsAge(v,now-1),null);
});
test('daily report remains separate from director; revoked session rejects late responses',()=>{
 const {nodes,env,run}=setup();
 const ids=Array.from(html.matchAll(/\sid="([^"]+)"/g),m=>m[1]).filter(s=>!s.includes('$'));
 assert.equal(new Set(ids).size,ids.length);
 nodes.garageNav.click({target:{closest:()=>({dataset:{act:'report'}})}});
 assert.equal(nodes.report.hidden,false);assert.equal(nodes.director.hidden,false);
 nodes.repDate.value=run.day;
 const json=JSON.stringify({scope:'ALL',branches:[],top:[],low:[],label:'Fixture'});
 run.reply(json);assert.match(nodes.repBody.innerHTML,/Fixture/);
 run.fail(Error('AUTH_FAILED'));assert.equal(nodes.report.hidden,true);assert.equal(nodes.report.innerHTML,'');
 nodes.repBody.innerHTML='';run.reply(json);run.snapshot(JSON.stringify(env));
 assert.equal(nodes.repBody.innerHTML,'');assert.equal(nodes.list.innerHTML,'');
});
test('concept barrier and precipitation respect reduced motion',()=>{
 const api={reduced:true,prevTime:0,opened:true,weather:1,arm:{rotation:{z:0}},people:[],drops:{geometry:{attributes:{position:{array:[0,12,0]}}}}};
 vm.runInNewContext(scene.slice(scene.indexOf('function motion('),scene.indexOf('const reduced=')),api);
 api.motion(100);assert.equal(api.arm.rotation.z,1.42);assert.equal(api.drops.geometry.attributes.position.array[1],12);
 api.reduced=false;api.opened=false;api.motion(150);assert.ok(api.arm.rotation.z<1.42);assert.ok(api.drops.geometry.attributes.position.array[1]<12);
});
