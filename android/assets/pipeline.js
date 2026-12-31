'use strict';
// Protocol shared by the worker and the compatibility path. Desktop metadata
// is never evaluated and unchanged embedded images stay in the worker.
const Pipeline=(()=>{
  const limits=typeof module==='undefined'?Resources.profile:require('./resources.js').profile;
  function pack(doc,known=new Map()){
    const {desktop,nodes,...props}=doc;
    const images=new Map();
    const stripped=nodes.map(node=>{
      if(node.type!=='image')return node;
      images.set(node.id,node.rgba);
      if(known.get(node.id)!==node.rgba)return node;
      const {rgba,...rest}=node;
      return rest;
    });
    return {doc:{...props,nodes:stripped},images};
  }
  function tile(pixels,w,h,full){
    const ratio=full?1:Math.min(1,144/w,88/h);
    const width=Math.max(1,Math.round(w*ratio)),height=Math.max(1,Math.round(h*ratio));
    // Never transfer a cached surface itself. The CPU cache owns its buffers.
    if(ratio===1)return {width,height,pixels:pixels.slice()};
    const small=new Uint8ClampedArray(width*height*4);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const from=(Math.floor((y+.5)*h/height)*w+Math.floor((x+.5)*w/width))*4;
      const to=(y*width+x)*4;
      for(let c=0;c<4;c++)small[to+c]=pixels[from+c];
    }
    return {width,height,pixels:small};
  }
  // Only interaction frames are resampled. Keep percentages unchanged,
  // scale distances in pixels and sample the animation before scaling.
  function reduced(doc,frame,edge,images){
    const ratio=edge/Math.max(doc.width,doc.height);
    // Pixel indices and arbitrary field equations must see the original
    // coordinate system. Scaling individual controls would change the math.
    if(ratio>=1||doc.nodes.some(n=>['pixel_stamp','cut_hull','path_light','facet_map','particle_emit','radial_light','segment_light','ring_light','math_field','field_filter','pixel_shape','pixel_line'].includes(n.type)))return doc;
    const motion=typeof module==='undefined'?Motion:require('./motion.js');
    const engine=typeof module==='undefined'?Engine:require('./engine.js');
    const width=Math.max(1,Math.round(doc.width*ratio)),height=Math.max(1,Math.round(doc.height*ratio));
    const spatial={checker:['size'],stripes:['size','dx','dy'],mosaic:['size'],particles:['size'],
      iso_material:['depth','base'],path_stroke:['width'],path_cloud:['size'],strands:['length'],smear:['size'],
      outline:['width'],offset:['dx','dy'],wave:['period','strength'],blur:['radius']};
    const nodes=motion.sample(doc,frame).nodes.map(node=>{
      const {keys,expressions,...n}=node;
      n.p={...n.p};
      for(const key of spatial[n.type]||[]){
        const value=Math.round(n.p[key]*ratio);
        n.p[key]=Math.max(engine.types[n.type].params[key].min,value);
      }
      // The radial offset is in source texels. A smaller playback surface
      // needs the same relative separation, including fractional strengths.
      if(n.type==='chromatic_aberration'&&n.renderParams?.radial){
        n.renderParams={...n.renderParams,previewScale:[width/doc.width,height/doc.height]};
      }else if(n.type==='chromatic_aberration'){
        for(const k of ['dx','dy'])n.p[k]=Math.round(n.p[k]*ratio);
      }
      if(n.type==='image'){
        const old=images.get(n.id);
        if(old?.src===n.rgba&&old.width===width&&old.height===height)n.rgba=old.small;
        else{
          const src=engine.bytes(n.rgba),small=new Uint8ClampedArray(width*height*4);
          for(let y=0;y<height;y++)for(let x=0;x<width;x++){
            const j=(Math.floor((y+.5)*doc.height/height)*doc.width+Math.floor((x+.5)*doc.width/width))*4;
            small.set(src.subarray(j,j+4),(y*width+x)*4);
          }
          images.set(n.id,{src:n.rgba,small,width,height});
          n.rgba=small;
        }
      }
      return n;
    });
    return {...doc,width,height,nodes};
  }
  class Frames {
    constructor(){
      const Runner=typeof module==='undefined'?Execution:require('./execution.js');
      this.runner=new Runner();
      this.previous=new Map();
      this.images=new Map();this.small=new Map();
    }
    render({doc,frame,selected,playing,serial,profile=limits,visible,edge}){
      const start=performance.now();
      const images=new Map();
      for(const n of doc.nodes)if(n.type==='image'){
        n.rgba??=this.images.get(n.id);
        if(!n.rgba)throw Error('Missing embedded image');
        images.set(n.id,n.rgba);
      }
      this.images=images;
      for(const [id,cached] of this.small)if(images.get(id)!==cached.src)this.small.delete(id);
      const original=doc;
      if(edge)doc=reduced(doc,frame,edge,this.small);
      const ids=doc.nodes.map(n=>n.id);
      // During playback the UI requests the visible strip. Avoid
      // rendering all intermediate stages on every animation tick.
      const cards=visible??(playing?[]:ids);
      const targets=[...new Set([doc.output,selected,...cards])].filter(id=>ids.includes(id));
      const updates=[];
      const retain=playing||edge?ids:targets;
      this.runner.visit(doc,frame,targets,profile,(id,version,read)=>{
        const full=id===doc.output||id===selected;
        const last=this.previous.get(id);
        if(last?.version===version&&last.full===full)return;
        this.previous.set(id,{version,full});
        updates.push({id,...tile(read(),doc.width,doc.height,full)});
      });
      for(const id of this.previous.keys())if(!retain.includes(id))this.previous.delete(id);
      const metrics={...this.runner.metrics,width:doc.width,height:doc.height,reduced:doc!==original};
      const backend=this.runner.device?'WebGL 2':'CPU';
      return {serial,ids:retain,updates,metrics,bytes:this.runner.cached,backend,ms:performance.now()-start};
    }
  }
  function base64(bytes){
    let binary='';
    for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(binary);
  }
  return {pack,Frames,base64};
})();
if(typeof module!=='undefined')module.exports=Pipeline;
