'use strict';
// Only Android knows the app's memory class. Browser and test runs use
// a conservative fallback. The same budget is sent to both workers.
const Resources=(()=>{
  const MiB=1024*1024;
  function calculate(heap=192,low=false){
    const memory=Number.isFinite(heap)?heap:192;
    const tier=low||memory<160?0:memory<256?1:2;
    const budget=[24,40,64][tier]*MiB;
    return Object.freeze({heap:memory,low,tier,budget,cache:budget/2,
      edge:[512,768,1024][tier],nodes:[32,56,64][tier],
      history:[6,10,16][tier]*MiB,assets:[6,10,16][tier]*MiB,
      sheetPixels:[3000000,5000000,8000000][tier],gifPixels:[32,64,120][tier]*MiB,
      previewEdge:[192,288,384][tier]});
  }
  let profile=calculate();
  if(typeof AndroidFiles!=='undefined'&&AndroidFiles.memoryClass){
    const heap=AndroidFiles.memoryClass();
    profile=calculate(Math.abs(heap),heap<0);
  }
  // Estimate simultaneous inputs, output and temporary working surfaces.
  // A long chain needs fewer buffers than the same number of parallel branches.
  function liveCount(order){
    const refs=new Map();
    for(const n of order)for(const id of n.inputs)refs.set(id,(refs.get(id)||0)+1);
    // A deferred light surface keeps a preview plus two independent planes.
    const weights=new Map();
    let live=0,peak=0;
    for(const n of order){
      const lit=['particle_paint','radial_light','segment_light','ring_light','light_pass','light_mask','path_light'].includes(n.type)||
        (['math_field','field_filter'].includes(n.type)&&/\bemitPower\s*=/.test(n.field))||
        (n.bypass||['transform','tile','wave','sheet','offset','mosaic','mirror','blend','mask'].includes(n.type))
          &&n.inputs.some(id=>weights.get(id)===3);
      const weight=lit?3:1;
      weights.set(n.id,weight);
      live+=weight;
      peak=Math.max(peak,live+(['blur','blobify','high_pass','deblur','bloom','glow','blur_contrast'].includes(n.type)?6:['gaussian','3d_particle','bevel','sdf','region_fill','blur_simple','erode','dilate'].includes(n.type)?1:0));
      for(const id of n.inputs){
        refs.set(id,refs.get(id)-1);
        if(!refs.get(id))live-=weights.get(id);
      }
      if(!refs.get(n.id))live-=weight;
    }
    return peak;
  }
  return {calculate,profile,liveCount,MiB};
})();
if(typeof module!=='undefined')module.exports=Resources;
