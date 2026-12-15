/* Source state is deliberately independent from fleet DEMO/live mode. */
export class MapQuality {
  constructor(source="Ko‘cha xaritasi") {
    this.source=source; this.reset();
  }
  reset(){this.loaded=0;this.failed=0;this.fallback=false;return this.state()}
  tileLoaded(){this.loaded++;return this.state()}
  tileFailed(){this.failed++;return this.state()}
  useFallback(){this.fallback=true;return this.state()}
  state(){
    if(this.fallback) return {quality:"fallback",label:"Soddalashtirilgan yo‘l grafigi — xarita plitkalari yuklanmadi",retry:true};
    if(this.failed>0) return {quality:"partial",label:this.source+" · ayrim plitkalar yuklanmadi",retry:true};
    if(this.loaded>0) return {quality:"ready",label:this.source+" · plitkalar yuklandi",retry:false};
    return {quality:"loading",label:this.source+" · yuklanmoqda",retry:false};
  }
}
export function mountMapQuality(container, {source, onRetry}={}){
  const tracker=new MapQuality(source);
  const panel=document.createElement("div");panel.className="map-quality";
  panel.setAttribute("role","status");panel.setAttribute("aria-live","polite");
  const text=document.createElement("span");
  const button=document.createElement("button");button.type="button";button.textContent="Qayta urinish";
  panel.append(text,button);container.append(panel);
  function render(){const s=tracker.state();panel.dataset.quality=s.quality;text.textContent=s.label;button.hidden=!s.retry}
  button.addEventListener("click",()=>{tracker.reset();render();onRetry?.()});
  render();
  return {tileLoaded(){tracker.tileLoaded();render()},tileFailed(){tracker.tileFailed();render()},
    useFallback(){tracker.useFallback();render()},reset(){tracker.reset();render()},destroy(){panel.remove()}};
}

// Original car silhouette for close zoom display (canvas, heading points north at zero).
// Source location, heading and freshness must be supplied by the actual map adapter.
export function drawVehicleMarker(ctx,{x,y,headingDeg=0,color="#4fd1c5",selected=false,stale=false,size=1}){
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(size)||size<=0||size>3)return false;
  ctx.save();ctx.translate(x,y);ctx.rotate((Number.isFinite(headingDeg)?headingDeg:0)*Math.PI/180);ctx.scale(size,size);
  ctx.globalAlpha=stale?.5:1;
  if(selected){ctx.fillStyle="#e7f2ff33";ctx.beginPath();ctx.arc(0,0,17,0,Math.PI*2);ctx.fill()}
  ctx.shadowBlur=4;ctx.shadowColor="#000a";ctx.shadowOffsetY=2;
  ctx.fillStyle="#111923";ctx.fillRect(-7,-8,3,6);ctx.fillRect(4,-8,3,6);ctx.fillRect(-7,5,3,6);ctx.fillRect(4,5,3,6);
  ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  ctx.beginPath();ctx.roundRect(-6,-12,12,24,4);ctx.fillStyle="#dce3e9";ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.stroke();
  ctx.fillStyle="#4b657e";ctx.beginPath();ctx.roundRect(-4,-6,8,6,1.5);ctx.fill();ctx.fillStyle="#30455b";ctx.fillRect(-4,3,8,4);
  ctx.fillStyle="#ffffff";ctx.fillRect(-4,-10,2,1.5);ctx.fillRect(2,-10,2,1.5);
  ctx.fillStyle="#e45464";ctx.fillRect(-4,9,2,1.3);ctx.fillRect(2,9,2,1.3);
  ctx.restore();return true;
}
