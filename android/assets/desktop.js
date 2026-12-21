'use strict';
// Read the same offset and zlib payload as scripts/load_function/readProjectFileContent.
const Desktop=(()=>{
  const E=typeof module==='undefined'?Engine:require('./engine.js');
  const mappings={
    node_solid:['flat',{color:[1,'color']}],
    node_checker:['checker',{a:[4,'color'],b:[5,'color']}],
    node_noise:['noise',{seed:[1]}],
    node_blend:['blend',{opacity:[3,'unit']}],
    node_invert:['invert',{mix:[2,'unit']}],
    node_posterize:['poster',{levels:[3],mix:[13,'unit']}],
    node_outline:['outline',{width:[1],color:[2,'color']}],
    node_greyscale:['gray',{}],node_mirror:['mirror',{}],
    node_dither:['dither',{}],node_blur_box:['blur',{}],
    node_color_adjust:['adjust',{}]
  };
  async function read(bytes) {
    if(bytes.length>4000000)throw Error('File exceeds 4 MB');
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const offset=bytes.length>=8&&view.getUint32(0)===0x50584358?view.getUint32(4,true):0;
    if(offset>=bytes.length)throw Error('Invalid PXC header');
    let body=bytes.subarray(offset);
    if(body[0]===120) {
      const reader=new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
      const chunks=[];let size=0;
      while(true) {
        const {done,value}=await reader.read();
        if(done)break;
        size+=value.length;
        if(size>4000000){await reader.cancel();throw Error('Expanded project exceeds 4 MB');}
        chunks.push(value);
      }
      body=new Uint8Array(await new Blob(chunks).arrayBuffer());
    }
    return JSON.parse(new TextDecoder().decode(body).replace(/\0+$/,''));
  }
  const color=v=>'#'+[0,8,16].map(shift=>((v>>>shift)&255).toString(16).padStart(2,'0')).join('');
  function convert(data) {
    if(!Array.isArray(data?.nodes)||!data.attributes||!data.nodes.length)throw Error('Not a desktop project');
    const dims=data.attributes.surface_dimension||[32,32];
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,Math.round(v)));
    const d=E.blank(clamp(dims[0],1,512),clamp(dims[1],1,512));
    d.title='Imported project';
    d.frames=clamp(data.animator?.frames_total||24,1,120);
    d.fps=clamp(data.animator?.framerate||12,1,30);
    d.nodes=[];
    d.desktop=data;
    const skipped=[], ids=new Map(), pending=[];
    for(const [idx,src] of data.nodes.entries()) {
      const key=String(src.type).toLowerCase();
      if(!Object.hasOwn(mappings,key)||!Array.isArray(src.inputs)){
        skipped.push(String(src.type));continue;
      }
      const [type,fields]=mappings[key];
      const n=E.node(idx+1,type);
      n.desktopIndex=idx;
      for(const [name,[i,kind]] of Object.entries(fields)) {
        const v=src.inputs[i]?.r?.d;
        if(!Number.isFinite(v))continue;
        const param=E.types[type].params[name];
        n.p[name]=kind==='color'?color(v):clamp(kind==='unit'?v*100:v,param.min,param.max);
      }
      pending.push({n,src});
    }
    const limit=Math.min(E.maxNodes,pending.length);
    while(pending.length&&d.nodes.length<limit) {
      const before=d.nodes.length;
      for(let i=0;i<pending.length&&d.nodes.length<limit;) {
        const {n,src}=pending[i];
        const inputs=E.types[n.type].inputs.map((_,port)=>ids.get(src.inputs[port]?.from_node));
        if(inputs.some(id=>!id)){i++;continue;}
        n.inputs=inputs;d.nodes.push(n);ids.set(src.id,n.id);pending.splice(i,1);
      }
      if(before===d.nodes.length)break;
    }
    for(const {src} of pending)skipped.push(String(src.type));
    const count=d.nodes.length;
    if(!count)d.nodes.push(E.node(1,'flat'));
    d.output=ids.get(data.previewNode)||d.nodes[d.nodes.length-1].id;
    return {doc:E.validate(d),skipped,count};
  }
  // Export an uncompressed JSON copy as accepted by readProjectFileContent.
  // Patch only static inputs of original nodes. Preserve every other desktop field.
  function patch(d) {
    const data=JSON.parse(JSON.stringify(d.desktop));
    const orig=convert(data).doc;
    let changes=0;
    for(const n of d.nodes) {
      if(!Number.isInteger(n.desktopIndex))continue;
      const src=data.nodes[n.desktopIndex];
      const base=orig.nodes.find(v=>v.desktopIndex===n.desktopIndex);
      if(!base||base.type!==n.type)continue;
      const fields=mappings[String(src.type).toLowerCase()][1];
      for(const [name,[i,kind]] of Object.entries(fields)) {
        const input=src.inputs[i],v=n.p[name];
        if(!Number.isFinite(input?.r?.d)||input.from_node!=null||input.anim||input.global_use||
          n.keys?.some(k=>k.key===name)||n.expressions?.[name]||v===base.p[name])continue;
        input.r.d=kind==='color'?((input.r.d&0xff000000)|parseInt(v.slice(5,7)+v.slice(3,5)+v.slice(1,3),16))>>>0:
          kind==='unit'?v/100:v;
        changes++;
      }
    }
    return {data,changes};
  }
  return {read,convert,patch,mappings};
})();
if(typeof module!=='undefined')module.exports=Desktop;
