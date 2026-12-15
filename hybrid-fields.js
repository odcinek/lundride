// The overview and close-up need the same parcel, seed and gradient.
function parcelPlan(kind,rings,n){
  const {shape,bounds}=localShape(rings);
  const meadow=kind>=10,earth=kind===8||kind===9;
  const colors=meadow?fieldWashes.grass[kind-10]:earth?fieldWashes.fallow[kind-8]:fieldWashes.grain[kind];
  const seed=hash(n,183,417),r=rng(seed);
  const reverse=r()<.5,lightSide=r()<.54;
  const [l,t,right,bottom]=bounds;
  const axis=lightSide?[l,t,right,bottom]:[l,bottom,right,t];
  return {shape,bounds,colors,axis,seed,r,reverse,meadow,earth};
}

// Each parcel has its own line of work. A plough follows the long edge,
// leaves a patch of untouched straw, then turns across the shorter end.
function brushedField(sc,kind,angle,rings,n){
  const {shape,bounds,colors,axis,seed,r,reverse,meadow,earth}=parcelPlan(kind,rings,n);
  const [l,t,right,bottom]=bounds,w=right-l,h=bottom-t;
  const cx=l+w/2,cy=t+h/2;
  if(reverse)angle+=PI;
  const cs=cos(angle),sn=sin(angle),border=[];
  let lo=Infinity,hi=-Infinity,top=Infinity,base=-Infinity;
  for(let i=0;i<rings[0].length;i+=2){
    const dx=rings[0][i]-cx,dy=rings[0][i+1]-cy;
    const x=dx*cs+dy*sn,y=dy*cs-dx*sn;
    lo=Math.min(lo,x);hi=Math.max(hi,x);top=Math.min(top,y);base=Math.max(base,y);
    border.push({x,y});
  }
  const length=hi-lo,depth=base-top;
  if(length<.1||depth<.1)return;
  const grain=!meadow&&!earth;
  const warm=kind===3||kind===7,umber=warm?'#6d3715':'#553919';
  const strength=meadow?0:earth?(r()<.4?.14:0):.23+.35*r();
  const space=.47+r()*.31,phase=r()*TAU;
  const head=grain&&length>24&&r()<.74?Math.min(21,length*(.065+.16*r())):0;
  // Estimate the natural bow of the long edges at three cross-sections.
  function middle(x){
    let a=base,b=top;
    for(let i=0,j=border.length-1;i<border.length;j=i++){
      const p=border[j],q=border[i];
      if((p.x>x)===(q.x>x))continue;
      const y=mix(p.y,q.y,(x-p.x)/(q.x-p.x));
      a=Math.min(a,y);b=Math.max(b,y);
    }
    return (a+b)*.5;
  }
  const bow=middle(lo+length*.5)-(middle(lo+length*.15)+middle(lo+length*.85))*.5;
  const limit=Math.min(23,length*.14,depth*.34);
  const bend=clamp(bow*1.27+(r()-.5)*limit*1.8,-limit,limit);
  function rise(x){const u=(x-lo)/length;return u*(1-u)*4*bend}
  // Unbend the boundary once. Scan it in the plough's frame to find
  // exactly where each broken stroke should start and finish.
  for(const p of border)p.y-=rise(p.x);
  function span(y){
    let a=hi,b=lo;
    for(let i=0,j=border.length-1;i<border.length;j=i++){
      const p=border[j],q=border[i];
      if((p.y>y)===(q.y>y))continue;
      const x=mix(p.x,q.x,(y-p.y)/(q.y-p.y));
      a=Math.min(a,x);b=Math.max(b,x);
    }
    return [a,b];
  }
  const reach=tileSize*.5*(abs(cs)+abs(sn))+2;
  const soft=meadow?'#d7b325':earth?'#e6c49c':'#ffdaa0';
  const dabs=Math.min(90,Math.ceil(length*depth/(meadow?265:930))+4);
  const start=top-Math.max(0,bend),end=base-Math.min(0,bend);
  // Keep just the end contour so adjacent tiles agree on where the
  // returning marks start, turn and break.
  const edge=[];
  let edgeMin=hi,edgeMax=lo;
  if(head)for(let y=start;y<end;y+=2){
    const [x,endX]=span(y);
    if(endX>x+2){
      edge.push({x,y});
      edgeMin=Math.min(edgeMin,x);edgeMax=Math.max(edgeMax,x);
    }
  }
  sc.land.push({bounds,draw(c,tx,ty){
    const random=rng(seed);
    const grad=c.createLinearGradient(...axis);
    const wash=cropWash(kind,n,colors);
    wash.forEach((color,i)=>grad.addColorStop(i/(wash.length-1),color));
    c.save();c.fillStyle=grad;c.fill(shape,'evenodd');c.clip(shape,'evenodd');
    // Soft washes pool in the hollows, with heavier pigment in meadows.
    for(let j=0;j<dabs;j++){
      const x=l+random()*w,y=t+random()*h,s=4+random()*Math.min(48,depth*.46);
      const color=random()<.45?'#1c2816':soft,alpha=(.35+random()*.65)*(meadow?.33:.19);
      if(x+s<tx||y+s<ty||x-s>tx+tileSize||y-s>ty+tileSize)continue;
      const wash=c.createRadialGradient(x,y,0,x,y,s);
      wash.addColorStop(0,color);wash.addColorStop(1,color+'00');
      c.globalAlpha=alpha;disc(c,x,y,s,s,wash);
    }
    c.globalCompositeOperation='overlay';c.globalAlpha=meadow?.66:.3;
    c.drawImage(paper[0],l,t,w,h);
    c.globalCompositeOperation='source-over';
    c.globalAlpha=.09;ink(c,shape,'#423516',.7);
    if(!strength){c.restore();return}
    c.translate(cx,cy);c.rotate(angle);c.lineCap='butt';
    const dx=tx+tileSize*.5-cx,dy=ty+tileSize*.5-cy;
    const u=dx*cs+dy*sn,v=dy*cs-dx*sn;
    const a=Math.max(start,v-reach-Math.max(0,bend)),b=Math.min(end,v+reach-Math.min(0,bend));
    if(u+reach>edgeMin&&u-reach<edgeMax+head+1)for(let k=0;k<head/space;k++){
      const m=rng(seed+k*4813),offset=(k+m())*space;
      c.beginPath();let prev;
      for(const p of edge){
        const x=p.x+offset*(.82+.17*sin(phase+p.y*.061))+m()*.32;
        const y=p.y+rise(x);
        if(prev===undefined||abs(prev-x)>6)c.moveTo(x,y);
        else c.lineTo(x,y);
        prev=x;
      }
      c.globalAlpha=strength*(.14+.61*m());
      c.strokeStyle=m()<.19?'#fff3ba':umber;c.lineWidth=.09+m()*.17;
      c.setLineDash([.17,m()*.43,.6+m()*.7,.07,m()*1.4,.38]);
      c.stroke();
    }
    for(let j=Math.floor(a/space);j<=Math.ceil(b/space);j++){
      const m=rng(seed+Math.imul(j,65497)),y=(j+m()*.55)*space;
      const [left,right]=span(y);
      if(right<u-reach||left>u+reach||right-left<1)continue;
      const x=left+head*(.83+.17*sin(phase+y*.061))+m()**2*2;
      const z=right-.18-m()**2*3-(1+sin(phase+y*.086))*1.2;
      if(z-x<1)continue;
      const middle=(x+z)*.5;
      const peak=2*rise(middle)-.5*(rise(x)+rise(z));
      const bright=m()<.19;
      c.globalAlpha=strength*(.2+.8*m())*(.82+.18*cos(y*.33+phase));
      c.strokeStyle=bright?'#ffedb8':m()<.48?umber:'#323710';
      c.lineWidth=.075+m()*.18;
      c.setLineDash([.18+m()**2*1.8,.08+m()*.45,.08+m()**2,.07+m()*.25,m()**2*2,.13+m()*.57]);
      c.beginPath();c.moveTo(x,y+rise(x));
      c.quadraticCurveTo(middle,y+peak+m()*.51-.25,z,y+rise(z));
      c.stroke();
    }
    c.restore();
  }});
}
