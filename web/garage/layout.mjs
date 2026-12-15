// All dimensions, personnel, vehicles and counts are fictional design concepts.
export const GARAGES = Object.freeze([
 { id:"salar",name:"Salar",concept:"Premium elektromobil markazi",width:112,depth:78,charge:12,parking:22,service:6,accent:0x64d7ff },
 { id:"olmazor",name:"Olmazor",concept:"Katta avtopark va servis markazi",width:132,depth:86,charge:16,parking:30,service:9,accent:0x82e2b9 },
 { id:"sergili",name:"Sergili",concept:"Showroom va logistika markazi",width:96,depth:66,charge:10,parking:18,service:5,accent:0xf5bd78 }
]);
export function layoutFor(id){
 const g=GARAGES.find(x=>x.id===id);if(!g)throw Error("Noma'lum filial");
 const x=g.width/2,z=g.depth/2;
 return {...g, zones:{
  office:{x:-x+15,z:-z+11,w:25,d:16},
  showroom:{x:x-15,z:-z+11,w:25,d:16},
  charge:{x:-x+19,z:1,w:32,d:27},
  service:{x:x-18,z:1,w:30,d:25},
  parking:{x:0,z:z-12,w:g.width-12,d:19}
 }};
}
export const STAFF_ROLES=["Menejer","Kassir","Dispetcher","Mexanik","Mexanik","Operator","Haydovchi","Haydovchi"];
export function demoStaff(id) { return STAFF_ROLES.map((role,i)=>({id:`demo-${id}-staff-${i+1}`,name:`DEMO ${role} ${i+1}`,role})); }
