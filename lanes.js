/* A continuous, gently warped survey grid. Rendering and travelling both sample
   the same centreline, including the parts that have gone out of cache. */
const PI=Math.PI,TAU=PI*2,K=.62, sin=Math.sin,cos=Math.cos,abs=Math.abs;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
// A reserved seed keeps the hand-placed opening separate from older saves.
const LUND=14000014,REAL=60101230,HYBRID=60101231;
let worldSeed=LUND;
function paintedStart(){return worldSeed===LUND||worldSeed===HYBRID}
function mappedRide(){return worldSeed===REAL||worldSeed===HYBRID}
function terrainSeed(){return paintedStart()?14:worldSeed}
function hash(i,j,s=0){
 let h=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(s+terrainSeed(),1442695041);
 h=Math.imul(h^(h>>>15),0x2c1b3c6d); h=Math.imul(h^(h>>>12),0x297a2d39);return (h^(h>>>15))>>>0;
}
const chance=(i,j,s)=>hash(i,j,s)/4294967296;
function rng(seed){return function(){seed=seed+0x6D2B79F5|0;let n=seed;n=Math.imul(n^n>>>15,n|1);n^=n+Math.imul(n^n>>>7,n|61);return ((n^n>>>14)>>>0)/4294967296}}
const az=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y),toward=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)});
const along=(o,ang,r,q=0)=>({x:o.x+cos(ang)*r-sin(ang)*q,y:o.y+sin(ang)*r+cos(ang)*q});
const dirs=[[1,0],[0,1],[-1,0],[0,-1]];
const U=i=>i*181+25*sin(i*1.45+.2)+21*(chance(i,42,2)-.5);
const V=j=>j*176+27*sin(j*1.61-.9)+18*(chance(j,39,3)-.5);
function pos(u,v){
 let w=(terrainSeed()%1009)*.63;
 return {x:u+.33*v+23*sin(v*.016+w)+9*cos(.028*v+.011*u)+6*sin(.042*v-.007*u+w)+16*sin(.009*u-1.4),
 y:v-.33*u+24*sin(.016*u+w)+8*cos(.033*u+.014*v+1.4)+5*sin(.04*u-.008*v)+17*sin(.008*v+w*.7)};
}
function inverse(x,y){
 let u=(x-.33*y)/1.109,v=(y+.33*x)/1.109;
 for(let j=0;j<4;j++){let p=pos(u,v);let dx=x-p.x,dy=y-p.y;u+=(dx-.33*dy)/1.109;v+=(dy+.33*dx)/1.109}return {u,v}
}
function node(i,j){
 if(paintedStart()&&j===0){
  if(i===-.5)return lundPoint(145,486);
  if(i===0)return lundPoint(558,454);
 }
 return pos(U(i),V(j))
}
function exits(i,j,d){
 d=(d+4)%4;
 if(paintedStart()&&j===0){
  if(i===-.5)return d!==1;
  if(i===0)return d!==3;
 }
 let [x,y]=dirs[d],a=Math.floor(i/2),b=Math.floor(j/2);
 if(a!==Math.floor((i+x)/2)||b!==Math.floor((j+y)/2)||(a===0&&b===0))return true;
 // Disjoint pairs of junctions sometimes share a field instead of a lane.
 let n=hash(a,b,736)%6;
 return !(n===((d%2===0)?(j&1):2+(i&1)));
}
function makePath(p){
 let lens=[0],total=0;for(let i=1;i<p.length;i++){total+=dist(p[i-1],p[i]);lens.push(total)}
 function at(d){
 d=clamp(d,0,total);let l=0,r=p.length-1;
 while(l+1<r){let m=(l+r)>>1;if(lens[m]<d)l=m;else r=m}
 return toward(p[l],p[r],(d-lens[l])/(lens[r]-lens[l]||1))}
 return {p,total,at,angle(d){return az(at(d-1.3),at(d+1.3))}}
}
// The two staggered T-junctions in the illustration take the place of one
// generated crossing. Both directions share exactly the same spline samples.
const lundPoint=(x,y)=>({x:(x-540)/6.5,y:(y-449)/(6.5*K)});
const lundRoads=new Map();
function lundRoad(i,j,d,ni,nj,via){
 const pts=[node(i,j),...via.map(xy=>lundPoint(...xy)),node(ni,nj)];
 const p=[pts[0]];
 for(let n=0;n<pts.length-1;n++){
  let a=pts[n],b=pts[n+1],prev=pts[n-1]||a,next=pts[n+2]||b;
  const tangent=(u,v)=>toward({x:0,y:0},{x:v.x-u.x,y:v.y-u.y},dist(a,b)/dist(u,v)/3);
  const t1=tangent(prev,b),t2=tangent(a,next);
  const c={x:a.x+t1.x,y:a.y+t1.y},e={x:b.x-t2.x,y:b.y-t2.y};
  const steps=Math.max(8,Math.ceil(dist(a,b)/1.3));
  for(let k=1;k<=steps;k++){
   let t=k/steps,mid=toward(c,e,t);
   p.push(toward(toward(toward(a,c,t),mid,t),toward(mid,toward(e,b,t),t),t));
  }
 }
 function add(i,j,d,nx,ny,samples){
  lundRoads.set([i,j,d].join(','),Object.assign(makePath(samples),{i,j,d,nx,ny}));
 }
 add(i,j,d,ni,nj,p);add(ni,nj,(d+2)%4,i,j,p.slice().reverse());
}
function mapLundRoads(){
 lundRoad(-1,0,0,-.5,0,[[-570,562],[-350,520],[-158,510],[0,500],[95,492]]);
 lundRoad(-.5,0,0,0,0,[[210,480],[323,472],[423,463],[510,455]]);
 lundRoad(0,0,0,1,0,[[603,444],[673,435],[830,412],[966,390],[1080,369],[1280,334],[1525,249],[1790,165]]);
 lundRoad(0,-1,1,-.5,0,[[138,-231],[213,-126],[232,-49],[228,20],[208,144],[179,285],[157,392],[145,458]]);
 lundRoad(0,0,1,0,1,[[564,477],[593,501],[606,529],[601,555],[579,586],[548,620],[532,650],[487,672],[440,694],[411,720],[403,759],[401,833],[403,901],[422,1000],[491,1101],[667,1204]]);
}
function edge(i,j,d){
 if(paintedStart() && abs(i)<=1 && abs(j)<=1){
  if(!lundRoads.size)mapLundRoads();
  const custom=lundRoads.get([i,j,d].join(','));
  if(custom)return custom;
 }
 const [di,dj]=dirs[d],nx=i+di,ny=j+dj;
 let a=U(i),b=V(j),c=U(nx),e=V(ny),p=[];
 for(let k=0;k<=120;k++)p.push(pos(mix(a,c,k/120),mix(b,e,k/120)));
 return Object.assign(makePath(p),{i,j,d,nx,ny});
}
function proposed(e,signal,course){
 const {nx,ny,d}=e,preferred=signal?(d+signal+4)%4:course;
 if((preferred+2)%4!==d&&exits(nx,ny,preferred))return preferred;
 if(exits(nx,ny,d))return d;
 if(worldSeed===LUND&&ny===0){
  if(nx===-.5)return 0;
  if(nx===0)return 2;
 }
 return (d+(hash(nx,ny,4)%2?1:3))%4;
}
function roundedTurn(e,next,radius){
 const a=e.at(e.total-radius),b=e.at(e.total),c=next.at(radius),p=[];
 for(let k=0;k<=28;k++){let t=k/28;p.push(toward(toward(a,b,t),toward(b,c,t),t))}
 return Object.assign(makePath(p),{radius,prior:edge(e.nx,e.ny,(e.d+2)%4)})
}
function newRide(state){
 if(mappedRide())return realRide(state);
 let road=state?edge(state.i,state.j,state.d):edge(worldSeed===LUND?-.5:0,0,0);
 let d=state?clamp(state.s,0,road.total):road.total*(worldSeed===LUND?.34:.45);
 // After a forced turn at a T-junction return to the chosen bearing. Otherwise
 // an unattended bike can trace the same block forever.
 let course=state?.course??road.d,turn=null,signal=state?.signal||0,meters=state?state.m:0;
 if(state?.arc){
  const {i,j,k,radius}=state.arc;
  turn=roundedTurn(edge(i,j,k),road,radius);
 }
 function tick(amount){
  if(!amount)return;
  meters+=amount;d+=amount;
  if(turn){
    if(d>=turn.total){d=d-turn.total+turn.radius;turn=null}
  }else if(d>=road.total-8){
    let dir=proposed(road,signal,course);
    if(d<road.total&&dir===road.d)return;
    let next=edge(road.nx,road.ny,dir);
    if(dir!==road.d){
      if(signal!==0){signal=0;course=dir}
      const r=Math.min(8,Math.max(.005,road.total-d+amount));
      turn=roundedTurn(road,next,r);d-=road.total-r;road=next;
      if(d>=turn.total){d=d-turn.total+r;turn=null}
    }else if(d>=road.total){d-=road.total;road=next}
  }
 }
 function reverse(){
  if(turn){
    const p=turn.p.slice().reverse(),prev=road,radius=turn.radius;
    road=turn.prior;d=turn.total-d;turn=Object.assign(makePath(p),{radius,prior:prev});
  }else{road=edge(road.nx,road.ny,(road.d+2)%4);d=road.total-d}
  course=road.d;signal=0
 }
 return {
  get pos(){return (turn||road).at(d)},get angle(){return (turn||road).angle(d)},
  get curve(){let path=turn||road,t=path.angle(d+2.3)-path.angle(d-2.3);return Math.sin(t)},
  get meters(){return meters},get road(){return road},get signal(){return signal},
  get remaining(){return turn?road.total-turn.radius+turn.total-d:road.total-d},
  get onTurn(){return !!turn},get next(){return proposed(road,signal,course)},
  save(){return {i:road.i,j:road.j,d:road.d,s:d,m:meters,seed:worldSeed,course,signal,
     arc:turn?{i:turn.prior.nx,j:turn.prior.ny,k:(turn.prior.d+2)%4,radius:turn.radius}:null}},
  choose(s){if(s===0)course=road.d;signal=s},reverse,tick
 }
}
