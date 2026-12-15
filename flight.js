'use strict';
// Coordinates are metres east and south of Lund. Scale the Mercator plane
// to the local survey once, so the farmland and the photographs share a lens.
const earthSpan=40075016.68557849*cos(60.10123*PI/180);
const lundUV={x:.5+11.23698/360,y:.5-Math.asinh(Math.tan(60.10123*PI/180))/TAU};
const tileSpan=level=>earthSpan/(2**level);
const maxExtent=p=>Math.max(abs(p.x),abs(p.y));
const ramp=(a,b,v)=>progress(Math.log(a),Math.log(b),Math.log(v));
const slope=s=>mix(K,1,ramp(1.65,.086,s));
const photographMix=s=>ramp(.37,.062,s);
const norwayScale=()=>Math.min(W/1900000,H/2420000);
function zoomFloor(){return mappedRide()?norwayScale()/baseScale:.625}
function zoomCeiling(){
 if(!mappedRide()||!flight.free)return 2.35;
 // The satellite can support a painted landscape beyond our survey, but
 // individual trees and buildings are modelled only in the rideable valley.
 return mix(2.35,Math.max(.92,W/1250,H/1080)/baseScale,progress(2500,3200,maxExtent(flight.free)));
}

// Corresponding centrelines for the two staggered junctions in the print.
// All other roads, including the outer ends of these approaches, coincide.
let ties;
function surveyTies(){
 const pts=i=>realPoints(regionData.routes.ways[i][2]);
 const join=(a,b)=>a.concat(b.slice(1));
 const east=pts(36),west=join(pts(32),pts(65)),north=pts(33);
 const south=[37,481,483].map(pts).reduce(join).concat(pts(480).reverse().slice(1));
 return new Map([
  [0,join(pts(31),pts(34))],[1,east.slice(0,12)],[37,east.slice(11)],
  [2,west.slice(0,4).reverse()],[65,west.slice(3)],
  [3,north.slice(0,6).reverse()],[36,north.slice(5)],
  [4,south.slice(0,-6)],[479,south.slice(-7).reverse()]
 ].map(([id,points])=>[id,makePath(points)]));
}
function surveyedPoint(bike){
 const p=bike.pos;
 if(worldSeed!==HYBRID)return p;
 const road=bike.road,path=(ties??=surveyTies()).get(road.d>>1);
 const state=bike.save(),rev=road.d&1;
 if(state.arc){
  // Both incoming and outgoing roads have the same offset at their join.
  const point=path?path.at(rev?path.total:0):road.at(0);
  const a=road.at(0);
  return {x:p.x+point.x-a.x,y:p.y+point.y-a.y};
 }
 if(!path)return p;
 const t=state.s/road.total;
 return path.at((rev?1-t:t)*path.total);
}
function groundPoint(bike,s){
 const f=photographMix(s);
 return f?toward(bike.pos,surveyedPoint(bike),f):bike.pos;
}
function zoomStep(current,target,dt,maxRate){
 // Interpolate in stops, with a bounded flight speed on long trips.
 const delta=Math.log(target/current),limit=dt*maxRate;
 if(abs(delta)<.0008)return target;
 return current*Math.exp(clamp(delta*(1-Math.exp(-dt*11)),-limit,limit));
}
const flight={
 free:null,anchor:null,trip:null,auto:false,mode:'',
 reset(){
  this.free=this.anchor=this.trip=null;this.auto=false;this.mode='';
  $('airCredit').hidden=true;$('ruler').hidden=true;
  this.opacity=null;$('tint').style.opacity='';
 },
 interrupt(){
  if(this.trip||this.auto)zoom=z;
  this.trip=null;this.auto=false;
 },
 flyOut(){
  this.interrupt();this.anchor=null;
  if(this.free){this.home(true);return}
  this.auto=true;adjustZoom(zoomFloor());
 },
 home(wide=false){
  this.interrupt();this.anchor=null;
  offset.x=offset.y=0;
  const end=wide?zoomFloor():1;
  if(this.free){
   // Pull back far enough to keep the old focus and the bicycle in the
   // same frame. Pan across at that altitude before descending again.
   const d=dist(this.free,rider.pos),peak=Math.max(zoomFloor(),Math.min(z,end,Math.min(W,H)*.55/(d+1)/baseScale));
   this.trip={origin:{...this.free},peak,end,t:0};
  }
  this.auto=true;zoom=end;zoomButtons();
 },
 toggle(){
  if(this.free||z<.22||this.auto&&zoom<.22)this.home();
  else this.flyOut();
 },
 setAnchor(x,y){
  if(!cam)return;
  this.free={x:cam.x,y:cam.y};
  this.anchor={x,y,u:cam.x+(x-W/2)/scale,v:cam.y+(y-H/2)/(scale*slope(scale))};
  offset.x=offset.y=0;
 },
 move(dt){
  if(this.trip){
   const trip=this.trip,peak=trip.peak;
   if(z!==peak)z=zoomStep(z,peak,dt,reduce?10:3.1);
   else{
    trip.t+=dt/(reduce?.15:.72);
    if(trip.t>=1){this.free=this.trip=null;zoom=trip.end}
   }
  }else{
   zoom=clamp(zoom,zoomFloor(),zoomCeiling());
   // A pinch is already continuous. Follow the fingers on the next frame
   // instead of running a second easing animation behind them.
   z=touchPoints.size>1?zoom:zoomStep(z,zoom,dt,this.auto&&!reduce?2.28:6.5);
   if(z===zoom)this.auto=false
  }
 },
 follow(s){
  const p=groundPoint(rider,s),t=ramp(norwayScale()*4.6,norwayScale(),s);
  // Ease north to fit Finnmark while keeping the rider in southern Norway.
  return {x:p.x+362000*t,y:p.y-717000*t};
 },
 project(){
  const t=ramp(.84,.27,z);
  const target=toward(cam,this.follow(scale),t),free=this.free;
  if(free){
   if(this.trip)Object.assign(free,toward(this.trip.origin,target,progress(0,1,this.trip.t)));
   const a=this.anchor;
   if(a){
    free.x=a.u-(a.x-W/2)/scale;
    free.y=a.v-(a.y-H/2)/(scale*slope(scale));
   }
   cam.x=free.x=clamp(free.x,-1100000,1500000);
   cam.y=free.y=clamp(free.y,-1950000,820000);
   if(z===zoom&&!touchPoints.size)this.anchor=null;
  }else{
   cam.x=target.x;cam.y=target.y;
  }
  const opacity=1-.91*ramp(1.7,.018,scale);
  if(this.opacity!==opacity){this.opacity=opacity;$('tint').style.opacity=String(opacity)}
 },
 hud(){
  const back=!!this.free||z<.22||this.auto&&zoom<.22;
  const mode=back?'bike':'globe';
  if(this.mode!==mode){
   this.mode=mode;
   const label=back?'Return to cyclist':'Zoom out to Norway';
   icon('fly',mode,label);$('fly').title=label+' (Z)';
  }
  const ruler=$('ruler');
  ruler.hidden=!cam||z>=.59;
  if(!ruler.hidden){
   const lat=Math.atan(Math.sinh(TAU*(.5-lundUV.y-cam.y/earthSpan)));
   const mpp=40075016.68557849*cos(lat)/earthSpan/scale;
   const max=mpp*(W<620?74:104),pow=10**Math.floor(Math.log10(max));
   const length=pow*(max/pow>=5?5:max/pow>=2?2:1);
   ruler.style.width=(length/mpp)+'px';
   const label=length>=1000?length/1000+' km':length+' m';
   if(ruler.textContent!==label)ruler.textContent=label;
  }
  zoomButtons();
 }
};
