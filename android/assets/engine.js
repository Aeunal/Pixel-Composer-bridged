'use strict';
// Each node produces one straight-alpha RGBA surface at the project's resolution.
const Engine = (() => {
  const registry=typeof module==='undefined'?Registry:require('./registry.js');
  const spatial=typeof module==='undefined'?Spatial:require('./spatial.js');
  const lighting=typeof module==='undefined'?Lighting:require('./lighting');
  const particles=typeof module==='undefined'?Particle:require('./particle');
  const fields=typeof module==='undefined'?Fields:require('./fields');
  const {types,schema}=registry;
  const resources=typeof module==='undefined'?Resources:require('./resources.js');
  const limits=resources.profile,maxNodes=limits.nodes;
  function bytes(value) {
    if(value instanceof Uint8ClampedArray)return value;
    const raw=atob(value),buf=new Uint8ClampedArray(raw.length);
    for(let i=0;i<raw.length;i++)buf[i]=raw.charCodeAt(i);
    return buf;
  }
  function split(doc,reference){
    return {...doc,nodes:doc.nodes.map(n=>n.type==='image'?{...n,rgba:reference(n.rgba)}:n)};
  }
  function copyNode(n){
    const {rgba,...rest}=n;
    const copy=JSON.parse(JSON.stringify(rest));
    if(rgba!==undefined)copy.rgba=rgba;
    return copy;
  }
  function node(id, type, inputs = [], params = {}) {
    const p = {};
    for (const [k,v] of Object.entries(types[type].params)) p[k] = v.value;
    return {id, type, version:types[type].version, inputs, p: Object.assign(p,params)};
  }
  function example() {
    return {format:'pcm-1',schema, title:'Dusk ridge', width:128, height:80, output:9, nodes:[
      node(1,'gradient',[],{top:'#403384',bottom:'#ff9562'}),
      node(2,'dither',[1],{levels:12,strength:60}),
      node(3,'shape',[],{x:64,y:43,radius:20}),
      node(4,'blend',[2,3]),
      node(5,'ridge',[],{color:'#924377',level:58,height:33,trees:0,seed:21}),
      node(6,'blend',[4,5]),
      node(7,'ridge',[],{color:'#492f68',level:70,height:30,trees:23,seed:14}),
      node(8,'blend',[6,7]),
      node(10,'ridge',[],{color:'#191b3b',level:87,height:22,trees:88,seed:43}),
      node(9,'blend',[8,10])
    ]};
  }
  function blank(width,height) {
    return {format:'pcm-1',schema,title:'Untitled',width,height,output:1,nodes:[node(1,'flat')]};
  }
  const int = (v,lo,hi) => Number.isInteger(v) && v >= lo && v <= hi;
  function inputLabels(n){
    const spec=types[n.type],maps=n.renderParams?.maps;
    if(n.type==='particle_plot'&&n.inputs.length===2)return ['Particles','Underlay'];
    if(n.type==='smoke_density'&&n.renderParams?.linkedDomain)return ['Emitter'];
    if(n.type==='3d_particle'&&n.renderParams?.mesh)return ['Cube mesh'];
    if(n.type==='scene3d'&&n.renderParams?.ports)return n.inputs.map((_,i)=>'Object '+(i+1));
    if(maps===undefined)return spec.inputs;
    if(!Array.isArray(maps)||!spec.maps||maps.length>Object.keys(spec.maps).length||
      new Set(maps).size!==maps.length||maps.some(k=>typeof k!=='string'||!Object.hasOwn(spec.maps,k)))
      throw Error('Invalid input maps');
    return spec.inputs.concat(maps.map(k=>spec.maps[k][1]));
  }
  function order(doc,targets) {
    const sorted = [], active = new Set(), done = new Set();
    function visit(id) {
      if (done.has(id)) return;
      let n = doc.nodes.find(a => a.id === id);
      // Outline's second socket is a second surface of the same live node.
      if(n?.type==='outline'&&n.outputOf){
        const source=doc.nodes.find(a=>a.id===n.outputOf&&a.type==='outline'&&!a.outputOf);
        if(source)n={...source,id:n.id,outputOf:source.id,renderParams:{...source.renderParams,only:true}};
      }
      if (!n) throw Error('Missing input');
      if(n.type==='camera3d'&&n.renderParams?.cameraId){
        const owner=doc.nodes.find(v=>v.id===n.renderParams.cameraId&&v.type==='camera3d');
        if(owner)n={...owner,id:n.id,p:{...owner.p,pass:'Normals'},renderParams:{...owner.renderParams,normals:true}};
      }
      if (active.has(id)) throw Error('This connection would create a loop');
      active.add(id);
      n.inputs.forEach(visit);
      active.delete(id);
      done.add(id);
      // A camera exposes two outputs of the same particle simulation.
      // Resolve the live sampled values here for both worker and CPU renders.
      const idRef=n.type==='3d_particle'&&n.renderParams?.sourceId;
      const source=idRef&&doc.nodes.find(v=>v.id===idRef&&v.type===n.type&&!v.renderParams?.normals);
      const view=n.renderParams?.alternate?{alternate:true,view:n.renderParams.view,lights:n.renderParams.lights}:{};
      sorted.push(source?{...n,p:source.p,renderParams:{...source.renderParams,...view,normals:!!n.renderParams.normals,sourceId:idRef}}:n);
    }
    if(targets)targets.forEach(visit);
    else {visit(doc.output);doc.nodes.forEach(n=>visit(n.id));}
    return sorted;
  }
  function plan(doc,targets){
    const list=order(doc,targets);
    // The preceding frame's body is an implicit temporal dependency.
    for(let i=0;i<list.length;i++)if(list[i].type==='feedback_in'){
      const n=list[i],id=n.renderParams?.feedback;
      if(id&&doc.nodes.some(m=>m.id===id)){
        const body=order(doc,[id]).filter(m=>m.id!==n.id).map(m=>[m.id,m.inputs,m.p,m.colorRamp,m.keys,m.expressions,m.bypass,m.renderParams]);
        list[i]={...n,renderParams:{...n.renderParams,body}};
      }
    }
    const compiled=particles.plan(spatial.compile(list,targets));
    if(!compiled.some(n=>n.type==='smoke_domain'))return compiled;
    return (typeof module==='undefined'?fluid:require('./fluid.js')).compile(compiled,targets,doc.frames);

  }
  function rampKeys(n){
    if(n.type==='gradient')return ['top','bottom'];
    if(types[n.type]?.params.a?.label==='Low')return ['a','b'];
  }
  function validRamp(v){
    return Array.isArray(v)&&v.length>=2&&v.length<=12&&v.every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c));
  }
  function validatePoints(points){
    if(!Array.isArray(points)||points.length>32)throw Error('Use up to 32 attachment points');
    const names=new Set(['center','custom']);
    for(const p of points){
      if(!p||typeof p.name!=='string'||!/^[-a-zA-Z0-9_ ]{1,32}$/.test(p.name)||p.name.trim()!==p.name||
        names.has(p.name.toLowerCase())||p.name.toLowerCase()==='origin'&&p.name!=='Origin')
        throw Error('Use a unique point name. Center and Custom are reserved. Use Origin for the project pivot.');
      names.add(p.name.toLowerCase());
      if(!int(p.x,-2048,2048)||!int(p.y,-2048,2048))throw Error('Use whole pixel coordinates from −2048 to 2048');
    }
    return points;
  }
  function validate(doc) {
    doc=registry.migrate(doc);
    if(doc.width>limits.edge||doc.height>limits.edge||doc.nodes.length>limits.nodes)
      throw Error('Device limit is '+limits.edge+' px per side and '+limits.nodes+' nodes');
    const fail = () => { throw Error('Invalid mobile project'); };
    if (!doc || doc.format !== 'pcm-1' || typeof doc.title !== 'string' || doc.title.length > 40 ||
        !int(doc.width,1,limits.edge) || !int(doc.height,1,limits.edge) || !Array.isArray(doc.nodes) ||
        !int(doc.nodes.length,1,maxNodes) || !int(doc.output,1,999999)) fail();
    let assets=0;
    const ids = new Set();
    for (const n of doc.nodes) {
      if (!n || !int(n.id,1,999999) || ids.has(n.id) || typeof n.type !== 'string' ||
          !Object.prototype.hasOwnProperty.call(types,n.type)) fail();
      if (n.group!==undefined && (typeof n.group!=='string'||n.group.length>40)) fail();
      if (n.position!==undefined && (!Array.isArray(n.position)||n.position.length!==2||
          !n.position.every(v=>Number.isFinite(v)&&Math.abs(v)<=50000))) fail();
      if(n.label!==undefined && (typeof n.label!=="string"||n.label.length>40))fail();
      if(n.renderParams!==undefined&&(!n.renderParams||typeof n.renderParams!=='object'||Array.isArray(n.renderParams)))fail();
      if(n.expose!==undefined&&typeof n.expose!=='boolean')fail();
      if(n.cacheOutput!==undefined&&typeof n.cacheOutput!=='boolean')fail();
      if(n.part!==undefined&&(!int(n.part,1,maxNodes)||typeof doc.parts?.[n.part]!=='string'||doc.parts[n.part].length>40))fail();
      if(n.bypass!==undefined&&typeof n.bypass!=='boolean')fail();
      if(n.colorRamp!==undefined&&(!rampKeys(n)||!validRamp(n.colorRamp)))fail();
      ids.add(n.id);
      const spec = types[n.type];
      if(n.version!==spec.version)throw Error('Unsupported version for '+n.type);
      if (!Array.isArray(n.inputs) || n.inputs.length !== inputLabels(n).length ||
          n.inputs.some(id => !int(id,1,999999)) || !n.p || typeof n.p !== 'object' ||
          Object.keys(n.p).length !== Object.keys(spec.params).length) fail();
      for (const [key,param] of Object.entries(spec.params)) {
        const val = n.p[key];
        if (param.options ? !param.options.includes(val) : typeof param.value === 'number' ?
          !int(val,param.min,param.max) : typeof val !== 'string' || !/^#[0-9a-f]{6}$/i.test(val)) fail();
      }
      if(n.type==='image'){
        const length=doc.width*doc.height*4;
        assets+=length;
        if(assets>limits.assets)throw Error('Image budget exceeded. Use a smaller canvas or fewer images.');
        if(n.rgba instanceof Uint8ClampedArray){if(n.rgba.length!==length)fail();}
        else if(typeof n.rgba!=='string'||n.rgba.length!==4*Math.ceil(length/3)||atob(n.rgba).length!==length)fail();
      }
    }
    if(doc.points!==undefined)validatePoints(doc.points);
    fields.validate(doc,limits.tier);
    particles.validate(doc.nodes);
    spatial.validate(doc);
    if(doc.parts){
      const parts=typeof module==='undefined'?globalThis.ProjectParts:require('./parts.js');
      parts?.describe(doc);
    }
    const peak=resources.liveCount(order(doc));
    if(peak*doc.width*doc.height*4>limits.budget)
      throw Error('Too many simultaneous surfaces for this device. Reduce branches or canvas size.');
    const clock=typeof module==="undefined"?Motion:require("./motion.js");
    clock.validate(doc,types);
    particles.checkBudget(doc,clock);
    if (JSON.stringify(split(doc,()=>null)).length > 2000000) throw Error('Project metadata exceeds 2 million characters');
    return doc;
  }
  function setMap(doc,n,key,id){
    const spec=types[n.type],r=n.renderParams||{};
    if(!spec.maps||!Object.hasOwn(spec.maps,key))throw Error('Unknown map');
    const maps=[...(r.maps||[])],inputs=n.inputs.slice(),i=maps.indexOf(key);
    if(i>=0){
      maps.splice(i,1);inputs.splice(spec.inputs.length+i,1);
    }
    if(id!=null){maps.push(key);inputs.push(id);}
    const next={...n,inputs,renderParams:{...r,maps}};
    if(key==='axis'){
      next.renderParams.separate=id!=null;
      if(next.label==='Missing second map'){delete next.label;delete next.bypass;}
    }
    validate({...doc,nodes:doc.nodes.map(a=>a===n?next:a)});
    if(!next.label)delete n.label;
    if(!next.bypass)delete n.bypass;
    Object.assign(n,next);
  }
  function connect(doc,id,port,target) {
    const n = doc.nodes.find(n => n.id === id);
    if (!n || !int(port,0,n.inputs.length-1)) throw Error('Unknown input');
    const old = n.inputs[port];
    n.inputs[port] = target;
    try { order(doc); particles.validate(doc.nodes); spatial.validate(doc); } catch (e) { n.inputs[port] = old; throw e; }
  }
  function canConnect(doc,id,port,target) {
    const n = doc.nodes.find(n => n.id === id);
    const prev = n.inputs[port];
    try { connect(doc,id,port,target); n.inputs[port] = prev; return true; }
    catch { return false; }
  }
  const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
  const lerp = (a,b,f) => a+(b-a)*f;
  const bayer = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  function random(seed) {
    let v = seed;
    return () => { v = (Math.imul(v,1664525)+1013904223) >>> 0; return v/4294967296; };
  }
  function ridge(buf,w,h,p) {
    const rand = random(p.seed*1709);
    const fill = [...rgb(p.color),255];
    const heights = new Float32Array(w).fill(h*p.level/100);
    for (let step = Math.max(2,w>>2); step >= 1; step >>= 1) {
      let a = rand(), b = rand();
      for (let i=0;i<w;i++) {
        if (i && i%step === 0) { a = b; b = rand(); }
        heights[i] += (lerp(a,b,(i%step)/step)-0.5)*h*p.height/100*(step*4/w)**0.78;
      }
    }
    for (let i=0;i<w;i++) {
      const base = Math.max(0,Math.round(heights[i]));
      for (let j=base;j<h;j++) buf.set(fill,(j*w+i)*4);
      if (rand() >= p.trees/350) continue;
      const size = Math.round((0.05+rand()*0.25)*h*p.trees/100);
      for (let j=0;j<size;j++) {
        const span = Math.floor(j/5*(0.6+(j%4)/6));
        const row = base-size+j;
        if (row<0 || row>=h) continue;
        for (let k=Math.max(i-span,0);k<=Math.min(w-1,i+span);k++) buf.set(fill,(row*w+k)*4);
      }
    }
  }
  function blendChannel(mode,l,r){
    const burn=(x,y)=>y?Math.max(0,255-(255-x)*255/y):0;
    const dodge=(x,y)=>y<255?Math.min(255,x*255/(255-y)):255;
    switch(mode){
      case 'Multiply':return l*r/255;
      case 'Screen':return 255-(255-l)*(255-r)/255;
      case 'Add':return Math.min(255,l+r);
      case 'Difference':return Math.abs(l-r);
      case 'Subtract':return Math.max(0,l-r);
      case 'Divide':return Math.min(255,l*255/(r||1));
      case 'Minimum':return Math.min(l,r);
      case 'Maximum':return Math.max(l,r);
      case 'Overlay':case 'Hard light':return (mode==='Overlay'?l:r)<128?2*l*r/255:255-2*(255-l)*(255-r)/255;
      case 'Soft light':{
        const a=l/255,b=r/255,d=a<=.25?((16*a-12)*a+4)*a:Math.sqrt(a);
        return 255*(b<=.5?a-(1-2*b)*a*(1-a):a+(2*b-1)*(d-a));
      }
      case 'Exclusion':return l+r-2*l*r/255;
      case 'Linear burn':return Math.max(0,l+r-255);
      case 'Linear light':return Math.max(0,Math.min(255,l+2*r-255));
      case 'Color burn':return burn(l,r);
      case 'Color dodge':return dodge(l,r);
      case 'Pin light':return r<128?Math.min(l,2*r):Math.max(l,2*r-255);
      case 'Vivid light':return r<128?burn(l,r*2):dodge(l,2*r-255);
      default:return r;
    }
  }
  // Imported textures can be smaller than the editor canvas. Keep the
  // public buffer contract and the worker cache intact. Center sampling makes
  // this nearest-neighbor round trip lossless between adjacent local passes.
  function localPixels(a,w,h,W,H,b=new Uint8ClampedArray(4*W*H)){
    const xStep=w/W;
    for(let y=0,i=0;y<H;y++){
      const row=Math.floor((y+.5)*h/H)*w;
      for(let x=0;x<W;x++,i+=4){
        const j=4*(row+Math.floor((x+.5)*xStep));
        b[i]=a[j];b[i+1]=a[j+1];b[i+2]=a[j+2];b[i+3]=a[j+3];
      }
    }
    return b;
  }
  function process(n,w,h,src,fg,reuse,extra=[]) {
    if(particles.active(n.type))return particles.render(n,w,h,reuse,fg);
    if(lighting.active(n.type)||lighting.has(src)||lighting.has(fg)){
      const out=lighting.process(n,w,h,src,fg,reuse,plain);
      if(out)return out;
    }
    return plain(n,w,h,src,fg,reuse,extra);
  }
  function plain(n,w,h,src,fg,reuse,extra=[]) {
    if(n.type==='pixel_stamp')return fields.stamp(n,w,h,reuse);
    if(n.type==='path_light'){
      const [frame,total,fps]=n.fieldClock||[0,24,12];
      return spatial.pathLight(n,w,h,fields.stepTime(frame,fps)/(total/fps),src,reuse);
    }
    if(n.type==='cut_hull'||n.type==='facet_map'){
      const [frame,total,fps]=n.fieldClock||[0,24,12];
      return spatial.facets(n,w,h,fields.stepTime(frame,fps)/(total/fps),reuse);
    }
    if(fields.active(n.type))return fields.render(n,w,h,src,reuse);
    if(n.colorRamp){
      // Sample the generator as a scalar field. Preserve its mapping, seed,
      // animation and alpha while replacing only the two endpoint colors.
      const [a,b]=rampKeys(n),p={...n.p,[a]:'#000000',[b]:'#ffffff'};
      const out=process({...n,p,colorRamp:undefined},w,h,src,fg,reuse,extra);
      const stops=n.colorRamp.map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)));
      const table=new Uint8ClampedArray(768);
      for(let i=0;i<256;i++){
        const x=i*(stops.length-1)/255,l=Math.min(stops.length-2,Math.floor(x));
        for(let k=0;k<3;k++)table[i*3+k]=stops[l][k]+(stops[l+1][k]-stops[l][k])*(x-l);
      }
      for(let i=0;i<out.length;i+=4){
        const t=3*Math.round((out[i]+out[i+1]+out[i+2])/3);
        for(let k=0;k<3;k++)out[i+k]=table[t+k];
      }
      return out;
    }
    if(spatial.isStage(n.type))return spatial.draw(n,w,h,[src,fg,...extra],reuse);
    if(n.type==='cache_frames'){
      const f=n.p.source==='Saved'&&n.renderParams?.frames?.[n.p.frame];
      if(f&&int(f[0],1,1024)&&int(f[1],1,1024)&&typeof f[2]==='string'&&f[2].length===4*Math.ceil(f[0]*f[1]*4/3)){
        const data=bytes(f[2]);
        if(data.length===f[0]*f[1]*4)return localPixels(data,f[0],f[1],w,h,reuse||undefined);
      }
      return src.slice();
    }
    if(n.type==='junction'){
      if(!reuse)return src.slice();
      reuse.set(src);return reuse;
    }
    const size=n.renderParams?.textureSize;
    if(Array.isArray(size)&&n.type!=='image'&&n.type!=='frame_history'){
      const [W,H]=size;
      if(int(W,1,w)&&int(H,1,h)&&(W<w||H<h)){
        const down=a=>a&&localPixels(a,w,h,W,H);
        const result=process(n,W,H,down(src),down(fg),null,extra.map(down));
        return localPixels(result,W,H,w,h,reuse||undefined);
      }
    }
    if(n.type==='adjust'&&Number.isFinite(n.p.exposure)&&n.p.exposure!==100){
      const out=process({...n,p:{...n.p,exposure:100}},w,h,src,fg,reuse,extra);
      for(let i=0;i<out.length;i+=4)for(let k=0;k<3;k++)out[i+k]*=n.p.exposure/100;
      return out;
    }
    if(n.type==='combine_rgb'||n.type==='combine_hsv'){
      // sh_combine_rgb and sh_combine_hsv use the mean of straight RGB
      // multiplied by alpha for greyscale input. Empty alpha is opaque.
      const rgb=n.type==='combine_rgb',maps=n.renderParams?.maps||[],sources=[src,fg,...extra];
      const [a,b,c,alpha,baseMap]=(rgb?['red','green','blue','alpha','base']:['hue','saturation','value','alpha'])
        .map(k=>sources[maps.indexOf(k)]);
      const out=reuse||new Uint8ClampedArray(w*h*4);
      const raw=rgb&&n.p.sampling==='Channel value',hsl=n.p.space==='HSL';
      const value=(s,i,k,def)=>!s?def:raw?s[i+k]:(s[i]+s[i+1]+s[i+2])*s[i+3]/765;
      const start=(n.p.base||0)*2.55,end=255*(n.renderParams?.end??1);
      for(let i=0;i<out.length;i+=4){
        const base=baseMap?start+(end-start)*(baseMap[i]+baseMap[i+1]+baseMap[i+2])/765:start;
        const x=value(a,i,0,base),y=value(b,i,1,base),z=value(c,i,2,base);
        if(rgb){out[i]=x;out[i+1]=y;out[i+2]=z;}
        else{
          const chroma=(hsl?255-Math.abs(2*z-255):z)*y/255;
          const lo=z-chroma*(hsl?.5:1);
          for(let k=0;k<3;k++){
            const t=Math.abs((x/255*6+6-2*k)%6-3)-1;
            out[i+k]=lo+chroma*Math.min(1,Math.max(0,t));
          }
        }
        out[i+3]=value(alpha,i,3,255);
      }
      return out;
    }
    if(n.type==='frame_history'){
      if(!reuse)return src.slice();
      reuse.set(src);return reuse;
    }
    if (n.renderParams||n.type==='iso_material'||n.type==='gear'||n.type==='radial_repeat'||n.type==='lookup'||['sprite_emitter','path_cloud','path_stroke','strands','flood_region','mask_mix','de_corner','textured_cube','polygon_wall','smoke_density'].includes(n.type)) {
      const renderer=typeof module==='undefined'?Fidelity:require('./fidelity.js');
      const result=renderer.render(n,w,h,src,fg,extra,reuse,process);
      if(result)return result;
    }
    if(types[n.type].backend==='kernel')return (typeof module==='undefined'?Kernels:require('./kernels.js')).render(n,w,h,src,fg,reuse,process);
    if(types[n.type].backend==='effects'){
      const effects=typeof module==='undefined'?Effects:require('./effects.js');
      return effects.render(n.type,w,h,n.p,src,reuse);
    }
    const buf = reuse?reuse.fill(0):new Uint8ClampedArray(w*h*4), p = n.p;
    if (n.type === 'image') {
      buf.set(bytes(n.rgba));
      return buf;
    }
    if (n.type === 'ridge') { ridge(buf,w,h,p); return buf; }
    const a = rgb(p.color || p.a || p.top || '#000000');
    const b = rgb(p.b || p.bottom || '#ffffff');
    const rand = random(p.seed);
    const rad=p.angle*Math.PI/180, co=Math.cos(rad), si=Math.sin(rad);
    if (n.type==='blur') {
      // Two sliding windows, accumulating premultiplied color to avoid dark fringes.
      const tmp=new Float32Array(buf.length);
      function pass(input,output,lines,length,along,across,first) {
        const r=p.radius, divisor=2*r+1;
        for (let row=0;row<lines;row++) {
          const sums=[0,0,0,0];
          const add=(x,sign)=>{
            const k=row*across+Math.min(length-1,Math.max(0,x))*along;
            for(let c=0;c<3;c++) sums[c]+=sign*input[k+c]*(first?input[k+3]:1);
            sums[3]+=sign*input[k+3];
          };
          for(let j=-r;j<=r;j++) add(j,1);
          for(let x=0;x<length;x++) {
            const k=row*across+x*along;
            for(let c=0;c<3;c++) output[k+c]=sums[c]/(first?divisor:(sums[3]||1));
            output[k+3]=sums[3]/divisor;
            add(x-r,-1);add(x+r+1,1);
          }
        }
      }
      pass(src,tmp,h,w,4,4*w,true);pass(tmp,buf,w,h,4*w,4,false);return buf;
    }
    const channels = {Red:0,Green:1,Blue:2};
    for (let j=0;j<h;j++) for (let i=0;i<w;i++) {
      const k = (j*w+i)*4, u = i/Math.max(1,w-1), v = j/Math.max(1,h-1);
      const put = (c,alpha=255) => {
        buf[k]=c[0]; buf[k+1]=c[1]; buf[k+2]=c[2]; buf[k+3]=alpha;
      };
      if (src) buf[k+3] = src[k+3];
      switch (n.type) {
        case 'stripes': put(Math.floor(((i-(p.dx||0))*co+(j-(p.dy||0))*si)/p.size)%2 ? b:a);break;
        case 'mask': {
          const opacity=fg[k+3]/255;
          const luma=(fg[k]*.2126+fg[k+1]*.7152+fg[k+2]*.0722)/255;
          const matte=opacity*((p.channel==='Luminance'||p.channel==='Inverse light')?luma:1);
          buf[k+3]=src[k+3]*(p.channel.startsWith('Inverse')?1-matte:matte);
          for(let c=0;c<3;c++) buf[k+c]=src[k+c];
          break;
        }
        case 'sheet': {
          const x=Math.floor((i+(p.frame%p.cols)*w)/p.cols);
          const y=Math.floor((j+(Math.floor(p.frame/p.cols)%p.rows)*h)/p.rows);
          for(let c=0;c<4;c++)buf[k+c]=src[(y*w+x)*4+c];
          break;
        }
        case 'transform':case 'tile':case 'wave': {
          let x,y;
          if(n.type==='tile') {x=i*p.cols%w;y=j*p.rows%h;}
          else if(n.type==='wave') {
            x=(i+Math.round(Math.sin(2*Math.PI*(j/p.period+p.phase/360))*p.strength))%w;
            if(x<0) x+=w;
            y=j;
          } else {
            const X=(i+.5-w*p.x/100)*100/p.scale,Y=(j+.5-h*p.y/100)*100/p.scale;
            x=Math.floor((X*co+Y*si)+w/2);y=Math.floor((Y*co-X*si)+h/2);
          }
          if(x<0||x>=w||y<0||y>=h) {buf[k+3]=0;break;}
          for(let c=0;c<4;c++) buf[k+c]=src[(y*w+x)*4+c];
          break;
        }
        case 'flat': put(a); break;
        case 'checker': put((Math.floor(i/p.size)+Math.floor(j/p.size))%2 ? b : a); break;
        case 'shape': {
          const dx=Math.abs(i+0.5-w*p.x/100), dy=Math.abs(j+0.5-h*p.y/100);
          const dist=p.shape==='Circle'?Math.hypot(dx,dy):p.shape==='Box'?Math.max(dx,dy):dx+dy;
          if (dist<=Math.min(w,h)*p.radius/100) put(a);
          break;
        }
        case 'gradient': {
          const t = p.direction==='Down'?v:p.direction==='Across'?u:p.direction==='Diagonal'?
            (u+v)/2:Math.min(1,Math.hypot(u-0.5,v-0.5)*2);
          for (let c=0;c<3;c++) buf[k+c]=lerp(a[c],b[c],t);
          buf[k+3]=255;
          break;
        }
        case 'noise': {
          const value=rand()*255;
          put(p.mode==='RGB'?[value,rand()*255,rand()*255]:[value,value,value]);
          break;
        }
        case 'blend': {
          const f=fg[k+3]/255*p.opacity/100, d=src[k+3]/255, alpha=f+d*(1-f);
          const keep=p.alpha==='Keep background';
          buf[k+3]=(keep?d:alpha)*255;
          if (keep?d:alpha) for (let c=0;c<3;c++) {
            const l=src[k+c], r=fg[k+c];
            const m=blendChannel(p.mode,l,r);
            buf[k+c]=keep?l+(m-l)*f:(f*((1-d)*r+d*m)+(1-f)*d*l)/alpha;
          }
          break;
        }
        case 'offset': case 'mosaic': case 'mirror': {
          let x=i, y=j;
          if (n.type==='offset') {
            x-=p.dx; y-=p.dy;
            if (p.edge==='Clear' && (x<0 || y<0 || x>=w || y>=h)) { buf[k+3]=0; break; }
            x=(x%w+w)%w; y=(y%h+h)%h;
          } else if (n.type==='mosaic') { x-=i%p.size; y-=j%p.size; }
          else {
            if (p.axis==='Flip X'||(p.axis==='Left' && i>=w/2)||(p.axis==='Right' && i<w/2)) x=w-1-i;
            if (p.axis==='Flip Y'||(p.axis==='Top' && j>=h/2)||(p.axis==='Bottom' && j<h/2)) y=h-1-j;
          }
          const q = (y*w+x)*4;
          for (let c=0;c<4;c++) buf[k+c]=src[q+c];
          break;
        }
        case 'outline': {
          const inside=!!src[k+3];
          if(inside)for(let c=0;c<3;c++)buf[k+c]=src[k+c];
          if(inside?p.position.startsWith('Outside'):p.position==='Inside')break;
          const radius=p.position==='Middle'?Math.ceil(p.width/2):p.width;
          scan: for(let y=j-radius;y<=j+radius;y++){
            for(let x=i-radius;x<=i+radius;x++){
              if(p.position==='Outside · diamond'&&Math.abs(x-i)+Math.abs(y-j)>radius)continue;
              const filled=x>=0&&x<w&&y>=0&&y<h&&!!src[(y*w+x)*4+3];
              if(filled!==inside){put(a,inside?src[k+3]:255);break scan;}
            }
          }
          break;
        }
        default: {
          const gray=src[k]*.2126+src[k+1]*.7152+src[k+2]*.0722;
          for (let c=0;c<3;c++) {
            const value=src[k+c];
            let out=value;
            if (n.type==='ramp') out=lerp(a[c],b[c],gray/255);
            if (n.type==='threshold') out=gray>=p.cut*2.55?b[c]:a[c];
            if (n.type==='hue') {
              const mean=(src[k]+src[k+1]+src[k+2])/3;
              out=mean+(value-mean)*co+(src[k+(c+2)%3]-src[k+(c+1)%3])*si/Math.sqrt(3);
            }
            if (n.type==='invert' && (p.channel==='RGB'||channels[p.channel]===c)) out=255-value;
            if (n.type==='gray') out=gray;
            if (n.type==='adjust') out=(lerp(gray,value,p.saturation/100)-128)*(1+p.contrast/100)+128+p.brightness*2.55;
            if (n.type==='poster'||n.type==='dither') {
              const shift = (bayer[(j%4)*4+i%4]-7.5)/16*(p.strength||0)/100;
              out=Math.round(value*(p.levels-1)/255+shift)*255/(p.levels-1);
            }
            buf[k+c]=p.mix===undefined?out:lerp(value,out,p.mix/100);
          }
        }
      }
    }
    return buf;
  }
  // Small temporal branches replay the requested samples from the animation
  // keys, including after arbitrary seeks. A shared budget prevents nested
  // loops from expanding without bound in untrusted documents.
  function temporal(n){
    return n.type==='feedback_in'||n.type==='frame_history'||n.type==='sprite_emitter'&&!!n.renderParams?.animation;
  }
  function history(doc,n,current,reuse,budget={pixels:3000000,depth:0,frames:new Map()}){
    const {p}=n,id=n.inputs[0],nodes=order(doc,[id]),cost=doc.width*doc.height*nodes.length;
    const motion=typeof module==='undefined'?Motion:require('./motion.js');
    const out=reuse?reuse.fill(0):new Uint8ClampedArray(current.length);
    const replay=t=>{
      if(t===p.frame)return current;
      if(budget.depth>=3||budget.pixels<cost)return null;
      budget.pixels-=cost;
      budget.depth++;
      const sub=motion.sample({...doc,nodes,output:id},t);
      try{return render(sub,new Map(),[id],budget).get(id);}
      finally{budget.depth--;}
    };
    if(n.type==='feedback_in'){
      const target=n.renderParams?.feedback;
      if(!target||!p.frame||p.mode==='Off'||!doc.nodes.some(m=>m.id===target))return current.slice();
      // Replace the feedback input with the preceding output, then execute
      // the actual loop body in frame order. No dependency cycle or retained
      // frame stack. Edits to a blend or a channel affect the next iteration.
      const body=order(doc,[target]);
      if(!body.some(m=>m.id===n.id)||body.some(m=>m.type==='feedback_in'&&m.id!==n.id))return current.slice();
      const pixels=doc.width*doc.height,cost=pixels*body.length;
      if(budget.depth>=2||cost*p.frame>budget.pixels)throw Error('Feedback replay exceeds the preview budget');
      budget.depth++;
      try{
        let prior=replay(0);
        if(!prior)return current.slice();
        for(let t=0;t<p.frame;t++){
          budget.pixels-=cost;
          const state={...node(n.id,'image'),rgba:prior};
          const sub=motion.sample({...doc,output:target,nodes:body.map(m=>m.id===n.id?state:m)},t);
          prior=render(sub,new Map(),[target],budget).get(target);
        }
        return prior;
      }finally{budget.depth--;}
    }
    if(n.type==='sprite_emitter'){
      budget.frames??=new Map();
      // One seek-local cache shared by the particles and the feedback replay.
      // Store only the sampled input, never retain a graph or worker surface.
      const sample=t=>{
        const cache=nodes.at(-1);
        if(cache?.type==='cache_frames'&&cache.p.source==='Saved'&&!cache.bypass&&cache.renderParams?.frames?.[t]){
          const key='saved:'+id+':'+t;
          if(budget.frames.has(key))return budget.frames.get(key);
          const frame=process({...cache,p:{...cache.p,frame:t}},doc.width,doc.height,current);
          if(budget.frames.size<64&&frame.length<=65536)budget.frames.set(key,frame);
          return frame;
        }
        const key=id+':'+t;
        if(budget.frames.has(key))return budget.frames.get(key);
        const a=replay(t);
        if(a&&budget.frames.size<64&&a.length<=65536)budget.frames.set(key,a);
        return a;
      };
      return process({...n,sample},doc.width,doc.height,current,null,out);
    }
    if(p.mode==='Loop'||p.mode==='Hold'){
      const t=p.mode==='Hold'?p.start:p.frame<p.start?p.frame:p.start+(p.frame-p.start)%p.count;
      out.set(replay(t)||current);
      return out;
    }
    for(let j=0;j<p.count;j++){
      const t=p.frame-(j+(p.mode==='Feedback'?1:0))*p.step;
      if(t<0)break;
      const a=replay(t);
      if(!a)break;
      const decay=(p.decay/100)**(j+1);
      for(let i=0;i<out.length;i+=4){
        if(!a[i+3])continue;
        if(p.mode==='Feedback'){
          const alpha=out[i+3]/255,rest=(1-alpha)*a[i+3]/255;
          for(let c=0;c<3;c++)out[i+c]=(alpha*out[i+c]+rest*a[i+c]*decay)/(alpha+rest);
          out[i+3]=255*(alpha+rest);
        }else for(let c=0;c<4;c++)out[i+c]=Math.max(out[i+c],a[i+c]);
      }
    }
    return out;
  }
  function render(doc,cache=new Map(),targets,budget) {
    const results = new Map(),versions=new Map();
    for (const n of plan(doc,targets)) {
      const inputs=n.inputs.map(id=>results.get(id));
      const key=JSON.stringify([doc.width,doc.height,n.type,n.p,n.field,n.fieldClock,n.lampOffset,n.stageMirror,n.colorRamp,n.renderParams,n.keys,n.expressions,temporal(n)?doc.variables:null,!!n.bypass]);
      // Keep dependency identities, never retain old upstream pixel arrays
      // via a downstream cache entry that is currently out of view.
      const deps=n.inputs.map(id=>versions.get(id));
      const prev=cache.get(n.id);
      const hit=prev && prev.key===key && prev.image===n.rgba && deps.length===prev.deps.length && deps.every((v,i)=>prev.deps[i]===v);
      const surface=n.bypass&&inputs.length?inputs[0]:hit?prev.surface:
        temporal(n)?history(doc,n,inputs[0],null,budget):process(n,doc.width,doc.height,inputs[0],inputs[1],null,inputs.slice(2));
      results.set(n.id,surface);
      const version=hit?prev.version:Symbol();
      versions.set(n.id,version);
      if(!hit)cache.set(n.id,{key,deps,version,image:n.rgba,surface});
    }
    for (const id of cache.keys()) if (!doc.nodes.some(n=>n.id===id)) cache.delete(id);
    return results;
  }
  return {particles,lighting,fields,validatePoints,rampKeys,validRamp,plan,inputLabels,setMap,temporal,history,process,types,maxNodes,limits,bytes,split,copyNode,node,blank,example,order,validate,connect,canConnect,render};
})();
if (typeof module !== 'undefined') module.exports = Engine;
