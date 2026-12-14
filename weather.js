'use strict';
// A season lasts a full day in the valley, regardless of where the player sets
// the clock. Weather continues when a season is pinned. All timers are local.
const climate=(()=>{
 const defaults={season:'summer',age:0,hold:false,weather:'auto',elapsed:0,pack:.32};
 let state={...defaults},wet=0,visible='summer',prior=null,weight=1;
 function forecast(){
  if(state.weather!=='auto')return state.weather==='wet'?1:0;
  // A shower arrives, lingers and passes. Start winter in falling snow.
  const [period,start,end,offset]={
   spring:[164,38,90,0],summer:[236,92,135,0],
   autumn:[139,18,92,0],winter:[194,8,137,34]
  }[state.season];
  const t=(state.elapsed+offset)%period;
  return progress(start,start+11,t)*(1-progress(end-13,end,t));
 }
 function restore(saved){
  state={...defaults,...saved};
  if(!seasonOrder.includes(state.season))state.season='summer';
  visible=state.season;prior=null;weight=1;
  wet=saved?.wet??forecast();
 }
 function choose(season){
  if(state.season===season)return;
  state.season=season;state.age=state.elapsed=0;
  state.pack=defaults.pack;wet=forecast();
 }
 function tick(dt){
  state.elapsed+=dt;
  if(!state.hold){
   state.age+=dt;
   if(state.age>=daySeconds){
    const next=(seasonOrder.indexOf(state.season)+1)%seasonOrder.length;
    choose(seasonOrder[next]);
    if(state.season==='spring')valleyLife.newCrop();
    timeControls(true);saveRide();
   }
  }
  if(state.season==='winter')state.pack=Math.min(1,state.pack+dt*wet/72);
  const goal=forecast();
  wet=reduce?goal:wet+clamp(goal-wet,-dt*.75,dt*.75);
 }
 function sky(){
  // If another choice arrives during a dissolve, finish the current pair
  // first. Only the last pending selection needs a new landscape.
  const f=landscape.previous&&landscape.bitmap?.frame;
  if(f&&f.season!==state.season)return fieldLight(hour,f.season,f.light.wet,f.light.pack);
  return fieldLight(hour,state.season,wet,state.season==='winter'?state.pack:0);
 }
 function amount(name){
  return (visible===name?weight:0)+(prior===name?1-weight:0);
 }
 function foreground(target,overview){
  const current=overview?null:landscape.bitmap?.frame;
  visible=current?.season??target.season;
  prior=landscape.previous?.frame.season;
  weight=landscape.blend;
  const b=visible===target.season?target:current.light;
  if(!prior)return b;
  return blendSky(landscape.previous.frame.light,b,weight);
 }
 function blendSky(a,b,weight){
  const value={...b};
  for(const key of ['night','lamp','sun','strength','gold','moon','dx','dy','wet','pack','rain','snow'])
    value[key]=mix(a[key],b[key],weight);
  for(const key of ['filter','ambient']){
   const rgb=sky=>sky[key].match(/[\d.]+/g).map(Number);
   const to=rgb(b);
   value[key]='rgb('+rgb(a).map((n,i)=>mix(n,to[i],weight).toFixed(2)).join(',')+')';
  }
  return value;
 }
 const r=rng(12478);
 const particles=Array.from({length:1550},()=>[r(),r(),r(),r()]);
 const mod=x=>x-Math.floor(x);
 function precipitation(c,t,rain,snow){
  // Keep the weather legible without a fast, full-screen flurry when
  // the device asks for less motion.
  let count=clamp(Math.round(W*H/834),330,particles.length);
  if(reduce){count=Math.ceil(count*.21);t*=.29}
  if(snow>.001){
   c.fillStyle='#fff';
   for(let i=0;i<count;i++){
    const [a,b,d,e]=particles[i],size=d*d;
    const x=mod(a+(t*(20+size*27)+14*sin(t*1.65+e*7)+5*sin(t*3+d*27))/W)*W;
    const y=mod(b+(t*(54+106*size)+6*cos(t*2+e*9))/H)*H;
    c.globalAlpha=snow*(.33+size*.53);
    c.beginPath();c.ellipse(x,y,.59+size*1.67,.66+size*2.33,-.32,0,TAU);c.fill();
   }
  }
  if(rain>.001){
   c.globalAlpha=rain;c.strokeStyle='#e1f0ff60';c.lineWidth=1.06;c.beginPath();
   for(let i=0;i<count*.69;i++){
    const [a,b,d,e]=particles[i],u=t*(.8+e*.42);
    const y=mod(b+u*818/H)*H,x=mod(a+u*228/W)*W,L=(7+21*d*d)*(reduce?.58:1);
    c.moveTo(x,y);c.lineTo(x+.28*L,y+L);
   }
   c.stroke();
  }
 }
 // Anchor fluttering leaves and petals to actual trees, including the orchard.
 function foliage(c,t,autumn,spring){
  if(!mappedRide()||(!autumn&&!spring))return;
  const sources=landscape.bitmap?.frame.leaves??landscape.previous?.frame.leaves;
  if(!sources)return;
  const colors=['#d57b29','#e69823','#ebba45','#b94717','#ffd273'];
  let budget=180;
  for(const p of sources){
   if(abs(p.x-cam.x)>W/(2*scale)+34||abs(p.y-cam.y)>H/(2*scale*K)+34)continue;
   const alpha=autumn+(p.k<7?spring:0);
   if(!alpha)continue;
   const id=hash(Math.round(p.x*10),Math.round(p.y*10),121);
   for(let i=0;i<4;i++){
    const [a,b,d,e]=particles[(id+i)%particles.length];
    const f=mod(a+t*(.23+.13*d));
    const x=W/2+(p.x-cam.x+(e-.5)*p.s+f*(10+9*b)+sin(t*2.7+20*e)*1.1)*scale;
    const y=H/2+((p.y-cam.y)*K+mix(-p.s*.81,3+6*e,f)+.46*sin(t*6+8*a))*scale;
    if(x< -8||x>W+8||y< -8||y>H+8)continue;
    c.globalAlpha=alpha*progress(0,.14,f)*(1-progress(.72,1,f));
    const size=Math.min(1.55,scale/7);
    disc(c,x,y,(1.6+2.43*d)*size,(.45+d*1.45)*size*(.66+.33*sin(t*3.5+5*a)),
      d*alpha<autumn?colors[(id+i)%5]:'#fff3e5',t*3.5+TAU*b);
    if(--budget<=0)return;
   }
  }
 }
 function draw(c){
  if(atPainting||leavingPainting)return;
  const k=progress(.48,.92,z)*progress(.85,2.6,scale);
  if(!k)return;
  c.save();
  if(!reduce)foliage(c,clock,k*amount('autumn'),k*amount('spring'));
  precipitation(c,clock,k*light.rain,k*light.snow);
  c.restore();
 }
 return {restore,choose,tick,sky,foreground,amount,draw,blendSky,
  save:()=>({...state,wet}),get state(){return state}};
})();
