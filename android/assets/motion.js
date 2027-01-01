'use strict';
const Motion=(()=>{
  // Bounded arithmetic grammar. No evaluation of JavaScript or desktop scripts.
  const functions={sin:Math.sin,cos:Math.cos,abs:Math.abs,floor:Math.floor,round:Math.round};
  function evaluate(source,f,v,vars) {
    if(typeof source!=='string'||source.length>160)throw Error('Invalid expression');
    const parts=source.match(/[a-zA-Z_][a-zA-Z_0-9]*|[0-9]+(?:\.[0-9]+)?|[^\s]/g)||[];
    let i=0;
    const requireToken=t=>{if(parts[i++]!==t)throw Error('Expected '+t);};
    function atom() {
      const x=parts[i++];
      if(x==='-')return -atom();
      if(x==='('){const value=sum();requireToken(')');return value;}
      if(/^\d/.test(x))return Number(x);
      if(x==='frame')return f;
      if(x==='base')return v;
      if(x==='pi')return Math.PI;
      if(Object.hasOwn(functions,x)) {
        requireToken('(');const value=sum();requireToken(')');return functions[x](value);
      }
      if(!x||!Object.hasOwn(vars,x))throw Error('Unknown variable '+(x||''));
      const values=vars[x];
      return values[f%values.length];
    }
    function product(){
      let a=atom();
      while(['*','/','%'].includes(parts[i])) {
        const op=parts[i++],b=atom();
        a=op==='*'?a*b:op==='/'?a/b:a%b;
      }
      return a;
    }
    function sum(){
      let a=product();
      while(['+','-'].includes(parts[i])) {const op=parts[i++];a+=op==='+'?product():-product();}
      return a;
    }
    const value=sum();
    if(i!==parts.length||!Number.isFinite(value))throw Error('Invalid arithmetic');
    return value;
  }
  function checkVariables(d,types) {
    const vars=d.variables??{};
    if(typeof vars!=='object'||Array.isArray(vars)||Object.keys(vars).length>32)throw Error('Invalid variables');
    for(const [name,values] of Object.entries(vars)) {
      if(!/^[a-zA-Z][a-zA-Z0-9_]{0,23}$/.test(name)||['frame','base','pi'].includes(name)||
        Object.hasOwn(functions,name)||!Array.isArray(values)||!values.length||values.length>120||
        !values.every(Number.isFinite))throw Error('Invalid variable '+name);
    }
    const clock=d.effectClock;
    if(clock!==undefined&&(!clock||typeof clock.track!=='string'||!Object.hasOwn(vars,clock.track)||
      !Number.isInteger(clock.fps)||clock.fps<1||clock.fps>240||
      !Number.isInteger(clock.ticks)||clock.ticks<1||clock.ticks>3600||
      !vars[clock.track].every(t=>Number.isInteger(t)&&t>=0&&t<=clock.ticks)))
      throw Error('Invalid effect clock. Choose whole ticks within the source duration.');
    if(clock?.travel!==undefined&&(typeof clock.travel!=='string'||!Object.hasOwn(vars,clock.travel)||
      !vars[clock.travel].every(x=>Math.abs(x)<=4096)))throw Error('Invalid effect travel');
    for(const n of d.nodes) for(const [key,expr] of Object.entries(n.expressions||{})) {
      if(typeof types[n.type].params[key]?.value!=='number')throw Error('Expected numeric parameter');
      evaluate(expr,0,n.p[key],vars);
    }
  }

  // Inspectors, assistant validation, rendering and exports share these rules.
  function schema(p){
    const type=p.options?'choice':typeof p.value==='number'?'integer':'color';
    return {...p,type,default:p.value,keyable:type!=='choice',
      interpolation:type==='choice'?[]:['linear','hold','ease-in','ease-out','smooth']};
  }
  function validValue(p,value){
    if(!p)return false;
    if(p.options)return p.options.includes(value);
    return typeof p.value==='number'?Number.isInteger(value)&&value>=p.min&&value<=p.max:
      typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
  }
  function interpolation(k){return k.hold?'hold':k.interpolation||'linear';}
  function mixColor(a,b,t){
    return '#'+[1,3,5].map(i=>{
      const x=parseInt(a.slice(i,i+2),16),y=parseInt(b.slice(i,i+2),16);
      return Math.round(x+(y-x)*t).toString(16).padStart(2,'0');
    }).join('');
  }
  function validate(d,types) {
    if(d.loop!==undefined&&typeof d.loop!=='boolean')throw Error('Expected loop on or off');
    checkVariables(d,types);
    const integer=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
    if (!integer(d.frames??24,1,120)||!integer(d.fps??12,1,30)) throw Error('Invalid timeline');
    for(const n of d.nodes) {
      const tracks=n.renderParams?.tracks;
      if(tracks!==undefined){
        const spec=types[n.type].tracks;
        if(!spec||!tracks||typeof tracks!=='object')throw Error('Invalid desktop tracks');
        for(const [key,points] of Object.entries(tracks)){
          const width=Array.isArray(n.renderParams[key])?2:1;
          if(!Object.hasOwn(spec,key)||!Array.isArray(points)||!points.length||points.length>256||
            points.some((a,i)=>!Array.isArray(a)||a.length!==width+1||!a.every(Number.isFinite)||
              i&&a[0]<=points[i-1][0]))throw Error('Invalid desktop track');
        }
      }
      if(n.keys===undefined)continue;
      if(!Array.isArray(n.keys)||n.keys.length>1000) throw Error('Invalid keyframes');
      for(const k of n.keys) {
        const p=types[n.type].params[k.key];
        if(typeof k.key!=='string'||!Object.hasOwn(types[n.type].params,k.key)||p.options||
           !integer(k.frame,0,119)||!validValue(p,k.value)||
           k.interpolation!==undefined&&!schema(p).interpolation.includes(k.interpolation))
          throw Error('Invalid parameter key');
      }
    }
  }
  function sampleSettings(settings,f){
    const r={...settings};
    delete r.tracks;
    for(const [key,points] of Object.entries(settings.tracks)){
      let j=0;
      while(j<points.length-1&&points[j][0]<f)j++;
      const b=points[j],a=points[Math.max(0,j-1)];
      const t=a===b?0:Math.min(1,Math.max(0,(f-a[0])/(b[0]-a[0])));
      const at=i=>a[i]+t*(b[i]-a[i]);
      r[key]=b.length===3?[at(1),at(2)]:at(1);
    }
    return r;
  }
  function sample(d,f) {
    // Only time-based generators follow the optional source clock. Project
    // keyframes and variables continue to use the outer timeline.
    const clock=d.effectClock,track=clock&&d.variables[clock.track];
    const fieldClock=clock?[track[f%track.length],clock.ticks,clock.fps]:[f,d.frames||24,d.fps||12];
    let positionVars=d.variables||{},fraction=0;
    if(clock?.travel){
      // Round once around the same pivot for every part. Independent
      // rounding of the shaft and fletching disagrees at half-pixel ties.
      const xs=positionVars[clock.travel],x=xs[f%xs.length];
      const pivot=d.points?.find(p=>p.name==='Origin')?.x??0;
      const anchor=d.cueMirror?d.width-pivot-x:pivot+x;
      const cell=d.cueMirror?d.width-1-Math.floor(anchor-.5):Math.floor(anchor+.5);
      const offset=cell-pivot;
      positionVars={...positionVars,[clock.travel]:[fieldClock[0]===clock.ticks?-2048:offset]};
      fraction=x-offset;
    }
    return {...d,nodes:d.nodes.map(n=>{
      if(n.type==='pixel_stamp'||n.type==='cut_hull'||n.type==='path_light'||n.type==='facet_map'||n.type==='particle_emit'||n.type==='math_field'||n.type==='field_filter'||(['radial_light','segment_light','ring_light'].includes(n.type)&&n.p.pulse))n={...n,fieldClock};
      if(clock?.travel&&n.type==='pixel_stamp')n.fieldClock=[Math.floor(fieldClock[0]*30/clock.fps+1e-6),d.frames,d.fps];
      if(n.renderParams?.tracks)n={...n,renderParams:sampleSettings(n.renderParams,f)};
      if(!n.keys?.length&&!n.expressions)return n;
      const p={...n.p};
      for(const key of new Set((n.keys||[]).map(k=>k.key))) {
        const keys=n.keys.filter(k=>k.key===key).sort((a,b)=>a.frame-b.frame);
        const b=keys.find(k=>k.frame>=f)||keys[keys.length-1];
        const a=keys.filter(k=>k.frame<=f).pop()||keys[0];
        const mode=interpolation(a);
        let t=a.frame===b.frame||mode==='hold'?0:(f-a.frame)/(b.frame-a.frame);
        if(mode==='ease-in')t*=t;
        if(mode==='ease-out')t=1-(1-t)**2;
        if(mode==='smooth')t=t*t*(3-2*t);
        if(typeof a.value==='string'){
          p[key]=t===0?a.value:mixColor(a.value,b.value,t);continue;
        }
        const sampled=a.value+(b.value-a.value)*t;
        p[key]=Math.round(sampled);
        // Keep inspector values integral while rendering moving gradient
        // centers at the original subpixel coordinates.
        if(n.type==='gradient_stops'&&n.renderParams&&['x','y'].includes(key)&&!n.expressions?.[key]){
          n={...n,renderParams:{...n.renderParams,[key==='x'?'centerX':'centerY']:sampled}};
        }
      }
      for(const [key,expr] of Object.entries(n.expressions||{})) {
        const spec=(typeof module==='undefined'?Engine:require('./engine.js')).types[n.type].params[key];
        try {
          const spatial=clock?.travel&&(key==='x'||key==='originX');
          const value=evaluate(expr,f,p[key],spatial?positionVars:d.variables||{});
          p[key]=Math.max(spec.min,Math.min(spec.max,Math.round(value)));
          if(spatial&&(n.type==='particle_emit'||n.continuousX)&&expr.includes(clock.travel))n.lampOffset=fraction;
        } catch { /* Keep sampled value for arithmetic singularities. */ }
      }
      return {...n,p};
    })};
  }
  // Per-frame indexed palettes preserve exact colors for small pixel-art palettes.
  function gif(w,h,fps,loop=true) {
    const out=[];
    const word=v=>out.push(v&255,v>>8);
    const text=s=>{for(const c of s) out.push(c.charCodeAt(0));};
    text('GIF89a');word(w);word(h);out.push(0xf0,0,0,0,0,0,255,255,255);
    if(loop){out.push(33,255,11);text('NETSCAPE2.0');out.push(3,1,0,0,0);}
    let index=0,ticks=0;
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
      // GIF delays are centiseconds. Round the running timestamp, so
      // exporting long strokes at 24 or 30 fps preserves their duration.
      const next=Math.round(++index*100/fps);
      out.push(33,249,4,9);word(next-ticks);out.push(0,0);
      ticks=next;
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
    function drain(){const bytes=Uint8Array.from(out);out.length=0;return bytes;}
    return {add,drain,finish(){out.push(59);return drain();}};
  }
  return {sample,validate,gif,evaluate,schema,validValue,interpolation};
})();
if(typeof module!=='undefined')module.exports=Motion;
