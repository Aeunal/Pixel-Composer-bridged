'use strict';
// Protocol shared by the worker and the compatibility path. Desktop metadata
// is never evaluated and unchanged embedded images stay in the worker.
const Pipeline=(()=>{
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
  class Frames {
    constructor(){
      const Runner=typeof module==='undefined'?Execution:require('./execution.js');
      this.runner=new Runner();
      this.previous=new Map();
      this.images=new Map();
    }
    render({doc,frame,selected,playing,serial}){
      const start=performance.now();
      const images=new Map();
      for(const n of doc.nodes)if(n.type==='image'){
        n.rgba??=this.images.get(n.id);
        if(!n.rgba)throw Error('Missing embedded image');
        images.set(n.id,n.rgba);
      }
      this.images=images;
      const ids=doc.nodes.map(n=>n.id);
      const targets=playing?[doc.output,selected]:ids;
      const results=this.runner.evaluate(doc,frame,targets);
      const updates=[];
      for(const [id,surface] of results){
        const full=id===doc.output||id===selected;
        const version=this.runner.cache.get(id).version;
        const last=this.previous.get(id);
        if(last?.version===version&&last.full===full)continue;
        this.previous.set(id,{version,full});
        updates.push({id,...tile(surface,doc.width,doc.height,full)});
      }
      for(const id of this.previous.keys())if(!ids.includes(id))this.previous.delete(id);
      const buffers=new Set([...this.runner.cache.values()].map(entry=>entry.surface));
      const bytes=[...buffers].reduce((sum,b)=>sum+b.byteLength,0);
      const backend=typeof Effects==='undefined'?'CPU':Effects.backend();
      return {serial,ids,updates,bytes,backend,ms:performance.now()-start};
    }
  }
  function base64(bytes){
    let binary='';
    for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(binary);
  }
  async function output({doc,kind,frame},progress,cancelled){
    const w=doc.width,h=doc.height,count=kind==='still'?1:doc.frames||24;
    if(w*h*count>3000000)throw Error('Sequence limit is 3 million pixels');
    const columns=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/columns);
    const gif=kind==='gif'?Motion.gif(w,h,doc.fps||12):null;
    const runner=new Execution();
    let canvas,ctx;
    if(!gif){
      canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(columns*w,rows*h):document.createElement('canvas');
      canvas.width=columns*w;canvas.height=rows*h;
      ctx=canvas.getContext('2d');
    }
    for(let i=0;i<count;i++){
      if(cancelled())return;
      progress(i+1,count);
      const pixels=runner.evaluate(doc,kind==='still'?frame:i).get(doc.output);
      if(gif)gif.add(pixels);
      else ctx.putImageData(new ImageData(pixels,w,h),(i%columns)*w,Math.floor(i/columns)*h);
      if(typeof document!=='undefined')await new Promise(resolve=>setTimeout(resolve,0));
    }
    if(cancelled())return;
    if(gif)return base64(gif.finish());
    if(!canvas.convertToBlob)return canvas.toDataURL('image/png').split(',')[1];
    const blob=await canvas.convertToBlob({type:'image/png'});
    return base64(new Uint8Array(await blob.arrayBuffer()));
  }
  return {pack,Frames,output,base64};
})();
if(typeof module!=='undefined')module.exports=Pipeline;
