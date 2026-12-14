/* Surveyed roads have arbitrary bearings and spacing. Keep both directions of
   each OSM segment together. Opposite edges share geometry and differ by bit 0. */
const localNetworks=new Map();
function rideData(){return worldSeed===HYBRID?hybridData:regionData}
function localRoads(){
  if(localNetworks.has(worldSeed))return localNetworks.get(worldSeed);
  const painted=worldSeed===HYBRID;
  const approaches=painted?[[-.5,0,0],[0,0,0],[-1,0,0],[0,-1,1],[0,0,1]].map(a=>edge(...a).p):[];
  const {ways,loop}=rideData().routes,edges=[],junctions=new Map();
  function join({x,y}){
    const key=x+','+y;
    if(!junctions.has(key))junctions.set(key,{out:[],distance:Infinity});
    return junctions.get(key);
  }
  function smooth(xy){
    const pts=[];
    for(let i=0;i<xy.length;i+=2)pts.push({x:xy[i],y:xy[i+1]});
    const p=[pts[0]];
    // Ease changes in bearing at survey vertices without cutting across fields.
    for(let i=1;i+1<pts.length;i++){
      const a=pts[i-1],b=pts[i],c=pts[i+1],u=dist(a,b),v=dist(b,c);
      const bend=abs(sin((az(a,b)-az(b,c))/2));
      const r=Math.min(.4*u,.4*v,6,.85/(bend+.01));
      if(r<.1||bend<.025){p.push(b);continue}
      const l=toward(b,a,r/u),h=toward(b,c,r/v);
      for(let n=0;n<=6;n++){
        const t=n/6;
        p.push(toward(toward(l,b,t),toward(b,h,t),t));
      }
    }
    p.push(pts.at(-1));
    return p;
  }
  // The five opening roads are shared objects with the painting. Reuse
  // their exact end points when joining the wider valley at the four exits.
  const tips=new Map();
  for(let i=0;i<approaches.length;i++){
    const xy=ways[i][2],p=approaches[i];
    tips.set(xy.slice(0,2).join(','),p[0]);
    tips.set(xy.slice(-2).join(','),p.at(-1));
  }
  function illustrated(i,xy){
    if(approaches[i])return approaches[i];
    const p=smooth(xy);
    for(const j of [0,p.length-1]){
      const {x,y}=p[j];
      p[j]=tips.get(x+','+y)||p[j];
    }
    return p;
  }
  for(const [i,[name,kind,xy]] of ways.entries()){
    const p=painted?illustrated(i,xy):smooth(xy);
    for(const samples of [p,p.slice().reverse()]){
      const from=join(samples[0]),to=join(samples.at(-1));
      const e=Object.assign(makePath(samples),{d:edges.length,name,kind,from,to});
      edges.push(e);from.out.push(e);
    }
  }

  // A rider who never steers follows a circuit along the two Kongsvinger
  // roads and over Borgenbrua. Following the circuit backwards is possible too.
  const pending=[];
  loop.forEach((id,i)=>{
    const next=loop[(i+1)%loop.length];
    edges[id].tour=next;edges[next^1].tour=id^1;
    const node=edges[id].from;
    node.distance=0;pending.push(node);
  });
  // Record the route home from every fork. Outbound trips keep going until
  // a turn or a dead end. Inbound trips naturally rejoin the circuit.
  while(pending.length){
    pending.sort((a,b)=>b.distance-a.distance);
    const node=pending.pop();
    for(const e of node.out){
      const d=node.distance+e.total;
      if(d>=e.to.distance)continue;
      e.to.distance=d;e.to.home=e.d^1;pending.push(e.to);
    }
  }
  const priority={secondary:4,tertiary:4,unclassified:3,residential:3,cycleway:3,track:2,path:1,footway:1,service:0};
  for(const e of edges){
    const bearing=az(e.at(e.total-7),e.at(e.total));
    const opts=e.to.out.filter(o=>o.d!==(e.d^1)).map(edge=>{
      const a=az(edge.at(0),edge.at(7))-bearing;
      const angle=Math.atan2(sin(a),cos(a));
      const cost=abs(angle)+.19*(4-priority[edge.kind])-(e.name&&edge.name===e.name ? .65:0)
        +(edge.to===edge.from?4:0)+(edge.to.out.length===1 ? .56 : 0);
      return {edge,angle,cost,rel:0};
    }).sort((a,b)=>a.angle-b.angle);
    // A Y fork can have two roads on the same side of the incoming bearing.
    // Use each control once, in left-to-right order.
    if(opts.length===3){opts[0].rel=-1;opts[2].rel=1}
    if(opts.length===2){
      const [left,right]=opts;
      if(left.angle<-.62&&right.angle>.62){left.rel=-1;right.rel=1}
      else if(abs(left.angle)>abs(right.angle))left.rel=-1;
      else right.rel=1;
    }
    const preferred=e.tour??(e.to.distance<e.from.distance?e.to.home:undefined);
    const choices=e.to.distance===0?opts.filter(o=>o.edge.tour!=null):opts;
    e.options=opts;
    e.auto=opts.find(o=>o.edge.d===preferred)||
      (choices.length?choices:opts).slice().sort((a,b)=>a.cost-b.cost)[0]||
      {edge:edges[e.d^1],rel:2};
    // Both exits of a fork must stay selectable when the tour bends away
    // from a straighter road. Expose the outer exits as left and right.
    if(opts.length===2&&e.auto.rel!==0){
      opts[0].rel=-1;opts[1].rel=1;
    }
  }
  localNetworks.set(worldSeed,edges);
  return edges;
}

function localBend(from,to,r,flip=false){
  const p=[],back=to.d===(from.d^1);
  const a=from.at(from.total-r),b=from.at(from.total),c=to.at(r);
  for(let i=0;i<=28;i++){
    const t=i/28;
    if(back){
      // A small teardrop meets the same lane with its tangent reversed.
      const s=sin(t*PI),d=from.total-r*(1-s);
      p.push(along(from.at(d),from.angle(d),0,(flip?-1:1)*.64*r*s*s*cos(t*PI)));
    }else p.push(toward(toward(a,b,t),toward(b,c,t),t));
  }
  return Object.assign(makePath(p),{from,r,flip});
}

function realRide(state){
  const seed=worldSeed,net=localRoads(),[id,offset]=rideData().routes.start;
  let road=net[state?.d]||net[id],s=state?.s??(seed===HYBRID?road.total*.34:offset),meters=state?.m||0,signal=state?.signal||0;
  let straightAhead=!!state?.straightAhead;
  const arc=state?.arc;
  let turn=arc?localBend(net[arc.from],road,arc.r,arc.flip):null;
  function planned(){
    return ((signal||straightAhead)&&road.options.find(o=>o.rel===signal))||road.auto;
  }
  function tick(amount){
    if(!(amount>0))return;
    meters+=amount;
    while(amount>0){
      if(turn){
        if(s+amount<turn.total){s+=amount;break}
        amount-=turn.total-s;
        s=turn.r;turn=null;
        continue;
      }
      const option=planned(),next=option.edge;
      const narrow=road.kind==='path'||next.kind==='path'||road.kind==='footway'||next.kind==='footway';
      const r=Math.min(narrow?1.6:option.rel===2?3.3:3.8,road.total*.36,next.total*.36,road.total-s);
      const straight=Math.max(0,road.total-r-s);
      if(amount<straight){s+=amount;break}
      amount-=straight;
      turn=r>.0001?localBend(road,next,r):null;
      if(signal===option.rel)signal=0;
      straightAhead=false;
      road=next;s=0;
    }
  }
  function reverse(){
    if(turn){
      const prev=net[turn.from.d^1];
      turn=localBend(net[road.d^1],prev,turn.r,!turn.flip);
      road=prev;s=clamp(turn.total-s,0,turn.total);
    }else{road=net[road.d^1];s=road.total-s}
    signal=0;straightAhead=false;
  }
  return {
    get pos(){return (turn||road).at(s)},
    get angle(){return (turn||road).angle(s)},
    get curve(){const e=turn||road;return sin(e.angle(s+2.3)-e.angle(s-2.3))},
    get meters(){return meters},get road(){return road},get signal(){return signal},
    get remaining(){return turn?road.total-turn.r+turn.total-s:road.total-s},
    get onTurn(){return !!turn},get options(){return road.options},
    get next(){return planned().edge.d},get direction(){return planned().rel},
    save(){return {seed,...(seed===HYBRID?{layout:2}:{}),d:road.d,s,m:meters,signal,straightAhead,
      arc:turn?{from:turn.from.d,r:turn.r,flip:turn.flip}:null}},
    choose(side){signal=side;straightAhead=side===0},reverse,tick
  };
}
