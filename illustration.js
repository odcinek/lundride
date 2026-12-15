/* The opening, roads and parcels share a ground plane. Keep the surrounding
   geography legible through the brushwork, including the quiet stretches. */
let illustratedValley,illustratedProps,openingMask;
const spinneys=new Map();
const paintedWidths={secondary:4.85,tertiary:4.7,unclassified:4.1,residential:3.55,
  track:2.52,service:2.33,path:1.65,footway:1.6,cycleway:2.24,trunk:6.1,trunk_link:4.9};
function paintedRoad(sc,pts,kind,bridge=false){
  const w=paintedWidths[kind]||2.4;
  if(!bridge&&!kind.startsWith('trunk')){
    for(let i=0;i<pts.length-1;i+=25)track(sc,pts.slice(i,i+26),w,w>=3.2);
    return;
  }
  // The divided highway is a muted ribbon. Preserve which road crosses on top.
  const line=pen(pts),main=kind.startsWith('trunk');
  (bridge?sc.bridges:sc.land).push({bounds:pathBounds(pts,w+5),frozen(c){
    if(bridge)ink(c,line,'#62758a',w+3.1);
    ink(c,line,'#ffffff',w+2.1);ink(c,line,'#8294a9',w+.55);
    ink(c,line,'#acbccb',w);
    c.save();c.setLineDash([4,4]);ink(c,line,'#f7fbfe',.23);c.restore();
  },draw(c){
    if(bridge)ink(c,line,'#1e201996',w+3);
    ink(c,line,main?'#5c5441':'#61432c',w+1);
    ink(c,line,main?'#a69677':'#c9a478',w);
    if(bridge){
      ink(c,line,'#f6dfae99',w-.35);
      ink(c,line,main?'#ac9a7b':'#bc986b',w-.95);
    }
    c.save();c.setLineDash(main?[4,4]:[.15,.55]);
    ink(c,line,main?'#faeac89c':'#72422b55',main?.2:w-.9);c.restore();
  }});
}
function illustration(){
  if(illustratedValley)return illustratedValley;
  const data=hybridData,sc={land:[],lanes:[],items:[],detail:[],bridges:[]};
  const pigment={wood:'#263820',scrub:'#415127',wetland:'#6d763b',water:'#517892',quarry:'#988267'};
  for(const [kind,rings] of data.zones){
    if(!pigment[kind])continue;
    const {shape,bounds}=localShape(rings);
    sc.land.push({bounds,frozen:kind==='water'?c=>{
      c.fillStyle='#b9d1df';c.fill(shape,'evenodd');ink(c,shape,'#91abbd',.9);
    }:null,draw(c){
      c.fillStyle=pigment[kind];c.fill(shape,'evenodd');
      if(kind==='water')ink(c,shape,'#3744318a',1.1);
    }});
  }
  data.fields.forEach(([kind,angle,rings],n)=>brushedField(sc,kind,angle,rings,n));
  data.yards.forEach((rings,n)=>brushedYard(sc,rings,n));
  for(const [width,xy] of data.streams){
    const w=width>3?width*1.38:width*1.68,pts=realPoints(xy),line=pen(pts);
    sc.land.push({bounds:pathBounds(pts,w+6),frozen(c){
      ink(c,line,'#fff',w+3.7);ink(c,line,'#91a8be',w+.67);ink(c,line,'#b5cddc',w);
    },draw(c){
      ink(c,line,'#35411c55',w+5);ink(c,line,'#5d6739',w+2.5);ink(c,line,'#2b4436',w+.94);
      ink(c,line,'#3b596e',w);ink(c,line,'#517491',w*.78);ink(c,line,'#6384a04d',w*.51);
      c.save();c.setLineDash([.8,1.6,1.5,4.6,2.2,9.7]);ink(c,line,'#b7cfdb7a',.12);c.restore();
    }});
  }
  for(const [kind,xy,bridge] of data.roads)paintedRoad(sc,realPoints(xy),kind,bridge);
  // The survey includes a few hedges and tree rows. Broken bands of
  // pigment suggest their understory without putting in extra trees.
  for(const xy of data.rows){
    const p=realPoints(xy),line=pen(p);
    sc.land.push({bounds:pathBounds(p,3),draw(c){
      c.save();c.setLineDash([4.3,.42,2,.18,3.2,1.1]);
      ink(c,line,'#29392293',2.7);ink(c,line,'#728040bf',1.25);c.restore();
    }});
  }
  const network=localRoads();
  for(let j=10;j<network.length;j+=2)paintedRoad(sc,network[j].p,network[j].kind);
  // Worn gravel fans mark the mouths of actual drives. Keep the painted
  // farm's four junctions and the paved village streets undisturbed.
  for(const e of network){
    if(e.kind!=='service'||e.total<10||e.from.out.length<3)continue;
    const approach=e.from.out.find(o=>['secondary','tertiary','unclassified'].includes(o.kind));
    if(!approach)continue;
    const p=e.p[0],a=approach.angle(0),b=e.angle(0);
    if(Math.abs(sin(a-b))<.61)continue;
    const sign=sin(b-a)>0?1:-1,fan=new Path2D();
    const start=along(p,a,-6,0),tip=e.at(8),end=along(p,a,6,0);
    fan.moveTo(start.x,start.y);
    for(const side of [-1,1]){
      const q=along(p,a,side*4,sign*2.2),v=along(tip,b,0,-sign*side*1.05);
      if(side<0)fan.quadraticCurveTo(q.x,q.y,v.x,v.y);
      else{fan.lineTo(v.x,v.y);fan.quadraticCurveTo(q.x,q.y,end.x,end.y)}
    }
    fan.closePath();
    sc.land.push({bounds:pathBounds([start,tip,end],4),draw(c){paint(c,fan,'#bf9869')}});
  }
  return illustratedValley=indexLandscape(sc);
}

// Keep the ground clear under trunks and the lane visible under the
// projected crowns. Bin segments once so each tree checks only its verge.
const verges=new Map();
function indexVerge(points,width){
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y;
    if(!dx&&!dy)continue;
    const segment={x:a.x,y:a.y,dx,dy,half:width/2,
      ground:1/(dx*dx+dy*dy),screen:1/(dx*dx+dy*dy*K*K)};
    const left=Math.floor((Math.min(a.x,b.x)-15)/tileSize);
    const right=Math.floor((Math.max(a.x,b.x)+15)/tileSize);
    const top=Math.floor((Math.min(a.y,b.y)-8)/tileSize);
    const bottom=Math.floor((Math.max(a.y,b.y)+30)/tileSize);
    for(let u=left;u<=right;u++)for(let v=top;v<=bottom;v++){
      const id=u*128+v;
      if(!verges.has(id))verges.set(id,[]);
      verges.get(id).push(segment);
    }
  }
}
function treeHeight(roads,x,y,k,size,handPlaced=false){
  if(!roads)return size;
  const pine=k>=14;
  let h=size;
  for(const road of roads){
    const {dx,dy,half}=road,u=x-road.x,v=y-road.y;
    const t=clamp((u*dx+v*dy)*road.ground,0,1);
    const d2=(u-dx*t)**2+(v-dy*t)**2;
    if(d2>(half+2*h)**2)continue;
    if(d2<(half+.55)**2)return 0;
    const clear=handPlaced?0:Math.max(.65,.62*half);
    // In the same projection as plant(), the canopy rises toward the
    // top of the picture. Allow some overhang at the road edges.
    function overlaps(up,radius){
      const b=v*K-up*h;
      const f=clamp((u*dx+b*dy*K)*road.screen,0,1);
      return (u-dx*f)**2+(b-dy*K*f)**2<(h*radius+clear)**2;
    }
    while(pine?overlaps(.23,.27)||overlaps(.51,.24)||overlaps(.81,.17)
              :overlaps(.56,k<4?.55:.50)){
      h*=.82;
      if(h<Math.min(size,Math.max(3.2,size*.4)))return 0;
    }
  }
  return h;
}

// The main thread needs the same roadside objects as the landscape worker,
// without building another copy of all the fields, streams and roads.
function roadsideIndex(){
  if(illustratedProps)return illustratedProps;
  const data=hybridData,network=localRoads();
  // Keep the original opening composition clear of generated trees.
  for(const [kind,xy] of data.roads)indexVerge(realPoints(xy),paintedWidths[kind]||2.4);
  const mask=surface(208,208).getContext('2d');
  mask.setTransform(.25,0,0,.25,104,104);
  for(const rings of data.reserve)mask.fill(localShape(rings).shape,'evenodd');
  for(let j=0;j<network.length;j+=2){
    const {p,kind}=network[j];
    indexVerge(p,paintedWidths[kind]||2.4);
    if(p.some(q=>abs(q.x)<480&&abs(q.y)<480))ink(mask,pen(p),'#000',paintedWidths[kind]+4);
  }
  openingMask=mask.getImageData(0,0,208,208).data;
  const items=paintedBuildings(data.buildings);
  for(const q of lundFarm().items){
    if(q.kind){items.push(q);continue}
    const roads=verges.get(Math.floor(q.x/tileSize)*128+Math.floor(q.y/tileSize));
    const s=treeHeight(roads,q.x,q.y,q.k,q.s,true);
    if(s)items.push(s===q.s?q:{...q,s});
  }
  return illustratedProps=indexLandscape({land:[],lanes:[],bridges:[],detail:[],items});
}

// The green channel follows the bent roads and the Hybrid field boundaries.
// Keep the hand-painted farm and its approaches clear at the final crop.
function paintedCanopy(u,v){
  if(!hybridTrees||u< -750||u>=750||v< -750||v>=750)return 0;
  if(abs(u+.5)<104&&abs(v+.5)<104&&openingMask[((v+104)*208+u+104)*4+3])return 0;
  return hybridTrees[(v+750)*1500+u+750];
}

// Interpolate a seeded mix of species in world metres. Use several stand
// sizes and bearings so the broadleaf groups do not repeat across a valley.
// Leave the positions and number of canopy samples unchanged.
function standNoise(x,y,seed){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
  const fx=u*u*(3-2*u),fy=v*v*(3-2*v);
  return 2*mix(mix(chance(i,j,seed),chance(i+1,j,seed),fx),
    mix(chance(i,j+1,seed),chance(i+1,j+1,seed),fx),fy)-1;
}
function forestStand(x,y){
  const u=.8*x+.6*y,v=.8*y-.6*x;
  return 1.76*standNoise(u/107,v/83,944)+1.36*standNoise(x/51,y/53,945)
    +standNoise(u/19,v/24,946)+.67*standNoise(x/9,y/8,947);
}

function illustratedItems(i,j){
  const id=i*128+j;
  if(spinneys.has(id))return spinneys.get(id);
  const items=roadsideIndex()(i,j).items.slice(),r=rng(hash(i,j,4543));
  const roads=verges.get(id);
  for(let v=j*21;v<(j+1)*21;v++)for(let u=i*21;u<(i+1)*21;u++){
    const bits=paintedCanopy(u,v);
    if(!bits)continue;
    const wood=bits>=16,height=bits&15;
    // Group the marks into dark washes of fir and lighter rounded crowns.
    // Sparse roadside samples stay sparse, even within a mapped wood.
    if(r()<(wood?.14:height<4?.42:.28))continue;
    const x=4*u+2+(r()-.5)*2.1,y=4*v+2+(r()-.5)*2.1;
    const stand=forestStand(x,y)+r()*.48;
    const margin=clamp((156-Math.hypot((x-20)*.8,y+160)+16*sin(x*.07))/82,0,1);
    const broad=wood?stand>1.48:margin>0?stand>mix(-1.8,1.25,margin):height<6||r()<.85;
    const k=broad?(wood?7:0)+Math.floor(r()*(wood?7:14)):19+Math.floor(r()*4);
    const size=clamp(2.6+height*(broad?.85:1.07)+r()*1.9,4,wood?13:10.7);
    // Thin after sampling so a removed tree never moves its neighbours.
    const s=treeHeight(roads,x,y,k,size);
    if(s)items.push({x,y,z:y+1,k,s});
  }
  if(spinneys.size>=80)spinneys.delete(spinneys.keys().next().value);
  spinneys.set(id,items);
  return items;
}
