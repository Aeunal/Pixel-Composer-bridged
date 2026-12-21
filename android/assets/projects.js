'use strict';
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
  const pending=Vault.save(id,JSON.stringify(d),summary);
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
  projectId=id;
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
          const d=Engine.validate(JSON.parse(row.data));
          projectId=id;state.open(d);
        } catch {
          if(row.previous) {
            state.open(Engine.validate(JSON.parse(row.previous)));
            toast('Recovered the previous revision in a new project');
          } else toast('Unreadable draft retained. Opening the example.');
        }
      }
    } else {
      const old=localStorage.getItem('pixel-composer.mobile.1');
      if(old)state.open(Engine.validate(JSON.parse(old)));
    }
  } catch {toast('Project storage could not be opened');}
  projectId=projectId||uuid();
  document.body.classList.remove('loading');
  workspace('canvas');await autosave();
}
async function openStored(id,mode='open') {
  try {
    const row=await Vault.read(id);
    const data=mode==='recover'?row.previous:row.data;
    if(!data)return toast('No previous revision yet');
    const d=Engine.validate(JSON.parse(data));
    if(mode!=='open')d.title=(d.title.slice(0,27)+(mode==='recover'?' · recovered':' · copy'));
    await loadProject(d,mode==='open'?id:uuid());
  } catch {toast('Could not open this revision');}
}
function projectMenu(item) {
  panel(item.name);
  button(sheet,'Open project',()=>openStored(item.id));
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
  button(bar,'New project',newProject,'primary','plus');
  const actions=el(list,'div','grid');
  button(actions,'Open file',()=>$('jsonFile').click(),'tile','folder');
  button(actions,'Save a copy',()=>save('json'),'tile','save');
  const gallery=el(list,'div','gallery');
  el(list,'h3','','In this composition');
  const images=el(list,'div','grid');
  button(images,'Import image',()=>pickImage({}),'tile','plus');
  button(images,'Draw pixels',()=>paintEditor(null,{}),'tile','canvas');
  for(const n of state.doc.nodes.filter(v=>!v.inputs.length)) {
    displayNode(list,n,()=>{workspace('canvas');choose(n.id);});
  }
  try {
    await lastSave;
    const items=await Vault.list();
    if(generation!==shelfGeneration)return;
    for(const item of items){
      const card=el(gallery,'article',item.id===projectId?'active':'');
      const b=button(card,'',()=>openStored(item.id),'openSaved');
      const img=el(b,'img');img.alt='';if(item.thumb)img.src=item.thumb;
      el(b,'strong','',item.name);
      el(b,'small','',item.dimensions+' · '+item.nodes+' nodes');
      const menu=button(card,'',()=>projectMenu(item),'manage','more');
      menu.setAttribute('aria-label','Manage '+item.name);
    }
  } catch {el(gallery,'p','','Storage unavailable');}
}
