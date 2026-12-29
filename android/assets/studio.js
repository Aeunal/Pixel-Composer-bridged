'use strict';
let space='canvas',dock=1,zoom=1,tx=0,ty=0;
const surface=$('surface');
const wide=matchMedia('(min-aspect-ratio: 6/5), (min-width: 840px)');
function preference(key,fallback){
  try{return JSON.parse(localStorage.getItem('studio.'+key))??fallback;}catch{return fallback;}
}
function storePreference(key,value){
  try{localStorage.setItem('studio.'+key,JSON.stringify(value));}
  catch{toast('Preference could not be saved');}
}
const prefs={left:false,penOnly:false,pressure:true,handles:true,gestures:true,zoom:true,grid:false,...preference('input',{})};
function settings(){
  panel('Touch & pen');
  for(const [key,label] of Object.entries({
    left:'Left-handed controls',penOnly:'Draw and move handles with pen only',pressure:'Pen pressure changes brush size',
    handles:'Show canvas handles',gestures:'Two-finger undo / three-finger redo',zoom:'Double-tap preview to zoom',repeat:'Hold undo or redo to repeat'
  })){
    const row=el(sheet,'label','field',label);
    const toggle=el(row,'input');toggle.type='checkbox';toggle.checked=prefs[key];
    toggle.onchange=()=>{prefs[key]=toggle.checked;applyPrefs();};
  }
  el(sheet,'p','','Pinch to zoom. Drag the ring to move a shape, light, transform or emitter. Drag the diamond to resize and slide the mint rotation control horizontally to change an angle. In pen-only mode your fingers navigate the preview.');
}
function applyPrefs(){
  document.body.classList.toggle('left',!!prefs.left);
  $('grid').classList.toggle('lit',!!prefs.grid);
  $('grid').setAttribute('aria-pressed',String(prefs.grid));
  storePreference('input',prefs);position();
}
$('grid').onclick=()=>{prefs.grid=!prefs.grid;applyPrefs();toast(prefs.grid?gridDescription():'Grid off');};
function gridDescription(){
  const step=+$('pixelGrid').dataset.step||1;
  return step===1?'Pixel grid':'Grid every '+step+' pixels · Zoom in for individual pixels';
}
function holdHistory(id,redo){
  const b=$(id);
  let held=false,timeout;
  function stop(){clearTimeout(timeout);}
  b.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    held=false;stop();
    if(!prefs.repeat)return;
    b.setPointerCapture(e.pointerId);
    function tick(){
      if(b.disabled||document.hidden||!$('shade').hidden)return;
      held=true;travel(redo);timeout=setTimeout(tick,190);
    }
    timeout=setTimeout(tick,550);
  };
  b.onpointermove=e=>{
    const r=b.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)stop();
  };
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=stop;
  b.oncontextmenu=e=>e.preventDefault();
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',stop);
  b.onkeydown=e=>{if(e.repeat)e.preventDefault();};
  b.onclick=e=>{if(!held||!e.detail)travel(redo);held=false;};
}
holdHistory('undo',false);holdHistory('redo',true);
$('options').onclick=settings;
const tabs={canvas:'canvasTab',graph:'graph',timeline:'time',assets:'project'};
function setDock(level){
  dock=level;document.body.dataset.dock=String(level);
  document.body.style.removeProperty('--dock');
  $('grip').setAttribute('aria-expanded',String(level>0));
}
function workspace(next){
  window.closeChat?.();
  if(space!==next)$('toast').hidden=true;
  Graph.cancel();
  document.body.classList.remove('large');
  space=next;document.body.dataset.space=space;
  for(const [name,id] of Object.entries(tabs))$(id).setAttribute('aria-pressed',String(name===next));
  setDock(next==='graph'?0:1);
  rebuild();
}
for(const [key,id] of Object.entries(tabs))$(id).onclick=()=>workspace(key);
let grip,draggedGrip=false;
$('grip').onpointerdown=e=>{
  draggedGrip=false;
  $('grip').setPointerCapture(e.pointerId);
  grip={start:wide.matches?e.clientX:e.clientY,size:wide.matches?document.querySelector('main').clientWidth:document.querySelector('main').clientHeight};
};
$('grip').onpointermove=e=>{
  if(!grip)return;
  const axis=wide.matches?innerWidth:innerHeight;
  const diff=(grip.start-(wide.matches?e.clientX:e.clientY))*(wide.matches&&prefs.left?-1:1);
  if(Math.abs(diff)>4)grip.moved=true;
  if(grip.moved) {
    grip.ratio=Math.max(.08,Math.min(.76,(grip.size+diff)/axis));
    document.body.style.setProperty('--dock',Math.round(grip.ratio*axis)+'px');
  }
};
$('grip').onpointerup=()=>{
  draggedGrip=!!grip?.moved;
  if(draggedGrip)setDock(grip.ratio<.24?0:grip.ratio<.57?1:2);
  grip=null;
};
$('grip').onpointercancel=()=>{grip=null;setDock(dock);};
// Toggling on pointerup can deliver the following tap to a newly
// revealed slider at the old grip position on Android.
$('grip').onclick=e=>{if(!draggedGrip||!e.detail)setDock((dock+1)%3);};

const {categories}=Registry;
const favorites=new Set(preference('favorites',[]));
let recent=preference('recent',[]);
function addNode(type,options,rgba){
  if(space==='assets'||space==='timeline')workspace('canvas');
  if(edit(()=>{
    const parent=state.selected;
    state.add(type,{...options,rgba});
    Parts.adopt(current(),parent);
    if(options.insert){
      // Respect user placement when inserting. Move only the target and
      // its downstream nodes if the new card needs another row.
      const layout=Graph.layout(false,true);
      if(!state.doc.nodes.some(n=>n.id!==state.selected&&n.position)){
        delete current().position;
      } else {
        const target=get(options.target);
        const [x,y]=target.position||layout.get(target.id);
        const downstream=new Set([target.id]);
        for(const n of Engine.order(state.doc)){
          if(n.inputs.some(id=>downstream.has(id)))downstream.add(n.id);
          if(downstream.has(n.id)){
            const [left,top]=n.position||layout.get(n.id)||layout.get(n.outputOf);
            n.position=[left,top+192];
          }
        }
        current().position=[x,y];
      }
    }
  })){
    recent=[type,...recent.filter(k=>k!==type)].slice(0,8);
    storePreference('recent',recent);
    setDock(1);
    if(space==='graph')Graph.focus();
    if(state.solo)toast('Previewing a branch. Set output to export it.');
  }
}
function library(options={}){
  const sourceOnly=options.target!==undefined&&!options.insert;
  const effectOnly=!!options.insert||options.source!==undefined;
  panel(options.insert?'Insert effect':sourceOnly?'Choose source':'Add node');
  const search=el(sheet,'input','search');
  search.type='search';search.placeholder='Search '+Object.keys(Registry.types).length+' nodes';search.setAttribute('aria-label','Search nodes');
  const filters=el(sheet,'div','filters'),list=el(sheet,'div');
  let category='All';
  const choices=['All','Favorites','Recent',...Object.keys(categories)];
  for(const name of choices)button(filters,name,()=>{category=name;render();},'');
  button(filters,'Desktop catalog',()=>Archive.catalog(options),'');
  function render(){
    list.replaceChildren();
    for(const b of filters.children)b.classList.toggle('selected',b.textContent===category);
    const text=search.value.trim().toLowerCase();
    const related=new Set(text?NodeGuide.search(text).nodes.map(n=>n.id):[]);
    const groups=category==='All'?categories:category==='Favorites'?{Favorites:[...favorites]}:
      category==='Recent'?{Recent:recent}:{[category]:categories[category]};
    if(!effectOnly&&['All','Generate'].includes(category)&&'draw pixels'.includes(text))
      button(list,'Draw pixels',()=>paintEditor(null,options),'tile','canvas');
    for(const [label,types] of Object.entries(groups)){
      const matches=types.filter(type=>{
        const spec=Engine.types[type];
        if(!spec||sourceOnly&&spec.inputs.length||effectOnly&&!spec.inputs.length||options.insert&&spec.inputs.length!==1)return false;
        return related.has(type)||[label,type,spec.title,...Object.values(spec.params).map(p=>p.label)].join(' ').toLowerCase().includes(text);
      });
      if(!matches.length)continue;
      el(list,'h3','',label);
      for(const type of matches){
        const spec=Engine.types[type],row=el(list,'div','pickNode');
        const choose=button(row,'',()=>type==='image'?pickImage(options):addNode(type,options),'',spec.inputs.length?'tune':'plus');
        el(choose,'span','',spec.title);
        el(choose,'small','',spec.inputs.length?spec.inputs.length+' in':'Source');
        const star=button(row,'',()=>{
          if(favorites.has(type))favorites.delete(type);else favorites.add(type);
          storePreference('favorites',[...favorites]);render();
        },favorites.has(type)?'lit':'','star');
        star.setAttribute('aria-label','Favorite '+spec.title);
        star.setAttribute('aria-pressed',String(favorites.has(type)));
      }
    }
    if(!list.children.length)el(list,'p','',category==='Favorites'?'Star a node in All to save it here.':'No compatible nodes in this view.');
  }
  search.oninput=render;render();
}
$('add').onclick=()=>library();
function parameter(n,key,value){
  const spec=Engine.types[n.type].params[key];
  const v=Math.max(spec.min,Math.min(spec.max,Math.round(value)));
  if(n.keys?.some(k=>k.key===key))setKey(n,key,v);else n.p[key]=v;
}
function signButton(parent,input){
  // Numeric IMEs may omit the sign. Remember a minus even before typing a digit.
  const b=button(parent,'±',()=>{
    if(+input.value){input.value=-Number(input.value);input.dataset.negative=+input.value<0?'1':'';}
    else input.dataset.negative=input.dataset.negative?'':'1';
    sync();input.focus();input.select();
  },'sign');
  b.setAttribute('aria-label','Change sign');
  function sync(){
    const minus=+input.value<0||(!+input.value&&!!input.dataset.negative);
    b.setAttribute('aria-pressed',String(minus));
    b.textContent=minus?'−':'±';
  }
  input.oninput=()=>{
    if(+input.value>0&&input.dataset.negative)input.value=-Number(input.value);
    if(+input.value)input.dataset.negative=+input.value<0?'1':'';
    sync();
  };
  input.syncSign=sync;sync();
}
function precise(n,key,shown){
  const spec=Engine.types[n.type].params[key];
  panel(spec.label);
  el(sheet,'p','',NodeGuide.parameter(n,key).hint);
  const input=field(spec.min+' to '+spec.max,'number',shown);
  input.min=spec.min;input.max=spec.max;
  input.inputMode='numeric';
  input.setAttribute('aria-label',spec.label);
  const controls=el(sheet,'div','steps');
  function set(v){
    input.value=Math.max(spec.min,Math.min(spec.max,v));
    input.dataset.negative='';input.syncSign?.();
  }
  if(spec.min<0)signButton(controls,input);
  for(const step of [-10,-1,1,10])button(controls,(step>0?'+':'')+step,()=>set(+input.value+step),'');
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();sheet.querySelector('.primary').click();}};
  button(sheet,'Apply value',()=>{
    if(!input.value||!input.checkValidity())return toast('Use a whole number in range');
    edit(()=>parameter(n,key,+input.value));
  },'tile primary');
  button(sheet,'Reset to '+spec.value,()=>edit(()=>parameter(n,key,spec.value)));
  window.parameterPreview(sheet,n,key);
  input.focus();input.select();
}
function position(){
  const w=view.clientWidth,h=view.clientHeight,d=state.doc;
  if(!w||!h)return;
  const scale=Math.max(.01,Math.min((w-32)/d.width,(h-30)/d.height))*zoom;
  const pw=d.width*scale,ph=d.height*scale;
  tx=Math.sign(tx)*Math.min(Math.abs(tx),Math.max(0,(pw-w)/2+10));
  ty=Math.sign(ty)*Math.min(Math.abs(ty),Math.max(0,(ph-h)/2+10));
  surface.style.width=pw+'px';surface.style.height=ph+'px';
  surface.style.transform='translate(-50%,-50%) translate('+tx+'px,'+ty+'px)';
  let step=1;
  while(scale*step<5&&step<Math.max(d.width,d.height))step*=2;
  const grid=$('pixelGrid');
  grid.hidden=!prefs.grid;
  grid.dataset.step=step;
  grid.style.backgroundSize=scale*step+'px '+scale*step+'px';
  $('grid').title=prefs.grid?gridDescription():'Show grid';
  const n=current(),p=Motion.sample(d,state.frame).nodes.find(v=>v.id===n.id).p;
  const controls=$('handles');
  controls.replaceChildren();
  if(space!=='canvas'||!prefs.handles||playing||document.body.classList.contains('large'))return;
  const offset=n.type==='offset';
  const cx=offset ? 0.5+p.dx/d.width:(p.x??50)/100;
  const cy=offset ? 0.5+p.dy/d.height:(p.y??50)/100;
  function handle(cls,x,y,label,key) {
    const control=el(controls,'button',cls);
    control.dataset.handle=key;control.setAttribute('aria-label',label);
    control.style.left=x+'px';control.style.top=y+'px';
    control.onkeydown=e=>{
      if(!e.key.startsWith('Arrow'))return;
      const dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),dy=(e.key==='ArrowDown')-(e.key==='ArrowUp');
      const field=key==='move'?(dx?(offset?'dx':'x'):(offset?'dy':'y')):key;
      edit(()=>parameter(n,field,p[field]+dx+dy));
    };
  }
  if(p.x!==undefined||offset)handle('pivot',cx*pw,cy*ph,'Move '+title(n),'move');
  const key=p.radius!==undefined?'radius':n.type==='transform'?'scale':null;
  if(key){
    const radius=Math.min(pw,ph)*p[key]/(key==='radius'?100:200);
    const distance=Math.max(p.x===undefined?0:40,radius);
    const sign=cx*pw+distance>pw+4&&cx>.5?-1:1;
    const extent=Math.max(0,pw*(sign<0?cx:1-cx)-6);
    handle('radius',cx*pw+sign*Math.min(distance,extent),cy*ph,Engine.types[n.type].params[key].label+' · '+p[key]+'%',key);
  }
  const rotation=p.angle!==undefined?'angle':p.direction!==undefined?'direction':n.type==='wave'?'phase':null;
  if(rotation){
    const sign=cy>.5?-1:1;
    const rise=Math.min(Math.max(46,Math.min(pw,ph)*.32),Math.max(0,ph*(sign<0?cy:1-cy)-6));
    handle('rotate',cx*pw,cy*ph+sign*rise,Engine.types[n.type].params[rotation].label+' · '+p[rotation]+'°',rotation);
  }
}
function resetView(){zoom=1;tx=ty=0;position();}
new ResizeObserver(position).observe(view);
$('fit').onclick=()=>{resetView();toast('Fit to view');};
$('zoomIn').onclick=()=>{
  const prev=zoom;zoom=Math.min(64,zoom*2);tx*=zoom/prev;ty*=zoom/prev;position();
  toast(zoom+'×'+(prefs.grid?' · '+gridDescription():''));
};
$('expand').onclick=()=>{document.body.classList.toggle('large');resetView();};
const fingers=new Map();
let movement,taps,maxFingers,moved;
const starts=new Map();
function pair(){
  const [a,b]=fingers.values();
  return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
}
view.onpointerdown=e=>{
  if(!fingers.size){taps=performance.now();maxFingers=0;moved=false;}
  view.setPointerCapture(e.pointerId);
  starts.set(e.pointerId,e);fingers.set(e.pointerId,e);maxFingers=Math.max(maxFingers,fingers.size);
  if(fingers.size>1){
    if(movement){state.restore(movement.before);movement=null;draw();inspect();}
    return;
  }
  const key=e.target.closest('[data-handle]')?.dataset.handle;
  if(key&&(!prefs.penOnly||e.pointerType==='pen')){
    const p=Motion.sample(state.doc,state.frame).nodes.find(v=>v.id===state.selected).p;
    movement={before:snapshot(),key,x:e.clientX,y:e.clientY,p:{...p}};
  }
};
view.onpointermove=e=>{
  const prev=fingers.get(e.pointerId);if(!prev)return;
  const prior=fingers.size===2?pair():0;
  fingers.set(e.pointerId,e);
  const dx=e.clientX-prev.clientX,dy=e.clientY-prev.clientY;
  const start=starts.get(e.pointerId);
  if(Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>6)moved=true;
  if(movement){
    const n=current(),d=state.doc,r=surface.getBoundingClientRect(),{key,p,x,y}=movement;
    if(key==='move'){
      const offset=n.type==='offset';
      parameter(n,offset?'dx':'x',(offset?p.dx:p.x)+(e.clientX-x)/r.width*(offset?d.width:100));
      parameter(n,offset?'dy':'y',(offset?p.dy:p.y)+(e.clientY-y)/r.height*(offset?d.height:100));
    }else if(key==='angle'||key==='direction'||key==='phase'){
      parameter(n,key,p[key]+(e.clientX-x)*360/Math.max(140,r.width));
    }else{
      const cx=r.left+(p.x??50)*r.width/100,cy=r.top+(p.y??50)*r.height/100;
      const delta=Math.hypot(e.clientX-cx,e.clientY-cy)-Math.hypot(x-cx,y-cy);
      parameter(n,key,p[key]+delta/Math.min(r.width,r.height)*(key==='scale'?200:100));
    }
    draw(true);
    const sampled=Motion.sample(d,state.frame).nodes.find(v=>v.id===n.id).p;
    for(const input of inspector.querySelectorAll('input[type=range]')){
      const spec=Engine.types[n.type].params;
      const k=Object.keys(spec).find(k=>spec[k].label===input.getAttribute('aria-label').replace('◆ ',''));
      if(k){input.value=sampled[k];input.parentElement.querySelector('output').value=input.value;}
    }
  } else {
    if(prior)zoom=Math.max(1,Math.min(64,zoom*pair()/prior));
    if(zoom>1){tx+=dx/fingers.size;ty+=dy/fingers.size;}
    position();
  }
};
view.onpointerup=e=>{
  starts.delete(e.pointerId);
  if(!fingers.delete(e.pointerId)||fingers.size)return;
  if(movement){record(movement.before);movement=null;inspect();}
  if(prefs.gestures&&!moved&&performance.now()-taps<350&&maxFingers>=2)travel(maxFingers===3);
};
view.onpointercancel=e=>{
  starts.delete(e.pointerId);fingers.delete(e.pointerId);moved=true;
  if(movement){state.restore(movement.before);movement=null;rebuild();}
};
view.ondblclick=e=>{if(prefs.zoom&&!e.target.closest('button')){if(zoom>1)resetView();else{zoom=3;position();}}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlayback();});
applyPrefs();
launch();

// Native pen events use WebView-local pixels. CSS width accounts for screen density.
window.penPacket=(action,width,samples,eraser)=>{
  for(let i=0;i<samples.length;i+=3){
    const e={pointerType:'pen',pointerId:-1,clientX:samples[i]*innerWidth/width,
      clientY:samples[i+1]*innerWidth/width,pressure:samples[i+2],eraser,last:i+3===samples.length};
    if(action==='hover'||action==='leave')hoverInfo(e,action==='leave');
    if(action!=='hover'||document.elementFromPoint(e.clientX,e.clientY)===$('brush'))window.brushPen?.(action,e);
    else window.brushPen?.('leave',e);
  }
};
const tooltip=el(document.body,'div','penTip');tooltip.hidden=true;
function hoverInfo(e,leave){
  const target=leave?null:document.elementFromPoint(e.clientX,e.clientY);
  const control=target?.closest('button,output,select,input');
  const text=control?.getAttribute('aria-label')||control?.title||
    (control?.tagName==='OUTPUT'?'Set exact value':control?.textContent.trim());
  tooltip.hidden=!text;
  if(!text)return;
  tooltip.textContent=text.slice(0,90);
  tooltip.style.left=Math.max(6,Math.min(innerWidth-tooltip.offsetWidth-6,e.clientX-tooltip.offsetWidth/2))+'px';
  tooltip.style.top=(e.clientY>68?e.clientY-tooltip.offsetHeight-16:e.clientY+22)+'px';
}
document.addEventListener('pointermove',e=>{if(e.pointerType==='pen'&&!e.buttons)hoverInfo(e,false);});
for(const event of ['pointerdown','pointerleave','visibilitychange'])document.addEventListener(event,()=>tooltip.hidden=true);
