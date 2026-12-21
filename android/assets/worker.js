'use strict';
importScripts('resources.js','motion.js','effects.js','registry.js','engine.js','gpu.js','execution.js','pipeline.js');
const frames=new Pipeline.Frames();
self.onmessage=async({data})=>{
  try{
    if(data.kind){
      if(data.kind!=='gif'&&typeof OffscreenCanvas==='undefined')return postMessage({fallback:true});
      const encoded=await Pipeline.output(data,(frame,total)=>postMessage({frame,total}),()=>false);
      postMessage({encoded});
    }else{
      const result=frames.render(data);
      postMessage(result,result.updates.map(tile=>tile.pixels.buffer));
    }
  }catch(err){postMessage({error:err.message,serial:data.serial});}
};
