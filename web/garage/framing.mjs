// Perspective fit: project the eight corners onto the three camera axes.
// Leave extra clearance above and below for HUD labels.
export function fitGarage(w,d,aspect,fov=47){
 const yaw=.52, pitch=.64, c=Math.cos(pitch),s=Math.sin(pitch);
 const tan=Math.tan(fov*Math.PI/360);
 let distance=0;
 for(const x of [-w/2,w/2])for(const y of [-5,5])for(const z of [-d/2,d/2]){
   const horizontal=x*Math.cos(yaw)-z*Math.sin(yaw);
   const forward=x*Math.sin(yaw)+z*Math.cos(yaw);
   const vertical=y*c-forward*s;
   distance=Math.max(distance,forward*c+y*s+Math.max(Math.abs(horizontal)/(.91*aspect*tan),Math.abs(vertical)/(.77*tan)));
 }
 return [distance*c*Math.sin(yaw),4+distance*s,distance*c*Math.cos(yaw)];
}
export function branchFromHash(hash,branches){
 return branches.find(b=>'#'+b.id===hash)?.id ?? 'salar';
}
