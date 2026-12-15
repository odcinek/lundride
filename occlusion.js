'use strict';
// Cut foreground silhouettes out of a small transparent rider layer.
// Sampling the entire scene canvas to restore a patch forces the browser
// to finish rasterizing the landscape before it can draw the cyclist.
const riderCover=(()=>{
 const sheets=[],bare=[],shades=[],levels=[];
 let nearby,centre,seed;
 function objects(p){
  if(!centre||seed!==worldSeed||abs(centre.x-p.x)>12||abs(centre.y-p.y)>12){
   seed=worldSeed;centre={x:p.x,y:p.y};
   nearby=worldSeed===HYBRID?localVisible(120,140,p.x,p.y,illustratedItems)
     :visibleObjects(120,128,p.x,p.y,1);
  }
  return nearby;
 }
 // The front wall of a long, angled barn may be on either side of
 // its centre at the cyclist's x. Intersect the footprint with that line.
 function buildingInFront(q,x,y,left,right,bottom){
  const u=cos(q.ang),v=sin(q.ang),a=q.l/2,b=q.m/2;
  const span=abs(u)*a+abs(v)*b;
  if(x+span+3<left||x-span-3>right)return false;
  const depth=abs(v)*a+abs(u)*b;
  const height=q.kind==='chapel'?26:(q.style?.eave??7)+(q.style?.rise??b*.8)+3;
  if(y+depth<0||y-depth>bottom+3+height/K)return false;
  const at=clamp(-x,-span,span);
  return y+Math.min(abs(v)<1e-6?Infinity:(a-Math.sign(v)*at*u)/abs(v),
                  abs(u)<1e-6?Infinity:(b+Math.sign(u)*at*v)/abs(u))>0;
 }
 function crown(k,sky){
  // Leaf colour changes use the same alpha as summer. Only deciduous
  // trees in winter need a different silhouette.
  const winter=k<14&&sky.season==='winter';
  const tree=winter?(bare[k]??=bareCrown(k)):forestPaint[k];
  const key=winter?k+forestPaint.length:k;
  const level=Math.round(64*progress(-.58,.58,sky.face.dx));
  if(level===64)return tree;
  if(levels[key]!==level){
   litCrown(tree,key,level,shades);
   levels[key]=level;
  }
  return shades[key];
 }
 function layer(i,w,h){
  const sheet=sheets[i]??=surface(1,1);
  if(sheet.width<w)sheet.width=Math.ceil(w/64)*64;
  if(sheet.height<h)sheet.height=Math.ceil(h/64)*64;
  const g=sheet.getContext('2d');
  g.clearRect(0,0,w,h);
  return g;
 }
 function capture(c,p,s,angle,size){
  const sx=scale*dpr,sy=sx*(mappedRide()&&!leavingPainting?slope(scale):K);
  const cx=canvas.width/2+(s.x-W/2)*dpr,cy=canvas.height/2+(s.y-H/2)*dpr;
  // Include the moving shadow and the full cone of the headlamp.
  const unit=size*dpr;
  const reach=light.lamp>0?11.5:0;
  const dx=reach*cos(angle),dy=reach*sin(angle)*K;
  const pad=reach?2.5:1.2;
  const l=Math.max(0,Math.floor(cx+unit*Math.min(-pad,dx-pad,2*light.dx-1)));
  const r=Math.min(canvas.width,Math.ceil(cx+unit*Math.max(pad,dx+pad,2*light.dx+1)));
  const t=Math.max(0,Math.floor(cy+unit*Math.min(-2.3,dy-pad*K)));
  const b=Math.min(canvas.height,Math.ceil(cy+unit*Math.max(1.8,dy+pad*K)));
  if(l>=r||t>=b)return;
  const left=(l-cx)/sx,right=(r-cx)/sx,top=(t-cy)/sy,bottom=(b-cy)/sy;
  const hits=[];
  for(const q of objects(p)){
   const x=q.x-p.x,y=q.y-p.y;
   if(q.kind){
    if(!buildingInFront(q,x,y,left,right,bottom))continue;
   }else{
    if(y<=-.18*q.s||x+.6*q.s<left||x-.6*q.s>right||y-q.s/K>bottom||y+.05*q.s/K<top)continue;
   }
   hits.push(q);
  }
  if(!hits.length)return;
  const w=r-l,h=b-t;
  function mask(i,sky){
   const g=layer(i,w,h);
   g.save();g.setTransform(sx,0,0,sy,cx-l-p.x*sx,cy-t-p.y*sy);
   for(const q of hits){
    if(q.kind)building(g,q,'body',sky.face);
    else{
     // The near edge of a crown extends past its trunk. Ease through
     // this fringe, with full cover by the time the bike passes the trunk.
     g.globalAlpha=progress(-.18*q.s,0,q.y-p.y);
     plant(g,q,crown(q.k,sky));
     g.globalAlpha=1;
    }
   }
   g.restore();
   return g;
  }
  // Match the visible painting, including a fade to or from bare branches.
  const g=mask(0,landscape.bitmap?.frame.light??light);
  g.save();
  if(landscape.previous){
   const old=mask(1,landscape.previous.frame.light);
   g.globalCompositeOperation='destination-out';
   g.globalAlpha=1-landscape.blend;
   g.fillRect(0,0,w,h);
   g.globalCompositeOperation='lighter';
   g.drawImage(old.canvas,0,0,w,h,0,0,w,h);
   g.globalAlpha=1;
  }
  g.restore();
  const target=layer(2,w,h);
  // Composite the lamp separately to retain additive light on the road.
  function flush(mode){
   target.save();target.resetTransform();target.globalAlpha=1;
   target.globalCompositeOperation='destination-out';
   target.drawImage(g.canvas,0,0,w,h,0,0,w,h);
   c.save();c.resetTransform();c.globalCompositeOperation=mode;
   c.drawImage(target.canvas,0,0,w,h,l,t,w,h);
   c.restore();
   if(mode==='lighter')target.clearRect(0,0,w,h);
   target.restore();
  }
  return {target,flush,cx:cx-l,cy:cy-t,unit};
 }
 return {capture};
})();
