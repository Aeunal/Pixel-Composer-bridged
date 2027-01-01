'use strict';
const $ = id => document.getElementById(id);
const icons = {
  history:'M3 10a9 9 0 1 1 2 8M3 4v6h6m3-3v5l3 2',
  pencil:'M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4',
  gear:'M10 3h4l.7 2.5 2 .9 2.4-1.1 2 3.4-1.9 1.8v3l1.9 1.8-2 3.4-2.4-1.1-2 .9L14 21h-4l-.7-2.5-2-.9-2.4 1.1-2-3.4 1.9-1.8v-3L2.9 8.7l2-3.4 2.4 1.1 2-.9zM15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0',
  play:'M7 4 20 12 7 20z',pause:'M6 5h4v14H6zM14 5h4v14h-4z',stop:'M6 6h12v12H6z',
  loop:'M4 11V9a4 4 0 0 1 4-4h12m-3-3 3 3-3 3M20 13v2a4 4 0 0 1-4 4H4m3 3-3-3 3-3',
  send:'M12 20V4m-7 7 7-7 7 7',check:'M4 12l5 5L20 6',
  attach:'M8 13l7-7a3 3 0 0 1 4 4L10 19a5 5 0 1 1-7-7l10-10m3 12-5 5',
  photo:'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M17 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  camera:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  chat:'M4 4h16a1 1 0 0 1 1 1v12H10l-6 4v-4H3V5a1 1 0 0 1 1-1ZM8 9h8m-8 4h5',
  canvas:'M3 3h18v18H3zM7 16l4-5 3 3 2-2 3 4M8 7h1v1H8z',
  time:'M4 3h16v18H4zM4 8h16M4 16h16M10 3v18',
  folder:'M2 6V4h8l2 3h10v13H2z',
  grid:'M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18',
  multi:'M3 3h13v13H3zM8 20h13V8M6 9l3 3 4-5',
  layout:'M3 4h6v6H3zM3 14h6v6H3zM15 9h6v6h-6zM9 7h3v10H9m3-5h3',
  star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  key:'M12 3l9 9-9 9-9-9z',
  undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
  redo:'M15 5l6 6-6 6M21 11H10a6 6 0 0 0-6 6v2',
  down:'M5 9l7 7 7-7', save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  fit:'M3 7V3h4m10 0h4v4M3 17v4h4m10 0h4v-4M7 8h10v8H7z', plus:'M12 4v16M4 12h16',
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
const state=new Session.Model(Engine.example(),3);
let syncTimeline,playing,timer,cancelTask,results=new Map();
const runner=new PreviewQueue(present,message=>{
  preview.setAttribute('aria-busy',String(!!runner.active));
  stopPlayback();toast('Render failed. '+message);
});
function toast(message) {
  $('toast').textContent=message;
  $('toast').hidden=false;
  clearTimeout(timer);
  timer=setTimeout(()=>$('toast').hidden=true,3000);
}
const get=id=>state.doc.nodes.find(n=>n.id===id);
const current=()=>get(state.selected);
const title=n=>Engine.types[n.type].title;
// Display positions follow dependencies. Persistent IDs remain stable for
// connections, animation, cached surfaces, desktop imports and undo.
const numberOf=id=>layers().findIndex(n=>n.id===id)+1;
function layers(){return Engine.order(state.doc,state.doc.nodes.map(n=>n.id));}
const caption=n=>'#'+numberOf(n.id)+' '+(n.label||title(n));
const snapshot=()=>state.snapshot();
function historyButtons() {
  $('undo').disabled=!state.past.length;
  $('redo').disabled=!state.future.length;
}
function record(before) {
  Parts.invalidate();
  draw();
  try {
    if(state.commit(before)) {historyButtons();autosave();}
  } catch(err) {rebuild();toast(err.message);}
}
function edit(fn) {
  const before=snapshot();
  try {
    fn();
    if(state.doc.parts)Parts.describe(state.doc);
    const changed=state.commit(before);
    if(changed)Parts.invalidate();
    closePanel();rebuild();
    if(changed)autosave();
    return true;
  } catch(error) {
    state.restore(before);rebuild();toast(error.message);return false;
  }
}
function travel(redo) {
  if(state.travel(redo)) {Parts.reset();rebuild();autosave();}
}

function panel(text) {
  Archive.dispose();
  $('toast').hidden=true;
  stopPlayback();
  $('heading').textContent=text;
  if($('cutRoom'))$('cutRoom').inert=true;
  $('chatRoom').inert=true;
  $('tabs').inert=true;
  $('board').inert=true;
  $('shelf').inert=true;
  $('shade').hidden=false;
  document.querySelector('main').inert=true;
  document.querySelector('header').inert=true;
  $('workspace').inert=true;
  sheet.replaceChildren();
  sheet.scrollTop=0;
  $('close').focus();
}
function closePanel() {
  Archive.dispose();
  if(window.releaseBrush)window.releaseBrush();
  if(cancelTask){cancelTask();cancelTask=null;}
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
function back(){
  if(closePanel())return true;
  if(Cut.back())return true;
  if(window.closeChat){window.closeChat();return true;}
  if(space==='graph'&&Graph.cancel())return true;
  if(space!=='canvas'){workspace('canvas');return true;}
  if(state.solo){state.solo=false;draw();return true;}
  return false;
}
window.handleBack=back;
$('close').onclick=closePanel;
$('shade').onclick=e=>{if(e.target===$('shade'))closePanel();};
document.addEventListener('keydown',e=>{if(e.key==='Escape')back();});

// The strip, graph, project shelf and input picker are scrollable. Only
// request additional surfaces for cards actually intersecting the viewport.
const visibleCards=new Set();
let settling,interactive=false,measuredEdge;
const visibility=new IntersectionObserver(entries=>{
  let changed=false;
  for(const {target,isIntersecting} of entries){
    if(target.closest("#nodes"))continue;
    if(isIntersecting&&target.isConnected){
      if(!visibleCards.has(target)){visibleCards.add(target);changed=true;}
    }else if(visibleCards.delete(target))changed=true;
  }
  if(changed&&!interactive&&!playing)draw();
});
// The Android WebView may delay intersection notifications while a
// horizontal strip is scrolling or being unhidden. Read the actual clip
// on layout/scroll, including one adjacent card for swipe prefetch.
let stripRequest=0;
function scanStrip(){
  const strip=$('nodes'),bounds=strip.getBoundingClientRect();
  if(!bounds.width||!bounds.height)return;
  let missing=false;
  for(const c of strip.querySelectorAll('canvas[data-id]')){
    const b=c.getBoundingClientRect();
    if(b.right>=bounds.left-b.width&&b.left<=bounds.right+b.width){
      if(!c.tile||!visibleCards.has(c))missing=true;
      visibleCards.add(c);
    }else visibleCards.delete(c);
  }
  return missing;
}
function scheduleStrip(){
  if(stripRequest||document.body.dataset.space!=='canvas')return;
  stripRequest=requestAnimationFrame(()=>{
    stripRequest=0;
    if(document.body.dataset.space==='canvas'&&scanStrip()&&!interactive&&!playing)draw();
  });
}
// Deferred scripts can span several animation frames on a cold WebView.
// Wait for studio.js and the other workspace globals before any callback.
document.addEventListener('DOMContentLoaded',()=>{
  $('nodes').addEventListener('scroll',scheduleStrip,{passive:true});
  new ResizeObserver(scheduleStrip).observe($('nodes'));
  scheduleStrip();
},{once:true});
function watchCard(canvas,id){
  canvas.dataset.id=id;visibility.observe(canvas);
}
function paint(canvas,id,tiles=results) {
  const tile=tiles.get(id);
  if(!tile||canvas.tile===tile)return;
  const {width,height,pixels}=tile;
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  canvas.getContext('2d').putImageData(new ImageData(pixels,width,height),0,0);
  canvas.tile=tile;
}
function present(next,stats) {
  results=next;
  paint(preview,state.solo?state.selected:Parts.output());
  document.querySelectorAll('#nodes canvas, .tile canvas[data-id]').forEach(c=>paint(c,+c.dataset.id));
  if(space==='graph')Graph.repaint();
  preview.setAttribute('aria-busy',String(!!runner.active));
  preview.dataset.renderer=runner.fallback?'local':'worker';
  preview.setAttribute('aria-label','Composition preview · '+(runner.fallback?'Compatibility mode':'Background renderer'));
  $('size').textContent=(stats.reduced?'Draft ':'')+stats.width+'×'+stats.height;
  if(playing&&$('playbackCache')){
    const loop=runner.loop;
    $('playbackCache').textContent=loop?loop.frames.size+' / '+(state.doc.frames||24)+' cached · '+
      (loop.bytes/1048576).toFixed(1)+' MiB'+(stats.playbackHit?' · Replay':''):'';
  }
  if(!playing&&!stats.reduced&&!runner.active)refreshThumbnail();
  window.refreshChatPreview?.();
}
function draw(changing=false) {
  clearTimeout(settling);
  interactive=!!changing;
  if(changing&&!playing)settling=setTimeout(()=>draw(),160);
  state.frame=Math.min(state.frame,(state.doc.frames||24)-1);
  preview.setAttribute('aria-busy','true');
  const profile=Engine.limits;
  const visible=changing||window.refreshChatPreview?[]:[...visibleCards].filter(c=>c.isConnected&&(!playing||space==='canvas'||!c.tile)).map(c=>+c.dataset.id);
  const slow=runner.samples.length>=3&&runner.stats?.median>50;
  const edge=!window.refreshChatPreview&&(changing||playing)?Math.round((measuredEdge||profile.previewEdge)*(slow ? .67 : 1)):0;
  const live=window.refreshChatPreview?state.doc:Parts.preview();
  runner.submit(live,state.frame,state.selected,!!playing,{profile,visible,edge,solo:!window.refreshChatPreview&&state.solo});
  $('mode').replaceChildren(icon('eye'),state.solo?'Solo #'+numberOf(state.selected):'Output #'+numberOf(Parts.output()));
  $('mode').classList.toggle('solo',state.solo);
  $('mode').setAttribute('aria-label',state.solo?'Preview final output':'Solo selected node');
  if(!$('size').textContent)$('size').textContent=state.doc.width+'×'+state.doc.height;
  position();
}
$('mode').onclick=()=>{state.solo=!state.solo;draw();};
function choose(id) {
  state.selected=id;
  closePanel();
  if(!Parts.visible(get(id)))Parts.leave();
  if(space==='graph')setDock(1);
  rebuild();
}
function rebuild() {
  visibility.disconnect();visibleCards.clear();
  historyButtons();
  document.querySelector('#project strong').textContent=state.doc.title;
  $('count').textContent='NODES  /  '+state.doc.nodes.length;
  $('nodes').replaceChildren();
  let active;
  if(space==='canvas')for (const n of layers().filter(n=>Parts.visible(n)&&!n.outputOf)) {
    const card=button($('nodes'),'',()=>choose(n.id),'card');
    card.setAttribute('aria-label',caption(n));
    card.setAttribute('aria-pressed',String(n.id===state.selected));
    if (n.id===state.selected) {card.classList.add('selected');active=card;}
    watchCard(el(card,'canvas'),n.id);
    el(card,'b','',n.label || title(n));
    el(card,'span','serial',numberOf(n.id));
    if(n.bypass)card.classList.add('off');
    if (n.id===state.doc.output) el(card,'span','pin','OUT');
  }
  if(active)$('nodes').scrollLeft=active.offsetLeft-$('nodes').clientWidth/2+active.offsetWidth/2-$('nodes').getBoundingClientRect().left;
  if(space==='canvas')scanStrip();
  draw();
  inspect();
  if(space==='graph')Graph.show();
  if(space==='timeline')timeline();
  if(space==='assets')showShelf();
}
function displayNode(parent,n,action) {
  const line=button(parent,caption(n),action);
  const c=document.createElement('canvas');
  watchCard(c,n.id);line.prepend(c);paint(c,n.id);
  if (state.doc.output===n.id) el(line,'span','end','OUTPUT');
  return line;
}
function mapPanel(n){
  const spec=Engine.types[n.type],r=n.renderParams||{};
  panel('Surface maps');
  for(const [key,[,label]] of Object.entries(spec.maps)){
    const index=r.maps?.indexOf(key)??-1;
    const source=index<0?null:n.inputs[spec.inputs.length+index];
    button(sheet,label+' · '+(source==null?'Connect':caption(get(source))),()=>{
      panel(label+' map');
      const set=id=>edit(()=>Engine.setMap(state.doc,n,key,id));
      if(source!=null)button(sheet,'Disconnect',()=>set(null));
      const blocked=new Set([n.id]);
      for(const m of Engine.order(state.doc))if(m.inputs.some(id=>blocked.has(id)))blocked.add(m.id);
      for(const m of layers())if(!blocked.has(m.id))displayNode(sheet,m,()=>set(m.id));
    });
  }
}
function pickInput(n,port) {
  panel(Engine.inputLabels(n)[port]+' input');
  el(sheet,'p','','Choose a source. Nodes that would create a loop are hidden.');
  for (const src of layers()) {
    if (!Engine.canConnect(state.doc,n.id,port,src.id)) continue;
    const b=displayNode(sheet,src,()=>edit(()=>Engine.connect(state.doc,n.id,port,src.id)));
    b.classList.toggle('selected',n.inputs[port]===src.id);
  }
  button(sheet,'Add new source',()=>library({target:n.id,port}),'tile','plus');
}
function range(parent,label,value,min,max,update,commit) {
  const row=el(parent,'div','field range');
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
// Work on a copy until Apply so cancellation, undo and playback invalidation
// behave just like edits made with the main inspector controls.
function detailedInputs(n){
  const r=Engine.copyNode(n).renderParams||{},readers=[];
  panel(n.label||title(n));
  const body=el(sheet,'div','tuneBody');
  const group=t=>el(body,'h3','',t);
  const row=t=>el(body,'label','field',t);
  function check(obj,k,label){
    const i=el(row(label),'input');i.type='checkbox';i.checked=!!obj[k];
    readers.push(()=>obj[k]=i.checked);
  }
  function pick(obj,k,label,names){
    const s=el(row(label),'select');
    names.forEach((t,i)=>{if(t)el(s,'option','',t).value=i;});
    s.value=obj[k]??0;
    readers.push(()=>{if(s.value==='')throw Error('Select '+label);obj[k]=Number(s.value);});
  }
  function value(obj,k,label,min=-10000,max=10000,integer=false,variable=false){
    const old=obj[k];
    if(old==null)return;
    const many=Array.isArray(old);
    if(many&&!variable&&old.length>=2&&old.length<=6&&old.every(Number.isFinite)){
      const section=el(body,'div','archiveField');
      el(section,'strong','',label);
      const components=k==='clip'?['Near','Far']:old.length===6?['X min','X max','Y min','Y max','Z min','Z max']:
        /range|lifetime/i.test(label)&&old.length===2?['Min','Max']:['X','Y','Z','W'];
      const inputs=old.map((v,i)=>{
        const item=el(section,'label','socketValue',components[i]||String(i+1));
        const input=el(item,'input');input.type='number';input.step=integer?1:'any';
        input.min=min;input.max=max;input.value=v;
        input.setAttribute('aria-label',label+' · '+(components[i]||String(i+1)));
        return input;
      });
      readers.push(()=>{
        if(inputs.some(x=>!x.value||!x.checkValidity()))throw Error('Check '+label);
        obj[k]=inputs.map(x=>x.valueAsNumber);
      });
      return;
    }
    const input=el(row(label),'input');
    input.type=many?'text':'number';
    if(!many){input.min=min;input.max=max;input.step=integer?'1':'any';}
    input.value=many?old.join(', '):String(old);
    input.maxLength=8192;
    if(!many&&min>=0)input.inputMode=integer?'numeric':'decimal';
    if(!many&&max>min&&max-min<=1000){
      const slider=el(input.parentNode,'input');slider.type='range';slider.min=min;slider.max=max;
      slider.step=integer?1:Math.max(.001,(max-min)/500);slider.value=old;
      slider.setAttribute('aria-label',label+' slider');
      slider.oninput=()=>input.value=slider.value;
      input.oninput=()=>slider.value=input.value;
    }
    readers.push(()=>{
      const a=input.value.split(',').map(v=>v.trim()?Number(v):NaN);
      if((!variable&&a.length!==(many?old.length:1))||a.length>390||
          !a.every(v=>Number.isFinite(v)&&v>=min&&v<=max&&(!integer||Number.isInteger(v))))
        throw Error('Check '+label+' ('+min+' to '+max+')');
      obj[k]=many?a:a[0];
    });
  }
  function pool(k,label,re){
    const i=el(row(label),'input');i.value=r[k];i.maxLength=128;
    readers.push(()=>{if(!re.test(i.value))throw Error('Check '+label);r[k]=i.value;});
  }
  // Keep packed RGBA and fractional stop times intact until a field changes.
  // Only instantiate the picker for the selected entry, even for 256 colors.
  function palette(obj,k,label){
    if(!Array.isArray(obj[k])||!obj[k].length)return;
    const stops=Array.isArray(obj[k][0]),limit=stops?128:256;
    const list=obj[k].map(v=>stops?{position:v[0],color:v[1]}:{color:v});
    const group=el(body,'div','paletteEditor');
    const bar=el(group,'div','row');
    el(bar,'strong','',label);
    const count=el(bar,'small');
    const strip=el(group,'div','colorStrip');
    const editor=el(group,'div','colorEdit');
    const swatch=el(editor,'input');swatch.type='color';swatch.setAttribute('aria-label',label+' color');
    const alpha=el(el(editor,'label','','Alpha'),'input');alpha.type='number';alpha.min=0;alpha.max=255;alpha.step=1;
    alpha.setAttribute('aria-label',label+' alpha');
    const time=el(el(editor,'label','','Position'),'input');
    time.type='number';time.min=0;time.max=1;time.step='any';time.setAttribute('aria-label',label+' position');
    time.parentNode.hidden=!stops;
    const slide=el(group,'input');slide.type='range';slide.min=0;slide.max=1;slide.step=.001;
    slide.hidden=!stops;slide.setAttribute('aria-label',label+' stop');
    const actions=el(group,'div','row');
    const remove=button(actions,'Remove',()=>{
      if(list.length>1){list.splice(active,1);select(Math.min(active,list.length-1));}
    },'');
    const add=button(actions,stops?'Add stop':'Add color',()=>{
      if(!recordColor()||list.length>=limit)return;
      const next={...list[active]};
      if(stops)next.position=(next.position+(list[active+1]?.position??1))/2;
      list.splice(active+1,0,next);select(active+1);
    },'');
    const hex=v=>'#'+[0,8,16].map(s=>((v>>>s)&255).toString(16).padStart(2,'0')).join('');
    let active=0;
    function recordColor(){
      if(!alpha.value||!alpha.checkValidity()||stops&&(!time.value||!time.checkValidity()))return false;
      const [r,g,b]=swatch.value.slice(1).match(/../g).map(x=>parseInt(x,16));
      list[active].color=(r|g<<8|b<<16|alpha.valueAsNumber<<24)>>>0;
      if(stops)list[active].position=time.valueAsNumber;
      strip.children[active].style.backgroundColor=swatch.value;
      return true;
    }
    function select(j){
      active=j;strip.replaceChildren();
      list.forEach((v,i)=>{
        const b=button(strip,'',()=>{if(recordColor())select(i);},'');
        b.style.backgroundColor=hex(v.color);b.setAttribute('aria-label',label+' '+(i+1));
        b.setAttribute('aria-pressed',String(i===j));
      });
      count.textContent=(j+1)+' / '+list.length;
      swatch.value=hex(list[j].color);alpha.value=list[j].color>>>24;
      if(stops)slide.value=time.value=list[j].position;
      remove.disabled=list.length===1;add.disabled=list.length>=limit;
      const tile=strip.children[j];
      strip.scrollLeft=tile.offsetLeft-strip.clientWidth/2+tile.clientWidth/2;
    }
    swatch.oninput=alpha.oninput=recordColor;
    time.oninput=()=>{if(recordColor())slide.value=time.value;};
    slide.oninput=()=>{time.value=slide.value;recordColor();};
    select(0);
    readers.push(()=>{
      if(!recordColor())throw Error('Check '+label);
      obj[k]=stops?list.map(x=>[x.position,x.color]).sort((a,b)=>a[0]-b[0]):list.map(x=>x.color);
    });
  }
  if(['random_shape','recursive_subdiv'].includes(n.type)||r.pathSeeded||r.mapSeeded||r.borderStream||
      n.type==='strands'&&r.meshAngle||n.type==='3d_particle'&&r.emitter){
    r.sequence??=r.signed?1:0;
    const modes=['Legacy mobile',null,'GameMaker desktop'];
    if(['random_shape','recursive_subdiv'].includes(n.type))modes[1]='GameMaker HTML5';
    pick(r,'sequence','Random sequence',modes);
  }
  if(r.tracks)el(body,'p','','Animated fields use the keyframes in Original inputs.');
  if(r.maps?.includes('uv'))value(r,'uvMix','UV mix',0,1);
  if(n.type==='camera3d'){
    group('Camera transform');
    r.placement??=2;r.eye??=[0,0,0];r.orientation??=[0,0,0,1];r.clip??=[.01,50];
    pick(r,'placement','Positioning mode',['Position + rotation','Position + look at','Look at + rotation']);
    value(r,'eye','Position');value(r,'orientation','Camera rotation');
    el(body,'small','','Position + rotation uses a quaternion in X, Y, Z, W order. Look at uses the focus controls on Canvas.');
    group('Projection');
    value(r,'clip','Clipping distance',0,100000);
    check(r,'flipNormalX','Swap normal X');
    readers.push(()=>{
      if(r.clip[0]>=r.clip[1])throw Error('Far clip must exceed near clip');
      if(r.placement===0&&(!Math.hypot(...r.orientation)||r.orientation.length!==4))throw Error('Provide a nonzero quaternion');
    });
  }else if(n.type==='outline'||n.type==='edge_detect'){
    const outline=n.type==='outline',key=outline?'filter':'sides';
    group('Directions');
    const grid=el(body,'div','');grid.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);gap:6px';
    const mask=r[key]?.map(Boolean)||Array(9).fill(true);
    const buttons=Array.from('↖↑↗←•→↙↓↘',(icon,j)=>button(grid,j===4?'All':icon,()=>{
      if(j===4)mask.fill(!mask.every((v,i)=>i===4||v));else mask[j]=!mask[j];
      sync();
    }));
    function sync(){
      buttons.forEach((b,i)=>{
        const on=i===4?mask.every((v,j)=>j===4||v):mask[i];
        b.classList.toggle('primary',on);b.setAttribute('aria-pressed',String(on));
      });
    }
    sync();r[key]=mask;
    if(outline){
      r.stroke=true;r.start??=0;r.threshold??=.5;r.blend??=1;
      pick(r,'profile','Profile',['Circle','Square','Diamond']);
      check(r,'hairline','Hairline at width 1');check(r,'crop','Crop border');
      check(r,'highRes','High resolution');check(r,'antialias','Anti-aliasing');
      pick(r,'border','Outside canvas',['Empty','Clamp','Repeat']);
      value(r,'start','Start (px)',0,32,true);value(r,'threshold','Alpha threshold',0,1);value(r,'blend','Color mix',0,1);
    }else{check(r,'edge','Include transparent edges');pick(r,'colorMode','Colors',['RGB','Gray','Binary']);}
  }else if(n.type==='recursive_subdiv'){
    value(r,'phase','Phase °');value(r,'splits','Split range',0,1);
    pick(r,'source','Color source',['Palette','Random HSV']);
    value(r,'colorSeed','Color seed',0,999999,true);palette(r,'palette','Palette');
    for(const k of ['hue','saturation','value'])value(r,k,k,0,255,true);
    check(r,'curved','Vary gap by depth');value(r,'gapCurve','Gap curve');
  }else if(n.type==='random_shape'){
    check(r,'weighted','Use weighted count at imported count');
    value(r,'amount','Count choices',1,40,true,true);value(r,'range','Size range',0,4);
    pool('forms','Shapes (r, e, t)',/^[ret]+$/);value(r,'offset','Offset range');
    pool('mirror','Mirror (n, h, v, b)',/^[nhvb]+$/);
    value(r,'corners','Corner modes',0,3,true,true);value(r,'cut','Cut probability',0,1);
    value(r,'cutSize','Cut size',0,1);value(r,'cutOffset','Cut offset');
    value(r,'polar','Radial probability',0,1);pool('cutMirror','Cut mirror',/^[nhvb]+$/);
    pick(r,'aa','Sampling',['1×','2×','4×','8×']);
  }else if(n.type==='path_cloud'){
    value(r,'window','Path range',0,1);value(r,'shift','Path shift');value(r,'distance','Distance');
    value(r,'step','Position step');value(r,'wiggle','Position wiggle');value(r,'offset','Offset ranges');
    value(r,'radial','Radial offset');value(r,'anchor','Anchor');check(r,'snap','Snap to pixels');
    value(r,'scaleRange','Random scale',0,16);value(r,'scaleOffset','Scale offsets');
    value(r,'alpha','Opacity',0,1);value(r,'hueShift','Gradient shift');palette(r,'keys','Colors');
  }else if(n.type==='path_stroke'){
    value(r,'start','Path start',0,1);value(r,'shift','Shift');
    check(r,'limit','Clamp shift');check(r,'invert','Invert range');
    check(r,'variable','Width over path');value(r,'widthCurve','Width curve');
    check(r,'dash','Dash');value(r,'pattern','Dash distances',0,512,false,true);
    value(r,'dashShift','Dash shift');palette(r,'keys','Line gradient');
  }else if(n.type==='displace'){
    pick(r,'mapMode','Mode',[r.position?'Linear':null,'Vector','Angle','Gradient',null,'Radial','Zoom']);
    if(r.maps?.includes('axis'))check(r,'separate','Separate axis maps');
    if(r.maskMix!=null)value(r,'maskMix','Mask mix',0,1);
    if(r.maps?.includes('mask')){check(r,'invertMask','Invert mask');check(r,'alphaOnly','Mask alpha only');}
    if(r.channels!=null)value(r,'channels','RGBA bit mask',0,15,true);
    if(r.position)value(r,'position','Linear offset (px)');
    if(r.strengthCurve){check(r,'curved','Use strength curve');value(r,'strengthCurve','Strength curve');}
    value(r,'strength','Strength');value(r,'middle','Midpoint');value(r,'angle','Gradient angle °');value(r,'center','Center');
    check(r,'iterate','Iterate');value(r,'iterations','Iterations',1,64,true);value(r,'repeat','Passes',1,8,true);
    pick(r,'blendMode','Blend',['Replace','Darker','Lighter','Mix']);value(r,'mix','Mix',0,1);
    check(r,'reposition','Reposition');check(r,'fade','Fade distance');check(r,'stopEmpty','Stop at empty pixels');
  }else if(n.type==='perlin'){
    value(r,'lattice','Scale X, Y',.001,1024);value(r,'origin','Position');check(r,'tile','Tile');
    value(r,'rotation','Rotation °');value(r,'frequency','Octave frequency',0,16);value(r,'decay','Amplitude',0,4);
    pick(r,'mode','Blend',['Average','Max','Min','Multiply']);value(r,'input','Input levels');value(r,'output','Output levels');
    pick(r,'colored','Color',['Grayscale','RGB','HSV']);r.ranges.forEach((_,i)=>value(r.ranges,i,'Channel '+(i+1),0,1));
  }else if(n.type==='fxaa'||n.type==='threshold'){
    if(n.type==='fxaa'){
      check(r,'fast','Fast filter at default settings');value(r,'corner','Corner distance',0,8);
    }else{
      pick(r,'adaptive','Algorithm',['Simple','Adaptive mean']);value(r,'radius','Adaptive radius',0,32,true);
      for(const k of ['bright','alpha']){
        group(k==='bright'?'Brightness':'Alpha');
        check(r,k+'On','Enable');check(r,k+'Invert','Invert');
        value(r,k+'Soft','Smoothness',0,1);
        if(k==='alpha'&&r.brightOn||Array.isArray(r[k]))value(r,k,'Threshold or map range',0,1);
        if(r[k+'Curve']){
          check(r,k==='bright'?'useBright':'useAlpha','Remap smoothness');value(r,k+'Curve','Smoothness curve');
        }
      }
      pick(r,'applyAlpha','Brightness output',['RGB','Alpha','RGBA']);check(r,'multiply','Multiply by input');
    }
    group('Output');
    value(r,'channels','Channel bits (R 1, G 2, B 4, A 8)',0,15,true);
    value(r,'maskMix','Mix',0,1);check(r,'invertMask','Invert mask');check(r,'alphaMask','Use mask alpha only');
  }else if(n.type==='region_fill'){
    check(r,'legacySeed','Legacy region colors');
    check(r,'inner','Inner regions only');value(r,'tolerance','Color threshold',0,1);
    value(r,'expand','Expand by pixels',0,32,true);pick(r,'original','Draw original',['None','Above','Behind']);
    if(r.legacyExpand)el(body,'small','','The source requests a one-pixel expansion. Set Expand to 1 to use it.');
    palette(r,'palette','Region palette');
  }else if(n.type==='smoke_density'){
    check(r,'sourceBuffer','Use desktop buffer order');check(r,'axialMask','Use axial velocity mask');
    check(r,'legacyMask','Use density as alpha');check(r,'transparent','Transparent gradient');
    if(!r.linkedDomain){value(r,'grid','Grid width, height',1,1024,true);value(r,'dt','Timestep',0,8);}
    else el(body,'small','','Grid size, pressure, boundary and timestep are on Smoke Domain.');
    value(r,'mask','Velocity expansion',0,32);value(r,'steps','Updates per frame',0,4,true);
    if(!r.linkedDomain)pick(r,'boundary','Boundary',['Free','Wall','Wrap']);value(r,'accel','Acceleration');
    value(r,'inertia','Material inertia');if(!r.linkedDomain)value(r,'pressure','Initial pressure');
    for(const key of ['material','velocity']){
      group(key==='material'?'Material':'Velocity');
      pick(r[key],0,'Dissipation',['Multiply','Subtract']);
      value(r[key],1,'Amount',0,1);value(r[key],2,'Advection correction',0,1);
    }
  }else if(n.type==='sprite_emitter'){
    pick(r,'mode','Particle blend',['Normal','Alpha','Additive','Maximum']);
    value(r,'animSpeed','Playback speed range');check(r.animation,'stretch','Stretch to life');
    pick(r.animation,'end','At end',['Loop','Ping pong','Destroy']);
  }else if(n.type==='polygon_wall'){
    check(r,'floorBoth','Two-sided floor');
    pick(r,'planeAxis','Plane normal',['X','Y','Z']);value(r,'alphaCut','Alpha threshold',0,1);
  }else if(n.type==='strands'){
    if(r.force){
      const f=r.force;
      group('Force field');pick(f,'shape','Field shape',['Circle','Line']);
      value(f,'range','Range',0,4096);value(f,'angle','Direction °');value(f,'strength','Strength');
      value(f,'falloff','Falloff',0,1);value(f,'noise','Turbulence');value(f,'frequency','Frequency');
      value(f,'detail','Octaves',1,12,true);value(f,'seed','Turbulence seed',0,999999,true);
      group('Strand motion');value(f,'rotation','Mesh rotation °');value(f,'offset','Root offset');
      value(f,'quality','Substeps',0,8,true);value(f,'stretch','Stretch',0,1);value(f,'spring','Spring',0,1);
      value(f,'structure','Angular tension',0,1);value(f,'rest','Restitution',0,1);
      group('Paint');
    }
    check(r,'endpoint','Keep final strand color');
    value(r,'tintShift','Tint shift');value(r,'lengthShift','Length gradient shift');
    if(r.scatter!=null){check(r,'scatter','Scatter children');value(r,'children','Child strands',0,16,true);value(r,'spread','Scatter distance',0,128);}
    value(r,'segments','Segments',1,32,true);value(r,'meshAngle','Angle range');value(r,'paintSeed','Color seed',0,999999,true);
    value(r,'width','Width range',0,8);palette(r,'colors','Along strand');palette(r,'tints','Random tint');
  }else if(n.type==='3d_particle'){
    const e=r.emitter,v=r.view;
    el(body,'p','','The camera simulates 3D motion. Fast preview can use vertical physics and ground collisions. Editing path points here changes the mobile copy.');
    if(r.mesh)el(body,'small','','Edit the connected camera to adjust its focus, projection and zoom.');
    else{
      group('Camera');value(v,'focus','Focus XYZ');value(v,'zoom','Zoom',.001,100);
      value(v,'yaw','Horizontal °');value(v,'pitch','Elevation °');value(v,'distance','Camera distance',0,1000);
    }
    if(r.lights){value(r.lights,'ambient','Ambient RGB');r.lights.sources.forEach((_,j)=>value(r.lights.sources,j,'Light '+(j+1)+' XYZ, RGB'));}
    check(r,'vertexTransform','Desktop particle transforms');
    check(e,'billboard','Face camera');pick(e,'blend','Blend',['Normal','Alpha','Add','Maximum']);
    group('Emission');check(e,'enabled','Spawn');pick(e,'mode','Schedule',['Interval','Burst','Trigger']);
    check(e,'trigger','Trigger active');value(e,'delay','Delay',0,240,true);value(e,'duration','Duration',0,240,true);
    value(e,'amount','Birth range',0,100,true);check(e,'loop','Loop');value(e,'warm','Pre-roll (−1 for loop)',-1,240,true);
    pick(e,'shape','Shape',['Box','Sphere','Ring']);value(e,'origin','Origin XYZ');value(e,'span','Extents XYZ');
    value(e,'quaternion','Rotation XYZW');value(e,'life','Lifetime',1,240);
    group('Motion and scale');el(body,'small','','Use a minimum and maximum for each axis in X, Y, Z order.');
    for(const [k,t] of Object.entries({speed:'Velocity',accel:'Acceleration',radialSpeed:'Radial speed',speedCurve:'Speed curve',
      rotation:'Initial angles',spin:'Angular velocity',spinCurve:'Spin curve',axes:'Axis scales',scale:'Scale range',curve:'Scale curve',aspect:'Mesh Y / X'}))value(e,k,t);
    check(e,'align','Face velocity');
    group('Follow path');check(e,'follow','Follow path');
    value(e,'pathRange','Start and end ranges');value(e,'pathCurve','Path deviation');
    check(e,'pathLoop','Close path');
    const path=el(body,'textarea');
    path.rows=4;path.placeholder='One XYZ point per line';path.value=(e.followPoints||[]).map(v=>v.join(', ')).join('\n');
    path.setAttribute('aria-label','Path points XYZ');
    readers.push(()=>{
      const points=path.value.trim()?path.value.trim().split(/\n/).map(v=>v.split(',').map(s=>s.trim()?Number(s):NaN)):[];
      if(points.length>256||points.some(p=>![3,9].includes(p.length)||!p.every(Number.isFinite))||e.follow&&points.length<2)
        throw Error('Provide at least two XYZ points for Follow path');
      e.followPoints=points;
    });
    group('Physics');check(e,'physics','Use gravity');value(e,'gravity','Gravity range');
    group('Ground');check(e,'previewPhysics','Simulate height in fast preview');
    pick(e,'groundMode','Offset type',['Relative','Absolute']);
    check(e,'floor','Ground');value(e,'ground','Ground height');value(e,'bounce','Bounce',0,2);value(e,'friction','Friction',0,1);
    group('Appearance');palette(r,'colors','Random gradient');palette(e,'tint','Lifetime gradient');palette(e,'index','Index palette');
    pick(e,'selection','Index mode',['Loop','Ping pong','Random']);value(e,'alpha','Opacity range',0,1);value(e,'alphaCurve','Opacity curve');
  }
  const applyButton=button(sheet,'Apply',()=>{
    try{for(const read of readers)read();}
    catch(err){toast(err.message);return;}
    edit(()=>{
      n.renderParams=r;
      if(n.type==='3d_particle'&&r.emitter?.follow&&!r.simulate)Desktop.particleCamera(state.doc,n,true);
      const c=n.type==='recursive_subdiv'?r.palette?.[0]:n.type==='path_stroke'?r.keys?.[0]?.[1]:null;
      if(c!=null)n.p[n.type==='recursive_subdiv'?'a':'color']='#'+[0,8,16].map(s=>((c>>>s)&255).toString(16).padStart(2,'0')).join('');
    });
  },'tile primary');
  Archive.tuner(body,applyButton,()=>{
    for(const read of readers)read();
    const draft=Engine.copyNode(n);
    draft.renderParams=r;
    if(n.type==='recursive_subdiv'||n.type==='path_stroke'){
      const c=n.type==='recursive_subdiv'?r.palette?.[0]:r.keys?.[0]?.[1];
      if(c!=null)draft.p[n.type==='recursive_subdiv'?'a':'color']='#'+[0,8,16].map(s=>((c>>>s)&255).toString(16).padStart(2,'0')).join('');
    }
    return {...state.doc,nodes:state.doc.nodes.map(x=>x===n?draft:x)};
  });
}

function inspect() {
  const n=current(), spec=Engine.types[n.type];
  const scroll=inspector.dataset.node===String(n.id)?inspector.scrollTop:0;
  inspector.dataset.node=n.id;
  inspector.replaceChildren();
  const top=el(inspector,'div','row title');
  el(top,'span','serial','#'+numberOf(n.id));
  el(top,'h2','',n.label||title(n));
  const pinned=state.doc.output===n.id;
  const output=button(top,pinned?'Output':'Set output',()=>edit(()=>{state.doc.output=n.id;state.solo=false;}),
    pinned?'pinned':'','output');
  output.disabled=pinned;
  const more=button(top,'',()=>actions(n),'','more');
  more.setAttribute('aria-label','Node options');
  Engine.inputLabels(n).forEach((label,i)=>{
    const row=el(inspector,'div','field',label);
    button(row,caption(get(n.inputs[i])),()=>pickInput(n,i),'','graph');
  });
  if(space==='graph')Parts.settings(inspector,n);
  if(Engine.lighting.active(n.type)||n.id===state.doc.output&&state.doc.nodes.some(v=>Lighting.active(v.type)))
    button(inspector,'Inspect light',()=>inspectLight(n),'tile primary','graph');
  if(Particle.active(n.type)||n.id===state.doc.output&&state.doc.nodes.some(v=>Particle.active(v.type)))
    button(inspector,'Inspect particles',()=>inspectParticles(n),'tile primary','graph');
  if(n.id===state.doc.output)button(inspector,'Compare PixelFX',()=>FxPanel.show(state.doc),'tile','graph');
  if(n.type==='cut_hull'||n.type==='path_light')button(inspector,n.type==='cut_hull'?'Edit cutting planes':'Edit path segments',()=>geometryEditor(n),'tile primary','graph');
  if(n.type==='pixel_stamp')button(inspector,'Edit pixel stamp',()=>stampEditor(n),'tile primary','graph');
  if(n.type==='particle_rule'||n.type==='particle_plot')button(inspector,n.type==='particle_plot'?'Edit plot formula':'Edit particle rule',()=>fieldEditor(n),'tile','graph');
  if(Fields.active(n.type))button(inspector,'Edit field',()=>fieldEditor(n),'tile primary','graph');
  if(state.doc.desktop&&Number.isInteger(n.desktopIndex))
    button(inspector,'Original inputs · #'+(n.desktopIndex+1),()=>Archive.inspect(Desktop.patch(state.doc).data,state.doc.title,closePanel,n.desktopIndex,true));
  if(n.type==='outline'&&!n.outputOf){
    const edge=state.doc.nodes.find(v=>v.outputOf===n.id);
    if(edge)button(inspector,'Solo outline output',()=>{state.solo=true;choose(edge.id);});
  }
  if(n.outputOf&&get(n.outputOf)){button(inspector,'Edit Outline',()=>choose(n.outputOf));return;}
  const details=n.renderParams||{};
  if(spec.maps&&(n.type.startsWith('combine_')||spec.maps.effectMask||details.brightOn!=null||details.corner!=null||details.lattice||details.amount||details.mapMode!=null))
    button(inspector,'Surface maps',()=>mapPanel(n));
  if(n.type==='3d_particle'&&details.sourceId&&get(details.sourceId)){
    button(inspector,'Edit particle source',()=>choose(details.sourceId));
    return;
  }
  if(n.type==='cache_frames')el(inspector,'small','',details.frames?
    'Saved uses the embedded desktop frames. Live evaluates the connected graph including your edits.':'No stored frames. Using the live input.');
  if(n.type==='feedback_in'&&details.feedback&&get(details.feedback))
    button(inspector,'View previous-frame source',()=>choose(details.feedback));
  if(n.type==='camera3d'&&details.cameraId&&get(details.cameraId)){
    button(inspector,'Edit linked camera',()=>choose(details.cameraId));return;
  }
  if(n.type==='threshold'&&details.brightOn!=null){
    el(inspector,'small','',details.brightOn?'Cutoff controls brightness.':'Cutoff controls alpha. Transparent pixels can keep their RGB values.');
  }
  if(n.type==='3d_particle'&&details.emitter){
    button(inspector,details.simulate?'Use fast preview':'Use particle camera',()=>edit(()=>{
      Desktop.particleCamera(state.doc,n,!details.simulate);
    }),'tile primary');
    el(inspector,'small','',details.simulate?'Simulated camera with normals. Particle placement is approximate.':
      'Fast preview. Switch to the particle camera for full motion, paths and lighting.');
  }
  if(n.type==='camera3d'||n.type==='outline'||n.type==='edge_detect'&&details.sides||
     n.type==='fxaa'&&details.corner!=null||n.type==='threshold'&&details.brightOn!=null||
     n.type==='region_fill'&&details.palette||n.type==='polygon_wall'&&details.profile||
     n.type==='smoke_density'&&details.grid||n.type==='sprite_emitter'&&details.animation||
     n.type==='3d_particle'&&details.emitter||n.type==='perlin'&&details.lattice||
     details.pathSeeded||details.mapSeeded||details.borderStream||
     n.type==='random_shape'&&details.amount||n.type==='recursive_subdiv'&&details.splits||
     n.type==='displace'&&details.mapMode!=null||n.type==='path_stroke'&&details.paths||n.type==='strands'&&details.segments)
    button(inspector,n.type==='outline'||n.type==='edge_detect'?'Directions and settings':'Desktop settings',()=>detailedInputs(n));
  if (n.type==='image') {
    button(inspector,'Draw on image',()=>paintEditor(n));
    button(inspector,'Replace image',()=>pickImage({replace:n.id}));
  }
  if (n.group) button(inspector,'Group · '+n.group,()=>showGroup(n.group));
  if(n.type==='shader')el(inspector,'p','',(runner.stats?.backend||'Renderer')+' · Built-in shaders');
  if(n.type==='normal')el(inspector,'p','','Uses the red channel as a height field.');
  if(n.type==='relight')el(inspector,'p','','Connect a normal map as the surface input.');
  if(Engine.rampKeys(n))button(inspector,n.colorRamp?'Edit palette · '+n.colorRamp.length+' colors':'Use a color palette',()=>Cards.inspector(n));
  for (const [key,param] of Object.entries(spec.params)) {
    if(n.colorRamp&&Engine.rampKeys(n).includes(key))continue;
    if(n.type==='smoke_density'&&details.linkedDomain&&key!=='phase')continue;
    if(n.type==='3d_particle'&&details.simulate&&['x','y','radius','gravity','color'].includes(key))continue;
    if (typeof param.value==='number') {
      const animated=n.keys?.some(k=>k.key===key);
      const shown=animated?Motion.sample(state.doc,state.frame).nodes.find(v=>v.id===n.id).p[key]:n.p[key];
      range(inspector,(animated?'◆ ':'')+param.label,shown,param.min,param.max,v=>{
        if(animated) setKey(n,key,v);else n.p[key]=v;
        draw(true);
      },record);
      const row=inspector.lastElementChild;
      const out=row.querySelector('output');
      out.setAttribute('role','button');out.tabIndex=0;
      out.setAttribute('aria-label','Set exact '+param.label);
      out.onclick=e=>{e.preventDefault();precise(n,key,Number(out.value));};
      out.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();out.click();}};
      row.querySelector('span').ondblclick=()=>edit(()=>parameter(n,key,param.value));
      const diamond=button(row,'',e=>{e.preventDefault();timeline(key);},'key'+(animated?' lit':''),'key');
      diamond.setAttribute('aria-label','Animate '+param.label);
    } else if (param.options) {
      const row=el(inspector,'label','field',param.label);
      const select=el(row,'select');
      for (const opt of param.options) el(select,'option','',opt);
      select.value=n.p[key];
      select.onchange=()=>edit(()=>{n.p[key]=select.value;});
    } else {
      const animated=n.keys?.some(k=>k.key===key);
      const shown=animated?Motion.sample(state.doc,state.frame).nodes.find(v=>v.id===n.id).p[key]:n.p[key];
      const row=el(inspector,'div','field colorParam',param.label);
      const b=button(row,shown.toUpperCase(),()=>palette(n,key,param.label,shown),'');
      el(b,'span','swatch').style.background=shown;
      const diamond=button(row,'',()=>timeline(key),'key'+(animated?' lit':''),'key');
      diamond.setAttribute('aria-label','Animate '+param.label);
    }
  }

  inspector.scrollTop=scroll;
}
function palette(n,key,label,shown=n.p[key]) {
  panel(label+' color');
  const grid=el(sheet,'div','palette');
  const apply=value=>edit(()=>{
    if(n.keys?.some(k=>k.key===key))setKey(n,key,value);
    else n.p[key]=value;
  });
  for (const value of ['#181524','#382960','#5247a5','#8082ec','#bdabff','#ffffff',
    '#561f42','#9b4065','#ed6265','#ff956b','#ffda87','#fff6c1',
    '#102836','#1f5563','#258e95','#7de4c2','#bbe472','#66934a']) {
    const b=button(grid,'',()=>custom.use(value),'');
    b.style.background=value;
    b.setAttribute('aria-label',value);
  }
  const custom=Cards.color(sheet,shown,()=>{});
  button(sheet,'Apply color',()=>apply(custom.get()),'tile primary');
}
function nextId() {
  if (state.doc.nodes.length>=Engine.maxNodes) throw Error('Maximum '+Engine.maxNodes+' nodes per project');
  let id=1;
  while (get(id)) id++;
  return id;
}
function actions(n) {
  panel(caption(n));
  if(n.inputs.length===2)button(sheet,'Swap inputs',()=>edit(()=>n.inputs.reverse()));
  for(const [port,src] of n.inputs.entries()){
    button(sheet,'Insert before '+Engine.inputLabels(n)[port],()=>library({source:src,target:n.id,port,insert:true}),'tile','plus');
  }
  const label=field('Node label','text',n.label||'');
  button(sheet,'Rename node',()=>edit(()=>{n.label=label.value.trim();}));
  if(n.inputs.length)button(sheet,n.bypass?'Enable effect':'Bypass effect',()=>edit(()=>{n.bypass=!n.bypass;}));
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
    const copy=Engine.copyNode(n);
    copy.id=nextId();delete copy.outputOf;delete copy.position;delete copy.desktopIndex;state.doc.nodes.push(copy);state.selected=copy.id;state.solo=true;
  }));
  button(sheet,'Reset parameters',()=>edit(()=>{n.p=Engine.node(n.id,n.type).p;}));
  const used=state.doc.nodes.filter(v=>v.inputs.includes(n.id));
  const remove=button(sheet,'Delete node',()=>edit(()=>{
    const replacement=n.inputs[0] || state.doc.nodes.find(v=>v.id!==n.id).id;
    for (const v of used) v.inputs=v.inputs.map(i=>i===n.id?replacement:i);
    if (state.doc.output===n.id) state.doc.output=replacement;
    state.doc.nodes.splice(state.doc.nodes.indexOf(n),1);
    state.selected=replacement;
  }),'tile danger');
  remove.disabled=state.doc.nodes.length===1 || (!n.inputs.length && used.length>0);
  if (remove.disabled) el(sheet,'p','',used.length?'Reconnect dependent nodes first.':'Keep at least one node.');
  else if (used.length) el(sheet,'p','','Deleting bypasses this node using its first input.');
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
  button(sheet,'Master slideshow',()=>Cut.open(),'tile','time');
  button(sheet,'PixelFX studio',Cut.gallery,'tile','star');
  el(sheet,'h3','','Node graph');
  const edge=Engine.limits.edge;
  el(sheet,'p','','Up to '+edge+' × '+edge+' pixels and '+Engine.maxNodes+' nodes on this device.');
  const name=field('Name','text','Untitled');
  const w=field('Width','number',128), h=field('Height','number',128);
  const grid=el(sheet,'div','grid');
  w.max=h.max=edge;
  [...new Set([32,64,128,256,512,edge])].forEach(size=>button(grid,size+' × '+size,()=>{w.value=h.value=size;}));
  button(sheet,'Create',()=>{
    if (!w.value || !h.value || !w.checkValidity() || !h.checkValidity()) return toast('Use whole numbers from 1 to '+edge);
    const d=Engine.blank(+w.value,+h.value);d.title=name.value.trim()||'Untitled';loadProject(d);
  },'tile primary');
}
function inspectLight(n){
  panel('Inspect light');
  const d=state.doc,job=new Execution(),w=d.width,h=d.height;
  job.device=null;
  cancelTask=()=>job.clear();
  const top=el(sheet,'div','fieldPreview'),controls=el(top,'div','row');
  const seek=el(controls,'input'),frame=el(controls,'small');
  Object.assign(seek,{type:'range',min:0,max:(d.frames||24)-1,value:state.frame});
  seek.setAttribute('aria-label','Light frame');
  const status=el(top,'small','fieldProbe','Tap a preview to inspect a pixel');
  const rows=['Composite','Base color','Emitted light'].map((title,i)=>{
    const row=el(sheet,'div','lightPlane');
    el(row,'small','',title);
    const cv=el(row,'canvas');cv.width=w;cv.height=h;
    cv.style.width='min(100%, '+(17*w/h)+'vh)';
    cv.onclick=e=>{
      const r=cv.getBoundingClientRect();
      point=[Math.min(w-1,Math.max(0,Math.floor((e.clientX-r.left)*w/r.width))),
             Math.min(h-1,Math.max(0,Math.floor((e.clientY-r.top)*h/r.height)))];
      update();
    };
    return cv.getContext('2d');
  });
  const note=el(sheet,'small','fieldReport');
  let point;
  function update(){
    frame.textContent='F '+seek.value;
    job.visit(d,+seek.value,[n.id],Engine.limits,(_,version,read)=>{
      const out=read(),planes=Lighting.split(out),base=planes?.base||out;
      const rgb=planes?planes.light.slice():new Uint8ClampedArray(out.length);
      for(let j=3;j<rgb.length;j+=4)rgb[j]=255;
      [out,base,rgb].forEach((data,i)=>rows[i].putImageData(new ImageData(data,w,h),0,0));
      note.textContent=planes?'Light is shown on black. Scrub to compare all three passes.':'No separate emission here. Inspect a layer before flattening or color filters.';
      if(point){
        const [x,y]=point,j=(y*w+x)*4;
        const tuple=(data,count=4)=>data.subarray(j,j+count).join(', ');
        status.textContent='('+x+', '+y+') · Base '+tuple(base)+' · Light '+tuple(rgb,3)+' · Result '+tuple(out);
      }
    });
  }
  seek.oninput=update;update();
}

function inspectParticles(n){
  panel('Inspect particles');
  const d=state.doc,top=el(sheet,'div','fieldPreview'),cv=el(top,'canvas');
  cv.width=d.width;cv.height=d.height;
  cv.style.width='min(100%, '+(20*d.width/d.height)+'vh)';
  const row=el(top,'div','row'),seek=el(row,'input'),frame=el(row,'small');
  Object.assign(seek,{type:'range',min:0,max:(d.frames||24)-1,value:state.frame});
  seek.setAttribute('aria-label','Particle frame');
  const group=el(sheet,'label','field','Layer'),pick=el(group,'select');
  pick.setAttribute('aria-label','Particle node');
  const nodes=d.nodes.filter(v=>Particle.active(v.type));
  for(const v of nodes)el(pick,'option','',caption(v)).value=v.id;
  pick.value=Particle.active(n.type)?n.id:(nodes.find(v=>v.type==='particle_paint')||nodes[0]).id;
  const address=el(sheet,'div','particleAddress');
  function number(label){
    const input=el(el(address,'label','field',label),'input');
    Object.assign(input,{type:'number',min:0,value:0,inputMode:'numeric'});
    input.setAttribute('aria-label',label);
    return input;
  }
  const id=number('Particle ID'),copy=number('Copy');
  const summary=el(sheet,'small','fieldReport'),chips=el(sheet,'div','particleChips'),table=el(sheet,'div','particleValues');
  const job=new Execution();job.device=null;cancelTask=()=>job.clear();
  const ctx=cv.getContext('2d'),fmt=v=>typeof v==='number'?Number(v.toFixed(4)):v;
  function update(auto=false){
    frame.textContent='F '+seek.value;
    const f=+seek.value,sample=Motion.sample(d,f),node=+pick.value;
    table.replaceChildren();chips.replaceChildren();ctx.clearRect(0,0,cv.width,cv.height);
    try{
      const read=(i,j)=>Particle.inspect(Engine,sample,node,i,j);
      let info=auto?read(0,0):read(+id.value,+copy.value);
      if(auto){
        [id.value,copy.value]=info.first[0]||[0,0];
        info=read(+id.value,+copy.value);
      }
      id.max=info.count-1;
      job.visit(d,f,[d.output],Engine.limits,(_,v,get)=>ctx.putImageData(new ImageData(get(),d.width,d.height),0,0));
      for(const [i,j] of info.first){
        const chip=button(chips,i+(j?'·'+j:''),()=>{id.value=i;copy.value=j;update();},'');
        chip.setAttribute('aria-pressed',i===info.id&&j===info.copy);
      }
      const q=info.particle;
      summary.textContent=info.live+' alive · '+info.visible+' enabled · '+(!q?'Inactive at this frame':q.visible?'Enabled':'Hidden by rule');
      if(!q)return;
      const {appearance:a}=q,xy=(x,y)=>fmt(x)+', '+fmt(y);
      ctx.strokeStyle='#79ffe2';ctx.lineWidth=1;
      ctx.strokeRect(Math.floor(q.canvasX)-2.5,Math.floor(q.canvasY)-2.5,6,6);
      const line=(k,v)=>{el(table,'span','',k);el(table,'code','',String(v));};
      line('Generation',q.generation);line('Age / life',fmt(q.age)+' / '+fmt(q.life)+' s');
      line('Canvas px',xy(q.canvasX,q.canvasY));line('Local px',xy(q.x,q.y));
      line('Velocity px/s',xy(q.vx,q.vy));line('Shape',a.shape+' · '+a.color);
      line('Light',fmt(a.power));line('Opacity',fmt(a.alpha));
      for(const [key,signals] of Object.entries(q.rules||{}))for(const [k,v] of Object.entries(signals))line('#'+key+' · '+k,fmt(v));
    }catch(e){summary.textContent=e.message;}
  }
  pick.onchange=()=>update(true);seek.oninput=id.oninput=copy.oninput=()=>update();update(true);
}
function geometryEditor(n){
  const planes=n.type==='cut_hull',rows=Spatial.rows(n.type,n.field);
  panel(planes?'Edit cutting planes':'Edit path segments');
  const bar=el(sheet,'div','row'),select=el(bar,'select');
  select.setAttribute('aria-label',planes?'Cut plane':'Path segment');
  const group=el(sheet,'div','grid');
  const names=planes?['Normal X','Normal Y','Normal Z','Offset','Finish']:['Start X','Start Y','Start Z','End X','End Y','End Z'];
  const finishes=['Table','Facet','Facet 2','Belt','Lower','Lower 2','Prism','Cap','Point','Fracture','Chip'];
  function show(){
    const row=rows[select.selectedIndex];
    group.replaceChildren();
    names.forEach((name,i)=>{
      const label=el(group,'label','tile',name);
      const finish=planes&&i===4;
      const input=el(label,finish?'select':'input');
      input.setAttribute('aria-label',name);
      if(finish)finishes.forEach((name,j)=>el(input,'option','',name).value=String(j));
      else Object.assign(input,{type:'number',min:-256,max:256,step:'any'});
      input.value=row[i];
      input.oninput=()=>row[i]=input.value===''?NaN:Number(input.value);
    });
  }
  function refresh(i){
    select.replaceChildren();
    rows.forEach((_,j)=>el(select,'option','',(planes?'Plane ':'Segment ')+(j+1)));
    select.selectedIndex=i;show();
  }
  select.onchange=show;
  button(bar,'Duplicate',()=>{
    if(rows.length>=(planes?48:96))return toast('Geometry limit reached');
    rows.push(rows[select.selectedIndex].slice());refresh(rows.length-1);
  });
  button(bar,'Remove',()=>{
    if(rows.length===1)return toast('Keep at least one row');
    rows.splice(select.selectedIndex,1);refresh(0);
  });
  el(sheet,'p','',planes?'Each plane keeps points where the dot product of the normal and the position is at most Offset.':'Use object coordinates with Y pointing up. Duplicate a segment to extend the path.');
  const actions=el(sheet,'div','row');
  button(actions,'Cancel',closePanel);
  button(actions,'Apply geometry',()=>{
    const data=rows.map(row=>row.join(' ')).join('\n');
    try{Spatial.rows(n.type,data);}catch(err){toast(err.message);return;}
    closePanel();edit(()=>{n.field=data;});
  },'primary');
  refresh(0);
}
function stampEditor(n){
  panel('Edit pixel stamp');
  const poses=Fields.stamps(n.field),bar=el(sheet,'div','row'),select=el(bar,'select');
  select.setAttribute('aria-label','Stamp pose');
  const tools=el(sheet,'div','stampPens'),cv=el(sheet,'canvas','stampCanvas');
  let pen='0',painting=false;
  function draw(){
    const rows=poses[select.selectedIndex],size=Math.max(1,Math.floor(480/Math.max(rows.length,rows[0].length)));
    cv.width=rows[0].length*size;cv.height=rows.length*size;
    const ctx=cv.getContext('2d');
    rows.forEach((r,y)=>[...r].forEach((c,x)=>{
      ctx.fillStyle=c==='.'?((x+y)%2?'#393945':'#282933'):n.p['c'+c];
      ctx.fillRect(x*size,y*size,size-1,size-1);
    }));
  }
  function refresh(i){
    select.replaceChildren();
    poses.forEach((_,k)=>el(select,'option','','Pose '+(k+1)));
    select.selectedIndex=i;draw();
  }
  select.onchange=draw;
  button(bar,'Duplicate',()=>{
    if(poses.length>=32)return toast('Use up to 32 poses');
    poses.push(poses[select.selectedIndex].slice());refresh(poses.length-1);
  });
  button(bar,'Remove',()=>{
    if(poses.length===1)return toast('Keep at least one pose');
    poses.splice(select.selectedIndex,1);refresh(0);
  });
  for(const c of '01234567.'){
    const b=button(tools,c==='.'?'×':c,()=>{
      pen=c;
      for(const item of tools.children)item.setAttribute('aria-pressed',item===b);
    });
    b.setAttribute('aria-label',c==='.'?'Erase stamp pixel':'Paint palette '+c);
    b.setAttribute('aria-pressed',pen===c);
    if(c!=='.')b.style.backgroundColor=n.p['c'+c];
  }
  function paint(e){
    const r=cv.getBoundingClientRect(),rows=poses[select.selectedIndex];
    const x=Math.floor((e.clientX-r.left)*rows[0].length/r.width);
    const y=Math.floor((e.clientY-r.top)*rows.length/r.height);
    if(!rows[y]||!rows[y][x])return;
    rows[y]=rows[y].slice(0,x)+pen+rows[y].slice(x+1);draw();
  }
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);painting=e.pointerId;paint(e);};
  cv.onpointermove=e=>{if(painting===e.pointerId)paint(e);};
  cv.onlostpointercapture=cv.onpointercancel=cv.onpointerup=()=>{painting=false;};
  refresh(Math.min(poses.length-1,n.p.pose));
  const row=el(sheet,'div','row');
  button(row,'Cancel',closePanel);
  button(row,'Apply stamp',()=>{
    const data=poses.map(rows=>rows.join('\n')).join('\n\n');
    try{Fields.stamps(data);}catch(err){return toast(err.message);}
    closePanel();edit(()=>{n.field=data;});
  },'primary');
}
function fieldEditor(n){
  const rule=(n.type==='particle_rule'||n.type==='particle_plot'),language=rule?Particle:Fields;
  panel(rule?'Particle rule':'Math field');
  const d=state.doc,top=el(sheet,'div','fieldPreview'),cv=el(top,'canvas');
  cv.width=d.width;cv.height=d.height;
  cv.style.width='min(100%, '+(19*d.width/d.height)+'vh)';
  const controls=el(top,'div','row'),seek=el(controls,'input'),frame=el(controls,'small');
  Object.assign(seek,{type:'range',min:0,max:(d.frames||24)-1,value:state.frame});
  seek.setAttribute('aria-label','Field frame');
  const bar=el(sheet,'div','row'),recipes=el(bar,'select');
  recipes.setAttribute('aria-label','Field recipes');
  const menu=[['Current field',language.code(n)]];
  for(const [name,source] of Object.entries(language.presets))if(n.inputs.length||name!=='Surface bands')menu.push([name,source]);
  for(const v of d.nodes)if(v!==n&&v.type===n.type)menu.push([caption(v),language.code(v)]);
  const stash='field.library.'+n.type;
  let saved=[];
  try{saved=JSON.parse(localStorage.getItem(stash)||'[]');if(!Array.isArray(saved))saved=[];}catch{}
  for(const f of saved)menu.push(['Saved · '+f.name,f.source]);
  for(const [i,[name]] of menu.entries())el(recipes,'option','',name).value=i;
  button(bar,'Load',()=>{area.value=menu[recipes.selectedIndex][1];render();},'');
  const area=el(sheet,'textarea','fieldCode');
  area.maxLength=4096;area.setAttribute('aria-label','Field formula');
  area.spellcheck=false;area.autocapitalize='off';area.value=language.code(n);
  const note=el(sheet,'small','fieldReport');note.setAttribute('role','status');
  const apply=button(sheet,'Apply field',()=>edit(()=>{n.field=area.value;}),'tile primary');
  const groups=el(sheet,'div','fieldGroups');
  const help=el(sheet,'details','nodeSettings');el(help,'summary','','Inputs and operations');
  el(help,'p','',language.help);
  el(help,'p','',(rule?Particle.domain.slots:Fields.slots).join(' · '));
  el(help,'p','',Fields.ops.filter(v=>v!=='neg'&&(!rule||v!=='sample')).join('  '));
  el(help,'p','',rule?'Use Inspect particles to follow a particle by ID after applying.':'Use if(test, yes, no), clamp(value, low, high) and mix(a, b, weight). Tap the preview to inspect intermediate values.');
  const name=field('Recipe name','text',n.label||'My field');
  const save=button(sheet,'Save formula on device',()=>{
    const label=name.value.trim();
    if(!label)return toast('Enter a recipe name');
    try{
      const entry={name:label,source:area.value};
      localStorage.setItem(stash,JSON.stringify([entry,...saved.filter(x=>x.name!==label)].slice(0,16)));
      const old=menu.findIndex(([key])=>key==='Saved · '+label);
      if(old<0)el(recipes,'option','','Saved · '+label).value=menu.length;
      menu[old<0?menu.length:old]=['Saved · '+label,area.value];
      saved=JSON.parse(localStorage.getItem(stash));
      toast('Formula saved. The latest 16 recipes are kept.');
    }catch{toast('No space for recipe');}
  });
  let timer,currentDoc;
  const previewJob=new Execution(),status=el(top,'small','fieldProbe','Tap a pixel to inspect');
  previewJob.device=null;
  cancelTask=()=>{clearTimeout(timer);previewJob.clear();};
  function render(){
    clearTimeout(timer);if(!area.isConnected)return;
    groups.replaceChildren();frame.textContent='F '+seek.value;
    const ctx=cv.getContext('2d');ctx.clearRect(0,0,d.width,d.height);
    status.textContent=rule?'Draft point positions · Apply to update the graph':'Tap a pixel to inspect';currentDoc=null;
    try{
      const program=language.compile(area.value);
      const draft={...d,nodes:d.nodes.map(v=>v.id===n.id?{...v,field:area.value,bypass:false}:v)};
      Engine.validate(draft);
      const sampled=Motion.sample(draft,+seek.value);
      previewJob.visit(draft,+seek.value,[n.id],Engine.limits,(_,version,read)=>{
        ctx.putImageData(new ImageData(read(),d.width,d.height),0,0);
      });
      currentDoc=sampled;
      note.textContent=program.steps.length+' operations per '+(rule?'particle':'pixel')+' · '+program.groups.length+' groups';
      for(const g of program.groups)el(groups,'code','',g.name+'('+g.inputs.join(', ')+') → number');
      apply.disabled=save.disabled=false;
    }catch(e){note.textContent=e.message;apply.disabled=save.disabled=true;}
  }
  cv.onclick=e=>{
    if(!currentDoc||rule)return;
    const r=cv.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*d.width/r.width),y=Math.floor((e.clientY-r.top)*d.height/r.height);
    if(x<0||y<0||x>=d.width||y>=d.height)return;
    const p=Fields.probe(Engine,currentDoc,n.id,x,y);
    status.textContent=x+', '+y+' · '+Object.entries(p.signals).map(([k,v])=>k+' '+Number(v.toFixed(3))).join(' · ');
  };
  area.oninput=()=>{clearTimeout(timer);currentDoc=null;apply.disabled=save.disabled=true;timer=setTimeout(render,160);};
  seek.oninput=render;render();
}
function projectPoints(){
  panel('Attachment points');
  const doc=state.doc,points=doc.points||[];
  el(sheet,'p','',doc.width+' × '+doc.height+' px · Coordinates start at the top left. Set Origin to rotate a slideshow layer around that point. Other layers can follow any named point.');
  function form(index){
    panel(index<0?'Add point':'Edit point');
    const p=points[index]||{name:points.some(a=>a.name==='Origin')?'':'Origin',x:Math.round(doc.width/2),y:Math.round(doc.height/2)};
    const name=field('Name','text',p.name),x=field('X px','number',p.x),y=field('Y px','number',p.y);
    name.maxLength=32;
    for(const input of [x,y]){input.min=-2048;input.max=2048;}
    function save(remove){
      const next=points.slice();
      if(remove)next.splice(index,1);
      else next[index<0?points.length:index]={name:name.value.trim(),x:x.valueAsNumber,y:y.valueAsNumber};
      try{Engine.validatePoints(next);}catch(e){return toast(e.message);}
      if(edit(()=>{doc.points=next;}))projectPoints();
    }
    button(sheet,'Save point',()=>save(false),'tile primary');
    if(index>=0)button(sheet,'Remove point',()=>save(true),'tile danger');
    button(sheet,'Back',projectPoints);
  }
  button(sheet,'Add point',()=>form(-1),'tile primary','plus').disabled=points.length>=32;
  points.forEach((p,i)=>button(sheet,p.name+' · '+p.x+', '+p.y+' px',()=>form(i),'tile'));
}
$('projectSettings').onclick=()=>{
  panel('Project settings');
  button(sheet,'Export',exportOptions,'tile primary','save').id='export';
  el(sheet,'h3','','Project');
  button(sheet,'Attachment points',projectPoints);
  button(sheet,'Project variables',variables);
  const name=field('Title','text',state.doc.title);
  button(sheet,'Rename',()=>edit(()=>{state.doc.title=name.value.trim()||'Untitled';}));
  button(sheet,'Render statistics',stats);
  el(sheet,'p','','Create or open projects in Assets. Use Export to save a portable copy. Touch and pen preferences are on the inspector toolbar.');
  el(sheet,'p','','Projects autosave separately on this device. Save a project before clearing data or uninstalling. Desktop import is experimental. Keep originals.');
  el(sheet,'h3','','Touch guide');
  el(sheet,'p','','Pinch or double-tap the preview to zoom. Drag to pan. Tap Output to solo the selected node. Swipe the node strip or use Graph. To blend two sources, set one as output, select the other, then add Blend.');
};
// Native output goes to a temporary file in bounded pieces. Browsers use
// blob parts for download. The Android bridge never receives a complete GIF.
function fileSink(kind){
  const native=window.AndroidFiles,parts=[];
  if(native&&!native.begin(kind))throw Error('Finish saving the previous document or check storage');
  return {
    write(bytes){
      if(!native){parts.push(bytes);return;}
      for(let offset=0;offset<bytes.length;offset+=98304){
        const piece=bytes.subarray(offset,offset+98304);
        if(!native.append(Pipeline.base64(piece)))throw Error('Unable to write export. Check storage.');
      }
    },
    abort(){if(native)native.abort();parts.length=0;},
    finish(){
      if(native){if(!native.finish())throw Error('Unable to finish saving');return;}
      const a=document.createElement('a');
      a.download=kind==='vtt'?'captions.vtt':kind==='pxc'?'desktop-copy.pxc':kind==='gif'?'composition.gif':kind==='png'?'composition.png':'composition.pcm.json';
      a.href=URL.createObjectURL(new Blob(parts,{type:kind==='json'?'application/json':'application/octet-stream'}));
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    }
  };
}
function save(kind) {
  if(kind==='png')return sequence('still');
  let sink;
  try{
    sink=fileSink('json');
    const utf8=new TextEncoder(),write=s=>sink.write(utf8.encode(s));
    const {nodes,...meta}=state.doc;
    write(JSON.stringify(meta).slice(0,-1)+',"nodes":[');
    nodes.forEach((node,index)=>{
      if(index)write(',');
      if(node.type!=='image'){write(JSON.stringify(node));return;}
      const {rgba,...rest}=node;
      write(JSON.stringify(rest).slice(0,-1)+',"rgba":"');
      const bytes=Engine.bytes(rgba);
      // Chunk size is divisible by three so only the last block has padding.
      for(let i=0;i<bytes.length;i+=98304)write(Pipeline.base64(bytes.subarray(i,i+98304)));
      write('"}');
    });
    write(']}');deliver(kind,sink);
  }catch(err){sink?.abort();toast(err.message);}
}
function deliver(kind,data) {
  let sink;
  try{
    if(data instanceof Uint8Array){sink=fileSink(kind);sink.write(data);}
    else sink=data;
    sink.finish();closePanel();
  }catch(err){sink?.abort();toast(err.message);}
}
function exportOptions(){
  panel('Export');
  el(sheet,'p','','PNG uses output #'+numberOf(state.doc.output)+' at '+state.doc.width+' × '+state.doc.height+' pixels, even in solo view.');
  button(sheet,'Master graph',()=>Parts.master());
  if(state.doc.desktop)button(sheet,'Desktop compatibility report',()=>desktopReport(state.doc,false));
  button(sheet,'Animated GIF',()=>sequence('gif'));
  button(sheet,'PNG sprite sheet',()=>sequence('png'));
  button(sheet,'Save PNG',()=>save('png'),'tile primary','save');
  button(sheet,'Save editable project (.pcm.json)',()=>save('json'),'tile','save');
};
$('jsonFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if (!file) return;
  try {
    if (file.size>36000000) throw Error('Project exceeds 36 MB');
    const parsed=await Desktop.read(new Uint8Array(await file.arrayBuffer()));
    if(parsed?.format===Stage.format)await Cut.open(parsed);
    else if(parsed?.format==='pcm-1')await loadProject(Vault.binary(parsed));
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
    const w=state.doc.width,h=state.doc.height;
    const source=await createImageBitmap(file,{resizeWidth:w,resizeHeight:h,resizeQuality:'pixelated'});
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
    ctx.drawImage(source,0,0,w,h);source.close();
    const rgba=ctx.getImageData(0,0,w,h).data;
    if (imageRequest.replace) edit(()=>{get(imageRequest.replace).rgba=rgba;});
    else addNode('image',imageRequest,rgba);
  } catch {toast('Image could not be decoded');}
};

function groupPanel(n) {
  panel('Group nodes');
  const name=field('Group','text',n.group||'Group 1');
  const members=new Set(state.doc.nodes.filter(v=>v===n||n.group && n.group===v.group).map(v=>v.id));
  button(sheet,'Apply group',()=>edit(()=>{
    for(const v of state.doc.nodes) {
      if(members.has(v.id)) v.group=name.value.trim();
      else if(n.group && v.group===n.group) delete v.group;
    }
  }),'tile primary');
  for(const v of state.doc.nodes) {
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
  for(const n of state.doc.nodes.filter(v=>v.group===name)) displayNode(sheet,n,()=>choose(n.id));
}
function paintEditor(n,port) {
  panel('Draw pixels');
  const w=state.doc.width,h=state.doc.height;
  const toolbar=el(sheet,'div','tools-paint');
  const info=el(sheet,'div','penInfo','Hover with a pen to inspect a pixel');
  const pad=el(sheet,'div','paintPad');
  const canvas=el(pad,'canvas');canvas.id='brush';
  const cursor=el(pad,'div','penCursor');cursor.hidden=true;
  const box=el(pad,'div','selectionBox');box.hidden=true;
  canvas.width=w;canvas.height=h;
  pad.style.width='min(100%, '+(43*w/h)+'vh)';
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(n){
    // The worker may still be rendering a different selection.
    ctx.putImageData(new ImageData(Engine.bytes(n.rgba),w,h),0,0);
  }
  const options=el(sheet,'div','tools-paint');
  const sizes=el(options,'select');sizes.setAttribute('aria-label','Brush size');
  el(sizes,'option','','Auto · pen up to 6 px').value=0;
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
    box.hidden=!rect;
    if(rect)Object.assign(box.style,{left:100*rect[0]/w+'%',top:100*rect[1]/h+'%',width:100*rect[2]/w+'%',height:100*rect[3]/h+'%'});
    canvas.style.outlineColor=rect?'var(--mint)':'';
    status.textContent=rect?'Selection '+rect.join(', ')+' · Draw inside or tap All.':'Select a rectangle to restrict strokes.';
  }
  button(options,'Undo',()=>{if(active===null&&history.length)ctx.putImageData(history.pop(),0,0);},'');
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
  let active=null,lastSize=1,priorSelection;
  function width(e){
    const pressure=e.pointerType==='pen'&&prefs.pressure;
    const maximum=+sizes.value||(pressure?6:1);
    return pressure?Math.max(1,Math.round(maximum*Math.min(1,e.pressure||0))):maximum;
  }
  function indicate(e,hover=false){
    const [x,y]=point(e);
    const size=hover?(+sizes.value||(prefs.pressure?6:1)):width(e);
    const shade=hover?'#'+Array.from(ctx.getImageData(x,y,1,1).data,c=>c.toString(16).padStart(2,'0')).join(''):'';
    info.textContent=x+', '+y+' · '+(hover?shade+' · up to ':e.pointerType==='pen'?'Pressure '+Math.round(100*e.pressure)+'% · ':'')+size+' px';
    cursor.hidden=false;
    Object.assign(cursor.style,{left:(x-(size>>1))*100/w+'%',top:(y-(size>>1))*100/h+'%',width:size*100/w+'%',height:size*100/h+'%'});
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
      const next=width(e);
      for(let i=0;i<=steps;i++) {
        const size=mode==='Line'?next:Math.round(lastSize+(next-lastSize)*i/steps);
        const a=Math.round(x+(pos[0]-x)*i/steps)-(size>>1);
        const b=Math.round(y+(pos[1]-y)*i/steps)-(size>>1);
        if(mode==='Erase'||e.eraser) ctx.clearRect(a,b,size,size);else ctx.fillRect(a,b,size,size);
      }
    }
    ctx.restore();prev=pos;lastSize=width(e);
  }
  function begin(e){
    if(origin||prefs.penOnly&&e.pointerType!=='pen')return;
    if(mode==='Pick') {
      const data=ctx.getImageData(...point(e),1,1).data;
      hex.value='#'+[...data.slice(0,3)].map(x=>x.toString(16).padStart(2,'0')).join('');
      switchTo('Pen');return;
    }
    if(!/^#[0-9a-f]{6}$/i.test(hex.value)) return toast('Use a color like #FF956B');
    if(e.pointerId!==-1)canvas.setPointerCapture(e.pointerId);
    active=e.pointerId;priorSelection=selection;lastSize=width(e);
    prev=origin=point(e);
    if(mode!=='Select') {history.push(pixels());if(history.length>10)history.shift();}
    if(mode!=='Select'&&history.length>Math.max(1,Math.floor(Engine.limits.history/(w*h*4))))history.shift();
    stroke(e);indicate(e);
  }
  function move(e,show=true){
    if(active!==e.pointerId)return;
    stroke(e);if(show)indicate(e);
  }
  function finish(cancel){
    if(active===null)return;
    if(mode==='Select'){if(cancel)showSelection(priorSelection);switchTo('Pen');}
    else if(cancel&&history.length)ctx.putImageData(history.pop(),0,0);
    origin=active=null;cursor.hidden=true;
  }
  canvas.onpointerdown=begin;
  canvas.onpointermove=e=>{
    if(active===null&&e.pointerType==='pen'){indicate(e,true);return;}
    const batch=e.getCoalescedEvents?.();
    if(batch?.length)batch.forEach((sample,i)=>move(sample,i===batch.length-1));else move(e);
  };
  canvas.onpointerup=e=>{if(active===e.pointerId)finish(false);};
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(active===e.pointerId)finish(true);};
  canvas.onpointerleave=()=>{if(active===null)cursor.hidden=true;};
  if(prefs.penOnly)el(sheet,'p','','Pen only is on. Change this in Touch & pen settings.');
  const bounds=()=>{
    const r=canvas.getBoundingClientRect(),s=sheet.getBoundingClientRect();
    window.AndroidFiles?.brushBounds?.(r.left/innerWidth,Math.max(r.top,s.top)/innerWidth,r.right/innerWidth,Math.min(r.bottom,s.bottom)/innerWidth);
  };
  const observer=new ResizeObserver(bounds);observer.observe(canvas);observer.observe(sheet);
  sheet.addEventListener('scroll',bounds);
  window.brushPen=(action,e)=>{
    if(action==='hover')indicate(e,true);
    if(action==='leave')cursor.hidden=true;
    if(action==='down')begin(e);
    if(action==='move')move(e,e.last);
    if(active===-1&&(action==='up'||action==='cancel'))finish(action==='cancel');
  };
  window.releaseBrush=()=>{
    observer.disconnect();sheet.removeEventListener('scroll',bounds);
    window.AndroidFiles?.brushBounds?.(0,0,0,0);
    window.releaseBrush=window.brushPen=null;
  };
  button(sheet,'Apply drawing',()=>{
    const rgba=pixels().data;
    if(n) edit(()=>{n.rgba=rgba;});else addNode('image',port||{},rgba);
  },'tile primary');
}

function setKey(n,key,value,mode) {
  const old=n.keys?.find(k=>k.key===key&&k.frame===state.frame);
  mode??=old?Motion.interpolation(old):'linear';
  n.keys=(n.keys||[]).filter(k=>k.key!==key||k.frame!==state.frame);
  n.keys.push({key,frame:state.frame,value,hold:mode==='hold',interpolation:mode});
}
function stopPlayback(){
  const running=playing;
  clearInterval(playing);playing=null;
  runner.releaseFrames();
  if($('playbackCache'))$('playbackCache').textContent='';
  if(running)draw();
  if($('play'))$('play').textContent='Play';
  window.refreshChatPreview?.();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlayback();});
function startPlayback(){
  if(playing)return;
  const frames=state.doc.frames||24;
  if(state.doc.loop===false&&state.frame>=frames-1){state.frame=0;draw();}
  const sync=()=>{if(space==='timeline')syncTimeline?.();window.refreshChatPreview?.();};
  playing=setInterval(()=>{
    if(runner.active)return;
    if(state.doc.loop===false&&state.frame>=frames-1){stopPlayback();inspect();return;}
    state.frame=(state.frame+1)%frames;
    draw();sync();
  },1000/(state.doc.fps||12));
  sync();
}
function timeline(key) {
  if(space!=='timeline'){workspace('timeline');if(!key)return;}
  const sheet=$('track');
  sheet.replaceChildren();
  const n=current(), spec=Engine.types[n.type];
  const params=Object.keys(spec.params).filter(k=>Motion.schema(spec.params[k]).keyable);
  key=key||params[0];
  const frames=state.doc.frames||24, fps=state.doc.fps||12;
  const target=el(sheet,'select','trackTarget');
  target.setAttribute('aria-label','Animate node');
  for(const item of layers())el(target,'option','',caption(item)+(item.keys?.length?' ◆':'')).value=item.id;
  target.value=n.id;
  target.onchange=()=>choose(+target.value);
  const row=el(sheet,'div','row');
  const play=button(row,playing?'Pause':'Play',()=>{
    if(playing){stopPlayback();timeline(key);inspect();return;}
    startPlayback();play.textContent='Pause';
  },'primary');
  play.id='play';
  const slider=el(row,'input');slider.type='range';slider.min=0;slider.max=frames-1;
  slider.setAttribute('aria-label','Frame');
  const counter=el(row,'small');
  el(sheet,'small','','').id='playbackCache';
  button(row,fps+' fps',()=>{
    closePanel();panel('Timing');
    const sheet=$('sheet');
    const count=field('Frames','number',frames), rate=field('FPS','number',fps);
    count.max=120;rate.max=30;
    const repeat=el(el(sheet,'label','field','Loop playback and GIF'),'input');
    repeat.type='checkbox';repeat.checked=state.doc.loop!==false;
    el(sheet,'p','','1–120 frames, 1–30 fps. Shortening the timeline hides later keys.');
    button(sheet,'Apply',()=>{
      if(!count.value||!rate.value||!count.checkValidity()||!rate.checkValidity())return toast('Check frame count and FPS');
      edit(()=>{state.doc.frames=+count.value;state.doc.fps=+rate.value;state.doc.loop=repeat.checked;});
      timeline(key);
    },'tile primary');
  },'');
  const modeButton=button(sheet,state.doc.loop===false?'Play once':'Loop',()=>{
    stopPlayback();edit(()=>{state.doc.loop=state.doc.loop===false;});timeline(key);
  },'playMode');
  modeButton.setAttribute('aria-label','Loop playback and GIF');
  modeButton.setAttribute('aria-pressed',String(state.doc.loop!==false));
  function seek(f,scrub=false) {
    state.frame=f;draw(scrub);syncTimeline();
  }
  syncTimeline=()=>{
    const f=state.frame;
    slider.value=f;counter.textContent=(f+1)+'/'+frames;
    if(key) {
      const v=Motion.sample(state.doc,f).nodes.find(v=>v.id===state.selected).p[key];
      value.value=v;value.dataset.negative='';value.syncSign?.();
      const k=n.keys?.find(k=>k.key===key&&k.frame===f);
      mode.value=k?Motion.interpolation(k):'linear';
    }
  }
  slider.oninput=()=>{stopPlayback();play.textContent='Play';seek(+slider.value,true);inspect();};
  let value,mode;
  if(key) {
    const line=el(sheet,'div','field');
    const names=el(line,'select');names.setAttribute('aria-label','Parameter');
    for(const p of params)el(names,'option','',spec.params[p].label).value=p;
    names.value=key;names.onchange=()=>timeline(names.value);
    const field=Motion.schema(spec.params[key]),color=field.type==='color';
    value=el(line,'input');value.type=color?'color':'number';
    if(!color){value.min=field.min;value.max=field.max;}
    value.setAttribute('aria-label','Key value');
    if(+value.min<0)signButton(line,value);
    mode=el(line,'select');mode.setAttribute('aria-label','Interpolation');
    for(const m of field.interpolation)el(mode,'option','',m.charAt(0).toUpperCase()+m.slice(1)).value=m;
    const buttons=el(sheet,'div','grid');
    function change(fn) {
      stopPlayback();
      edit(fn);timeline(key);
    }
    button(buttons,'Set key',()=>{
      if(!value.value||!value.checkValidity())return toast('Enter '+value.min+' to '+value.max);
      change(()=>setKey(n,key,color?value.value:+value.value,mode.value));
    },'tile primary');
    button(buttons,'Remove key',()=>change(()=>{n.keys=(n.keys||[]).filter(k=>k.frame!==state.frame||k.key!==key);}));
    const keys=el(sheet,'div','tools-paint');keys.style.marginTop='8px';
    for(const k of (n.keys||[]).filter(k=>k.key===key&&k.frame<frames).sort((a,b)=>a.frame-b.frame)) {
      button(keys,'◆ '+(k.frame+1)+' · '+k.value,()=>{seek(k.frame);inspect();},'');
    }
    el(sheet,'p','','Set a value on two different frames to interpolate. Hold keeps the first value until the next key.');
  } else el(sheet,'p','','Select a node with color or number parameters to add keys.');
  syncTimeline();
}
function sequence(kind) {
  const {width,height}=state.doc;
  const profile=Engine.limits,format=kind==='gif'?'gif':'png';
  const limit=kind==='gif'?profile.gifPixels:profile.sheetPixels;
  if(kind!=='still'&&width*height*(state.doc.frames||24)>limit)
    return toast('At this size you can export up to '+Math.floor(limit/(width*height))+' frames.');
  let sink;
  try{sink=fileSink(format);}catch(error){return toast(error.message);}
  panel('Rendering '+({still:'PNG',gif:'GIF',png:'sprite sheet'})[kind]);
  const label=el(sheet,'p','','Preparing frames…');
  const bar=el(sheet,'progress');bar.value=0;bar.style.width='100%';
  button(sheet,'Cancel export',closePanel);
  const request={doc:Pipeline.pack(state.doc).doc,kind,frame:state.frame,profile};
  cancelTask=exportJob(request,(i,total)=>{
    label.textContent='Frame '+i+' of '+total;
    bar.max=total;bar.value=i;
  },sink,result=>{
    cancelTask=null;
    deliver(format,result);
  },message=>{closePanel();toast('Unable to export. '+message);});
}
function variables() {
  panel('Project variables');
  el(sheet,'p','','Use one number or comma-separated values. Arrays repeat once per frame. Tap a variable to edit it.');
  const name=field('Name','text','speed');
  const values=field('Values','text','1, 2, 3');values.maxLength=4096;
  const row=el(sheet,'div','grid');
  button(row,'Set variable',()=>edit(()=>{
    const data=values.value.split(',').map(v=>v.trim()?Number(v):NaN);
    state.doc.variables={...(state.doc.variables||{}),[name.value.trim()]:data};
  }),'tile primary');
  button(row,'Remove',()=>edit(()=>{if(state.doc.variables)delete state.doc.variables[name.value.trim()];}));
  for(const [k,v] of Object.entries(state.doc.variables||{})) {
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
    const members=state.doc.nodes.filter(n=>n.group===name);
    const ids=new Map(), copies=[];
    for(const src of members) {
      const copy=Engine.copyNode(src);
      copy.id=nextId();delete copy.position;delete copy.desktopIndex;ids.set(src.id,copy.id);
      copy.group=name.slice(0,30)+' '+(members[0].id)+'-'+(copies[0]?.id||copy.id);
      copies.push(copy);state.doc.nodes.push(copy);
    }
    for(const n of copies)n.inputs=n.inputs.map(id=>ids.get(id)||id);
    state.selected=ids.get(state.selected)||copies[0].id;state.solo=true;
  });
}

function desktopReport(d,opening) {
  try {
    const result=Desktop.convert(d.desktop);
    const patch=Desktop.patch(d);
    panel('Desktop compatibility');
    button(sheet,'Desktop wiring',()=>Parts.source());
    button(sheet,'Explore original graph',()=>Archive.inspect(patch.data,d.title,()=>desktopReport(d,opening)));
    el(sheet,'h2','',result.count+' of '+d.desktop.nodes.length+' nodes approximated');
    el(sheet,'p','','Preview uses mobile defaults for unmapped parameters. Mapped keyframes use linear interpolation. External assets, expressions and scripts are not evaluated. Unsupported branches do not render.');
    if(result.folded)el(sheet,'p','',result.folded+' linked value nodes evaluated at import.');
    if(!result.count)el(sheet,'p','','No renderable branch. The mobile preview is a placeholder.');
    if(result.skipped.length) {
      el(sheet,'h3','','Unsupported or disconnected');
      el(sheet,'p','',[...new Set(result.skipped)].join(', '));
    }
    el(sheet,'p','','The editable mobile project retains the original desktop data. Desktop copies preserve the source graph and update mapped fields. Direct surface rewires between supported original nodes are exported. New mobile nodes, deleted nodes and mobile timeline edits are not converted. Original scripts remain in the copy. Only open trusted files on desktop.');
    if(opening)button(sheet,'Import a mobile copy',()=>loadProject(d),'tile primary');
    else {
      el(sheet,'p','',patch.changes+' mapped changes will be written to a new desktop file.');
      button(sheet,'Export experimental .pxc copy',()=>deliver('pxc',new TextEncoder().encode(JSON.stringify(patch.data))),'tile primary');
    }
  } catch(error) {toast('Desktop conversion failed. '+error.message);}
}

function stats() {
  panel('Render statistics');
  const info=runner.stats;
  button(sheet,'Profile this device',profileDevice,'tile primary');
  el(sheet,'h3','',runner.fallback?'Compatibility mode':'Background renderer');
  if(info){
    el(sheet,'p','',state.doc.nodes.length+' nodes · '+info.ms.toFixed(1)+' ms for the last evaluation · '+info.backend);
    el(sheet,'p','',info.updates+' updated previews · '+(info.transferred/1024).toFixed(1)+' KiB of preview data · '+info.skipped+' superseded requests');
    el(sheet,'p','',(info.bytes/1048576).toFixed(2)+' MiB in cached surfaces. This excludes thumbnails, history and WebView memory.');
  }else el(sheet,'p','','Waiting for the first frame.');
  if(info){
    el(sheet,'p','',info.samples+' recent full-resolution updates · Median '+info.median.toFixed(1)+' ms · 95th percentile '+info.p95.toFixed(1)+' ms from dispatch to delivery');
    el(sheet,'p','',info.gpu+' GPU passes · '+info.cpu+' CPU passes · '+info.reads+' GPU reads · '+info.hits+' cache hits');
    el(sheet,'p','',info.evictions+' evictions · '+info.textureReuses+' reused textures · '+info.reused+' reused CPU buffers');
    if(info.fallback)el(sheet,'p','','CPU fallback · '+info.fallback.slice(0,120));
  }
  const profile=Engine.limits;
  el(sheet,'h3','','Device limits');
  el(sheet,'p','','Interaction preview up to '+(measuredEdge||profile.previewEdge)+' px. Full resolution returns after edits.');
  el(sheet,'p','',profile.heap+' MiB memory class · '+profile.cache/1048576+' MiB cache per job · '+profile.assets/1048576+' MiB image budget');
  el(sheet,'p','',profile.edge+' px per side · '+profile.nodes+' nodes · '+profile.gifPixels/1048576+' Mi pixels per GIF');
  el(sheet,'p','','Project schema '+state.doc.schema+' · '+(new TextEncoder().encode(JSON.stringify(Engine.split(state.doc,()=>null))).length/1024).toFixed(1)+' KiB');
  el(sheet,'p','',Object.keys(Engine.types).length+' mobile node types · '+Object.keys(Desktop.mappings).length+' desktop mappings');
}

// Use the same queue as the live editor, but keep this project's cache,
// selection, undo stack, original images and save status untouched.
function profileDevice(){
  panel('Profile this device');
  const profile=Engine.limits,sizes=[128,256,512],doc=Engine.example();
  const label=el(sheet,'p','','Measuring Dusk ridge…');
  const progress=el(sheet,'progress');progress.max=sizes.length*7;progress.value=0;
  progress.style.width='100%';
  const results=el(sheet,'div');
  const cancel=button(sheet,'Stop test',closePanel);
  const times=[];
  let index=0,pass=0,recommended=128;
  const queue=new PreviewQueue((tiles,info)=>{
    if(cancelTask!==stop)return;
    if(pass>=2)times.push(info.elapsed);
    progress.value++;
    if(++pass===7){
      const median=times.sort((a,b)=>a-b)[2];
      el(results,'p','',sizes[index]+' × '+sizes[index]+' · '+median.toFixed(1)+' ms · '+info.backend);
      if(median<=33)recommended=sizes[index];
      pass=0;index++;times.length=0;
    }
    if(index===sizes.length){
      stop();cancelTask=null;
      measuredEdge=Math.min(profile.previewEdge,recommended);
      label.textContent='Median of five edits per size after two warm-ups, including worker delivery. This session will use up to '+measuredEdge+' px while dragging.';
      cancel.textContent='Done';
      results.id='profileResults';
      return;
    }
    requestAnimationFrame(next);
  },err=>{closePanel();toast('Profile failed. '+err);});
  function stop(){queue.clear();}
  function next(){
    if(cancelTask!==stop)return;
    doc.width=doc.height=sizes[index];
    doc.nodes[2].p.x=35+pass*5;
    label.textContent='Testing '+sizes[index]+' × '+sizes[index]+'…';
    queue.submit(doc,0,3,false,{profile,visible:[]});
  }
  cancelTask=stop;next();
}
