'use strict';
// The scales around Lund are shipped with the game. Panning away from
// this pyramid requests only visible tiles, always above an existing image.
const horizon=(()=>{
 const regional=[[8,132,70],[10,540,293],[12,2172,1183],[14,8699,4745]];
 const pictures=new Map(),extra=new Map();
 let fadeUntil=0,baseCount=0;
 let scene='',worker,threaded=true,painting=false,nextFetch=0,busy=0,lastCenter;
 function open(name){
  if(pictures.has(name))return pictures.get(name);
  const pic={ready:Infinity};
  pictures.set(name,pic);
  const map=name.includes('hybrid');
  const url=name+'.webp'+(map?'?v=37':'');
  // Decode the large maps before the first gesture that needs them.
  // Keep the image fallback for browsers without bitmap decoding.
  function loaded(image){
   if(pictures.get(name)!==pic){image.close?.();return}
   pic.img=image;pic.ready=performance.now();fadeUntil=pic.ready+340;
  }
  function fallback(){
   const img=new Image();
   img.decoding='async';
   img.onload=async()=>{
    if(map&&img.decode)await img.decode().catch(()=>{});
    loaded(img);
   };
   img.onerror=()=>{pic.failed=true};
   img.src=url;
  }
  if(map&&typeof createImageBitmap==='function'){
   fetch(url).then(r=>r.blob()).then(blob=>createImageBitmap(blob)).then(loaded,fallback);
  }else fallback();
  return pic;
 }
 function discard(name){
  pictures.get(name)?.img?.close?.();
  pictures.delete(name);
 }
 function prepare(){
  if(!mappedRide()||typeof Image==='undefined')return;
  const next=worldSeed===HYBRID?'hybrid':'real';
  if(next===scene)return;
  if(scene){
   for(const name of pictures.keys())if(name.startsWith('detail/'))discard(name);
   discard('farms-'+scene);
   discard('valley-'+scene);
  }
  scene=next;
  open('north');
  open('valley-'+scene);
  open('detail/'+scene+'-1-1');
  open('romerike-14');
  open('farms-'+scene);
  for(const [level] of regional.slice(0,-1))open('romerike-'+level);
  open('scandinavia');
  open('outskirts');
  baseCount=pictures.size-1;
 }
 const fade=(pic,now)=>pic?.ready<=now?progress(0,340,now-pic.ready):0;
 function ready(){
  if(!scene)return false;
  const small=pictures.get('valley-'+scene);
  const base=pictures.get('north'),nasa=pictures.get('scandinavia');
  return (isFinite(small?.ready)||small?.failed)&&(isFinite(base?.ready)||isFinite(nasa?.ready)||base.failed&&nasa.failed);
 }
 // Fade a whole photograph at a time, including the margins, so slower
 // connections never reveal square cells sharpening in isolation.
 function soften(img){
  const size=img.width,sheet=surface(size,size),g=sheet.getContext('2d');
  g.drawImage(img,0,0);
  g.globalCompositeOperation='destination-in';
  for(const [x,y] of [[size,0],[0,size]]){
   const grad=g.createLinearGradient(0,0,x,y);
   for(const p of [0,.025,.05,.075,.10]){
    const ink='rgba(0,0,0,'+progress(0,.1,p)+')';
    grad.addColorStop(p,ink);grad.addColorStop(1-p,ink);
   }
   g.fillStyle=grad;g.fillRect(0,0,size,size);
  }
  return sheet;
 }
 function fetchSheet(tile,now){
  const {x,y,count,level}=tile,size=count*256,n=2**level;
  const bbox=[x/n-.5,.5-(y+count)/n,(x+count)/n-.5,.5-y/n].map(t=>(t*40075016.68557849).toFixed(6));
  const image=new Image();
  image.crossOrigin='anonymous';image.decoding='async';image.referrerPolicy='no-referrer';
  busy++;nextFetch=now+490;
  image.onload=()=>{
   busy--;
   if(image.width!==size||image.height!==size){tile.retry=performance.now()+30000;return}
   tile.img=soften(image);tile.ready=performance.now();
   if(level>=13)tile.source=image;
  };
  image.onerror=()=>{busy--;tile.retry=performance.now()+30000};
  image.src='https://tiles.maps.eox.at/wms/?service=WMS&version=1.1.1&request=GetMap&layers=s2cloudless_3857&styles=&srs=EPSG:3857&bbox='+bbox.join(',')+'&width='+size+'&height='+size+'&format=image/jpeg';
 }
 function finish(key,bitmap){
  const tile=extra.get(key);
  if(tile&&bitmap){
   tile.art={img:soften(bitmap),ready:performance.now()};
   tile.source=null;
  }
  bitmap?.close?.();painting=false;
 }
 async function illustrate(tile){
  painting=true;tile.attempted=true;
  const {key,x,y,span,count}=tile;
  try{
   if(!threaded||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined')throw Error();
   if(!worker){
    worker=new Worker('wash-worker.js');
    worker.onmessage=e=>finish(e.data.key,e.data.painting);
    worker.onerror=()=>{
     worker.terminate();worker=null;painting=false;threaded=false;
     for(const t of extra.values())if(t.source)t.attempted=false;
    };
   }
   const photo=await createImageBitmap(tile.source);
   worker.postMessage({key,span,x,y,count,photo},[photo]);
  }catch(_){
   const out=surface(count*384,count*384);
   await paintSheet(out,tile.source,x,y,count,span,true);
   finish(key,out);
  }
 }
 function bounds(level,x,y,cols=1,rows=cols){
  const size=tileSpan(level);
  return [(x-lundUV.x*2**level)*size,(y-lundUV.y*2**level)*size,cols*size,rows*size];
 }
 // Clip before drawing. A tiny window into a continent would otherwise
 // require a transform of tens of millions of pixels on some GPUs.
 function layer(c,img,alpha,[x,y,w,h],view,snap=false){
  if(!img||!(alpha>0))return;
  const {sx,sy,x0,y0}=view;
  let left=(x-x0)*sx,top=(y-y0)*sy,right=left+w*sx,bottom=top+h*sy;
  if(snap){
   left=Math.round(left);top=Math.round(top);right=Math.round(right);bottom=Math.round(bottom);
  }
  if(right<0||bottom<0||left>c.canvas.width||top>c.canvas.height)return;
  c.globalAlpha=alpha;
  const l=Math.max(0,left),t=Math.max(0,top),r=Math.min(c.canvas.width,right),b=Math.min(c.canvas.height,bottom);
  const u=img.width/(right-left),v=img.height/(bottom-top);
  if(r>l&&b>t)c.drawImage(img,(l-left)*u,(t-top)*v,(r-l)*u,(b-t)*v,l,t,r-l,b-t);
 }
 function paintExtras(c,view,now,art){
  // Stay off the network during the normal ride and the flight to Norway.
  if(!flight.free&&!extra.size)return;
  const fractional=Math.log2(earthSpan*scale/256);
  if(flight.free&&!flight.trip&&scale>.0013){
   // During a rapid descent request the destination, ahead of the lens.
   const s=Math.max(scale,zoom*baseScale),a=flight.anchor;
   const focusX=a?a.u-(a.x-W/2)/s:cam.x;
   const focusY=a?a.v-(a.y-H/2)/(s*slope(s)):cam.y;
   const level=clamp(Math.floor(Math.log2(earthSpan*s/256)+.12),8,14),span=tileSpan(level);
   const dim=Math.max(W,H/slope(s))/(s*span);
   const count=clamp(Math.ceil(dim*1.25+1),3,7);
   const cx=focusX/span+lundUV.x*2**level,cy=focusY/span+lundUV.y*2**level;
   const x=Math.round(cx-count/2),y=Math.round(cy-count/2);
   const key=[level,x,y,count].join('/');
   const covered=regional.some(([n,west,north])=>n>=level&&
    Math.max(abs(cx*2**(n-level)-west-4),abs(cy*2**(n-level)-north-4))+dim*.5*2**(n-level)<3.25);
   let tile=extra.get(key);
   if(!lastCenter||lastCenter.key!==key)lastCenter={key,time:now};
   const settled=now-lastCenter.time>110;
   if((!covered||level===14&&!isFinite(pictures.get('outskirts').ready))&&(!tile||tile.retry<now)&&now>nextFetch&&busy<2&&settled){
    tile={x,y,count,span,level,key,ready:Infinity,box:bounds(level,x,y,count)};
    extra.set(key,tile);fetchSheet(tile,now);
   }
   if(tile){
    tile.last=now;
    if(tile.source&&!painting&&!tile.attempted&&s>.062)illustrate(tile);
   }
   if(extra.size>4){
    const oldest=[...extra.values()].sort((a,b)=>(a.last||0)-(b.last||0))[0];
    extra.delete(oldest.key);
   }
  }
  const ordered=[...extra.values()].filter(t=>t.ready<=now).sort((a,b)=>a.level-b.level||a.ready-b.ready);
  for(const tile of ordered){
   const alpha=fade(tile,now)*progress(tile.level-1.5,tile.level-.35,fractional);
   layer(c,tile.img,alpha,tile.box,view);
   if(tile.art)layer(c,tile.art.img,alpha*art*fade(tile.art,now),tile.box,view);
  }
 }
 function details(c,view,now,extent,art){
  const fine=ramp(.44,1.12,scale);
  const small=pictures.get('valley-'+scene);
  const home=pictures.get('farms-'+scene);
  const farmMix=ramp(1,2.58,scale)*fade(home,now);
  if(extent<=410&&farmMix===1){layer(c,home.img,1,[-550,-550,1100,1100],view);return}
  // The central detail sheet is opaque once loaded. Avoid resampling
  // the entire valley underneath it when only this sheet is visible.
  const covered=extent<999&&fine===1&&fade(pictures.get('detail/'+scene+'-1-1'),now)===1;
  if(!covered&&small?.ready<=now)layer(c,small.img,art,[-3000,-3000,6000,6000],view);
  if(!fine)for(const name of pictures.keys())if(name.startsWith('detail/')&&!name.endsWith('-1-1'))discard(name);
  if(fine>.08){
   const used=new Set();
   for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const x=i*2000-3000,y=j*2000-3000;
    if(x+2000<view.x0||y+2000<view.y0||x>2*cam.x-view.x0||y>2*cam.y-view.y0)continue;
    const name='detail/'+scene+'-'+i+'-'+j;
    if(fine<.47&&!pictures.has(name)&&zoom!==z)continue;
    const pic=open(name);
    used.add(name);
    layer(c,pic.img,fade(pic,now)*progress(.08,1,fine),[x,y,2000,2000],view,true);
   }
   for(const name of pictures.keys())if(name.startsWith('detail/')&&!used.has(name)&&!name.endsWith('-1-1')){
    // Keep the last neighbour warm while the pointer straddles a seam.
    if(pictures.size>baseCount+Math.max(4,used.size+1))discard(name);
   }
  }
  if(farmMix)layer(c,home.img,farmMix,[-550,-550,1100,1100],view);
 }
 // Baked maps use summer colors. Invert the hard-light blend per channel
 // so a summer color a becomes seasonal color b, keeping the paper and
 // furrows visible. Unchanged areas get a neutral gray.
 function fieldTint(colors,target,wash){
  return colors.map((color,i)=>{
   const rgb=[1,3,5].map((j,k)=>{
    const a=parseInt(color.slice(j,j+2),16);
    // The map-wide autumn wash goes on last. Undo it here so the
    // finished parcel matches the detailed terrain under the same light.
    const b=clamp((parseInt(target[i].slice(j,j+2),16)-wash[k]*wash[3])/(1-wash[3]),0,255);
    if(a===b)return 128;
    const change=(b-a)/(b<a?a:255-a);
    return Math.round(127.5*(1+change));
   });
   return 'rgb('+rgb.join(',')+')';
  });
 }
 const fieldCaches={spring:{},autumn:{}};
 function seasonalFields(c,view,season,alpha){
  if(!alpha||scene!=='hybrid')return;
  const {x0,y0,sx,sy}=view,w=c.canvas.width/sx,h=c.canvas.height/sy;
  if(x0>3000||y0>3000||x0+w< -3000||y0+h< -3000)return;
  const cache=fieldCaches[season];
  let {mask}=cache;
  // Cache a little beyond the view so pans and pinch gestures can reuse
  // one overlay across all three map resolutions.
  if(!mask||x0<mask.x||y0<mask.y||x0+w>mask.x+mask.w||y0+h>mask.y+mask.h||
     w*3<mask.w||h*3<mask.h){
   const img=mask?.img??surface(1,1);
   const x=x0-w*.25,y=y0-h*.25;
   cache.mask=mask={img,x,y,w:1.5*w,h:1.5*h};
   img.width=Math.min(1536,c.canvas.width);img.height=Math.min(1536,c.canvas.height);
   const g=img.getContext('2d');
   g.scale(img.width/mask.w,img.height/mask.h);g.translate(-x,-y);
   function fill(shape,axis,tint){
    const grad=g.createLinearGradient(...axis);
    tint.forEach((rgb,i)=>grad.addColorStop(i/(tint.length-1),rgb));
    g.fillStyle=grad;g.fill(shape,'evenodd');
   }
   cache.parcels??=hybridData.fields.map(([kind,,rings],n)=>{
    const {shape,bounds,colors,axis}=parcelPlan(kind,rings,n);
    return {shape,bounds,axis,tint:fieldTint(colors,cropWash(kind,n,colors,season),washes[season])};
   });
   for(const {shape,bounds:[l,t,r,b],axis,tint} of cache.parcels){
    if(r>=x&&b>=y&&l<=x+mask.w&&t<=y+mask.h)fill(shape,axis,tint);
   }
   // The opening uses the drawing's coordinate system. Only tint crops.
   // The garden shapes overlap the baked houses and must stay neutral.
   const origin=lundPoint(0,0);
   g.translate(origin.x,origin.y);g.scale(1/6.5,1/(6.5*K));
   const farm=lundFarm();
   for(const {path,axis,colors} of farm.fields){
    fill(path,axis,fieldTint(colors,farmWash(axis[0],colors,season,lundCrops),washes[season]));
   }
   // These translucent washes sit above the soil in both seasons.
   // Subtract their coverage so the field tint only affects the ground.
   g.globalCompositeOperation='destination-out';
   for(const wash of farm.washes){g.save();wash(g);g.restore()}
  }
  c.save();c.globalCompositeOperation='hard-light';
  layer(c,mask.img,alpha,[mask.x,mask.y,mask.w,mask.h],view);
  c.restore();
 }
 // The overview is prerendered. Match the detailed foreground during
 // a zoom. Further out, the overview can change seasons on its own.
 const washes={spring:[0,0,0,0],summer:[0,0,0,0],
    autumn:[188,99,40,.28],winter:[232,242,255,.67]};
 let lastSky,fromSky,changedAt,lastView;
 function glazeMap(c,now,art,view){
  const frame=landscape.bitmap?.frame;
  const target=frame&&frame.season!==light.season?frame.light:light;
  const grade=sky=>({...sky,wash:washes[sky.season],spring:sky.season==='spring'?1:0,autumn:sky.season==='autumn'?1:0});
  const next=grade(target);
  let fraction=1;
  if(landscape.previous){
   const sky=landscape.previous.frame.light;
   fromSky=grade(sky);fraction=landscape.blend;
   changedAt=undefined;
  }else{
   if(now-lastView>250||reduce)changedAt=undefined;
   else if(lastSky&&lastSky.season!==next.season){fromSky=lastSky;changedAt=now}
   if(changedAt!=null)fraction=progress(0,940,now-changedAt);
  }
  lastView=now;
  if(fraction===1){lastSky=next;changedAt=undefined}
  else{
   lastSky=climate.blendSky(fromSky,next,fraction);
   lastSky.spring=mix(fromSky.spring,next.spring,fraction);
   lastSky.autumn=mix(fromSky.autumn,next.autumn,fraction);
   const a=fromSky.wash,b=next.wash;
   const alpha=mix(a[3],b[3],fraction);
   lastSky.wash=b.slice(0,3).map((n,i)=>mix(a[i]*a[3],n*b[3],fraction)/(alpha||1));
   lastSky.wash.push(alpha);
  }
  seasonalFields(c,view,'spring',art*lastSky.spring);
  // Leave some of the baked grain highlights visible over autumn soil.
  seasonalFields(c,view,'autumn',art*lastSky.autumn*.76);
  if(lastSky.wash[3]){
   const snow=progress(.28,.67,lastSky.wash[3]);
   if(snow){
    c.save();c.globalAlpha=art*snow*.91;c.globalCompositeOperation='color';
    c.fillStyle='#adc3d9';c.fillRect(0,0,c.canvas.width,c.canvas.height);c.restore();
   }
   c.globalAlpha=art;c.fillStyle='rgba('+lastSky.wash.join(',')+')';
   c.fillRect(0,0,c.canvas.width,c.canvas.height);
  }
  c.globalAlpha=art;
  tone(c,c.canvas.width,c.canvas.height,lastSky);
 }
 function render(c,now,sx,sy){
  const view={sx,sy,x0:cam.x-c.canvas.width/2/sx,y0:cam.y-c.canvas.height/2/sy};
  const halfWidth=c.canvas.width/2/sx,halfHeight=c.canvas.height/2/sy;
  const extent=Math.max(abs(cam.x)+halfWidth,abs(cam.y)+halfHeight);
  const art=1-photographMix(scale);
  const small=pictures.get('valley-'+scene);
  const showPhoto=art<1||extent>2518||!isFinite(small?.ready);
  if($('airCredit').hidden===showPhoto)$('airCredit').hidden=!showPhoto;
  c.save();c.setTransform(1,0,0,1,0,0);
  if(showPhoto){
   const base=pictures.get('north'),nasa=pictures.get('scandinavia');
   const layers=[[base,1,bounds(6,2,2,60,30)],[nasa,1,bounds(6,26,10,16)]];
   for(const [level,x,y] of regional){
    const pic=pictures.get('romerike-'+level);
    const opacity=ramp(450,1470,tileSpan(level)*8*scale);
    if(opacity)layers.push([pic,fade(pic,now)*opacity,bounds(level,x,y,8)]);
   }
   let start=0;
   for(let i=layers.length-1;i>=0;i--){
    const [pic,opacity,[x,y,w,h]]=layers[i],margin=i>1?w*.095:0;
    if(opacity===1&&pic.ready<=now&&view.x0>x+margin&&view.y0>y+margin&&
       cam.x+halfWidth<x+w-margin&&cam.y+halfHeight<y+h-margin){start=i;break}
   }
   if(!start){c.fillStyle='#1c375c';c.fillRect(0,0,c.canvas.width,c.canvas.height)}
   for(const [pic,opacity,box] of layers.slice(start))if(pic.ready<=now)layer(c,pic.img,opacity,box,view);
   const edge=pictures.get('outskirts');
   layer(c,edge.img,fade(edge,now)*art,bounds(14,8699,4745,8),view);
   paintExtras(c,view,now,art);
  }
  if(art>0){
   details(c,view,now,extent,art);
   glazeMap(c,now,art,view);
  }
  c.restore();
 }
 // A moving bike usually shifts the map by less than a pixel. Keep a
 // margin of already blended map around it instead of resampling every
 // map level and applying the seasonal and daylight passes every frame.
 let sheet,cache;
 function paint(c,steady=false){
  const now=performance.now(),sx=scale*dpr,sy=sx*slope(scale);
  const w=canvas.width,h=canvas.height;
  const pad=Math.ceil(clamp(24*sx,48,196));
  const extent=Math.max(abs(cam.x)+(w/2+pad)/sx,abs(cam.y)+(h/2+pad)/sy);
  const atlas=extent>2518||photographMix(scale)>0;
  if(!steady||landscape.previous||changedAt!=null||now<fadeUntil||
     (atlas&&flight.free)||!isFinite(pictures.get('valley-'+scene)?.ready)){
   cache=null;render(c,now,sx,sy);return;
  }
  const sky=landscape.bitmap?.frame.light;
  const target=sky&&sky.season!==light.season?sky:light;
  const dx=cache?(cam.x-cache.x)*sx:0,dy=cache?(cam.y-cache.y)*sy:0;
  const stable=cache&&cache.scene===scene&&cache.sx===sx&&cache.w===w&&cache.h===h&&
    cache.atlas===atlas&&abs(dx)<pad-2&&abs(dy)<pad-2&&
    cache.sky.season===target.season&&abs(cache.sky.wet-target.wet)<.025&&
    (abs(cache.sky.hour-target.hour)<1/60||!atlas&&!target.wet&&!cache.sky.wet&&
     target.solar>=12&&target.solar<=16&&cache.sky.solar>=12&&cache.sky.solar<=16);
  if(!stable){
   if(!sheet)sheet=surface(w+pad*2,h+pad*2);
   if(sheet.width!==w+pad*2)sheet.width=w+pad*2;
   if(sheet.height!==h+pad*2)sheet.height=h+pad*2;
   render(sheet.getContext('2d',{alpha:false}),now,sx,sy);
   cache={x:cam.x,y:cam.y,sky:target,scene,sx,w,h,atlas};
  }else if(!atlas)lastView=now;
  c.save();c.resetTransform();
  c.drawImage(sheet,pad+(stable?dx:0),pad+(stable?dy:0),w,h,0,0,w,h);
  c.restore();
 }
 return {prepare,ready,paint};
})();

// The lens changes pitch only after the 3-D foreground has receded.
// The map covers the view throughout the gesture. Request a detailed
// painting at the actual resting scale, with no extra zoom levels.
function cameraMoving(){
 return flight.trip!==null||zoom!==z||drag||touchPoints.size>1||abs(offset.x)+abs(offset.y)>.5;
}
let lastMove=-Infinity;
function mapAlreadyPainted(){}
function distantView(c,clean=false){
 const far=Math.max(ramp(.84,.47,z),progress(2450,2660,maxExtent(cam)));
 const ready=horizon.ready();
 if(far>0&&!ready)return false;
 const moving=!clean&&cameraMoving();
 // Bound fill cost during gestures on desktop as well as phones.
 // Keep one resolution through successive wheel events, then sharpen.
 if(moving)lastMove=performance.now();
 const interactive=ready&&!clean&&(moving||performance.now()-lastMove<120);
 // The wide map is already raster artwork. Avoid blowing it up to
 // several million extra pixels on high-density desktop displays.
 const budget=interactive?900000:far>0&&!clean?1900000:Infinity;
 const ratio=Math.min(fullDpr,interactive?1.5:Infinity,Math.sqrt(budget/(W*H)));
 if(dpr!==ratio)setResolution(ratio);
 if(far===1){
  // A switch at atlas scale must never reveal the old summer close-up
  // for a few frames when the camera descends back into winter.
  if(landscape.bitmap&&landscape.bitmap.frame.season!==light.season)landscape.reset();
  else if(landscape.previous)landscape.retire();
 }
 if(far>0){
  horizon.paint(c,!interactive&&!clean);
 }else if(!$('airCredit').hidden)$('airCredit').hidden=true;
 if(far<1){
  const w=canvas.width,h=canvas.height;
  const pitch=slope(scale)/K;
  c.save();
  c.globalAlpha=1-far;
  c.setTransform(1,0,0,pitch,0,h*(1-pitch)*.5);
  paintWindow(c,w,h,cam.x,cam.y,scale*dpr,interactive,light,
    1,far>0?mapAlreadyPainted:ready?horizon.paint:null);
  c.restore();
 }
 return true;
}

function drawSpeck(c,p,alpha){
 if(!alpha||p.x< -20||p.x>W+20||p.y< -20||p.y>H+20)return;
 c.save();c.translate(p.x,p.y);c.globalAlpha=alpha;
 const r=mix(3.1,4.4,ramp(.7,.05,scale));
 c.shadowColor='#182119bd';c.shadowBlur=4*dpr;
 disc(c,0,0,r+1.8,r+1.8,'#fff6d6');
 c.shadowBlur=0;disc(c,0,0,r,r,'#be3e1b');
 if(!reduce&&!paused){
  const t=clock*.65%1;
  c.globalAlpha=.68*(1-t)*alpha;
  c.lineWidth=1.5;c.strokeStyle='#ffefc1';
  c.beginPath();c.arc(0,0,r+2+t*10,0,TAU);c.stroke();
 }
 c.restore();
}
