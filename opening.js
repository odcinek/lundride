'use strict';
// One timeline, in seconds. The title, painting and live view all use the
// same camera and the same animation frame, even on a slow device.
const openingHour=955/60, defaultOpeningSeconds=3, durationKey='lundOpeningSeconds';
let openingSeconds=defaultOpeningSeconds,openingT=0,openingScale=6.5,pendingStart=null,softPrint;
function setOpeningDuration(value){
  openingSeconds=clamp(Math.round(value*2)/2,1,10);
  $('duration').value=openingSeconds;
  $('seconds').value=openingSeconds+' s';
  $('duration').setAttribute('aria-valuetext',openingSeconds+(openingSeconds===1?' second':' seconds'));
}
function frameOpening(){
  const width=$('original').getBoundingClientRect().width;
  openingScale=width>0?6.5*width/1080:baseScale;
  // Carry the final magnification into the live camera. With reduced
  // motion, keep the framing fixed and let the dissolve do all the work.
  if(reduce)baseScale=openingScale;
  zoom=z=reduce?1:clamp(1.55*openingScale/baseScale,1,1.25);
  coverDirty=true;
}
function openingViewScale(){
  if(atPainting||openingT===0||reduce)return openingScale;
  const end=baseScale*z;
  // A cosine ramp on log magnification starts and ends at rest.
  const eased=.5-.5*cos(PI*openingT);
  return openingScale*Math.pow(end/openingScale,eased);
}
function focusOpening(intro){
  // Anchor the move on the cyclist. Gradually release the anchor as the
  // rider approaches the junction, independently of the transition time.
  if(leavingPainting){
    cam.pivot??=rider.pos;
    cam.startZoom=z;
    cam.startRatio=openingScale/(baseScale*z);
  }
  if(!cam.pivot||rider.meters>=38)return;
  const ratio=leavingPainting?openingScale/scale:cam.startRatio;
  const weight=intro*(1-ratio)*(1-progress(0,38,rider.meters));
  cam.x+=cam.pivot.x*weight;
  cam.y+=cam.pivot.y*weight;
}
function paintOpeningView(c){
  // Cache one wide landscape at the final resolution. At the end this
  // transform is exactly the regular ride camera's transform.
  const end=baseScale*z;
  const w=canvas.width,h=canvas.height,k=scale/end;
  c.setTransform(k,0,0,k,w*(1-k)/2,h*(1-k)/2);
  paintWindow(c,w,h,cam.x,cam.y,end*dpr,false,light,1/k);
}
// Leave the paint sharp. Only the outer edges of this copy are feathered,
// allowing the rest of the countryside to appear beyond the sheet of paper.
function featherPrint(img){
  const sheet=surface(1080,898),c=sheet.getContext('2d');
  c.drawImage(img,0,0);
  c.globalCompositeOperation='destination-in';
  for(const [x,y] of [[1080,0],[0,898]]){
    const mask=c.createLinearGradient(0,0,x,y);
    for(const [p,a] of [[0,0],[.006,0],[.026,.15],[.06,.7],[.096,1]]){
      mask.addColorStop(p,'rgba(0,0,0,'+a+')');
      mask.addColorStop(1-p,'rgba(0,0,0,'+a+')');
    }
    c.fillStyle=mask;c.fillRect(0,0,1080,898);
  }
  return sheet;
}
// At the start the lens is centred on the picture, not the viewport.
// Continue the same falloff outside the paper, with a soft shoulder in
// the distance. Bake it once. The original already contains its own shade.
let printShade;
function paperFalloff(u,v){
  const f=lensFalloff(u,v);
  return f<=.48?f:.48+.43*(1-Math.exp((.48-f)/.43));
}
function makePrintShade(){
  const mask=surface(768,640),c=mask.getContext('2d');
  const pixels=c.createImageData(mask.width,mask.height);
  for(let y=0,k=0;y<mask.height;y++)for(let x=0;x<mask.width;x++){
    const a=paperFalloff((x+.5-384)/128,(y+.5-320)/106.6666667);
    pixels.data[k++]=8;pixels.data[k++]=12;pixels.data[k++]=5;pixels.data[k++]=Math.round(255*a);
  }
  c.putImageData(pixels,0,0);
  return mask;
}
function drawOpeningLight(c,x,y,w,h,t){
  const transfer=progress(.32,.99,t);
  if(transfer<1){
    const left=x-w,top=y-h*(1+13.5/320);
    c.globalAlpha=1-transfer;
    c.drawImage(printShade??=makePrintShade(),left,top,3*w,3*h);
    if(left>0||top>0||left+3*w<W||top+3*h<H){
      c.fillStyle='rgba(8,12,5,.91)';
      c.beginPath();c.rect(-1,-1,W+2,H+2);c.rect(left,top,3*w,3*h);c.fill('evenodd');
    }
  }
  if(transfer>0){
    c.globalAlpha=transfer;c.drawImage($('tint'),0,0,W,H);
  }
}
function drawPainting(c){
  const img=$('original');
  if(!img.naturalWidth)return;
  const u=scale/6.5,w=1080*u,h=898*u;
  const x=(W-w)*.5-cam.x*scale,y=(H-h)*.5-cam.y*scale*K;
  const t=openingT,edge=progress(.015,.24,t),ink=1-progress(.21,.87,t);
  c.save();
  drawOpeningLight(c,x,y,w,h,t);
  // The white rim fades first. The live road shows through later, while
  // the painting and the world are still travelling together.
  if(edge>0&&ink>0){
    c.globalAlpha=ink;
    c.drawImage(softPrint,x,y,w,h);
  }
  if(edge<1){
    c.globalAlpha=1-edge;
    c.drawImage(img,x,y,w,h);
  }
  c.restore();
}
function advanceOpening(){
  openingT=Math.min(1,clock/openingSeconds);
  if(openingT>=1){finishOpening();return}
  opening.style.setProperty('--titles',1-progress(0,.15,openingT));
  controls.style.setProperty('--reveal',progress(.84,1,openingT));
}
function finishOpening(){
  atPainting=false;leavingPainting=false;openingT=1;
  stage.classList.remove('at-rest','departing');
  opening.hidden=true;opening.inert=true;controls.inert=bare;
  opening.style.removeProperty('--titles');
  controls.style.removeProperty('--reveal');
  $('tint').style.opacity='';
}
function rememberPrevious(state){
  if(!state?.ride)return;
  previousRide=state;
  try{localStorage.setItem(previousKey,JSON.stringify(state))}catch(_){}
}
function offerResume(){
  const meters=savedRide?.ride.m;
  $('continueRide').hidden=!savedRide;
  $('savedDistance').textContent=meters>0?' · '+(meters<1000?Math.round(meters)+' m':(meters/1000).toFixed(1)+' km'):'';
}
function showPainting(seed=HYBRID){
  if((atPainting&&seed===worldSeed)||!started)return;
  globalThis.lundStats?.checkpoint('start_over');
  globalThis.lundStats?.event('lund_start_over');
  saveRide();
  if(!timePanel.hidden)showTime(false);
  if(bare)toggleBare();
  guide.close();touchPoints.clear();drag=false;clearKeys();
  if(worldSeed!==seed)dropWorld();
  worldSeed=seed;flight.reset();horizon.prepare();viewStamp=null;rider=newRide();cam=null;
  clock=phase=speed=openingT=0;zoom=z=1;offset={x:0,y:0};paused=true;
  birdStart=5;swifts=[];markers=[];
  hour=openingHour;light=lightAt(hour);
  atPainting=true;leavingPainting=false;coverDirty=true;
  globalThis.lundStats?.painting();
  opening.hidden=false;opening.inert=false;controls.inert=true;
  stage.classList.add('at-rest');stage.classList.remove('departing');
  opening.classList.remove('ready');
  $('tint').style.opacity='';
  $('toast').classList.remove('on');
  size();offerResume();refresh();timeControls(true);tickHUD();
}
function startFromPainting(){
  if(!started){pendingStart=startFromPainting;return}
  if(!atPainting||study.open||guide.open)return;
  rememberPrevious(savedRide);
  globalThis.lundStats?.beginRide('new');
  valleyLife.restore();
  atPainting=false;leavingPainting=true;
  opening.inert=true;
  stage.classList.remove('at-rest');stage.classList.add('departing');
  opening.classList.add('ready');
  if(!$('original').naturalWidth)finishOpening();
  lastTick=0;paused=false;speed=rideSpeed(cruise);
  birdStart=openingSeconds+2;
  refresh();saveRide();
}
function continueSavedRide(){
  if(!started){pendingStart=continueSavedRide;return}
  if(!atPainting||!savedRide||study.open)return;
  const state=savedRide;
  globalThis.lundStats?.beginRide('resume');
  changeRoute(state.ride.seed,state);
}
function openingKeys(e){
  if(e.repeat)return;
  if(e.code==='KeyC'){e.preventDefault();openStudy();return}
  if(e.code==='KeyI'||e.code==='Slash'){e.preventDefault();setGuide();return}
  if(e.code==='Space'||e.code==='Enter'||e.code==='ArrowUp'||e.code==='KeyW'){
    if((e.code==='Space'||e.code==='Enter')&&e.target.tagName==='BUTTON')return;
    e.preventDefault();startFromPainting()
  }
}
function setupOpening(){
  const saved=readRoute(durationKey);
  setOpeningDuration(Number.isFinite(saved)&&saved>=1&&saved<=10?saved:defaultOpeningSeconds);
  $('duration').oninput=e=>{
    setOpeningDuration(+e.target.value);
    try{localStorage.setItem(durationKey,String(openingSeconds))}catch(_){}
  };
  $('settings').onclick=setGuide;
  $('doneSettings').onclick=()=>{
    guide.close();
    $('startRide').focus({preventScroll:true});
  };
  offerResume();
  $('startRide').onclick=startFromPainting;
  $('continueRide').onclick=continueSavedRide;
  $('openingCompare').onclick=()=>{
    if(started)openStudy();else pendingStart=openStudy;
  };
  $('original').addEventListener('error',()=>opening.classList.add('no-print'));
}
