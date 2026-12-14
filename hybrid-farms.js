// Keep every roof on its source plan. Simplify modern finishes into families
// of limewash, red timber, faded clay and dull zinc like the painted yards.
function paintedBuildings(rows){
  const timber=['#99403f','#ac4746','#a44b4b','#b4544c','#923737'];
  const tiles=['#bc927e','#aa705d','#cb9684','#dba197','#987368','#81736d','#b79b75'];
  const zinc=['#8b9299','#a1a1a4','#9a9998','#858c91'];
  return realBuildings(rows).map(o=>{
    const r=rng(o.seed+753),s=o.style;
    const house=o.kind==='house'||o.kind==='cottage';
    if(house){
      // Two houses on the evening leg of the loop. Like the farm at
      // Lund, they keep their own hours even if you take a different road.
      if(o.x===913.2&&o.y===970.3)s.bedtime=21+42/60;
      if(o.x===863&&o.y===1068.6)s.bedtime=21+56/60;
      const white=o.kind==='house'||s.white;
      s.paint=white?pick(r,['#fffcf2','#fdfcf8','#fbf8ec']):pick(r,timber);
      s.roof=r()<.13?pick(r,zinc):pick(r,tiles);
      s.shade=white?'#849ba7':'#49222a';
    }else{
      s.roof=pick(r,s.metal?zinc:tiles);
      s.paint=pick(r,timber);s.shade='#431f29';
    }
    // Lift the pitched roof slightly to read against the long fields.
    s.rise*=house?1.1:1.05;
    return o;
  });
}
function brushedYard(sc,rings,n){
  const {shape,bounds}=localShape(rings),[x,y,u,v]=bounds;
  const r=rng(n*3259+755);
  const grass=pick(r,['#526732','#546730','#475a2b','#526337']);
  sc.land.push({bounds,draw(c){
    const wash=c.createLinearGradient(x,y,u,v);
    wash.addColorStop(0,'#314628');wash.addColorStop(.52,grass);wash.addColorStop(1,'#37492a');
    c.fillStyle=wash;c.fill(shape,'evenodd');
    c.save();c.clip(shape,'evenodd');
    c.globalCompositeOperation='overlay';c.globalAlpha=.55;
    c.drawImage(paper[0],x,y,u-x,v-y);c.restore();
  }});
}
