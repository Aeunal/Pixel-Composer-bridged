'use strict';
// A project owns one editable graph and its subproject boundaries. Rendered
// ports are transient, immutable RGBA buffers, never copied into project JSON.
const Parts=(()=>{
  const E=typeof module==='undefined'?Engine:require('./engine.js');
  const key=n=>n.part||0;
  function describe(d){
    const groups=new Map(),byId=new Map(d.nodes.map(n=>[n.id,n]));
    for(const n of d.nodes){
      const id=key(n);
      if(!groups.has(id))groups.set(id,{id,name:d.parts?.[id]||'Composition',members:[],inputs:[],outputs:new Set()});
      const g=groups.get(id);g.members.push(n.id);
      if(n.id===d.output||n.expose===true)g.outputs.add(n.id);
    }
    for(const n of d.nodes){
      const g=groups.get(key(n));
      for(const id of [n.outputOf,n.renderParams?.sourceId,n.renderParams?.cameraId,n.renderParams?.feedback])if(id&&byId.has(id)&&key(byId.get(id))!==g.id)
        throw Error('Keep all outputs of one node together');
      n.inputs.forEach((id,i)=>{
        const parent=groups.get(key(byId.get(id)));
        if(g===parent)return;
        if(['scene3d','box3d','cylinder3d','plane3d','material3d','3d_particle','smoke_domain','smoke_add'].includes(byId.get(id).type))
          throw Error('Split on an RGBA cable after the camera or before the material.');
        parent.outputs.add(id);
        g.inputs.push({from:parent.id,source:id,target:n.id,port:i});
      });
    }
    const sorted=[],active=new Set();
    function visit(g){
      if(active.has(g))throw Error('Subprojects form a cycle. Choose a single surface boundary.');
      if(sorted.includes(g))return;
      active.add(g);for(const link of g.inputs)visit(groups.get(link.from));active.delete(g);
      if(!g.outputs.size)g.outputs.add(g.members.at(-1));
      sorted.push(g);
    }
    groups.forEach(visit);
    return sorted;
  }
  function partition(d,ids,name){
    const selected=new Set(ids);
    for(const n of d.nodes){
      const ref=n.outputOf||n.renderParams?.sourceId;
      if(ref&&selected.has(n.id))selected.add(ref);
    }
    for(const n of d.nodes)if(selected.has(n.outputOf)||selected.has(n.renderParams?.sourceId))selected.add(n.id);
    if(!selected.size||selected.size>=d.nodes.length)throw Error('Select some, but not all, nodes');
    let part=1;
    while(d.nodes.some(n=>n.part===part))part++;
    if(part>E.maxNodes)throw Error('Too many subprojects');
    const next={...d,parts:{...d.parts,[part]:name.trim().slice(0,40)||'Subproject '+part},
      nodes:d.nodes.map(n=>selected.has(n.id)?{...n,part}:n)};
    describe(next);
    d.parts=next.parts;d.nodes=next.nodes;
    return part;
  }
  // Expand an independent instance into editable nodes. Keep external inputs
  // explicit and remap internal IDs even for out-of-order project files.
  function instance(d,id,inputs,label){
    const g=describe(d).find(x=>x.id===id);
    if(!g||!id)throw Error('Select a named subgraph');
    const nodes=d.nodes.filter(n=>key(n)===id);
    if(nodes.some(n=>n.outputOf||n.renderParams&&!(n.type==='perlin'&&n.renderParams.directScale&&!n.renderParams.maps&&!n.renderParams.sourceId)||n.desktopIndex!==undefined||n.type==='image'))
      throw Error('Only standalone native nodes can be reused. Keep images and imported nodes outside as inputs.');
    if(d.nodes.length+nodes.length>E.maxNodes)throw Error('Not enough nodes for this group');
    const used=new Set(d.nodes.map(n=>n.id)),remap=new Map();
    if(!Array.isArray(inputs)||inputs.length!==g.inputs.length||inputs.some(i=>!used.has(i)))
      throw Error('Supply '+g.inputs.length+' existing RGBA inputs in port order');
    let fresh=1,part=1;
    while(d.nodes.some(n=>n.part===part))part++;
    for(const n of nodes){
      while(used.has(fresh))fresh++;
      remap.set(n.id,fresh++);
    }
    const copy=nodes.map(n=>{
      const v=E.copyNode(n);
      v.id=remap.get(n.id);v.part=part;delete v.position;
      if(g.outputs.has(n.id))v.expose=true;
      v.inputs=n.inputs.map((src,i)=>remap.get(src)??inputs[g.inputs.findIndex(link=>link.target===n.id&&link.port===i)]);
      return v;
    });
    const name=(label?.trim()||g.name.slice(0,34)+' copy').slice(0,40);
    const next={...d,parts:{...d.parts,[part]:name},nodes:[...d.nodes,...copy]};
    E.validate(next);describe(next);
    d.nodes=next.nodes;d.parts=next.parts;
    return {part,outputs:[...g.outputs].map(k=>remap.get(k)),members:copy.map(n=>n.id)};
  }
  function local(d,g,surfaces){
    const own=d.nodes.filter(n=>g.members.includes(n.id));
    const output=g.outputs.has(d.output)?d.output:[...g.outputs][0];
    const imports=[...new Set(g.inputs.map(l=>l.source))];
    // A temporal consumer may ask for a different source frame on each tap.
    // Never substitute a still for those inputs.
    // The compiled RGBA preview crosses a worker boundary and cannot carry
    // deferred light. Re-evaluate the original graph when it may be needed.
    if(imports.length&&(d.nodes.some(n=>E.lighting.active(n.type)||E.particles.active(n.type))||own.some(E.temporal)||imports.some(id=>!surfaces?.has(id))))return {...d,output};
    const external=imports.map(id=>({...E.node(id,'image'),rgba:surfaces.get(id)}));
    return {...d,output,nodes:[...external,...own]};
  }
  let scope=null,job=null;
  const frames=new Map();
  function invalidate(){job?.clear();job=null;frames.clear();}
  function reset(){scope=null;invalidate();}
  function leave(){scope=null;Graph.reset();}
  function currentPart(){
    if(scope==null)return;
    const n=get(state.selected);
    if(!n||key(n)!==scope){scope=null;return;}
    return describe(state.doc).find(g=>g.id===scope);
  }
  function visible(n){return scope==null||key(n)===scope;}
  function preview(){
    const g=currentPart();return g?local(state.doc,g,frames.get(state.frame)):state.doc;
  }
  function output(){const g=currentPart();return g&&!g.outputs.has(state.doc.output)?[...g.outputs][0]:state.doc.output;}
  function adopt(n,parent){
    if(scope!=null||get(parent)?.part)n.part=scope??get(parent).part;
    if(!n.part)delete n.part;
  }
  function enter(g){
    scope=g.id;state.solo=false;
    state.selected=g.outputs.has(state.doc.output)?state.doc.output:[...g.outputs][0];
    closePanel();Graph.reset();workspace('graph');
    toast(g.name+(g.inputs.length&&!frames.has(state.frame)?' · Live inputs':''));
  }
  function split(ids){
    panel('Create subproject');
    const name=field('Name','text','Subproject '+describe(state.doc).length);
    el(sheet,'p','',ids.length+' nodes selected. Connections crossing the boundary become RGBA inputs and outputs.');
    button(sheet,'Create subproject',()=>{
      const label=name.value;
      if(edit(()=>{partition(state.doc,ids,label);scope=null;}))master();
    },'tile primary');
  }
  function compile(sequence){
    const d=state.doc,groups=describe(d);
    const ports=[...new Set(groups.flatMap(g=>[...g.outputs]))];
    const bytes=ports.length*d.width*d.height*4;
    const cap=Math.min(E.limits.assets,E.limits.cache/2);
    const count=sequence?d.frames||24:1;
    if(bytes*count>cap)return toast('This needs '+Math.ceil(bytes*count/1048576)+' MiB. Compile a frame or reduce canvas size.');
    invalidate();
    panel('Compile master graph');
    const bar=el(sheet,'progress');bar.max=count*ports.length;
    const text=el(sheet,'p');
    let step=0,batch=new Map();
    const q=job=new PreviewQueue(tiles=>{
      if(job!==q)return;
      const id=ports[step%ports.length],tile=tiles.get(id);
      if(!tile||tile.width!==d.width||tile.height!==d.height)return fail('Incomplete output');
      batch.set(id,tile.pixels);
      if(++step%ports.length===0){
        frames.set(sequence?step/ports.length-1:state.frame,batch);batch=new Map();
      }
      next();
    },fail);
    function fail(message){invalidate();master();toast(message);}
    function next(){
      bar.value=step;
      if(step===bar.max){
        job=null;q.clear();cancelTask=null;
        const t=frames.get(state.frame)?.get(d.output);
        if(t){results.set(d.output,{width:d.width,height:d.height,pixels:t});paint(previewCanvas(),d.output);}
        master();return;
      }
      const id=ports[step%ports.length],frame=sequence?Math.floor(step/ports.length):state.frame;
      text.textContent='Frame '+(frame+1)+' · '+caption(get(id));
      q.submit({...d,output:id},frame,id,false,{profile:E.limits,visible:[],edge:0});
    }
    cancelTask=()=>{if(job===q)invalidate();};
    button(sheet,'Cancel',()=>{closePanel();master();});next();
  }
  function previewCanvas(){return $('preview');}
  function reuse(g){
    panel('Reuse '+g.name);
    const d=state.doc,name=field('Copy name','text',g.name.slice(0,34)+' copy');
    el(sheet,'p','',g.members.length+' nodes · '+g.inputs.length+' RGBA inputs · '+g.outputs.size+' outputs. Changes to this copy stay independent.');
    const ports=g.inputs.map(link=>{
      const dest=get(link.target),label=caption(dest)+' / '+E.inputLabels(dest)[link.port];
      const row=el(sheet,'label','field',label),sel=el(row,'select');
      for(const n of layers())el(sel,'option','',caption(n)).value=n.id;
      sel.value=link.source;return sel;
    });
    button(sheet,'Create copy',()=>{
      if(edit(()=>{
        const result=instance(d,g.id,ports.map(s=>+s.value),name.value);
        state.selected=result.outputs[0];scope=null;state.solo=false;
      }))master();
    },'tile primary','plus');
    button(sheet,'Cancel',master);
  }
  function master(){
    panel('Master graph');
    const d=state.doc,groups=describe(d),ready=frames.get(state.frame);
    const line=el(sheet,'div','row');
    const frame=el(line,'input');frame.type='range';frame.min=0;frame.max=(d.frames||24)-1;frame.value=state.frame;
    frame.setAttribute('aria-label','Compile frame');
    const label=el(line,'span','','Frame '+(state.frame+1));
    frame.oninput=()=>label.textContent='Frame '+(+frame.value+1);
    frame.onchange=()=>{state.frame=+frame.value;master();};
    button(sheet,'Compile frame',()=>compile(false),'tile primary');
    button(sheet,'Compile timeline',()=>compile(true));
    el(sheet,'small','',frames.size+' frames in temporary memory · '+d.width+' × '+d.height+' RGBA. Edits clear compiled frames.');
    if(d.desktop)button(sheet,'Desktop wiring',()=>source());
    for(const g of groups){
      const card=el(sheet,'section','partCard');
      const valid=[...g.outputs].every(id=>ready?.has(id));
      el(card,'small','',valid?'Compiled · Ready':g.inputs.length?'Connected · Compatible RGBA':'Ready to compile');
      button(card,g.name+' · '+g.members.length+' nodes',()=>enter(g),'tile','graph');
      for(const link of g.inputs){
        const dest=get(link.target);
        el(card,'small','',caption(dest)+' / '+E.inputLabels(dest)[link.port]);
        const sel=el(card,'select','trackTarget');
        for(const other of groups)if(other!==g)for(const id of other.members){
          if(!E.canConnect(d,dest.id,link.port,id))continue;
          const opt=el(sel,'option','',other.name+' → '+caption(get(id)));opt.value=id;
        }
        sel.value=link.source;
        sel.setAttribute('aria-label','Source for '+caption(dest)+' input '+(link.port+1));
        sel.onchange=()=>{
          edit(()=>{E.connect(d,dest.id,link.port,+sel.value);describe(d);});
          master();
        };
      }
      if(groups.length>1){
        const connect=el(card,'details','nodeSettings');el(connect,'summary','','Connect a surface');
        const dest=el(connect,'select','trackTarget'),src=el(connect,'select','trackTarget');
        dest.setAttribute('aria-label','Target input');src.setAttribute('aria-label','External output');
        for(const id of g.members){
          const n=get(id);if(n.outputOf)continue;
          Engine.inputLabels(n).forEach((label,i)=>el(dest,'option','',caption(n)+' · '+label).value=id+'/'+i);
        }
        for(const other of groups)if(other!==g)for(const id of other.members)
          el(src,'option','',other.name+' · '+caption(get(id))).value=id;
        button(connect,'Connect',()=>{
          const [id,i]=dest.value.split('/').map(Number);
          if(edit(()=>{E.connect(d,id,i,+src.value);describe(d);}))master();
        }).disabled=!dest.value||!src.value;
      }
      el(card,'small','','Outputs · '+[...g.outputs].map(id=>caption(get(id))).join(', '));
      if(g.id)button(card,'Reuse subgraph',()=>reuse(g));
      if(g.id)button(card,'Merge into composition',()=>{
        if(edit(()=>{scope=null;for(const n of d.nodes)if(n.part===g.id){delete n.part;delete n.expose;}delete d.parts[g.id];describe(d);}))master();
      });
    }
    button(sheet,'Edit complete graph',()=>{leave();closePanel();workspace('graph');});
    el(sheet,'p','','In Graph select multiple nodes and tap Split, or split after an output in Node settings. Live subprojects use compiled inputs when available. History effects request live frames.');
  }
  function toolbar(){
    $('partsButton').textContent=scope==null?'Master':'Back';
    $('sourceButton').hidden=!state.doc.desktop;
  }
  function settings(parent,n){
    const details=el(parent,'details','nodeSettings');
    el(details,'summary','','Node settings');
    const toggle=(text,checked,apply)=>{
      const row=el(details,'label','field',text),box=el(row,'input');box.type='checkbox';box.checked=checked;
      box.onchange=()=>edit(()=>apply(box.checked));
    };
    toggle('Cache output',n.cacheOutput!==false,v=>n.cacheOutput=v);
    if(n.inputs.length)toggle('Process',!n.bypass,v=>n.bypass=!v);
    if(state.doc.desktop)button(details,'Desktop wiring and attributes',()=>source(n.desktopIndex));
    button(details,'Add junction',()=>addNode('junction',{source:n.id}));
    button(details,'Split after this output',()=>split(E.order(state.doc,[n.id]).map(m=>m.id)));
    button(details,'Master graph',master);
  }
  // Draw the saved PXC sockets, including the non-surface stages which the
  // raster evaluator combines. Indices here always refer to the saved file.
  function source(focus){
    let data;
    try{data=Desktop.patch(state.doc).data;}catch(err){toast(err.message);return;}
    panel('Desktop wiring');
    const byId=new Map(data.nodes.map((n,i)=>[n.id,i])),links=[],refs=new Map(),send=new Map();
    const name=i=>'#'+(i+1)+' '+(data.nodes[i].name||data.nodes[i].type);
    data.nodes.forEach((n,i)=>{if(n.type==='Node_Tunnel_In')send.set(n.inputs?.[0]?.r?.d,i);});
    data.nodes.forEach((n,i)=>{
      for(const [k,p] of (n.inputs||[]).entries())if(p?.from_node!=null&&byId.has(p.from_node))
        links.push({a:byId.get(p.from_node),b:i,out:p.from_index||0,k});
      if(n.type==='Node_Tunnel_Out'){
        const a=send.get(n.inputs?.[0]?.r?.d);
        if(a!=null)links.push({a,b:i,wireless:true});
      }
    });
    el(sheet,'p','',data.nodes.length+' source nodes · '+links.length+' connections. Numbers follow the saved file. Tap a link to follow it.');
    button(sheet,'Return to render graph',()=>{leave();closePanel();workspace('graph');});
    const filter=el(sheet,'input','search');filter.placeholder='Find node or number';
    function jump(i){
      filter.value='';filter.oninput();
      const card=refs.get(i);if(!card)return;
      card.scrollIntoView({block:'center'});card.focus({preventScroll:true});
    }
    filter.oninput=()=>{for(const [i,c] of refs)c.hidden=!name(i).toLowerCase().includes(filter.value.toLowerCase());};
    const visited=new Set();
    function show(i){
      if(visited.has(i)||i==null)return;visited.add(i);
      const n=data.nodes[i],incoming=links.filter(l=>l.b===i);
      for(const link of incoming)show(link.a);
      const card=el(sheet,'section','partCard');refs.set(i,card);card.tabIndex=-1;
      el(card,'small','',n.type.replace(/^Node_/,'').replaceAll('_',' '));
      el(card,'h3','',name(i));
      for(const l of incoming){
        const from=data.nodes[l.a],port=l.out===1&&from.type==='Node_Outline'?'Outline only':'Out '+l.out;
        button(card,l.wireless?'⇢ '+name(l.a):name(l.a)+' · '+port+' → In '+l.k,()=>jump(l.a),l.wireless?'route wireless':'route');
      }
      for(const l of links.filter(l=>l.a===i))
        button(card,(l.wireless?'⇢ ':'→ ')+name(l.b),()=>jump(l.b),'route downstream');
      const layer=state.doc.nodes.find(m=>m.desktopIndex===i);
      if(layer)button(card,'Edit render layer',()=>{leave();closePanel();state.selected=layer.id;workspace('canvas');});
      button(card,'Inputs and settings',()=>Archive.inspect(data,state.doc.title,()=>source(i),i,true),'tile','tune');
    }
    data.nodes.forEach((_,i)=>show(i));
    if(focus!=null)jump(focus);
  }
  if(typeof module==='undefined'){
    $('partsButton').onclick=master;$('sourceButton').onclick=()=>source();
  }
  return {describe,partition,instance,local,invalidate,reset,leave,split,master,toolbar,visible,adopt,preview,output,settings,source};
})();
if(typeof module!=='undefined')module.exports=Parts;
else globalThis.ProjectParts=Parts;
