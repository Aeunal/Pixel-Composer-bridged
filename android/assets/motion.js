'use strict';
const Motion=(()=>{
  function validate(d,types) {
    const integer=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
    if (!integer(d.frames??24,1,120)||!integer(d.fps??12,1,30)) throw Error('Invalid timeline');
    for(const n of d.nodes) {
      if(n.keys===undefined)continue;
      if(!Array.isArray(n.keys)||n.keys.length>1000) throw Error('Invalid keyframes');
      for(const k of n.keys) {
        const p=types[n.type].params[k.key];
        if(typeof k.key!=='string'||!p||!integer(k.frame,0,119)||!integer(k.value,p.min,p.max))
          throw Error('Invalid parameter key');
      }
    }
  }
  function sample(d,f) {
    return {...d,nodes:d.nodes.map(n=>{
      if(!n.keys?.length)return n;
      const p={...n.p};
      for(const key of new Set(n.keys.map(k=>k.key))) {
        const keys=n.keys.filter(k=>k.key===key).sort((a,b)=>a.frame-b.frame);
        const b=keys.find(k=>k.frame>=f)||keys[keys.length-1];
        const a=keys.filter(k=>k.frame<=f).pop()||keys[0];
        const t=a.frame===b.frame||a.hold?0:(f-a.frame)/(b.frame-a.frame);
        p[key]=Math.round(a.value+(b.value-a.value)*t);
      }
      return {...n,p};
    })};
  }
  // Per-frame indexed palettes preserve exact colors for small pixel-art palettes.
  function gif(w,h,fps) {
    const out=[];
    const word=v=>out.push(v&255,v>>8);
    const text=s=>{for(const c of s) out.push(c.charCodeAt(0));};
    text('GIF89a');word(w);word(h);out.push(0xf0,0,0,0,0,0,255,255,255);
    out.push(33,255,11);text('NETSCAPE2.0');out.push(3,1,0,0,0);
    function add(buf) {
      const palette=new Map();
      const pixels=new Uint8Array(w*h);
      for(let i=0;i<pixels.length;i++) {
        const j=i*4;
        if(buf[j+3]<128) continue;
        const color=(buf[j]<<16)|(buf[j+1]<<8)|buf[j+2];
        if(!palette.has(color)) palette.set(color,palette.size+1);
        if(palette.size>255)break;
        pixels[i]=palette.get(color);
      }
      out.push(33,249,4,9);word(Math.round(100/fps));out.push(0,0);
      out.push(44);word(0);word(0);word(w);word(h);out.push(135,0,0,0);
      if(palette.size<=255) {
        for(const c of palette.keys())out.push(c>>16,(c>>8)&255,c&255);
        for(let i=palette.size;i<255;i++)out.push(0,0,0);
      } else {
        for(let i=0;i<255;i++)out.push(Math.round((i>>5)*255/7),Math.round(((i>>2)&7)*255/7),(i&3)*85);
        for(let i=0;i<pixels.length;i++) {
          const j=i*4;
          pixels[i]=buf[j+3]<128?0:1+Math.min(254,(buf[j]&224)|((buf[j+1]>>3)&28)|(buf[j+2]>>6));
        }
      }
      // Bounded 9-bit LZW stream. Reset before the dictionary reaches 512 entries.
      out.push(8);
      let bits=0,acc=0,block=[];
      function code(v) {
        acc|=v<<bits;bits+=9;
        while(bits>=8) {
          block.push(acc&255);acc>>=8;bits-=8;
          if(block.length===255){out.push(255,...block);block=[];}
        }
      }
      for(let i=0;i<pixels.length;i++){if(i%250===0)code(256);code(pixels[i]);}
      code(257);
      if(bits)block.push(acc);
      if(block.length)out.push(block.length,...block);
      out.push(0);
    }
    return {add,finish(){out.push(59);return Uint8Array.from(out);}};
  }
  return {sample,validate,gif};
})();
if(typeof module!=='undefined')module.exports=Motion;
