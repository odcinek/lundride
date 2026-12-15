// Use the same drawing code and artwork as Compare. Only transfer complete
// paintings. The camera, bicycle, controls and simulation stay on the page.
'use strict';
importScripts('lanes.js','daylight.js?v=32','seasons.js?v=34','paint.js?v=36','world.js?v=37','houses.js?v=32',
 'homesteads.js?v=29','lund.js?v=34','routes.js','buildings.js','valley.js',
 'hybrid-data.js','hybrid-fields.js?v=34','hybrid-farms.js?v=29','illustration.js?v=37');

let sheet;
self.onmessage=async({data:{frame,init}})=>{
 try{
  if(init){
   worldSeed=HYBRID;
   maxRaster=init.maxRaster;
   hybridTrees=init.trees;
   await loadPaint();
  }
  const {w,h,mx,my,x,y,s,light}=frame;
  const width=w+2*mx,height=h+2*my;
  fitRaster(width,height,s);
  if(!sheet||sheet.width!==width||sheet.height!==height)sheet=surface(width,height);
  frame.leaves=drawCountry(sheet.getContext('2d',{alpha:false}),width,height,x,y,s,light);
  const image=sheet.transferToImageBitmap();
  self.postMessage({frame,image},[image]);
 }catch(error){
  self.postMessage({error:String(error)});
 }
};
