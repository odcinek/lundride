'use strict';
importScripts('wash.js');
onmessage=async({data:{key,photo,span,x,y,count}})=>{
 try{
  const size=count*(count<=4?512:320),out=new OffscreenCanvas(size,size);
  await paintSheet(out,photo,x,y,count,span);
  const painting=out.transferToImageBitmap();
  postMessage({key,painting},[painting]);
 }catch(_){postMessage({key})}
 finally{photo.close()}
};
