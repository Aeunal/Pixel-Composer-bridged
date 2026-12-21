'use strict';
// Each node produces one straight-alpha RGBA surface at the project's resolution.
const Engine = (() => {
  const num = (label, value, min = 0, max = 100) => ({label, value, min, max});
  const color = (label, value) => ({label, value});
  const choice = (label, options) => ({label, value: options[0], options});
  const source = (title, params) => ({title, inputs: [], params});
  const effect = (title, params) => ({title, inputs: ['Surface'], params});
  const seed = num('Seed', 17, 0, 999);
  const x = num('Center X', 50), y = num('Center Y', 50);
  const mix = num('Mix', 100);
  const types = {
    image: source('Image', {}),
    flat: source('Solid color', {color: color('Fill', '#ff9168')}),
    gradient: source('Gradient', {top: color('Start', '#443889'), bottom: color('End', '#ffaf77'),
      direction: choice('Direction', ['Down', 'Across', 'Diagonal', 'Radial'])}),
    shape: source('Shape', {shape: choice('Shape', ['Circle','Box','Diamond']),
      color: color('Fill', '#ffda87'), radius: num('Radius', 19, 1, 100), x, y}),
    checker: source('Checker', {size: num('Tile size', 8, 1, 64),
      a: color('First', '#262638'), b: color('Second', '#59548b')}),
    noise: source('Noise', {seed, mode: choice('Channels', ['Gray','RGB'])}),
    ridge: source('Ridge', {color: color('Fill', '#272245'), level: num('Horizon', 65),
      height: num('Relief', 25), seed, trees: num('Pines', 25)}),
    blend: {title: 'Blend', inputs: ['Background','Foreground'], params: {
      mode: choice('Mode', ['Normal','Multiply','Screen','Add','Difference']), opacity: mix}},
    invert: effect('Invert', {mix, channel: choice('Channels',['RGB','Red','Green','Blue'])}),
    gray: effect('Greyscale', {mix}),
    adjust: effect('Color adjust', {brightness: num('Brightness', 0,-100,100),
      contrast: num('Contrast',0,-100,100), saturation: num('Saturation',100,0,200)}),
    poster: effect('Posterize', {levels: num('Levels', 5,2,32), mix}),
    dither: effect('Dither', {levels: num('Levels', 6,2,32), strength: num('Strength',65)}),
    mirror: effect('Mirror', {axis: choice('Reflect', ['Left','Right','Top','Bottom','Flip X','Flip Y'])}),
    offset: effect('Offset', {dx: num('Horizontal', 8,-256,256), dy: num('Vertical', 0,-256,256),
      edge: choice('Edge', ['Wrap','Clear'])}),
    mosaic: effect('Pixelate', {size: num('Block size', 3,1,32)}),
    outline: effect('Outline', {color: color('Edge', '#181524'), width: num('Width',1,1,8)})
  };
  const maxNodes = 32;
  function node(id, type, inputs = [], params = {}) {
    const p = {};
    for (const [k,v] of Object.entries(types[type].params)) p[k] = v.value;
    return {id, type, inputs, p: Object.assign(p,params)};
  }
  function example() {
    return {format:'pcm-1', title:'Dusk ridge', width:128, height:80, output:9, nodes:[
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
    return {format:'pcm-1',title:'Untitled',width,height,output:1,nodes:[node(1,'flat')]};
  }
  const int = (v,lo,hi) => Number.isInteger(v) && v >= lo && v <= hi;
  function order(doc) {
    const sorted = [], active = new Set(), done = new Set();
    function visit(id) {
      if (done.has(id)) return;
      const n = doc.nodes.find(a => a.id === id);
      if (!n) throw Error('Missing input');
      if (active.has(id)) throw Error('This connection would create a loop');
      active.add(id);
      n.inputs.forEach(visit);
      active.delete(id);
      done.add(id);
      sorted.push(n);
    }
    visit(doc.output);
    doc.nodes.forEach(n => visit(n.id));
    return sorted;
  }
  function validate(doc) {
    const fail = () => { throw Error('Invalid mobile project'); };
    if (!doc || doc.format !== 'pcm-1' || typeof doc.title !== 'string' || doc.title.length > 40 ||
        !int(doc.width,1,256) || !int(doc.height,1,256) || !Array.isArray(doc.nodes) ||
        !int(doc.nodes.length,1,maxNodes) || !int(doc.output,1,999999)) fail();
    const ids = new Set();
    for (const n of doc.nodes) {
      if (!n || !int(n.id,1,999999) || ids.has(n.id) || typeof n.type !== 'string' ||
          !Object.prototype.hasOwnProperty.call(types,n.type)) fail();
      ids.add(n.id);
      const spec = types[n.type];
      if (!Array.isArray(n.inputs) || n.inputs.length !== spec.inputs.length ||
          n.inputs.some(id => !int(id,1,999999)) || !n.p || typeof n.p !== 'object' ||
          Object.keys(n.p).length !== Object.keys(spec.params).length) fail();
      for (const [key,param] of Object.entries(spec.params)) {
        const val = n.p[key];
        if (param.options ? !param.options.includes(val) : typeof param.value === 'number' ?
          !int(val,param.min,param.max) : typeof val !== 'string' || !/^#[0-9a-f]{6}$/i.test(val)) fail();
      }
      if (n.type === 'image' && (typeof n.rgba !== 'string' ||
          n.rgba.length !== 4*Math.ceil(doc.width*doc.height*4/3) ||
          atob(n.rgba).length !== doc.width*doc.height*4)) fail();
    }
    order(doc);
    if (JSON.stringify(doc).length > 2000000) throw Error('Project exceeds the 2 MB limit');
    return doc;
  }
  function connect(doc,id,port,target) {
    const n = doc.nodes.find(n => n.id === id);
    if (!n || !int(port,0,n.inputs.length-1)) throw Error('Unknown input');
    const old = n.inputs[port];
    n.inputs[port] = target;
    try { order(doc); } catch (e) { n.inputs[port] = old; throw e; }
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
  function process(n,w,h,src,fg) {
    const buf = new Uint8ClampedArray(w*h*4), p = n.p;
    if (n.type === 'image') {
      const raw = atob(n.rgba);
      for (let i=0;i<raw.length;i++) buf[i] = raw.charCodeAt(i);
      return buf;
    }
    if (n.type === 'ridge') { ridge(buf,w,h,p); return buf; }
    const a = rgb(p.color || p.a || p.top || '#000000');
    const b = rgb(p.b || p.bottom || '#ffffff');
    const rand = random(p.seed);
    const channels = {Red:0,Green:1,Blue:2};
    for (let j=0;j<h;j++) for (let i=0;i<w;i++) {
      const k = (j*w+i)*4, u = i/Math.max(1,w-1), v = j/Math.max(1,h-1);
      const put = (c,alpha=255) => {
        buf[k]=c[0]; buf[k+1]=c[1]; buf[k+2]=c[2]; buf[k+3]=alpha;
      };
      if (src) buf[k+3] = src[k+3];
      switch (n.type) {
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
          buf[k+3]=alpha*255;
          if (alpha) for (let c=0;c<3;c++) {
            const l=src[k+c], r=fg[k+c];
            const m = p.mode==='Multiply'?l*r/255:p.mode==='Screen'?255-(255-l)*(255-r)/255:
              p.mode==='Add'?Math.min(255,l+r):p.mode==='Difference'?Math.abs(l-r):r;
            buf[k+c]=(f*((1-d)*r+d*m)+(1-f)*d*l)/alpha;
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
          if (src[k+3]) { for (let c=0;c<3;c++) buf[k+c]=src[k+c]; break; }
          scan: for (let y=Math.max(0,j-p.width);y<=Math.min(h-1,j+p.width);y++) {
            for (let x=Math.max(0,i-p.width);x<=Math.min(w-1,i+p.width);x++) {
              if (src[(y*w+x)*4+3]) { put(a); break scan; }
            }
          }
          break;
        }
        default: {
          const gray=src[k]*.2126+src[k+1]*.7152+src[k+2]*.0722;
          for (let c=0;c<3;c++) {
            const value=src[k+c];
            let out=value;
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
  function render(doc,cache=new Map()) {
    const results = new Map();
    for (const n of order(doc)) {
      const inputs=n.inputs.map(id=>results.get(id));
      const key=JSON.stringify([doc.width,doc.height,n.type,n.p]);
      const prev=cache.get(n.id);
      const hit=prev && prev.key===key && prev.image===n.rgba && inputs.every((v,i)=>prev.inputs[i]===v);
      const surface=hit?prev.surface:process(n,doc.width,doc.height,...inputs);
      results.set(n.id,surface);
      cache.set(n.id,{key,inputs,image:n.rgba,surface});
    }
    for (const id of cache.keys()) if (!results.has(id)) cache.delete(id);
    return results;
  }
  return {types,maxNodes,node,blank,example,order,validate,connect,canConnect,render};
})();
if (typeof module !== 'undefined') module.exports = Engine;
