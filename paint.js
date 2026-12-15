/* World-space pigments and shaded tree impressions, prepared once. */
function surface(w,h){
 if(typeof document==='undefined')return new OffscreenCanvas(w,h);
 let t=document.createElement('canvas');t.width=w;t.height=h;return t}
function ink(c,path,color,w){c.strokeStyle=color;c.lineWidth=w;c.stroke(path)}
function paint(c,path,color){c.fillStyle=color;c.fill(path)}
function disc(c,x,y,w,h,color,ang=0){c.beginPath();c.ellipse(x,y,w,h,ang,0,TAU);c.fillStyle=color;c.fill()}
function pen(points,closed=false){const a=new Path2D();a.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)a.lineTo(points[i].x,points[i].y);if(closed)a.closePath();return a}
const forestPaint=[],shadePaint=[],paper=[];
function grain(mapIndex=0){
 let t=surface(768,768),c=t.getContext('2d'),img=c.createImageData(768,768),pixels=img.data;
 const rand=rng(15777+mapIndex),vals=new Float32Array(768*768);
 for(let [spacing,amp] of [[128,15],[64,13],[32,11],[16,10],[8,9],[4,8],[2,6],[1,8]]){
  const n=768/spacing,g=Float32Array.from({length:n*n},()=>amp*(rand()+rand()-1));
  for(let y=0,idx=0;y<768;y++){
   let row=y/spacing|0,b=row*n,d=((row+1)%n)*n,ty=y/spacing-row;
   for(let x=0;x<768;x++,idx++){
    let l=x/spacing|0,r=(l+1)%n,tx=x/spacing-l;
    vals[idx]+=mix(mix(g[b+l],g[b+r],tx),mix(g[d+l],g[d+r],tx),ty)
   }
  }
 }
 for(let i=0;i<vals.length;i++){
  let a=128+vals[i];pixels[i*4]=a+1;pixels[i*4+1]=a;pixels[i*4+2]=a-1;pixels[i*4+3]=208;
 }
 c.putImageData(img,0,0);return t
}
// Distinct impressions for old fruit trees, young ones, hardwoods and firs.
// All marks are seeded. The pre-rendered atlas and the fallback share this recipe.
function canopy(index){
 const t=surface(132,168),c=t.getContext('2d'),r=rng(931+index*131);
 const pine=index>=14,fruit=index<7,old=index<4;
 const tip=r()*10-5,pitch=.71+r()*.1,girth=.93+r()*.12;
 if(!pine){
  // Mottle two sides of the bole and let the foot flare into the grass.
  const shade=c.createLinearGradient(59,0,72,0);
  shade.addColorStop(0,'#c4a995');shade.addColorStop(.45,'#85725d');
  shade.addColorStop(.64,'#534437');shade.addColorStop(1,'#2b281d');
  paint(c,new Path2D('M61 79 Q66 151 56 160 L74 161 Q68 149 70 79Z'),shade);
  if(fruit&&!old){
   ink(c,new Path2D('M67 148 Q65 116 35 95 M65 136 L91 94'),'#534437',3);
  }
 }
 const img=c.getImageData(0,0,132,168),d=img.data;
 const N=256,bits=Float32Array.from({length:N*N},()=>r()-.5);
 function noise(x,y,a){
  x=x/a+9;y=y/a+9;let X=x|0,Y=(y|0)*N,i=X+Y;
  return mix(mix(bits[i],bits[i+1],x-X),mix(bits[i+N],bits[i+N+1],x-X),y-(y|0))
 }
 const young=[];
 if(fruit&&!old){
  for(let i=0;i<5;i++){
   const a=i*TAU/5;
   young.push([66+cos(a)*28,68+sin(a)*25,28+r()*6])
  }
  young.push([67,58,31]);
 }
 const cool=r()*11-6;
 // Firs in mature forest stands receive less light through the canopy.
 const canopyLight=index<19 ? 1.105 : .774;
 function smooth(lo,hi,value){
  const t=clamp((value-lo)/(hi-lo),0,1);
  return t*t*(3-2*t);
 }
 for(let py=0;py<164;py++)for(let px=0;px<132;px++){
  const j=(py*132+px)*4;
  const grain=r()-.5,tooth=noise(px,py,2),brush=noise(px,py,6),knot=noise(px,py,14);
  let edge,light,red,green,blue;
  if(pine){
   const h=py/161;
   if(h<=0||h>=1)continue;
   const x=(px-66-tip*(1-h))/55;
   const w=h<pitch ? 1-Math.pow(1-h/pitch,1.31) : Math.sqrt(1-((h-pitch)/(1-pitch))**2);
   edge=Math.min((girth*w-abs(x))*55,161-py)+4.1*knot+1.7*brush+tooth+grain;
   if(edge< -1)continue;
   const u=x/(w+.09);
   light=clamp(1.03-.43*h-.55*smooth(.48,.98,h)-.48*u-.5*u*u
     +.31*knot+.21*brush+.26*tooth+.19*grain,0,1.05);
   red=(18+(34+cool)*light)*canopyLight;
   green=(16+(54+cool)*light)*canopyLight;
   blue=(14+(42+cool)*light)*canopyLight;
  }else{
   const x=(px-66-tip)/55,y=(py-(old?80:75))/(old?62:67);
   const tuft=6*brush+9*tooth+4*grain+6*knot;
   if(old){
    // An umbrella-like dome with a gently scalloped lower edge.
    edge=58-56*Math.hypot(x,y*(y>0?1.58:1))+tuft*.45;
    light=.47-.53*y-.19*x-.20*x*x;
   }else if(fruit){
    edge=-99;light=0;
    for(const [a,b,radius] of young){
     const u=(px-a)/radius,v=(py-b)/radius;
     const l=Math.hypot(u,v);
     edge=Math.max(edge,(1-l)*radius+tuft*.7);
     if(l<1.15)light=Math.max(light,.58-.29*u-.32*v-.28*l-.20*y);
    }
   }else{
    edge=54-55*Math.hypot(x,y)+tuft+4*noise(px,py,27);
    light=.60-.43*y-.17*x-.16*x*x-.12*y*y;
   }
   if(edge< -3)continue;
   const f=clamp(light+.29*knot+.30*brush+.23*tooth+.22*grain,0,1.07);
   red=23+(86+cool)*f;
   green=31+(fruit?104+cool:101+cool)*f;
   blue=fruit ? 13+(24+cool)*f : 15+(44+cool)*f;
  }
    if(!pine&&artSeason==='autumn'){
      const f=green/132;
      red=33+f*(index%3===1?173:207);
      green=18+f*[124,60,163,88][index%4];blue=14+f*24;
    }
    if(!pine&&artSeason==='spring'){
      const f=green/132;
      red=34+f*106;green=52+f*139;blue=18+f*49;
      if(index<7){
        const bloom=clamp(.62+1.29*knot+1.35*brush+1.21*tooth,.04,1);
        red=mix(red,120+158*f,bloom);green=mix(green,79+162*f,bloom);blue=mix(blue,82+148*f,bloom);
      }
    }
    if(pine&&artSeason==='winter'){
      const snow=clamp((light-.18)*1.93+sin(py*.24+4*knot+px*.06)*.11,0,1);
      red+=snow*182;green+=snow*182;blue+=snow*201;
    }
    const a=pine?smooth(-1,1,edge):smooth(-3,3,edge);
  d[j]=red;d[j+1]=green;d[j+2]=blue;d[j+3]=255*a;
 }
 c.putImageData(img,0,0);
 return t;
}
function loadPaint(){
 const load=src=>typeof Image==='undefined'
  ?fetch(src).then(r=>r.blob()).then(blob=>createImageBitmap(blob))
  :new Promise((accept,reject)=>{const i=new Image();i.onload=()=>accept(i);i.onerror=reject;i.src=src});
 return Promise.all([load('grove.webp'),load('paper.webp')]).then(([atlas,texture])=>{
   const all=[];for(let i=0;i<23;i++){let t=surface(132,168);t.getContext('2d').drawImage(atlas,i%6*132,Math.floor(i/6)*168,132,168,0,0,132,168);all.push(t)}
   forestPaint.push(...all);paper.push(texture)
 }).catch(()=>initPigments())
}
function initPigments(){
 if(paper.length)return;paper.push(grain());
 for(let i=0;i<23;i++)forestPaint.push(canopy(i));
}

// Blend mirrored impressions during the hours when the sun changes sides.
// At night the moon lights the opposite side of the grove.
let crownMix = -1, crownSeason, crowns;
function lightTrees(light) {
  const level = Math.round(64*progress(-.58,.58,light.face.dx));
  if (level===crownMix&&crownSeason===artSeason) return;
  crownSeason=artSeason;
  crownMix=level;
  crowns=grove().map((tree,k)=>litCrown(tree,k,level,shadePaint));
}
function litCrown(tree,k,level,cache) {
    if(level===64)return tree;
    const next=cache[k] ||= surface(tree.width,tree.height);
    const ctx=next.getContext('2d');
    ctx.save();
    ctx.globalCompositeOperation='copy';
    ctx.globalAlpha=level/64;
    ctx.drawImage(tree,0,0);
    ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=1-level/64;
    ctx.translate(tree.width,0);ctx.scale(-1,1);
    ctx.drawImage(tree,0,0);
    ctx.restore();
    return next;
}
function plant(c,{x,y,s,k},image=crowns[k]) {
  const w=s*(k>=14?.59:k<4?1.20:k<7?.96:1.11),h=s*1.04/K;
  c.drawImage(image,x-w*.5,y-h*.96,w,h);
}
// Project the crown and stem in the solar direction. Keep the projected
// width independent of the length of the cast shadow.
function treeShadow(c,{x,y,s,k},sun) {
  const pine=k>=14,dx=sun.dx*s,dy=sun.dy*s/K;
  const w=pine?.23:k<4?.44:k<7?.31:.39,n=w*s/Math.hypot(sun.dx,sun.dy/K);
  const u=-n*sun.dy/K,v=n*sun.dx;
  c.beginPath();
  c.moveTo(x+.105*u,y+.105*v);
  if(pine){
    c.bezierCurveTo(x+dx*.04+1.3*u,y+dy*.04+1.3*v,
      x+dx*.36+1.21*u,y+dy*.36+1.21*v,x+dx,y+dy);
    c.bezierCurveTo(x+dx*.36-1.21*u,y+dy*.36-1.21*v,
      x+dx*.04-1.3*u,y+dy*.04-1.3*v,x-.105*u,y-.105*v);
  }else{
    const base=k<7?.25:.16;
    c.lineTo(x+base*dx+.08*u,y+base*dy+.08*v);
    if(k<7&&k>=4){
      c.bezierCurveTo(x+dx*.1+u,y+dy*.1+v,x+dx*.4+1.25*u,y+dy*.4+1.25*v,
        x+dx*.61+.87*u,y+dy*.61+.87*v);
      c.bezierCurveTo(x+dx+.95*u,y+dy+.95*v,x+dx*1.04+.2*u,y+dy*1.04+.2*v,
        x+dx*.95,y+dy*.95);
      c.bezierCurveTo(x+dx*1.13-u,y+dy*1.13-v,x+dx*.75-1.1*u,y+dy*.75-1.1*v,
        x+dx*.59-.83*u,y+dy*.59-.83*v);
      c.bezierCurveTo(x+dx*.31-1.07*u,y+dy*.31-1.07*v,x+dx*.12-.47*u,y+dy*.12-.47*v,
        x+dx*base-.08*u,y+dy*base-.08*v);
    }else{
      c.bezierCurveTo(x+dx*(base-.1)+1.36*u,y+dy*(base-.1)+1.36*v,
        x+dx+1.12*u,y+dy+1.12*v,x+dx,y+dy);
      c.bezierCurveTo(x+dx-1.12*u,y+dy-1.12*v,x+dx*(base-.1)-1.36*u,y+dy*(base-.1)-1.36*v,
        x+dx*base-.08*u,y+dy*base-.08*v);
    }
    c.lineTo(x-.105*u,y-.105*v);
  }
  c.closePath();c.fill();
}
