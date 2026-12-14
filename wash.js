/* A small gouache study made from a north-up Sentinel tile. Keep the large
   colour masses and outlines in the photograph. The marks within them have
   no map semantics. Source images must allow same-origin pixel reads. */
function paintSatellite(source,worldSize,seed){
  function sheet(size){
    if(typeof document==='undefined')return new OffscreenCanvas(size,size);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    return canvas;
  }
  const n=256,w=n*2,canvas=sheet(w),mini=sheet(n);
  const c=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  const gnd=mini.getContext('2d',{alpha:false,willReadFrequently:true});
  gnd.drawImage(source,0,0,n,n);
  const photo=gnd.getImageData(0,0,n,n),px=photo.data;
  const grain=new Int8Array(w*w),forest=new Uint8Array(n*n);
  const sat=x=>x<0?0:x>1?1:x;

  // The colour curve is fixed across tiles. An exposure estimate per
  // photograph would leave squares of different shade in open water.
  const lum=new Uint8Array(n*n);
  for(let i=0;i<n*n;i++){
    const j=i*4;
    lum[i]=(px[j]+2*px[j+1]+px[j+2])>>2;
  }
  for(let i=0;i<lum.length;i++){
    const j=i*4,x=i%n,y=i>>8,r=px[j],g=px[j+1],b=px[j+2];
    const left=lum[x>1?i-2:i],right=lum[x<n-2?i+2:i];
    const up=lum[y>1?i-2*n:i],down=lum[y<n-2?i+2*n:i];
    const l=lum[i],edge=l-.25*(left+right+up+down);
    const depth=sat((b-g-5)/12+(20-l)*.05);
    const water=Math.max(depth,sat((b-r-29)/18)*sat((b-g+14)/10));
    const wood=sat((56-l)/18)*(1-water);
    const green=sat((g-r-9)/15);
    const snow=sat((l-108)/65);
    const v=l+.78*edge;
    let red=1.44*v+43+.37*(r-g)-green*41;
    let grn=1.19*v+51+.57*(g-r)-green*28;
    let blue=.89*v+29+.77*(b-g)-green*26;
    red+=(v*1.03-1-red)*wood;
    grn+=(v*1.23+2-grn)*wood;
    blue+=(v*.83+6-blue)*wood;
    red+=(32+v*.53-red)*water;
    grn+=(58+v*.82-grn)*water;
    blue+=(76+v*.95-blue)*water;
    red+=(56+v*.82-red)*snow;
    grn+=(65+v*.79-grn)*snow;
    blue+=(73+v*.78-blue)*snow;
    px[j]=red;px[j+1]=grn;px[j+2]=blue;
    forest[i]=255*wood;
  }
  // Scale the entire square with bilinear interpolation. Sampling beyond
  // a crop on a larger scratch canvas makes a visible line between tiles.
  gnd.putImageData(photo,0,0);
  c.drawImage(mini,0,0,w,w);
  const result=c.getImageData(0,0,w,w),out=result.data;
  for(let i=0;i<w*w;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)|0;
    grain[i]=(seed>>>27)-16;grain[i+1]=(seed<<7>>>27)-16;
    grain[i+2]=(seed<<14>>>27)-16;grain[i+3]=(seed<<21>>>27)-16;
  }
  // Set the long axis of each stroke across the luminance gradient,
  // except in the darkest greens where vertical marks suggest conifers.
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x;
    if(grain[4*i]<1)continue;
    const sx=2*x+(grain[4*i+1]&1),sy=2*y+(grain[4*i+2]&1);
    const j=sy*w+sx;
    const s=4*i;
    const tint=grain[j]*.92;
    const red=px[s]+tint,green=px[s+1]+tint,blue=px[s+2]+tint;
    const dx=lum[i+(x<n-1?1:0)]-lum[i-(x>0?1:0)];
    const dy=lum[i+(y<n-1?n:0)]-lum[i-(y>0?n:0)];
    const ax=Math.abs(dx),ay=Math.abs(dy);
    const pine=forest[i]>180&&worldSize<2400;
    const step=pine||ax>ay*2?w:ay>ax*2?1:dx*dy>0?w-1:w+1;
    const across=step===1?w:1;
    const radius=(pine?2:1)+(grain[4*i+3]&3);
    const clip=x<3||x>n-4||y<3||y>n-4;
    for(let t=-radius;t<=radius;t++){
      const a=j+t*step;
      if(clip){
        if(a<0||a+across>=w*w)continue;
        if(Math.abs((a%w)-sx)>radius||(a%w===w-1&&across===1))continue;
      }
      const light=pine?-4*t:0;
      const f=.79-.32*Math.abs(t)/radius;
      for(let p=a;p<=a+across;p+=across){
        const k=4*p,alpha=f+grain[p]*.015;
        const value=light+(pine?(p===a?8:-9):0);
        out[k]+=(red+value-out[k])*alpha;
        out[k+1]+=(green+value-out[k+1])*alpha;
        out[k+2]+=(blue+value-out[k+2])*alpha;
      }
    }
  }
  for(let i=0;i<w*w;i++){
    const value=grain[i]*.43,j=i*4;
    out[j]+=value;out[j+1]+=value;out[j+2]+=value;
  }
  c.putImageData(result,0,0);
  return canvas;
}

// Work in projected tiles to keep the marks stable across neighbouring
// views. Composite the whole layer before making it visible to the camera.
async function paintSheet(output,source,x,y,count,span,yieldFrames=false){
 const tile=yieldFrames?document.createElement('canvas'):new OffscreenCanvas(256,256);
 tile.width=tile.height=256;
 const g=tile.getContext('2d',{willReadFrequently:true});
 const c=output.getContext('2d'),size=output.width/count;
 for(let j=0;j<count;j++)for(let i=0;i<count;i++){
  g.drawImage(source,256*i,256*j,256,256,0,0,256,256);
  c.drawImage(paintSatellite(tile,span,((x+i)*7823)^((y+j)*2797)),size*i,size*j,size,size);
  if(yieldFrames)await new Promise(resolve=>setTimeout(resolve,0));
 }
}
