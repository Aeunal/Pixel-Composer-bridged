'use strict';
importScripts('resources.js','lighting.js','fields.js','particle.js','motion.js','effects.js','fluid.js','volume.js','kernels.js','registry.js','raster.js','fidelity.js','spatial.js','engine.js','gpu.js','execution.js','streams.js','pipeline.js','frames.js');
const frames=new Pipeline.Frames();
let acknowledge;
self.onmessage=async({data})=>{
  try{
    if(data.ack){acknowledge?.();acknowledge=null;return;}
    if(data.measure){
      const result=FrameChecks.measure(data.doc,data.measure,data.args,point=>postMessage({point}));
      postMessage({result});
    }else if(data.kind){
      if(data.kind!=='gif'&&typeof OffscreenCanvas==='undefined'&&typeof CompressionStream==='undefined')
        return postMessage({fallback:true});
      await Streams.render(data,(frame,total)=>postMessage({frame,total}),()=>false,
        chunk=>new Promise(resolve=>{
          acknowledge=resolve;
          postMessage({chunk},[chunk.buffer]);
        }));
      postMessage({complete:true});
    }else{
      const result=frames.render(data);
      postMessage(result,result.updates.map(tile=>tile.pixels.buffer));
    }
  }catch(err){postMessage({error:err.message,serial:data.serial});}
};
