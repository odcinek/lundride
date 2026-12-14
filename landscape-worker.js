// Use the same drawing code and artwork as Compare. Only transfer complete
// paintings. The camera, bicycle, controls and simulation stay on the page.
'use strict';
importScripts('lanes.js','daylight.js','paint.js','world.js?v=29','houses.js?v=29',
 'homesteads.js?v=29','lund.js','routes.js','buildings.js','valley.js',
 'hybrid-data.js','hybrid-fields.js','hybrid-farms.js?v=29','illustration.js');

let sheet;
self.onmessage=async({data:{frame,init}})=>{
 try{
  if(init){
   worldSeed=HYBRID;
   raster=init.raster;
   hybridTrees=init.trees;
   await loadPaint();
  }
  const {w,h,mx,my,x,y,s,hour}=frame;
  const width=w+2*mx,height=h+2*my;
  if(!sheet||sheet.width!==width||sheet.height!==height)sheet=surface(width,height);
  drawCountry(sheet.getContext('2d',{alpha:false}),width,height,x,y,s,lightAt(hour));
  const image=sheet.transferToImageBitmap();
  self.postMessage({frame,image},[image]);
 }catch(error){
  self.postMessage({error:String(error)});
 }
};
