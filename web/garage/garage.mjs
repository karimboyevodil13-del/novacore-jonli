import { GARAGES, layoutFor, demoStaff } from "./layout.mjs";
const $=id=>document.getElementById(id);
const T=window.THREE;
let branch="salar", night=false, scene, camera, renderer, controls, world, sun, ambient, lamps=[], selectable=[], people=[], chosen=null, frame=0;
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
for(const g of GARAGES){const b=document.createElement("button");b.type="button";b.textContent=g.name;b.dataset.branch=g.id;b.onclick=()=>switchBranch(g.id);$("branches").append(b)}
function fillUI(){
 const g=layoutFor(branch);
 [...$("branches").children].forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.branch===branch)));
 $("viewtitle").textContent=g.name;$("viewsub").textContent=g.concept;
 $("metrics").replaceChildren();
 for(const [value,label] of [[g.parking,"Turargoh"],[g.charge,"Zaryad joyi"],[g.service,"Servis posti"],[8,"Demo jamoa"]]){
  const d=document.createElement("div"),b=document.createElement("b"),s=document.createElement("span");b.textContent=value;s.textContent=label;d.append(b,s);$("metrics").append(d)
 }
 $("staff").replaceChildren();
 for(const member of demoStaff(branch)){const row=document.createElement("button"),img=document.createElement("span"),text=document.createElement("span"),small=document.createElement("small");row.className="staff-row";img.className="avatar";img.textContent=member.role.slice(0,2).toUpperCase();text.textContent=member.name;small.textContent=member.role;text.append(small);row.append(img,text);row.onclick=()=>select(member.name,member.role+" · sintetik xodim");$("staff").append(row)}
}
function select(name,detail){$("entity").textContent=name;$("detail").textContent=detail;$("selected").hidden=false}
$("close").onclick=()=>{$("selected").hidden=true;chosen=null};
function mat(color,roughness=.65,metalness=0,extra={}){return new T.MeshStandardMaterial({color,roughness,metalness,...extra})}
function box(w,h,d,m,x=0,y=0,z=0,parent=world){const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function cylinder(rt,rb,h,m,x,y,z,parent=world){const o=new T.Mesh(new T.CylinderGeometry(rt,rb,h,12),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function plane(w,d,m,x,z,y=.035,parent=world){const o=new T.Mesh(new T.PlaneGeometry(w,d),m);o.rotation.x=-Math.PI/2;o.position.set(x,y,z);o.receiveShadow=true;parent.add(o);return o}
function textureConcrete(){
 const c=document.createElement("canvas");c.width=c.height=256;const ctx=c.getContext("2d");ctx.fillStyle="#969da1";ctx.fillRect(0,0,256,256);let s=7;
 for(let i=0;i<13000;i++){s=s*16807%2147483647;const x=s%256;s=s*16807%2147483647;const y=s%256;ctx.fillStyle=i%2?"rgba(255,255,255,.07)":"rgba(0,0,0,.055)";ctx.fillRect(x,y,1+(i%3),1)}
 ctx.strokeStyle="#93999d";ctx.lineWidth=2;ctx.strokeRect(0,0,256,256);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(13,9);t.anisotropy=4;t.encoding=T.sRGBEncoding;return t
}
function sign(text,w,h,x,y,z,rot=0,background="#102234",parent=world){
 const c=document.createElement("canvas");c.width=1024;c.height=256;const ctx=c.getContext("2d");ctx.fillStyle=background;ctx.fillRect(0,0,c.width,c.height);ctx.strokeStyle="#5e8fa7";ctx.lineWidth=6;ctx.strokeRect(5,5,1014,246);ctx.font="700 72px system-ui";ctx.fillStyle="#e7f7ff";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,512,132,970);
 const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,side:T.DoubleSide}));mesh.position.set(x,y,z);mesh.rotation.y=rot;parent.add(mesh);return mesh
}
function label(text,x,z,wide=11){const o=sign(text,wide,2.1,x,.07,z,0,"#243845");o.rotation.x=-Math.PI/2}
function line(x1,z1,x2,z2,color=0xf2f3ee,width=.15,y=.06){const dx=x2-x1,dz=z2-z1,o=box(width,.015,Math.hypot(dx,dz),mat(color,.9),(x1+x2)/2,y,(z1+z2)/2);o.rotation.y=Math.atan2(dx,dz);o.castShadow=false;return o}
function register(obj,name,detail){obj.userData.entity={name,detail};selectable.push(obj)}
function bounds(z){const hx=z.w/2,hz=z.d/2;line(z.x-hx,z.z-hz,z.x+hx,z.z-hz,0xe1bb58,.19);line(z.x-hx,z.z+hz,z.x+hx,z.z+hz,0xe1bb58,.19);line(z.x-hx,z.z-hz,z.x-hx,z.z+hz,0xe1bb58,.19);line(z.x+hx,z.z-hz,z.x+hx,z.z+hz,0xe1bb58,.19)}
const palette=[0xdce0e4,0x1b2631,0x879aab,0xeeeae3,0x30475a,0x8395a2,0xbac7cc];
function car(x,z,rot,i,role){
 const o=new T.Group();o.position.set(x,.045,z);o.rotation.y=rot;world.add(o);
 const bodyM=mat(palette[i%palette.length],.28,.65),glass=mat(0x263e50,.17,.45),rubber=mat(0x15191e,.98),metal=mat(0x98a6b4,.29,.8),trim=mat(0x1b222a,.5,.35);
 // Beveled extruded shape along X: a curved sedan profile with sloping bonnet and trunk.
 const shape=new T.Shape();shape.moveTo(-2.26,.19);shape.lineTo(-2.26,.56);shape.quadraticCurveTo(-2.15,.79,-1.92,.83);shape.lineTo(-1.12,.92);shape.quadraticCurveTo(-.72,1.48,-.25,1.48);shape.lineTo(.55,1.48);shape.quadraticCurveTo(1.04,1.39,1.35,1.00);shape.lineTo(2.12,.82);shape.quadraticCurveTo(2.29,.74,2.29,.43);shape.lineTo(2.29,.19);shape.closePath();
 const geo=new T.ExtrudeGeometry(shape,{depth:1.53,bevelEnabled:true,bevelThickness:.16,bevelSize:.1,bevelSegments:3,steps:1});geo.translate(0,0,-.765);
 const shell=new T.Mesh(geo,bodyM);shell.rotation.y=Math.PI/2;shell.castShadow=true;shell.receiveShadow=true;o.add(shell);
 // Panoramic roof, side glass and body accents.
 box(1.39,.055,1.05,glass,0,1.49,-.06,o);box(1.72,.20,.76,glass,0,1.21,.83,o).rotation.x=-.28;box(1.7,.17,.68,glass,0,1.18,-.87,o).rotation.x=.35;
 for(const side of [-1,1]){box(.025,.28,1.66,glass,side*.88,1.19,0,o);box(.035,.25,.065,trim,side*.894,1.19,.14,o);box(.13,.10,.24,bodyM,side*1.04,.98,.78,o);box(.04,.035,.28,trim,side*.93,.75,.22,o)}
 for(const side of [-1,1])for(const p of [-1.4,1.38]){const wheel=cylinder(.38,.38,.24,rubber,side*.84,.40,p,o);wheel.rotation.z=Math.PI/2;const rim=cylinder(.25,.25,.035,metal,side*.98,.4,p,o);rim.rotation.z=Math.PI/2}
 const head=mat(0xe5f8ff,.2,.2,{emissive:0xabcfff,emissiveIntensity:.8}),tail=mat(0xb32038,.3,.25,{emissive:0xdd203b,emissiveIntensity:.65});
 for(const side of [-1,1]){box(.50,.11,.07,head,side*.53,.73,-2.29,o);box(.52,.10,.07,tail,side*.53,.73,2.29,o)}
 box(1.45,.13,.04,trim,0,.4,-2.30,o);box(1.6,.06,.04,trim,0,.36,2.30,o);
 register(o,"DEMO-"+String(i+1).padStart(3,"0"),role+" · original konsept sedan");return o
}
function human(member,x,z,i){
 const o=new T.Group();o.position.set(x,0,z);world.add(o);const uniform=mat(member.role==="Mexanik"?0x233b4f:member.role==="Haydovchi"?0xe6ebed:0x5a7786,.9),pants=mat(0x19242d,.9),skin=mat(0xc39270,.88),shoe=mat(0x14171b,.9);
 const torso=box(.49,.62,.29,uniform,0,1.23,0,o);torso.geometry.translate(0,0,0);
 cylinder(.12,.13,.1,skin,0,1.58,0,o);const head=new T.Mesh(new T.SphereGeometry(.21,12,8),skin);head.scale.set(.80,1,.8);head.position.y=1.78;head.castShadow=true;o.add(head);
 const hair=new T.Mesh(new T.SphereGeometry(.18,10,7,0,Math.PI*2,0,Math.PI/2),mat(0x352a27));hair.position.y=1.80;o.add(hair);
 for(const side of [-1,1]){cylinder(.079,.085,.54,uniform,side*.31,1.20,.03,o).rotation.z=side*.15;cylinder(.085,.09,.65,pants,side*.13,.46,0,o);box(.20,.14,.33,shoe,side*.13,.075,.045,o)}
 register(o,member.name,member.role+" · KONSEPT demo");people.push({o,x,z,i});return o
}
function building(g){
 const w=g.width,d=g.depth,steel=mat(0x405464,.37,.65),wall=mat(0x98a8ad,.72),dark=mat(0x253748,.52,.35),glass=mat(0x79a9c3,.23,.35,{transparent:true,opacity:.35,depthWrite:false});
 const concrete=new T.MeshStandardMaterial({color:0xb1b7b7,map:textureConcrete(),roughness:.95});plane(w+14,d+12,mat(0x3b454a,.95),0,0,-.025);plane(w,d,concrete,0,0,0);for(let x=-w/2;x<=w/2;x+=8)line(x,-d/2,x,d/2,0x929b9c,.04,.015);for(let z=-d/2;z<=d/2;z+=8)line(-w/2,z,w/2,z,0x929b9c,.04,.015);
 // Open-roof viewing cutaway. Back wall and side walls with steel frame and glass panels.
 box(w,5.6,.30,wall,0,2.8,-d/2);box(.30,2.0,d,wall,-w/2,1,0);box(.30,2.0,d,wall,w/2,1,0);
 for(let x=-w/2;x<=w/2+.1;x+=w/8){box(.38,8,.38,steel,x,4,-d/2+1);if(x>-w/2&&x<w/2)box(.28,8,.28,steel,x,4,d/2-1)}
 for(let z=-d/2;z<=d/2+.1;z+=d/6){for(const side of [-1,1]){box(.37,8,.37,steel,side*w/2,4,z);box(.17,.20,d/6-1,steel,side*w/2,6.8,z+d/12);if(z<d/2-1)box(.13,4,d/6-1,glass,side*w/2,4,z+d/12)}}
 box(w,.34,.45,steel,0,8,-d/2+1);box(w,.35,.45,steel,0,8,d/2-1);box(w,.34,.55,dark,0,4.9,-d/2+.25);
 for(let x=-w/2+8;x<w/2;x+=12){box(9,.13,.16,mat(0xd5edff,.45,0,{emissive:0xb6ddff,emissiveIntensity:.8}),x,7.3,-d/2+2)}
 sign("NOVACORE  /  "+g.name.toUpperCase(),Math.min(28,w*.40),3.2,0,3.7,-d/2+.22);
 const o=g.zones.office;box(o.w,.25,o.d,mat(0x8f9aa3,.8),o.x,.15,o.z);box(o.w,3,.18,wall,o.x,1.75,o.z-o.d/2);box(o.w,.18,.18,steel,o.x,3.3,o.z+o.d/2);
 for(let k=0;k<6;k++){const x=o.x-o.w/2+k*o.w/5;box(.12,3,.12,steel,x,1.8,o.z+o.d/2);if(k<5)box(o.w/5-.14,2.75,.08,glass,x+o.w/10,1.8,o.z+o.d/2)}
 for(let k=0;k<4;k++){const x=o.x-o.w/2+4+k*5;box(3.2,.11,1.3,mat(0xb9b5ae,.7),x,.86,o.z);for(const side of [-1,1])box(.09,.85,.09,steel,x+side*1.3,.43,o.z);box(.75,.46,.08,dark,x,1.12,o.z-.30);box(.66,.33,.025,mat(0x447e9b,.2,0,{emissive:0x397291,emissiveIntensity:.45}),x,1.13,o.z-.245);box(.65,.09,.72,dark,x,.51,o.z+1.2)}
 sign("OPERATSION OFIS",14,2,o.x,3.75,o.z+o.d/2+.09);
 const showroom=g.zones.showroom;plane(showroom.w,showroom.d,mat(0xd5d7d6,.35,.05),showroom.x,showroom.z,.035);bounds(showroom);for(let j=0;j<3;j++){const a=showroom.x-8+j*8;const p=cylinder(3.0,3.0,.12,mat(0x354957,.5,.35),a,.09,showroom.z);car(a,showroom.z,Math.PI/9,j,"Showroom");}
 sign("SHOWROOM",12,2,showroom.x,4,showroom.z-showroom.d/2+.1);
 const ch=g.zones.charge;plane(ch.w,ch.d,mat(0x657e79,.8),ch.x,ch.z,.035);bounds(ch);label("EV ZARYAD MARKAZI",ch.x,ch.z-ch.d/2+2,16);
 const cols=Math.ceil(g.charge/2);
 for(let k=0;k<g.charge;k++){const row=k<cols?0:1,col=k%cols,x=ch.x-ch.w/2+2.4+(col+.5)*(ch.w-4.8)/cols,z=ch.z+(row?6:-6);line(x-1.45,z-2.8,x-1.45,z+2.8,0xf0f3ec,.12);line(x+1.45,z-2.8,x+1.45,z+2.8,0xf0f3ec,.12);box(.63,1.48,.45,dark,x,.75,z-3.2);box(.42,.32,.035,mat(0x4eeeb5,.25,0,{emissive:0x37b88b,emissiveIntensity:.8}),x,1.18,z-2.965);if(k%4!==0)car(x,z,0,k+10,"Zaryadlash");}
 const svc=g.zones.service;plane(svc.w,svc.d,mat(0x71808a,.9),svc.x,svc.z,.034);bounds(svc);label("TEXNIK SERVIS",svc.x,svc.z-svc.d/2+2,12);
 const sc=Math.ceil(g.service/2);
 for(let k=0;k<g.service;k++){const row=k<sc?0:1,col=k%sc,x=svc.x-svc.w/2+2.7+(col+.5)*(svc.w-5.4)/sc,z=svc.z+(row?6:-5);plane(3.9,5.8,mat(0x3a4750,.85),x,z,.05);for(const side of [-1,1]){box(.22,2.75,.22,mat(0x274b68,.65,.3),x+side*1.7,1.38,z);box(.95,.11,.18,mat(0xe9ba48,.75),x+side*1.25,.2,z)}if(k%2===0)car(x,z,0,k+30,"Servis");box(.85,.75,.45,mat(0x993d35,.5,.15),x,.38,z-3.1)}
 const park=g.zones.parking;plane(park.w,park.d,mat(0x65717a,.91),park.x,park.z,.04);bounds(park);
 const n=Math.ceil(g.parking/2);
 for(let i=0;i<g.parking;i++){const row=i<n?0:1,col=i%n,x=park.x-park.w/2+2+(col+.5)*(park.w-4)/n,z=park.z+(row?4.3:-4.3);
 line(x-1.45,z-3,x-1.45,z+3,0xe9e9df,.11);line(x+1.45,z-3,x+1.45,z+3,0xe9e9df,.11);if(i%5!==0)car(x,z,row?Math.PI:0,50+i,"Turargoh")}
 label("KATTA TURARGOH",0,park.z-park.d/2+1,16);
 // Traffic lanes and gate at front.
 for(let x=-w/2+8;x<w/2;x+=5)line(x,17,x+2.6,17,0xf0e9d1,.16);
 box(9,.25,.25,mat(0xece9dc),0,1.1,d/2+1);box(.5,1.3,.5,steel,-4.3,.65,d/2+1);sign("KIRISH",6,1.5,0,3.0,d/2-1);
 const locations=[[o.x,o.z+3],[o.x-4,o.z+3],[o.x+4,o.z+3],[svc.x,svc.z],[svc.x+3,svc.z+2],[showroom.x,showroom.z+5],[0,park.z-3],[ch.x,ch.z]];
 demoStaff(g.id).forEach((member,i)=>human(member,locations[i][0],locations[i][1],i));
 // Practical light points; limit active area lights for mobile performance.
 for(const [x,z] of [[-w*.24,-d*.23],[w*.24,-d*.23],[-w*.20,d*.23],[w*.20,d*.23]]){const l=new T.PointLight(0xcde5ff,.1,65,2);l.position.set(x,7.8,z);scene.add(l);lamps.push(l);box(7,.09,.30,mat(0xe0f2ff,.3,0,{emissive:0xd2e8ff,emissiveIntensity:.85}),x,7.9,z)}
}
function clearWorld(){
 for(const l of lamps)scene.remove(l);lamps=[];people=[];selectable=[];
 if(world){world.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const m=o.material;if(m.map)m.map.dispose();m.dispose()}});scene.remove(world)}
 world=new T.Group();scene.add(world);
}
function lightMode(){if(!scene)return;scene.background=new T.Color(night?0x071420:0x8ca4b3);scene.fog=new T.Fog(night?0x071420:0x8ca4b3,150,370);sun.intensity=night?.18:2.0;ambient.intensity=night?.85:1.65;for(const l of lamps)l.intensity=night?2.7:.12;$("day").setAttribute("aria-pressed",String(!night));$("night").setAttribute("aria-pressed",String(night))}
function cameraView(which){if(!camera)return;const g=layoutFor(branch);let x=0,z=0,height=85,distance=110;if(which!=="aerial"){const zone=g.zones[which];if(!zone)return;x=zone.x;z=zone.z;height=19;distance=27}
 camera.position.set(x+distance*.70,height,z+distance);controls?.target.set(x,0,z);camera.lookAt(x,0,z);controls?.update()}
function switchBranch(id){branch=id;fillUI();$("selected").hidden=true;if(!renderer)return;clearWorld();building(layoutFor(branch));lightMode();cameraView("aerial")}
$("camera").onclick=e=>{const b=e.target.closest("button[data-view]");if(b)cameraView(b.dataset.view)};
$("day").onclick=()=>{night=false;lightMode()};$("night").onclick=()=>{night=true;lightMode()};
function start(){
 if(!T){$("load").textContent="3D kutubxonasi yuklanmadi. Internet yoki lokal asset server kerak. Konsept sig‘imi va jamoa kartalari mavjud.";return}
 try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:"high-performance"});}catch(e){$("load").textContent="Ushbu qurilmada WebGL ishlamadi. 3D sahna mavjud emas; demo ma’lumot kartalari saqlanadi.";return}
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 scene=new T.Scene();camera=new T.PerspectiveCamera(47,1,.5,500);$("scene").append(renderer.domElement);$("load").hidden=true;
 ambient=new T.HemisphereLight(0xddecff,0x49515b,1.65);scene.add(ambient);sun=new T.DirectionalLight(0xfff1d8,2);sun.position.set(55,92,40);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-86;sun.shadow.camera.right=86;sun.shadow.camera.top=85;sun.shadow.camera.bottom=-85;sun.shadow.camera.far=230;sun.shadow.normalBias=.045;scene.add(sun);
 if(T.OrbitControls){controls=new T.OrbitControls(camera,renderer.domElement);controls.enableDamping=!reduced;controls.maxPolarAngle=Math.PI/2-.08;controls.minDistance=8;controls.maxDistance=230;}
 else $("load").hidden=true;
 new ResizeObserver(()=>{const el=$("scene");camera.aspect=el.clientWidth/Math.max(1,el.clientHeight);camera.updateProjectionMatrix();renderer.setSize(el.clientWidth,el.clientHeight)}).observe($("scene"));
 const ray=new T.Raycaster();let down=null;renderer.domElement.addEventListener("pointerdown",e=>{down=[e.clientX,e.clientY]});renderer.domElement.addEventListener("pointerup",e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;const r=renderer.domElement.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);const hits=ray.intersectObjects(selectable,true);if(hits.length){let o=hits[0].object;while(o&&!o.userData.entity)o=o.parent;if(o)select(o.userData.entity.name,o.userData.entity.detail)}});
 renderer.domElement.addEventListener("webglcontextlost",e=>{e.preventDefault();cancelAnimationFrame(frame);$("load").hidden=false;$("load").textContent="3D grafik aloqasi uzildi. Sahifani qayta oching."});
 switchBranch(branch);const loop=t=>{frame=requestAnimationFrame(loop);if(!reduced)for(const p of people){const a=t*.00038+p.i;p.o.position.x=p.x+Math.sin(a)*.48;p.o.position.z=p.z+Math.cos(a)*.25;p.o.rotation.y=Math.sin(a)*.25}controls?.update();renderer.render(scene,camera)};frame=requestAnimationFrame(loop)
}
fillUI();start();
