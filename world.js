/* Recreate a county directly from its integer coordinates. Each district owns
   its eastern and southern approaches, so generation order never matters. */
const pick=(r,list)=>list[Math.floor(r()*list.length)];
function pathBounds(p,pad=0){
 let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;
 for(let t of p){a=Math.min(a,t.x);b=Math.min(b,t.y);c=Math.max(c,t.x);d=Math.max(d,t.y)}
 return [a-pad,b-pad,c+pad,d+pad]
}
function lineSamples(fn,n=20){let a=[];for(let k=0;k<=n;k++)a.push(fn(k/n));return a}
function turf(sc,a,col,stroke=null){
 let fill=pen(a,true);
 sc.land.push({bounds:pathBounds(a,1),draw(c){paint(c,fill,col);if(stroke)ink(c,fill,stroke,.22)}})
}
function track(sc,p,width,main=false){
 const line=pen(p),bounds=pathBounds(p,width+2),sticks=[];
 if(main||width>2.35){
  for(const side of [-1,1]){
   let z=p.map((v,i)=>along(v,az(p[Math.max(0,i-1)],p[Math.min(i+1,p.length-1)]),0,width*(.29+.018*sin(i*.19))*side));
   sticks.push(pen(z));
  }
 }
 const r=rng(Math.round(p[0].x*431+p[0].y*2159));
 const dots=new Path2D();
 if(main)for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i];
   for(let n=0;n<dist(a,b)*4;n++){
     const t=toward(a,b,r()),m=along(t,az(a,b),0,width*(r()-.5)*.88);
     dots.moveTo(m.x,m.y);dots.lineTo(m.x+.06+r()*.13,m.y+.03);
   }
 }
 sc.lanes.push({bounds,line,width,main,sticks,dots})
}
function tree(sc,r,p,h,pine=false){
 let k=pine?14+Math.floor(r()*9):Math.floor(r()*14);
 sc.items.push({x:p.x,y:p.y,k,s:h,z:p.y+1});
}
function fence(sc,pts){
 let line=pen(pts),second=pen(pts.map(o=>({x:o.x,y:o.y-1.05}))),posts=new Path2D(),light=new Path2D();
 let prev=null;
 for(let p of pts){if(prev&&dist(p,prev)<2.7)continue;posts.moveTo(p.x,p.y);posts.lineTo(p.x,p.y-1.64);light.moveTo(p.x,p.y-1.45);light.lineTo(p.x,p.y-1.66);prev=p}
 sc.detail.push({bounds:pathBounds(pts,3),draw(c){ink(c,line,'#37361a88',.37);ink(c,second,'#54482d',.27);ink(c,second,'#efe2c0',.16);ink(c,posts,'#d6c8a0',.22);ink(c,light,'#fff8cd',.2)}})
}
function flock(sc,r,x,y,w,h){
 const sheep=[],n=4+Math.floor(r()*8),cx=x+w*.49,cy=y+h*.48;
 for(let i=0;i<n;i++){
  let a=pos(cx+(r()-.5)*Math.min(w*.68,28),cy+(r()-.5)*Math.min(h*.66,25));
  if(sheep.some(s=>dist(s,a)<2.3))continue;
  sheep.push({...a,d:r()*TAU,m:.78+r()*.4})
 }
 if(!sheep.length)return;
 sc.detail.push({bounds:pathBounds(sheep,3),draw(c){
  for(let p of sheep){let {x,y,d,m}=p,u=cos(d)*m,v=sin(d)*m;
   disc(c,x+.45,y+.18,.99*m,.45*m,'#20271494',.42);
   disc(c,x,y-.4,.83*m,.51*m,'#b8b098',d);
   disc(c,x-.08,y-.63,.77*m,.47*m,'#f3ead1',d);
   disc(c,x+.74*u,y+.74*v-.63,.32*m,.25*m,'#433725',d)
  }
 }})
}
// The four corners are in survey coordinates. Adjacent parcels inherit
// the same cut, but the furrows turn independently inside each headland.
const fieldWashes={
  grain:[
    ['#ac9263','#c4b584','#a89867'],['#baa676','#a89563','#998550'],
    ['#baae82','#bda773','#967448'],['#ae935f','#c39e56','#a47039'],
    ['#b2aa66','#baba85','#968e53'],['#927956','#b2a476','#a89972'],
    ['#8c7945','#bcac78','#a39866'],['#af814b','#b6965c','#c1a266']
  ],
  fallow:[['#ae9275','#b69a80','#97745a'],['#9c815f','#b19477','#a5876d'],
    ['#ba9f80','#b89f7e','#96815c'],['#9b9953','#9d9d59','#767438']],
  grass:[['#4d612e','#77762d','#3d5425'],['#506438','#697e43','#435c31'],
    ['#61682a','#8c8b38','#52612a'],['#53642d','#3c532b','#334321'],['#344422','#526b32','#566432']],
  orchard:[['#42582b','#536a35','#374828'],['#526332','#627334','#465328']],
  forest:[['#263820','#3a4826','#23311e'],['#1e2d1c','#32432a','#293921']]
};
function fieldPoint(q,s,t){
  return toward(toward(q[0],q[1],s),toward(q[3],q[2],s),t);
}
function countryPlot(sc,r,q,style){
  const W=(dist(q[0],q[1])+dist(q[2],q[3]))*.5,H=(dist(q[0],q[3])+dist(q[2],q[1]))*.5;
  if(W<7||H<7)return;
  // A few fields are only newly ploughed. They make a quiet contrast to
  // the irregular dry marks of the straw and mown grass next to them.
  if(style==='grain'&&r()<.23)style='fallow';
  const meadow=style==='grass',crop=style==='grain',forest=style==='forest';
  const brow=pick(r,fieldWashes[style]),lightSide=r()<.56;
  const d=.36+r()**2*1.5,dx=d/W,dy=d/H;
  const bend=(r()-.5)*.17,fall=(r()-.5)*.16;
  function map(s,t){
    const a=fieldPoint(q,s,t);return pos(a.x,a.y);
  }
  // Turn the corners by different amounts, leaving triangular verges at
  // the tips of long fields, occasionally enough space for a copse.
  const curve=[],radius=[];
  for(let j=0;j<4;j++)radius.push(.009+r()**2*.21);
  for(let j=0;j<4;j++){
    const rad=radius[j],s=j===0||j===3?dx:1-dx,t=j<2?dy:1-dy;
    const prev=(j+3)%4,ps=prev===0||prev===3?dx:1-dx,pt=prev<2?dy:1-dy;
    const ns=(j+1)%4===0||(j+1)%4===3?dx:1-dx,nt=(j+1)%4<2?dy:1-dy;
    const a={x:mix(s,ps,rad),y:mix(t,pt,rad)},b={x:mix(s,ns,rad),y:mix(t,nt,rad)};
    for(let k=0;k<9;k++){
      const u=mix(radius[prev],1-rad,k/9);
      curve.push(map(mix(ps,s,u),mix(pt,t,u)));
    }
    for(let k=0;k<6;k++){
      const u=k/6,l=1-u;
      curve.push(map(l*l*a.x+2*u*l*s+u*u*b.x,l*l*a.y+2*u*l*t+u*u*b.y));
    }
  }
  const bounds=pathBounds(curve,.75),clip=pen(curve,true);
  const patches=[];
  for(let k=0;k<(meadow?15:7);k++){
    const dark=r()<.54;
    const color=dark?'#1c3016':meadow?'#d1ae29':'#f7dab1';
    patches.push({at:map(r(),r()),radius:(.10+r()*.41)*Math.min(W,H),color,
     alpha:(meadow?.055:.032)+r()*(meadow?.19:.12)});
  }
  // Long, broken runs and shorter returning strokes. The ends stop at
  // different distances from the boundary, with a second pass across it.
  const marks=[],bales=[];
  if(crop||style==='fallow'&&r()<.46){
    const across=r()<.63?W>H:W<H;
    const coarse=r()<.38;
    const bright=r()<.24;
    function rows(transpose,start,end,span,turn){
      const count=Math.floor((transpose?W:H)*(end-start)/(coarse?.78:.55));
      const flip=r()<.5;
      for(let i=0;i<count;i++){
        const cross=mix(start,end,(i+r()*.65)/count);
        const t=i/count;
        const from=.004+r()**2*.038,until=span-.074*r()**2-(turn?r()*.05:Math.sin(t*PI)**2*.095);
        const stroke=new Path2D();
        for(let j=0;j<=12;j++){
          let a=mix(from,until,j/12);if(flip)a=1-a;
          const b=cross+Math.sin(a*PI)*(transpose?bend:fall)*(1-.7*t)+(r()-.5)*.003;
          const v=transpose?map(b,a):map(a,b);
          if(!j)stroke.moveTo(v.x,v.y);else stroke.lineTo(v.x,v.y);
        }
        const sun=r()<(bright?.34:.17);
        marks.push({stroke,width:.055+r()*.194,col:sun?'#fff3be':r()<.5?'#343516':'#533820',
          alpha:(sun?.23:.38)*(.12+.88*r())*(crop?1:.43),
          dash:Array.from({length:12},(_,i)=>i%2?.05+r()**1.8*.83:.065+r()**2*2.2)});
      }
    }
    rows(!across,.018,.982,.98,false);
    if(crop&&Math.min(W,H)>26&&r()<.80)rows(across,.012,.11+r()*.16,.89,true);
    if(crop&&W>32&&H>20&&r()<.18)for(let n=0;n<5+r()*11;n++)bales.push(map(.15+r()*.7,.14+r()*.72));
  }
  const orchard=style==='orchard';
  if(forest||orchard){
    const step=forest?3.8:7.45,slant=forest?0:(r()-.5)*.17,phase=r()*TAU;
    for(let a=step*.72;a<W-1.5;a+=step){
      for(let b=step*.73;b<H-1.5;b+=step){
        const u=a/W,v=b/H+slant*(u-.5);
        const edge=Math.min(u,1-u,v,1-v);
        if(edge<.008||Math.hypot(u-.5,v-.5)>.635||r()<(forest?.14:.075))continue;
        if(forest&&edge<.12&&.4*cos(u*14+phase)+.5*sin(v*19-phase)+r()*.56>edge*6+.11)continue;
        const spread=forest?3.5:1.25,loc=map(u+(r()-.5)*spread/W,v+(r()-.5)*spread/H);
        const pine=forest&&r()<.947;
        tree(sc,r,loc,forest?6.8+4.2*r()+1.5*sin(u*7+phase):4.35+r()*1.85,pine);
        const o=sc.items.at(-1);
        if(orchard)o.k%=7;
        if(pine&&r()<.78)o.k=19+o.k%4;
      }
    }
  }else if(meadow){
    const a=.22+r()*.56,b=.22+r()*.56;
    if(r()<.46){
      const count=5+Math.floor(r()*14);
      for(let k=0;k<count;k++){
        const t=k*2.38,s=2.7*Math.sqrt(k);
        tree(sc,r,map(clamp(a+cos(t)*s/W,.09,.91),clamp(b+sin(t)*s/H,.09,.91)),4.8+r()*4.6,r()<.15);
      }
    }else if(W>32&&H>28&&r()<.48){
      const f=fieldPoint(q,.5,.5);flock(sc,r,f.x-.21*W,f.y-.21*H,W*.42,H*.42)
    }
  }
  if(!forest&&!orchard&&r()<.25&&Math.max(W,H)>32){
    const edge=r()<.5?.032:.968,start=.07+.6*r(),count=3+Math.floor(r()*6);
    for(let k=0;k<count;k++){
      const u=start+k*(3.7+r()*.53)/Math.max(W,H);if(u>.94)break;
      const p=W>H?map(u,edge):map(edge,u);
      tree(sc,r,p,3.6+r()*3.95,r()<.16);
    }
  }
  sc.land.push({bounds,draw(c){
    const [l,t,x,y]=bounds;
    const g=c.createLinearGradient(lightSide?l:x,t,lightSide?x:l,y);
    brow.forEach((color,i)=>g.addColorStop(i/2,color));
    paint(c,clip,g);
    c.save();c.clip(clip);
    for(const m of patches){
      const {x,y}=m.at;
      const a=c.createRadialGradient(x,y,0,x,y,m.radius);
      a.addColorStop(0,m.color);a.addColorStop(1,m.color+'00');
      c.globalAlpha=m.alpha;disc(c,x,y,m.radius,m.radius,a)
    }
    c.globalAlpha=meadow?.51:.27;c.globalCompositeOperation='overlay';
    c.drawImage(paper[0],l,t,x-l,y-t);c.globalCompositeOperation='source-over';
    c.lineCap='butt';
    for(const m of marks){c.setLineDash(m.dash);c.globalAlpha=m.alpha;ink(c,m.stroke,m.col,m.width)}
    c.restore();
    for(const v of bales){
      disc(c,v.x+.73,v.y+.47,1.21,.71,'#312d1888',.16);disc(c,v.x,v.y-.47,.86,1.04,'#a97b36',-.8);
      disc(c,v.x-.15,v.y-.89,.75,.53,'#efce82',.33);disc(c,v.x+.44,v.y-.25,.54,.74,'#bc904c',.2);
    }
  }});
}
// Farmyards face the lane. Their roof axes, entrances, fruit rows and strips
// of worked soil share a single survey, reflected for the opposite bank.
function farm(sc,r,x,y,w,h,side,style){
 const rand=rng(hash(Math.round(x*7),Math.round(y*7),1759)),mirror=rand()<.5;
 const map=(u,v)=>pos(x+w*(mirror?1-u:u),y+h*(side>0?v:1-v));
 const base=az(pos(x+.2*w,y+.46*h),pos(x+.8*w,y+.46*h));
 const axis=base*.43+(base>.12?.44:-.43)+(rand()-.5)*.12;
 const village=style==='village',church=style==='chapel',manor=style==='white'||rand()<.4;
 const longhouse=rand()<.46, entry=.409+rand()*.2;
 const houses=[],plants=[],drives=[],gardens=[];
 const curve=(a,b,c,n=14)=>lineSamples(t=>toward(toward(a,b,t),toward(b,c,t),t),n);
 function plot(points,colors){
   const p=points.map(([u,v])=>map(u,v)),shape=pen(p,true),bounds=pathBounds(p,.8);
   sc.land.push({bounds,draw(c){
     const g=c.createLinearGradient(...bounds);
     colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
     paint(c,shape,g);
   }});
 }
 // Leave broad, irregular aprons of grass around a sweep of gravel.
 plot([[.01,.18],[.07,.08],[.34,.073],[.53,.06],[.92,.105],[.988,.22],[.97,.59],
       [.995,.88],[.84,.99],[.56,.92],[.17,.99],[.018,.93],[.053,.48]],
       pick(rand,[['#536730','#42572d','#324727'],['#445829','#344e27','#546038'],
                  ['#465932','#536631','#314b2b']]));
 const centre=map(.47+rand()*.065,village?.48:.39+rand()*.18);
 const bend=map(entry+(rand()-.5)*.31,.265);
 function path(p,size){
   track(sc,p,size);
   for(const a of p)drives.push(a);
 }
 const drive=curve(map(entry,0),bend,centre,23);
 path(drive,2.8+rand()*.44);
 // The drive opens out at the road and at the byre.
 const gate=[map(entry-.09,0),...curve(map(entry-.08,0),drive[1],drive[7],9),
   ...curve(drive[7],drive[1],map(entry+.085,0),9)];
 turf(sc,gate,'#c7a274');
 const apron=[],apronLength=3.2+rand()*3.1,apronDepth=1.72+rand()*1.03;
 for(let k=0;k<22;k++){
   const a=k*TAU/22;
   apron.push(along(centre,axis,cos(a)*(apronLength+.86*sin(3*a)),sin(a)*(apronDepth+.7*sin(2*a))));
 }
 if(!village&&rand()<.6)turf(sc,apron,'#d1b48a');
 const roof=pick(rand,['#b09073','#be947d','#af8272','#a2a4a4','#ae8e7d']);
 const red=pick(rand,['#ad4746','#a94943','#ac5452','#ba554d']);
 function home(){
   const veranda=rand()<.45;
   return {shade:'#8aa3b1',paint:'#fffdf6',roof:pick(rand,['#db9e93','#cfab78','#bb8b76','#dfa59a']),
     veranda,porch:!veranda,bays:veranda?7:5,doorBay:veranda?1:2,chimneys:veranda?[-.57,-.08,.41,.78]:[-.56,.49],stackHeight:1.05};
 }
 function barn(){
   const metal=rand()<.36;
   return {roof:metal?'#a5a9b0':roof,metal,paint:red,shade:'#421e27',plinth:.62+rand()*.68,
     byre:rand()<.4,bays:6,plain:rand()<.3,loft:rand()<.49};
 }
 function cottage(){
   const white=rand()<.54;
   return {paint:white?'#fffdf7':red,white,shade:white?'#8498a4':'#482227',
     roof:pick(rand,['#b27662','#cb7663','#93756b']),chimneys:[-.45],stackHeight:.79};
 }
 function shed(){
   return {metal:true,paint:red,shade:'#48242b',roof:pick(rand,['#8393a5','#9da3a6','#b48571']),
      vents:rand()<.48,stable:rand()<.27,plain:rand()<.3};
 }
 const radius=b=>Math.hypot(b.l,b.m)*.5;
 const hasRoom=(p,d)=>houses.every(b=>dist(p,b)>d+radius(b));
 const freePath=(p,d)=>drives.every(q=>dist(q,p)>d);
 function place(kind,u,v,l,m,turn,finish){
   const p=map(u,v),ang=axis+turn*PI/2;
   const b={...p,kind,l,m,ang,z:p.y+Math.min(4,m*.5),seed:Math.floor(rand()*1e6),style:finish};
   if(!hasRoom(p,radius(b)+1)||!freePath(p,m*.48+1.4))return;
   // The footpath meets the nearest wall, with a slight bow around the lawn.
   let fork=centre;
   if(village)fork=map(u,.48);
   else if(v<.4&&rand()<.76)fork=drive[11+Math.floor(rand()*8)];
   else if(v>.5&&drives.length>26&&rand()<.5){
      // Back buildings share a lane, with a fork just before the barn.
      const last=drives.length-1;
      if(dist(drives[last-11],p)<dist(centre,p)*1.14)fork=drives[last-11];
   }
   const elbow=toward(p,fork,.51);
   const q=along(elbow,az(fork,p),0,(rand()-.5)*Math.min(16,dist(fork,p)*.65));
   const approach=curve(fork,q,p,16);
   if(!approach.every(a=>hasRoom(a,-.8)))return;
   houses.push(b);sc.items.push(b);
   path(approach,kind==='barn'||kind==='chapel'?2.84:kind==='house'?2.05:1.6);
 }
 if(village){
   path(lineSamples(t=>map(mix(.11,.89,t),.48)),3.15);
   for(const u of [.16,.38,.64,.85]){
     const big=rand()<.42;
     place(big?'house':'cottage',u,.27+rand()*.04,big?13:9.2,big?8:6.7,rand()<.5?1:0,big?home():cottage());
     place('cottage',u,.7+rand()*.07,8+rand()*3,6.5,0,cottage());
   }
 }else if(church){
   place('chapel',.31,.49,19,9.4,1,{roof:'#81878e',shade:'#8298a4'});
   place('cottage',.73,.35,12,7.5,0,cottage());
   place('shed',.65,.75,8.4,5.3,1,shed());
 }else{
   if(manor)place('house',.23+rand()*.08,.28+rand()*.128,14.8,9.1,longhouse?1:0,home());
   else place('cottage',.24+rand()*.103,.28+rand()*.119,11.3,7.4,longhouse?0:1,cottage());
   place('barn',.711+.06*rand(),longhouse?.56+rand()*.124:.414+rand()*.134,Math.min(w*.32,20+6*rand()),9.4,longhouse?0:1,barn());
   if(longhouse){
     place('shed',.69,.24,10.3,6.1,0,shed());
     place('shed',.34,.76,10.5,5.6,1,{...shed(),granary:true,roof:'#bd8265'});
   }else if(rand()<.33){
     place('shed',.36,.765,23,5.3,0,{metal:true,glasshouse:true,plain:true,eave:2.55,rise:1.9,roof:'#a8afa8',paint:'#adb3a7'});
   }else{
     place('barn',.34,.76,15.3,7.8,0,barn());
     place('shed',.595,.22,7.5,5,0,shed());
   }
 }
 // Short strips of vegetables, separated by narrow grassy banks.
 if(!village&&!church&&rand()<.66){
   const shade=pick(rand,['#ab8868','#a88673','#956a4b']);
   const strips=2+Math.floor(rand()*3),start=.57+rand()*.049,step=.325/strips;
   for(let i=0;i<strips;i++){
     const a=start+i*step,b=a+step*.74,v=.795+rand()*.05;
     const patch=[[a,v],[b,v-.01],[b-.007,.939],[a-.011,.954]];
     if(!patch.every(([u,v])=>hasRoom(map(u,v),.75)&&freePath(map(u,v),1.8)))continue;
     const c=map((a+b)/2,(v+.94)/2);
     gardens.push(c);
     plot(patch,[shade,'#bca58c']);
     const rows=new Path2D();
     for(let j=1;j<11;j++){
       const A=map(mix(a,b,j/11),v+.005),B=map(mix(a-.011,b-.007,j/11),.94-.025*j/11);
       rows.moveTo(A.x,A.y);rows.lineTo(B.x,B.y);
     }
     sc.land.push({bounds:pathBounds(patch.map(([u,v])=>map(u,v)),1),draw(c){
       ink(c,rows,'#5b442e36',.12);
     }});
   }
 }
 function grow(u,v,height,fir,fruit=false){
   const p=map(u,v);
   if(gardens.some(q=>dist(q,p)<7.3)||!hasRoom(p,height*.25)||!freePath(p,height*.24+1.7)||plants.some(q=>dist(q,p)<(fruit?2.95:3.64)))return;
   plants.push(p);
   tree(sc,rand,p,height,fir);
   const t=sc.items[sc.items.length-1];
   t.k=fir?14+t.k%5:fruit?t.k%4:7+t.k%7;
 }
 if(!village&&rand()<.88){
   const span=2+Math.round(rand());
   for(let i=0;i<span;i++)for(let j=0;j<5;j++){
     if(rand()>.085)grow(.084+i*.059+.01*rand(),.42+j*.085,4.3+rand()*1.65,false,true);
   }
 }
 const line=(u,v,U,V)=>lineSamples(t=>map(mix(u,U,t),mix(v,V,t)),26);
 for(const p of [line(.06,.135,entry-.088,.115),line(entry+.092,.114,.93,.125),line(.06,.135,.04,.8)]){
   if(p.every(a=>hasRoom(a,-1.4)&&freePath(a,1.3)))fence(sc,p);
 }
 const conifers=1+Math.floor(rand()*4);
 for(let k=0;k<conifers;k++)grow(entry-.085,.2+.083*k,7.35+rand()*3,true);
 if(rand()<.74){
   const u=rand()<.4?.55:.25;
   for(let i=0;i<5;i++)grow(u+.193*rand(),.46+.16*rand(),5+rand()*3.5,false);
 }
 for(let i=0;i<(church?35:23);i++){
    const onSide=rand()<.62;
    const u=onSide?.86+rand()*.093:.055+rand()*.27;
    grow(u,.18+.675*rand(),4.6+rand()*4.5,church?rand()<.67:rand()<.13);
 }
}
function isRiver(i){return ((i%5)+5)%5===1}
function riverX(i,v){return mix(U(i),U(i+1),.5+.12*sin(v*.023+i)+.04*cos(v*.045))}
// Mossy pasture around shallow pools. Keep small ponds compact, even in a long field.
function pond(sc,r,x,y,w,h){
 if(w<10||h<10)return;
 const lake=Math.min(w,h)>104,phase=r()*TAU;
 const u=x+w*(.43+.14*r()),v=y+h*(.43+.14*r());
 const a=lake ? .29*w:Math.min(w*.185,h*.234,4+r()*7.8);
 const b=lake ? .235*h:a*(.54+r()*.23);
 const tilt=(r()-.5)*.42,point=(t,k=1)=>{
  const f=k*(1+.058*cos(t*3+phase)+.034*sin(t*5-phase)+.018*sin(t*9+phase));
  const du=a*cos(t)*f,dv=b*sin(t)*f;
  return pos(u+du-tilt*dv,v+dv+tilt*du);
 };
 const shore=lineSamples(t=>point(t*TAU),84),water=pen(shore,true);
 const box=pathBounds(shore),glint=new Path2D(),sedge=new Path2D();
 for(let n=0;n<(lake?80:9);n++){
  const p=point(r()*TAU,Math.sqrt(r())*.91);
  glint.moveTo(p.x,p.y);glint.lineTo(p.x+.22+r()*1.64,p.y-.04);
 }
 for(let t=phase;t<phase+.72;t+=.045){
  const p=point(t,1.03+r()*.06);
  sedge.moveTo(p.x,p.y);sedge.lineTo(p.x-.17,p.y-.13-r()*.65);
 }
 const M=pos(u,v),S=Math.min(w,h)*.5;
 sc.land.push({bounds:pathBounds(shore,Math.max(5,S)),draw(c){
  const g=c.createRadialGradient(M.x,M.y,0,M.x,M.y,S);
  g.addColorStop(0,'#303d22');g.addColorStop(.46,'#7d792c96');g.addColorStop(1,'#72894100');
  disc(c,M.x,M.y,S,S,g);
  const sky=c.createLinearGradient(M.x,box[1],M.x,box[3]);
  sky.addColorStop(0,'#314e64');sky.addColorStop(.43,'#537aa0');sky.addColorStop(1,'#688aa3');
  ink(c,water,'#453f1628',4.2);ink(c,water,'#46572855',2.35);ink(c,water,'#36472387',1.14);
  paint(c,water,sky);ink(c,water,'#526a4672',.46);ink(c,sedge,'#b4a25798',.14);
  c.save();c.clip(water);ink(c,glint,'#e3e9d743',.125);c.restore();
 }});
 if(Math.min(w,h)>24&&r()<.76){
  const side=r()<.5?-1:1,dx=Math.min(.31*w,a+3.5);
  const count=lake?12:3+Math.floor(r()*5);
  for(let n=0;n<count;n++){
   const tu=clamp(u+side*dx+r()*6-3,x+4,x+w-4),tv=clamp(v-b-r()*h*.15,y+4,y+h-4);
   tree(sc,r,pos(tu,tv),4+r()*4.8,r()<.28);
  }
 }
}
function channel(sc,r,i,j,x,y,w,h){
 // Sample width and bank contours in continuous river coordinates. A district
 // edge has exactly the same bank shape and colour on both sides of a bridge.
 function bankWidth(v){
  const u=riverX(i,v),a=7+2*sin(v*.05+i)+3*(1-cos(v*.017));
  return Math.min(a,u-x-w*.275-1.25,x+w*.725-u-1.25);
 }
 const left=[],right=[],glint=new Path2D(),rush=new Path2D(),sun=new Path2D();
 for(let k=0;k<=148;k++){
  const v=y+h*k/148,u=riverX(i,v),a=bankWidth(v);
  left.push(pos(u-a+.45*sin(v*.385)+.17*cos(v*.86),v));
  right.push(pos(u+a+.54*cos(v*.264+i)+.22*sin(v*.74),v));
  if(k<9||k>138)continue;
  if(r()<.53){
   const p=pos(u+(r()-.5)*a*1.65,v);
   glint.moveTo(p.x,p.y);glint.lineTo(p.x+.24+r()*2.3,p.y-.055);
  }
  if(r()<.085){
   const side=r()<.5?-1:1;
   for(let n=0;n<12;n++){
    const t=v+r()*4.5,d=riverX(i,t)+side*(bankWidth(t)+r()*.94);
    const p=pos(d,t);
    rush.moveTo(p.x,p.y);rush.lineTo(p.x+.11,p.y-.24-r()*.82);
    if(n%4===0){sun.moveTo(p.x,p.y);sun.lineTo(p.x-.22,p.y-.43)}
   }
  }
 }
 for(let side of [-1,1]){
  for(let v=y+13+r()*21;v<y+h-13;v+=16+r()*32){
   const count=1+Math.floor(r()**1.45*9);
   for(let n=0;n<count;n++){
    const t=v+r()*9-4,tu=riverX(i,t)+side*(bankWidth(t)+2.1+r()*7.3);
    if(tu<x+w*.275||tu>x+w*.725)continue;
    tree(sc,r,pos(tu,t),4+r()*6.2,r()<.21);
   }
  }
 }
 const wl=pen(left),wr=pen(right),points=left.concat(right.reverse());
 const shape=pen(points,true),bounds=pathBounds(points,6);
 sc.land.push({bounds,draw(c){
  for(const bank of [wl,wr]){
   ink(c,bank,'#3944253a',6);ink(c,bank,'#7376387c',2.2);ink(c,bank,'#3542278a',1.1);
  }
  paint(c,shape,'#53768e');
  c.save();c.clip(shape);
  for(const n of [13,10,8,6,4.5,3,1.8,.75])ink(c,wl,'#142c4115',n);
  for(const n of [10,8,6,4,2])ink(c,wr,'#91acb210',n);
  ink(c,wr,'#536e5c94',1.2);ink(c,glint,'#d5e6d54a',.14);c.restore();
  ink(c,rush,'#3c4c2ecb',.14);ink(c,sun,'#bba55d99',.11);
 }});
 if(!exits(i,j,0))return;
 const mid=riverX(i,y),hw=bankWidth(y)+5;
 const p=pos(mid-hw,y),q=pos(mid+hw,y),angle=az(p,q),len=dist(p,q);
 sc.bridges.push({bounds:pathBounds([p,q],8),draw(c){
  c.save();c.translate(p.x,p.y);c.rotate(angle);
  c.fillStyle='#1b2524a1';c.fillRect(2,-1.9,len,7.3);
  c.fillStyle='#af9061';c.fillRect(0,-3.53,len,7.06);
  c.fillStyle='#674d2f79';for(let n=0;n<len;n+=.64)c.fillRect(n,-3.45,.075,6.9);
  for(let k of [-3.5,3.5]){
   c.fillStyle='#50402d';c.fillRect(0,k-.23,len,.46);
   c.fillStyle='#ebd5a8';c.fillRect(0,k-.42,len,.24);
   for(let n=.25;n<len;n+=2.7){c.fillStyle='#58422c';c.fillRect(n-.26,k-.73,.52,1.08);c.fillStyle='#d1b588';c.fillRect(n-.27,k-.95,.54,.48)}
  }
  c.restore()
 }});
}
function district(i,j){
 if(worldSeed===LUND&&i>=-1&&i<=0&&j>=-1&&j<=0)return lundDistrict(i,j);
 const sc={land:[],lanes:[],items:[],detail:[],bridges:[]};
 const x=U(i),y=V(j),w=U(i+1)-x,h=V(j+1)-y,r=rng(hash(i,j,671));
 let hasN=exits(i,j,0),hasS=exits(i,j+1,0);
 let ref=i===0&&j===-1,first=i===0&&j===0;
 if(hasN)track(sc,edge(i,j,0).p,4.4+chance(i,j,8)*1.18,true);
 if(exits(i,j,1))track(sc,edge(i,j,1).p,3.8+chance(i,j,9)*1.22,true);
 const dense=.48+.27*cos(i*1.3+.57*j)+.25*sin(j*1.04-i*.31+1.5),woods=dense<.33;
 function split(a,b,w0,h0,level=0,force=null){
  const root=[{x:a,y:b},{x:a+w0,y:b},{x:a+w0,y:b+h0},{x:a,y:b+h0}];
  function cut(q,depth){
    const [nw,ne,se,sw]=q;
    const w=(dist(nw,ne)+dist(sw,se))*.5,h=(dist(ne,se)+dist(nw,sw))*.5;
    if(!force&&depth<3&&(w>111||h>106||((w>62||h>62)&&r()<.28))){
      // Independent intercepts give a shared diagonal, rather than
      // identical rounded rectangles tucked into each lane bend.
      const mid=.32+.36*r(),tilt=(r()-.5)*.35;
      const a=mid-tilt,b=mid+tilt;
      if(w>h*(.78+.5*r())){
        const n=toward(nw,ne,a),s=toward(sw,se,b);
        cut([nw,n,s,sw],depth+1);cut([n,ne,se,s],depth+1);
      }else{
        const e=toward(ne,se,a),w=toward(nw,sw,b);
        cut([nw,ne,e,w],depth+1);cut([w,e,se,sw],depth+1);
      }
      return;
    }
    let n=r(),style=force||(n<(woods?.44:.076)?'forest':n<(woods?.49:.109)?'orchard':n<(woods?.82:.32)?'grass':n<.37?'pond':'grain');
    if(style==='pond'){
      const centre=fieldPoint(q,.5,.5),pw=.76*Math.min(dist(nw,ne),dist(sw,se)),ph=.77*Math.min(dist(nw,sw),dist(ne,se));
      pond(sc,r,centre.x-pw/2,centre.y-ph/2,pw,ph);
    }else countryPlot(sc,r,q,style);
  }
  cut(root,level);
 }
 if(isRiver(i)){
  split(x+4,y+4,w*.275-4,h-8);
  split(x+w*.725,y+4,w*.275-4,h-8);
  channel(sc,r,i,j,x,y,w,h)
 }else if(!ref&&!first&&chance(i,j,46)<.097){
  pond(sc,r,x+11,y+11,w-22,h-22);
  for(let a=0;a<54;a++){
   let s=a*2.391,point=pos(x+w*(.5+.445*cos(s)),y+h*(.5+.451*sin(s)));
   if(sin(3*s)<.4)tree(sc,r,point,4+r()*10,r()<.7);
  }
 }else if((hasN||hasS)&&(ref||first||r()<.62+dense*.28)){
  let side=!hasN?-1:!hasS?1:ref?-1:first?1:r()<.51?1:-1;
  let fw=Math.min(w-25,ref?98:first?77:75+r()*30),fh=Math.min(h*.58,ref?68:first?66:55+r()*24);
  let fx=x+(ref?22:first?101:(w-fw)*(.2+r()*.6)),fy=y+(side===1?0:h-fh);
  fx=clamp(fx,x+7,x+w-fw-7);
  let mode=ref?'white':first?'mixed':r()<.13?'chapel':r()<.23?'village':'mixed';
  farm(sc,r,fx,fy,fw,fh,side,mode);
  let top=fy+(side===1?5:0);
  if(fx>x+17)split(x+4,top,fx-x-4,fh-5,1,first?'pond':null);
  if(fx+fw<x+w-17)split(fx+fw,top,w-(fx+fw-x)-4,fh-5,1,ref?'grain':null);
  let deeperY=side===1?y+fh:y+4;
  if(ref){
   split(x+4,deeperY,w-8,h-fh-38,0);split(x+4,y+h-fh-34,w-8,34,2,'forest');
  } else split(x+4,deeperY,w-8,h-fh-4)
 }else{
  split(x+4,y+4,w-8,h-8)
 }
 if(!isRiver(i)&&r()<.6){
  let off=.12+r()*.65;
  for(let z=0;z<Math.floor(w*.039);z++){
   let t=off+z*.031;if(t>.92)break;
   tree(sc,r,pos(x+w*t,y+6.8),3+r()*2.2,false)
  }
 }
 return sc;
}
const tileSize=84, tiles=new Map(),scenes=new Map();
let raster=10,maxRaster=10;
// Leave space for the visible tiles and a border of neighbours under
// the same memory budget. A wide view must not evict its own first row.
function fitRaster(width,height,s){
 const cols=Math.ceil(width/(s*tileSize))+2,rows=Math.ceil(height/(s*K*tileSize))+2;
 const next=Math.min(maxRaster,cols*rows>79?6:cols*rows>51?8:10);
 if(next!==raster){dropWorld();raster=next}
}
const cacheLimit=()=>Math.min(128,Math.floor(36000000/(tileSize*tileSize*raster*raster)));
function boundsHit(b,x,y,p=0){return b[0]<=x+tileSize+p&&b[1]<=y+tileSize+p&&b[2]>=x-p&&b[3]>=y-p}
// Compare may draw the original farm while a generated ride is paused.
// Keep both landscapes in the existing bounded caches when scrubbing time.
function worldKey(i,j){return artSeason+worldSeed+':'+i+','+j}
function cell(i,j){
 let key=worldKey(i,j),o=scenes.get(key);
 if(!o){o=district(i,j);if(scenes.size>=36)scenes.delete(scenes.keys().next().value)}
 scenes.delete(key);scenes.set(key,o);return o;
}
function buildTile(i,j,old){
 const x=i*tileSize,y=j*tileSize,t=old||surface(tileSize*raster,Math.round(tileSize*raster*K)),c=t.getContext('2d',{alpha:false});
 const Q=t.height/tileSize,rx=t.width/tileSize;
 c.setTransform(rx,0,0,Q,-x*rx,-y*Q);c.fillStyle='#405329';c.fillRect(x-1,y-1,tileSize+2,tileSize+2);
 // Broad, continuous variation in the grass, including the narrow banks
 // between properties. This layer is fixed to the terrain across tile edges.
 c.save();
 const span=tileSize*3,ox=span*Math.floor(i/3),oy=span*Math.floor(j/3);
 c.globalCompositeOperation='overlay';c.globalAlpha=.53;
 c.drawImage(paper[0],ox,oy,span,span);
 c.restore();
 c.lineCap='round';c.lineJoin='round';
 let {u,v}=inverse(x+tileSize/2,y+tileSize/2);
 let a=Math.floor(u/181),b=Math.floor(v/176),roads=[],bridges=[],details=[],ice=[];
 function collect(data){
  for(let task of data.land)if(boundsHit(task.bounds,x,y)){
   task.draw(c,x,y);
   if(artSeason==='winter'&&task.frozen)ice.push(task);
  }
  for(let task of data.lanes)if(boundsHit(task.bounds,x,y))roads.push(task);
  for(let task of data.bridges)if(boundsHit(task.bounds,x,y))bridges.push(task);
  for(let task of data.detail)if(boundsHit(task.bounds,x,y))details.push(task);
 }
 if(worldSeed===HYBRID)collect(illustration()(i,j));
 else if(worldSeed===REAL)collect(survey()(i,j));
 else for(let ix=a-1;ix<=a+1;ix++)for(let iy=b-1;iy<=b+1;iy++)collect(cell(ix,iy));
 if(paintedStart() && boundsHit([-285,-305,285,290],x,y))collect(lundFarm());
 for(let {line,width,main} of roads){
   if(main)ink(c,line,'#37412173',width+1.25);
   ink(c,line,main?'#76552d':'#7b5e39',width+.31)
 }
 for(let mainPass of [false,true])for(let {line,width,main} of roads)if(main===mainPass)ink(c,line,main?'#c9a478':'#d2b58b',width);
 for(const {sticks,line,width,main,dots} of roads){
   if(main){
     ink(c,line,'#f9d39724',width*.68);
     ink(c,dots,'#67391460',.115);
   }
   c.setLineDash([7.86,.32,5.54,.12,1.3,.27,3.4,.65]);
   for(let p of sticks)ink(c,p,main?'#8d45187d':'#90400d72',main?.18:.125);
   c.setLineDash([]);
 }
 if(artSeason==='winter'){
  // Lay the ice below roads, preserve the order at bridges and overpasses.
  winterTile(c,x,y,roads,ice);
  for(const task of bridges)(task.frozen??task.draw)(c);
 }else{
  for(let task of bridges)task.draw(c);
  for(let task of details)task.draw(c);
 }
 return t
}
function getTile(i,j){
 const key=worldKey(i,j);
 let t=tiles.get(key);
 if(t)tiles.delete(key);
 else{
  let reuse;
  if(tiles.size>=cacheLimit()){let first=tiles.keys().next().value;reuse=tiles.get(first);tiles.delete(first)}
  t=buildTile(i,j,reuse);
 }
 tiles.set(key,t);return t;
}
function dropWorld(){
 for(let t of tiles.values()){t.width=1;t.height=1}tiles.clear();scenes.clear()
}

// Cache the fields and roads independently of the changing light.
function paintGround(c,w,h,x,y,s,texture=false){
 const left=w/2-x*s, top=h/2-y*s*K, tw=tileSize*s, th=tw*K;
 const i0=Math.floor(-left/tw), j0=Math.floor(-top/th);
 for(let i=i0;i*tw+left<w;i++)for(let j=j0;j*th+top<h;j++){
  const x0=Math.round(i*tw+left),y0=Math.round(j*th+top);
  const width=Math.round((i+1)*tw+left)-x0,height=Math.round((j+1)*th+top)-y0;
  c.drawImage(texture?paper[0]:getTile(i,j),x0,y0,width,height);
 }
}
function visibleObjects(w,h,x,y,s){
 // Reach beyond the view by the length of a steeple's evening shadow.
 const hw=.5*w/s+72,hh=.5*h/(K*s)+42;
 if(worldSeed===HYBRID)return localVisible(hw,hh,x,y,illustratedItems);
 if(worldSeed===REAL)return localVisible(hw,hh,x,y);
 const midX=(x-.33*y)/1.109,midY=(y+.33*x)/1.109;
 const du=(hw+.33*hh)/1.109+118,dv=(hh+.33*hw)/1.109+118;
 const out=[];
 for(let i=Math.floor((midX-du)/181);i<=Math.floor((midX+du)/181);i++){
  for(let j=Math.floor((midY-dv)/176);j<=Math.floor((midY+dv)/176);j++){
   for(let p of cell(i,j).items)if(abs(p.x-x)<=hw&&abs(p.y-y)<=hh)out.push(p);
  }
 }
 if(worldSeed===LUND && abs(x)<300+hw && abs(y)<320+hh){
  for(const p of lundFarm().items)if(abs(p.x-x)<=hw&&abs(p.y-y)<=hh)out.push(p);
 }
 return out.sort((a,b)=>a.z-b.z);
}
function building(c,p,pass,light) {
 c.save();c.translate(p.x,p.y);c.scale(1,1/K);
 drawFarmBuilding(c,p.kind,p.l,p.m,p.ang,p.seed,pass,light,p);
 c.restore();
}
let glowLayer;
// Draw just the lit parts of one house on a small transparent surface.
// Erase foreground silhouettes from that surface before adding it to the view.
function windows(c,objects,index,light,s) {
 const p=objects[index],r=16;
 const size=Math.ceil(2*r*Math.min(21,s));
 if(!glowLayer||glowLayer.width!==size) glowLayer=surface(size,size);
 const g=glowLayer.getContext('2d'),k=size/(2*r);
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,size,size);
 g.setTransform(k,0,0,k*K,size*.5-p.x*k,size*.5-p.y*k*K);
 g.globalCompositeOperation='source-over';
 building(g,p,'lights',light);
 g.globalCompositeOperation='destination-out';
 for(let i=index+1;i<objects.length;i++){
  const q=objects[i];
  if(q.y-p.y>64)break;
  if(abs(q.x-p.x)>r+(q.kind?16:q.s*.55))continue;
  if(q.kind)building(g,q,'body',light.face);
  else plant(g,q);
 }
 c.drawImage(glowLayer,p.x-r,p.y-r/K,2*r,2*r/K);
}
function drawCountry(c,w,h,x,y,s,light=lightAt(16)) {
 artSeason=light.season||'summer';
 const objects=visibleObjects(w,h,x,y,s);
 c.save();c.setTransform(1,0,0,1,0,0);
 paintGround(c,w,h,x,y,s);
 lightTrees(light);
 c.setTransform(s,0,0,s*K,w/2-x*s,h/2-y*s*K);
 c.globalAlpha=light.strength;
 c.fillStyle='rgba(10,15,12,.65)';
 for(const p of objects){
  if(p.kind)building(c,p,'shadow',light);
  else if(artSeason==='winter'&&p.k<14){
   winterShadow(c,p,light);
  }else treeShadow(c,p,light);
 }
 c.globalAlpha=1;
 if(artSeason==='autumn'&&paintedStart()&&abs(x)<380&&abs(y)<380){
  for(const [u,v] of hay){
   disc(c,u+light.dx*1.36,v+light.dy*2,2.3,1.35,'#34231a72',.19);
   hayBale(c,u,v);
  }
 }
 const homes=[];
 for(let i=0;i<objects.length;i++){
  const p=objects[i];
  if(p.kind){
   building(c,p,'body',light.face);
   if(artSeason==='winter')bankSnow(c,p,light.pack);
   if(light.lamp>0 && (p.kind==='house'||p.kind==='cottage'))homes.push(i);
  }else{
   plant(c,p);
   if(artSeason==='winter'&&p.k<14)bankSnow(c,p,light.pack);
  }
 }
 c.save();c.setTransform(1,0,0,1,0,0);
 c.globalCompositeOperation='overlay';c.globalAlpha=.86;
 paintGround(c,w,h,x,y,s,true);
 c.restore();
 tone(c,w,h,light);
 for(const i of homes)windows(c,objects,i,light,s);
 c.restore();
 // Deliver leaf locations together with the very frame they belong to.
 // This avoids rebuilding the survey on the page just to animate petals.
 if(artSeason==='spring'||artSeason==='autumn')
  return objects.filter(p=>!p.kind&&p.k<14&&abs(p.x-x)<w/(2*s)+20&&abs(p.y-y)<h/(2*s*K)+20);
}

// Keep one painting on screen and at most one in flight. At riding speed
// the spare border buys time to draw the next fields, even on a bend.
const landscape={
 worker:null,busy:false,latest:null,bitmap:null,
 async prepare(w,h,s,coverage,light){
  if(!w||!h||worldSeed!==HYBRID||typeof Worker==='undefined'||
     typeof OffscreenCanvas==='undefined'||!OffscreenCanvas.prototype.transferToImageBitmap)return;
  await new Promise(resolve=>{
   const timeout=setTimeout(()=>this.stop(),15000);
   this.started=()=>{clearTimeout(timeout);resolve()};
   try{
    this.worker=new Worker('landscape-worker.js?v=37');
    this.worker.onerror=this.worker.onmessageerror=()=>this.stop();
    this.worker.onmessage=({data})=>{
     if(!data.image){this.stop();return}
     this.latest?.image.close?.();
     this.latest=data;
     this.busy=false;
     this.started();
    };
    this.request(w,h,0,0,s,coverage,light,{maxRaster,trees:hybridTrees});
   }catch(_){this.stop()}
  });
 },
 stop(){
  this.worker?.terminate();this.worker=null;
  this.reset();
  this.busy=false;this.started();
 },
 // The old and new paintings both have world coordinates. During a season
 // change reproject both through today's lens, then draw the rider once.
 previous:null,blend:1,generation:0,
 retire(){
  this.previous?.image.close?.();
  this.previous=null;this.blend=1;
 },
 reset(){
  this.generation++;this.retire();
  this.latest?.image.close?.();this.latest=null;
  this.bitmap?.image.close?.();this.bitmap=null;
  this.reveal=undefined;
 },
 accept(next,canBlend){
  const old=this.bitmap;
  if(canBlend&&old&&!reduce&&old.frame.season!==next.frame.season){
   this.retire();this.previous=old;
   this.fadeStart=performance.now();this.blend=0;
  }else if(old?.image!==next.image)old?.image.close?.();
  this.bitmap=next;
 },
 request(w,h,x,y,s,coverage,light,init){
  if(this.busy)return;
  const pad=this.worker?clamp(Math.ceil(s*36),176,528):112;
  const mx=Math.ceil(w*(coverage-1)/2)+pad,my=Math.ceil(h*(coverage-1)/2)+Math.ceil(pad*K);
  const frame={w,h,s,mx,my,x:Math.round(x*s)/s,y:Math.round(y*s*K)/(s*K),hour:light.hour,
    seed:worldSeed,season:light.season,light,generation:this.generation};
  if(this.worker){
   this.busy=true;
   this.worker.postMessage({frame,init});
   return;
  }
  const width=w+2*mx,height=h+2*my;
  const old=this.bitmap;
  fitRaster(width,height,s);
  const reuse=old&&old.frame.season===frame.season&&old.image.width===width&&old.image.height===height;
  const image=reuse?old.image:surface(width,height);
  frame.leaves=drawCountry(image.getContext('2d',{alpha:false}),width,height,frame.x,frame.y,s,light);
  this.latest={frame,image};
 },
 draw(c,w,h,x,y,s,coverage,light,moving,preview){
  const elapsed=f=>Math.min(abs(f.hour-light.hour),24-abs(f.hour-light.hour));
  const margin=f=>!f||f.seed!==worldSeed?-1:Math.min(
   f.mx+f.w/2-abs(x-f.x)*f.s-w*coverage*f.s/s/2,
   f.my+f.h/2-abs(y-f.y)*f.s*K-h*coverage*f.s/s/2);
  if(this.latest){
   const next=this.latest,f=next.frame;
   this.latest=null;
   if(f.generation===this.generation&&f.season===light.season&&margin(f)>=1&&
      elapsed(f)<.12&&(s===f.s||margin(this.bitmap?.frame)<1)){
    this.accept(next,margin(this.bitmap?.frame)>1);
   }else next.image.close();
  }
  const f=this.bitmap?.frame;
  const spare=margin(f),usable=spare>=1;
  if(!this.busy&&(!moving||!preview)&&
     (!usable||s!==f.s||f.w!==w||f.h!==h||f.season!==light.season||
      elapsed(f)>=1/60-1e-8||abs(f.light.wet-light.wet)>.012||abs(f.light.pack-light.pack)>.025||
      abs(x-f.x)*s>(f.mx-w*(coverage-1)/2)*.42||
      abs(y-f.y)*s*K>(f.my-h*(coverage-1)/2)*.42)){
   this.request(w,h,x,y,s,coverage,light);
   if(!this.worker){
    this.accept(this.latest,usable);this.latest=null;
   }
  }
  if(!usable&&!preview&&this.worker){
   // A saved ride can be thousands of metres from the opening picture.
   // Cover the first frame synchronously rather than flashing the old farm.
   const mx=Math.ceil(w*(coverage-1)/2),my=Math.ceil(h*(coverage-1)/2);
   const width=w+2*mx,height=h+2*my;
   if(!this.spare||this.spare.width!==width||this.spare.height!==height)this.spare=surface(width,height);
   drawCountry(this.spare.getContext('2d'),width,height,x,y,s,light);
   c.drawImage(this.spare,-mx,-my);this.retire();return;
  }
  this.spare=null;
  const now=performance.now();
  const room=margin(this.bitmap?.frame);
  if(this.previous){
   // Never reverse a fade if a drag or zoom changes the available border.
   this.blend=Math.max(this.blend,progress(0,940,now-this.fadeStart),
     1-progress(1,48,margin(this.previous.frame)),1-progress(1,48,room));
   if(this.blend>=1)this.retire();
  }
  const current=this.bitmap?.frame;
  // At riding scale the sheet is still aligned even when a slow worker
  // falls behind. Only expose the preview in newly uncovered strips.
  if(preview&&!moving&&coverage===1&&!this.previous&&current?.s===s&&
     current.seed===worldSeed&&current.season===light.season&&elapsed(current)<.12){
   if(room<1)preview(c);
   this.reveal=undefined;
  }else if(preview){
   if(room<1)this.reveal=now;
   const alpha=progress(1,56,room)*progress(0,130,now-(this.reveal??-Infinity));
   if(alpha<1){
    preview(c);
    if(!alpha)return;
    c.globalAlpha*=alpha;
   }
  }
  const paintSheet=({frame,image})=>{
   const ratio=s/frame.s;
   const left=w/2+(frame.x-x)*s-(frame.w/2+frame.mx)*ratio;
   const top=h/2+(frame.y-y)*s*K-(frame.h/2+frame.my)*ratio;
   if(preview&&coverage===1&&ratio!==1)c.drawImage(image,-left/ratio,-top/ratio,w/ratio,h/ratio,0,0,w,h);
   else c.drawImage(image,left,top,image.width*ratio,image.height*ratio);
  };
  if(this.previous){
   const alpha=c.globalAlpha;
   // Preserve total opacity when the overview is also visible.
   const front=alpha*this.blend;
   c.globalAlpha=alpha*(1-this.blend)/(1-front);
   paintSheet(this.previous);
   c.globalAlpha=front;paintSheet(this.bitmap);c.globalAlpha=alpha;
  }else paintSheet(this.bitmap);
 }
};
let waitingForPaint=false;
function paintWindow(c,w,h,x,y,s,moving,light,coverage=1,preview=null){
 landscape.draw(c,w,h,x,y,s,Math.max(1,coverage),light,moving,preview);
}
function warmAhead(x,y,w,h,s,dx,dy){
 if(waitingForPaint||landscape.worker)return;
 const minX=Math.floor((x-w*.5/s-110/s+dx*31)/tileSize),maxX=Math.floor((x+w*.5/s+110/s+dx*31)/tileSize);
 const minY=Math.floor((y-h*.5/(s*K)-110/(s*K)+dy*31)/tileSize),maxY=Math.floor((y+h*.5/(s*K)+110/(s*K)+dy*31)/tileSize);
 for(let i=minX;i<=maxX;i++)for(let j=minY;j<=maxY;j++){
  if(tiles.has(worldKey(i,j)))continue;
  let seed=worldSeed;
  const draw=()=>{waitingForPaint=false;if(worldSeed===seed)getTile(i,j)};
  waitingForPaint=true;
  if(window.requestIdleCallback)requestIdleCallback(draw,{timeout:350});else setTimeout(draw,12);
  return
 }
}
