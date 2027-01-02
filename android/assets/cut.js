'use strict';
const Cut=(()=>{
  let active,lib,sourceBack;
  const title=s=>s[0].toUpperCase()+s.slice(1);
  const action=(host,label,fn,symbol,cls='')=>{
    const b=button(host,'',fn,cls,symbol);b.title=label;b.setAttribute('aria-label',label);return b;
  };
  function fxMenu(choose,heading='PixelFX'){
    active?.pause();
    panel(heading);
    const bar=el(sheet,'div','fxSearch');
    const search=el(bar,'input');search.type='search';search.placeholder='Search 244 effects';search.setAttribute('aria-label','Search PixelFX');
    const filter=el(bar,'select');filter.setAttribute('aria-label','Effect category');
    const note=el(sheet,'small','fxNote','Opening PixelFX…'),grid=el(sheet,'div','fxGallery');
    let queued=0,watcher,visible=new Set();
    cancelTask=()=>{cancelAnimationFrame(queued);watcher?.disconnect();visible.clear();};
    Stage.ready().then(data=>{
      if(!grid.isConnected||$('shade').hidden)return;
      lib=data;
      const all=Object.entries(lib.fx);
      el(filter,'option','','All effects').value='';
      el(filter,'option','','With rig').value='rig';
      el(filter,'option','','Verified graphs').value='verified';
      el(filter,'option','','Reference only').value='reference';
      for(const cat of lib.categories)el(filter,'option','',title(cat.name)).value=cat.id;
      function renderNext(){
        queued=0;if(!grid.isConnected||!visible.size)return;
        const card=visible.values().next().value;visible.delete(card);
        try{
          const c=Stage.effect(card.dataset.id);
          c.backdrop=lib.fx[c.id].meta.bg||'dark';
          const player=Stage.fxPlayer(c),img=player.read(Math.floor(c.length*.35));
          const buf=document.createElement('canvas');buf.width=img.width;buf.height=img.height;
          buf.getContext('2d').putImageData(new ImageData(img.pixels,img.width,img.height),0,0);
          const preview=card.firstChild,ctx=preview.getContext('2d'),r=Math.min(176/img.width,98/img.height);
          ctx.imageSmoothingEnabled=false;
          ctx.drawImage(buf,(176-r*img.width)/2,(98-r*img.height)/2,r*img.width,r*img.height);
        }catch{card.firstChild.hidden=true;}
        watcher.unobserve(card);
        if(visible.size)queued=requestAnimationFrame(renderNext);
      }
      watcher=new IntersectionObserver(entries=>{
        for(const e of entries)if(e.isIntersecting)visible.add(e.target);else visible.delete(e.target);
        if(!queued&&visible.size)queued=requestAnimationFrame(renderNext);
      },{root:sheet});
      function list(){
        watcher.disconnect();visible.clear();grid.replaceChildren();

        for(const [id,m] of all){
          const verified=!!FxReview.verified[id];
          if(filter.value&&!(filter.value==='rig'?m.act:filter.value==='verified'?verified:
            filter.value==='reference'?!verified:id.startsWith(filter.value+'/')))continue;
          if(!FxReview.matches(id,m,search.value))continue;
          const card=button(grid,'',()=>{closePanel();choose(id);},'fxCard');
          card.dataset.id=id;
          const cv=el(card,'canvas');cv.width=176;cv.height=98;
          el(card,'strong','',m.meta.name);el(card,'small','',id.split('/')[0]+(m.act?'  ·  Rig':'')+(verified?(FxReview.canOpen(id)?' · Graph verified':' · Layer editing'):''));
          watcher.observe(card);
        }
        note.textContent=grid.childElementCount+' effects · PixelFX by Patch · MIT';
      }
      search.oninput=filter.onchange=list;list();
    }).catch(()=>note.textContent='PixelFX could not load. Check the installed WebView.');
  }
  function templates(){fxMenu(id=>open(FxReview.template(id)),'PixelFX templates');}
  function gallery(){fxMenu(id=>open(Stage.rig(id)));}
  async function open(d=Stage.show(),id=uuid()){
    try{
      if(!await lastSave&&!await autosave())return;
      window.closeChat?.();closePanel();stopPlayback();
      if(d.tracks.some(c=>c.kind==='fx'))lib=await Stage.ready();
      Stage.validate(d);
      active?.destroy();active=editor(d,id);
    }catch(err){toast('Cannot open stage. '+err.message);}
  }
  async function resume(){
    const id=await Vault.currentStage();
    if(!id)return false;
    const item=await Vault.read(id);
    if(item)await open(JSON.parse(item.data),id);
    return !!active;
  }
  function editor(doc,id,parent){
    const rig=doc.kind==='rig',root=el(document.body,'section','cut');
    root.id='cutRoom';
    let d=doc,index=0,frame=0,tab=rig?'Effect':'Layers',playing=false,animation,scene,raf,dirty=false;
    let markPivot=false;
    let undo=[],redo=[],guide=false,pose=0,revision=0,saving=Promise.resolve(true),closed=false,exporting=false;
    const top=el(root,'div','cutTop');
    action(top,parent?'Back to slideshow':'Return to assets',exit,'folder');
    const name=button(top,'',()=>switchTab('Project'),'cutName'),head=el(name,'strong'),status=el(name,'small');
    const prev=action(top,'Undo stage change',()=>travel(undo,redo),'undo');
    const next=action(top,'Redo stage change',()=>travel(redo,undo),'redo');
    action(top,'Export stage',exportMenu,'save','primary');
    const preview=el(root,'div','cutPreview'),display=el(preview,'canvas');
    const playbar=el(root,'div','cutTransport');
    const play=action(playbar,'Play stage',()=>playing?pause():start(),'play');
    const seek=el(playbar,'input');seek.type='range';seek.min=0;seek.setAttribute('aria-label','Stage frame');
    const time=el(playbar,'small');
    const cc=button(playbar,'CC',()=>change(()=>d.captions=!d.captions),'cutCC');cc.setAttribute('aria-label','Show captions');
    const repeat=action(playbar,'Loop playback',()=>change(()=>d.loop=!d.loop),'loop');
    const tabs=el(root,'div','cutTabs'),panelBody=el(root,'div','cutFields');
    const current=()=>d.tracks[index];
    const snapshot=()=>({d:{...d,tracks:d.tracks.map(c=>({...c,flow:c.flow&&{...c.flow},flight:c.flight&&{...c.flight},limbs:c.limbs&&{...c.limbs},path:c.path&&{...c.path},trail:c.trail&&{...c.trail},options:c.options&&structuredClone(c.options),edits:c.edits&&structuredClone(c.edits)}))},index,frame});
    const clamp=()=>{frame=Math.min(Math.max(frame,0),d.frames-1);index=Math.min(Math.max(index,0),Math.max(0,d.tracks.length-1));};
    function remember(){
      undo.push(snapshot());if(undo.length>24)undo.shift();
      // Editing a snapshot can replace a large embedded graph on every
      // gesture. Count distinct strings once and retain at least one undo.
      let bytes=0;const seen=new Set();
      for(let i=undo.length-1;i>=0;i--){
        for(const clip of undo[i].d.tracks)if(clip.graph&&!seen.has(clip.graph)){
          bytes+=2*clip.graph.length;seen.add(clip.graph);
        }
        if(bytes>Engine.limits.history&&i<undo.length-1){undo.splice(0,i+1);break;}
      }
      redo=[];controls();
    }
    function travel(from,to){
      if(!from.length)return;
      pause();to.push(snapshot());({d,index,frame}=from.pop());pose=0;refresh();
    }
    function change(fn){remember();fn();refresh();}
    function refresh(){
      clamp();repaint();fields();persist();
    }
    function controls(){
      head.textContent=d.title||'Untitled';
      prev.disabled=!undo.length;next.disabled=!redo.length;
      seek.max=d.frames-1;seek.value=frame;
      time.textContent=(frame+1)+' / '+d.frames;
      cc.hidden=rig;cc.setAttribute('aria-pressed',d.captions);
      repeat.setAttribute('aria-pressed',d.loop);
      play.replaceChildren(icon(playing?'pause':'play'));play.setAttribute('aria-label',playing?'Pause stage':'Play stage');
    }
    function render(){
      cancelAnimationFrame(raf);raf=0;if(closed)return;
      try{
        scene??=Compositor.create(d,lib?.core);
        const canvas=scene.draw(frame,guide);
        if(display.width!==d.width||display.height!==d.height){display.width=d.width;display.height=d.height;}
        const ctx=display.getContext('2d');ctx.clearRect(0,0,d.width,d.height);ctx.drawImage(canvas,0,0);
        // A freehand guide uses a thinner line than flight endpoints.
        // Never leak its drawing state across tabs, redraws or Undo.
        if(current()&&(tab==='Flight'||tab==='Path')){
          ctx.save();
          try{(tab==='Flight'?flightGuide:pathGuide)(ctx,current());}
          finally{ctx.restore();}
        }
        const pivot=markPivot&&tab==='Transform'&&scene.placement(current());
        if(pivot){
          const {x,y}=pivot;
          ctx.fillStyle='#081821';ctx.fillRect(x-4,y-1,9,3);ctx.fillRect(x-1,y-4,3,9);
          ctx.fillStyle='#64ffe4';ctx.fillRect(x-3,y,7,1);ctx.fillRect(x,y-3,1,7);
        }
        seek.value=frame;time.textContent=(frame+1)+' / '+d.frames;
        root.style.setProperty('--playhead',100*frame/d.frames+'%');
      }catch(e){pause();toast('Render failed. '+e.message);}
    }
    function repaint(){
      scene?.clear();scene=null;dirty=true;controls();
      if(!raf)raf=requestAnimationFrame(render);
    }
    function persist(){
      if(closed||!dirty)return saving;
      render();const generation=++revision;
      try{
        Stage.validate(d);const json=JSON.stringify(d);
        if(new Blob([json]).size>36000000)throw Error('Project exceeds 36 MB. Remove or replace a layer.');
        const thumb=document.createElement('canvas');thumb.width=144;thumb.height=88;
        const r=Math.min(144/d.width,88/d.height);
        thumb.getContext('2d').drawImage(scene.draw(frame,false),(144-d.width*r)/2,(88-d.height*r)/2,d.width*r,d.height*r);
        status.textContent='Saving…';dirty=false;
        saving=Vault.save(id,json,{name:d.title,dimensions:d.width+' × '+d.height,nodes:d.tracks.length,kind:d.kind,thumb:thumb.toDataURL()}).then(()=>{
          if(generation===revision)status.textContent=(rig?'PixelFX rig':'Slideshow')+' · Saved';
          return true;
        },()=>{if(generation===revision){dirty=true;status.textContent='Unsaved';toast('Storage unavailable. Export an editable copy.');}return false;});
      }catch(e){status.textContent='Unsaved';toast(e.message);return Promise.resolve(false);}
      return saving;
    }
    function pause(){playing=false;cancelAnimationFrame(animation);controls();}
    function start(){
      if(tab==='Depth')switchTab('Layers');
      if(frame===d.frames-1)frame=0;
      playing=true;controls();let prior=performance.now(),acc=0;
      function tick(now){
        if(!playing)return;
        acc+=Math.min(now-prior,250)*d.fps/1000;prior=now;
        if(acc>=1){
          frame+=Math.floor(acc);acc%=1;
          if(frame>=d.frames){if(d.loop)frame%=d.frames;else{frame=d.frames-1;pause();}}
          render();
        }
        if(playing)animation=requestAnimationFrame(tick);
      }
      render();animation=requestAnimationFrame(tick);
    }
    function hidden(){if(document.hidden){settle(false);pause();persist();}}
    document.addEventListener('visibilitychange',hidden);
    function destroy(){
      closed=true;pause();cancelAnimationFrame(raf);scene?.clear();
      document.removeEventListener('visibilitychange',hidden);root.remove();
    }
    async function exit(){
      if(take){settle(false);return;}
      if(exporting||closed)return;
      pause();root.inert=true;
      if(!await persist()){root.inert=false;return;}
      if(parent){
        try{await Vault.currentStage(parent.id);}
        catch(err){root.inert=false;toast(err.message);return;}
        destroy();parent.resume();return;
      }
      await Vault.currentStage(null);
      destroy();active=null;workspace('assets');
    }
    // pause() refreshes the transport, so capture the requested frame first.
    seek.oninput=()=>{frame=+seek.value;pause();render();if(tab==='Depth')fields();};
    let drag,take,armed=false,readout,record,zoom=1,panX=0,panY=0,guidePath=true;
    function viewport(){
      const limit=(n,size)=>Math.max(-size*(zoom-1)/2,Math.min(size*(zoom-1)/2,n));
      panX=limit(panX,display.clientWidth);panY=limit(panY,display.clientHeight);
      display.style.transform='translate('+panX+'px,'+panY+'px) scale('+zoom+')';
    }
    function lock(value){
      for(const box of [top,playbar,tabs,panelBody])box.inert=value;
      preview.classList.toggle('tracing',value);
    }
    function collect(e){
      const {path,rect,stamp,c}=take;
      const [x,y]=Stage.paths.project(rect,d.width,d.height,e.clientX,e.clientY);
      const p=e.pointerType==='pen'&&e.pressure>0?e.pressure:
        e.pointerType==='pen'?path.samples.at(-1)?.[3]??1:1;
      Stage.paths.append(path,e.timeStamp-stamp,x,y,p);
      frame=Math.min(d.frames-1,c.start+c.length-1,c.start+Math.round(path.samples.at(-1)[0]*d.fps/1000));
      Stage.paths.live.set(path,frame);
      if(!raf)raf=requestAnimationFrame(render);
    }
    function settle(keep){
      if(!take)return;
      const {old,start,path,c}=take;
      Stage.paths.live.delete(path);
      d=old;frame=start;take=null;armed=false;lock(false);
      scene?.clear();scene=null;
      if(!keep){fields();render();return;}
      const end=Math.min(d.frames-1,c.start+c.length-1);
      const ms=path.samples.at(-1)[0];
      if(ms>(c.length-1)*1000/d.fps)path.mode='Fit clip';
      change(()=>{
        delete current().flight;Object.assign(current(),{path,x:0,y:0});Stage.setFlow(current());
        frame=Math.min(end,c.start+Math.round(ms*d.fps/1000));
      });
    }
    display.onpointerdown=e=>{
      const c=current();if(!c||take||drag||e.button!==0)return;
      pause();display.setPointerCapture(e.pointerId);
      if(tab==='Path'&&armed){
        const path=Stage.paths.stroke();
        take={old:d,c,path,rect:display.getBoundingClientRect(),stamp:e.timeStamp,id:e.pointerId,start:frame};
        d={...d,tracks:d.tracks.slice()};d.tracks[index]={...c,x:0,y:0,path};
        delete current().flight;Stage.setFlow(current());
        scene?.clear();scene=null;lock(true);record.textContent='Recording…';
        collect(e);return;
      }
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:c.x,b:c.y,c,px:panX,py:panY};
    };
    display.onpointermove=e=>{
      if(take?.id===e.pointerId){
        const events=e.getCoalescedEvents?.()||[];
        for(const v of events)collect(v);
        collect(e);return;
      }
      if(drag?.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(tab==='Path'){panX=drag.px+dx;panY=drag.py+dy;viewport();return;}
      if(!drag.moved){if(Math.hypot(dx,dy)<3)return;remember();drag.moved=true;}
      const r=Math.max(d.width/display.clientWidth,d.height/display.clientHeight);
      drag.c.x=Math.max(-2048,Math.min(2048,Math.round(drag.a+dx*r)));
      drag.c.y=Math.max(-2048,Math.min(2048,Math.round(drag.b+dy*r)));
      dirty=true;if(!raf)raf=requestAnimationFrame(render);
    };
    display.onlostpointercapture=display.onpointercancel=display.onpointerup=e=>{
      if(take?.id===e.pointerId){
        if(e.type==='pointerup')collect(e);
        settle(e.type==='pointerup');
      }
      if(drag?.id!==e.pointerId)return;
      if(drag.moved){fields();persist();}drag=null;
    };
    function flowPanel(c){
      if(!Stage.canFlow(c))return;
      const modes=Stage.paths.orientations.filter(m=>m!=='Bend trail'||!c.world);
      field({v:c.flow?.mode||'Fixed'},'v','Path response',modes,0,0,1,v=>Stage.setFlow(c,v));
      if(c.flow?.mode==='Bend trail'){
        field(c.flow,'head','Rigid head px','range',1,256);
        field(c.flow,'life','Tail memory ms','range',16,2000);
        field(c.flow,'pressure','Tail pressure','checkbox');
        el(panelBody,'p','cutHint','The head stays solid. Pixels behind the pivot follow the travelled path. Set Pivot in Transform at the nose of your effect.');
      }else if(c.world){
        el(panelBody,'p','cutHint','Turn off World particles to bend the painted trail.');
      }else if(c.flow?.mode==='Face travel'){
        el(panelBody,'p','cutHint','Turns the whole layer along its path. Use Rotation in Transform to align the nose.');
      }
    }
    function pathPanel(c){
      const P=Stage.paths;
      const bar=el(panelBody,'div','cutAdd pathBar');
      record=button(bar,armed?'Cancel':c.flight?'Draw flight':c.path?'Redraw':'Record path',()=>{
        pause();armed=!armed;fields();render();
      },'primary');
      record.disabled=c.parent!==undefined||c.hidden||c.start>=d.frames;
      if(record.disabled){armed=false;record.textContent='Record path';}
      button(bar,'Replay',()=>{pause();frame=c.start;start();},'','play').disabled=c.start>=d.frames;
      button(bar,'Clear',()=>change(()=>{delete c.path;armed=false;}),'').disabled=!c.path;
      readout=el(panelBody,'div','pathStats');
      const tools=el(panelBody,'div','cutAdd');
      for(const z of [1,2,4]){
        const b=button(tools,z===1?'Fit':z+'×',()=>{zoom=z;viewport();fields();render();},'');
        b.setAttribute('aria-pressed',zoom===z);
      }
      const b=button(tools,'Guide',()=>{guidePath=!guidePath;fields();render();},'');
      b.setAttribute('aria-pressed',guidePath);
      el(panelBody,'p','cutHint',record.disabled?'Record on a visible, independent layer. Use Trail point to follow a joint.':
        c.flight?'Drawing a new path replaces the guided flight on release. Undo restores its launch and target.':
        armed?'Draw on the preview. Lift to save one take. This replaces X and Y offsets.':
        'Record from clip start with touch or pen. Drag to pan when zoomed. Long takes fit the clip.');
      if(c.path){
        field(c.path,'mode','Path timing',P.modes);
        field(c.path,'smooth','Smoothing','range',0,8);
      }
      flowPanel(c);
      if(c.kind==='graph'&&JSON.parse(c.graph).nodes.some(n=>n.type==='particle_emit')){
        const world=field(c,'world','World particles','checkbox');
        world.disabled=c.flow?.mode==='Bend trail';
        world.addEventListener('change',()=>fields());
        el(panelBody,'p','cutHint','Keep emitted particles at their birth positions inside the graph canvas. Arrays stay local.');
      }
      field({trail:c.trail?'On':'Off'},'trail','World trail',['Off','On'],0,0,1,v=>{
        if(v==='Off')delete c.trail;else c.trail=P.brush();
      });
      if(c.trail){
        const t=c.trail;
        field(t,'point','Trail point',['Pivot',...Stage.pointNames(c)]);
        field(t,'shape','Stamp',['Disc','Cross','Pixel']);
        field(t,'pressure','Pen pressure','checkbox');
        field(t,'life','Lifetime ms','range',16,1500);
        field(t,'spacing','Spacing px','range',1,48);
        field(t,'size','Radius px','range',1,24);
        field(t,'spread','Scatter px/s','range',0,160);
        field(t,'glow','Trail light %','range',0,100);
        field(t,'start','Head color','color');field(t,'end','Tail color','color');
      }
      render();
    }
    function pathGuide(ctx,c){
      const path=c.path,pos=scene.placement(c);
      const q=Stage.pathAt(c,d,frame);
      if(readout)readout.textContent=q?path.samples.length+' pts  ·  '+(path.samples.at(-1)[0]/1000).toFixed(2)+' s  ·  '+
        Math.round(q.speed)+' px/s  ·  '+Math.round(q.direction)+'°  ·  '+Math.round(q.pressure*100)+'%':'No path recorded';
      if(!pos||!guidePath)return;
      if(path){
        ctx.beginPath();
        const offsetX=pos.x-q.x,offsetY=pos.y-q.y;
        for(const p of Stage.paths.prepare(path).pts)ctx.lineTo(p.x+offsetX,p.y+offsetY);
        ctx.strokeStyle='#83ffe499';ctx.lineWidth=.65;ctx.stroke();
      }
      const [x,y]=c.trail&&c.trail.point!=='Pivot'?Stage.world(pos,c.trail.point):[pos.x,pos.y];
      ctx.strokeStyle='#65ffe2';ctx.strokeRect(Math.round(x)-3.5,Math.round(y)-3.5,7,7);
    }
    function switchTab(k){if(k==='Flight'||k==='Depth')pause();tab=k;fields();render();panelBody.scrollTop=0;}
    function row(label){
      const host=el(panelBody,'label','cutRow');el(host,'span','',label);return host;
    }
    function field(obj,key,label,type,lo,hi,step=1,update){
      const host=row(label),select=Array.isArray(type);
      const input=el(host,select?'select':type==='textarea'?'textarea':'input');
      input.setAttribute('aria-label',label);
      if(select)for(const val of type)el(input,'option','',val).value=val;
      else if(type!=='textarea')input.type=type;
      const numeric=type==='range'||type==='number';
      const check=type==='checkbox';
      if(check)input.checked=obj[key];else input.value=obj[key];
      if(numeric)Object.assign(input,{min:lo,max:hi,step});
      if(type==='text'||type==='textarea')input.maxLength=hi||60;
      const number=type==='range'?el(host,'input','cutValue'):null;
      if(number)Object.assign(number,{type:'number',min:lo,max:hi,step,value:obj[key]});
      if(number)number.setAttribute('aria-label',label+' value');
      let editing=false;
      const modify=e=>{
        const source=e.target;
        if(numeric&&(!source.value||!source.checkValidity()))return;
        if(!editing)remember();editing=true;
        const v=check?input.checked:numeric?+source.value:source.value;
        if(number)(source===number?input:number).value=v;
        obj[key]=v;update?.(v);clamp();repaint();
      };
      function finish(){
        if(editing){editing=false;persist();}
        if(numeric){input.value=obj[key];if(number)number.value=obj[key];}
      }
      for(const item of [input,number].filter(Boolean)){
        item.oninput=modify;item.onchange=()=>{finish();if(update&&select)fields();};item.onblur=finish;
      }
      return input;
    }
    function shade(obj){
      field(obj,'shader','Shader',Stage.shaders);
      field(obj,'strength','Strength','range',0,100);
    }
    function add(c,after){
      change(()=>{
        if(after)c.start=Math.min(Stage.maxFrames-1,Math.max(0,...d.tracks.map(t=>t.start+t.length)));
        d.frames=Math.min(Stage.maxFrames,Math.max(d.frames,c.start+c.length));
        index=d.tracks.push(c)-1;frame=c.start;pose=0;
        tab=c.kind==='caption'?'Text':c.kind==='fx'?'Effect':'Transform';
      });
    }
    function insertFX(id,source,after=false,only){
      const start=after?Math.max(0,...d.tracks.map(c=>c.start+c.length)):frame;
      const list=Stage.layersFor(id,d.fps,start,!!only,source).filter(c=>!only||only===c.role).map(c=>FxReview.nativeLayer(d,c));
      if(!list.length)return toast('No matching clips in this time range.');
      if(d.tracks.length+list.length>40)return toast('This needs '+list.length+' free layers. The stage holds 40.');
      const end=Math.max(...list.map(c=>c.start+c.length));
      if(end>Stage.maxFrames)return toast('Move the playhead earlier to fit this effect.');
      change(()=>{
        index=d.tracks.length;d.tracks.push(...list);
        d.frames=Math.max(d.frames,end);frame=Math.min(...list.map(c=>c.start));
        pose=0;tab='Layers';
      });
    }
    function flightPanel(c){
      const labels=new Map();
      for(const [i,t] of d.tracks.entries())if(Stage.canAttach(d,c,i))labels.set(i,(i+1)+' · '+t.name);
      const pick=(i,preferred)=>{
        const points=Stage.pointNames(d.tracks[i]);
        return preferred.find(k=>points.includes(k))||'Center';
      };
      const f=c.flight;
      if(!f){
        el(panelBody,'p','cutHint','Launch from a named point on one layer and land on another. Timing sets the travel duration. The flight replaces Follow and resets X and Y.');
        if(c.path||!labels.size){
          el(panelBody,'p','cutHint',c.path?'Clear the recorded path first.':'Add a layer with a launch or target point first.');return;
        }
        button(panelBody,'Set up flight',()=>change(()=>{
          const ids=[...labels.keys()],find=k=>ids.find(i=>Stage.pointNames(d.tracks[i]).includes(k));
          const from=c.parent??find('Gem')??find('Near hand')??ids[0];
          const to=find('Bullseye')??ids.find(i=>i!==from)??from;
          c.flight={from,to,launch:c.socket??pick(from,['Gem','Near hand','Origin']),hit:pick(to,['Bullseye','Chest','Origin']),arc:0,bend:0,gravity:0,track:false};
          delete c.parent;delete c.socket;c.x=c.y=0;
          if(Stage.pointNames(c).includes('Cue'))c.pivot='Cue';
          else if(!c.pivot&&Stage.pointNames(c).includes('Origin'))c.pivot='Origin';
          Stage.setFlow(c);frame=c.start;
        }),'tile primary');
        return;
      }
      for(const [key,point,label,preferred] of [['from','launch','Launch',['Gem','Near hand','Origin']],['to','hit','Target',['Bullseye','Chest','Origin']]]){
        field({v:labels.get(f[key])},'v',label+' layer',[...labels.values()],0,0,1,v=>{
          f[key]=parseInt(v,10)-1;f[point]=pick(f[key],preferred);
        });
        field(f,point,label+' point',Stage.pointNames(d.tracks[f[key]]));
      }
      field(f,'track','Track live target','checkbox');
      el(panelBody,'p','cutHint','Launch is fixed at clip start. By default the target is sampled at impact. Live tracking uses its current position. Keep those layers visible at the sampled times.');
      field(f,'arc','Arc height px','range',-2048,2048);
      field(f,'bend','Side bend px','range',-2048,2048);
      field(f,'gravity','Gravity px/s²','range',-4000,4000);
      flowPanel(c);
      el(panelBody,'p','cutHint','Positive gravity adds upward launch speed to reach the same target. Transform offsets shift the whole path.');
      button(panelBody,'Remove flight',()=>change(()=>delete c.flight));
    }
    function flightGuide(ctx,c){
      const pos=scene.placement(c);
      if(!pos?.route)return;
      ctx.fillStyle='#89e5ff';
      for(let i=0;i<=32;i++){
        const [x,y]=pos.route(i/32);
        ctx.fillRect(Math.round(x)+c.x,Math.round(y)+c.y,1,1);
      }
      for(const t of [0,1]){
        const [x,y]=pos.route(t);
        ctx.strokeStyle=t?'#ffb972':'#64ffe4';
        ctx.strokeRect(Math.round(x)+c.x-3.5,Math.round(y)+c.y-3.5,7,7);
      }
    }
    function depthPanel(c){
      const local=frame-c.start,inside=local>=0&&local<c.length;
      const value=Math.round(Stage.zAt(c,frame)),model={value};
      el(panelBody,'p','cutHint','Larger Z comes forward. Equal depths follow layer order. A held prop at +5 sits between a character at 0 and the near hand at +10.');
      const keyed=!!c.zKeys?.length,has=c.zKeys?.some(k=>k.frame===local);
      const bar=el(panelBody,'div','cutAdd');
      const set=v=>{
        if(!Stage.keyDepth(c,frame,v))toast('Up to 120 depth keys per clip.');
      };
      button(bar,has?'Remove depth key':'Add depth key',()=>change(()=>set(has?undefined:Math.round(Stage.zAt(c,frame))))).disabled=!inside;
      button(bar,'Clear keys',()=>change(()=>{c.z=Math.round(Stage.zAt(c,frame));delete c.zKeys;})).disabled=!keyed;
      if(inside||!keyed){
        const slider=field(model,'value','Z offset','range',-200,200,1,v=>{
          if(keyed)set(v);else c.z=v;
        });
        if(keyed)slider.parentNode.addEventListener('change',()=>fields());
      }else el(panelBody,'p','cutHint','Move inside the clip to key this frame.');
      if(keyed){
        el(panelBody,'p','cutHint','Z interpolates between keys. Moving the slider sets a key at the playhead.');
        const keys=el(panelBody,'div','cutAdd cutKeys');
        for(const k of c.zKeys){
          const f=c.start+k.frame;
          const b=button(keys,'F'+f+' · '+k.z,()=>{pause();frame=f;render();fields();});
          b.disabled=f>=d.frames;b.setAttribute('aria-pressed',f===frame);
        }
      }
      if(c.role==='actor'){
        el(panelBody,'p','cutHint','Limb offsets are relative to the head, chest and pelvis.');
        for(const [k,label] of Object.entries({nearArm:'Near arm',farArm:'Far arm',nearLeg:'Near leg',farLeg:'Far leg'})){
          field({[k]:(c.limbs||Stage.limbs)[k]},k,label,'range',-100,100,1,v=>(c.limbs??={...Stage.limbs})[k]=v);
        }
        button(panelBody,'Reset limb offsets',()=>change(()=>c.limbs={...Stage.limbs}));
      }
    }
    async function graphMenu(){
      pause();panel('Add a source');
      el(sheet,'p','','Embed an independent copy. Overlap layers at this frame or append after the last clip.');
      const where=el(sheet,'select','cutPlace');where.setAttribute('aria-label','Placement');
      for(const name of ['At playhead','After last clip'])el(where,'option','',name);
      const source=async load=>{
        try{
          const src=await load(),after=where.selectedIndex===1;
          const c=src.format===Stage.format?src.tracks[0]:Stage.graph(d,src,frame);
          if(src.format===Stage.format){
            lib=await Stage.ready();Stage.validate(src);
            c.length=Math.ceil(src.frames*d.fps/src.fps);
            closePanel();return insertFX(c.id,c,after);
          }
          closePanel();add(c,after);
        }catch(e){toast(e.message);}
      };
      const host=el(sheet,'div','cutSources');
      const items=await Vault.list();if(!host.isConnected)return;
      for(const item of items.filter(i=>i.kind!=='show')){
        button(host,item.name+' · '+(item.kind?'PixelFX':'Graph'),()=>source(async()=>{
          const row=await Vault.read(item.id);return item.kind?JSON.parse(row.data):Vault.unpack(item.id,row);
        }));
      }
      for(const g of [Engine.example(),orbitExample(),...FxReview.examples()])button(host,g.title+' · Example',()=>source(()=>g));
    }
    // Keep the parent editor and its undo history alive, with no competing
    // preview worker, visibility listener or duplicate DOM IDs.
    async function suspend(){
      if(closed||root.inert||exporting)return;
      pause();root.inert=true;
      if(!await persist()){root.inert=false;return;}
      const parent=active;
      document.removeEventListener('visibilitychange',hidden);
      scene?.clear();scene=null;cancelAnimationFrame(raf);raf=0;
      root.remove();active=null;
      return ()=>{
        active=parent;document.body.append(root);root.inert=false;
        document.addEventListener('visibilitychange',hidden);
        render();
      };
    }
    async function original(source,c){
      const resume=await suspend();if(!resume)return;
      try{
        lib=await Stage.ready();
        const ref=Stage.rig(source),track=ref.tracks[0];
        if(c.kind==='fx'&&c.cue===undefined){
          track.options=structuredClone(c.options);track.light=c.light;track.flip=c.flip;
          if(c.actor)track.edits=structuredClone(c.edits);
        }
        if(c.kind==='graph'){
          track.flip=c.flip;
          if(c.fxOptions&&source===c.fxSource)track.options=structuredClone(c.fxOptions);
        }
        active=editor(Stage.validate(ref),uuid(),{id,resume});
      }catch(err){resume();toast(err.message);}
    }
    async function editGraph(c,layer,desktop=false){
      const resume=await suspend();if(!resume)return;
      const copy=uuid();
      try{
        const doc=Vault.binary(JSON.parse(layer.graph));
        const t=Stage.timing(c,d,frame);
        await loadProject(doc,copy);
        if(projectId!==copy)throw Error('Unable to save the current graph.');
        if(t)state.frame=Stage.sourceFrame(c,t,doc.fps||12,doc.frames||24);
        workspace('graph');
        const bar=document.createElement('div');
        bar.className='sourceActions';$('project').before(bar);$('project').hidden=true;
        async function finish(apply){
          if(bar.inert)return;
          bar.inert=true;
          try{
            if(apply&&projectId!==copy)throw Error('This is a different graph. Reopen the layer to edit it.');
            stopPlayback();
            if(!await lastSave&&!await autosave())return;
            let next;
            if(apply){
              next={...layer,graph:Stage.graph(d,state.doc,c.start).graph};
              Stage.validate({...d,tracks:d.tracks.map(t=>t===c?next:t)});
            }
            window.closeChat?.();closePanel();
            bar.remove();$('project').hidden=false;sourceBack=null;
            resume();
            if(next)change(()=>{d.tracks[index]=next;tab='Layers';});
          }catch(err){toast('Layer unchanged. Check graph inputs and attached pivots. '+err.message);}
          finally{bar.inert=false;}
        }
        sourceBack=()=>finish(false);
        button(bar,rig?'Back to player':'Back to slideshow',sourceBack);
        if(!rig)button(bar,'Apply to layer',()=>finish(true),'primary');
        if(desktop){
          try{await Archive.inspect(Desktop.patch(doc).data,doc.title,closePanel,undefined,true);}
          catch(err){toast('Cannot inspect desktop source. '+err.message);}
          return;
        }
        toast(rig?'Editing a separate graph copy.':'Editing a copy. Apply to update only this layer.');
      }catch(err){resume();toast(err.message);}
    }
    function links(c){
      if(!c||c.kind==='caption')return;
      const bar=el(panelBody,'div','cutLinks');
      const source=c.kind==='fx'?c.id:c.fxParent||c.fxSource;
      const layer=rig?null:FxReview.nativeLayer(d,c);
      if(layer?.kind==='graph')button(bar,'Open graph',()=>editGraph(c,layer),'tile','graph');
      if(c.kind==='graph'&&c.graph.includes('"desktop":')&&JSON.parse(c.graph).desktop)
        button(bar,'Desktop graph',()=>editGraph(c,c,true),'tile','graph');
      if(rig&&c.light===100&&FxReview.verified[source]){
        const doc=FxReview.recipe(source,c.options);
        if(FxReview.fits(doc))button(bar,'Open graph',()=>editGraph(c,Stage.graph(d,doc,0)),'tile','graph');
      }
      if(!rig&&typeof source==='string'&&Object.hasOwn(FxIndex.records,source))
        button(bar,'Open original',()=>original(source,c),'tile','star');
      if(c.kind==='graph'&&c.fxParent&&Object.hasOwn(FxIndex.records,c.fxSource))
        button(bar,'Cue source',()=>original(c.fxSource,c),'tile');
      if(c.cue!==undefined){
        const child=lib.fx[c.id].create.cues[c.cue].fx;
        const id=Object.keys(lib.fx).find(k=>lib.fx[k].meta===child.meta);
        if(id)button(bar,'Cue source',()=>original(id,c),'tile');
      }
      if(!bar.childElementCount)bar.remove();
    }
    function layers(){
      const bar=el(panelBody,'div','cutAdd');
      button(bar,'Graph',graphMenu,'primary','plus');
      button(bar,'Caption',()=>add(Stage.caption(d,frame)),'','plus');
      button(bar,'PixelFX',()=>fxMenu(id=>insertFX(id),'Add effect only'),'','plus');
      const selected=current();
      links(selected);
      const catalogId=selected?.role?selected.id:selected?.fxSource;
      if(catalogId&&!lib&&Object.hasOwn(FxIndex.records,catalogId)){
        button(panelBody,'Add scene parts',async()=>{
          try{lib=await Stage.ready();if(current()===selected)fields();}
          catch(err){toast('Cannot load the effect library. '+err.message);}
        });
      }
      if(catalogId&&lib&&Object.hasOwn(lib.fx,catalogId)){
        const extra=el(panelBody,'div','cutAdd');
        const addRole=(role,label)=>button(extra,label,()=>insertFX(catalogId,undefined,false,role),'','plus');
        const mod=lib.fx[catalogId];
        if(mod.act)addRole('actor','Character');
        if(mod.act&&lib.core.actTiming(mod).targets.length)addRole('target','Dummy');
        if(mod.meta.bg==='ground')addRole('ground','Ground');
        addRole('backdrop','Backdrop');
      }
      if(d.tracks.length>=40)for(const b of bar.children)b.disabled=true;
      if(!d.tracks.length){el(panelBody,'p','cutHint','Start with a saved graph or a PixelFX effect. Add captions and stack clips above it.');return;}
      for(let i=d.tracks.length-1;i>=0;i--){
        const c=d.tracks[i],host=el(panelBody,'div','cutTrack'+(i===index?' chosen':''));
        const b=button(host,'',()=>{pause();index=i;frame=c.start;pose=0;clamp();render();fields();},'cutClip');
        el(b,'strong','',c.kind==='caption'?c.text||'Caption':c.name);
        const rail=el(b,'span','cutRail'),block=el(rail,'span',c.kind);
        block.style.left=c.start/d.frames*100+'%';block.style.width=c.length/d.frames*100+'%';
        el(host,'small','',c.start+'–'+(c.start+c.length-1)+(c.z!==undefined||c.zKeys?' · Z '+Math.round(Stage.zAt(c,frame)):''));
        action(host,c.hidden?'Show layer':'Hide layer',()=>change(()=>c.hidden=!c.hidden),'eye',c.hidden?'muted':'');
      }
      const c=current(),ops=el(panelBody,'div','cutAdd');
      function shift(n){change(()=>{Stage.moveLayer(d,index,index+n);index+=n;});}
      button(ops,'Raise',()=>shift(1),'').disabled=index===d.tracks.length-1;
      button(ops,'Lower',()=>shift(-1),'').disabled=!index;
      button(ops,'Copy',()=>add(structuredClone(c),false),'').disabled=d.tracks.length>=40;
      action(ops,'Remove layer',()=>change(()=>Stage.moveLayer(d,index)),'trash','danger');
    }
    function fxOptions(c){
      const mod={meta:Stage.spec(c)},opts=mod.meta.options||{},limits=Stage.numbers(opts);
      links(c);
      if(rig&&!parent)button(panelBody,'Open as slideshow',()=>open(FxReview.template(c.id,d)),'tile','graph');
      if(rig&&!parent&&c.id==='holy/halo'&&c.actor){
        el(panelBody,'p','cutHint','The graph uses a fixed head profile. Keep the player to follow live poses.');
        button(panelBody,'Open effect only',()=>{
          const isolated=structuredClone(d);
          isolated.tracks[0].actor=false;
          open(FxReview.template(c.id,isolated));
        },'tile','graph');
      }
      if(c.role==='backdrop'){field(c,'backdrop','Backdrop',lib.core.BACKDROPS.filter(x=>x!=='ground'));return;}
      if(c.role==='ground'){el(panelBody,'p','cutHint','Move or scale the floor independently in Transform.');return;}
      if(c.role)field(c,'shake','Camera shake','checkbox');
      if(c.reaction!==undefined)field(c,'reaction',c.actor?'Body reaction':'Follow pose','checkbox');
      if(c.role==='actor'||c.role==='target'){
        field(c,'flip','Mirror','checkbox');
        if(c.actor)button(panelBody,'Edit poses',()=>switchTab('Rig'));
        return;
      }
      el(panelBody,'p','cutHint',mod.meta.desc);
      if(rig)button(panelBody,'Change effect',()=>fxMenu(id=>{
        change(()=>{d=Stage.rig(id);frame=pose=0;guide=false;});
      }),'tile','star');
      if(!c.role)field(c,'backdrop','Backdrop',['none',...lib.core.BACKDROPS]);
      field(c,'flip','Mirror','checkbox');
      field(c,'light','Light %','range',0,300);
      for(const [key,value] of Object.entries(opts)){
        const label=title(key),v=c.options[key]??value;
        const proxy={[key]:v},put=n=>c.options[key]=n;
        if(Array.isArray(value)){
          if(typeof v[0]==='number'){
            for(const i of [0,1])field({[i]:v[i]},i,label+(i?' Y':' X'),'range',0,mod.meta.size[i],1,n=>{
              (c.options[key]??=value.slice())[i]=n;
            });
            continue;
          }
          const palette=Object.keys(lib.core.PAL);
          field({preset:'Custom'},'preset',label+' ramp',['Custom','Original',...palette],0,0,1,p=>{
            if(p==='Original')delete c.options[key];
            else if(p!=='Custom')put(lib.core.PAL[p].slice());
          });
          const swatches=el(panelBody,'div','cutPalette');
          v.forEach((color,i)=>{
            const input=el(swatches,'input');input.type='color';input.value=color;input.setAttribute('aria-label',label+' '+(i+1));
            let changed=false;
            input.oninput=()=>{if(!changed)remember();changed=true;(c.options[key]??=value.slice())[i]=input.value;repaint();};
            input.onchange=()=>{changed=false;persist();};
          });
        }else if(typeof value==='number')field(proxy,key,label,'range',...limits[key],put);
        else if(typeof value==='boolean')field(proxy,key,label,'checkbox',0,0,1,put);
        else if(typeof value==='string')field(proxy,key,label,value.startsWith('#')?'color':'text',0,40,1,put);
      }
      button(panelBody,'Restore effect defaults',()=>change(()=>{c.options={};c.light=100;c.flip=false;}));
    }
    function actor(c){
      const mod=lib.fx[c.id],keys=mod.act.poses,timing=lib.core.actTiming(mod);
      const bar=el(panelBody,'div','cutAdd');
      const show=button(bar,'Skeleton',()=>{guide=!guide;render();fields();},'','graph');
      show.setAttribute('aria-pressed',guide);
      button(bar,'Reset pose',()=>change(()=>delete c.edits[pose]),'');
      if(!c.role)field(c,'actor','Show player','checkbox');
      if(!c.role&&timing.targets.length)field(c,'target','Show target','checkbox');
      field(c,'shake','Camera shake','checkbox');
      const key=el(row('Pose'),'select');key.setAttribute('aria-label','Pose');
      keys.forEach(([t],i)=>el(key,'option','',(i+1)+' · '+t.toFixed(2)+' s'+(c.edits[i]?' *':'')).value=i);
      pose=Math.min(pose,keys.length-1);key.value=pose;
      function jump(){
        pause();
        const target=keys[pose][0],ticks=Math.ceil((target+timing.windup)*30-1e-6)+timing.hits.filter(h=>h.t<target).reduce((n,h)=>n+Math.ceil(h.freeze*30),0);
        frame=Math.min(d.frames-1,c.start+Math.max(0,Math.ceil((ticks-c.offset)*d.fps/30*100/c.speed)));render();
      }
      key.onchange=()=>{pose=+key.value;jump();fields();};
      button(panelBody,'Go to pose',jump,'tile','time');
      for(const [p,label] of Object.entries(Stage.poses)){
        const value=c.edits[pose]?.[p]??Math.round((keys[pose][1][p]??lib.core.STAND[p]??0)*(p==='yaw'?180/Math.PI:1));
        field({[p]:value},p,label,'range',...Stage.poseRanges[p],1,n=>{
          (c.edits[pose]??={})[p]=n;jump();
        });
      }
      el(panelBody,'p','cutHint','Joint guides are visible in the editor only. Moving a joint changes the selected pose and its neighboring transitions.');
    }
    function attachments(c){
      const constrain=v=>Math.max(-2048,Math.min(2048,Math.round(v)));
      if(c.kind!=='caption'){
        const options=[...Stage.pointNames(c),'Custom'];
        field({key:c.pivot||'Center'},'key','Pivot',options,0,0,1,key=>{
          const pos=scene?.placement(c);
          if(key==='Custom'){
            const w=pos?.state.ctx.canvas.width;
            c.pivotX=constrain(pos?(c.flip?w-pos.px:pos.px):0);c.pivotY=constrain(pos?.py||0);
          }
          // Changing pivot on an unbound layer keeps the picture in place.
          if(pos&&!c.flight&&c.parent===undefined){
            const [x,y]=Stage.world({...pos,state:{...pos.state,shift:[0,0]}},key);
            c.x=constrain(c.x+x-pos.x);c.y=constrain(c.y+y-pos.y);
          }
          c.pivot=key;
        });
        if(c.pivot==='Custom'){
          field(c,'pivotX','Pivot X px','number',-2048,2048);
          field(c,'pivotY','Pivot Y px','number',-2048,2048);
        }
        if(c.kind==='graph')field(c,'flip','Mirror','checkbox');
        const b=button(panelBody,markPivot?'Hide pivot':'Show pivot',()=>{markPivot=!markPivot;render();fields();},'');
        b.setAttribute('aria-pressed',markPivot);
      }
      if(c.flight){button(panelBody,'Edit flight',()=>switchTab('Flight'));return;}
      if(rig||d.tracks.length<2)return;
      const targets=new Map([['None',undefined]]);
      for(const [i,target] of d.tracks.entries())if(Stage.canAttach(d,c,i))targets.set((i+1)+' · '+target.name,i);
      const active=[...targets].find(([,i])=>i===c.parent)?.[0];
      field({active},'active','Follow layer',[...targets.keys()],0,0,1,label=>{
        const i=targets.get(label);
        if(i===undefined){
          const pos=scene?.placement(c);
          if(pos){c.x=constrain(c.x+pos.x-pos.time.x);c.y=constrain(c.y+pos.y-pos.time.y);}
          delete c.parent;delete c.socket;
        }else{
          c.parent=i;c.socket=Stage.pointNames(d.tracks[i]).includes('Origin')?'Origin':'Center';
          c.x=c.y=0;
        }
      });
      if(c.parent!==undefined){
        field(c,'socket','Follow point',Stage.pointNames(d.tracks[c.parent]));
        el(panelBody,'p','cutHint','Offsets are in stage pixels. This layer follows the selected point while both layers are visible.');
      }
    }
    function graphInputs(c){
      links(c);
      const doc=JSON.parse(c.graph);
      if(c.fxRole==='backdrop'&&c.fxBackground){
        field(c,'fxBackground','Backdrop',['dark','sky','light','black'],0,0,1,kind=>{
          const {x,y}=doc.points?.find(p=>p.name==='Origin')||{x:0,y:0};
          const next=FxGraphs.scenery(Engine,kind,doc.width,doc.height,x,y,doc.frames);
          c.graph=Stage.graph(d,next,c.start).graph;
          fields();
        });
      }
      const commit=()=>{
        try{Particle.checkBudget(doc,Motion);c.graph=JSON.stringify(doc);}
        catch(e){toast(e.message);fields();}
      };
      el(panelBody,'p','cutHint','Edits affect this clip only. Choose Transform to attach its pivot to a moving layer.');
      const source=FxReview.sourceControls(doc,c.fxSource,c.fxRole);
      for(const [key,values] of Object.entries(doc.variables||{})){
        if(values.length!==1||!Number.isFinite(values[0]))continue;
        const label=title(key.replace(/([A-Z])/g,s=>' '+s.toLowerCase()));
        const range=source?.ranges[key];
        if(source?.switches?.[key]&&(values[0]===0||values[0]===1)){
          field({on:!!values[0]},'on',label,'checkbox',0,0,1,on=>{values[0]=Number(on);commit();});
        }else if(range&&values[0]>=range[0]&&values[0]<=range[1])
          field(values,0,label,'range',...range,commit);
        else if(Number.isSafeInteger(values[0]))field(values,0,label,'number',Number.MIN_SAFE_INTEGER,Number.MAX_SAFE_INTEGER,1,commit);
      }
      for(const [key,colors] of Object.entries(source?.swatches||{})){
        const titleText=title(key),values=Array.isArray(colors)?colors:[colors];
        el(panelBody,'div','cutHint',titleText);
        const bar=el(panelBody,'div','cutPalette');
        values.forEach((color,i)=>{
          const input=el(bar,'input');input.type='color';input.value=color;
          input.setAttribute('aria-label',titleText+' '+(i+1));
          let dirty=false;
          input.oninput=()=>{
            if(!dirty)remember();
            dirty=true;
            if(source.tint(key,i,input.value)){commit();repaint();}
          };
          input.onchange=()=>{dirty=false;persist();showNode();};
        });
      }
      const nodes=doc.nodes.filter(n=>!n.outputOf&&!n.bypass&&!n.renderParams&&n.desktopIndex===undefined);
      const list=el(row('Node'),'select');list.setAttribute('aria-label','Graph node');
      for(const n of nodes)el(list,'option','','#'+n.id+' · '+(n.label||Engine.types[n.type].title)).value=n.id;
      if(!nodes.length){el(panelBody,'p','cutHint','No native node controls. Edit desktop inputs in the original graph.');return;}
      list.value=String(nodes.find(n=>n.id===doc.output)?.id??nodes[0].id);
      const marker=el(panelBody,'div','cutHint');
      function showNode(){
        while(marker.nextSibling)marker.nextSibling.remove();
        const n=nodes.find(n=>n.id===+list.value),locked=[];
        for(const [key,param] of Object.entries(Engine.types[n.type].params)){
          if(n.colorRamp&&Engine.rampKeys(n)?.includes(key))continue;
          if(n.expressions?.[key]||n.keys?.some(k=>k.key===key)){locked.push(param.label);continue;}
          const type=param.options||(typeof param.value==='number'?'range':'color');
          field(n.p,key,param.label,type,param.min,param.max,1,commit);
        }
        marker.textContent=locked.length?'Driven by animation or expressions · '+locked.join(', '):'';
      }
      list.onchange=showNode;showNode();
    }
    function fields(){
      controls();tabs.replaceChildren();panelBody.replaceChildren();
      const c=current(),names=rig?[]:['Layers'];
      if(c){
        if(c.kind==='caption')names.push('Text');
        if(c.kind==='graph')names.push('Graph inputs');
        if(c.kind==='fx'){names.push('Effect');if(lib.fx[c.id].act&&(!c.role||c.actor))names.push('Rig');}
        if(!rig)names.push('Depth','Flight');
        names.push('Path','Timing','Transform');
      }
      names.push('Project');
      if(!names.includes(tab))tab=names[0];
      if(tab!=='Path'){armed=false;zoom=1;viewport();}
      if(tab!=='Rig'&&guide){guide=false;render();}
      for(const k of names){
        const b=button(tabs,k,()=>switchTab(k),'');b.setAttribute('aria-pressed',tab===k);
        if(tab===k)tabs.scrollLeft=Math.max(0,b.offsetLeft-tabs.offsetLeft-100);
      }
      if(tab==='Layers')return layers();
      if(tab==='Project'){
        field(d,'title','Project name','text');
        for(const key of ['width','height'])field(d,key,title(key),'number',1,Engine.limits.edge);
        field(d,'frames','Total frames','number',1,Stage.maxFrames);
        field(d,'fps','FPS','number',1,60);
        field(d,'transparent','Transparent','checkbox');
        field(d,'bg','Background','color');
        shade(d);
        el(panelBody,'p','cutHint','Timing uses zero-based frames. Shortening the project trims playback and preserves the clips.');
        return;
      }
      el(panelBody,'strong','cutSelected',c.kind==='caption'?'Caption':c.name);
      if(tab==='Flight')return flightPanel(c);
      if(tab==='Depth')return depthPanel(c);
      if(tab==='Path')return pathPanel(c);
      if(tab==='Graph inputs')return graphInputs(c);
      if(tab==='Text'){
        field(c,'text','Caption text','textarea',0,600);
        field(c,'font','Font',Stage.fonts);
        field(c,'size','Size','range',4,180);
        field(c,'bold','Bold','checkbox');
        field(c,'ink','Text color','color');
        field(c,'fill','Background','color');field(c,'plate','Background %','range',0,100);
        field(c,'border','Outline','color');field(c,'stroke','Outline px','range',0,12);
      }else if(tab==='Timing'){
        const extend=()=>{d.frames=Math.min(Stage.maxFrames,Math.max(d.frames,c.start+c.length));};
        field(c,'start','Start frame','number',0,Stage.maxFrames-1,1,extend);
        field(c,'length','Duration','number',1,Stage.maxFrames,1,extend);
        if(c.kind!=='caption'){
          field(c,'offset','Source frame','number',0,Stage.maxFrames);
          field(c,'speed','Speed %','range',10,400);
          field(c,'repeat','Repeat source','checkbox');
        }
        field(c,'motion','Motion',c.kind==='caption'?Stage.motions:Stage.motions.filter(m=>m!=='Typewriter'));
        field(c,'fade','Ease frames','range',0,600);
        button(panelBody,'Go to start',()=>{pause();frame=Math.min(c.start,d.frames-1);render();},'tile','time');
      }else if(tab==='Transform'){
        el(panelBody,'p','cutHint','Drag the preview to position this layer.');
        field(c,'x','Offset X','range',-Math.max(d.width,Math.abs(c.x)),Math.max(d.width,Math.abs(c.x)));
        field(c,'y','Offset Y','range',-Math.max(d.height,Math.abs(c.y)),Math.max(d.height,Math.abs(c.y)));
        attachments(c);
        field(c,'scale','Scale %','range',1,Math.max(500,c.scale));
        field(c,'rotation','Rotation °','range',-360,360);
        field(c,'opacity','Opacity %','range',0,100);
        field(c,'blend','Blend',Stage.blends);
        shade(c);
      }else if(tab==='Effect')fxOptions(c);
      else if(tab==='Rig')actor(c);
    }
    function exportMenu(){
      pause();persist();panel('Export stage');
      el(sheet,'p','',d.width+' × '+d.height+' · '+d.frames+' frames · '+d.fps+' fps');
      button(sheet,'Animated GIF',()=>encode('gif'),'tile primary','save');
      button(sheet,'PNG sprite sheet',()=>encode('png'));
      button(sheet,'Save PNG',()=>encode('still'));
      if(d.tracks.some(c=>c.kind==='caption')){
        el(sheet,'p','','Visible captions appear in the render. Turn off CC for a clean video layer and save the timed text separately.');
        button(sheet,'WebVTT captions',()=>deliver('vtt',new TextEncoder().encode(Stage.vtt(d))));
      }
      button(sheet,'Save editable project (.pcm.json)',()=>deliver('json',new TextEncoder().encode(JSON.stringify(d))));
    }
    async function encode(kind){
      panel('Rendering');const label=el(sheet,'p');
      let sink,stopped=false,renderJob;
      cancelTask=()=>{stopped=true;};exporting=true;
      button(sheet,'Cancel',closePanel);
      try{
        scene?.clear();scene=null;
        renderJob=Compositor.create(d,lib?.core);sink=fileSink(kind==='gif'?'gif':'png');
        await Streams.render({kind,frame,doc:d,profile:Engine.limits,readPixels:f=>{
          const canvas=renderJob.draw(f);
          return canvas.getContext('2d').getImageData(0,0,d.width,d.height).data;
        }},(i,total)=>label.textContent=i+' of '+total+' frames',()=>stopped,bytes=>{if(stopped)throw Error('Cancelled');sink.write(bytes);});
        if(!stopped)sink.finish();else sink.abort();
      }catch(err){sink?.abort();if(!stopped)toast(err.message);}
      finally{exporting=false;renderJob?.clear();if(!stopped){cancelTask=null;closePanel();}}
    }
    dirty=true;fields();render();persist();
    if(rig)start();
    return {destroy,exit,pause};
  }
  return {open,resume,gallery,templates,back:()=>{if(sourceBack&&!window.closeChat&&space==='graph'){if(!Graph.cancel())sourceBack();return true;}if(!active)return false;active.exit();return true;}};
})();
