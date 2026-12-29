'use strict';
// Measurements stay on the device. Return numeric evidence and frame IDs only.
const FrameChecks=(()=>{
  const Runner=typeof module==='undefined'?Execution:require('./execution');
  const E=typeof module==='undefined'?Engine:require('./engine');
  const round=n=>Math.round(n*1e6)/1e6;
  function endpoint(d,frame,id=d.output){
    if(!Number.isInteger(frame)||frame<0||frame>=(d.frames||24))
      throw Error('Frame must be 0–'+((d.frames||24)-1));
    if(!d.nodes.some(n=>n.id===id))throw Error('Unknown node ID '+id+'. Read the current graph for IDs.');
    return {frame,node_id:id};
  }
  function pair(d,a){
    const f=a.frame_a??a.frame??a.frames?.[0]??0;
    const g=a.frame_b??a.frames?.[1]??(a.node_a!==undefined||a.node_b!==undefined?f:(d.frames||24)-1);
    return [endpoint(d,f,a.node_a??a.node_id),endpoint(d,g,a.node_b??a.node_id)];
  }
  function difference(a,b,width,height){
    const count=width*height;
    if(a.length!==count*4||b.length!==a.length)throw Error('Frame sizes differ');
    let changed=0,peak=0,sum=0,left=width,right=-1,top=height,bottom=-1;
    for(let i=0;i<a.length;i+=4){
      const aa=a[i+3],ba=b[i+3];
      if(aa===ba&&(!aa||a[i]===b[i]&&a[i+1]===b[i+1]&&a[i+2]===b[i+2]))continue;
      changed++;
      const x=(i/4)%width,y=Math.floor(i/4/width);
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
      // Compare premultiplied RGB and alpha. Unseen RGB at zero alpha is immaterial.
      const deltas=Math.abs(aa-ba)*255;
      sum+=deltas;peak=Math.max(peak,deltas);
      for(let k=i;k<i+3;k++){
        const c=Math.abs(a[k]*aa-b[k]*ba);
        sum+=c;peak=Math.max(peak,c);
      }
    }
    return {changed_pixels:changed,changed_percent:round(100*changed/count),
      mean_abs_rgba:round(sum/(count*4*255)),max_channel_delta:round(peak/255),
      bounds_xywh:changed?[left,top,right-left+1,bottom-top+1]:null};
  }
  function measure(d,name,args,progress=()=>{}){
    const runner=new Runner(),{width,height}=d;
    function read(e){
      let pixels;
      runner.visit(d,e.frame,[e.node_id],E.limits,(_,version,get)=>{pixels=get().slice();});
      if(!pixels)throw Error('No rendered output at frame '+e.frame);
      progress(e);
      return pixels;
    }
    const metadata={width,height,metric:'Full resolution, premultiplied RGBA, mean absolute difference 0–255'};
    try{
      if(name==='compare_frames'){
        const [a,b]=pair(d,args);
        return {...metadata,a,b,...difference(read(a),read(b),width,height)};
      }
      const last=(d.frames||24)-1,base=endpoint(d,0,args.node_id);
      if(!last)throw Error('A loop comparison needs at least two frames.');
      const first=read(base),steps=[];
      let prior=first;
      for(let frame=1;frame<=last;frame++){
        const pixels=read({...base,frame});
        const diff=difference(prior,pixels,width,height);
        steps.push({from:frame-1,to:frame,mean:diff.mean_abs_rgba,pixels:diff.changed_pixels});
        prior=pixels;
      }
      const seam={from:last,to:0,...difference(prior,first,width,height)};
      const sorted=steps.map(s=>s.mean).sort((a,b)=>a-b);
      const mid=Math.floor(sorted.length/2),median=round((sorted[mid]+sorted[sorted.length-1-mid])/2);
      const largest=steps.reduce((a,b)=>a.mean>=b.mean?a:b);
      const signal=largest.pixels===0&&!seam.changed_pixels?'static':
        !seam.changed_pixels?'identical endpoints; check for a held frame':
        last<2?'too few transitions for a trend':
        seam.mean_abs_rgba>largest.mean?'wrap is the largest transition':
        'wrap is within the observed transition range';
      return {...metadata,frames:last+1,node_id:base.node_id,playback_loop:d.loop!==false,
        seam,median_internal_mean:median,seam_to_median:median?round(seam.mean_abs_rgba/median):null,
        first_transition:steps[0],last_transition:steps.at(-1),largest_internal:largest,
        adjacent_means:steps.map(s=>s.mean),signal,
        guidance:'Compare wrap against neighboring motion. Matching endpoints are not required. These magnitudes alone cannot establish direction or perceptual smoothness.'};
    }finally{runner.clear();}
  }
  return {measure,difference,endpoint,pair};
})();
if(typeof module!=='undefined')module.exports=FrameChecks;
