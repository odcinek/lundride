// The map and the route picker share an orthographic, north-up frame in metres.
const atlasSpan=5200;

function paintedAtlas(){
  return typeof HYBRID!=='undefined'&&typeof worldSeed!=='undefined'&&worldSeed===HYBRID;
}
// Keep these pictograms either side of the road so the rider remains visible.
const atlasFarms=[[-52,-67],[38,77]];

function drawAtlas(canvas,rider){
  const painted=paintedAtlas(),data=painted?hybridData:regionData;
  const c=canvas.getContext('2d');
  const half=atlasSpan/2,random=rng(760137);
  const compact=canvas.clientWidth&&canvas.clientWidth<430;
  c.save();
  c.setTransform(canvas.width/atlasSpan,0,0,canvas.height/atlasSpan,canvas.width/2,canvas.height/2);
  c.lineJoin='round';c.lineCap='round';
  function line(path,xy,closed=false){
    path.moveTo(xy[0],xy[1]);
    for(let i=2;i<xy.length;i+=2)path.lineTo(xy[i],xy[i+1]);
    if(closed)path.closePath();
  }
  function stroke(path,col,width){
    c.lineWidth=width;c.strokeStyle=col;c.stroke(path);
  }
  function patch(rings,col){
    const path=new Path2D();
    for(const xy of rings)line(path,xy,true);
    c.fillStyle=col;c.fill(path,'evenodd');
    return path;
  }
  const colors={farmland:'#abaf78',wood:'#628462',water:'#8ab3b4',wetland:'#95b099',
    meadow:'#c0c384',scrub:'#8ba36d',farmyard:'#adb373',residential:'#d4be94',quarry:'#d5cdb5'};
  const crops=['#dac389','#d3b87a','#e6cf91','#d8be81','#d8ce93','#dbbf81','#e1ca94','#dbc184',
    '#d1ae85','#c99b75','#bfd08a','#bac281','#b6bb7e'];
  if(painted){
    Object.assign(colors,{wood:'#526e50',farmland:'#a0a165',meadow:'#babe74',residential:'#c7af7e'});
    crops.splice(0,13,'#d3b572','#c4a663','#e0c183','#d4ad68','#d8c185','#d6b97c','#dbc994',
      '#c3ac70','#c29473','#b38c65','#b0b267','#aeb773','#baba74');
  }
  c.fillStyle=painted?'#a2a870':'#b0b77f';c.fillRect(-half,-half,atlasSpan,atlasSpan);
  const woods=new Path2D();
  for(const [kind,rings] of data.zones){
    const p=patch(rings,colors[kind]||'#b9bc8f');
    if(kind==='wood')woods.addPath(p);
  }
  const ink=rng(159811);
  for(const [color,a,rings] of data.fields||[]){
    const path=patch(rings,crops[color]);
    if(!painted||color>=10||ink()<.55)continue;
    // A handful of fine furrows follow the grain of the painted parcels.
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    const pts=rings[0];
    for(let i=0;i<pts.length;i+=2){
      x0=Math.min(x0,pts[i]);y0=Math.min(y0,pts[i+1]);
      x1=Math.max(x1,pts[i]);y1=Math.max(y1,pts[i+1]);
    }
    if(Math.min(x1-x0,y1-y0)<130)continue;
    c.save();c.clip(path,'evenodd');c.translate((x0+x1)/2,(y0+y1)/2);c.rotate(a);
    const reach=Math.hypot(x1-x0,y1-y0)*.51,lines=new Path2D();
    for(let j=-reach;j<reach;j+=23+ink()*9){
      lines.moveTo(-reach,j);lines.quadraticCurveTo(0,j+reach*.24,reach,j);
    }
    stroke(lines,'#634f2727',5.5);c.restore();
  }
  // Keep the small fir marks together, like an engraved forest symbol.
  c.save();c.clip(woods,'evenodd');
  const firs=new Path2D();
  for(let i=0;i<860;i++){
    const x=(random()-.5)*atlasSpan,y=(random()-.5)*atlasSpan;
    for(let k=0;k<3;k++){
      const cx=x+(k-1)*34,cy=y+(k===1?-25:0)+random()*19,r=13+random()*6;
      firs.moveTo(cx-r,cy);firs.lineTo(cx,cy-2.5*r);firs.lineTo(cx+r,cy);firs.closePath();
    }
  }
  c.fillStyle=painted?'#1c362f63':'#304d393d';c.fill(firs);
  if(painted){
    c.translate(-6,-10);stroke(firs,'#d7d67432',5.2);
  }
  c.restore();
  if(painted){
    const glaze=c.createRadialGradient(0,0,half*.57,0,0,half*1.42);
    glaze.addColorStop(0,'#63431800');glaze.addColorStop(1,'#30271049');
    c.fillStyle=glaze;c.fillRect(-half,-half,atlasSpan,atlasSpan);
  }
  if(typeof paper!=='undefined'&&paper[0]){
    c.save();c.globalCompositeOperation='overlay';c.globalAlpha=.92;
    c.drawImage(paper[0],-half,-half,atlasSpan,atlasSpan);c.restore();
  }
  for(const [width,xy] of data.streams){
    const p=new Path2D();line(p,xy);
    if(painted){
      stroke(p,'#40544770',24+width);stroke(p,'#8bb2bc',12+width);
    }else{stroke(p,'#497c8459',11+width);stroke(p,'#80b0bf',6+width)}
  }
  // Roof clusters distinguish the villages from the scattered farms.
  for(const [x,y,l,m,angle,type] of data.buildings){
    if(type===4||Math.max(Math.abs(x),Math.abs(y))>half+55)continue;
    const w=Math.max(17,l*1.37),h=Math.max(12,m*1.37);
    c.save();c.translate(x,y);c.rotate(angle);
    c.fillStyle=type===3||type>10?'#92462f':painted?(type<3?'#fff0cc':'#80533c'):'#78533e';
    c.fillRect(-w/2,-h/2,w,h);c.restore();
  }
  // The light roads are selectable. Muted roads are context only.
  const trunk=new Path2D(),minor=new Path2D();
  for(const [kind,xy] of data.roads)line(kind.startsWith('trunk')?trunk:minor,xy);
  stroke(minor,'#604b394a',6);stroke(trunk,'#776e60',21);stroke(trunk,'#b1a893',13);
  const paths=[new Path2D(),new Path2D(),new Path2D()],tour=new Path2D();
  for(const [,kind,xy] of data.routes.ways){
    const i=['secondary','tertiary','unclassified'].includes(kind)?2:
      ['track','service','path','footway'].includes(kind)?0:1;
    line(paths[i],xy);
  }
  for(const id of data.routes.loop)line(tour,data.routes.ways[id>>1][2]);
  paths.forEach((p,i)=>stroke(p,'#60533bb8',(compact?[26,32,43]:[14,21,32])[i]));
  paths.forEach((p,i)=>stroke(p,'#fff3cc',(compact?[16,22,32]:[8,14,24])[i]));
  stroke(tour,'#fff5d6',compact?66:42);stroke(tour,'#aa432d',compact?40:25);

  if(painted){
    c.save();c.setLineDash([22,37]);stroke(tour,'#ffc38182',compact?11:7);c.restore();
    // Tiny gabled roofs, the orchard and two white houses mark the opening.
    function cottage(x,y,barn){
      const wall=barn?'#aa4c39':'#fff6dd',roof=barn?'#d9a582':'#b46642';
      c.save();c.translate(x,y);if(barn)c.scale(1.18,1.15);
      patch([[-50,-5,9,15,61,-12,31,-35]],'#4343288a');
      patch([[-48,-8,-48,-48,-23,-69,3,-28,3,11]],wall);
      patch([[3,11,63,-18,63,-57,3,-28]],barn?'#772f23':'#b4b6a3');
      patch([[-26,-70,34,-100,69,-55,2,-24]],roof);
      patch([[-54,-46,-25,-76,7,-24,-25,-63]],'#63372c');
      c.fillStyle='#433424';c.fillRect(-34,-35,9,14);c.fillRect(-15,-29,9,14);
      c.restore();
    }
    atlasFarms.forEach(([x,y],i)=>{
      c.save();c.translate(x,y);const scale=compact?.75:.62;c.scale(scale,scale);
      const garden=new Path2D();
      garden.ellipse(0,0,134,65,-.23,0,Math.PI*2);
      c.fillStyle='#72813e';c.fill(garden);
      for(const [u,v] of [[-109,-45],[-76,-49],[-112,-15],[100,6],[76,30]]){
        c.fillStyle='#29492e';c.beginPath();c.arc(u,v,25,0,Math.PI*2);c.fill();
        c.fillStyle='#819341';c.beginPath();c.arc(u-6,v-7,17,0,Math.PI*2);c.fill();
      }
      cottage(54,-13,!i);cottage(-42,48,!!i);
      c.restore();
    });
  }

  c.textAlign='center';c.textBaseline='middle';
  function label(text,x,y,size=compact?190:161,italic=true){
    c.font=italic?'italic '+size+'px Fraunces,Georgia,serif':'700 '+size+'px DM,Arial,sans-serif';
    c.strokeStyle='#fff6daee';c.lineWidth=italic?27:20;
    c.strokeText(text,x,y);c.fillStyle='#203728';c.fillText(text,x,y);
  }
  // Offset the type from each settlement to keep its roads available.
  for(const [name,x,y] of [['Borgen',-1570,615],['Flindrum',740,-465],['Ås',-130,-1880],
    ['Støvre',1500,-2220],['Oppen',-1890,-30],['Vettal',2260,1040],['Sørby',-803,2240]]){
    if(Math.abs(rider.pos.y-y)<184&&Math.abs(rider.pos.x-x)<465)continue;
    label(name,x,y);
  }
  // A two-tone compass point and a half-kilometre survey scale.
  label('N',-2350,-2385,123,false);
  const needle=new Path2D();
  line(needle,[-2350,-2266,-2260,-2020,-2350,-2078,-2440,-2020],true);
  stroke(needle,'#fff6da',19);c.fillStyle='#253d2e';c.fill(needle);
  patch([[-2350,-2266,-2350,-2078,-2440,-2020]],'#fff6da');
  label('500 m',-2150,2255,121,false);
  const bar=new Path2D();line(bar,[-2400,2340,-2400,2400,-1900,2400,-1900,2340]);
  stroke(bar,'#fff6da',40);stroke(bar,'#253d2e',20);

  // The pointer turns with the bike, even when picking up a saved ride.
  c.save();c.translate(rider.pos.x,rider.pos.y);c.rotate(rider.angle);
  if(compact)c.scale(1.26,1.26);
  const pointer=new Path2D();
  line(pointer,[135,0,-92,85,-55,0,-92,-85],true);
  c.shadowColor='#29362a88';c.shadowBlur=8;c.shadowOffsetY=5;
  stroke(pointer,'#fffdf3',44);c.shadowColor='transparent';
  c.fillStyle='#144d65';c.fill(pointer);
  c.restore();c.restore();
}

// Project the tap onto a rideable segment in ground space. Measure the
// distance along the smoothed path used by the bike, including all bends.
function atlasSnap(canvas,clientX,clientY){
  const rect=canvas.getBoundingClientRect(),x=((clientX-rect.left)/rect.width-.5)*atlasSpan,
    y=((clientY-rect.top)/rect.height-.5)*atlasSpan;
  if(Math.max(Math.abs(x),Math.abs(y))>atlasSpan/2)return null;
  const roads=localRoads(),hit=nearestLane(roads,x,y,85*85);
  const best=hit?dist(roads[hit.d].at(hit.s),{x,y})**2:Infinity;
  const painted=paintedAtlas(),data=painted?hybridData:regionData;
  if(painted&&best>22*22&&atlasFarms.some(([u,v])=>Math.hypot((x-u)/90,(y-v)/78)<=1)){
    const [d,s]=data.routes.start;
    return {d,s};
  }
  if(hit&&data.routes.loop.includes(hit.d^1)){
    hit.s=roads[hit.d].total-hit.s;hit.d^=1;
  }
  return hit;
}

function nearestLane(roads,x,y,best){
  let hit=null;
  for(let d=0;d<roads.length;d+=2){
    const e=roads[d];
    let s=0;
    for(let i=1;i<e.p.length;i++){
      const a=e.p[i-1],b=e.p[i],dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy;
      if(!l2)continue;
      const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/l2,0,1);
      const d2=(x-a.x-t*dx)**2+(y-a.y-t*dy)**2,l=Math.sqrt(l2);
      if(d2<=best){
        best=d2;hit={d,s:s+t*l};
      }
      s+=l;
    }
  }
  return hit;
}
