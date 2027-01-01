'use strict';
// evaluate() is the CPU reference API. visit() owns bounded, reusable
// surfaces. Its callback must consume the pixels before returning.
class Execution {
  constructor(){
    this.cache=new Map();this.versions=new Map();this.pool=[];
    this.metrics={evictions:0,reused:0,gpu:0,cpu:0,reads:0,hits:0};
  }
  evaluate(document,frame,targets=[document.output]) {
    const renderer=typeof module==='undefined'?Engine:require('./engine.js');
    const motion=typeof module==='undefined'?Motion:require('./motion.js');
    return renderer.render(motion.sample(document,frame),this.cache,targets);
  }
  clear(){
    this.cache.clear();this.versions.clear();this.pool.length=0;
    this.device?.dispose();this.device=null;
  }
  visit(doc,frame,targets,limits,accept,placement){
    const E=typeof module==='undefined'?Engine:require('./engine.js');
    const M=typeof module==='undefined'?Motion:require('./motion.js');
    const sampled=M.sample(doc,frame);
    if(placement){
      sampled.nodes=sampled.nodes.map(n=>n.type==='particle_emit'?
        {...n,atBirth:placement.offset,birthFrame:placement.frame}:n);
    }
    if(this.device===undefined&&typeof TextureGraph!=='undefined'){
      try{this.device=new TextureGraph();}
      catch(error){this.device=null;this.metrics.fallback=error.message;}
    }
    try{this.execute(E,sampled,targets,limits,accept);}
    catch(error){
      if(!this.device)throw error;
      // A lost context invalidates every GPU handle. Retry the whole frame
      // from source once. A fresh worker can enable the GPU again.
      this.clear();this.metrics.fallback=error.message;
      this.execute(E,sampled,targets,limits,accept);
    }
  }
  execute(E,doc,targets,limits,accept){
    const {width:w,height:h}=doc,size=w*h*4,cache=this.cache,stats=this.metrics;
    const device=this.device;
    if(device)device.resize(w,h);
    if(this.size!==size){this.pool=[];this.size=size;}
    const desired=new Set(targets),live=new Map(),needed=new Set(),uses=new Map();
    const order=E.plan(doc,targets);
    // Version tokens survive eviction. A cached downstream result can be
    // reused without recomputing missing ancestors.
    const drop=id=>{
      const entry=cache.get(id);
      cache.delete(id);
      if(!entry)return;
      const surface=entry.surface;
      if(surface.texture)device.release(surface);
      else if(!E.lighting.has(surface)&&surface.byteLength===size&&this.pool.length<2)this.pool.push(surface);
    };
    const present=new Set(doc.nodes.map(n=>n.id));
    for(const id of this.versions.keys())if(!present.has(id)){drop(id);this.versions.delete(id);}
    for(const n of order){
      if(n.cacheOutput===false)drop(n.id);
      const key=JSON.stringify([w,h,n.type,n.p,n.field,n.fieldClock,n.lampOffset,n.stageMirror,n.birthFrame,n.colorRamp,n.renderParams,n.keys,n.expressions,E.temporal(n)?doc.variables:null,!!n.bypass]);
      const deps=n.inputs.map(id=>this.versions.get(id).version);
      const old=this.versions.get(n.id);
      if(!old||old.key!==key||old.image!==n.rgba||deps.length!==old.deps.length||deps.some((v,i)=>v!==old.deps[i])){
        drop(n.id);
        this.versions.set(n.id,{key,image:n.rgba,deps,version:Symbol()});
      }
    }
    const requireNode=id=>{
      if(needed.has(id))return;
      needed.add(id);
      if(cache.has(id))return;
      const n=order.find(v=>v.id===id);
      for(const src of n.inputs){uses.set(src,(uses.get(src)||0)+1);requireNode(src);}
    };
    targets.forEach(requireNode);
    const trim=(reserve=0)=>{
      for(const [id,entry] of cache){
        if(this.cached+reserve<=limits.cache)break;
        if(live.has(id)||needed.has(id))continue;
        drop(id);stats.evictions++;
      }
    };
    const read=surface=>{
      if(!surface.texture)return surface;
      stats.reads++;return device.read(surface);
    };
    for(const n of order){
      const id=n.id;
      if(!needed.delete(id))continue;
      let entry=cache.get(id);
      if(entry){
        cache.delete(id);stats.hits++;
      }else{
        trim(size);
        const inputs=n.inputs.map(src=>live.get(src));
        let surface;
        if(n.bypass&&inputs.length){
          surface=E.lighting.clone(read(inputs[0]));
        }else if(device&&!inputs.some(E.lighting.has)&&!n.colorRamp&&!n.renderParams&&device.supports(n)){
          surface=device.run(n,inputs);stats.gpu++;
        }else{
          const spare=this.pool.pop();
          if(spare)stats.reused++;
          surface=E.temporal(n)?E.history(doc,n,read(inputs[0]),spare):E.process(n,w,h,readIf(inputs[0]),readIf(inputs[1]),spare,inputs.slice(2).map(read));
          stats.cpu++;
        }
        entry={surface,version:this.versions.get(id).version};
        for(const src of n.inputs){
          uses.set(src,uses.get(src)-1);
          if(!uses.get(src))live.delete(src);
        }
      }
      cache.set(id,entry);
      if(uses.get(id))live.set(id,entry.surface);
      if(desired.has(id))accept(id,entry.version,()=>read(entry.surface));
      if(n.cacheOutput===false&&!uses.get(id))drop(id);
      trim();
    }
    function readIf(input){return input?read(input):undefined;}
    while(this.pool.length&&this.cached+this.pool.length*size>limits.cache)this.pool.pop();
    device?.trim(Math.max(0,limits.cache-this.cached-this.pool.length*size));
    stats.pooled=this.pool.length*size+(device?.pooled||0);
    stats.textureReuses=device?.reused||0;
    stats.evaluated=order.length;
  }
  get cached(){
    const lights=typeof module==="undefined"?Lighting:require("./lighting");
    let bytes=0;
    for(const {surface} of this.cache.values())bytes+=lights.bytes(surface);
    return bytes;
  }
}
if(typeof module!=='undefined')module.exports=Execution;
