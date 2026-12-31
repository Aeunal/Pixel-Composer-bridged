'use strict';
let exampleObserver;
const examplePreviews=new Map();
function watchExamples(){
  exampleObserver?.disconnect();
  const pending=new WeakMap();
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting||!target.isConnected||observer!==exampleObserver)continue;
      observer.unobserve(target);
      const doc=pending.get(target);
      if(!doc)continue;
      const key=doc.title;
      let image=examplePreviews.get(key);
      if(!image){
        image=new ImageData(Engine.render(doc).get(doc.output),doc.width,doc.height);
        if(examplePreviews.size>=24)examplePreviews.delete(examplePreviews.keys().next().value);
        examplePreviews.set(key,image);
      }
      target.getContext('2d').putImageData(image,0,0);
      pending.delete(target);
    }
  });
  exampleObserver=observer;
  return (cv,doc)=>{pending.set(cv,doc);observer.observe(cv);};
}
let projectId, lastSave=Promise.resolve(), saveGeneration=0, shelfGeneration=0;
const uuid=()=>crypto.randomUUID();
let needsThumbnail=false;
function refreshThumbnail(){
  if(!needsThumbnail||!projectId)return;
  needsThumbnail=false;
  const thumb=previewURL();
  Vault.thumbnail(projectId,thumb).catch(()=>toast('Could not update project thumbnail'));
  const img=document.querySelector('.gallery .active img');
  if(img)img.src=thumb;
}
function previewURL() {
  const thumb=document.createElement('canvas'),source=document.createElement('canvas');
  paint(source,state.doc.output);
  thumb.width=144;thumb.height=88;
  const scale=Math.min(144/source.width,88/source.height),w=source.width*scale,h=source.height*scale;
  const ctx=thumb.getContext('2d');
  ctx.imageSmoothingEnabled=false;ctx.drawImage(source,(144-w)/2,(88-h)/2,w,h);
  return thumb.toDataURL();
}
function autosave() {
  const generation=++saveGeneration;
  const id=projectId,d=state.doc;
  $('saved').textContent='Saving…';
  // Commit the document immediately. A slow preview must never delay persistence.
  needsThumbnail=!!runner.active;
  const summary={name:d.title,dimensions:d.width+' × '+d.height,
    thumb:needsThumbnail?null:previewURL(),nodes:d.nodes.length};
  const pending=Vault.save(id,d,summary);
  lastSave=pending.then(()=>{
    if(generation===saveGeneration)$('saved').textContent='Saved on device';
    return true;
  },()=>{
    if(generation===saveGeneration){
      $('saved').textContent='Unsaved';
      toast('Storage unavailable. Export your project before leaving.');
    }
    return false;
  });
  return lastSave;
}
async function loadProject(next,id=uuid(),selection) {
  Engine.validate(next);
  // Do not discard a dirty document after a failed save.
  if(projectId&&!await lastSave&&!await autosave())return;
  closePanel();
  stopPlayback();Parts.reset();projectId=id;
  state.open(next,selection);
  runner.clear();results.clear();preview.width=1;preview.tile=null;
  Graph.reset();resetView();
  workspace('canvas');autosave();
}
async function launch() {
  try {
    const id=await Vault.open();
    if(id) {
      const row=await Vault.read(id);
      if(row) {
        try {
          const d=await Vault.unpack(id,row);
          projectId=id;state.open(d);
        } catch {
          if(row.previous) {
            state.open(await Vault.unpack(id,row,true));
            toast('Recovered the previous revision in a new project');
          } else toast('Unreadable draft retained. Opening the example.');
        }
      }
    } else {
      const old=localStorage.getItem('pixel-composer.mobile.1');
      if(old)state.open(Vault.binary(JSON.parse(old)));
    }
  } catch {toast('Project storage could not be opened');}
  projectId=projectId||uuid();
  document.body.classList.remove('loading');
  workspace('canvas');await autosave();
  if(!await Cut.resume().catch(()=>false))window.startAssistant?.();
}
async function openStored(id,mode='open') {
  try {
    const row=await Vault.read(id);
    const data=mode==='recover'?row.previous:row.data;
    if(!data)return toast('No previous revision yet');
    const raw=JSON.parse(data);
    if(raw.format===Stage.format){
      if(mode!=='open')raw.title=raw.title.slice(0,45)+(mode==='recover'?' · recovered':' · copy');
      return Cut.open(raw,mode==='open'?id:uuid());
    }
    const d=await Vault.unpack(id,row,mode==='recover');
    if(mode!=='open')d.title=(d.title.slice(0,27)+(mode==='recover'?' · recovered':' · copy'));
    await loadProject(d,mode==='open'?id:uuid());
  } catch {toast('Could not open this revision');}
}
function projectMenu(item) {
  panel(item.name);
  button(sheet,'Duplicate project',()=>openStored(item.id,'copy'));
  button(sheet,'Recover previous as copy',()=>openStored(item.id,'recover'));
  if(item.id!==projectId) button(sheet,'Delete…',()=>{
    panel('Delete '+item.name+'?');
    el(sheet,'p','','This removes the project and its recovery copy from this device.');
    button(sheet,'Keep project',closePanel);
    button(sheet,'Delete permanently',async()=>{
      try {await Vault.remove(item.id);closePanel();showShelf();}
      catch {toast('Could not remove project');}
    },'tile danger');
  },'tile danger');
}
async function showShelf() {
  const list=$('shelf'), generation=++shelfGeneration;
  list.replaceChildren();
  const bar=el(list,'div','row');
  el(bar,'h2','','Projects');
  const actions=el(bar,'div','row');
  button(actions,'New',newProject,'primary','plus');
  button(actions,'Open file',()=>$('jsonFile').click(),'tile','folder');
  button(list,'Master slideshow',()=>Cut.open(),'tile cutLaunch','time');
  el(list,'h3','','Saved on device');
  const gallery=el(list,'div','gallery');
  el(list,'h3','','Examples');
  button(list,'PixelFX · Original player',Cut.gallery,'tile cutLaunch','star').id='openFX';
  button(list,'PixelFX · Slideshow templates',Cut.templates,'tile cutLaunch','graph').id='openFXTemplates';
  el(list,'p','cutHint','Play the 244 originals or open a template to edit its layers. Graph badges mark converted effects.');
  button(list,'Compare PixelFX',()=>FxPanel.show(state.doc),'tile','graph').id='compareFX';
  button(list,'Desktop examples and collections',()=>Archive.gallery(),'tile','folder');
  const examples=el(list,'div','gallery'),observe=watchExamples();
  for(const doc of [Engine.example(),orbitExample(),Fields.example(Engine),Lighting.example(Engine),...FxReview.examples()]){
    const card=el(examples,'article');
    const b=button(card,'',()=>loadProject(doc),'openSaved example');
    const canvas=el(b,'canvas');
    canvas.width=doc.width;canvas.height=doc.height;
    observe(canvas,doc);
    el(b,'strong','',doc.title);
    el(b,'small','','Open a fresh copy');
  }
  try {
    await lastSave;
    const items=await Vault.list();
    if(generation!==shelfGeneration)return;
    for(const item of items){
      const card=el(gallery,'article',item.id===projectId?'active':'');
      const b=button(card,'',()=>item.id===projectId?workspace('canvas'):openStored(item.id),'openSaved');
      const img=el(b,'img');img.alt='';if(item.thumb)img.src=item.thumb;
      el(b,'strong','',item.name);
      el(b,'small','',item.dimensions+' · '+(item.kind==='rig'?'PixelFX':item.kind==='show'?'Slideshow':item.nodes+' nodes'));
      const menu=button(card,'',()=>projectMenu(item),'manage','more');
      menu.setAttribute('aria-label','Manage '+item.name);
    }
  } catch {el(gallery,'p','','Storage unavailable');}
}

function orbitExample(){
    const d=Engine.blank(128,128);d.title='Orbit';
    d.nodes=[Engine.node(1,'checker',[],{size:12,a:'#69d7bc',b:'#594c92'}),
      Engine.node(2,'sphere',[1],{radius:40}),Engine.node(3,'particles',[],{count:200,radius:65,gravity:5}),
      Engine.node(4,'blend',[2,3]),Engine.node(5,'shader',[4],{mode:'Scanlines',strength:25})];
    d.nodes[1].keys=[{key:'angle',value:-180,frame:0},{key:'angle',value:180,frame:23}];
    d.nodes[2].keys=[{key:'phase',value:0,frame:0},{key:'phase',value:100,frame:23}];
    d.output=5;return d;
}
