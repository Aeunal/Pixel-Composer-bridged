'use strict';
// Read the same offset and zlib payload as scripts/load_function/readProjectFileContent.
const Desktop=(()=>{
  const E=typeof module==='undefined'?Engine:require('./engine.js');
  const {mappings}=typeof module==='undefined'?Registry:require('./registry.js');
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
    return JSON.parse(new TextDecoder().decode(body).replace(/\0+$/,''));
  }
  const color=v=>'#'+[0,8,16].map(shift=>((v>>>shift)&255).toString(16).padStart(2,'0')).join('');
  function dimension(src,dims,read){
    const port=src?.inputs?.[0],size=read(port);
    return dims.map((v,i)=>Number.isFinite(size?.[i])&&size[i]>0?
      Math.max(1,Math.round(size[i]*(port.attri?.use_project_dimension?v:1))):v);
  }
  function fieldsFor(key,type,src){
    if(type==='radial_repeat')return {count:[2]};
    if(type==='lookup')return {mix:[4,'unit']};
    if(type==='gear')return {color:[10,'color'],angle:[27],sides:[25],inner:[13,'unit'],taper:[43,'unit']};
    if(type==='iso_material')return {angle:[7],...(!src.inputs[1]?.unit?{depth:[1]}:{})};
    return mappings[key][1];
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
      [a,b].forEach((field,j)=>put(field,raw[j+offset]*k/(src.inputs[port]?.unit===0?dims[j]:1)));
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
    const px=(port,axis=0)=>v(port)*(src.inputs[port]?.unit===1?dims[axis]:1);
    switch(key){
      case 'node_shape':case 'node_shape_fast':{
        const shape=String(v(2)).replaceAll(' ','_');
        if(E.types[n.type].params.shape?.options.includes(shape))p.shape=shape;
        if(v(15)===0){pair(3,'x','y');pair(3,'w','h',100,2);}
        else if(v(15)===2)p.w=p.h=50;
        else {pair(16,'x','y');pair(17,'w','h');}
        if(Number.isFinite(v(28))){put('w',p.w*v(28));put('h',p.h*v(28));}
        if(n.type==='gear'){
          put('tooth',100*v(26)?.[0]);put('height',100*v(26)?.[1]);
        }else put('inner',(['Line','Donut','Arc'].includes(shape)?v(13):v(5))*100);
        if(shape==='Half')pair(40,'x','y');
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
      case 'node_colorize':if(n.type!=='lookup')gradient(1,'a','b');break;
      case 'node_color_adjust':put('brightness',100*v(1));put('contrast',200*v(2)-100);put('saturation',100+100*v(4));break;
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
      case 'node_3d_transform_image':put('pitch',v(1)?.[0]);put('yaw',v(1)?.[1]);put('angle',v(1)?.[2]);break;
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
      case 'node_offset':put('dx',px(1));put('dy',px(2,1));break;
      case 'node_shadow':put('dx',v(3)?.[0]);put('dy',v(3)?.[1]);break;
      case 'node_tile':put('cols',v(3)?.[0]);put('rows',v(3)?.[1]);break;
      case 'node_grid':put('size',v(2)?.[0]*(src.inputs[2]?.unit?dims[0]:1));put('width',v(26));gradient(5,'a');if(Number.isFinite(v(6)))p.b=color(v(6));break;
      case 'node_particle':pair(3,'x','y');put('radius',100*v(3)?.[2]);put('count',v(2)?.[0]*v(5)?.[0]);gradient(12,'color');break;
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
      if(points.size)n.keys=[...(n.keys||[]),...points.values()].slice(0,1000);
    }
    for(const [key,[i,kind]] of Object.entries(fields))track(i,key,null,kind==='unit'?100:1);
    if(n.type==='transform'||n.type==='shape_fast'){
      const index=n.type==='transform'?2:16;
      const units=src.inputs[index]?.unit;
      track(index,'x',0,units===0?100/dims[0]:100);
      track(index,'y',1,units===0?100/dims[1]:100);
      if(index===2)track(6,'scale',0,100);
      else {track(17,'w',0,100);track(17,'h',1,100);}
    }
    if(n.type==='shape_fast'){
      track(28,'w',null,50);track(28,'h',null,50);
      if(src.inputs[15]?.r?.d===0)for(const [i,key] of ['x','y','w','h'].entries())track(3,key,i,100);
    }
    if(n.type==='threshold'&&src.inputs[7]?.r?.d)track(8,'cut',null,100);
    if(n.type==='smear')track(1,'size',null,dims[0]);
    if(n.type==='particles'&&!n.keys)n.keys=[{frame:0,key:'phase',value:0},{frame:frames-1,key:'phase',value:100}];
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
  function convert(data) {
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
    const {read,follow,used}=values.resolver(data);
    const skipped=[], ids=new Map(), pending=[];
    const originals=new Map(data.nodes.map(n=>[n.id,n]));
    const source=port=>{
      const id=follow(port)?.from_node,cam=originals.get(id);
      if(cam?.type==='Node_3D_Camera_Set'){
        const subject=follow(cam.inputs?.[8])?.from_node;
        if(originals.get(subject)?.type==='Node_3D_Particle')return subject;
      }
      return id;
    };
    const collection=!data.attributes;
    const edges=new Map();
    for(const node of data.nodes)for(const port of node.inputs||[]){
      if(port?.from_index===1&&originals.get(port.from_node)?.type==='Node_Outline')
        edges.set(port.from_node,Symbol());
    }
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
      const p=follow(port);
      if(p?.from_index===1&&edges.has(p.from_node))return edges.get(p.from_node);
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
    let generated=data.nodes.length,helpers=0;
    for(const [idx,src] of data.nodes.entries()) {
      const key=String(src.type).toLowerCase();
      if(key==='node_revert'){
        const upstream=originals.get(source(src.inputs?.[0]));
        if(upstream?.type==='Node_Particle'){
          const n=E.node(idx+1,'particles');
          adapt('node_particle',upstream,n,dims,read,clamp);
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
      const type=key==='node_scatter'&&read(src.inputs[6])===1&&read(src.inputs[9])===0?'radial_repeat':
        key==='node_colorize'&&source(src.inputs[11])!=null?'lookup':
        key==='node_mk_isoextrude'&&[0,3,5,6].every(i=>source(src.inputs[i])!=null)?'iso_material':
        key==='node_shape'&&read(src.inputs[2])==='Gear'?'gear':mappings[key][0];
      const fields=fieldsFor(key,type,src);
      if(key==='node_scatter'&&['dynaDraw_circle','dynaDraw_circle_fill'].includes(src.inputs[0]?.r?.d?.type)&&source(src.inputs[13])!=null){
        const n=E.node(idx+1,'pixel_cloud');
        (typeof module==='undefined'?Fidelity:require('./fidelity.js')).configure(n,src,i=>read(src.inputs[i]),dims,dims);
        if(Number.isFinite(read(src.inputs[2])))n.p.count=clamp(read(src.inputs[2]),1,10000);
        pending.push({n,src,deps:[source(src.inputs[13])]});continue;
      }
      const n=E.node(idx+1,type);
      n.desktopIndex=idx;
      for(const [name,[i,kind]] of Object.entries(fields)) {
        const v=read(src.inputs[i]);
        if(!Number.isFinite(v))continue;
        const param=E.types[type].params[name];
        n.p[name]=kind==='color'?color(v):clamp(kind==='unit'?v*100:v,param.min,param.max);
      }
      adapt(key,src,n,dims,read,clamp);
      const renderer=typeof module==='undefined'?Fidelity:require('./fidelity.js');
      renderer.configure(n,src,i=>read(src.inputs[i]),dims,dimension(src,dims,read));
      animation(n,src,fields,dims,d.frames,clamp);
      if(key==='node_3d_particle'){
        const mesh=originals.get(source(src.inputs[0]));
        const size=read(mesh?.inputs?.[2]);
        if(Array.isArray(size)&&size.every(Number.isFinite)&&size.length>=3){
          n.p.size=clamp(Math.abs(size[0])*100,1,40);
          n.p.stretch=clamp(100*Math.abs(size[2])/(Math.abs(size[0])||1),10,250);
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
      if(edges.has(src.id)){
        const outline=E.copyNode(n);outline.id=++generated;delete outline.desktopIndex;
        outline.label='Outline only';outline.renderParams={only:true};
        pending.push({n:outline,src:{id:edges.get(src.id),type:src.type},deps,helper:true});
      }
      if(key==='node_solid'&&src.inputs[3]?.from_node!=null){
        const matte=surface(src.inputs[3]);
        if(matte!=null){
          const id=Symbol(),mask=E.node(++generated,'mask');
          mask.p.channel=src.inputs[3].attri?.mask_alpha_only?'Alpha':'Luminance';
          pending.push({n,src:{id,type:src.type},deps:[],helper:true});
          pending.push({n:mask,src,deps:[id,matte]});continue;
        }
      }
      if(key==='node_blend'&&read(src.inputs[15]))deps.reverse();
      pending.push({n,src,deps});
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
  function patch(d) {
    const data=JSON.parse(JSON.stringify(d.desktop));
    const orig=convert(data).doc;
    let changes=0;
    for(const n of d.nodes) {
      if(!Number.isInteger(n.desktopIndex))continue;
      const src=data.nodes[n.desktopIndex];
      const base=orig.nodes.find(v=>v.desktopIndex===n.desktopIndex);
      if(!base||base.type!==n.type)continue;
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
  return {read,convert,apply,patch,mappings};
})();
if(typeof module!=='undefined')module.exports=Desktop;
