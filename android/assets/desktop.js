'use strict';
// Read the same offset and zlib payload as scripts/load_function/readProjectFileContent.
const Desktop=(()=>{
  const E=typeof module==='undefined'?Engine:require('./engine.js');
  const {mappings,effectPorts}=typeof module==='undefined'?Registry:require('./registry.js');
  // A saved Cache Array is a sequence of native surfaces. Decode once on
  // file open. Bound both compressed and expanded bytes before allocation.
  const decoded=new Map(),limit=512*1024;
  function records(src){
    if(!src?.attri?.serialize||typeof src.cache!=='string'||src.cache.length>limit)return;
    let frames;
    try{frames=JSON.parse(src.cache);}catch{return;}
    if(!Array.isArray(frames)||!frames.length||frames.length>121)return;
    let total=0;
    for(const f of frames){
      if(f===-4||f===-1)continue;
      if(!Number.isInteger(f?.width)||!Number.isInteger(f.height)||Math.min(f.width,f.height)<1||
          Math.max(f.width,f.height)>1024||typeof f.buffer!=='string')return;
      if((total+=f.width*f.height*4)>limit)return;
    }
    return frames;
  }
  function store(src,frames){
    if(decoded.size>=4)decoded.delete(decoded.keys().next().value);
    decoded.set(src.cache,frames);return frames;
  }
  async function loadFrames(data){
    let remaining=limit;
    for(const n of data?.nodes||[]){
      if(n.type!=='Node_Cache_Array'||decoded.has(n.cache))continue;
      const entries=records(n);
      if(!entries)continue;
      const frames=[];
      try{
        for(const f of entries){
          if(!f.buffer){frames.push(null);continue;}
          const size=f.width*f.height*4;
          if((remaining-=size)<0)return;
          const reader=new Blob([E.bytes(f.buffer)]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
          let offset=0,encoded='';
          while(true){
            const chunk=await reader.read();if(chunk.done)break;
            if((offset+=chunk.value.length)>size){await reader.cancel();throw Error('Oversize frame');}
            for(let i=0;i<chunk.value.length;i+=8192)encoded+=String.fromCharCode(...chunk.value.subarray(i,i+8192));
          }
          if(offset!==size)throw Error('Incomplete frame');
          frames.push([f.width,f.height,btoa(encoded)]);
        }
        store(n,frames);
      }catch{/* Invalid cache data falls back to the live graph. */}
    }
  }
  function cached(src){
    if(decoded.has(src.cache))return decoded.get(src.cache);
    if(typeof module==='undefined')return;
    const entries=records(src);
    if(!entries)return;
    try{return store(src,entries.map(f=>{
      if(!f.buffer)return null;
      const size=f.width*f.height*4,bytes=require('node:zlib').inflateSync(Buffer.from(f.buffer,'base64'),{maxOutputLength:size});
      if(bytes.length!==size)throw Error('Incomplete frame');
      return [f.width,f.height,bytes.toString('base64')];
    }));}catch{return;}
  }
  async function read(bytes) {
    if(bytes.length>36000000)throw Error('File exceeds 36 MB');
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
    const data=JSON.parse(new TextDecoder().decode(body).replace(/\0+$/,''));
    if(Array.isArray(data?.nodes))await loadFrames(data);
    return data;
  }
  const color=v=>'#'+[0,8,16].map(shift=>((v>>>shift)&255).toString(16).padStart(2,'0')).join('');
  function dimension(src,dims,read){
    const port=src?.inputs?.[0],size=read(port);
    return dims.map((v,i)=>Number.isFinite(size?.[i])&&size[i]>0?
      Math.max(1,Math.round(size[i]*(port.attri?.use_project_dimension?v:1))):v);
  }
  function fieldsFor(key,type,src){
    if(type==='sprite_emitter')return {seed:[32]};
    if(type==='path_cloud'||type==='pixel_cloud')return {count:[2],seed:[10]};
    if(type==='strands'||type==='path_stroke')return {};
    if(type==='radial_repeat')return {count:[2]};
    if(type==='fxaa')return {strength:[3,'unit']};
    if(type==='threshold'&&src.inputs[7]?.r?.d&&!src.inputs[1]?.r?.d)return {cut:[8,'unit']};
    if(type==='lookup')return {mix:[4,'unit']};
    if(type==='gear')return {color:[10,'color'],angle:[27],sides:[25],inner:[13,'unit'],taper:[43,'unit']};
    if(type==='iso_material')return {angle:[7],...(!src.inputs[1]?.unit?{depth:[1]}:{})};
    return mappings[key]?.[1]||{};
  }
  // Unit-tagged coordinates are fractions of the source canvas. Reduce them
  // to integer inspector values without overwriting the original precision.
  function adapt(key,src,n,dims,read,clamp){
    const p=n.p,v=i=>read(src.inputs[i]);
    function put(name,value){
      const spec=E.types[n.type].params[name];
      if(spec&&Number.isFinite(value))p[name]=clamp(value,spec.min,spec.max);
    }
    function pair(port,a,b,k=100,offset=0){
      const raw=v(port);
      if(!Array.isArray(raw))return;
      [a,b].forEach((field,j)=>put(field,raw[j+offset]*k/([0,false].includes(src.inputs[port]?.unit)?dims[j]:1)));
    }
    function gradient(port,a,b){
      try{
        const g=JSON.parse(v(port));
        if(g.keys?.length&&Number.isFinite(g.keys[0].value)){
          p[a]=color(g.keys[0].value);
          if(b&&Number.isFinite(g.keys.at(-1).value))p[b]=color(g.keys.at(-1).value);
        }
      }catch{/* Some older projects store a palette reference instead. */}
    }
    const px=(port,axis=0)=>v(port)*(src.inputs[port]?.unit?dims[axis]:1);
    switch(key){
      case 'node_shape':case 'node_shape_fast':{
        const shape=v(2)==='Regular Polygon'?'Polygon':String(v(2)).replaceAll(' ','_');
        if(E.types[n.type].params.shape?.options.includes(shape))p.shape=shape;
        if(v(15)===0){pair(3,'x','y');pair(3,'w','h',100,2);}
        else if(v(15)===2)p.w=p.h=50;
        else {pair(16,'x','y');pair(17,'w','h');}
        if(Number.isFinite(v(28))){put('w',p.w*v(28));put('h',p.h*v(28));}
        if(n.type==='gear'){
          put('tooth',100*v(26)?.[0]);put('height',100*v(26)?.[1]);
        }else put('inner',(['Line','Donut','Arc'].includes(shape)?v(13):v(5))*100);
        if(shape==='Line'){put('inner',v(34)*100);pair(32,'x','y');}
        if(shape==='Half')pair(Array.isArray(v(40))?40:32,'x','y');
        break;
      }
      case 'node_mk_isoextrude':
        if(n.type==='iso_material'){put('depth',px(1));put('base',px(9));}break;
      case 'node_polar':pair(18,'x','y');put('angle',v(16));break;
      case 'node_color_remove':if(Number.isFinite(v(1)?.[0]))p.target=color(v(1)[0]);break;
      case 'node_stripe':case 'node_checker':put('size',px(1));break;
      case 'node_outline':p.position=['Inside','Outside','Middle'][v(5)]||'Outside';break;
      case 'node_gradient':{
        p.direction=['Linear','Circular','Angular','Diamond'][v(2)]||'Linear';
        put('angle',v(3));pair(6,'x','y');
        try{
          const keys=JSON.parse(v(1)).keys;
          if(!Array.isArray(keys)||!keys.length||keys.length>1024)break;
          put('count',keys.length);
          for(let i=0;i<p.count;i++){
            const key=keys[Math.round(i*(keys.length-1)/Math.max(1,p.count-1))];
            put('at'+i,key.time*100);
            if(Number.isFinite(key.value)){
              p['stop'+i]=color(key.value);
              put('opacity'+i,(key.value>>>24)*100/255);
            }
          }
        }catch{/* Keep mobile stops for unsupported preset formats. */}
        break;
      }
      case 'node_bloom':put('radius',v(1));put('cut',v(2)*100);put('strength',v(3)*100);break;
      case 'node_glow':put('radius',v(2));put('strength',v(3)*100);break;
      case 'node_colorize':if(n.type!=='lookup')gradient(1,'a','b');break;
      case 'node_color_adjust':put('exposure',100*v(10));put('brightness',100*v(1));put('contrast',200*v(2)-100);put('saturation',100+100*v(4));break;
      case 'node_level':put('low',v(1)?.[0]*100);put('high',v(1)?.[1]*100);break;
      case 'node_colors_replace':{
        const a=v(1),b=v(2);
        if(Array.isArray(a)&&Array.isArray(b)){
          put('count',Math.min(a.length,b.length));
          for(let i=0;i<p.count;i++)if(Number.isFinite(a[i])&&Number.isFinite(b[i])){
            p['from'+i]=color(a[i]);p['to'+i]=color(b[i]);
          }
        }
        break;
      }
      case 'node_warp':['TL','TR','BL','BR'].forEach((k,i)=>{
        const xy=v(i+1);put(k+'x',xy?.[0]*100);put(k+'y',xy?.[1]*100);
      });break;
      case 'node_3d_mesh_extrude':put('depth',v(2)?.[2]*dims[1]);break;
      case 'node_3d_transform_image':put('pitch',v(1)?.[1]);put('yaw',v(1)?.[0]);put('angle',v(1)?.[2]);break;
      case 'node_color_replace':
        if(Number.isFinite(v(1)?.[0]))p.target=color(v(1)[0]);
        if(Number.isFinite(v(2)?.[0]))p.color=color(v(2)[0]);
        else if(Number.isFinite(v(2)))p.color=color(v(2));
        break;
      case 'node_threshold':
        if(v(7)&&!v(1))put('cut',v(8)*100);
        p.a=v(17)?'#ffffff':'#000000';p.b=v(17)?'#000000':'#ffffff';break;
      case 'node_line':
        pair(32,'x1','y1');pair(33,'x2','y2');put('width',v(3)?.[0]);gradient(10,'color');break;
      case 'node_transform':pair(2,'x','y');put('scale',100*v(6)?.[0]);break;
      case 'node_offset':put('dx',v(1)*dims[0]);put('dy',v(2)*dims[1]);break;
      case 'node_shadow':put('dx',v(3)?.[0]);put('dy',v(3)?.[1]);break;
      case 'node_tile':put('cols',v(3)?.[0]);put('rows',v(3)?.[1]);break;
      case 'node_grid':put('size',v(2)?.[0]*(src.inputs[2]?.unit?dims[0]:1));put('width',v(26));gradient(5,'a');if(Number.isFinite(v(6)))p.b=color(v(6));break;
      case 'node_particle':if(n.type==='sprite_emitter')break;pair(3,'x','y');put('radius',100*v(3)?.[2]);put('count',v(2)?.[0]*v(5)?.[0]);gradient(12,'color');break;
      case 'node_vignette':pair(15,'x','y');break;
      case 'node_twirl':pair(1,'x','y');put('angle',v(2)*360);break;
      case 'node_displace':
        if(v(5)===0&&Array.isArray(v(2))){
          for(let j=0;j<2;j++)put(j?'dy':'dx',v(2)[j]*v(3)*(src.inputs[2].unit?dims[j]:1)/2);
        }else {put('dx',px(3));put('dy',px(3,1));}
        break;
      case 'node_scatter':
        if(n.type==='radial_repeat'){
          pair(5,'x','y');pair(5,'rx','ry',100,2);
          put('angle',v(4)?.[1]+(v(48)||0));put('count',v(2));
          p.align=v(7)?'Radial':'Fixed';
        }break;
      case 'node_crop':if(Array.isArray(v(1))){
        put('w',100*(1-(v(1)[0]+v(1)[2])/dims[0]));put('h',100*(1-(v(1)[1]+v(1)[3])/dims[1]));
      }break;
      case 'node_2d_extrude':put('depth',px(2));break;
      case 'node_blend':
        p.alpha=v(9)?'Keep background':'Composite';
        p.mode=({3:'Multiply',4:'Color burn',5:'Linear burn',6:'Minimum',8:'Add',9:'Screen',10:'Color dodge',11:'Maximum',
          13:'Overlay',14:'Soft light',15:'Hard light',16:'Vivid light',17:'Linear light',18:'Pin light',20:'Difference',
          21:'Exclusion',22:'Subtract',23:'Divide'})[v(2)]||'Normal';break;
      case 'node_noise_simplex':case 'node_perlin':case 'node_cellular':{
        const scale=v(2)?.[0];
        if(scale>0)put('scale',src.inputs[2]?.unit===1?scale*dims[0]:dims[0]/scale);
        p.a='#000000';p.b='#ffffff';break;
      }
    }
  }
  function animation(n,src,fields,dims,frames,clamp){
    function track(port,key,component,scale=1){
      const input=src.inputs[port],keys=input?.r??input?.raw_value;
      if(!input?.anim||!Array.isArray(keys)||input.from_node!=null)return;
      const spec=E.types[n.type].params[key];
      if(!Number.isFinite(spec?.min))return;
      const points=new Map();
      for(const pair of keys){
        if(!Array.isArray(pair))continue;
        const time=Array.isArray(pair[0])?pair[0][1]:pair[0];
        const value=component==null?pair[1]:pair[1]?.[component];
        if(!Number.isFinite(value)||!Number.isFinite(time))continue;
        const frame=clamp(Array.isArray(pair[0])?time:time*(frames-1),0,frames-1);
        points.set(frame,{frame,key,value:clamp(value*scale,spec.min,spec.max)});
      }
      if(points.size)n.keys=[...(n.keys||[]).filter(k=>k.key!==key),...points.values()].slice(0,1000);
    }
    for(const [key,[i,kind]] of Object.entries(fields))track(i,key,null,kind==='unit'?100:1);
    if(n.type==='transform'||n.type==='shape_fast'){
      const index=n.type==='transform'?2:16;
      const units=src.inputs[index]?.unit;
      track(index,'x',0,[0,false].includes(units)?100/dims[0]:100);
      track(index,'y',1,[0,false].includes(units)?100/dims[1]:100);
      if(index===2)track(6,'scale',0,100);
      else {track(17,'w',0,100);track(17,'h',1,100);}
    }
    if(n.type==='shape_fast'){
      track(28,'w',null,50);track(28,'h',null,50);
      if(src.inputs[15]?.r?.d===0)for(const [i,key] of ['x','y','w','h'].entries())track(3,key,i,100);
    }
    if(n.type==='perlin'){
      track(13,'phase');
      // Desktop can store an end key one frame beyond the loop. Preserve
      // the slope instead of repeating the first pose on the last frame.
      const keys=src.inputs[13]?.r,last=keys?.at?.(-1),prev=keys?.at?.(-2);
      if(last?.[0]?.[1]===frames&&Number.isFinite(prev?.[0]?.[1])&&prev[0][1]<frames-1){
        const end=n.keys?.find(k=>k.key==='phase'&&k.frame===frames-1);
        if(end)end.value=clamp(last[1]-(last[1]-prev[1])/(frames-prev[0][1]),-3600,3600);
      }
    }
    if(n.type==='stripes'){
      track(4,'dx',0,src.inputs[4]?.unit?dims[0]:1);
      track(4,'dy',1,src.inputs[4]?.unit?dims[1]:1);
    }
    if(n.type==='gradient_stops'){
      track(5,'shift',null,100);
      track(6,'x',0,src.inputs[6]?.unit?100:100/dims[0]);
      track(6,'y',1,src.inputs[6]?.unit?100:100/dims[1]);
    }
    if(n.type==='offset'){track(1,'dx',null,dims[0]);track(2,'dy',null,dims[1]);}
    if(n.type==='adjust')track(10,'exposure',null,100);
    if(n.type==='smear')track(1,'size',null,dims[0]);
    if((n.type==='particles'||n.type==='sprite_emitter')&&!n.keys)n.keys=[{frame:0,key:'phase',value:0},{frame:frames-1,key:'phase',value:100}];
  }

  // Collection inputs are explicit demo surfaces. Replace them with references
  // to the selected branch and output when applying the effect to a fresh copy.
  function apply(result,base,selection){
    const {doc,slots}=result;
    if(!slots.length||!result.count)throw Error('No compatible surface input');
    const source=E.validate(base),inputIds=[selection,source.output];
    const nodes=E.order(source,inputIds.slice(0,slots.length)).map(n=>{
      const copy=E.copyNode(n);delete copy.desktopIndex;return copy;
    });
    const map=new Map(slots.map((id,k)=>[id,inputIds[k]]));
    let next=Math.max(...nodes.map(n=>n.id));
    for(const n of doc.nodes){
      if(map.has(n.id))continue;
      const copy=E.copyNode(n);
      if(copy.type==='image'){
        const src=E.bytes(n.rgba),pixels=new Uint8ClampedArray(source.width*source.height*4);
        for(let y=0;y<source.height;y++)for(let x=0;x<source.width;x++){
          const i=(Math.floor(y*doc.height/source.height)*doc.width+Math.floor(x*doc.width/source.width))*4;
          pixels.set(src.subarray(i,i+4),4*(y*source.width+x));
        }
        copy.rgba=pixels;
      }
      copy.id=++next;copy.inputs=n.inputs.map(k=>map.get(k));map.set(n.id,next);
      if(copy.keys)for(const key of copy.keys)key.frame=Math.round(key.frame*((source.frames||24)-1)/Math.max(1,doc.frames-1));
      nodes.push(copy);
    }
    return E.validate({...doc,width:source.width,height:source.height,frames:source.frames||24,fps:source.fps||12,
      variables:source.variables,nodes,output:map.get(doc.output)});
  }
  // newActiveInput is not a uniform socket number across desktop processors.
  function convert(data,queried) {
    if(!Array.isArray(data?.nodes)||(!data.attributes&&!data.versionStr&&!data.version)||!data.nodes.length)throw Error('Not a desktop project');
    const dims=data.attributes?.surface_dimension||[32,32];
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,Math.round(v)));
    const d=E.blank(clamp(dims[0],1,E.limits.edge),clamp(dims[1],1,E.limits.edge));
    d.title='Imported project';
    d.frames=clamp(data.animator?.frames_total||24,1,120);
    d.fps=clamp(data.animator?.framerate||12,1,30);
    d.nodes=[];
    d.desktop=data;
    const values=typeof module==='undefined'?Values:require('./values.js');
    const {read,follow,used}=values.resolver(data,queried);
    const skipped=[], ids=new Map(), pending=[];
    const originals=new Map(data.nodes.map(n=>[n.id,n]));
    const source=port=>{
      if(queried&&port&&typeof port==='object')queried.add(port);
      const id=follow(port)?.from_node,cam=originals.get(id);
      if(cam?.type==='Node_3D_Camera_Set'){
        const subject=follow(cam.inputs?.[8])?.from_node;
        if(originals.get(subject)?.type==='Node_3D_Particle')return subject;
      }
      return id;
    };
    const collection=!data.attributes;
    const fxDifferences=new Map(),edges=new Map(),normals=new Map(),cameras=new Map(),views=new Map(),primary=new Set();
    for(const cam of data.nodes){
      if(cam.type!=='Node_3D_Camera_Set')continue;
      const particle=originals.get(source(cam.inputs[8]));
      if(particle?.type!=='Node_3D_Particle'||originals.get(source(particle.inputs[0]))?.type!=='Node_3D_Mesh_Cube')continue;
      const v=i=>read(particle.inputs[i]),c=i=>read(cam.inputs[i]);
      if(v(8)!==0||c(7)!==1||c(13)!==2||!(c(12)>0)||!Array.isArray(c(14)))continue;
      if(![7,9,12,13,14,16,17,18,21,22,26,27,38,45,55,57].every(i=>Array.isArray(v(i))&&v(i).every(Number.isFinite)))continue;
      // A second camera (often an overhead shadow) shares the emitter,
      // but must not overwrite the color view or drive its normal layer.
      const first=primary.has(particle);
      if(first)views.set(cam.id,Symbol());else primary.add(particle);
      cameras.set(cam.id,particle);
    }
    for(const node of data.nodes)for(const port of node.inputs||[]){
      if(port?.from_index===1&&originals.get(port.from_node)?.type==='Node_FXAA')
        fxDifferences.set(port.from_node,Symbol());
      if(port?.from_index===1&&originals.get(port.from_node)?.type==='Node_Outline')
        edges.set(port.from_node,Symbol());
      if(port?.from_index===1&&originals.get(port.from_node)?.type==='Node_3D_Camera_Set'&&
           (cameras.has(port.from_node)||originals.get(source(originals.get(port.from_node).inputs[8]))?.type==='Node_3D_Mesh_Cube'))
        normals.set(port.from_node,Symbol());
    }
    // A camera normal texture is not interchangeable with its color
    // output. Keep an unsupported normal branch editable, but don't let
    // its fallback RGB image change the exposure of the main pass.
    const unavailable=new Set(),consumers=new Map();
    for(const node of data.nodes)for(const port of node.inputs||[]){
      if(port?.from_node==null)continue;
      if(port.from_index===1&&originals.get(port.from_node)?.type==='Node_3D_Camera_Set'&&!normals.has(port.from_node))
        unavailable.add(node.id);
      if(!consumers.has(port.from_node))consumers.set(port.from_node,[]);
      consumers.get(port.from_node).push(node.id);
    }
    for(const id of unavailable)for(const next of consumers.get(id)||[])unavailable.add(next);
    const root=collection?data.nodes.find(n=>n.type==='Node_Group'&&!n.group)??data.nodes.at(-1):null;
    const final=source({from_node:data.previewNode??root?.id});
    const external=new Map(),slots=[],local=new Set(data.nodes.map(n=>n.id));
    const sprites=new Map();
    function sprite(path){
      const name=typeof path==='string'?path.split('/').at(-1):null;
      const source=globalThis.PCArchive?.images;
      return name&&source&&Object.hasOwn(source,name)?source[name]:null;
    }
    function image(id,asset){
      const n=E.node(id,'image'),pixels=new Uint8ClampedArray(d.width*d.height*4);
      if(asset){
        const [w,h,encoded]=asset,rgba=E.bytes(encoded);
        for(let i=0;i<d.height;i++)for(let j=0;j<d.width;j++){
          const start=4*(Math.floor(i*h/d.height)*w+Math.floor(j*w/d.width));
          pixels.set(rgba.subarray(start,start+4),4*(i*d.width+j));
        }
      }
      n.rgba=pixels;
      return n;
    }
    function surface(port){
      if(queried&&port)queried.add(port);
      const p=follow(port);
      if(p?.from_index===1&&fxDifferences.has(p.from_node))return fxDifferences.get(p.from_node);
      if(p?.from_index===1&&edges.has(p.from_node))return edges.get(p.from_node);
      if(p?.from_index===1&&normals.has(p.from_node))return normals.get(p.from_node);
      if(p?.from_index===0&&views.has(p.from_node))return views.get(p.from_node);
      if(p?.from_index===1000&&originals.get(p.from_node)?.type==='Node_HSV_Channel')
        return source(originals.get(p.from_node).inputs[0]);
      if(!collection)return source(port);
      if(!p||local.has(p.from_node))return p?.from_node;
      const asset=sprite(read(p));
      if(asset){
        if(!sprites.has(asset))sprites.set(asset,Symbol());
        return sprites.get(asset);
      }
      if(p.from_node==null&&![-1,-4].includes(read(p))&&!port?.from_node)return;
      const ref=p.from_node??p;
      if(!external.has(ref))external.set(ref,Symbol());
      return external.get(ref);
    }
    const renderer=typeof module==='undefined'?Fidelity:require('./fidelity.js');
    let generated=data.nodes.length,helpers=0;
    function normalOutput(cam,n,deps){
      if(!normals.has(cam.id))return;
      const normal=E.copyNode(n);normal.id=++generated;delete normal.desktopIndex;
      normal.label='World normals';
      normal.renderParams={...n.renderParams,normals:true};
      if(n.type==='3d_particle')normal.renderParams.sourceId=n.renderParams.sourceId??n.id;
      pending.push({n:normal,src:{id:normals.get(cam.id),type:cam.type},deps,helper:true});
    }
    function lights(cam){
      const c=i=>read(cam.inputs[i]);
      if(![9,39,40,41,42,43,44,45,46].every(k=>Number.isFinite(c(k))))return;
      const rgb=(value,amount)=>[0,8,16].map(s=>(value>>>s&255)*amount/255);
      return {ambient:rgb(c(9),1),sources:[39,43].map(k=>{
        const a=c(k)*Math.PI/180,b=c(k+1)*Math.PI/180;
        return [Math.sin(a)*Math.cos(b),Math.cos(a)*Math.cos(b),Math.sin(b),...rgb(c(k+2),c(k+3))];
      })};
    }
    // Mesh and camera inputs are typed references, not sampled pixels.
    const sceneIds=new Set();
    function include(node){
      if(!node||sceneIds.has(node.id))return;
      sceneIds.add(node.id);
      if(node.type==='Node_3D_Scene')for(const p of node.inputs.slice(1))include(originals.get(source(p)));
      if(node.type==='Node_3D_Mesh_Cylinder'||node.type==='Node_3D_Mesh_Plane'){
        const m=originals.get(source(node.inputs[node.type==='Node_3D_Mesh_Plane'?4:7]));
        if(m?.type==='Node_3D_Material')include(m);
      }
    }
    for(const n of data.nodes){
      const subject=originals.get(source(n.inputs?.[8]));
      if(['Node_3D_Camera','Node_3D_Camera_Set'].includes(n.type)&&
          ['Node_3D_Scene','Node_3D_Mesh_Cylinder','Node_3D_Mesh_Plane'].includes(subject?.type)&&data.nodes.length<=E.maxNodes){
        include(subject);sceneIds.add(n.id);
      }
    }
    for(const particle of cameras.values())include(originals.get(source(particle.inputs[0])));
    function stage(src,type,ports){
      const n=E.node(data.nodes.indexOf(src)+1,type),p=n.p,r=n.renderParams={},v=i=>read(src.inputs[i]);
      n.desktopIndex=n.id-1;n.desktopPorts=ports;n.label=E.types[type].title;
      const assign=(key,x)=>{
        const spec=E.types[type].params[key];
        if(Number.isFinite(x))p[key]=clamp(x,spec.min,spec.max);
      };
      function vector(port,keys){
        const raw=src.inputs[port];
        keys.forEach((key,i)=>{
          assign(key,v(port)?.[i]*100);
          if(raw?.anim&&Array.isArray(raw.r))for(const entry of raw.r.slice(0,64)){
            const f=entry?.[0]?.[1],val=entry?.[1]?.[i];
            if(!Number.isFinite(f)||!Number.isFinite(val))continue;
            const spec=E.types[type].params[key];
            (n.keys??=[]).push({frame:clamp(f,0,d.frames-1),key,value:clamp(val*100,spec.min,spec.max)});
          }
        });
      }
      if(type==='material3d'){
        vector(9,['u','v']);vector(10,['du','dv']);assign('diffuse',v(1)*100);
        if(+v(8)===1)p.sampling='Bilinear';
      }else if(type==='scene3d'){
        r.ports=true;
      }else if(type==='camera3d'){
        vector(14,['fx','fy','fz']);
        for(const [key,i] of Object.entries({pitch:17,yaw:16,zoom:12,distance:18,cut:38}))assign(key,v(i)*100);
        assign('roll',v(15));assign('fov',v(4));
        r.view={focus:v(14),zoom:v(12),yaw:v(16),pitch:v(17),distance:v(18)};
        r.clip=v(5);r.lights=lights(src);
        r.placement=v(13)??2;r.eye=v(0);r.orientation=v(1);
        r.flipNormalX=!!v(34);
        p.cull=['None','CW','CCW'][v(11)]||'None';
        if(v(7)===0)p.projection='Perspective';
        r.initial={...p};
      }else{
        vector(0,['px','py','pz']);vector(2,['sx','sy','sz']);
        r.rotation=v(1);
        // The inspector displays Euler angles. Preserve the exact source
        // representation (including quaternions) until an angle is edited.
        if(Array.isArray(r.rotation)){
          let angles=r.rotation;
          if(angles.length===4){
            const [x,y,z,w]=angles;
            angles=[Math.atan2(2*(w*x+y*z),1-2*(x*x+y*y)),
              Math.asin(Math.max(-1,Math.min(1,2*(w*y-z*x)))),
              Math.atan2(2*(w*z+x*y),1-2*(y*y+z*z))].map(t=>t*180/Math.PI);
          }
          ['rx','ry','rz'].forEach((k,j)=>assign(k,angles[j]));
          r.initialRotation=[p.rx,p.ry,p.rz];
        }
        if(type==='cylinder3d'){
          assign('sides',v(4));assign('segments',v(10));p.caps=v(9)?'On':'Off';r.profile=v(11);
        }else if(type==='plane3d'){
          p.axis=['X','Y','Z'][v(5)]||'Z';p.both=v(6)?'On':'Off';
        }
      }
      return n;
    }
    const feedback=new Map();
    for(const group of data.nodes){
      if(group.type!=='Node_Feedback_Inline'||read(group.inputs[0])===false)continue;
      const input=originals.get(group.attri?.node_in),out=originals.get(group.attri?.node_out);
      const body=originals.get(source(out?.inputs?.[0]));
      if(input&&out&&body&&d.width*d.height<=16384)feedback.set(input.id,{body,out});
    }
    const domainIds=new Set();
    let frameBytes=0;
    for(const [idx,src] of data.nodes.entries()) {
      const key=String(src.type).toLowerCase();
      const inputNode=(node,i)=>originals.get(source(node?.inputs?.[i]));
      function pathOf(node){
        if(node?.type!=='Node_Path')return;
        const points=node.inputs.slice(4,260).map(read).filter(a=>Array.isArray(a)&&a.length>=6&&a.slice(0,6).every(Number.isFinite));
        if(points.length<2)return;
        return {loop:!!read(node.inputs[1]),points:points.map(a=>a.slice(0,6).map((x,i)=>x/dims[i%2]))};
      }
      if(cameras.has(src.id))continue; // emitted together with the shared particle source
      if(key==='node_cache_array'&&d.width*d.height<=16384&&src.attri?.serialize){
        const frames=cached(src);
        const n=E.node(idx+1,'cache_frames');
        if(frames&&(frameBytes+=JSON.stringify(frames).length)<800000){
          n.p.source='Saved';n.renderParams={frames};
        }
        n.desktopIndex=idx;n.desktopPorts=[0];
        n.keys=[{key:'frame',frame:0,value:0},{key:'frame',frame:d.frames-1,value:d.frames-1}];
        pending.push({n,src,deps:[source(src.inputs[0])]});continue;
      }
      if(feedback.has(src.id)){
        const {body,out}=feedback.get(src.id);
        const n=E.node(idx+1,'feedback_in');
        n.desktopIndex=idx;n.desktopPorts=[0];n.renderParams={feedback:data.nodes.indexOf(out)+1};
        n.keys=[{key:'frame',frame:0,value:0},{key:'frame',frame:d.frames-1,value:d.frames-1}];
        pending.push({n,src,deps:[source(src.inputs[0])]});
        const end=E.node(n.renderParams.feedback,'junction');
        end.desktopIndex=end.id-1;end.desktopPorts=[0];end.label='Feedback output';
        pending.push({n:end,src:out,deps:[body.id]});continue;
      }
      if(key==='node_feedback_inline_output'&&[...feedback.values()].some(f=>f.out===src))continue;
      if(sceneIds.has(src.id)){
        const def={node_3d_camera:['camera3d',8],node_3d_camera_set:['camera3d',8],
          node_3d_mesh_plane:['plane3d',4],node_3d_material:['material3d',0],node_3d_mesh_cube:['box3d'],
          node_3d_mesh_cylinder:['cylinder3d',7],node_3d_scene:['scene3d',...src.inputs.map((_,i)=>i).filter(i=>i&&source(src.inputs[i])!=null)]}[key];
        if(def){
          const [type,...ports]=def,n=stage(src,type,ports);
          if(type!=='scene3d'||ports.length)pending.push({n,src,deps:ports.map(i=>surface(src.inputs[i]))});
          continue;
        }
      }
      if(key==='node_3d_camera_set'&&inputNode(src,8)?.type==='Node_3D_Mesh_Cube'){
        const cube=inputNode(src,8),top=source(cube.inputs[5]),wall=source(cube.inputs[8]);
        if(top!=null&&wall!=null){
          const n=E.node(idx+1,'textured_cube');
          n.p.pitch=clamp(read(src.inputs[17])||30,1,89);
          n.p.zoom=clamp((read(src.inputs[12])||.5)*100,1,150);
          n.p.offset=clamp(-(read(cube.inputs[0])?.[2]||0)*100,-100,100);
          n.renderParams={lights:lights(src)};
          normalOutput(src,n,[top,wall]);
          pending.push({n,src,deps:[top,wall]});continue;
        }
      }
      if(key==='node_strand_render'){
        const force=inputNode(src,1),create=force?.type==='Node_Strand_Create'?force:inputNode(force,0);
        const area=inputNode(create,13);
        if(create?.type==='Node_Strand_Create'&&area?.type==='Node_Shape_Polygon'&&Array.isArray(read(area.inputs[5]))&&Array.isArray(read(area.inputs[7]))){
          const n=E.node(idx+1,'strands'),p=n.p,origin=read(area.inputs[5]),size=read(area.inputs[7]);
          n.desktopIndex=idx;
          p.count=clamp(read(create.inputs[1])||32,1,2048);p.seed=clamp(read(create.inputs[10])||0,0,999999);
          p.x=clamp(origin[0]*100,0,100);p.y=clamp(origin[1]*100,0,100);
          p.rx=clamp(size[0]*100,1,100);p.ry=clamp(size[1]*100,1,100);
          p.length=clamp((read(create.inputs[2])?.[1]||3)*(read(create.inputs[3])||1),1,128);
          n.renderParams={colors:renderer.gradient(read(src.inputs[5])),tints:renderer.gradient(read(src.inputs[4])),
            length:read(create.inputs[2]),width:read(src.inputs[2]),thickness:read(src.inputs[3])};
          const angle=read(create.inputs[18]);
          if(read(create.inputs[0])===2&&read(area.inputs[4])===1&&Array.isArray(angle)&&angle[0]===0){
            n.renderParams.sequence=2;
            n.renderParams.endpoint=src.inputs.length<=13;
            n.renderParams.tintShift=read(src.inputs[11])||0;n.renderParams.lengthShift=read(src.inputs[12])||0;
            n.renderParams.scatter=!!read(src.inputs[9]);n.renderParams.children=clamp(read(src.inputs[7])||0,0,16);
            n.renderParams.spread=read(src.inputs[10])||0;
            n.renderParams.meshAngle=angle.slice(1,3);
            n.renderParams.segments=clamp(read(create.inputs[3])||1,1,32);
            n.renderParams.paintSeed=read(src.inputs[6])||0;
            // The inline force has no surface output. Retain its inputs on
            // the render node so seeks can replay the point constraints.
            if(force?.type==='Node_Strand_Force_Apply'){
              const a=i=>read(force.inputs[i]),c=i=>read(create.inputs[i]),port=force.inputs[2];
              const pairs=port?.anim&&Array.isArray(port.r)?port.r:[[[0,0],a(2)]];
              const path=pairs.slice(0,256).filter(k=>Array.isArray(k?.[1])&&k[1].length===2)
                .map(k=>[k[0]?.[1],...k[1]]).filter(k=>k.every(Number.isFinite));
              if(path.length&&[0,1].includes(a(1)))n.renderParams.force={
                frames:d.frames,canvas:dims,shape:a(1),path,relative:!!port.unit,range:a(3),angle:a(4),
                falloff:a(5),strength:a(6),noise:a(7),seed:a(8),frequency:a(9),detail:a(10),
                stretch:c(4),spring:c(8),structure:c(9),rest:c(19),quality:read(src.inputs[8]),
                offset:c(6),relativeOffset:!!create.inputs[6].unit,rotation:read(area.inputs[6])||0
              };
            }
            if(!src.inputs[2]?.attri?.curved)delete n.renderParams.thickness;
          }
          n.keys=[{frame:0,key:'phase',value:0},{frame:d.frames-1,key:'phase',value:100}];
          pending.push({n,src,deps:[]});continue;
        }
      }
      // Frame-based inputs are replayed only for small compositions.
      if(d.width*d.height<=16384&&['node_anim_loop','node_cache_array','node_mk_delay_machine','node_feedback_inline_input'].includes(key)){
        const v=i=>read(src.inputs[i]),n=E.node(idx+1,'frame_history'),p=n.p;
        if(key==='node_anim_loop'&&v(3)&&!v(7)){
          p.start=clamp((v(1)||1)-1,0,119);p.count=clamp(v(2)||d.frames,1,120);
        }else if(key==='node_cache_array'&&v(1)>0&&v(2)-v(1)===1){
          p.mode='Hold';p.start=clamp(v(1)-1,0,119);
        }else if(key==='node_mk_delay_machine'&&v(8)===3&&v(7)===0){
          p.mode='Maximum';p.count=clamp(v(1)||1,1,12);p.step=clamp(v(2)||1,1,120);
        }else if(key==='node_feedback_inline_input'&&inputNode(src,0)?.type==='Node_Particle'){
          const blend=data.nodes.find(m=>m.type==='Node_Blend'&&inputNode(m,0)===src);
          const adjust=blend&&data.nodes.find(m=>m.type==='Node_Color_adjust'&&inputNode(m,0)===blend);
          if(adjust&&read(adjust.inputs[14])===3){
            p.mode='Feedback';p.count=10;p.decay=clamp((read(adjust.inputs[6])&255)*100/255,0,100);
          }else p.mode=null;
        }else p.mode=null;
        if(p.mode){
          n.keys=[{key:'frame',frame:0,value:0},{key:'frame',frame:d.frames-1,value:d.frames-1}];
          pending.push({n,src,deps:[source(src.inputs[0])]});continue;
        }
      }
      if(['node_smoke_domain','node_smoke_add'].includes(key)&&data.nodes.some(node=>node.type==='Node_Smoke_Render'&&
        (inputNode(node,0)===src||inputNode(inputNode(node,0),0)===src)))continue;
      if(key==='node_smoke_render'&&inputNode(src,0)?.type==='Node_Smoke_Add'){
        const add=inputNode(src,0),n=E.node(idx+1,'smoke_density');
        const domain=inputNode(add,0),v=i=>read(domain.inputs[i]),port=add.inputs[5];
        const grid=domain?dimension(domain,dims,read):dims;
        const pair=i=>read(add.inputs[i])?.map?.((x,j)=>add.inputs[i].unit===false||add.inputs[i].unit===0?x/grid[j]:x);
        const point=pair(2),spread=pair(9),velocity=read(add.inputs[7]);
        n.p.x=clamp((point?.[0]??.5)*100,0,100);n.p.y=clamp((point?.[1]??.5)*100,0,100);
        if(domain?.type==='Node_Smoke_Domain'&&read(add.inputs[8])===0&&!inputNode(domain,1)){
          const density=port?.anim&&Array.isArray(port.r)?port.r.slice(0,120)
            .filter(k=>Number.isFinite(k?.[0]?.[1])&&Number.isFinite(k[1])).map(k=>[k[0][1],k[1]]):[[0,read(port)??1]];
          // sh_fd_visualize writes the gradient, multiplying alpha by density
          // only when Transparent is set. An alpha-only consumer is not
          // evidence that the producer emitted a legacy alpha mask.
          const colors=renderer.gradient(read(src.inputs[6]));
          const legacyMask=!src.inputs[6];
          n.desktopIndex=idx;n.label='Smoke Render';
          n.renderParams={legacyMask,sourceBuffer:true,axialMask:true,frames:d.frames,grid,density,enabled:read(add.inputs[3]),
            mask:read(add.inputs[6]),vx:velocity?.[0]||0,aspect:spread?.[1]/spread?.[0]||1,ring:!!read(add.inputs[11]),
            level:read(add.inputs[12]),dt:v(12),boundary:v(11),pressure:v(8),accel:v(6),inertia:v(7),
            material:[v(2),v(3),v(9)],velocity:[v(4),v(5),v(10)],steps:read(src.inputs[4])?read(src.inputs[5]):0,
            colors,remap:read(src.inputs[7]),transparent:!!read(src.inputs[8]),shift:read(src.inputs[9])||0};
        }
        n.p.radius=clamp(spread?.[0]*100||10,1,100);n.p.rise=clamp(-velocity?.[1]*100||0,-100,100);
        n.keys=[{key:'phase',frame:0,value:0},{key:'phase',frame:d.frames-1,value:100}];
        if(n.renderParams){
          const r=n.renderParams;
          if(!domainIds.has(domain.id)){
            const m=E.node(data.nodes.indexOf(domain)+1,'smoke_domain',[],{
              width:clamp(r.grid[0],1,1024),height:clamp(r.grid[1],1,1024),step:clamp(100*r.dt,0,800),
              pressure:clamp(100*r.pressure,0,100),boundary:['Free','Wall','Wrap'][r.boundary]||'Free'});
            m.desktopIndex=m.id-1;
            m.renderParams={material:r.material,velocity:r.velocity,accel:r.accel,inertia:r.inertia};
            pending.push({n:m,src:domain,deps:[]});domainIds.add(domain.id);
          }
          if(!domainIds.has(add.id)){
            const m=E.node(data.nodes.indexOf(add)+1,'smoke_add',[],{...n.p,drift:clamp(100*r.vx,-100,100)});
            m.desktopIndex=m.id-1;m.desktopPorts=[0];m.keys=n.keys.slice();
            m.renderParams={pixelBrush:true,grid,point,spread,initial:{x:n.p.x,y:n.p.y,radius:n.p.radius},density:r.density,enabled:r.enabled,mask:r.mask,ring:r.ring,level:r.level,aspect:r.aspect};
            pending.push({n:m,src:add,deps:[domain.id]});domainIds.add(add.id);
          }
          r.linkedDomain=true;n.desktopPorts=[0];
        }
        pending.push({n,src,deps:n.renderParams?[add.id]:[]});continue;
      }
      if(key==='node_flood_fill'&&Array.isArray(read(src.inputs[4]))){
        const n=E.node(idx+1,'flood_region'),point=read(src.inputs[4]);
        n.p.x=clamp(point[0]*100/dims[0],0,100);n.p.y=clamp(point[1]*100/dims[1],0,100);
        n.p.tolerance=clamp((read(src.inputs[6])||0)*100,0,100);
        if(read(src.inputs[18])===0)n.renderParams={fill:read(src.inputs[5])};
        pending.push({n,src,deps:[source(src.inputs[0])]});continue;
      }
      if(key==='node_de_corner'){
        const n=E.node(idx+1,'de_corner');pending.push({n,src,deps:[source(src.inputs[0])]});continue;
      }
      if(key==='node_3d_camera'&&inputNode(src,8)?.type==='Node_3D_Scene'){
        const scene=inputNode(src,8),cylinder=inputNode(scene,1),plane=inputNode(scene,2),material=inputNode(cylinder,7);
        if(cylinder?.type==='Node_3D_Mesh_Cylinder'&&plane?.type==='Node_3D_Mesh_Plane'&&material?.type==='Node_3D_Material'){
          const n=E.node(idx+1,'polygon_wall');
          n.desktopIndex=idx;n.label='3D Camera';
          n.p.sides=clamp(read(cylinder.inputs[4])||6,3,32);n.p.pitch=clamp(read(src.inputs[17])||30,1,89);
          n.p.zoom=clamp((read(src.inputs[12])||.75)*100,1,150);
          const triplet=(node,i,def=[0,0,0])=>{
            const a=read(node.inputs[i]);
            return Array.isArray(a)&&a.length>=def.length&&a.slice(0,def.length).every(Number.isFinite)?a.slice(0,def.length):def;
          };
          n.p.yaw=clamp(read(src.inputs[16])||0,-180,180);
          const pitch=read(src.inputs[17])||30;
          n.renderParams={fraction:pitch-Math.round(pitch),pos:triplet(cylinder,0),floor:triplet(plane,0),focus:triplet(src,14),
            tile:triplet(material,9,[1,1]),shift:triplet(material,10,[0,0]),
            alphaCut:read(src.inputs[38])||0,planeAxis:read(plane.inputs[5])??2,
            cull:read(src.inputs[11]),floorBoth:!!read(plane.inputs[6]),floorRotation:read(plane.inputs[1]),
            rotation:read(cylinder.inputs[1]),
            profile:read(cylinder.inputs[11])||[],segments:clamp(read(cylinder.inputs[10])||1,1,32)};
          function scaleKeys(node,key,component,min){
            const port=node.inputs[2],keys=port?.r;
            const val=read(port)?.[component];
            if(Number.isFinite(val))n.p[key]=clamp(val*100,min,200);
            if(port?.anim&&Array.isArray(keys))n.keys=[...(n.keys||[]),...keys.filter(k=>Number.isFinite(k?.[0]?.[1])&&Number.isFinite(k[1]?.[component])).slice(0,64)
              .map(k=>({frame:clamp(k[0][1],0,d.frames-1),key,value:clamp(100*k[1][component],min,200)}))];
          }
          scaleKeys(cylinder,'scale',0,1);scaleKeys(cylinder,'height',2,0);scaleKeys(plane,'floorScale',0,0);
          pending.push({n,src,deps:[source(material.inputs[0]),source(plane.inputs[4])]});continue;
        }
      }
      if(key==='node_line'||key==='node_scatter'&&src.inputs?.[0]?.r?.d?.type==='dynaDraw_circle_fill'){
        const path=inputNode(src,key==='node_line'?7:19);
        const list=path?.type==='Node_Path_Bridge'?inputNode(path,0):null;
        const paths=(list?.type==='Node_Path_Array'?list.inputs.slice(0,16).map((_,i)=>inputNode(list,i)):[path]).map(pathOf).filter(Boolean);
        if(paths.length){
          const line=key==='node_line',n=E.node(idx+1,line?'path_stroke':'path_cloud');
          n.desktopIndex=idx;
          n.renderParams={paths,steps:clamp(read(path?.inputs?.[1])||1,1,64),
            bridge:path?.type==='Node_Path_Bridge',smooth:!!read(path?.inputs?.[2])};
          if(line){
            adapt(key,src,n,dims,read,clamp);
            const v=i=>read(src.inputs[i]);
            Object.assign(n.renderParams,{start:v(8)?.[0]||0,shift:v(9)||0,invert:!!v(25),limit:!!v(26),
              variable:!!src.inputs[3]?.attri?.curved,widthCurve:v(11),keys:renderer.gradient(v(10)),
              dash:!!v(46),pattern:v(44),dashShift:v(45)||0});
            const keys=src.inputs[8]?.r;
            if(Array.isArray(keys))n.keys=keys.slice(0,128).filter(t=>Number.isFinite(t?.[0]?.[1])&&Number.isFinite(t?.[1]?.[1]))
              .map(t=>({key:'end',frame:clamp(t[0][1],0,d.frames-1),value:clamp(t[1][1]*100,0,100)}));
          }else renderer.pathOptions(n,i=>read(src.inputs[i]));
          pending.push({n,src,deps:[]});continue;
        }
      }
      if(key==='node_mk_fall'&&Array.isArray(read(src.inputs[3]))){
        const n=E.node(idx+1,'particles');
        renderer.falling(n,i=>read(src.inputs[i]),dims);
        n.keys=[{frame:0,key:'phase',value:0},{frame:d.frames-1,key:'phase',value:100}];
        pending.push({n,src,deps:[]});continue;
      }
      if(key==='node_revert'){
        const upstream=originals.get(source(src.inputs?.[0]));
        if(upstream?.type==='Node_Particle'){
          const n=E.node(idx+1,'particles');
          adapt('node_particle',upstream,n,dims,read,clamp);
          renderer.emitter(n,i=>read(upstream.inputs[i]),dims,d.frames,undefined,upstream.inputs[27]);
          n.label='Particles · reverse';
          n.keys=[{frame:0,key:'phase',value:100},{frame:d.frames-1,key:'phase',value:0}];
          pending.push({n,src,deps:[]});continue;
        }
      }
      if(key==='node_image'&&sprite(read(src.inputs?.[0]))||key==='node_canvas'&&src.attri?.frames===1){
        const n=E.node(idx+1,'image');
        pending.push({n,src,deps:[],asset:key==='node_image'?sprite(read(src.inputs[0])):null});continue;
      }
      if(!Object.hasOwn(mappings,key)||!Array.isArray(src.inputs)){
        skipped.push(String(src.type));continue;
      }
      if(key==='node_composite'&&src.inputs.length>4){
        const layers=[];
        for(let i=4;i<src.inputs.length;i+=8){
          const id=source(src.inputs[i]);
          if(id!=null)layers.push({i,id,order:Number(read(src.inputs[i+7]))||0});
        }
        layers.sort((a,b)=>a.order-b.order);
        if(!layers.length){skipped.push(String(src.type));continue;}
        let previous;
        for(const [k,{i,id}] of layers.entries()){
          const pos=read(src.inputs[i+1]),scale=read(src.inputs[i+3]),size=src.inputs[i+1]?.unit? [1,1]:dims;
          const number=(value,def,min,max)=>Number.isFinite(value)?clamp(value,min,max):def;
          const p={x:number(pos?.[0]*100/size[0],50,0,100),y:number(pos?.[1]*100/size[1],50,0,100),
            angle:number(read(src.inputs[i+2]),0,-180,180)};
          const last=k===layers.length-1;
          const next=last?src.id:Symbol();
          const anchor=read(src.inputs[i+6]),layer=originals.get(id);
          const dim=/^Node_(Shape|Solid|Grid|Stripe)$/.test(layer?.type)?dimension(layer,dims,read):dims;
          const factors=dim.map((v,j)=>v/dims[j]*(scale?.[j]??1));
          for(const [j,key] of ['x','y'].entries()){
            p[key]=number(100*(pos?.[j]/size[j]+(.5-(anchor?.[j]??.5))*factors[j]),p[key],0,100);
          }
          const sx=number(factors[0]*100,100,1,400);
          if(!k)p.scale=sx;
          else Object.assign(p,{sx,sy:number(factors[1]*100,100,1,500),opacity:number(read(src.inputs[i+5])*100,100,0,100)});
          const n=E.node(last?idx+1:++generated,k?'composite':'transform',[],p);
          n.label='Composite · '+(k+1);
          if(last&&k)n.desktopIndex=idx;
          pending.push({n,src:last?src:{id:next,type:src.type},deps:k?[previous,id]:[id],helper:!last});
          previous=next;
        }
        continue;
      }
      const type=key==='node_particle'&&['Node_Shape','Node_Grey_Alpha','Node_Cache_Array'].includes(inputNode(src,0)?.type)?'sprite_emitter':
        key==='node_scatter'&&read(src.inputs[6])===1&&read(src.inputs[9])===0?'radial_repeat':
        key==='node_colorize'&&source(src.inputs[11])!=null?'lookup':
        key==='node_mk_isoextrude'&&[0,3,5,6].every(i=>source(src.inputs[i])!=null)?'iso_material':
        key==='node_shape'&&read(src.inputs[2])==='Gear'?'gear':mappings[key][0];
      const fields=fieldsFor(key,type,src);
      if(key==='node_scatter'&&['dynaDraw_circle','dynaDraw_circle_fill'].includes(src.inputs[0]?.r?.d?.type)&&source(src.inputs[13])!=null){
        const n=E.node(idx+1,'pixel_cloud');n.desktopIndex=idx;
        renderer.configure(n,src,i=>read(src.inputs[i]),dims,dims);
        if(Number.isFinite(read(src.inputs[2])))n.p.count=clamp(read(src.inputs[2]),1,10000);
        pending.push({n,src,deps:[source(src.inputs[13])]});continue;
      }
      const n=E.node(idx+1,type);
      n.desktopIndex=idx;
      const effect=effectPorts[key],active=src.inputs[effect?.active];
      if(active&&!active.anim&&read(active)===false)n.bypass=true;
      for(const [name,[i,kind]] of Object.entries(fields)) {
        const v=read(src.inputs[i]);
        if(!Number.isFinite(v))continue;
        const param=E.types[type].params[name];
        n.p[name]=kind==='color'?color(v):clamp(kind==='unit'?v*100:v,param.min,param.max);
      }
      adapt(key,src,n,dims,read,clamp);
      // Preserve the original frame times (including the loop endpoint).
      // Only mapped scalar and vector controls are sampled here. A dynamic
      // surface connection always takes precedence over a local animation.
      const controls=E.types[type].tracks,tracks={},first=new Map();
      for(const [name,i] of Object.entries(controls||{})){
        const port=src.inputs[i],raw=port?.r??port?.raw_value;
        if(!port?.anim||!Array.isArray(raw)||port.from_node!=null||port.global_use)continue;
        const points=new Map();
        for(const pair of raw.slice(0,256)){
          const f=Array.isArray(pair?.[0])?pair[0][1]:pair?.[0]*(d.frames-1);
          const v=pair?.[1];
          if(Number.isFinite(f)&&(Number.isFinite(v)||Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)))
            points.set(f,[f,...[v].flat()]);
        }
        if(points.size){
          const list=[...points.values()].sort((a,b)=>a[0]-b[0]);
          tracks[name]=list;
          first.set(i,list[0].length===2?list[0][1]:list[0].slice(1));
        }
      }
      renderer.configure(n,src,i=>first.get(i)??read(src.inputs[i]),dims,dimension(src,dims,read));
      for(const [name,list] of Object.entries(tracks)){
        const v=n.renderParams?.[name],len=Array.isArray(v)?3:2;
        if(v!=null&&list.every(p=>p.length===len)){
          (n.renderParams.tracks??={})[name]=list;
          queried?.add(src.inputs[controls[name]]);
        }
      }
      animation(n,src,fields,dims,d.frames,clamp);
      if((key==='node_color_adjust'||key==='node_transform')&&src.inputs[key==='node_transform'?14:9]?.anim){
        const i=key==='node_transform'?14:9,keys=src.inputs[i].r;
        if(Array.isArray(keys)){
          const alpha=E.node(++generated,'multiply_alpha'),mid=Symbol();
          animation(alpha,src,{strength:[i,'unit']},dims,d.frames,clamp);
          if(alpha.keys){
            const deps=[surface(src.inputs[0])];
            pending.push({n,src:{id:mid,type:src.type},deps});
            pending.push({n:alpha,src,deps:[mid],helper:true});
            continue;
          }
        }
      }


      if(key==='node_particle'&&Array.isArray(read(src.inputs[3]))){
        let sprite=inputNode(src,0);
        if(sprite?.type==='Node_Cache_Array')sprite=inputNode(sprite,0);
        if(sprite?.type==='Node_Grey_Alpha')sprite=inputNode(sprite,0);
        if(sprite?.type==='Node_Threshold')sprite=inputNode(sprite,0);
        renderer.emitter(n,i=>read(src.inputs[i]),dims,d.frames,dimension(sprite,dims,read),src.inputs[27]);
        const cache=inputNode(src,0);
        if(n.renderParams&&cache?.type==='Node_Cache_Array'&&read(src.inputs[22])===2&&d.width*d.height<=16384){
          const start=Math.max(0,(read(cache.inputs[1])||1)-1),end=read(cache.inputs[2]),step=Math.max(1,read(cache.inputs[3])||1);
          const last=end>0?Math.min(end,d.frames):d.frames;
          if(start<last){
            const r=n.renderParams;
            if(sprite?.type==='Node_Smoke_Render')r.sprite=dimension(inputNode(inputNode(sprite,0),0),dims,read);
            // Animated sprite arrays use node_particle's four enum choices.
            // Preserve older static sprite operators and their blend modes.
            r.sequence=2;r.mode=clamp(r.mode??0,0,3);
            r.animation={start,step,length:1+Math.floor((last-1-start)/step),stretch:!!read(src.inputs[49]),
              end:read(src.inputs[26]),uniform:read(src.inputs[24])===0,period:read(src.inputs[52]),duration:read(src.inputs[51])};
          }
        }
        if(n.renderParams?.source===3&&read(src.inputs[24])===1){
          const path=pathOf(inputNode(src,55));
          if(path)n.renderParams.spawnPath=path;
        }
      }
      if(key==='node_3d_particle'){
        const mesh=originals.get(source(src.inputs[0]));
        const size=read(mesh?.inputs?.[2]);
        if(Array.isArray(size)&&size.every(Number.isFinite)&&size.length>=3){
          n.p.size=clamp(Math.abs(size[0])*100,1,40);
          n.p.stretch=clamp(100*Math.abs(size[2])/(Math.abs(size[0])||1),10,250);
        }
        const colors=renderer.gradient(read(src.inputs[25]));
        if(colors.length){
          n.renderParams={colors};
          const life=read(src.inputs[12]),delay=read(src.inputs[5]),amount=read(src.inputs[7]);
          n.p.count=clamp((amount?.[0]||1)*(life?.[0]||1)/(delay||1),1,100);
        }
        n.keys=[{frame:0,key:'phase',value:5},{frame:d.frames-1,key:'phase',value:100}];
      }
      if(key==='node_flip_group_inline'){
        const members=data.nodes.filter(m=>m.ictx===src.id);
        function get(type,i){return read(members.find(m=>m.type==='Node_FLIP_'+type)?.inputs?.[i]);}
        function set(name,v){
          const spec=E.types[n.type].params[name];
          if(Number.isFinite(v))n.p[name]=clamp(v,spec.min,spec.max);
        }
        const spawn=get('Spawner',2),velocity=get('Spawner',6);
        set('x',100*spawn?.[0]);set('y',100*spawn?.[1]);set('rate',get('Spawner',5));
        set('seed',get('Spawner',9));set('vx',velocity?.[0]*10);set('vy',velocity?.[1]*10);
        set('flip',get('Domain',3)*100);set('gravity',get('Domain',7)*10);
        n.keys=[{frame:0,key:'steps',value:1},{frame:d.frames-1,key:'steps',value:45}];
      }
      if(src.renamedManual&&typeof src.name==='string')n.label=src.name.slice(0,40);
      const ports=type==='lookup'?[0,11]:type==='iso_material'?[0,3,5,6]:key==='node_normal_light'?[1]:key==='node_3d_mesh_extrude'?[4]:key==='node_3d_transform_image'?[4]:key==='node_pixel_math'?[0,2]:key==='node_override_channel'?[0,1,2,3,4].filter(i=>!i||src.inputs[i]?.from_node!=null):[0,1];
      if(key==='node_override_channel')n.p.channel=['Red','Green','Blue','Alpha'][ports[1]-1]||'Red';
      const deps=E.types[n.type].inputs.map((_,i)=>surface(src.inputs[ports[i]]));
      // Common Node_Processor stages. Store only non-neutral operations so
      // ordinary filters retain their GPU path. Mapped Mix is applied once.
      if(effect&&type===mappings[key][0]){
        const bits=read(src.inputs[effect.channel]),mix=read(src.inputs[effect.mix]);
        const mask=src.inputs[effect.mask],hasMask=mask?.from_node!=null;
        const channels=Number.isInteger(bits)?bits&15:15;
        const field=Object.keys(fields).find(k=>fields[k][0]===effect.mix);
        const ratio=Number.isFinite(mix)?Math.max(0,Math.min(1,mix)):1;
        if(hasMask||channels!==15||(!field&&ratio!==1)){
          n.renderParams={...n.renderParams,effect:{channels,ratio,field,
            invert:!!read(src.inputs[effect.invert]),alpha:!!mask?.attri?.mask_alpha_only,
            feather:effect.invert?Math.max(0,Math.min(32,Number(read(src.inputs[effect.invert+1]))||0)):0}};
        }
      }
      if(type==='combine_rgb'||type==='combine_hsv'){
        const rgb=type==='combine_rgb',array=read(src.inputs[rgb?7:4]);
        if(rgb)n.p.sampling=read(src.inputs[4])===1?'Greyscale':'Channel value';
        else n.p.space=read(src.inputs[6])===1?'HSL':'HSV';
        const arr=array?inputNode(src,rgb?8:5):null;
        n.renderParams={maps:[]};
        if(array)n.renderParams.arrayInput=true;
        for(const [name,[i]] of Object.entries(E.types[type].maps)){
          const port=array&&i<4?(arr?.type==='Node_Array'?arr.inputs[i+2]:null):src.inputs[i];
          if(port?.from_node==null)continue;
          const id=surface(port);
          if(id!=null){n.renderParams.maps.push(name);deps.push(id);}
        }
        const base=rgb&&read(src.inputs[5]);
        if(Array.isArray(base)&&base.length===2&&base.every(Number.isFinite)){
          n.p.base=clamp(base[0]*100,0,100);n.renderParams.end=base[1];
        }
      }
      const r=n.renderParams;
      if(r&&(r.effect||r.brightOn!=null||r.corner!=null||r.lattice||r.amount&&type==='random_shape'||r.mapMode!=null)){
        for(const [name,[i]] of Object.entries(E.types[type].maps||{})){
          const port=src.inputs[i];
          if(port?.from_node==null)continue;
          const id=surface(port);
          if(id==null)continue;
          (r.maps??=[]).push(name);deps.push(id);
        }
        if(r.separate&&!r.maps?.includes('axis')&&[1,2].includes(r.mapMode)){
          n.bypass=true;n.label='Missing second map';
        }
      }
      if(key==='node_color_adjust'&&src.inputs[8]?.from_node!=null){
        const mask=surface(src.inputs[8]);
        if(mask!=null){
          const id=Symbol(),mix=E.node(++generated,'mask_mix');
          if(unavailable.has(mask)){mix.bypass=true;mix.label='Mask needs camera normals';}
          mix.renderParams={invert:!!read(src.inputs[16]),alpha:!!src.inputs[8].attri?.mask_alpha_only};
          pending.push({n,src:{id,type:src.type},deps,helper:true});
          pending.push({n:mix,src,deps:[deps[0],id,mask]});continue;
        }
      }
      if(type==='fxaa'){
        // Preserve the inexpensive final preview on older graphs at default
        // settings. Intermediate color and difference passes need the full filter.
        if(!consumers.has(src.id)&&!r.maps&&!r.tracks&&r.corner===.5&&r.channels===15&&r.maskMix===1&&n.p.strength===100)
          r.fast=true;
        if(fxDifferences.has(src.id)){
          const diff=E.copyNode(n);diff.id=++generated;delete diff.desktopIndex;
          diff.label='FXAA difference';diff.renderParams.difference=true;
          pending.push({n:diff,src:{id:fxDifferences.get(src.id),type:src.type},deps,helper:true});
        }
      }
      if(edges.has(src.id)){
        const outline=E.copyNode(n);outline.id=++generated;delete outline.desktopIndex;
        outline.outputOf=n.id;outline.label='Outline only';outline.renderParams={...n.renderParams,only:true,start:clamp(read(src.inputs[8])||0,0,32)};
        pending.push({n:outline,src:{id:edges.get(src.id),type:src.type},deps,helper:true});
      }
      if(type==='sprite_emitter'&&inputNode(src,0)?.type==='Node_Cache_Array'&&!(inputNode(src,0).attri?.serialize&&d.width*d.height<=16384))deps[0]=source(inputNode(src,0).inputs[0]);
      if(key==='node_solid'&&src.inputs[3]?.from_node!=null){
        const matte=surface(src.inputs[3]);
        if(matte!=null){
          const id=Symbol(),mask=E.node(++generated,'mask');
          mask.p.channel=src.inputs[3].attri?.mask_alpha_only?'Alpha':'Luminance';
          pending.push({n,src:{id,type:src.type},deps:[],helper:true});
          pending.push({n:mask,src,deps:[id,matte]});continue;
        }
      }
      // Keep the source port numbers through the optimizer. In particular
      // a flipped Blend and an alpha-only override have nontrivial order.
      n.desktopPorts=ports.slice(0,E.types[n.type].inputs.length);
      if(key==='node_blend'&&read(src.inputs[15])){deps.reverse();n.desktopPorts.reverse();}
      pending.push({n,src,deps});
    }
    for(const [id,src] of cameras){
      const cam=originals.get(id),n=pending.find(a=>a.src===src)?.n;
      if(!n)continue;
      const v=i=>read(src.inputs[i]),c=i=>read(cam.inputs[i]);
      const size=read(originals.get(source(src.inputs[0])).inputs[2]);
      const path=originals.get(source(src.inputs[35]));
      const followPoints=path?.type==='Node_Path_3D'?(path.inputs||[]).slice(4,260).map(read)
        .filter(a=>Array.isArray(a)&&a.length>=3&&a.every(Number.isFinite)).map(a=>a.slice(0,9)):[];
      const switches=i=>src.inputs[i]?.anim&&Array.isArray(src.inputs[i].r)?src.inputs[i].r.slice(0,240)
        .filter(k=>Number.isFinite(k?.[0]?.[1])&&typeof k[1]==='boolean').map(k=>[k[0][1],k[1]]).sort((a,b)=>a[0]-b[0]):[];
      const emitter={enableKeys:switches(2),triggerKeys:switches(4),follow:!!v(34),followPoints,pathLoop:!!read(path?.inputs?.[1]),pathRange:v(56)||[0,0,1,1],pathCurve:v(36),
        groundMode:v(44)??1,previewPhysics:true,billboard:!!v(32),blend:v(28)||0,enabled:!!v(2),mode:v(3),trigger:!!v(4),delay:v(5),duration:v(6),amount:v(7),
        origin:v(9),shape:v(30),span:v(27),quaternion:v(57),life:v(12),speed:v(13),accel:v(14),
        speedCurve:v(15),radialSpeed:v(16),rotation:v(17),spin:v(18),spinCurve:v(19),align:!!v(54),
        axes:v(21),scale:v(22),curve:v(23),aspect:Math.abs(size?.[1]/size?.[0])||1,
        tint:renderer.gradient(v(24)),gradient:renderer.gradientMode(v(25)),index:v(26).slice(0,256),
        selection:src.inputs[26].attri?.array_select||0,alpha:v(55),alphaCurve:v(53),
        physics:!!v(37),gravity:v(38),floor:!!v(43),ground:v(45),bounce:v(46),friction:v(47),
        frames:d.frames,loop:!!v(31),warm:v(58)};
      const params={...n.renderParams,sequence:2,vertexTransform:false,emitter,simulate:false,projectScale:true,cameraIndex:data.nodes.indexOf(cam),
        view:{focus:c(14),zoom:c(12),pitch:c(17),yaw:c(16),distance:c(18)},lights:lights(cam)};
      const camera=stage(cam,'camera3d',[8]),alternate=views.has(id);
      camera.renderParams.initial={...camera.p};
      if(alternate)camera.renderParams.alternate=true;
      if(!alternate){
        const mesh=source(src.inputs[0]);
        n.renderParams={...params,mesh:true,meshSize:size.map(v=>Math.round(100*v))};
        n.desktopPorts=[0];pending.find(a=>a.n===n).deps=[mesh];
        for(const item of pending){
          if(item.n.type==='mask_mix'&&item.deps[0]===src.id){
            item.n.renderParams.cameraSource=n.id;item.n.label='Camera highlights';
          }
          item.deps=item.deps.map(v=>v===src.id?id:v);
        }
      }
      pending.push({n:camera,src:alternate?{...cam,id:views.get(id)}:cam,deps:[src.id]});
      if(normals.has(id)){
        const normal=E.copyNode(camera);normal.id=++generated;delete normal.desktopIndex;
        normal.label='World normals';normal.p.pass='Normals';
        Object.assign(normal.renderParams,{normals:true,sourceId:n.id,cameraId:camera.id});
        pending.push({n:normal,src:{id:normals.get(id),type:cam.type},deps:[src.id],helper:true});
      }
    }
    // Prefer the requested output's ancestors when a device has a low node cap.
    const byId=new Map(pending.map(a=>[a.src.id,a]));
    const relevant=new Set(),stack=[final];
    while(stack.length){
      const id=stack.pop();
      if(id==null||relevant.has(id))continue;
      relevant.add(id);
      if(byId.has(id))stack.push(...byId.get(id).deps);
    }
    if(pending.length>E.maxNodes)pending.sort((a,b)=>Number(relevant.has(b.src.id))-Number(relevant.has(a.src.id)));
    for(const [asset,id] of sprites){
      const n=E.node(++generated,'image');n.label='Bundled sprite';
      pending.unshift({n,src:{id,type:'Node_Image'},deps:[],asset,helper:true});
    }
    for(const id of [...external.values()].slice(0,2)){
      const masked=pending.some(a=>a.n.type==='mask'&&a.deps[1]===id);
      const n=masked?E.node(++generated,'gradient_stops',[],{direction:'Circular',count:3,at1:75,at2:78,opacity2:0}):
        E.node(++generated,slots.length?'checker':'gradient');
      n.label=slots.length?'Second input · demo':'First input · demo';
      d.nodes.push(n);slots.push(n.id);ids.set(id,n.id);
    }
    const assets=new Map();
    const limit=Math.min(E.maxNodes,pending.length+slots.length);
    while(pending.length&&d.nodes.length<limit) {
      const before=d.nodes.length;
      for(let i=0;i<pending.length&&d.nodes.length<limit;) {
        const {n,src,deps}=pending[i];
        const inputs=deps.map(id=>id==null?undefined:ids.get(id));
        if(inputs.some(id=>!id)){i++;continue;}
        if(n.type==='image')assets.set(n,pending[i].asset);
        if(pending[i].helper)helpers++;
        n.inputs=inputs;d.nodes.push(n);ids.set(src.id,n.id);pending.splice(i,1);
      }
      if(before===d.nodes.length)break;
    }
    // Preserve smaller generated textures through filters and blends.
    // A camera or 3D projection begins a new surface at project size.
    const textureSizes=new Map();
    for(const n of d.nodes){
      const src=data.nodes[n.desktopIndex];
      let size;
      if(src&&n.type==='recursive_subdiv')size=dimension({inputs:[src.inputs[1]]},dims,read);
      else if(src&&['random_shape','noise','perlin','gradient_stops','shape_fast','grid','stripes','flat'].includes(n.type))
        size=dimension(src,dims,read);
      else if(['level','blend','shadow','colors_replace','ramp','threshold','poster','displace','outline','mask','grey_alpha','polar','transform'].includes(n.type))
        size=textureSizes.get(n.inputs[0]);
      if(size&&size[0]*size[1]<d.width*d.height&&size[0]<=d.width&&size[1]<=d.height){
        n.renderParams={...n.renderParams,textureSize:size};
        textureSizes.set(n.id,size);
      }
    }
    for(const {src,helper} of pending)if(!helper)skipped.push(String(src.type));
    const count=d.nodes.length-helpers-slots.length;
    if(!d.nodes.length)d.nodes.push(E.node(1,'flat'));
    d.output=final!=null&&ids.get(final)||d.nodes[d.nodes.length-1].id;
    const peak=(typeof module==='undefined'?Resources:require('./resources.js')).liveCount(E.order(d));
    const pixels=Math.min(E.limits.budget/(4*peak),E.limits.assets/(4*assets.size));
    if(d.width*d.height>pixels){
      const ratio=Math.sqrt(pixels/(d.width*d.height));
      d.width=Math.max(1,Math.floor(d.width*ratio));
      d.height=Math.max(1,Math.floor(d.height*ratio));
    }
    for(const [n,asset] of assets)n.rgba=image(n.id,asset).rgba;
    return {doc:E.validate(d),skipped,count,slots,outputMapped:final!=null&&ids.has(final),folded:used.size};
  }
  // Export an uncompressed JSON copy as accepted by readProjectFileContent.
  // Patch only static inputs of original nodes. Preserve every other desktop field.
  function particleCamera(doc,n,enabled){
    const r=n.renderParams;
    if(!r?.emitter||r.normals||r.sourceId||enabled===r.simulate)return;
    if(enabled)r.fastCount=n.p.count;
    else r.cameraCount=n.p.count;
    r.simulate=enabled;
    n.p.count=enabled?r.cameraCount??100:r.fastCount??n.p.count;
    const first=n.keys?.find(k=>k.key==='phase'&&k.frame===0);
    if(first){
      if(enabled)r.fastPhase=first.value;else r.cameraPhase=first.value;
      first.value=enabled?r.cameraPhase??0:r.fastPhase??5;
    }
    for(const m of doc.nodes)if(m.type==='mask_mix'&&m.renderParams?.cameraSource===n.id){
      if(enabled)m.renderParams.fastMix=m.p.mix;else m.renderParams.cameraMix=m.p.mix;
      m.p.mix=enabled?m.renderParams.cameraMix??100:m.renderParams.fastMix??100;
    }
  }
  function patch(d) {
    const data=JSON.parse(JSON.stringify(d.desktop));
    const orig=convert(data).doc;
    function socket(id){
      let n=d.nodes.find(v=>v.id===id);
      for(let i=0;i<d.nodes.length&&n?.type==='junction';i++)
        n=d.nodes.find(m=>m.id===n.inputs[0]);
      if(!n)return;
      if(n.outputOf)return {from_node:data.nodes[d.nodes.find(v=>v.id===n.outputOf)?.desktopIndex]?.id,from_index:1};
      if(n.type==='camera3d'&&n.renderParams?.cameraId){
        const cam=d.nodes.find(q=>q.id===n.renderParams.cameraId);
        return {from_node:data.nodes[cam?.desktopIndex]?.id,from_index:1};
      }
      if(n.type==='3d_particle'&&!n.renderParams?.mesh&&n.renderParams?.cameraIndex!=null)
        return {from_node:data.nodes[n.renderParams.cameraIndex]?.id,from_index:n.renderParams.normals?1:0};
      return {from_node:data.nodes[n.desktopIndex]?.id,from_index:0};
    }
    let changes=0;
    for(const n of d.nodes) {
      if(!Number.isInteger(n.desktopIndex))continue;
      const src=data.nodes[n.desktopIndex];
      const base=orig.nodes.find(v=>v.desktopIndex===n.desktopIndex);
      if(!base||base.type!==n.type)continue;
      for(const [j,i] of (base.desktopPorts||[]).entries()){
        const port=src.inputs[i];
        if(!port||port.from_node==null||n.inputs[j]===base.inputs[j])continue;
        const link=socket(n.inputs[j]);
        if(link?.from_node==null||link.from_node===src.id)continue;
        if(port.from_node!==link.from_node||port.from_index!==link.from_index){
          Object.assign(port,link,{from_tag:0});changes++;
        }
      }
      if(n.cacheOutput!==undefined&&src.attri&&src.attri.cache!==n.cacheOutput){
        src.attri.cache=n.cacheOutput;changes++;
      }
      const active=src.inputs[effectPorts[String(src.type).toLowerCase()]?.active];
      if(!!n.bypass!==!!base.bypass&&typeof active?.r?.d==='boolean'&&!active.anim&&active.from_node==null){
        active.r.d=!n.bypass;changes++;
      }
      const r=n.renderParams||{},initial=base.renderParams||{};
      const filter=n.type==='outline'?r.filter:n.type==='edge_detect'?r.sides:null;
      if(filter?.length===9&&JSON.stringify(filter)!==JSON.stringify(initial.filter||initial.sides)){
        src.attri={...src.attri,filter:filter.map(Number)};changes++;
      }
      const literal={threshold:{brightOn:1,brightSoft:3,maskMix:5,alphaOn:7,alphaSoft:9,channels:10,invertMask:11,adaptive:15,radius:16,
          brightInvert:17,alphaInvert:18,applyAlpha:19,multiply:20,brightCurve:21,alphaCurve:22},fxaa:{corner:2,channels:4,maskMix:6,invertMask:7},region_fill:{inner:6,original:7,tolerance:13},
        recursive_subdiv:{phase:2,source:4,palette:5,hue:6,saturation:7,value:8,colorSeed:9,splits:13,gapCurve:14},
        random_shape:{aa:2,uvMix:4,amount:5,range:6,forms:7,offset:8,mirror:9,corners:10,cut:11,cutSize:12,cutOffset:13,polar:14,cutMirror:15},
        outline:{antialias:6,border:7,start:8,crop:12,profile:18,threshold:19,highRes:20},
        displace:{channels:12,invertMask:13,maskMix:9,separate:16,uvMix:23,strengthCurve:25,strength:3,middle:4,mapMode:5,iterate:6,blendMode:11,iterations:18,fade:19,reposition:20,repeat:21,mix:27,angle:28,stopEmpty:29},
        strands:{width:2,thickness:3,paintSeed:6,children:7,scatter:9,spread:10,tintShift:11,lengthShift:12},
        path_cloud:{alpha:12,shift:21,distance:22,wiggle:33,step:36,snap:37,radial:39,anchor:40,window:45,
          offset:50,scaleOffset:54,scaleRange:57,hueShift:58},
        path_stroke:{shift:9,widthCurve:11,invert:25,limit:26,pattern:44,dashShift:45,dash:46},
        perlin:{uvMix:17,lattice:2,tile:4,colored:6,rotation:11,frequency:14,decay:15,mode:20,input:21,output:22}};
      const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
      function write(i,value,target=src){
        const port=target.inputs[i],raw=port?.r??port?.raw_value;
        if(raw?.d==null||port.from_node!=null||port.anim||port.global_use||value==null||eq(raw.d,value))return;
        raw.d=value;changes++;
      }
      if(n.type==='combine_rgb'&&n.p.sampling!==base.p.sampling)write(4,Number(n.p.sampling==='Greyscale'));
      if(n.type==='combine_hsv'&&n.p.space!==base.p.space)write(6,Number(n.p.space==='HSL'));
      function unitPair(i,key,linear=false){
        const port=src.inputs[i],val=r[key],original=(port?.r??port?.raw_value)?.d;
        if(!Array.isArray(original)||!Array.isArray(val)||eq(val,initial[key]))return;
        const dims=data.attributes?.surface_dimension||[32,32];
        write(i,val.map((x,j)=>linear?x/(port.unit&&Math.abs(original[j])<=1?dims[j]:1):x*(port.unit?1:dims[j])));
      }
      const linked=(node,i)=>data.nodes.find(q=>q.id===node?.inputs[i]?.from_node);
      const updateFields=(map,ratio=1)=>{
        for(const [key,i] of Object.entries(map))if(n.p[key]!==base.p[key])write(i,n.p[key]/ratio);
      };
      function vector(i,keys){
        if(!keys.some(k=>n.p[k]!==base.p[k]))return;
        const old=src.inputs[i]?.r?.d;
        write(i,keys.map((k,j)=>n.p[k]===base.p[k]&&old?.[j]!=null?old[j]:n.p[k]/100));
      }
      if(n.type==='camera3d'){
        updateFields({pitch:17,yaw:16,zoom:12,distance:18,cut:38},100);updateFields({roll:15,fov:4});
        vector(14,['fx','fy','fz']);
        for(const [k,i] of Object.entries({clip:5,placement:13,eye:0,orientation:1,flipNormalX:34}))
          if(!eq(r[k],initial[k]))write(i,r[k]);
        if(n.p.cull!==base.p.cull)write(11,['None','CW','CCW'].indexOf(n.p.cull));
        if(n.p.projection!==base.p.projection)write(7,Number(n.p.projection==='Orthographic'));
      }
      if(n.type==='material3d'){
        vector(9,['u','v']);vector(10,['du','dv']);updateFields({diffuse:1},100);
        if(n.p.sampling!==base.p.sampling)write(8,Number(n.p.sampling==='Bilinear'));
      }
      if(['box3d','plane3d','cylinder3d'].includes(n.type)){
        vector(0,['px','py','pz']);vector(2,['sx','sy','sz']);
        const keys=['rx','ry','rz'];
        if(keys.some(k=>n.p[k]!==base.p[k])){
          const e=keys.map(k=>n.p[k]);
          if(initial.rotation?.length===4){
            const [x,y,z]=e.map(a=>a*Math.PI/360);
            const [sx,sy,sz]=[x,y,z].map(Math.sin),[cx,cy,cz]=[x,y,z].map(Math.cos);
            write(1,[sx*cy*cz-cx*sy*sz,cx*sy*cz+sx*cy*sz,cx*cy*sz-sx*sy*cz,cx*cy*cz+sx*sy*sz]);
          }else write(1,e);
        }
        if(n.type==='cylinder3d'){
          updateFields({sides:4,segments:10});
          if(n.p.caps!==base.p.caps)write(9,n.p.caps==='On');
        }else if(n.type==='plane3d'){
          if(n.p.axis!==base.p.axis)write(5,['X','Y','Z'].indexOf(n.p.axis));
          if(n.p.both!==base.p.both)write(6,n.p.both==='On');
        }
      }
      if(n.type==='polygon_wall'){
        const scene=linked(src,8),mesh=linked(scene,1),plane=linked(scene,2),mat=linked(mesh,7);
        for(const [node,fields] of [[src,{focus:14,cull:11,alphaCut:38}],[mesh,{pos:0,rotation:1,segments:10,profile:11}],
          [mat,{tile:9,shift:10}],[plane,{floor:0,floorBoth:6,planeAxis:5,floorRotation:1}]]){
          if(node)for(const [k,i] of Object.entries(fields))if(!eq(r[k],initial[k]))write(i,r[k],node);
        }
        if(n.p.pitch!==base.p.pitch)write(17,n.p.pitch+(r.fraction||0));
        if(n.p.yaw!==base.p.yaw)write(16,n.p.yaw);
        if(n.p.zoom!==base.p.zoom)write(12,n.p.zoom/100);
        if(mesh&&n.p.sides!==base.p.sides)write(4,n.p.sides,mesh);
        for(const [node,j] of [[mat,0],[plane,1]]){
          const port=node?.inputs[j?4:0],link=socket(n.inputs[j]);
          if(port&&n.inputs[j]!==base.inputs[j]&&link?.from_node!=null){Object.assign(port,link,{from_tag:0});changes++;}
        }
      }
      if(n.type==='smoke_domain'){
        updateFields({pressure:8,step:12},100);
        if(n.p.boundary!==base.p.boundary)write(11,['Free','Wall','Wrap'].indexOf(n.p.boundary));
        if(n.p.width!==base.p.width||n.p.height!==base.p.height){
          const dims=data.attributes?.surface_dimension||[32,32];
          write(0,[n.p.width,n.p.height].map((v,i)=>src.inputs[0].attri?.use_project_dimension?v/dims[i]:v));
        }
      }
      if(n.type==='smoke_add'){
        const units=(i,j)=>[false,0].includes(src.inputs[i]?.unit)?r.grid[j]:1;
        if(n.p.x!==base.p.x||n.p.y!==base.p.y)write(2,['x','y'].map((k,j)=>
          n.p[k]===base.p[k]?src.inputs[2].r.d[j]:units(2,j)*n.p[k]/100));
        if(n.p.rise!==base.p.rise||n.p.drift!==base.p.drift)write(7,[n.p.drift/100,-n.p.rise/100]);
        if(n.p.radius!==base.p.radius)write(9,[units(9,0)*n.p.radius/100,units(9,1)*n.p.radius*r.aspect/100]);
        if(n.p.amount!==base.p.amount)write(5,n.p.amount*(r.density?.[0]?.[1]??1)/100);
      }
      if(n.type==='smoke_density'){
        const add=linked(src,0),domain=linked(add,0);
        if(domain&&add){
          for(const [node,fields] of [[src,{steps:5,remap:7,transparent:8,shift:9}],
            [add,{enabled:3,mask:6,ring:11,level:12}],[domain,{dt:12,boundary:11,pressure:8,accel:6,inertia:7}]]){
            for(const [k,i] of Object.entries(fields))if(!eq(r[k],initial[k]))write(i,r[k],node);
          }
          for(const [k,ids] of [['material',[2,3,9]],['velocity',[4,5,10]]])
            if(!eq(r[k],initial[k]))ids.forEach((id,j)=>write(id,r[k][j],domain));
          if(n.p.x!==base.p.x||n.p.y!==base.p.y)write(2,[n.p.x/100,n.p.y/100],add);
          if(n.p.rise!==base.p.rise||r.vx!==initial.vx)write(7,[r.vx,-n.p.rise/100],add);
          if(n.p.radius!==base.p.radius||r.aspect!==initial.aspect)write(9,[n.p.radius/100,n.p.radius*r.aspect/100],add);
        }
      }
      if(n.type==='sprite_emitter'){
        if(r.mode!==initial.mode)write(73,r.mode);
        if(!eq(r.animSpeed,initial.animSpeed))write(23,r.animSpeed);
        if(r.animation?.stretch!==initial.animation?.stretch)write(49,r.animation.stretch);
        if(r.animation?.end!==initial.animation?.end)write(26,r.animation.end);
      }
      if(n.type==='region_fill'&&!eq(r.palette,initial.palette))write(2,r.palette);
      if(n.type==='threshold'){
        for(const [k,i] of [['useBright',3],['useAlpha',9]])if(r[k]!=null&&r[k]!==initial[k]){
          const port=src.inputs[i];port.attri={...port.attri,curved:r[k]};changes++;
        }
        if(!eq(r.alpha,initial.alpha))write(8,r.alpha);
        if(!eq(r.bright,initial.bright))write(2,r.bright);
      }
      if(n.type==='region_fill'&&r.expand!==initial.expand)
        write(14,r.legacySeed&&r.expand<=1?!!r.expand:r.expand);
      if(n.type==='strands'&&r.force&&initial.force){
        const input=(node,i)=>data.nodes.find(t=>t.id===node?.inputs[i]?.from_node);
        const field=input(src,1),create=input(field,0),area=input(create,13);
        if(field?.type==='Node_Strand_Force_Apply'&&create?.type==='Node_Strand_Create'){
          for(const [key,index] of Object.entries({shape:1,range:3,angle:4,falloff:5,strength:6,noise:7,seed:8,frequency:9,detail:10}))
            if(!eq(r.force[key],initial.force[key]))write(index,r.force[key],field);
          for(const [key,index] of Object.entries({stretch:4,spring:8,structure:9,rest:19,offset:6}))
            if(!eq(r.force[key],initial.force[key]))write(index,r.force[key],create);
          if(r.force.quality!==initial.force.quality)write(8,r.force.quality);
          if(area&&r.force.rotation!==initial.force.rotation)write(6,r.force.rotation,area);
        }
      }
      const spec=E.types[n.type];
      for(const [name,[i]] of Object.entries(spec.maps||{})){
        const port=src.inputs[i],k=r.maps?.indexOf(name)??-1,j=initial.maps?.indexOf(name)??-1;
        if(!port||port.global_use||port.anim||initial.arrayInput&&i<4)continue;
        if(k<0){
          if(j>=0){
            delete port.from_node;delete port.from_index;delete port.from_tag;changes++;
          }
          continue;
        }
        const target=n.inputs[spec.inputs.length+k];
        if(j>=0&&base.inputs[spec.inputs.length+j]===target)continue;
        const layer=d.nodes.find(m=>m.id===target),id=data.nodes[layer?.desktopIndex]?.id;
        if(id!=null&&id!==src.id){Object.assign(port,{from_node:id,from_index:0,from_tag:0});changes++;}
      }
      if(n.type==='3d_particle'&&r.emitter&&initial.emitter){
        const fields={enabled:2,mode:3,trigger:4,delay:5,duration:6,amount:7,origin:9,life:12,speed:13,
          accel:14,speedCurve:15,radialSpeed:16,rotation:17,spin:18,spinCurve:19,axes:21,scale:22,curve:23,
          index:26,span:27,blend:28,shape:30,loop:31,billboard:32,follow:34,pathRange:56,pathCurve:36,
          physics:37,gravity:38,floor:43,groundMode:44,ground:45,
          bounce:46,friction:47,alphaCurve:53,align:54,alpha:55,quaternion:57,warm:58};
        for(const [k,i] of Object.entries(fields))if(!eq(r.emitter[k],initial.emitter[k]))write(i,r.emitter[k]);
        const mesh=linked(src,0);
        if(mesh?.type==='Node_3D_Mesh_Cube'&&(n.p.size!==base.p.size||n.p.stretch!==base.p.stretch||r.emitter.aspect!==initial.emitter.aspect))
          write(2,[n.p.size/100,n.p.size*r.emitter.aspect/100,n.p.size*n.p.stretch/10000],mesh);
        const cam=data.nodes[initial.cameraIndex];
        if(cam?.type==='Node_3D_Camera_Set'&&r.view)
          for(const [k,i] of Object.entries({zoom:12,focus:14,yaw:16,pitch:17,distance:18}))
            if(!eq(r.view[k],initial.view[k]))write(i,r.view[k],cam);
        if(r.emitter.selection!==initial.emitter.selection){
          const p=src.inputs[26];p.attri={...p.attri,array_select:r.emitter.selection};changes++;
        }
      }
      if(n.type==='perlin'){
        unitPair(1,'origin');
        r.ranges?.forEach((v,j)=>{if(!eq(v,initial.ranges?.[j]))write(7+j,v);});
      }
      if(n.type==='displace'){
        if(r.alphaOnly!=null&&r.alphaOnly!==initial.alphaOnly&&src.inputs[8]){
          const p=src.inputs[8];p.attri={...p.attri,mask_alpha_only:r.alphaOnly};changes++;
        }
        unitPair(26,'center');unitPair(2,'position',true);
        if(n.p.edge!==base.p.edge)write(7,['Clear','Clamp','Wrap'].indexOf(n.p.edge));
      }
      const curvePort={recursive_subdiv:12,displace:3,path_stroke:3}[n.type];
      const flag=n.type==='path_stroke'?'variable':'curved';
      if(curvePort&&src.inputs[curvePort]&&r[flag]!=null&&r[flag]!==initial[flag]){
        const port=src.inputs[curvePort];
        port.attri={...port.attri,curved:r[flag]};changes++;
      }
      if(n.type==='recursive_subdiv'){
        if(n.p.width!==base.p.width){write(10,!!n.p.width);if(n.p.width)write(12,n.p.width);}
        if(n.p.b!==base.p.b)write(11,parseInt('ff'+n.p.b.slice(5,7)+n.p.b.slice(3,5)+n.p.b.slice(1,3),16));
      }
      // Keep gradient interpolation metadata and any per-stop extensions.
      const stops={strands:{tints:4,colors:5},path_stroke:{keys:10},path_cloud:{keys:11},pixel_cloud:{keys:11},'3d_particle':{colors:25,tint:24}};
      for(const [name,i] of Object.entries(stops[n.type]||{})){
        const selected=name==='tint'?r.emitter:r,previous=name==='tint'?initial.emitter:initial;
        if(!selected?.[name]?.length||eq(selected[name],previous?.[name]))continue;
        const port=src.inputs[i];
        try{
          const g=JSON.parse((port.r??port.raw_value).d);
          g.keys=selected[name].map(([time,value],j)=>({...g.keys[j],time,value}));
          write(i,JSON.stringify(g));
        }catch{/* A non-literal gradient is preserved by the original graph. */}
      }
      for(const [name,i] of Object.entries(literal[n.type]||{})){
        const port=src.inputs[i],raw=port?.r??port?.raw_value;
        if(!raw||raw.d==null||port.from_node!=null||port.anim||port.global_use||r[name]==null||
          JSON.stringify(r[name])===JSON.stringify(initial[name]))continue;
        raw.d=typeof raw.d==='number'&&typeof r[name]==='boolean'?Number(r[name]):r[name];changes++;
      }
      const fields=fieldsFor(String(src.type).toLowerCase(),n.type,src);
      for(const [name,[i,kind]] of Object.entries(fields)) {
        const input=src.inputs[i],v=n.p[name];
        const raw=input?.r??input?.raw_value;
        if(!Number.isFinite(raw?.d)||input.from_node!=null||input.anim||input.global_use||
          n.keys?.some(k=>k.key===name)||n.expressions?.[name]||v===base.p[name])continue;
        raw.d=kind==='color'?((raw.d&0xff000000)|parseInt(v.slice(5,7)+v.slice(3,5)+v.slice(1,3),16))>>>0:
          kind==='unit'?v/100:v;
        changes++;
      }
    }
    return {data,changes};
  }
  // Re-import the changed source, retaining independent mobile edits and
  // rejecting ambiguous helper-ID changes instead of silently losing work.
  function reconcile(d,data){
    const previous=convert(d.desktop).doc,next=convert(data).doc;
    const before=new Map(previous.nodes.map(n=>[n.id,n])),after=new Map(next.nodes.map(n=>[n.id,n]));
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    function merge(a,b,c){
      if(same(a,b))return c;
      if(same(a,c)||same(b,c))return b;
      if([a,b,c].every(v=>v&&typeof v==='object'&&!Array.isArray(v))){
        const out={};
        for(const k of new Set([...Object.keys(a),...Object.keys(b),...Object.keys(c)])){
          if(['__proto__','constructor','prototype'].includes(k))throw Error('Invalid setting name');
          const v=merge(a[k],b[k],c[k]);if(v!==undefined)out[k]=v;
        }
        return out;
      }
      return c;
    }
    const nodes=d.nodes.map(n=>{
      const a=before.get(n.id),b=after.get(n.id);
      if(!a&&!b)return n;
      if(!a||!b||a.type!==b.type||a.type!==n.type)throw Error('Changed topology. Open an edited copy instead.');
      if(n.type==='image')return n;
      return merge(a,n,b);
    });
    if(next.nodes.some(n=>!before.has(n.id)))throw Error('New render layers. Open an edited copy instead.');
    return E.validate({...d,nodes,desktop:data});
  }
  // Edit data only. Never invoke expressions, callbacks or object methods
  // supplied by a project. Bound structured edits independently of the file.
  function setting(text,previous){
    if(text.length>262144)throw Error('Setting exceeds 256 KiB');
    const value=JSON.parse(text);
    function check(x,depth){
      if(depth>24||typeof x==='number'&&!Number.isFinite(x))throw Error('Invalid setting');
      if(x&&typeof x==='object'){
        for(const k of Object.keys(x)){
          if(['__proto__','constructor','prototype'].includes(k))throw Error('Invalid setting name');
          check(x[k],depth+1);
        }
      }
    }
    check(value,0);
    if(previous!=null&&(value==null||typeof value!==typeof previous||Array.isArray(value)!==Array.isArray(previous)))
      throw Error('Keep the original value type');
    return value;
  }
  // Desktop group instances take their widget definitions from the corresponding
  // Group Input nodes. Never infer widget types from a saved numeric value.
  function inputDescriptor(spec,n,i,lookup){
    const fixed=spec?.ports?.[i];
    if(fixed)return fixed;
    if(i>=spec?.repeatFrom)return spec.repeat[(i-spec.repeatFrom)%Object.keys(spec.repeat).length];
    const type=n.type.toLowerCase();
    if(type==='node_array'&&i>=2)return ['Item '+(i-1),['Any','Surface','Float','Color','Text'][n.inputs[0]?.r?.d]||'Any'];
    if(type==='node_switch'&&i>=4)return [(i%2?'Value ':'Case ')+(Math.floor(i/2)-1),i%2?'Any':n.inputs[2]?.r?.d?'Text':'Float'];
    if(!['node_group','node_canvas_group','node_pixel_builder'].includes(type))return;
    const input=lookup(n.attri?.custom_input_list?.[type==='node_pixel_builder'?i-4:i]);
    if(input?.type!=='Node_Group_Input')return;
    const get=k=>input.inputs?.[k]?.r?.d??input.inputs?.[k]?.raw_value?.d;
    const mode=get(0),id=get(2),label=input.name||'Input '+(i+1),meta={};
    let kind=['Int','Float','Bool','Color','Surface','Path','Curve','Text','Object','Node',null,'Any',
      'Pathnode','Particle','Rigid','SDomain','Struct','Strands','Mesh','Trigger',null,'D3Mesh','D3Light',
      'D3Camera','D3Scene','D3Material',null,'PCXNode','AudioBit','FDomain','SDF','Gradient','Font','Tileset'][id];
    if(!kind)return;
    if(id===3&&mode===1)kind='Palette';
    if(id===0||id===1){
      const prefix=id===0?'I':'';
      kind=[kind,prefix+'Range','Rotation','RotRange',prefix+'Slider',prefix+'Range','Padding',
        prefix+'Vec'+(2+(get(4)||0)),'VecRange','Area',id===0?'EButton':'Seed','EScroll','Seed'][mode]||kind;
      const range=get(1),step=get(7);
      if([4,5].includes(mode)&&Array.isArray(range)&&range.length===2&&range.every(Number.isFinite)&&range[0]<range[1])
        meta.bounds=[...range,Number.isFinite(step)&&step>0?step:.01];
      if(id===0&&[10,11].includes(mode)&&typeof get(3)==='string'&&get(3).length<=2048)
        meta.options=get(3).split(',').map(x=>x.trim());
    }
    return [label,kind,meta];
  }
  return {inputDescriptor,read,convert,apply,patch,reconcile,mappings,particleCamera,setting};
})();
if(typeof module!=='undefined')module.exports=Desktop;
