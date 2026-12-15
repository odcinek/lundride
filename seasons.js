// Local clock hours for representative days in Ullensaker. Map the six
// lighting presets onto each day's sun path without shifting house routines.
const seasons={
 spring:{name:'Spring',icon:'sprig',color:'#c0e38e',hours:[5.4,14,19.94,20.77,21.76,23.5]},
 summer:{name:'Summer',icon:'wheat',color:'#ffda85',hours:[3.82,955/60,21.9,22.73,23.48,0]},
 autumn:{name:'Autumn',icon:'leaf',color:'#ffad72',hours:[7.62,13,17.31,18.14,19.15,21.5]},
 winter:{name:'Winter',icon:'snow',color:'#bfdefc',hours:[9.28,12,14.28,15.11,16.15,19]}
};
const seasonOrder=Object.keys(seasons);
function sunHour(h,season){
 const [rise,,gold,set,blue]=seasons[season].hours;
 const noon=(rise+set)/2;
 const local=[0,Math.max(.2,rise-1.6),rise,noon,gold,set,blue,24];
 const solar=[0,4.6,370/60,12.25,18,1130/60,1195/60,24];
 if(season==='summer'){
   // Leave the original painting's 15:55 exposure intact.
   local.splice(4,0,955/60);solar.splice(4,0,955/60);
 }
 h=solarTime(h);
 const i=local.findIndex(t=>t>h);
 return mix(solar[i-1],solar[i],(h-local[i-1])/(local[i]-local[i-1]));
}
function fieldLight(h,season,wet=0,pack=0){
 const solar=sunHour(h,season),sky=lightAt(solar);
 const winter=season==='winter';
 if(winter){
   const low=1+sky.sun*.8;
   sky.dy*=low;sky.dx*=low;
   sky.face.snow=.36+.46*pack;
 }
 const overcast=wet*(winter?.48:.81);
 sky.strength*=1-overcast*.88;
 sky.gold*=1-overcast;
 sky.lamp=Math.max(sky.lamp,wet*.39);
 sky.face.dx*=1-overcast*.65;sky.face.dy*=1-overcast*.65;
 const values=sky.filter.match(/[\d.]+/g).map(Number);
 const cloud=[167,190,205],blue=[150,179,220];
 const moonlight=winter?progress(18.7,19.7,solar)*(1-progress(20,21.75,solar)):0;
 sky.filter='rgb('+values.map((n,i)=>mix(mix(n,blue[i],moonlight),
    Math.min(n,cloud[i]),overcast*.93).toFixed(2)).join(',')+')';
 return {...sky,solar,hour:solarTime(h),season,wet,pack,
   rain:winter?0:wet,snow:winter?wet:0};
}

// Set only while rendering a landscape. Each cached tile belongs to one
// season. Reuse survey geometry, including its seeds and field boundaries.
let artSeason='summer';
const lundCrops={
 '-377':['#799444 #668433 #acb862','#936b36 #845626 #bc9354'],
 '-284':['#afbe54 #91ad41 #809239','#9a753e #cc9246 #926336'],
 754:['#82a348 #a2b555 #758c2f','#976136 #785133 #8f5d36'],
 412:['#81a130 #a2bd46 #769331','#baa254 #997335 #89522b'],
 609:['#877355 #74523b #64422f','#cf9754 #d7b864 #ad7038'],
};
const lundWashes={
 ...lundCrops,
 '-88':['#467427 #939f2b #47752c','#625c2d #7d6c2f #6e542f'],
 150:['#567431 #42622d #3b592d','#5a5125 #695427 #5d5426'],
 530:['#709748 #63833c #507532','#87703c #786531 #6d5524'],
 532:['#466726 #688c35 #446826','#535724 #685627 #524221']
};
function farmWash(x,colors,season=artSeason,palette=lundWashes){
 if(season!=='spring'&&season!=='autumn')return colors;
 if(colors[0]==='#a79374')return colors;
 return palette[x]?.[season==='spring'?0:1].split(' ')??colors;
}
function cropWash(kind,n,colors,season=artSeason){
 if(season==='spring'){
   if(kind>=10)return ['#799e49','#597735','#7da43a'];
   if(kind>=8||n%6===1)return ['#906d53','#735439','#816646'];
   return n%3?['#769637','#91ae49','#687f36']:['#adbc56','#81993d','#97aa4e'];
 }
 if(season==='autumn'){
   if(kind>=10)return ['#837937','#786735','#6d692c'];
   if(kind>=8||n%3===1)return ['#976136','#724833','#895732'];
   return n%3?['#cd9e4f','#a77739','#b98c49']:['#9e7141','#ae8846','#936130'];
 }
 return colors;
}

// Winter crowns use the same trunk locations and proportions. Draw a
// library of branching silhouettes once, independent of zoom and tiles.
function bareCrown(i){
 const t=surface(132,168),c=t.getContext('2d'),r=rng(12+i);
 c.lineCap='round';
 function branch(x,y,a,h,w,n){
   const X=x+h*cos(a),Y=y+h*sin(a);
   c.beginPath();c.moveTo(x,y);
   c.quadraticCurveTo((x+X)*.5+(r()-.5)*h*.36,(y+Y)*.5,X,Y);
   c.lineWidth=w;c.strokeStyle=n>=3?'#4d4138':'#583928cc';c.stroke();
   if(n>1){
     c.save();c.translate(-.6,-.9);c.strokeStyle='#ebf5ff';c.lineWidth=.55*w;c.stroke();c.restore();
   }
   if(n)for(const side of [-1,1])branch(X,Y,a+side*(.17+.57*r())+.16*(-PI/2-a),h*(.62+.22*r()),w*.68,n-1);
 }
 branch(66,160,-PI/2+.1*(r()-.5),42,8,6);
 for(let j=0;j<5;j++)branch(66,87+r()*42,-PI*.5+(-1)**j*(r()*.5+.52),22+r()*12,4.1,5);
 return t;
}
const seasonalTrees=new Map();
function grove(){
 if(artSeason==='summer')return forestPaint;
 if(!seasonalTrees.has(artSeason)){
   const winter=artSeason==='winter';
   seasonalTrees.set(artSeason,forestPaint.map((tree,i)=>{
     if(i>=14)return winter?canopy(i):tree;
     return winter?bareCrown(i):canopy(i);
   }));
 }
 return seasonalTrees.get(artSeason);
}

function hayBale(c,x,y){
 c.save();c.translate(x,y);c.scale(1,1/K);c.rotate(-.21);
 const g=c.createLinearGradient(0,-2.4,0,.1);
 g.addColorStop(0,'#f7d98d');g.addColorStop(.39,'#c89a51');g.addColorStop(1,'#674021');
 c.fillStyle=g;c.fillRect(-1.17,-2.33,2.28,2.06);
 disc(c,1.1,-1.3,.86,1.03,'#72502c');
 disc(c,-1.14,-1.3,.89,1.03,'#f6c968');
 for(let n of [.8,.6,.37,.21])disc(c,-1.14,-1.3,n,n*1.17,n===.8||n===.37?'#c29951':'#e9b757');
 c.restore();
}
const hay=[[ -83,42],[-79,57],[-72,73],[-74,27],[-66,40],[-59,58],[-52,74],[-62,29],[60,-66],[76,-56],[84,-73]];

function springMeadow(c){
 const r=rng(4786);
 for(let i=0;i<370;i++){
   const x=139+r()*367,y=468+r()*264;
   for(let k=0;k<13;k++){
     const X=x+32*(r()-.5),Y=y+18*(r()-.5);
     disc(c,X,Y,.5+r()*.98,.32+r()*.75,r()<.83?'#ffd232c4':'#fff8c3b5');
   }
 }
}

// Snow is painted under buildings and moving objects. The near-white
// crests, blue shaded banks and compacted wheel ruts follow the road graph.
let farmLanes;
function winterTile(c,x,y,roads,ice){
 c.save();c.fillStyle='#f1f6feeb';c.fillRect(x-1,y-1,tileSize+2,tileSize+2);
 for(const task of ice)task.frozen(c);
 const seed=rng(hash(x,y,906));
 for(let i=0;i<128;i++){
   const u=x+4+seed()*(tileSize-8),v=y+2+seed()*(tileSize-4);
   const rad=.14+seed()**3*3.65;
   disc(c,u,v,rad,rad*.21,seed()>.51?'#64738d10':'#ffffffba',-.17);
 }
 if(paintedStart()&&abs(x)<336&&abs(y)<336){
   for(const [u,v,w,h,a] of [[244,524,25,10,-.24],[464,631,26,10,-.36],[578,113,55,14,-.09]]){
     const p=lundPoint(u,v);
     disc(c,p.x,p.y,w/6.4,h/3.9,'#a0bad69c',a*1.44);
     disc(c,p.x,p.y+.19,w/6.8,h/4.8,'#c6d9e7',a*1.44);
   }
   for(const lane of ['M-34 6 Q-28 -10 -14 -16 L-5 -27 L15 -20 L23 -22','M8 20 Q13 35 22 35 M4 8 Q13 3 37 2','M-12 58 Q3 50 23 55 L46 62']){
     ink(c,new Path2D(lane),'#b4c4d3',1.84);ink(c,new Path2D(lane),'#c6cfdb',1.22);
   }
   for(const [a,b] of [[[-26,-17],[-23,5]],[[-22,-16],[4,-23]],[[19,34],[32,52]],[[27,-21],[31,-11]]]){
     for(let k=0;k<29;k++)disc(c,mix(a[0],b[0],k/29)+.16*(-1)**k,mix(a[1],b[1],k/29),.15,.22,'#76849885');
   }
   if(!farmLanes){
     const sc={lanes:[]};
     for(const [i,j,d,w] of [[-1,0,0,4.7],[-.5,0,0,4.15],[0,0,0,3.68],[0,-1,1,3.85],[0,0,1,2.94]])
       track(sc,edge(i,j,d).p,w,true);
     farmLanes=sc.lanes;
   }
   roads=roads.concat(farmLanes.filter(l=>boundsHit(l.bounds,x,y,6)));
 }
 // Broken banks of ploughed snow. Dashes follow the survey line so they
 // meet across tiles. Paint the clear lanes last at every intersection.
 c.setLineDash([4.4,3.7,.68,1.3,6.6,3,1,4.1]);
 for(const {line,width:w} of roads)ink(c,line,'#b7c8db',w+4.3);
 for(const {line,width:w} of roads)ink(c,line,'#fbfdff',w+3.65);
 c.setLineDash([]);
 for(const {line,width:w} of roads)ink(c,line,'#b6c7db',w+3.14);
 for(const {line,width:w} of roads)ink(c,line,'#ffffff',w+2.71);
 for(const {line,width:w} of roads)ink(c,line,'#97aabd',w+.66);
 for(const {line,width:w,sticks} of roads){
   ink(c,line,'#c3cfdc',w);
   for(const rut of sticks)ink(c,rut,'#67738470',.45);
 }
 c.restore();
}

// Accumulate wind-blown mounds on the two visible sides of each building.
// Stable samples keep the footprint still as snow deepens around it.
function bankSnow(c,p,pack){
 const depth=.46+.76*pack;
 if(!p.kind){
  const w=depth*(.53+p.s*.061);
  disc(c,p.x+.53*w,p.y+.07,w*1.37,w*.48,'#94acc54d',-.18);
  disc(c,p.x-.36*w,p.y,w*1.31,w*.37,'#fdffffcc',-.09);
  disc(c,p.x-.04,p.y+.08,w*.66,w*.36,'#fafdff');
  return;
 }
 const C=cos(p.ang),S=sin(p.ang),a=p.l/2,b=p.m/2;
 // Wind piles snow unevenly against exposed walls, away from the doorway.
 for(const side of [0,1]){
  const end=side?b:a;
  const n=Math.ceil(end*3);
  const crest=[],foot=[],lip=[];
  for(let i=0;i<=n;i++){
   const k=mix(-end,end,i/n);
   const u=side?(S<0?-a:a):k,v=side?k:(C<0?-b:b);
   const x=p.x+u*C-v*S,y=p.y+u*S+v*C;
   const ridge=.91+.19*sin(k*1.57+p.x)+.26*cos(k*.74+p.y)+.08*sin(k*3.71);
   const d=depth*ridge*(side?1:.1+.9*progress(.6,2.7,abs(k)));
   const dx=side?(S<0?-C:C):(C<0?S:-S),dy=abs(side?S:C);
   crest.push({x,y:y-.85*d});
   lip.push({x:x+dx*d*.64,y:y+(dy*.64-.29)*d});
   foot.push({x:x+dx*d*1.87,y:y+dy*d*1.87+.22});
  }
  c.save();c.lineJoin=c.lineCap='round';
  ink(c,pen(foot),'#8ca6bd80',.53*depth);
  const back=crest.reverse();
  paint(c,pen(foot.concat(back),true),'#bfd2e5');
  paint(c,pen(lip.concat(back),true),'#fcfdff');
  ink(c,pen(lip),'#f4faff',.41*depth);
  c.restore();
 }
}

// A leafless crown casts the same forked silhouette across the snow.
function winterShadow(c,p,light){
 const length=Math.hypot(light.dx,light.dy/K);
 const s=p.s;
 c.save();
 c.transform(s*light.dy/(length*K),-s*light.dx/length,
   -s*light.dx,-s*light.dy/K,p.x,p.y);
 c.globalAlpha*=.48;
 c.drawImage(crowns[p.k],-.53,-1.04,1.06,1.09);
 c.restore();
}
