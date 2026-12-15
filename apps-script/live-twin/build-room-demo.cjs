// Local synthetic preview only. Reads a source template, never reads live config.
const fs=require('node:fs');
const template=fs.readFileSync(__dirname+'/Operations.html','utf8');
const code=`
let demoSeat=0;
const mock={
 withSuccessHandler(f){this.cb=f;return this},
 withFailureHandler(){return this},
 getOperations(){
 const rows=Array.from({length:57},(_,i)=>({label:'DEMO '+(i+1),branch:['salar','olmazor','sergili'][i%3],shift:i%7?{cash:210000+i*6500,orders:8+i%14,mins:i%8===1?30+i%9:i%18}:null}));
 this.cb({rows,seat:{index:demoSeat,legal:demoSeat===0,names:['Direktor','Rahbar 2','Rahbar 3','Rahbar 4']},ts:new Date().toISOString()});
 },
 getPrivateCases(){if(!demoSeat)this.cb({state:'ok',rows:[['DEMO-01','Sinov sudi','Ko‘rib chiqilmoqda','—']]})}
};
const google={script:{run:mock}};
document.getElementById('demoSeat').onchange=e=>{demoSeat=Number(e.target.value);clearRoom('Demo');refresh()};
`;
const output=template.replace(/<\?!= HtmlService.*?\?>/,fs.readFileSync(__dirname+'/RoomPlate.html','utf8').trim()).replace('<a href="<?= parkUrl ?>" target="_top">Jonli park ↗</a>','<select id="demoSeat" aria-label="Demo rol"><option value="0">Direktor</option><option value="1">Rahbar 2</option><option value="2">Rahbar 3</option><option value="3">Rahbar 4</option></select>')
.replace('<?= pass ?>','demo').replace('Operativ xona</span>','Operativ xona · DEMO</span>')
.replace("'LIVE CONTROL · '+data.ts.slice(11,16)+' · Toshkent'","'DEMO · barcha ma’lumotlar sun’iy'")
.replace("'use strict';","'use strict';"+code);
if(output.includes('<?')||output.includes('https:'))throw Error('Unexpected external reference');
new (require('node:vm').Script)(output.split('<script>')[1].split('</script>')[0]);
process.stdout.write(output);
