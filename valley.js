/* Project the survey into the same ground plane as the endless landscape.
   Distances are in metres. Never run real positions through the procedural
   road warp. The map, rider, trees, light and buildings share one origin. */
let surveyedLand,canopySamples,hybridTrees;
const localWoods=new Map();
async function loadLocalTrees(){
  const img=new Image();
  await new Promise(resolve=>{
    img.onerror=resolve;
    img.onload=()=>{
      const g=surface(1500,1500).getContext('2d');
      g.drawImage(img,0,0);
      const data=g.getImageData(0,0,1500,1500).data;
      canopySamples=new Uint8Array(2250000);
      hybridTrees=new Uint8Array(canopySamples.length);
      for(let k=0;k<canopySamples.length;k++){
        canopySamples[k]=data[4*k];
        hybridTrees[k]=data[4*k+1];
      }
      resolve();
    };
    img.src='canopy.png';
  });
}
function realPoints(flat){
  const p=[];
  for(let j=0;j<flat.length;j+=2)p.push({x:flat[j],y:flat[j+1]});
  return p;
}
function localShape(rings){
  const points=realPoints(rings[0]),shape=pen(points,true);
  for(const hole of rings.slice(1))shape.addPath(pen(realPoints(hole),true));
  return {shape,bounds:pathBounds(points,1)};
}

function realField(sc,kind,angle,rings,n){
  const {shape,bounds}=localShape(rings);
  const colors=kind<8?fieldWashes.grain[kind]:kind<10?fieldWashes.fallow[kind-8]:fieldWashes.grass[kind-10];
  const [l,t,r,b]=bounds,seed=hash(n,8,2026),cx=(l+r)/2,cy=(t+b)/2;
  const meadow=kind>=10,earthen=kind===8||kind===9;
  const w=r-l,h=b-t,cs=cos(angle),sn=sin(angle);
  const len=(w*abs(cs)+h*abs(sn))/2+2,deep=(w*abs(sn)+h*abs(cs))/2+3;
  sc.land.push({bounds,draw(c,x,y){
    c.save();
    const random=rng(seed);
    const g=c.createLinearGradient(l,seed&1?t:b,r,seed&1?b:t);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
    c.fillStyle=g;c.fill(shape,'evenodd');c.clip(shape,'evenodd');
    // Uneven pigment reveals the shape of fields even at a distance.
    const washes=Math.min(54,Math.round(w*h/840)+5);
    for(let k=0;k<washes;k++){
      const a=l+random()*w,d=t+random()*h,s=8+random()*39;
      const color=random()<.47?'#292b14':meadow?'#e1be2f':'#f3d399';
      if(a<x-s||a>x+tileSize+s||d<y-s||d>y+tileSize+s)continue;
      const wash=c.createRadialGradient(a,d,0,a,d,s);
      wash.addColorStop(0,color+(meadow?'39':'24'));wash.addColorStop(1,color+'00');
      disc(c,a,d,s,s,wash);
    }
    c.globalCompositeOperation='overlay';c.globalAlpha=meadow?.5:.29;
    c.drawImage(paper[0],l,t,w,h);
    c.globalCompositeOperation='source-over';c.globalAlpha=1;
    if(!meadow){
      c.translate(cx,cy);c.rotate(angle);c.lineCap='butt';
      const mid=(y+42-cy)*cs-(x+42-cx)*sn,reach=43*(abs(sn)+abs(cs));
      const bend=(random()-.5)*Math.min(33,deep*.42),space=.42+random()*.32;
      const count=Math.ceil((deep+abs(bend))/space);
      const first=Math.max(-count,Math.floor((mid-reach-abs(bend))/space)-2);
      const last=Math.min(count,Math.ceil((mid+reach+abs(bend))/space)+2);
      // Seed each furrow separately so neighbouring tiles agree on every
      // short dash without drawing the whole field into each tile.
      for(let j=first;j<last;j++){
        const m=rng(seed+Math.imul(j,97103)),a=j*space+m()*.23;
        const pale=m()<.18;
        c.lineWidth=.06+m()*.17;
        c.globalAlpha=(earthen?.12:.44)*(.14+m()*.83);
        c.strokeStyle=pale?'#fff0be':m()<.5?'#382e19':'#343d1e';
        c.setLineDash([m()*2.4,.03+m()*.55,m()*.7,m()*.46,.12+m()*2,m()*.47]);
        c.beginPath();c.moveTo(-len,a+bend);
        c.bezierCurveTo(-len*.43,a-bend*.43+m()*.24,len*.28,a-bend*.61+m()*.25,len,a+bend*.73);
        c.stroke();
      }
    }
    c.restore();
    if(!meadow){
      c.save();c.clip(shape,'evenodd');
      c.setLineDash([6.5,.1,3,.8,1.1,.4,.45,.5]);
      for(let j=0;j<6;j++){
        // Draw broken returning marks inside the headland.
        const width=(j+.8)*1.01;
        c.strokeStyle=earthen?'#6338150a':'#462f1611';
        c.lineWidth=width;c.stroke(shape);
      }
      c.restore();
    }
  }});
}

function localFarms(sc){
  // Kitchen gardens and low fences follow the house axes in the painting.
  for(const [x,y,a,l,m] of [[-24,-20,-.48,23,6],[-29,-28,-.48,30,5],[-18,-36,-.48,18,5],
    [21,52,.64,12,5],[-75,-63,.48,16,5],[-80,-56,.48,13,6]]){
    const p={x,y};
    const path=[along(p,a,0,-m/2),along(p,a,l,-m/2),along(p,a,l,m/2),along(p,a,0,m/2)];
    turf(sc,path,'#b09071','#82724e');
  }
  for(const pts of [[-80,22,-84,6,-88,-18,-79,-32],[-80,22,-64,14,-50,7],
      [-40,3,-19,-8,-8,-15],[-126,61,-107,52,-96,48],[55,4,67,-8,74,-17],
      [39,57,56,58,62,54,66,40]]){
    const path=realPoints(pts);
    const posts=path.slice(1).flatMap((p,i)=>lineSamples(t=>toward(path[i],p,t),Math.ceil(dist(p,path[i])/2.8)));
    fence(sc,posts);
  }
  for(const [a,b] of [[[-37,-33],[-48,-18]],[[-34,-55],[-5,-56]],[[25,29],[37,29]],[[35,64],[40,83]],[[9,78],[-11,61]]]){
    track(sc,lineSamples(t=>toward({x:a[0],y:a[1]},{x:b[0],y:b[1]},t),6),1.55);
  }
}

function survey(){
  if(surveyedLand)return surveyedLand;
  const sc={land:[],lanes:[],items:realBuildings(regionData.buildings),bridges:[],detail:[]};
  const pigment={wood:'#26391f',wetland:'#697443',scrub:'#384824',farmyard:'#4b612e',residential:'#546738',water:'#4f7392',quarry:'#988a73'};
  for(const [type,rings] of regionData.zones){
    if(!pigment[type])continue;
    const {shape,bounds}=localShape(rings);
    sc.land.push({bounds,draw(c){
      c.fillStyle=pigment[type];c.fill(shape,'evenodd');
      if(type==='water')ink(c,shape,'#405d677a',1.33);
    }});
  }
  regionData.fields.forEach(([kind,angle,rings],n)=>realField(sc,kind,angle,rings,n));
  for(const rings of regionData.yards){
    const {shape,bounds}=localShape(rings);
    sc.land.push({bounds,draw(c){
      const g=c.createLinearGradient(...bounds);
      g.addColorStop(0,'#364822');g.addColorStop(.5,'#506231');g.addColorStop(1,'#344621');
      c.fillStyle=g;c.fill(shape,'evenodd');
    }});
  }
  for(const [width,coords] of regionData.streams){
    const p=realPoints(coords),path=pen(p);
    sc.land.push({bounds:pathBounds(p,width+5),draw(c){
      ink(c,path,'#3a471b83',width+6);ink(c,path,'#727846',width+2.6);
      ink(c,path,'#2f4e5c',width+1);ink(c,path,'#56799a',width);
      c.save();c.setLineDash([1,.3,.6,2.8,.6,5.5]);ink(c,path,'#bad2cf5e',.18);c.restore();
    }});
  }
  const widths={secondary:6,unclassified:4.9,tertiary:5.6,trunk:7,trunk_link:5.5,residential:4.5,service:3.1,track:2.7,cycleway:2.25,footway:1.6,path:1.55};
  localFarms(sc);
  for(const [kind,xy,bridge] of regionData.roads){
    const p=realPoints(xy),width=widths[kind]||3;
    if(kind.startsWith('trunk')||bridge){
      const path=pen(p),main=kind.startsWith('trunk');
      (bridge?sc.bridges:sc.land).push({bounds:pathBounds(p,width+2),draw(c){
        if(bridge)ink(c,path,'#201e1680',width+2.5);
        ink(c,path,main?'#565443':'#694a31',width+.73);
        ink(c,path,main?'#928774':'#c9a478',width);
        c.save();c.setLineDash([4,3]);ink(c,path,'#f6e7be9c',.15);c.restore();
      }});
      continue;
    }
    track(sc,p,width,width>=4);
  }
  // Index the survey once. A ride only keeps detailed trees near the camera.
  return surveyedLand=indexLandscape(sc);
}
function indexLandscape(sc){
  const index=new Map();
  function bin(i,j){
    const id=i*128+j;
    if(!index.has(id))index.set(id,{land:[],lanes:[],bridges:[],detail:[],items:[]});
    return index.get(id);
  }
  for(const name of ['land','lanes','bridges','detail'])for(const task of sc[name]){
    const [l,t,r,b]=task.bounds.map(v=>Math.floor(v/tileSize));
    for(let x=l;x<=r;x++)for(let y=t;y<=b;y++)bin(x,y)[name].push(task);
  }
  for(const obj of sc.items)bin(Math.floor(obj.x/tileSize),Math.floor(obj.y/tileSize)).items.push(obj);
  return bin;
}

function localItems(i,j){
  const key=i*128+j;
  if(localWoods.has(key))return localWoods.get(key);
  const out=survey()(i,j).items.slice();
  if(!canopySamples)return out;
  // The height map has one sample per 4 m. Heights are compressed slightly
  // to keep the lanes readable in the oblique view.
  const r=rng(hash(i,j,970));
  for(let y=21*j;y<21*j+21;y++)for(let x=21*i;x<21*i+21;x++){
    if(x< -750||y< -750||x>=750||y>=750)continue;
    const point=(y+750)*1500+x+750,bits=canopySamples[point];
    if(!bits)continue;
    const wood=bits>=16,height=(bits&15)*2;
    const px=4*x+2+(r()-.5)*2.48,py=4*y+2+(r()-.5)*2.48;
    const fir=wood?r()<.93:r()<.18&&height>9;
    if(!wood&&r()<(height<7?.17:.34))continue;
    const h=clamp(1.85+height*(fir?.55:.49)+r()*1.7,3.8,14);
    const k=fir?(wood?19:14)+Math.floor(r()*(wood?4:5)):Math.floor(r()*14);
    out.push({x:px,y:py,k,s:h,z:py+1});
  }
  if(localWoods.size>=96)localWoods.delete(localWoods.keys().next().value);
  localWoods.set(key,out);return out;
}
function localVisible(hw,hh,x,y,items=localItems){
  const out=[];
  for(let i=Math.floor((x-hw)/tileSize);i<=Math.floor((x+hw)/tileSize);i++){
    for(let j=Math.floor((y-hh)/tileSize);j<=Math.floor((y+hh)/tileSize);j++){
      for(const p of items(i,j))if(abs(p.x-x)<=hw&&abs(p.y-y)<=hh)out.push(p);
    }
  }
  return out.sort((a,b)=>a.z-b.z);
}
