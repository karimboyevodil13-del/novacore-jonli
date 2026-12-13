const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const scene=fs.readFileSync(__dirname+'/GarageScene.html','utf8');
const html=fs.readFileSync(__dirname+'/LiveTwinPage.html','utf8');
const ids=['salar','olmazor','sergili'];
function setup(branch=''){
 const nodes={},buttons=['',...ids].map(view=>({dataset:{view},setAttribute(){}}));
 function el(){return {value:'',style:{},dataset:{},classList:{toggle(){}},setAttribute(k,v){this[k]=v},appendChild(){},append(x){this.child=x},replaceChildren(){this.child=null;this.innerHTML=''},querySelectorAll(){return []},addEventListener(k,f){this[k]=f}}}
 const doc={getElementById(id){return nodes[id]??=el()},createElement:el,head:el()};
 doc.getElementById('garageNav').querySelectorAll=()=>buttons;
 const run={withSuccessHandler(f){this.ok=f;return this},withFailureHandler(f){this.fail=f;return this},getLiveSnapshot(){}};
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
