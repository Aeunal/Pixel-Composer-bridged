'use strict';
const $ = id => document.getElementById(id);
const icons = {
  undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
  redo:'M15 5l6 6-6 6M21 11H10a6 6 0 0 0-6 6v2',
  down:'M5 9l7 7 7-7', save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  fit:'M4 4h16v16H4zM8 12h8m-4-4v8', plus:'M12 4v16M4 12h16',
  graph:'M3 3h6v6H3zM15 15h6v6h-6zM9 6h9v9M3 15h6v6H3zM9 18h6',
  eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  more:'M5 12h.2M12 12h.2M19 12h.2', close:'M5 5l14 14M5 19 19 5',
  output:'M4 4h16v12H4zM12 16v4m-5 0h10',
  tune:'M3 6h6m4 0h8M3 18h10m4 0h4M9 3v6m8 6v6'
};
function icon(name) {
  const i=document.createElement('i');
  i.innerHTML='<svg fill="none" stroke="currentColor" stroke-width="'+(name==='more'?4:1.9)+
    '" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
  return i;
}
document.querySelectorAll('[data-icon]').forEach(i=>i.replaceWith(icon(i.dataset.icon)));
function el(parent,tag,cls='',text='') {
  const v=document.createElement(tag);
  v.className=cls; v.textContent=text; parent.append(v);
  return v;
}
function button(parent,text,action,cls='tile',symbol) {
  const b=el(parent,'button',cls,text);
  if (symbol) b.prepend(icon(symbol));
  b.onclick=action;
  return b;
}
const sheet=$('sheet'), inspector=$('inspector'), view=$('view'), preview=$('preview');
const past=[], future=[], cache=new Map();
const draft='pixel-composer.mobile.1';
let frame=0, playing;
let doc=Engine.example(), selected=3, solo=false, results, timer;
function toast(message) {
  $('toast').textContent=message;
  $('toast').hidden=false;
  clearTimeout(timer);
  timer=setTimeout(()=>$('toast').hidden=true,3000);
}
try {
  const stored=localStorage.getItem(draft);
  if (stored) {
    doc=Engine.validate(JSON.parse(stored));
    selected=doc.output;
  }
} catch { toast('Draft unavailable. Open a saved mobile project.'); }
const get=id=>doc.nodes.find(n=>n.id===id);
const current=()=>get(selected);
const title=n=>Engine.types[n.type].title;
const caption=n=>'#'+n.id+' '+title(n);
const snapshot=()=>({data:JSON.stringify(doc),selected});
function remember(stack,state) {
  stack.push(state);
  let length=0;
  for (let i=stack.length-1;i>=0;i--) {
    length+=stack[i].data.length;
    if (length>6000000 || stack.length-i>40) {stack.splice(0,i+1);break;}
  }
}
function persist() {
  try { localStorage.setItem(draft,JSON.stringify(doc)); }
  catch { toast('Draft storage full. Export your project.'); }
  $('undo').disabled=!past.length;
  $('redo').disabled=!future.length;
}
function record(before) {
  if (before.data===JSON.stringify(doc)) return;
  remember(past,before);
  future.length=0;
  persist();
}
function restore(state) {
  doc=JSON.parse(state.data);
  selected=state.selected;
  solo=false;
  resetView();
  rebuild();
}
function edit(fn) {
  const before=snapshot();
  try {
    fn();
    Engine.validate(doc);
  } catch (error) {
    restore(before);
    toast(error.message);
    return;
  }
  record(before);
  closePanel();
  rebuild();
}
function travel(from,to) {
  if (!from.length) return;
  remember(to,snapshot());
  restore(from.pop());
  persist();
}
$('undo').onclick=()=>travel(past,future);
$('redo').onclick=()=>travel(future,past);
function panel(text) {
  $('heading').textContent=text;
  $('shade').hidden=false;
  document.querySelector('main').inert=true;
  document.querySelector('header').inert=true;
  $('workspace').inert=true;
  sheet.replaceChildren();
  sheet.scrollTop=0;
  $('close').focus();
}
function closePanel() {
  if ($('shade').classList.contains('timeline')) inspect();
  clearInterval(playing);playing=null;
  $('shade').classList.remove('timeline');
  if (!$('shade').hidden) {
    $('shade').hidden=true;
    document.querySelectorAll('[inert]').forEach(e=>e.inert=false);
    return true;
  }
  if (document.body.classList.contains('large')) {
    document.body.classList.remove('large');
    resetView();
    return true;
  }
  return false;
}
window.closePanel=closePanel;
$('close').onclick=closePanel;
$('shade').onclick=e=>{if(e.target===$('shade'))closePanel();};
document.addEventListener('keydown',e=>{if(e.key==='Escape')closePanel();});

// Zoom belongs to the viewport. It never changes exported pixels.
let zoom=1, tx=0, ty=0;
function position() {
  const w=view.clientWidth, h=view.clientHeight;
  const scale=Math.max(.01,Math.min((w-24)/doc.width,(h-20)/doc.height))*zoom;
  const pw=doc.width*scale, ph=doc.height*scale;
  const clamp=(n,m)=>Math.min(m,Math.max(-m,n));
  tx=clamp(tx,Math.max(0,(pw-w)/2));
  ty=clamp(ty,Math.max(0,(ph-h)/2));
  preview.style.width=pw+'px';preview.style.height=ph+'px';
  preview.style.transform='translate(-50%,-50%) translate('+tx+'px,'+ty+'px)';
}
function resetView() {zoom=1;tx=ty=0;position();}
new ResizeObserver(position).observe(view);
$('fit').onclick=resetView;
$('expand').onclick=()=>{document.body.classList.toggle('large');resetView();};
const pointers=new Map();
function distance() {
  const [a,b]=pointers.values();
  return b?Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY):0;
}
view.onpointerdown=e=>{
  view.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,e);
};
view.onpointermove=e=>{
  const last=pointers.get(e.pointerId);
  if (!last) return;
  const prev=distance();
  pointers.set(e.pointerId,e);
  if (prev) zoom=Math.max(1,Math.min(16,zoom*distance()/prev));
  else {tx+=e.clientX-last.clientX;ty+=e.clientY-last.clientY;}
  position();
};
view.onlostpointercapture=view.onpointercancel=view.onpointerup=e=>pointers.delete(e.pointerId);
view.ondblclick=()=>{ if (zoom>1) resetView(); else {zoom=3;position();} };
function paint(canvas,id) {
  const buf=results.get(id);
  if (canvas.pixels===buf) return;
  canvas.width=doc.width; canvas.height=doc.height;
  canvas.getContext('2d').putImageData(new ImageData(buf,doc.width,doc.height),0,0);
  canvas.pixels=buf;
}
function draw() {
  frame=Math.min(frame,(doc.frames||24)-1);
  results=Engine.render(Motion.sample(doc,frame),cache);
  $('time').textContent='▷ '+(frame+1)+' / '+(doc.frames||24);
  paint(preview,solo?selected:doc.output);
  document.querySelectorAll('#nodes canvas').forEach(c=>paint(c,Number(c.dataset.id)));
  $('mode').replaceChildren(icon('eye'),solo?'Solo #'+selected:'Output #'+doc.output);
  $('mode').classList.toggle('solo',solo);
  $('mode').setAttribute('aria-label',solo?'Preview final output':'Solo selected node');
  $('size').textContent=doc.width+' × '+doc.height;
  position();
}
$('mode').onclick=()=>{solo=!solo;draw();};
function choose(id) {
  selected=id;
  closePanel();
  rebuild();
}
function rebuild() {
  document.querySelector('#project strong').textContent=doc.title;
  $('count').textContent=doc.nodes.length;
  $('nodes').replaceChildren();
  let active;
  for (const n of doc.nodes) {
    const card=button($('nodes'),'',()=>choose(n.id),'card');
    card.setAttribute('aria-label',caption(n));
    card.setAttribute('aria-pressed',String(n.id===selected));
    if (n.id===selected) {card.classList.add('selected');active=card;}
    el(card,'canvas').dataset.id=n.id;
    el(card,'b','',n.group || title(n));
    el(card,'span','serial',n.id);
    if (n.id===doc.output) el(card,'span','pin','OUT');
  }
  $('nodes').scrollLeft=active.offsetLeft-$('nodes').clientWidth/2+active.offsetWidth/2-$('nodes').getBoundingClientRect().left;
  draw();
  inspect();
}
function displayNode(parent,n,action) {
  const line=button(parent,caption(n),action);
  const c=document.createElement('canvas');
  line.prepend(c);paint(c,n.id);
  if (doc.output===n.id) el(line,'span','end','OUTPUT');
  return line;
}
function pickInput(n,port) {
  panel(Engine.types[n.type].inputs[port]+' input');
  el(sheet,'p','','Choose a source. Nodes that would create a loop are hidden.');
  for (const src of doc.nodes) {
    if (!Engine.canConnect(doc,n.id,port,src.id)) continue;
    const b=displayNode(sheet,src,()=>edit(()=>Engine.connect(doc,n.id,port,src.id)));
    b.classList.toggle('selected',n.inputs[port]===src.id);
  }
  button(sheet,'Add new source',()=>library(port),'tile','plus');
}
function range(parent,label,value,min,max,update,commit) {
  const row=el(parent,'label','field range');
  el(row,'span','',label);
  const input=el(row,'input');
  input.type='range';input.min=min;input.max=max;input.value=value;
  input.setAttribute('aria-label',label);
  const out=el(row,'output','',value);
  let start;
  input.oninput=()=>{
    if (!start) start=snapshot();
    out.value=input.value;
    update(Number(input.value));
  };
  input.onchange=()=>{ if (start && commit) commit(start);start=null; };
}
function inspect() {
  const n=current(), spec=Engine.types[n.type];
  inspector.replaceChildren();inspector.scrollTop=0;
  const top=el(inspector,'div','row title');
  el(top,'span','serial','#'+n.id);
  el(top,'h2','',title(n));
  const pinned=doc.output===n.id;
  const output=button(top,pinned?'Output':'Set output',()=>edit(()=>{doc.output=n.id;solo=false;}),
    pinned?'pinned':'','output');
  output.disabled=pinned;
  const more=button(top,'',()=>actions(n),'','more');
  more.setAttribute('aria-label','Node options');
  spec.inputs.forEach((label,i)=>{
    const row=el(inspector,'div','field',label);
    button(row,caption(get(n.inputs[i])),()=>pickInput(n,i),'','graph');
  });
  if (n.type==='image') {
    button(inspector,'Draw on image',()=>paintEditor(n));
    button(inspector,'Replace image',()=>pickImage({replace:n.id}));
  }
  if (n.group) button(inspector,'Group · '+n.group,()=>showGroup(n.group));
  if(n.type==='shader')el(inspector,'p','',Effects.backend()+' · Built-in shaders');
  if(n.type==='normal')el(inspector,'p','','Uses the red channel as a height field.');
  if(n.type==='relight')el(inspector,'p','','Connect a normal map as the surface input.');
  for (const [key,param] of Object.entries(spec.params)) {
    if (typeof param.value==='number') {
      const animated=n.keys?.some(k=>k.key===key);
      const shown=animated?Motion.sample(doc,frame).nodes.find(v=>v.id===n.id).p[key]:n.p[key];
      range(inspector,(animated?'◆ ':'')+param.label,shown,param.min,param.max,v=>{
        if(animated) setKey(n,key,v);else n.p[key]=v;
        draw();
      },record);
    } else if (param.options) {
      const row=el(inspector,'label','field',param.label);
      const select=el(row,'select');
      for (const opt of param.options) el(select,'option','',opt);
      select.value=n.p[key];
      select.onchange=()=>edit(()=>{n.p[key]=select.value;});
    } else {
      const row=el(inspector,'div','field',param.label);
      const b=button(row,n.p[key].toUpperCase(),()=>palette(n,key,param.label),'');
      el(b,'span','swatch').style.background=n.p[key];
    }
  }
}
function palette(n,key,label) {
  panel(label+' color');
  const grid=el(sheet,'div','palette');
  const apply=value=>edit(()=>{n.p[key]=value;});
  for (const value of ['#181524','#382960','#5247a5','#8082ec','#bdabff','#ffffff',
    '#561f42','#9b4065','#ed6265','#ff956b','#ffda87','#fff6c1',
    '#102836','#1f5563','#258e95','#7de4c2','#bbe472','#66934a']) {
    const b=button(grid,'',()=>apply(value),'');
    b.style.background=value;
    b.setAttribute('aria-label',value);
  }
  const row=el(sheet,'label','field','Hex');
  const text=el(row,'input');text.type='text';text.maxLength=7;text.value=n.p[key];
  const rgb=[1,3,5].map(i=>parseInt(n.p[key].slice(i,i+2),16));
  const swatch=el(row,'span','swatch');swatch.style.background=text.value;
  text.oninput=()=>{if (/^#[0-9a-f]{6}$/i.test(text.value)) swatch.style.background=text.value;};
  rgb.forEach((v,i)=>range(sheet,['Red','Green','Blue'][i],v,0,255,value=>{
    rgb[i]=value;
    text.value='#'+rgb.map(c=>c.toString(16).padStart(2,'0')).join('');
    swatch.style.background=text.value;
  }));
  button(sheet,'Apply color',()=>{
    if (/^#[0-9a-f]{6}$/i.test(text.value)) apply(text.value);
    else toast('Enter a color like #FF956B');
  },'tile primary');
}
function nextId() {
  if (doc.nodes.length>=Engine.maxNodes) throw Error('Maximum 32 nodes per project');
  let id=1;
  while (get(id)) id++;
  return id;
}
function actions(n) {
  panel(caption(n));
  button(sheet,solo?'Preview final output':'Preview this node',()=>{solo=!solo;closePanel();draw();},'tile','eye');
  button(sheet,'Expressions',()=>expressions(n));
  button(sheet,'Group nodes',()=>groupPanel(n));
  button(sheet,'Save parameter preset',()=>{
    try { localStorage.setItem('preset.'+n.type,JSON.stringify(n.p));toast('Saved '+title(n)+' preset'); }
    catch {toast('No space for preset');}
  });
  let preset;
  try {preset=localStorage.getItem('preset.'+n.type);} catch {}
  if(preset) button(sheet,'Apply saved preset',()=>edit(()=>{n.p=JSON.parse(preset);}));
  button(sheet,'Duplicate',()=>edit(()=>{
    const copy=JSON.parse(JSON.stringify(n));
    copy.id=nextId();delete copy.desktopIndex;doc.nodes.push(copy);selected=copy.id;solo=true;
  }));
  button(sheet,'Reset parameters',()=>edit(()=>{n.p=Engine.node(n.id,n.type).p;}));
  const used=doc.nodes.filter(v=>v.inputs.includes(n.id));
  const remove=button(sheet,'Delete node',()=>edit(()=>{
    const replacement=n.inputs[0] || doc.nodes.find(v=>v.id!==n.id).id;
    for (const v of used) v.inputs=v.inputs.map(i=>i===n.id?replacement:i);
    if (doc.output===n.id) doc.output=replacement;
    doc.nodes.splice(doc.nodes.indexOf(n),1);
    selected=replacement;
  }),'tile danger');
  remove.disabled=doc.nodes.length===1 || (!n.inputs.length && used.length>0);
  if (remove.disabled) el(sheet,'p','',used.length?'Reconnect dependent nodes first.':'Keep at least one node.');
  else if (used.length) el(sheet,'p','','Deleting bypasses this node using its first input.');
}
function append(type,port,rgba) {
  const parent=current();
  edit(()=>{
    const id=nextId();
    const inputs=Engine.types[type].inputs.length===2?[doc.output,selected]:Engine.types[type].inputs.length?[selected]:[];
    const n=Engine.node(id,type,inputs);
    if (rgba) n.rgba=rgba;
    if(type==='particles')n.keys=[{frame:0,key:'phase',value:0},{frame:Math.max(1,(doc.frames||24)-1),key:'phase',value:100}];
    if(type==='sheet') n.keys=[{frame:0,key:'frame',value:0},{frame:15,key:'frame',value:15}];
    doc.nodes.push(n);
    if (port!==undefined) Engine.connect(doc,parent.id,port,id);
    else doc.output=id;
    selected=id; solo=false;
  });
}
function library(port) {
  panel(port===undefined?'Add node':'Add input');
  el(sheet,'p','',port===undefined?'Effects use '+caption(current())+'. Blend and Mask use it over the output. New nodes become the output.':'The new source will connect to '+caption(current())+'.');
  button(sheet,'Draw pixels',()=>paintEditor(null,port),'tile','plus');
  const search=el(sheet,'input','search');search.type='search';search.placeholder='Find a node';
  search.oninput=()=>sheet.querySelectorAll('.grid button').forEach(b=>{
    b.hidden=!b.textContent.toLowerCase().includes(search.value.toLowerCase());
  });
  for (const group of port===undefined?['Effects','Sources']:['Sources']) {
    el(sheet,'h3','',group);
    const grid=el(sheet,'div','grid');
    for (const [type,spec] of Object.entries(Engine.types)) {
      if ((group==='Effects')!==Boolean(spec.inputs.length)) continue;
      button(grid,spec.title,()=>type==='image'?pickImage({port}):append(type,port),'tile',
        type==='blend'?'graph':spec.inputs.length?'tune':'plus');
    }
  }
}
$('add').onclick=()=>library();
$('graph').onclick=()=>{
  panel('Node graph');
  el(sheet,'p','','Tap a node to edit it. Change its input buttons to reconnect the graph.');
  const map=el(sheet,'div');map.id='map';
  const area=el(map,'div');
  const levels=new Map(), locations=new Map(), widths=[];
  for (const n of Engine.order(doc)) levels.set(n.id,1+Math.max(-1,...n.inputs.map(i=>levels.get(i))));
  const max=Math.max(...levels.values());
  for (const n of [...Engine.order(doc)].reverse()) {
    const row=n.inputs.length?levels.get(n.id):Math.min(max,...doc.nodes.filter(v=>v.inputs.includes(n.id)).map(v=>levels.get(v.id)-1));
    const col=widths[row]||0;
    widths[row]=col+1;
    locations.set(n.id,{x:10+col*150,y:14+row*90});
  }
  area.style.width=(Math.max(...widths.filter(Boolean))*150+6)+'px';
  area.style.height=(max*90+86)+'px';
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  area.append(svg);
  for (const n of doc.nodes) {
    const pos=locations.get(n.id);
    for (const [idx,id] of n.inputs.entries()) {
      const other=locations.get(id);
      const path=document.createElementNS(svg.namespaceURI,'path');
      const x=other.x+68, y=other.y+56, end=pos.x+(idx+1)*136/(n.inputs.length+1);
      path.setAttribute('d','M'+x+' '+y+' C'+x+' '+(y+20)+' '+end+' '+(pos.y-20)+' '+end+' '+pos.y);
      path.setAttribute('stroke',idx?'#ff9c73':'#79e0be');
      path.setAttribute('stroke-width',2);
      path.setAttribute('fill','none');svg.append(path);
    }
    const b=displayNode(area,n,()=>choose(n.id));
    if (n.id===doc.output) {
      b.querySelector('.end').remove();b.style.borderColor='var(--mint)';
    }
    b.classList.toggle('selected',n.id===selected);
    b.style.left=pos.x+'px';b.style.top=pos.y+'px';
  }
  map.scrollTop=locations.get(selected).y-map.clientHeight/2+28;
  map.scrollLeft=locations.get(selected).x-map.clientWidth/2+68;
};
function loadProject(next) {
  frame=0;
  edit(()=>{doc=next;selected=doc.output;solo=false;resetView();});
}
function field(name,type,value) {
  const label=el(sheet,'label','field',name);
  const input=el(label,'input');input.type=type;input.value=value;
  if (type==='number') {input.min=1;input.max=512;}
  else input.maxLength=40;
  return input;
}
function newProject() {
  panel('New project');
  el(sheet,'p','','Choose a canvas up to 512 × 512 pixels. Export your current project to keep a separate copy.');
  const name=field('Name','text','Untitled');
  const w=field('Width','number',128), h=field('Height','number',128);
  const grid=el(sheet,'div','grid');
  [32,64,128,512].forEach(size=>button(grid,size+' × '+size,()=>{w.value=h.value=size;}));
  button(sheet,'Create',()=>{
    if (!w.value || !h.value || !w.checkValidity() || !h.checkValidity()) return toast('Use whole numbers from 1 to 512');
    const d=Engine.blank(+w.value,+h.value);d.title=name.value.trim()||'Untitled';loadProject(d);
  },'tile primary');
}
$('project').onclick=()=>{
  panel('Pixel Composer  ·  0.5');
  const name=field('Title','text',doc.title);
  button(sheet,'Project variables',variables);
  button(sheet,'Rename',()=>edit(()=>{doc.title=name.value.trim()||'Untitled';}));
  button(sheet,'New project',newProject,'tile','plus');
  button(sheet,'Open project (.json or .pxc)',()=>$('jsonFile').click());
  button(sheet,'Save mobile project',()=>save('json'),'tile','save');
  button(sheet,'Load Orbit example',()=>{
    const d=Engine.blank(128,128);d.title='Orbit';
    d.nodes=[Engine.node(1,'checker',[],{size:12,a:'#69d7bc',b:'#594c92'}),
      Engine.node(2,'sphere',[1],{radius:40}),Engine.node(3,'particles',[],{count:200,radius:65,gravity:5}),
      Engine.node(4,'blend',[2,3]),Engine.node(5,'shader',[4],{mode:'Scanlines',strength:25})];
    d.nodes[1].keys=[{key:'angle',value:-180,frame:0},{key:'angle',value:180,frame:23}];
    d.nodes[2].keys=[{key:'phase',value:0,frame:0},{key:'phase',value:100,frame:23}];
    d.output=5;loadProject(d);
  });
  button(sheet,'Render statistics',stats);
  button(sheet,'Load Dusk ridge example',()=>loadProject(Engine.example()));
  el(sheet,'p','','One draft autosaves on this device. Save a project before clearing data or uninstalling. Desktop import is experimental. Keep originals.');
  el(sheet,'h3','','Touch guide');
  el(sheet,'p','','Pinch or double-tap the preview to zoom. Drag to pan. Tap Output to solo the selected node. Swipe the node strip or use Graph. To blend two sources, set one as output, select the other, then add Blend.');
};
function encode(bytes) {
  let binary='';
  for (let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary);
}
function save(kind) {
  const png=kind==='png';
  let data;
  if (png) {
    const c=document.createElement('canvas');paint(c,doc.output);
    data=c.toDataURL('image/png').split(',')[1];
  } else data=encode(new TextEncoder().encode(JSON.stringify(doc)));
  deliver(kind,data);
}
function deliver(kind,data) {
  if(data.length>8000000) return toast('Reduce the frame count or canvas size');
  const png=kind==='png';
  closePanel();
  if (window.AndroidFiles) window.AndroidFiles.save(kind,data);
  else {
    const a=document.createElement('a');
    a.download=kind==='pxc'?'desktop-copy.pxc':kind==='gif'?'composition.gif':png?'composition.png':'composition.pcm.json';
    a.href='data:'+(kind==='gif'?'image/gif':png?'image/png':'application/json')+';base64,'+data;a.click();
  }
}
$('export').onclick=()=>{
  panel('Export');
  el(sheet,'p','','PNG uses output #'+doc.output+' at '+doc.width+' × '+doc.height+' pixels, even in solo view.');
  if(doc.desktop)button(sheet,'Desktop compatibility report',()=>desktopReport(doc,false));
  button(sheet,'Animated GIF',()=>sequence('gif'));
  button(sheet,'PNG sprite sheet',()=>sequence('png'));
  button(sheet,'Save PNG',()=>save('png'),'tile primary','save');
  button(sheet,'Save editable project (.pcm.json)',()=>save('json'),'tile','save');
};
$('jsonFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if (!file) return;
  try {
    if (file.size>4000000) throw Error();
    const parsed=await Desktop.read(new Uint8Array(await file.arrayBuffer()));
    if(parsed?.format==='pcm-1')loadProject(Engine.validate(parsed));
    else desktopReport(Desktop.convert(parsed).doc,true);
  } catch(err) {toast('Cannot open project. '+err.message);}
};
let imageRequest;
function pickImage(request) {imageRequest=request;$('imageFile').click();}
$('imageFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if (!file) return;
  try {
    if (file.size>16000000) return toast('Please use an image under 16 MB');
    const w=doc.width,h=doc.height;
    const source=await createImageBitmap(file,{resizeWidth:w,resizeHeight:h,resizeQuality:'pixelated'});
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
    ctx.drawImage(source,0,0,w,h);source.close();
    const rgba=encode(ctx.getImageData(0,0,w,h).data);
    if (imageRequest.replace) edit(()=>{get(imageRequest.replace).rgba=rgba;});
    else append('image',imageRequest.port,rgba);
  } catch {toast('Image could not be decoded');}
};
rebuild();

function groupPanel(n) {
  panel('Group nodes');
  const name=field('Group','text',n.group||'Group 1');
  const members=new Set(doc.nodes.filter(v=>v===n||n.group && n.group===v.group).map(v=>v.id));
  button(sheet,'Apply group',()=>edit(()=>{
    for(const v of doc.nodes) {
      if(members.has(v.id)) v.group=name.value.trim();
      else if(n.group && v.group===n.group) delete v.group;
    }
  }),'tile primary');
  for(const v of doc.nodes) {
    const b=displayNode(sheet,v,()=>{
      if(members.has(v.id)) members.delete(v.id);else members.add(v.id);
      b.classList.toggle('selected',members.has(v.id));
    });
    b.classList.toggle('selected',members.has(v.id));
  }
}
function showGroup(name) {
  panel(name);
  button(sheet,"Duplicate subgraph",()=>duplicateGroup(name));
  for(const n of doc.nodes.filter(v=>v.group===name)) displayNode(sheet,n,()=>choose(n.id));
}
function paintEditor(n,port) {
  panel('Draw pixels');
  const w=doc.width,h=doc.height;
  const toolbar=el(sheet,'div','tools-paint');
  const canvas=el(sheet,'canvas');canvas.id='brush';
  canvas.width=w;canvas.height=h;
  canvas.style.width='min(100%, '+(43*w/h)+'vh)';
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(n) ctx.putImageData(new ImageData(results.get(n.id),w,h),0,0);
  const options=el(sheet,'div','tools-paint');
  const sizes=el(options,'select');sizes.setAttribute('aria-label','Brush size');
  for(const s of [1,2,3,5,8,16,32]) el(sizes,'option','',s+' px').value=s;
  const hex=el(options,'input');hex.type='text';hex.value='#ff956b';hex.maxLength=7;hex.style.width='104px';
  hex.setAttribute('aria-label','Brush hex color');
  const history=[];
  let mode='Pen',selection=null,origin=null,prev=null;
  function switchTo(next) {
    mode=next;
    for(const b of toolbar.children) b.classList.toggle('selected',b.textContent===next);
  }
  for(const tool of ['Pen','Erase','Line','Box','Pick','Select']) button(toolbar,tool,()=>switchTo(tool),'');
  switchTo(mode);
  const pixels=()=>ctx.getImageData(0,0,w,h);
  function showSelection(rect) {
    selection=rect;
    canvas.style.clipPath='';
    canvas.style.outlineColor=rect?'var(--mint)':'';
    status.textContent=rect?'Selection '+rect.join(', ')+' · Draw inside or tap All.':'Select a rectangle to restrict strokes.';
  }
  button(options,'Undo',()=>{if(history.length)ctx.putImageData(history.pop(),0,0);},'');
  button(options,'All',()=>showSelection(null),'');
  const status=el(sheet,'p','','Select a rectangle to restrict strokes.');
  const colors=el(sheet,'div','tools-paint');
  for(const c of ['#ffffff','#181524','#7de4c2','#ff956b','#e74965','#7864e8','#ffda87']) {
    const b=button(colors,'',()=>{hex.value=c;switchTo('Pen');},'');
    b.style.background=c;b.setAttribute('aria-label',c);
  }
  function point(e) {
    const r=canvas.getBoundingClientRect();
    return [Math.max(0,Math.min(w-1,Math.floor((e.clientX-r.left)*w/r.width))),
      Math.max(0,Math.min(h-1,Math.floor((e.clientY-r.top)*h/r.height)))];
  }
  function rect(a,b) {
    return [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0])+1,Math.abs(a[1]-b[1])+1];
  }
  function stroke(e) {
    const pos=point(e);
    if(mode==='Select') {showSelection(rect(origin,pos));return;}
    ctx.save();
    if(selection) {ctx.beginPath();ctx.rect(...selection);ctx.clip();}
    ctx.fillStyle=hex.value;
    if(mode==='Line'||mode==='Box') ctx.putImageData(history[history.length-1],0,0);
    if(mode==='Box') ctx.fillRect(...rect(origin,pos));
    else {
      const [x,y]=mode==='Line'?origin:prev;
      const steps=Math.max(1,Math.abs(x-pos[0]),Math.abs(y-pos[1]));
      const size=Number(sizes.value);
      for(let i=0;i<=steps;i++) {
        const a=Math.round(x+(pos[0]-x)*i/steps)-(size>>1);
        const b=Math.round(y+(pos[1]-y)*i/steps)-(size>>1);
        if(mode==='Erase') ctx.clearRect(a,b,size,size);else ctx.fillRect(a,b,size,size);
      }
    }
    ctx.restore();prev=pos;
  }
  canvas.onpointerdown=e=>{
    if(origin) return;
    if(mode==='Pick') {
      const data=ctx.getImageData(...point(e),1,1).data;
      hex.value='#'+[...data.slice(0,3)].map(x=>x.toString(16).padStart(2,'0')).join('');
      switchTo('Pen');return;
    }
    if(!/^#[0-9a-f]{6}$/i.test(hex.value)) return toast('Use a color like #FF956B');
    canvas.setPointerCapture(e.pointerId);
    prev=origin=point(e);
    if(mode!=='Select') {history.push(pixels());if(history.length>10)history.shift();}
    stroke(e);
  };
  canvas.onpointermove=e=>{if(origin&&canvas.hasPointerCapture(e.pointerId))stroke(e);};
  canvas.onlostpointercapture=()=>{if(mode==='Select')switchTo('Pen');origin=null;};
  button(sheet,'Apply drawing',()=>{
    const rgba=encode(pixels().data);
    if(n) edit(()=>{n.rgba=rgba;});else append('image',port,rgba);
  },'tile primary');
}

function setKey(n,key,value,hold=false) {
  n.keys=(n.keys||[]).filter(k=>k.key!==key||k.frame!==frame);
  n.keys.push({key,frame,value,hold});
}
$('time').setAttribute('aria-label','Timeline');
$('time').onclick=()=>timeline();
function timeline(key) {
  const n=current(), spec=Engine.types[n.type];
  const params=Object.keys(spec.params).filter(k=>typeof spec.params[k].value==='number');
  key=key||params[0];
  const frames=doc.frames||24, fps=doc.fps||12;
  clearInterval(playing);playing=null;
  panel('Timeline · '+caption(n));
  $('shade').classList.add('timeline');
  const row=el(sheet,'div','row');
  const play=button(row,'Play',()=>{
    if(playing){timeline(key);inspect();return;}
    play.textContent='Pause';
    playing=setInterval(()=>seek((frame+1)%frames),1000/fps);
  },'primary');
  const slider=el(row,'input');slider.type='range';slider.min=0;slider.max=frames-1;
  slider.setAttribute('aria-label','Frame');
  const counter=el(row,'small');
  button(row,fps+' fps',()=>{
    closePanel();panel('Timing');
    const count=field('Frames','number',frames), rate=field('FPS','number',fps);
    count.max=120;rate.max=30;
    el(sheet,'p','','1–120 frames, 1–30 fps. Shortening the timeline hides later keys.');
    button(sheet,'Apply',()=>{
      if(!count.value||!rate.value||!count.checkValidity()||!rate.checkValidity())return toast('Check frame count and FPS');
      edit(()=>{doc.frames=+count.value;doc.fps=+rate.value;});
      timeline(key);
    },'tile primary');
  },'');
  function seek(f) {
    frame=f;slider.value=f;counter.textContent=(f+1)+'/'+frames;
    draw();
    if(key) {
      const v=Motion.sample(doc,f).nodes.find(v=>v.id===selected).p[key];
      value.value=v;
      const k=n.keys?.find(k=>k.key===key&&k.frame===f);
      hold.checked=Boolean(k?.hold);
    }
  }
  slider.oninput=()=>{clearInterval(playing);playing=null;play.textContent='Play';seek(+slider.value);inspect();};
  let value,hold;
  if(key) {
    const line=el(sheet,'div','field');
    const names=el(line,'select');names.setAttribute('aria-label','Parameter');
    for(const p of params)el(names,'option','',spec.params[p].label).value=p;
    names.value=key;names.onchange=()=>timeline(names.value);
    value=el(line,'input');value.type='number';value.min=spec.params[key].min;value.max=spec.params[key].max;
    value.setAttribute('aria-label','Key value');
    const label=el(line,'label','','Hold ');
    hold=el(label,'input');hold.type='checkbox';
    const buttons=el(sheet,'div','grid');
    function change(fn) {
      clearInterval(playing);
      edit(fn);timeline(key);
    }
    button(buttons,'Set key',()=>{
      if(!value.value||!value.checkValidity())return toast('Enter '+value.min+' to '+value.max);
      change(()=>setKey(n,key,+value.value,hold.checked));
    },'tile primary');
    button(buttons,'Remove key',()=>change(()=>{n.keys=(n.keys||[]).filter(k=>k.frame!==frame||k.key!==key);}));
    const keys=el(sheet,'div','tools-paint');keys.style.marginTop='8px';
    for(const k of (n.keys||[]).filter(k=>k.key===key&&k.frame<frames).sort((a,b)=>a.frame-b.frame)) {
      button(keys,'◆ '+(k.frame+1)+' · '+k.value,()=>{seek(k.frame);inspect();},'');
    }
    el(sheet,'p','','Set a value on two different frames to interpolate. Hold keeps the first value until the next key.');
  } else el(sheet,'p','','Select a node with numeric parameters to add keys.');
  seek(frame);
}
async function sequence(kind) {
  const w=doc.width,h=doc.height,length=doc.frames||24;
  if(w*h*length>3000000) return toast('Sequence limit is 3 million pixels. Reduce frame count.');
  const columns=Math.ceil(Math.sqrt(length)),rows=Math.ceil(length/columns);
  const gif=kind==='gif'?Motion.gif(w,h,doc.fps||12):null;
  const canvas=document.createElement('canvas');
  if(!gif){canvas.width=columns*w;canvas.height=rows*h;}
  panel('Rendering '+(gif?'GIF':'sprite sheet'));
  const label=el(sheet,'p');
  const frames=new Map();
  try {
    for(let f=0;f<length;f++) {
      if(!label.isConnected||$('shade').hidden)return;
      label.textContent='Frame '+(f+1)+' of '+length+' · Close to cancel';
      const surface=Engine.render(Motion.sample(doc,f),frames).get(doc.output);
      if(gif)gif.add(surface);
      else canvas.getContext('2d').putImageData(new ImageData(surface,w,h),f%columns*w,Math.floor(f/columns)*h);
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    if(label.isConnected&&!$('shade').hidden) deliver(kind,gif?encode(gif.finish()):canvas.toDataURL('image/png').split(',')[1]);
  } catch {closePanel();toast('Unable to export. Try a smaller sequence.');}
}
function variables() {
  panel('Project variables');
  el(sheet,'p','','Use one number or comma-separated values. Arrays repeat once per frame. Tap a variable to edit it.');
  const name=field('Name','text','speed');
  const values=field('Values','text','1, 2, 3');values.maxLength=1000;
  const row=el(sheet,'div','grid');
  button(row,'Set variable',()=>edit(()=>{
    const data=values.value.split(',').map(v=>v.trim()?Number(v):NaN);
    doc.variables={...(doc.variables||{}),[name.value.trim()]:data};
  }),'tile primary');
  button(row,'Remove',()=>edit(()=>{if(doc.variables)delete doc.variables[name.value.trim()];}));
  for(const [k,v] of Object.entries(doc.variables||{})) {
    button(sheet,k+' = '+v.join(', '),()=>{name.value=k;values.value=v.join(', ');});
  }
}
function expressions(n) {
  panel('Expressions · '+caption(n));
  el(sheet,'p','','Use frame (starting at 0), base, pi, variables, + − * / %, sin, cos, floor, round and abs. For example, base + 20*sin(frame*pi/12). Invalid arithmetic at playback uses the base value.');
  const inputs=[];
  for(const [key,spec] of Object.entries(Engine.types[n.type].params)) {
    if(typeof spec.value!=='number')continue;
    const input=field(spec.label,'text',n.expressions?.[key]||'');
    input.maxLength=160;inputs.push([key,input]);
  }
  if(!inputs.length)return el(sheet,'p','','No numeric parameters on this node.');
  button(sheet,'Apply expressions',()=>edit(()=>{
    n.expressions={};
    for(const [key,input] of inputs)if(input.value.trim())n.expressions[key]=input.value.trim();
  }),'tile primary');
  button(sheet,'Manage variables',variables);
}
function duplicateGroup(name) {
  edit(()=>{
    const members=doc.nodes.filter(n=>n.group===name);
    const ids=new Map(), copies=[];
    for(const src of members) {
      const copy=JSON.parse(JSON.stringify(src));
      copy.id=nextId();delete copy.desktopIndex;ids.set(src.id,copy.id);
      copy.group=name.slice(0,30)+' '+(members[0].id)+'-'+(copies[0]?.id||copy.id);
      copies.push(copy);doc.nodes.push(copy);
    }
    for(const n of copies)n.inputs=n.inputs.map(id=>ids.get(id)||id);
    selected=ids.get(selected)||copies[0].id;solo=true;
  });
}

function desktopReport(d,opening) {
  try {
    const result=Desktop.convert(d.desktop);
    const patch=Desktop.patch(d);
    panel('Desktop compatibility');
    el(sheet,'h2','',result.count+' of '+d.desktop.nodes.length+' nodes approximated');
    el(sheet,'p','','Preview uses mobile defaults for unmapped parameters. Desktop animation, external assets, expressions and scripts are not evaluated. Unsupported branches do not render.');
    if(!result.count)el(sheet,'p','','No renderable branch. The mobile preview is a placeholder.');
    if(result.skipped.length) {
      el(sheet,'h3','','Unsupported or disconnected');
      el(sheet,'p','',[...new Set(result.skipped)].join(', '));
    }
    el(sheet,'p','','The editable mobile project retains the original desktop data. A desktop copy only updates mapped static inputs. New nodes, connections, deletions and animation edits stay mobile-only. Original scripts remain in the copy. Only open trusted files on desktop.');
    if(opening)button(sheet,'Import a mobile copy',()=>loadProject(d),'tile primary');
    else {
      el(sheet,'p','',patch.changes+' static input changes will be written to a new desktop file.');
      button(sheet,'Export experimental .pxc copy',()=>deliver('pxc',encode(new TextEncoder().encode(JSON.stringify(patch.data)))),'tile primary');
    }
  } catch(error) {toast('Desktop conversion failed. '+error.message);}
}

function stats() {
  panel('Render statistics');
  const label=el(sheet,'p','','Timing a fresh frame…');
  setTimeout(()=>{
    if(!label.isConnected||$('shade').hidden)return;
    const start=performance.now();
    const output=Engine.render(Motion.sample(doc,frame));
    const duration=performance.now()-start;
    const bytes=Array.from(output.values()).reduce((n,b)=>n+b.byteLength,0);
    label.textContent=doc.nodes.length+' nodes · '+duration.toFixed(1)+' ms for a fresh frame · '+(bytes/1048576).toFixed(2)+' MiB in output buffers. Canvas copies, history and the WebView use additional memory.';
    el(sheet,'p','','Shader backend · '+Effects.backend()+' (GPU initializes when a shader runs).');
    el(sheet,'p','','Project JSON · '+(new TextEncoder().encode(JSON.stringify(doc)).length/1024).toFixed(1)+' KiB');
    el(sheet,'p','',Object.keys(Engine.types).length+' mobile node types · '+Object.keys(Desktop.mappings).length+' desktop mappings');
  },50);
}
