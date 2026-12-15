'use strict';
const $=id=>document.getElementById(id);
const stage=$('stage'),canvas=$('land'),ctx=canvas.getContext('2d',{alpha:false});
const study=$('study'),guide=$('guide'),picture=$('picture'),controls=$('interface');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
// Keep older saves intact, and only offer rides in the illustrated valley.
const routeKey='lundHybridRide-1',previousKey='lundHybridReturn-1';
// The clock runs at three times the indicated cycling pace. Route geometry
// and distance counters stay in map metres.
const paceScale=3,defaultCruise=20,maxCruise=40,paceSteps=[4,7,10,13,17,20,25,30,40];
const rideSpeed=kmh=>kmh*paceScale/3.6;
const indicatedSpeed=mps=>Math.round(mps*3.6/paceScale);
function readRoute(key){
 try{
  const state=JSON.parse(localStorage.getItem(key));
  if(state?.ride){
   if(state.ride.seed!==HYBRID)return null;
   if(!state.ride.layout)state.ride=relocateHybrid(state.ride);
   if(key==='lundCountryRide-4'||key==='lundReturn-4')state.cruise=defaultCruise;
  }
  return state;
 }catch(_){return null}
}
// The title view is a preview. It never takes ownership of the save slot.
const savedState=readRoute(routeKey)||readRoute('lundCountryRide-4');
let savedRide=savedState?.ride?savedState:null;
let atPainting=true,leavingPainting=false,coverDirty=true;
const opening=$('opening');
let previousRide=readRoute(previousKey)||readRoute('lundReturn-4');
const mapsDialog=$('mapsDialog'),atlasDialog=$('atlasDialog');
let farmView=false;
const timePanel=$('timePanel'),timeButton=$('sky'),hourSlider=$('hour');
const seasonPanel=$('seasonPanel'),seasonButton=$('season');
const daySeconds=12*60;
let hour=openingHour;
let holdTime=!!savedRide?.holdTime,light=climate.sky(),scrubbing=false,lastMinute=-1;
worldSeed=HYBRID;
let rider=newRide(),cruise=clamp(savedRide?.cruise||defaultCruise,2,maxCruise),zoom=1,z=1;
let paused=true,speed=0,up=false,down=false;
let H,W,dpr,fullDpr,scale,baseScale,clock=0,phase=0,cam,offset={x:0,y:0},drag=false,current=0;
let bare=false,markers=[],toastTimer,lastUpdate=-50,lastSave=0,lastTick=0,frameToken,started=false;
let birdStart=5,swifts=[],lastLocality='',previewEdge,previewOptions=[];
const touchPoints=new Map();
let initialDist=0,initialZoom=1;
function routeState(){return {ride:rider.save(),life:valleyLife.save(),climate:climate.save(),zoom:flight.free?1:zoom,cruise,paused,hour,holdTime}}
function saveRide(){
 if(!started||atPainting)return;
 savedRide=routeState();
 try{localStorage.setItem(routeKey,JSON.stringify(savedRide))}catch(_){}
}
// Only the terrain canvas changes resolution. Keep the controls, gesture
// coordinates and camera in CSS pixels, and restore detail as motion ends.
function setResolution(ratio){
 dpr=ratio;
 const w=Math.round(W*dpr),h=Math.round(H*dpr);
 if(canvas.width!==w)canvas.width=w;
 if(canvas.height!==h)canvas.height=h;
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';
}
function size(){
 W=stage.clientWidth;H=stage.clientHeight;
 if(!W||!H)return;
 fullDpr=Math.min(window.devicePixelRatio||1,W<=800?2.25:1.75,Math.sqrt(4650000/(W*H)));
 const tint=$('tint');
 tint.width=384;tint.height=320;edgeShade(tint.getContext('2d'),384,320);
 setResolution(fullDpr);
 baseScale=Math.max(W/194,H/175,Math.min(6.2,Math.max(4.2,W/184)));
 if(W<710&&H>W)baseScale=Math.max(4.1,H/185);
 // Keep both farmyards in the frame. A portrait display sees farther up the lane.
 if(paintedStart())baseScale=6.5*Math.max(H/2050,Math.min(Math.max(W/1080,H/930),W/860,H/836));
 if(atPainting||leavingPainting)frameOpening();
}
function districtName(){
 if(worldSeed===HYBRID&&!rider.road.name)return 'Painted valley';
 if(mappedRide())return rider.road.name||'Ullensaker';
 let e=rider.road,x=Math.floor(((e.i+e.nx)/2+1.5)/3),y=Math.floor(((e.j+e.ny)/2+1.5)/3);
 const prefix=['Björk','Åker','Berg','Furu','Väster','Lind','Haga','Gran','Sol','Vik','Öster','Hök','Ek','Äng','Kvarn','Norr','Söder','Rönn','Sten','Bäck','Sjö','Udd','Sand','Tall'];
 const suffix=['by','vik','lunda','holm','ås','fors','torp','dala','hult','backa','gård','näs','lund','sjö','bro','hamn'];
 if(worldSeed===LUND&&x===0&&y===0)return 'Nedre';
 if(worldSeed===14&&x===0&&y===0)return 'Björkby';
 return prefix[hash(x,y,12)%prefix.length]+suffix[hash(x,y,115)%suffix.length];
}
function toast(s,ms=1600){clearTimeout(toastTimer);$('toast').textContent=s;$('toast').classList.add('on');toastTimer=setTimeout(()=>$('toast').classList.remove('on'),ms)}
function icon(el,name,label){$(el).querySelector('use').setAttribute('href','#i-'+name);$(el).setAttribute('aria-label',label)}
function rideBlocked(){return guide.open||picture.open||study.open||mapsDialog.open||atlasDialog.open||document.hidden}
function refresh(){
 $('mapControl').title=mappedRide()?'Route map (G)':'Maps (G)';
 $('guideMaps').title=$('mapControl').title;
 $('way').hidden=paused;
 const action=paused?'Resume riding':'Stop the bike';
 icon('go',paused?'play':'pause',action);
 $('go').title=action+' (Space)';
 $('left').setAttribute('aria-pressed',rider.signal===-1);
 $('right').setAttribute('aria-pressed',rider.signal===1);
 $('cruise').value=cruise;$('speedSetting').value=cruise+' km/h';
 $('fly').hidden=$('flightKeys').hidden=!mappedRide();
 zoomButtons();
}
function play(){
 globalThis.lundStats?.transition();
 paused=!paused;
 globalThis.lundStats?.event(paused?'lund_paused':'lund_resumed');
 if(paused){speed=0;up=down=false}
 refresh();tickHUD();saveRide();
}
function clearKeys(){up=down=false}
function choose(s){
 let d=(rider.signal===s?0:s);rider.choose(d);refresh();
 if(d&&(mappedRide()?!rider.options.some(o=>o.rel===d):!exits(rider.road.nx,rider.road.ny,(rider.road.d+d+4)%4)))toast('Turning at the next available lane');
}
function uturn(){globalThis.lundStats?.event('lund_turn_around');rider.reverse();refresh();toast('Heading back',1050)}
function speedChange(n){cruise=clamp(n,2,maxCruise);refresh()}
function zoomButtons(){
 const lo=zoom<=zoomFloor()*1.00001,hi=zoom>=zoomCeiling()*.99999;
 if($('minus').disabled!==lo)$('minus').disabled=lo;
 if($('plus').disabled!==hi)$('plus').disabled=hi;
}
function adjustZoom(n){
 zoom=clamp(n,zoomFloor(),zoomCeiling());
 zoomButtons();
}
function zoomBy(factor){
 flight.interrupt();flight.anchor=null;
 adjustZoom(zoom*factor);
}
function showTime(open){
 if(open)showSeason(false);
 timePanel.hidden=!open;
 timeButton.setAttribute('aria-expanded',open);
 scrubbing=false;
 if(open){clearKeys();timeControls(true)}
 else saveRide();
}
function setTime(h){
 hour=solarTime(h);light=climate.sky();
 timeControls(true);saveRide();
}
setupSeasons();setupLighting();
function toggleBare(){closePickers();bare=!bare;stage.classList.toggle('bare',bare);controls.inert=bare}
function tickHUD(){
 timeControls();
 if(mappedRide()&&!atPainting&&!leavingPainting)flight.hud();
 let here=districtName();
 if(here!==lastLocality){
   lastLocality=here;$('locality').textContent=here;
   $('mapControl').setAttribute('aria-label',(mappedRide()?'Route map, ':'Maps, ')+here);
 }
 $('distance').textContent=(rider.meters/1000).toFixed(2);
 $('speed').textContent=indicatedSpeed(speed);
 let note='',e=rider.road,rem=rider.remaining,
 diff=mappedRide()?(rider.direction+4)%4:(rider.next-e.d+4)%4;
 if(paused||(mappedRide()&&!rider.signal&&rider.options.length===1))note='';
 else if(rider.signal||rem<72){
  if(rider.signal&&(mappedRide()?rider.direction!==rider.signal:diff===0))note=rider.signal===1?'Next available right':'Next available left';
  else note=(diff===1?'Right':diff===3?'Left':diff===2?'Turn around':'Straight')+'  ·  '+Math.max(0,Math.round(rem))+' m'
 }else if(rider.meters<50)note='Choose a turn or just pedal';
 if($('way').textContent!==note)$('way').textContent=note;
}
function setGuide(){
 closePickers();
 if(guide.open){guide.close();return}
 guide.classList.toggle('fromPainting',atPainting);
 $('previous').hidden=!previousRide?.ride;
 guide.showModal();clearKeys();saveRide();
 if(atPainting)$('duration').focus({preventScroll:true});
}
function changeRoute(seed,restore=null){
 if(!started)return;
 closePickers();
 if(!atPainting&&(restore||worldSeed!==LUND||rider.meters>1))rememberPrevious(routeState());
 finishOpening();
 worldSeed=seed;flight.reset();landscape.reset();
 if(restore)climate.restore(restore.climate);
 valleyLife.restore(restore?.life);
 farmView=seed===REAL&&!restore&&!reduce;
 markers=[];previewEdge=null;
 dropWorld();rider=newRide(restore?.ride);cam=null;clock=0;phase=0;
 birdStart=4;swifts=[];offset={x:0,y:0};clearKeys();
 zoom=z=restore?.zoom??(seed===REAL?.84:1);cruise=restore?.cruise??cruise;
 if(restore){
  hour=restore.hour??955/60;holdTime=!!restore.holdTime;
  paused=!!restore.paused;
 }else if(seed!==LUND)paused=reduce;
 light=climate.sky();
 speed=paused?0:rideSpeed(cruise);
 size();horizon.prepare();guide.close();refresh();timeControls(true);saveRide();tickHUD();onVisible();
}
function prepareMap(){
 if(guide.open)guide.close();
 if(atlasDialog.open)atlasDialog.close();
 closePickers();
 if(bare)toggleBare();
 clearKeys();touchPoints.clear();drag=false;
 saveRide();
}
function openMaps(){
 if(!started){pendingStart=openMaps;return}
 prepareMap();$('sources').open=false;
 mapsDialog.showModal();
}
function openRouteMap(){
 if(!mappedRide()||atPainting){openMaps();return}
 prepareMap();
 $('atlasTitle').textContent=worldSeed===HYBRID?'Painted valley':'Ullensaker';
 $('loopLength').textContent=worldSeed===HYBRID?'7.19 km loop':'7.16 km loop';
 $('atlasStreet').textContent=districtName();
 $('atlasHint').textContent='Tap a road to ride from there.';
 atlasDialog.showModal();
 drawAtlas($('atlas'),rider);
}
for(const dialog of [mapsDialog,atlasDialog])dialog.addEventListener('keydown',e=>{
 if(e.code==='KeyG'&&!e.repeat&&!e.metaKey&&!e.altKey&&!e.ctrlKey){
   e.preventDefault();dialog.close();
 }
});
function startLoop(seed){
 if(mapsDialog.open)mapsDialog.close();
 if(atlasDialog.open)atlasDialog.close();
 if(atPainting)rememberPrevious(savedRide);
 globalThis.lundStats?.beginRide('restart');
 changeRoute(seed);
}
$('maps').onclick=$('rideAbout').onclick=$('switchMap').onclick=openMaps;
$('mapControl').onclick=$('guideMaps').onclick=openRouteMap;
$('restartLoop').onclick=()=>startLoop(worldSeed);
$('atlas').onclick=e=>{
 const snap=atlasSnap($('atlas'),e.clientX,e.clientY);
 if(!snap){$('atlasHint').textContent='Try closer to a red or cream road.';return}
 const state=routeState();
 globalThis.lundStats?.event('lund_map_jump',{edge_id:snap.d});
 state.ride={seed:worldSeed,...snap,m:rider.meters};state.zoom=1;
 state.paused=false;
 atlasDialog.close();
 changeRoute(worldSeed,state);
};
function returnHome(){showPainting()}
$('home').onclick=$('startOver').onclick=returnHome;
$('previous').onclick=()=>{if(previousRide){
 globalThis.lundStats?.beginRide('previous');
 changeRoute(previousRide.ride.seed,previousRide);
}};
function toScreen(o){
 const k=mappedRide()&&!atPainting&&!leavingPainting?slope(scale):K;
 return {x:W*.5+(o.x-cam.x)*scale,y:H*.5+(o.y-cam.y)*scale*k};
}
function redrawSigns(c){
 markers=[];if(bare||rider.onTurn)return;
 const e=rider.road;
 if(rider.remaining*scale>Math.max(W,H)*1.04)return;
 let d=rider.next;
 if(paintedStart()&&rider.meters<19&&!rider.signal)return;
 if(previewEdge!==e){
   previewEdge=e;previewOptions=[];
   if(mappedRide())previewOptions=rider.options;
   else for(let rel of [-1,0,1]){
    let k=(e.d+rel+4)%4;if(!exits(e.nx,e.ny,k))continue;
    previewOptions.push({edge:edge(e.nx,e.ny,k),rel})
   }
 }
 if(!previewOptions.length||(mappedRide()&&previewOptions.length===1))return;
 let nearest=toScreen(e.at(e.total));
 if(nearest.x<-60||nearest.y<-60||nearest.x>W+60||nearest.y>H+60)return;
 for(let opt of previewOptions){
  const distMark=Math.min(opt.edge.total*.8,clamp(85/scale,10,24)),p=toScreen(opt.edge.at(distMark)),p2=toScreen(opt.edge.at(distMark+1));
  let on=d===opt.edge.d;
  let a=az(p,p2);
  if(p.x<-15||p.y<-15||p.x>W+15||p.y>H+15)continue;
  markers.push({p,side:opt.rel});
  c.save();c.translate(p.x,p.y);c.rotate(a);
  c.lineWidth=2.6;c.lineCap='round';c.lineJoin='round';
  c.beginPath();c.moveTo(-5,-7);c.lineTo(3,0);c.lineTo(-5,7);
  c.lineWidth=5.7;c.strokeStyle=on?'rgba(43,47,23,.59)':'rgba(54,48,23,.25)';c.stroke();
  c.strokeStyle=on?'#fffbdb':'#fff9ddaa';c.lineWidth=3;c.stroke();
  if(on){c.translate(9,0);c.beginPath();c.moveTo(-5,-7);c.lineTo(3,0);c.lineTo(-5,7);c.strokeStyle='#3b3722aa';c.lineWidth=5.7;c.stroke();c.strokeStyle='#fff8d2';c.lineWidth=3;c.stroke()}
  c.restore()
 }
}
function newBirds(){
 let p=rider.pos,from=Math.random()>.4?1:-1,a=(from===1?.25:2.92)+(Math.random()-.5)*1.25;
 birdStart=clock+14+Math.random()*18;
 swifts=Array.from({length:3+Math.floor(Math.random()*5)},(_,k)=>({
  p:along(p,a,-155-4*k,Math.sin(k*7.4)*16+10),
  a,phase:k*2.46,v:12+Math.random()*1.5,time:clock
 }))
}
function birds(c){
 if(reduce||light.night===1)return;
 for(let b of swifts){
  let t=clock-b.time;if(t>33)continue;
  let p=along(b.p,b.a,t*b.v,Math.sin(t*.8+b.phase)*3);
  let s=toScreen(p);if(s.x<-150||s.x>W+140||s.y<-130||s.y>H+130)continue;
  let tip=.75+.31*sin(13*t+b.phase)*Math.max(.08,sin(2*t+b.phase));
  for(let k=0;k<2;k++){
   c.save();c.globalAlpha=k?1-light.night:light.sun*light.strength;
   c.translate(s.x+scale*(k?0:9*light.dx),s.y+scale*(k?-10:9*light.dy));c.scale(scale,scale*K);c.rotate(b.a);
   c.beginPath();c.moveTo(-.22,-tip);c.quadraticCurveTo(.18,-.59,0,0);c.quadraticCurveTo(.18,.45,-.3,tip);c.lineTo(-.18,.35);c.lineTo(-.34,.02);c.lineTo(-.16,-.18);c.closePath();
   c.fillStyle=k?'#17221b':'#15190561';c.fill();c.restore();
  }
 }
}
function showView(clean=false){
 light=climate.sky();
 const c=ctx,p=rider.pos,a=rider.angle;
 if(atPainting||leavingPainting)paintOpeningView(c);
 else if(mappedRide()){
  if(!distantView(c,clean))return false;
 }else{
  c.setTransform(1,0,0,1,0,0);
  paintWindow(c,canvas.width,canvas.height,cam.x,cam.y,scale*dpr,z!==zoom||drag,light);
 }
 // The back buffer rounds to whole pixels, including at fractional DPRs.
 c.setTransform(dpr,0,0,dpr,(canvas.width-W*dpr)/2,(canvas.height-H*dpr)/2);
 if(!atPainting&&worldSeed===HYBRID){
   light=climate.foreground(light,!leavingPainting&&(z<=.47||maxExtent(cam)>=2660));
   valleyLife.draw(c,leavingPainting?progress(.26,.92,openingT):1);
 }
 if(atPainting||leavingPainting)drawPainting(c);
 if(atPainting){opening.classList.add('ready');return}
 const aerial=mappedRide()&&!leavingPainting;
 const s=toScreen(aerial?groundPoint(rider,scale):p);
 // Camera mode changes at the end of the intro, even without a zoom.
 // Only a genuine zoom out should shrink the rider into a map marker.
 const pullback=mappedRide()?ramp(.92,.36,z):0;
 const speck=pullback*ramp(2.25,.8,scale);
 markers=[];
 if(!clean&&!leavingPainting&&(!aerial||scale>2.2)){
   c.save();
   if(paintedStart()&&!rider.signal)c.globalAlpha=progress(19,23,rider.meters);
   if(aerial)c.globalAlpha*=progress(2.2,3.5,scale);
   redrawSigns(c);c.restore();
 }
 if(speck>0)drawSpeck(c,s,speck);
 if(speck===1)return;
 const riderScale=clamp(scale*2.48,mix(13,4,pullback*(1-progress(1,3.6,scale))),47);
 const cover=riderCover.capture(c,p,s,a,riderScale);
 const bike=cover?.target??c;
 bike.save();
 bike.globalAlpha=leavingPainting?progress(.055,.31,openingT):1-speck;
 if(cover)bike.setTransform(cover.unit,0,0,cover.unit,cover.cx,cover.cy);
 else{bike.translate(s.x,s.y);bike.scale(riderScale,riderScale)}
 drawRider(bike,a,phase,clamp(rider.curve*speed*.33,-1,1),speed>.3&&!down,speed,light,cover?.flush);
 bike.restore();
 cover?.flush('source-over');
 birds(c);
 climate.draw(c);
}
function photograph(){
 if(!started||rideBlocked())return;
 closePickers();
 showView(true);
 ctx.save();
 ctx.globalAlpha=Number($('tint').style.opacity||1);
 edgeShade(ctx,canvas.width,canvas.height);
 ctx.restore();
 if(!$('airCredit').hidden){
  ctx.save();
  const line='EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH';
  const credit='Contains modified Copernicus Sentinel data 2016 · NASA EOSDIS GIBS';
  ctx.fillStyle='#13281dd9';ctx.fillRect(0,H-37,W,37);
  ctx.fillStyle='#fff9e7';ctx.font='12px DM, sans-serif';ctx.textAlign='center';
  ctx.fillText(line,W/2,H-22,W-10);ctx.fillText(credit,W/2,H-7,W-10);ctx.restore();
 }
 const url=canvas.toDataURL('image/png');
 $('shotTitle').textContent=districtName()+' · '+clockFace(hour)+' · '+(rider.meters/1000).toFixed(2)+' km';
 $('photo').src=url;$('save').href=url;$('save').download=districtName()+'-'+Math.round(rider.meters)+'m-'+clockFace(hour).replace(':','')+'.png';
 picture.showModal();clearKeys()
}
// Measure completed ride frames against real elapsed time, including slow
// frames and stops at the roadside. Exclude menus and background tabs.
const frameMeter=(()=>{
 const key='lundShowFps',box=$('fps'),button=$('showFps'),value=$('frameRate');
 let start,frames=0,enabled=false;
 function reset(){start=undefined;frames=0}
 function set(on){
  enabled=on;box.hidden=!on;button.setAttribute('aria-checked',on);
  value.textContent='-';reset();
 }
 try{set(localStorage.getItem(key)==='1')}catch(_){}
 button.onclick=()=>{
  set(!enabled);
  try{localStorage.setItem(key,enabled?'1':'0')}catch(_){}
 };
 function tick(now){
  if(!enabled)return;
  if(start===undefined){start=now;return}
  frames++;
  if(now-start<500)return;
  const fps=String(Math.round(1000*frames/(now-start)));
  if(value.textContent!==fps)value.textContent=fps;
  start=now;frames=0;
 }
 return {tick,reset};
})();
function onVisible(){
 frameMeter.reset();
 lastTick=0;clearKeys();
 if(rideBlocked())saveRide()
}
function animate(now){
 frameToken=requestAnimationFrame(animate);
 if(!H||rideBlocked()||(atPainting&&!coverDirty)){lastTick=0;frameMeter.reset();return}
 coverDirty=false;
 let dt=Math.max(0,Math.min(.25,(now-(lastTick||now))/1000));lastTick=now;
 // The saved pause flag belongs to the bike. Only the title, dialogs
 // and a hidden tab suspend the world. The intro keeps its painted sky.
 if(!atPainting&&!leavingPainting){
  climate.tick(dt);
  if(!holdTime&&!scrubbing)hour=solarTime(hour+dt*24/daySeconds);
 }
 let moved=0;
 if(!paused&&!atPainting){
  let desired=down?0:rideSpeed(up?maxCruise:cruise);
  if(!leavingPainting&&rider.onTurn&&abs(rider.curve)>.12)desired=Math.min(desired,6.3);
  speed+=clamp(desired-speed,-(down?9:3.4)*dt,(up?4.4:3.1)*dt);
  let dx=dt*speed,oldSignal=rider.signal;
  rider.tick(dx);moved=dx;
  if(oldSignal!==rider.signal){
   if(oldSignal&&!rider.signal)globalThis.lundStats?.turn(oldSignal);
   refresh();
  }
  if(!down)phase+=dx*1.18;
 }
 if(!atPainting){
  clock+=dt;
  if(worldSeed===HYBRID)valleyLife.advance(dt,rider,light,moved>0);
  if(clock>birdStart&&!reduce&&light.night<.8)newBirds();
 }
 if(leavingPainting)advanceOpening();
 if(mappedRide()&&!atPainting&&!leavingPainting){
  flight.move(dt);
  if(z<.84&&!horizon.ready())z=.84;
 }else{
  z=mix(z,zoom,1-Math.exp(-dt*9));if(abs(z-zoom)<.002)z=zoom;
 }
 scale=atPainting||leavingPainting?openingViewScale():baseScale*z;
 let p=rider.pos,a=rider.angle;
 if(!drag){let f=Math.exp(-5.3*dt);offset.x*=f;offset.y*=f}
 if(!cam)cam={...p,ax:cos(a),ay:sin(a)};
 let follow=1-Math.exp(-3.45*dt);
 cam.ax=mix(cam.ax,cos(a),follow);cam.ay=mix(cam.ay,sin(a),follow);
 // The opening sets its own zoom. Only a later player zoom should
 // release the camera from the painting before the first junction.
 const zoomDelta=leavingPainting?0:abs(z-(cam.startZoom??1));
 const intro=atPainting?1:paintedStart()?(1-progress(23,43,rider.meters))*
   (1-progress(.03,.64,zoomDelta))*(1-progress(.1,.9,abs(a+.13))):0;
 cam.x=(1-intro)*(p.x+cam.ax*Math.min(12,W*.096/scale))-offset.x/scale;
 cam.y=(1-intro)*(p.y+cam.ay*Math.min(13,H*.13/scale/K))-offset.y/scale/K;
 if(farmView&&worldSeed===REAL){
   const stay=1-progress(17,57,rider.meters);
   // Keep the rider in view even on a very narrow screen or an early U-turn.
   const rx=W*.385/scale,ry=H*.35/scale/K;
   cam.x=mix(cam.x,clamp(-23,p.x-rx,p.x+rx)-offset.x/scale,stay);
   cam.y=mix(cam.y,clamp(3,p.y-ry,p.y+ry)-offset.y/scale/K,stay);
   if(!stay)farmView=false;
 }
 focusOpening(intro);
 if(mappedRide()&&!atPainting&&!leavingPainting)flight.project();
 if(showView()!==false&&!atPainting)frameMeter.tick(now);
 if(now-lastUpdate>90){tickHUD();lastUpdate=now;
  if(!paused&&!leavingPainting&&!cameraMoving()&&(!mappedRide()||z>=.72&&!flight.free))warmAhead(cam.x,cam.y,canvas.width,canvas.height,scale*dpr,cam.ax,cam.ay)
 }
 if(!atPainting&&globalThis.lundStats)globalThis.lundStats.frame(now,dt,moved,rider.road.d,z,z<=zoomFloor()*1.05);
 if(now-lastSave>3500){saveRide();lastSave=now}
}
$('go').onclick=play;$('left').onclick=()=>choose(-1);$('right').onclick=()=>choose(1);
$('back').onclick=uturn;
$('menu').onclick=setGuide;$('resume').onclick=()=>guide.close();
$('cruise').oninput=e=>speedChange(+e.target.value);$('pace').onclick=()=>{speedChange(paceSteps.find(n=>n>cruise)??paceSteps[0]);toast('Cruising at '+cruise+' km/h')};
$('minus').onclick=()=>zoomBy(mappedRide()?1/1.85:1/1.23);
$('plus').onclick=()=>zoomBy(mappedRide()?1.85:1.23);
$('fly').onclick=()=>flight.toggle();
$('backPhoto').onclick=()=>picture.close();
for(let el of [guide,picture,mapsDialog,atlasDialog]){el.addEventListener('close',onVisible);el.addEventListener('click',e=>{if(e.target===el){let b=el.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)el.close()}})}
window.addEventListener('keydown',e=>{
 if(rideBlocked()||e.altKey||e.ctrlKey||e.metaKey||!started)return;
 if(e.defaultPrevented)return;
 if(e.code==='KeyG'&&!e.repeat){e.preventDefault();openRouteMap();return}
 if(atPainting){openingKeys(e);return}
 if(e.code==='Escape'&&!seasonPanel.hidden){showSeason(false);seasonButton.focus();e.preventDefault();return}
 if(e.code==='Space'&&(seasonPanel.contains(e.target)||seasonButton===e.target))return;
 if(e.code==='Escape'&&!timePanel.hidden){showTime(false);timeButton.focus();e.preventDefault();return}
 if(!timePanel.hidden&&timePanel.contains(e.target)){
  if(e.target===hourSlider&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.code))return;
  if(e.code==='Space'&&e.target.tagName==='BUTTON')return;
 }
 if(e.code==='Space')e.preventDefault();
 if(e.repeat&&e.code!=='Equal'&&e.code!=='Minus')return;
 let fn=({ArrowLeft:()=>choose(-1),KeyA:()=>choose(-1),ArrowRight:()=>choose(1),KeyD:()=>choose(1),
 ArrowUp:()=>{up=true;if(paused)play()},KeyW:()=>{up=true;if(paused)play()},
 ArrowDown:()=>down=true,KeyS:()=>down=true,Space:play,KeyU:uturn,KeyP:photograph,KeyH:toggleBare,
 KeyC:openStudy,KeyL:()=>cycleLight(e.shiftKey?-1:1),Home:returnHome,
 KeyT:()=>{if(bare)toggleBare();showTime(timePanel.hidden);if(!timePanel.hidden)timeButton.focus()},
 Slash:setGuide,KeyI:setGuide,Escape:()=>{if(bare)toggleBare();else if(rider.signal)choose(0);else setGuide()},
 Equal:()=>zoomBy(mappedRide()?1.6:1.2),Minus:()=>zoomBy(mappedRide()?1/1.6:1/1.2),
 KeyZ:()=>{if(mappedRide())flight.toggle()},Digit0:()=>mappedRide()?flight.home():adjustZoom(1),
 ...Object.fromEntries(paceSteps.map((pace,i)=>['Digit'+(i+1),()=>speedChange(pace)]))})[e.code];
 if(fn){
  e.preventDefault();
  if(leavingPainting&&!['Space','KeyA','KeyD','ArrowLeft','ArrowRight','KeyW','ArrowUp'].includes(e.code))finishOpening();
  fn()
 }
});
window.addEventListener('keyup',e=>{if(e.code==='ArrowUp'||e.code==='KeyW')up=false;if(e.code==='ArrowDown'||e.code==='KeyS')down=false});
canvas.addEventListener('wheel',e=>{
 e.preventDefault();
 if(atPainting||leavingPainting||rideBlocked())return;
 const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?H:1);
 flight.interrupt();
 if(mappedRide()&&cam&&(flight.free||z<.48&&delta<0)){
  const x=e.clientX,y=e.clientY,p=toScreen(groundPoint(rider,scale));
  // A wheel gesture near the cyclist stays attached. Pointing elsewhere
  // on the overhead view selects that patch of country for the descent.
  if(flight.free||Math.hypot(x-W/2,y-H/2)>48&&Math.hypot(x-p.x,y-p.y)>Math.max(55,Math.min(W,H)*.12)){
   flight.setAnchor(x,y);
  }
 }
 const sensitivity=mappedRide()?(e.ctrlKey?.013:.0048):.0015;
 adjustZoom(zoom*Math.exp(clamp(-delta*sensitivity,-.86,.86)));
},{passive:false});
function midpoint(){
 const [a,b]=[...touchPoints.values()];return toward(a,b,.5);
}
function spread(){const [a,b]=[...touchPoints.values()];return Math.max(3,dist(a,b))}
document.addEventListener('pointerdown',e=>{
 if(timePanel.hidden&&seasonPanel.hidden)return;
 if(timePanel.contains(e.target)||timeButton.contains(e.target)||seasonPanel.contains(e.target)||seasonButton.contains(e.target))return;
 closePickers();
 if(e.target===canvas)e.stopPropagation();
},true);
canvas.onpointerdown=e=>{
 if(!started||!cam||atPainting||leavingPainting)return;
 canvas.setPointerCapture(e.pointerId);
 touchPoints.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,start:performance.now(),moved:false,dx:offset.x,dy:offset.y});
 if(touchPoints.size>1){
  for(const t of touchPoints.values())t.moved=true;
  flight.interrupt();initialDist=spread();initialZoom=zoom=z;
  const mid=midpoint();
  if(mappedRide()&&flight.free)flight.setAnchor(mid.x,mid.y);
 }
};
canvas.onpointermove=e=>{
 let t=touchPoints.get(e.pointerId);if(!t)return;
 t.x=e.clientX;t.y=e.clientY;
 if(touchPoints.size>1){
  const mid=midpoint(),ratio=spread()/initialDist;
  if(mappedRide()){
   if(!flight.anchor&&z<.48&&ratio>1.03&&Math.hypot(mid.x-W/2,mid.y-H/2)>55&&dist(mid,toScreen(groundPoint(rider,scale)))>60)flight.setAnchor(mid.x,mid.y);
   if(flight.anchor)Object.assign(flight.anchor,mid);
  }
  adjustZoom(initialZoom*Math.pow(ratio,mappedRide()?1.55:1));return;
 }

 if(Math.hypot(t.x-t.x0,t.y-t.y0)>6||t.moved){
  if(mappedRide()&&(flight.free||z<.67)){
   if(!t.moved||!flight.anchor){
    flight.interrupt();flight.setAnchor(t.x0,t.y0);
   }
   flight.anchor.x=t.x;flight.anchor.y=t.y;
  }else{
   offset.x=clamp(t.dx+t.x-t.x0,-W*.75,W*.75);
   offset.y=clamp(t.dy+t.y-t.y0,-H*.67,H*.67);
  }
  t.moved=true;drag=true;
 }
};
function release(e){
 let t=touchPoints.get(e.pointerId);if(!t)return;touchPoints.delete(e.pointerId);
 if(touchPoints.size){
  // Continue panning from the remaining finger, rather than from the
  // original midpoint. Never turn a pinch into a tap or a camera jump.
  if(flight.anchor)flight.project();
  flight.anchor=null;
  for(const p of touchPoints.values()){
   p.x0=p.x;p.y0=p.y;p.dx=offset.x;p.dy=offset.y;p.moved=true;
  }
  return;
 }
 drag=false;
 if(flight.anchor&&zoom===z){flight.project();flight.anchor=null}
 if(t.moved||e.type==='pointercancel')return;
 if(mappedRide()&&(z<.5||flight.free)&&!bare&&dist(t,toScreen(groundPoint(rider,scale)))<25){
  flight.home();return;
 }
 const hit=markers.find(m=>dist(m.p,t)<33);
 if(hit&&!bare){rider.choose(hit.side);refresh()}else toggleBare();
}
canvas.onpointerup=canvas.onpointercancel=release;
window.addEventListener('blur',()=>{clearKeys();saveRide();touchPoints.clear();drag=false});
window.addEventListener('pagehide',saveRide);document.addEventListener('visibilitychange',onVisible);
window.addEventListener('resize',size);
async function begin(){
 setupOpening();size();refresh();if(W<800)maxRaster=raster=8;
 await Promise.all([loadPaint(),typeof loadLocalTrees==='function'?loadLocalTrees():null,$('original').decode().catch(()=>{})]);
 if(!$('original').naturalWidth)opening.classList.add('no-print');
 else softPrint=featherPrint($('original'));
 // Load map previews while the first high-detail landscape is painting.
 horizon.prepare();
 await landscape.prepare(canvas.width,canvas.height,baseScale*z*dpr,Math.max(1,baseScale*z/openingScale),light);
 setupStudy();started=true;
 animate(performance.now());tickHUD();
 if(location.hash==='#compare')openStudy();
 else if(pendingStart)pendingStart();
 else if(location.hash==='#maps')openMaps()
}
begin()
