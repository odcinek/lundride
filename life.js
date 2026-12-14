'use strict';
// All locations are in the illustrated survey's ground metres. Paint only
// nearby details over the cached scenery, using the same lens as the rider.
const valleyLife=(()=>{
  const radius=3.5, width=radius*2, turn=radius*PI;
  // Parcel in hybridData.fields, bearing, metres/second, passes already
  // worked. A fractional pass puts the mower partway down the next row.
  const fields=[
    [912,-.53,2.65,4.21],
    [934,.585,2.1,5.64],
    [758,1.955,2.42,3.37],
    [365,.204,2.16,7.58],
    [438,PI-.265,2.35,6.42]
  ].map(planField);

  // Work in the tractor's frame. Survey the parcel only once; even on
  // sloping field margins the mower and its trail share the same route.
  function planField([id,angle,rate,passes]){
    const points=realPoints(hybridData.fields[id][2][0]);
    const [west,north,east,south]=pathBounds(points);
    const x=(west+east)/2,y=(north+south)/2;
    const u=cos(angle),v=sin(angle);
    const border=points.map(p=>({x:(p.x-x)*u+(p.y-y)*v,y:(p.y-y)*u-(p.x-x)*v}));
    const [left,top,right,bottom]=pathBounds(border);
    const shape=pen(border,true);
    function span(t){
      let lo=right,hi=left;
      for(let i=0,j=border.length-1;i<border.length;j=i++){
        const p=border[j],q=border[i];
        if((p.y>t)===(q.y>t))continue;
        const cross=mix(p.x,q.x,(t-p.y)/(q.y-p.y));
        lo=Math.min(lo,cross);hi=Math.max(hi,cross);
      }
      return [lo,hi];
    }
    const rows=[];
    for(let t=top+width+radius;t<=bottom-width-radius;t+=width){
      // Leave a cut headland for the turn and the sweep of the implement.
      const edges=[span(t-radius),span(t),span(t+radius)];
      const lo=Math.max(...edges.map(e=>e[0]))+9;
      const hi=Math.min(...edges.map(e=>e[1]))-9;
      if(hi-lo>12)rows.push({lo,hi,t});
    }
    // Share the turn centre between consecutive passes. The arc exits
    // exactly on the return line, including at a narrowing end of a field.
    let distance=0,offset=0;
    for(const [i,row] of rows.entries()){
      const dir=i%2?-1:1,next=rows[i+1]??row;
      const start=i?rows[i-1].end:row.lo;
      const end=dir>0?Math.min(row.hi,next.hi):Math.max(row.lo,next.lo);
      const length=dir*(end-start);
      Object.assign(row,{start,end,length,dir,distance});
      if(i===Math.floor(passes))offset=distance+length*(passes-i);
      distance+=length+turn;
    }
    return {x,y,angle,rate,offset,rows,shape,left,top,right,bottom,
      reach:Math.max(east-west,south-north)/2+10};
  }
  // Edge, start and end along the lane. Each dog stays in its own yard.
  const yards=[[2,9,94],[76,104,171],[518,292,365]];
  const pastures=[[362,65,7],[563,109,5],[1167,348,6],[-44,1222,9],[-980,565,5]];
  const ponds=[lundPoint(244,524),lundPoint(464,631)];
  let time=0,work=0,stoppedFor=0,dogs=[],stacks,lanes,underpasses;
  const tyre=[];
  const harvestSeason=()=>climate.amount('summer')+climate.amount('autumn');
  const dry=sky=>1-progress(.08,.58,sky.wet??0);
  function remember(trail,p,step,limit){
    if(trail.length){
      const gap=dist(trail.at(-1),p);
      if(gap<step)return;
      if(gap>15)trail.length=0;
    }
    trail.push({x:p.x,y:p.y,time});
    if(trail.length>limit)trail.shift();
  }

  function restore(state){
    flightTimes=perches.map((_,i)=>state?.birds?.[i]??-1);
    time=state?.time??0;tyre.length=0;
    work=state?.work??0;stoppedFor=state?.stoppedFor??0;
    dogs=yards.map(([id,start,end],i)=>{
      const road=localRoads()[id];
      const at=(d,offset)=>along(road.at(d),road.angle(d),0,offset);
      const posts=lineSamples(u=>at(mix(start,end,u),-4.3),Math.ceil((end-start)/3.7));
      const run=makePath(lineSamples(u=>at(mix(start+1,end-1,u),-7.1),45));
      const home=run.total*.14;
      return {posts,run,home,prints:[],center:run.at(run.total/2),id,
        s:home,v:0,face:-1,wait:0,stride:0,...state?.dogs?.[i]};
    });
  }
  function save(){
    return {time,work,stoppedFor,birds:flightTimes.slice(),dogs:dogs.map(({s,v,face,wait,stride})=>({s,v,face,wait,stride}))};
  }

  function chase(dog,p,dt,day){
    const {run,home,center}=dog;
    const near=day&&abs(p.x-center.x)<73&&abs(p.y-center.y)<56;
    let goal=home,pace=2.6,following=false;
    dog.wait=Math.max(0,dog.wait-dt);
    if(near){
      // Project onto the fence, so turning back or stopping on the lane
      // changes the dog's mind without snapping it to the rider.
      const a=run.p[0],b=run.p.at(-1);
      const u=((p.x-a.x)*(b.x-a.x)+(p.y-a.y)*(b.y-a.y))/dist(a,b)**2;
      const closest=run.at(u*run.total);
      if(dist(closest,p)<27){
        goal=clamp(u*run.total,0,run.total);
        pace=15.65;following=true;
        dog.wait=3.2;
        // Once the cyclist stops, come up to the fence, take a few
        // steps to sniff along it and return. Give chase on departure.
        if(stoppedFor>1.5){
          const t=(stoppedFor-1.5)%9.4;
          const wander=progress(0,3.3,t)-progress(4.8,7.2,t);
          goal+=(goal<run.total/2?6.7:-6.7)*wander;
          pace=abs(goal-dog.s)>10?15.65:3.8;
        }
      }
    }
    if(!following){
      if(dog.wait>0)goal=dog.s;
      else if(day){
        // Short walks from the gate even when nobody is passing.
        const t=(time+(dog.id-2)*.39)%23;
        const walk=progress(0,6,t)-progress(8,15,t);
        goal+=Math.min(12,run.total*.24)*walk;
      }
    }
    const gap=goal-dog.s;
    const wanted=Math.sign(gap)*Math.min(pace,Math.sqrt(2*30*abs(gap)),abs(gap)*5);
    dog.v+=clamp(wanted-dog.v,-dt*32,dt*32);
    const before=dog.s;
    dog.s=clamp(dog.s+dt*dog.v,0,run.total);
    if(dog.s===0||dog.s===run.total)dog.v=0;
    if(abs(dog.v)>.25)dog.face=Math.sign(dog.v);
    else if(near&&abs(p.x-run.at(dog.s).x)>2)dog.face=Math.sign(p.x-run.at(dog.s).x);
    dog.stride+=abs(dog.s-before)*TAU/(2.4+abs(dog.v)*.17);
  }
  function advance(dt,rider,light,moving=true){
    time+=dt;
    stoppedFor=moving?0:stoppedFor+dt;
    // Match the season's daylight. Slow down on wet ground and stop
    // throwing dust, without freezing a mower halfway along a row.
    work+=dt*harvestSeason()*light.sun*mix(.55,1,dry(light));
    const p=rider.pos;
    stirFlock(p,dt);
    const snow=climate.amount('winter');
    if(snow)remember(tyre,p,.65,124);else tyre.length=0;
    for(const dog of dogs){
      chase(dog,p,dt,light.night<.85);
      if(snow)remember(dog.prints,dog.run.at(dog.s),.9,60);
      else dog.prints.length=0;
    }
  }

  // The artwork under us has already been glazed. Tint the moving pigments
  // individually, rather than filtering a second full-screen canvas.
  let exposure,exposureFactors,swatches;
  function pigment(hex){
    if(exposure!==light){
      const filter=light.filter.match(/[\d.]+/g),ambient=light.ambient.match(/[\d.]+/g);
      exposure=light;
      swatches=new Map();
      exposureFactors=filter.map((n,i)=>[+ambient[i],n*(255-ambient[i])/65025]);
    }
    if(!swatches.has(hex)){
      const rgb=exposureFactors.map(([base,gain],i)=>Math.round(base+gain*parseInt(hex.slice(1+i*2,3+i*2),16)));
      swatches.set(hex,'rgb('+rgb.join(',')+')');
    }
    return swatches.get(hex);
  }
  function polygon(c,color,points){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.closePath();c.fillStyle=color;c.fill();
  }
  function stroke(c,color,width,...points){
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function shadow(c,x,y,r,h,height){
    c.save();
    c.globalAlpha*=light.strength*.45;
    disc(c,x+light.dx*height,y+light.dy*height,r,h,'#151c1b');
    c.restore();
    disc(c,x,y,r*.84,h*.66,'#16181148');
  }
  function fence(c,posts){
    c.save();c.scale(1,K);
    const rails=pen(posts);
    c.lineJoin='round';
    ink(c,rails,'#30241269',.78);
    c.save();c.translate(0,-.9);
    ink(c,rails,pigment('#5a412d'),.42);
    c.translate(0,-.18);ink(c,rails,pigment('#d1b485'),.21);
    c.translate(0,-.73);ink(c,rails,pigment('#604531'),.46);
    c.translate(0,-.2);ink(c,rails,pigment('#efd7ab'),.27);
    c.restore();
    for(const p of posts){
      const h=2.28+.14*sin(p.x);
      c.fillStyle=pigment('#4b3226');c.fillRect(p.x-.19,p.y-h,.38,h);
      c.fillStyle=pigment('#ebc593');c.fillRect(p.x-.18,p.y-h,.16,h*.87);
      c.fillStyle=pigment('#ffedcc');c.fillRect(p.x-.21,p.y-h,.42,.22);
    }
    const snow=climate.amount('winter');
    if(snow){
      const depth=.3+.54*light.pack;
      c.globalAlpha*=snow;
      c.translate(0,-2.1-depth*.5);
      ink(c,rails,pigment('#fbfdff'),depth);
      for(const p of posts)disc(c,p.x,p.y-.18-.14*sin(p.x),.49,depth*.85,pigment('#fafdff'));
    }
    c.restore();
  }

  function snowTracks(c,snow){
    c.save();c.scale(1,K);
    const alpha=c.globalAlpha*snow;
    c.lineCap='round';
    for(let i=1;i<tyre.length;i++){
      const p=tyre[i-1],q=tyre[i];
      c.globalAlpha=alpha*progress(0,18,i)*(1-progress(5,15,time-p.time));
      stroke(c,pigment('#edf5ff'),.31,[p.x,p.y+.15],[q.x,q.y+.15]);
      stroke(c,pigment('#7b8fa9'),.2,[p.x,p.y],[q.x,q.y]);
    }
    for(const dog of dogs){
      for(const [i,p] of dog.prints.entries()){
        c.globalAlpha=alpha*.68*(1-progress(5,17,time-p.time));
        const side=i%2?.24:-.24;
        disc(c,p.x,p.y+side,.23,.19,pigment('#7f96b0'));
        disc(c,p.x-.31,p.y+side,.12,.13,pigment('#91a6be'));
      }
    }
    c.restore();
  }

  function collie(c,dog,index){
    const {run,s,face,v,stride,wait}=dog;
    const p=run.at(s),a=run.angle(s),dir=face*Math.sign(cos(a));
    const runMix=progress(.2,4,abs(v)),bound=sin(stride),lift=runMix*.13*(1-cos(2*stride));
    const sit=wait===0&&abs(v)<.2;
    const dark=pigment(index===1?'#77391f':'#24232a'),coat=pigment(index===1?'#bc602c':'#383841');
    const white=pigment('#fff6e0'),shade=pigment('#bcb6af'),nose=pigment('#161619');
    c.save();c.translate(p.x,p.y*K);
    // Illustration scale follows the exaggerated cyclist at phone sizes.
    const k=clamp(9/scale,1.85,2.65);
    c.scale(k,k);
    shadow(c,0,0,.82,.22,.42);
    c.transform(dir,K*sin(a)*face,0,1,0,-lift);
    c.lineJoin=c.lineCap='round';
    const rear=sit?-.29:-.53,front=-.54;
    const wag=sin(time*(wait>0?14:4.2))*(wait>0?.17:.065);
    const tailY=rear+(sit?.16:-.14)+wag+runMix*bound*.1;
    stroke(c,dark,.175,[-.33,rear],[-.66,rear-.04],[-.94,tailY]);
    stroke(c,white,.12,[-.94,tailY],[-1.11,tailY-.07]);
    for(const side of [-1,1]){
      for(const frontLeg of [false,true]){
        const hip=frontLeg?.33:-.34,top=frontLeg?front:rear;
        const phase=stride+(frontLeg?0:PI)+side*.53;
        const reach=runMix*.41*sin(phase)+side*.07;
        const foot=side*.054-runMix*.16*Math.max(0,cos(phase));
        const knee=hip+reach*.52+(frontLeg?.035:-.093);
        stroke(c,side<0?dark:frontLeg?white:coat,.113,[hip,top],[knee,top*.5],[hip+reach,foot]);
        stroke(c,side<0?shade:white,.088,[hip+reach-.02,foot],[hip+reach+.085,foot]);
      }
      if(side===-1)disc(c,0,(rear+front)/2,.56,.23,dark,sit?-.37:.015);
    }
    disc(c,-.09,(rear+front)/2-.036,.43,.17,coat,sit?-.37:0);
    disc(c,.325,-.58,.194,.265,white,-.33);
    c.translate(.47,-.826+.059*bound*runMix+(sit?.025*sin(time*2):0));
    stroke(c,pigment('#cf442b'),.085,[-.205,.043],[.044,.233]);
    polygon(c,dark,[[-.18,.04],[-.225,-.29],[.003,-.174],[.129,-.302],[.18,0]]);
    disc(c,0,0,.213,.18,dark);
    disc(c,.192,.073,.168,.092,white,.07);
    disc(c,.09,-.018,.045,.128,white,-.35);
    disc(c,.336,.038,.055,.046,nose);
    if(runMix>.3)stroke(c,pigment('#db7863'),.053,[.207,.156],[.19,.251]);
    c.restore();
  }

  // Shared axonometric projection for the cab, wheels and passing cars.
  function vehicle(c,a){
    const u=cos(a),v=sin(a),side=Math.sign(u)||1,end=Math.sign(v)||1;
    const point=(x,y,z)=>[u*x-v*y,(v*x+u*y)*K-.8*z];
    function box(x,y,z,l,w,h,top,wall,cap){
      const left=x-l/2,right=x+l/2,front=y+side*w/2,back=y-side*w/2,high=z+h;
      const X=x+end*l/2;
      polygon(c,pigment(wall),[point(left,front,z),point(right,front,z),point(right,front,high),point(left,front,high)]);
      polygon(c,pigment(cap),[point(X,front,z),point(X,back,z),point(X,back,high),point(X,front,high)]);
      polygon(c,pigment(top),[point(left,front,high),point(right,front,high),point(right,back,high),point(left,back,high)]);
    }
    return {point,box,side};
  }

  function tractor(c,a,metres,cutting,green){
    const {point,box,side}=vehicle(c,a);
    const dark=pigment('#252627'),rim=pigment('#ded6bd');
    const red=green?'#47764a':'#b73825',bright=green?'#7fac61':'#ef6041',deep=green?'#254734':'#822922';
    shadow(c,0,0,3.4,1.22,1.5);
    function wheel(x,y,r){
      const roll=metres/r,face=point(x,y+side*.28,r);
      const rx=r*Math.max(.12,abs(cos(a)));
      const dir=y*side>0?1:-1;
      for(let i=-2;i<=2;i++){
        const [px,py]=point(x,y+side*i*.14,r);
        disc(c,px,py,rx,r*.89,i===2?dark:pigment('#383636'));
      }
      if(dir<0)return;
      const [px,py]=face;
      disc(c,px,py,.58*rx,r*.52,rim);
      disc(c,px,py,.31*rx,r*.28,pigment(red));
      disc(c,px+.4*rx*cos(roll),py+.36*r*sin(roll),.083*r,.08*r,dark);
    }
    // Cutting bar, drawbar and the two far wheels behind the body.
    box(-2.97,0,.18,.66,5.63,.28,'#e1a240','#8d542d','#986533');
    box(-2.61,0,.48,.38,5.22,.15,'#f4c45d','#a56431','#924326');
    for(const i of [-1,1])stroke(c,dark,.14,point(-1.6,0,.72),point(-2.93,i*1.66,.53));
    wheel(-1.08,-side*1.08,1.06);wheel(1.52,-side*.92,.69);
    box(.22,0,.63,4.1,1.59,.62,red,'#40302c','#282727');
    box(.2,0,1.21,3.9,1.81,.6,bright,red,deep);
    box(1.24,0,1.8,1.82,1.53,.25,bright,red,deep);
    box(-.88,0,1.65,1.93,1.92,1.5,'#80a2ab','#4d666b','#30474e');
    for(const x of [-1.8,-.22,.02])stroke(c,dark,.1,point(x,side*.96,1.68),point(x,side*.96,3.14));
    stroke(c,pigment('#b3cbcb'),.085,point(-1.57,side*.97,2.89),point(-.54,side*.97,2.89));
    box(-.88,0,3.1,2.22,2.21,.225,'#fff4d9','#e0ba8d','#bf9465');
    box(.69,-side*.65,1.91,.17,.17,1.35,'#74726c','#373536','#242426');
    box(-1.44,-.6,3.325,.28,.28,.26,'#ffe6a5','#f59723','#ae541e');
    for(const y of [-.58,.58]){
      const [x0,y0]=point(2.16,y,1.69);
      disc(c,x0,y0,.14,.115,rim);
    }
    wheel(-1.08,side*1.08,1.06);wheel(1.52,side*.92,.69);
    if(cutting){
      for(let i=0;i<9;i++){
        const f=(time*.77+i*.378)%1;
        const [x,y]=point(-3.4-f*5,sin(i*413)*2.65,1.2*f);
        c.save();c.globalAlpha*=.26*(1-f);
        disc(c,x,y,.5+f*1.9,.47+f,pigment('#f9d89b'));c.restore();
      }
    }
  }

  function windrow(j,cut){
    const path=new Path2D();
    for(let k=0;k<=Math.ceil(cut/2);k++){
      const at=Math.min(k*2,cut);
      path.lineTo(at,.3*sin(at*.144+j)+.11*sin(at*.49+1.9*j));
    }
    return path;
  }

  function harvest(c,field,green){
    const {x,y,angle,rate,offset,rows,shape,left,top,right,bottom}=field;
    const last=rows.at(-1);
    const finish=last.distance+last.length;
    const metres=Math.min(offset+rate*work,finish);
    let index=0;
    while(index+1<rows.length&&rows[index+1].distance<=metres)index++;
    const active=rows[index];
    const {dir,start,t,length}=active;
    const u=metres===finish?length:metres-active.distance;
    // The bar trails the cab by 3.76 m. Pre-existing tracks and new ones
    // meet at that exact point, even on a restored or westbound pass.
    const cutTo=start+dir*clamp(u-3.76,0,length);
    c.save();c.translate(x,y*K);
    c.save();c.scale(1,K);c.rotate(angle);
    c.clip(shape);
    // Carry the stubble all the way back to the irregular field edge.
    // A thin perimeter pass gives the driver room to turn at either end.
    const swath=new Path2D();
    swath.rect(left,top,right-left,t-radius-top);
    const from=dir>0?left:cutTo,to=dir>0?cutTo:right;
    swath.rect(from,t-radius,to-from,width);
    if(metres===finish)swath.rect(left,t-radius,right-left,bottom-t+radius);
    c.save();c.globalAlpha*=.25;
    paint(c,swath,pigment('#aa6528'));
    c.lineJoin='round';ink(c,shape,pigment('#ad7434'),width*1.8);
    c.restore();
    ink(c,shape,'#52340e48',.7);
    for(const [j,row] of rows.entries()){
      const done=row!==active;
      const corner=done?PI:Math.max(0,(u-length)/radius);
      c.save();c.translate(row.start,row.t);c.scale(row.dir,1);
      // Tyre tracks bend into the next pass; the hay stops during turns.
      for(const side of [-1.3,1.3]){
        c.beginPath();c.moveTo(0,side);c.lineTo(done?row.length:Math.min(u,length),side);
        if(corner)c.arc(row.length,radius,radius-side,-PI/2,corner-PI/2);
        c.strokeStyle='#44280e39';c.lineWidth=.32;c.stroke();
      }
      const cut=done?row.length:abs(cutTo-start);
      if(cut>0){
        // Only the current windrow grows. Reuse the finished paths.
        const path=done?(row.hay??=windrow(j,cut)):windrow(j,cut);
        c.lineCap='round';
        ink(c,path,'#76461165',1.08);
        c.globalAlpha*=.72;
        c.setLineDash([1.1,.32,.72,.17,2.2,.16]);c.lineDashOffset=j*1.03;
        ink(c,path,pigment('#f7d384'),.68);
      }
      c.restore();
      if(!done)break;
    }
    c.restore();
    const arc=Math.max(0,(u-length)/radius);
    const alongRow=start+dir*(Math.min(u,length)+radius*sin(arc));
    const across=t+radius*(1-cos(arc));
    c.translate(alongRow*cos(angle)-across*sin(angle),(alongRow*sin(angle)+across*cos(angle))*K);
    c.scale(1.23,1.23);
    tractor(c,angle+(dir>0?arc:PI-arc),metres,
      u<length&&dry(light)>.9&&light.sun>.5&&!reduce,green);
    c.restore();
  }

  // Sheep keep a loose family grouping. Each animal alternates walking
  // with grazing and briefly looks up when a bicycle comes near.
  function pasture(c,x,y,n,p){
    const r=rng(hash(x,y,927));
    for(let i=0;i<n;i++){
      const lamb=i%4===1,phase=r()*19,period=11+r()*8;
      const t=(time+phase)%period/period;
      const walk=progress(.08,.32,t)-progress(.64,.92,t);
      const X=x+((i*11)%n-(n-1)*.5)*3+(r()-.5)*4+walk*2.2;
      const Y=y+(i-n*.5)*2.48+sin(i*7.7)*2;
      const watch=progress(34,13,Math.hypot(X-p.x,Y-p.y));
      const head=Math.max(watch,progress(.33,.43,t)-progress(.51,.63,t));
      const stepping=(walk>0&&walk<1);
      c.save();c.translate(X,Y*K);
      const k=lamb?1.17:1.68;
      const bearing=PI*(progress(.47,.54,t)-progress(.92,1,t));
      const facing=cos(bearing);
      c.scale(k,k);
      shadow(c,0,0,.84,.27,.47);
      const face=pigment('#453b36'),wool=pigment(lamb?'#fff4da':'#f5e7cd');
      for(const leg of [-1,1])for(const side of [-1,1]){
        const base=leg*.38*facing+side*.135;
        const stride=stepping?side*.102*sin(walk*TAU*2)*facing:0;
        stroke(c,face,.106,[base,-.44],[base+stride,side*.065]);
      }
      const length=.44+.238*abs(facing);
      disc(c,0,-.545,length,.398,pigment('#baae9e'));
      disc(c,-.055*facing,-.64,length-.07,.326,wool);
      disc(c,-.65*facing,-.46,.139,.123,wool);
      c.translate(facing*(.63+.05*cos(phase+time)),-.208-head*.555+.08*sin(bearing));
      disc(c,0,0,.203,.27,face,-.48*facing);
      disc(c,.024,-.15,.27,.075,face,.34);
      disc(c,-.074*facing,-.174,.155,.098,wool);
      c.restore();
    }
  }

  // Birds wait on the last few posts. The rider or collie can flush
  // them in either direction. Stay away until the lane is quiet again.
  const perches=[7,5,4,2];
  let flightTimes=[];
  function stirFlock(p,dt){
    const dog=dogs[0],q=dog.run.at(dog.s);
    for(const [i,n] of perches.entries()){
      const post=dog.posts.at(-n);
      const near=dist(p,post)<18||dist(q,post)<12;
      let t=flightTimes[i];
      if(t<0){
        if(near)t=0;
      }else{
        t+=dt;
        if(near&&t<13)t=Math.min(t,12);
        if(t>=18)t=-1;
      }
      flightTimes[i]=t;
    }
  }

  function flock(c){
    const dark=pigment('#252830'),grey=pigment('#515566');
    for(const [i,n] of perches.entries()){
      const p=dogs[0].posts.at(-n),t=flightTimes[i];
      const out=progress(0,5,t)-progress(13,18,t);
      const x=(14+i*3)*out+sin(time*1.1+i)*out*6;
      const y=-(31+i*6+5*cos(time*1.1+i))*out;
      const h=1.43+clamp(Math.min(t,18-t),0,1)*3+out*(6+i)+.5*sin(4*time+i)*out;
      c.save();c.translate(p.x+x,(p.y+y)*K);
      if(t>=0)shadow(c,0,0,1,.3,h);
      c.translate(0,-h);c.scale(t>=13?-1:1,1);
      if(t<0){
        disc(c,0,-.37,.38,.51,dark,-.4);
        disc(c,.21,-.78,.25,.24,dark);
        polygon(c,dark,[[-.23,-.48],[-.8,.07],[-.19,-.12]]);
        stroke(c,dark,.13,[.35,-.78],[.65,-.72]);
        disc(c,-.09,-.4,.22,.12,grey,-.65);
      }else{
        const beat=sin(time*(22+i)+i),tip=1.32*beat;
        disc(c,0,0,.69,.24,dark,-.24);
        polygon(c,dark,[[-.38,0],[-1.1,.1],[-1,.43]]);
        for(const side of [-1,1]){
          const dy=side*.51-tip;
          polygon(c,side<0?grey:dark,[[.35,0],[side*.65,dy*.6-.3],[side*1.46-.31,dy],[side*.48-.39,dy*.44],[-.4,.12]]);
        }
      }
      c.restore();
    }
  }

  function hens(c){
    for(let i=0;i<5;i++){
      const t=(time*.12+i*.37)%1;
      const walk=progress(.1,.37,t)-progress(.61,.85,t);
      const step=walk>0&&walk<1;
      const peck=step?0:Math.max(0,sin(time*8+i*4))**3;
      const coat=pigment(['#ffeccc','#bd5629','#efe6d8','#997564','#dd8945'][i]);
      const foot=pigment('#e8a02e');
      c.save();c.translate(26+i*3.13+walk*2.4,(-17.8+sin(i*4)*2.2)*K);
      shadow(c,0,0,.88,.26,.52);
      c.scale(t>.49&&t<.96?-1:1,1);
      for(const s of [-1,1])stroke(c,foot,.11,[s*.13,-.48],[s*(.15+.24*sin(walk*16)),0]);
      c.translate(0,step?-.11*abs(sin(walk*16)):0);
      polygon(c,coat,[[-.42,-.7],[-.97,-1.23],[-.77,-.47],[-.26,-.36]]);
      disc(c,0,-.67,.66,.48,coat);
      disc(c,-.17,-.61,.43,.29,'#55291542',-.22);
      c.translate(.49+.34*peck,-1.13+.86*peck);
      disc(c,0,0,.32,.33,coat);
      disc(c,0,-.28,.23,.14,pigment('#cc3927'));
      polygon(c,foot,[[.27,-.12],[.57,.07],[.25,.13]]);
      disc(c,.13,-.07,.065,.065,'#2a2119');
      c.restore();
    }
  }

  function washing(c){
    c.save();c.translate(6,47*K);
    for(const x of [0,12]){
      const y=x*.084;
      stroke(c,'#1a251f5a',.29,[x,y],[x+light.dx*3,y+light.dy*3]);
      stroke(c,pigment('#805338'),.31,[x,y],[x,y-3.4]);
    }
    const rope=x=>[x,.084*x-3.2+.33*sin(x*PI/12)];
    stroke(c,pigment('#c1b499'),.095,rope(0),rope(6),rope(12));
    const gust=.58+.35*sin(time*1.5)+.22*sin(time*3.6);
    for(const [i,color] of ['#fff5da','#98b3c6','#d88466','#fffbea','#acc6cb'].entries()){
      const x=.55+i*2.25,w=i===1||i===2?1.38:2;
      const drop=w+.23,hem=[];
      for(let j=0;j<=6;j++){
        const a=x+j*w/6,b=sin(time*4-a*2.2);
        hem.push([a+gust+.18*b,rope(a)[1]+drop-.32*gust+.17*b]);
      }
      polygon(c,pigment(color),[rope(x+w),rope(x),...hem]);
      stroke(c,'#53413655',.12,...hem);
    }
    c.restore();
  }

  function ducks(c,p,i){
    for(let j=0;j<3;j++){
      const a=time*.47+i*3-j*.72,x=2.24*cos(a),y=.66*sin(a)-x*.33;
      c.save();c.translate(p.x+x,p.y*K+y);
      const size=j?.69:1,face=clamp(-4*sin(a),-1,1);
      c.scale(size,size);
      stroke(c,'#fff7d583',.11,[-1.3*face,-.28],[0,0],[-1.3*face,.29]);
      disc(c,0,-.17,.6,.32,pigment(j?'#f0b948':'#fff7df'));
      disc(c,.42*face,-.57,.26,.26,pigment(j?'#ffdf88':'#205349'));
      stroke(c,pigment('#ffa23a'),.15,[.58*face,-.55],[.92*face,-.52]);
      c.restore();
    }
  }

  function farmLife(c,visible){
    c.save();
    c.globalAlpha*=dry(light);
    if(visible(12,48,10))washing(c);
    c.restore();
    if(light.night<.65){
      if(visible(34,-18,12))hens(c);
      if(!reduce&&visible(89,-49,55))flock(c);
      ponds.forEach((p,i)=>{if(visible(p.x,p.y,5))ducks(c,p,i)});
    }
    if(!reduce&&light.night>.2&&visible(41,-15,70)){
      // Two bats hunting above the lane at dusk.
      for(let i=0;i<2;i++){
        const t=time*(.55+i*.13)+i*4,x=38+39*sin(t);
        const y=(-.23*x+13*sin(t*2))*K-8+2*cos(4*t);
        const v=sin(34*t);
        c.save();c.globalAlpha*=progress(.2,.65,light.night);
        polygon(c,'#111421',[[x-1.54,y-v],[x-.59,y-.42],[x,y],[x+.59,y-.42],[x+1.54,y-v],[x+.45,y+.22],[x,y+.5],[x-.45,y+.22]]);
        c.restore();
      }
    }
  }

  function findChimneys(){
    // Project one existing stack, using the same ridge and height as
    // drawFarmBuilding. Only some houses have a stove going.
    const out=[];
    const add=b=>{
      if(b.kind!=='house'||!b.style.chimneys?.length)return;
      const s=b.style,dx=s.chimneys[0]*b.l/2;
      out.push({x:b.x+cos(b.ang)*dx,
        y:b.y+sin(b.ang)*dx-.8*(s.eave+s.rise+(s.stackHeight??1.4))/K,
        phase:(b.seed>>>0)%53});
    };
    for(const b of lundFarm().items)add(b);
    for(const b of paintedBuildings(hybridData.buildings))if((b.seed>>>0)%5===1)add(b);
    return out;
  }
  function smoke(c,stack){
    const strength=.12+.33*climate.amount('winter')+.52*(1-progress(7,11,light.hour)+progress(16,20,light.hour));
    c.save();c.translate(stack.x,stack.y*K);
    const alpha=c.globalAlpha*strength;
    for(let i=0;i<13;i++){
      const f=((time+stack.phase)*.174+i/13)%1;
      const w=.29+2.45*f;
      const dx=6*f*f+f*sin(time*1.3-10*f+stack.phase);
      c.globalAlpha=alpha*(1-f)**1.6;
      disc(c,dx,-f*8.7,w,w*1.34,pigment('#e7e3d9'),.5);
    }
    c.restore();
  }

  // Each rain ring stays in one place until the drop has dissipated.
  function rainRings(c,p,w,h,seed,count){
    c.save();c.translate(p.x,p.y*K);
    const alpha=c.globalAlpha;
    c.strokeStyle=pigment('#fbfdff');c.lineWidth=.115;
    for(let i=0;i<count;i++){
      const t=time*2.61+i*.618,beat=Math.floor(t),f=t-beat;
      const a=TAU*chance(i,beat,seed),r=Math.sqrt(chance(i,beat,seed+1));
      c.globalAlpha=alpha*(1-f)*.66;
      c.beginPath();c.ellipse(w*r*cos(a),h*r*sin(a)*K,.57*f,.26*f,0,0,TAU);
      c.stroke();
    }
    c.restore();
  }

  function ripple(c,p,i){
    const t=(time+i*3.7)%8.5;
    for(let j=0;j<2;j++){
      const f=(t-j*.46)/2.65;
      if(f<=0||f>=1)continue;
      c.save();c.globalAlpha*=.67*(1-f);
      c.beginPath();c.ellipse(p.x,p.y*K,2.65*f,1.02*f,i?-.35:-.24,0,TAU);
      c.strokeStyle=pigment('#fff3d3');c.lineWidth=.104;c.stroke();c.restore();
    }
  }

  // Join consecutive lengths of each motorway carriageway in survey order.
  // The cyclist's local lanes stay traffic-free. Draw only within the view,
  // masking the moving vehicles wherever another road passes overhead.
  function motorway(){
    const parts=hybridData.roads.filter(([kind])=>kind==='trunk').map(([,xy])=>realPoints(xy));
    const routes=[];
    while(parts.length){
      const points=parts.pop();
      for(;;){
        const next=parts.findIndex(p=>dist(p[0],points.at(-1))<.05);
        const prev=parts.findIndex(p=>dist(p.at(-1),points[0])<.05);
        if(next>=0)points.push(...parts.splice(next,1)[0].slice(1));
        else if(prev>=0)points.unshift(...parts.splice(prev,1)[0].slice(0,-1));
        else break;
      }
      const path=makePath(points),blocks=[];
      for(let i=0;i<path.total;i+=240)blocks.push(path.at(i+120));
      routes.push({...path,blocks});
    }
    underpasses=hybridData.roads.filter(([kind,,bridge])=>kind!=='trunk'&&bridge).map(([kind,xy])=>{
      const p=realPoints(xy),r=(paintedWidths[kind]||3)*.5+.6;
      const pts=[];
      for(let i=0;i<p.length;i++){
        const a=az(p[Math.max(0,i-1)],p[Math.min(p.length-1,i+1)]);
        pts.push(along(p[i],a,0,r));
        pts.unshift(along(p[i],a,0,-r));
      }
      const path=pen(pts,true);path.rect(-4000,-4000,8000,8000);return path;
    });
    return routes;
  }
  function car(c,a,i){
    const {box,point}=vehicle(c,a);
    const paint=['#e9e8db','#b95340','#758da2','#363f45','#e2cfab'][i%5];
    shadow(c,0,0,2.33,1,.55);
    if(light.lamp>0){
      c.save();
      c.globalAlpha*=light.lamp;
      c.scale(1,K);c.rotate(a);
      const beam=c.createLinearGradient(2,0,15,0);
      beam.addColorStop(0,'#ffe7a983');beam.addColorStop(1,'#ffdb8a00');
      polygon(c,beam,[[1,-.72],[15,-2.42],[15,2.42],[1,.72]]);
      c.restore();
    }
    box(0,0,.22,4.48,1.93,.69,paint,'#3b4149','#303740');
    box(-.18,0,.89,2.79,1.77,.56,paint,'#364252','#576674');
    for(const s of [-1,1]){
      const [x,y]=point(2.21,s*.68,.63),[u,v]=point(-2.21,s*.68,.63);
      if(light.lamp>.2){
        const halo=c.createRadialGradient(x,y,0,x,y,1.6);
        halo.addColorStop(0,'#ffeaab99');halo.addColorStop(1,'#ffe79600');
        disc(c,x,y,1.6,1.6,halo);
      }
      disc(c,x,y,.24,.17,'#fff6d2');disc(c,u,v,.22,.14,'#ef5837');
    }
  }
  function traffic(c,visible){
    lanes??=motorway();
    for(let j=0;j<lanes.length;j++){
      const lane=lanes[j],n=Math.floor(lane.total/127);
      if(!lane.blocks.some(p=>visible(p.x,p.y,139)))continue;
      for(let i=0;i<n;i++){
        const s=(time*(23+j*2)+i*lane.total/n+52*sin(715*i+3.1*j))%lane.total;
        const p=lane.at(s);
        if(!visible(p.x,p.y,18))continue;
        c.save();c.scale(1,K);
        for(const bridge of underpasses)c.clip(bridge,'evenodd');
        c.translate(p.x,p.y);c.scale(1,1/K);car(c,lane.angle(s),i+j);c.restore();
      }
    }
  }

  function draw(c,opacity){
    const alpha=opacity*progress(.51,.85,z)*progress(1.5,3.25,scale);
    if(!alpha)return;
    const hw=W/(2*scale),hh=H/(2*scale*K);
    const visible=(x,y,pad)=>abs(x-cam.x)<hw+pad&&abs(y-cam.y)<hh+pad;
    c.save();
    c.globalAlpha*=alpha;
    c.translate(W/2,H/2);
    c.scale(scale,scale);
    c.translate(-cam.x,-cam.y*K);
    const snow=climate.amount('winter');
    if(snow)snowTracks(c,snow);
    c.save();
    c.globalAlpha*=harvestSeason();
    if(c.globalAlpha)for(const [i,f] of fields.entries()){
      if(visible(f.x,f.y,f.reach))harvest(c,f,i%2);
    }
    c.restore();
    c.save();c.globalAlpha*=1-snow;
    if(c.globalAlpha)for(const [x,y,n] of pastures)if(visible(x,y,29))pasture(c,x,y,n,rider.pos);
    c.restore();
    for(const [i,dog] of dogs.entries()){
      if(!visible(dog.center.x,dog.center.y,55))continue;
      collie(c,dog,i);fence(c,dog.posts);
    }
    if(snow<1){
      c.save();c.globalAlpha*=1-snow;
      farmLife(c,visible);
      ponds.forEach((p,i)=>{if(visible(p.x,p.y,5))ripple(c,p,i)});
      c.restore();
    }
    if(!reduce&&light.rain>.01){
      c.save();c.globalAlpha*=light.rain;
      ponds.forEach((p,i)=>{if(visible(p.x,p.y,5))rainRings(c,p,3.3,1.8,700+i*2,9)});
      if(visible(rider.pos.x,rider.pos.y,42)){
        // The road itself, not the moving camera, anchors the drops.
        const road=rider.road,step=3.8;
        const mid=Math.max(0,road.total-rider.remaining);
        for(let i=Math.max(0,Math.floor(mid/step)-9);i*step<Math.min(road.total,mid+35);i++)
          rainRings(c,road.at(i*step),1.55,1.52,900+i*2,2);
      }
      c.restore();
    }
    stacks??=findChimneys();
    for(const stack of stacks)if(visible(stack.x,stack.y,19))smoke(c,stack);
    traffic(c,visible);
    c.restore();
  }

  return {restore,advance,save,draw,newCrop(){work=0}};
})();
