'use strict';
(()=>{
  let pending,serial=0;
  const wantsChat=()=>{try{return localStorage.getItem('composer.chatFirst')!=='off';}catch{return false;}};
  window.startAssistant=()=>{
    if(wantsChat()&&connection().ready&&$('shade').hidden&&space==='canvas')open();
  };
  const native=window.AndroidAI;
  const connection=()=>native?JSON.parse(native.info()):{ready:false,label:'Android app required'};
  window.chatReply=(id,data)=>{
    if(pending?.id!==id)return;
    const task=pending;pending=null;clearTimeout(task.timer);
    try{
      const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
      task.resolve(JSON.parse(new TextDecoder().decode(bytes)));
    }catch{task.reject(Error('Unreadable response'));}
  };
  function cancel(reason='Stopped'){
    abortPreview?.();
    const task=pending;
    if(!task)return;
    pending=null;clearTimeout(task.timer);native.cancel();
    task.reject(Error(reason));
  }
  function request(body){
    return new Promise((resolve,reject)=>{
      const id=++serial;
      pending={id,resolve,reject,timer:setTimeout(()=>cancel('Connection timed out'),115000)};
      native.send(id,JSON.stringify(body));
    });
  }
  function outputImage(){
    const source=results.get(state.doc.output),d=state.doc;
    if(!source||runner.active||source.width!==d.width||source.height!==d.height)
      throw Error('Wait for the full preview');
    return png(source);
  }
  function png(source){
    const d=source;
    const original=document.createElement('canvas'),thumb=document.createElement('canvas');
    original.width=d.width;original.height=d.height;
    original.getContext('2d').putImageData(new ImageData(source.pixels,d.width,d.height),0,0);
    const ratio=Math.min(1,512/Math.max(d.width,d.height));
    thumb.width=Math.max(1,Math.round(d.width*ratio));thumb.height=Math.max(1,Math.round(d.height*ratio));
    const ctx=thumb.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(original,0,0,thumb.width,thumb.height);
    return thumb.toDataURL('image/png');
  }
  let abortPreview;
  // One cancellable worker per query. Reset the watchdog on progress so a
  // long animation can finish while a stalled individual render still times out.
  function withWorker(start,receive){
    abortPreview?.();
    return new Promise((resolve,reject)=>{
      const worker=new Worker('worker.js');
      let timer;
      const stop=()=>{clearTimeout(timer);worker.terminate();abortPreview=null;};
      const fail=e=>{stop();reject(e);};
      abortPreview=()=>fail(Error('Preview stopped'));
      const watch=()=>{clearTimeout(timer);timer=setTimeout(()=>fail(Error('Frame render timed out')),30000);};
      worker.onerror=()=>fail(Error('Render worker failed'));
      worker.onmessage=({data})=>{
        watch();
        try{
          if(data.error)throw Error(data.error);
          receive(data,value=>{stop();resolve(value);},worker);
        }catch(e){fail(e);}
      };
      try{watch();start(worker);}catch(e){fail(e);}
    });
  }
  function measure(doc,name,args,progress){
    return withWorker(w=>w.postMessage({measure:name,doc:Pipeline.pack(doc).doc,args}),
      (data,done)=>data.point?progress(data.point):done(data.result));
  }
  function draftImage(d,frame,raw=false){
    return withWorker(w=>w.postMessage({doc:Pipeline.pack(d).doc,frame,serial:1,selected:d.output,visible:[],edge:256}),
      (data,done)=>{
        const tile=data.updates?.find(t=>t.id===d.output);
        if(!tile)throw Error('Draft render unavailable');
        done(raw?tile:png(tile));
      });
  }
  // Draw one tile at a time, reusing one render cache and a bounded bitmap.
  // Unchanged frames may have no updates, so retain the previous tile.
  function frameGrid(d,frames,progress){
    const columns=Math.ceil(Math.sqrt(frames.length)),rows=Math.ceil(frames.length/columns);
    const edge=Math.floor(768/columns),ratio=Math.min(1,edge/Math.max(d.width,d.height));
    const w=Math.max(1,Math.round(d.width*ratio)),h=Math.max(1,Math.round(d.height*ratio));
    const grid=document.createElement('canvas'),cell=document.createElement('canvas');
    grid.width=w*columns;grid.height=h*rows;
    const ctx=grid.getContext('2d');ctx.imageSmoothingEnabled=false;
    let i=0;
    const request=worker=>worker.postMessage({doc:Pipeline.pack(d).doc,frame:frames[i],serial:i,selected:d.output,visible:[],edge:256});
    return withWorker(request,(data,done,worker)=>{
      const t=data.updates.find(t=>t.id===d.output);
      if(t){
        cell.width=t.width;cell.height=t.height;
        cell.getContext('2d').putImageData(new ImageData(t.pixels,t.width,t.height),0,0);
      }else if(!i)throw Error('Draft render unavailable');
      ctx.drawImage(cell,i%columns*w,Math.floor(i/columns)*h,w,h);
      progress(d,frames[i]);
      if(++i===frames.length)done({columns,url:grid.toDataURL('image/png')});
      else request(worker);
    });
  }
  // Bound transport size by resolution, never by the number of timeline samples.
  async function fitImages(parts,budget){
    const pictures=parts.filter(p=>p.image_url);
    const length=JSON.stringify(parts).length;
    if(length<=budget)return;
    const bytes=pictures.reduce((n,p)=>n+p.image_url.url.length,0);
    const available=budget-length+bytes;
    if(available<512*pictures.length)throw Error('Message is full. Try numeric frame checks or fewer reference files.');
    for(const p of pictures){
      const img=new Image();img.src=p.image_url.url;await img.decode();
      const c=document.createElement('canvas'),limit=Math.floor(available/pictures.length);
      let scale=1;
      while(p.image_url.url.length>limit){
        scale*=.75;
        c.width=Math.max(1,Math.floor(img.width*scale));c.height=Math.max(1,Math.floor(img.height*scale));
        const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(img,0,0,c.width,c.height);
        p.image_url.url=c.toDataURL('image/png');
        if(c.width===1&&c.height===1)break;
      }
    }
  }
  // Local comparisons never go into the model request or Vault. A fresh
  // worker owns each render, so animation, history and selection stay put.
  async function strip(host,variants,frame){
    const run=Symbol();host.job=run;
    host.replaceChildren();
    const grid=el(host,'div','sampleStrip');
    const status=el(host,'small','','Rendering frame '+frame+'…');
    const tiles=[];
    try{
      for(const v of variants){
        if(!host.isConnected||host.job!==run)return;
        const tile=await draftImage(v.doc,frame,true);
        if(!host.isConnected||host.job!==run)return;
        tiles.push(tile);
        const card=el(grid,'div'),img=el(card,'img');img.alt=v.label;img.src=png(tile);
        el(card,'small','',v.label);
      }
      const [a,b]=tiles;
      let text='Frame '+frame+' · Local preview';
      if(tiles.length===2&&a.width===b.width&&a.height===b.height){
        let changed=0;
        for(let i=0;i<a.pixels.length;i+=4){
          const x=a.pixels,y=b.pixels;
          if(x[i+3]!==y[i+3]||x[i+3]&&(x[i]!==y[i]||x[i+1]!==y[i+1]||x[i+2]!==y[i+2]))changed++;
        }
        text+=' · '+(changed?changed.toLocaleString()+' pixels changed':'No visible change');
      }
      status.textContent=text;
    }catch{if(host.job===run)status.textContent='Preview unavailable. Try again.';}
  }
  function compareFrames(host,pair){
    const detail=el(host,'details','compareFrames');
    el(detail,'summary','','Compare frames');
    const area=el(detail,'div'),bar=el(detail,'div','compareBar');
    const last=Math.min(pair.before.frames||24,pair.after.frames||24)-1;
    let frame=Math.min(pair.frame,last);
    const refresh=()=>{
      for(const b of bar.children)b.setAttribute('aria-pressed',String(+b.dataset.frame===frame));
      strip(area,[{doc:pair.before,label:'Before'},{doc:pair.after,label:pair.review?'Draft':'After'}],frame);
    };
    for(const f of new Set([0,frame,Math.round(last/2),last].sort((a,b)=>a-b))){
      const b=button(bar,'F'+f,()=>{if(!pending&&!document.querySelector('.sendChat[aria-label=Stop]')){frame=f;refresh();}},'');
      b.dataset.frame=f;
    }
    detail.ontoggle=()=>{if(detail.open&&!pending&&!document.querySelector('.sendChat[aria-label=Stop]')&&!area.children.length)refresh();};
  }
  window.parameterPreview=(host,n,key)=>{
    if(typeof n.p[key]!=='number')return;
    if(n.keys?.some(k=>k.key===key)||n.expressions?.[key]){
      el(host,'small','','Animated value · check keyframes or expressions.');return;
    }
    const area=el(host,'div','valueStrip');
    button(host,'Compare values',()=>{
      try{
        const variants=ComposerTools.sweep(state.doc,n.id,key,NodeGuide.values(n,key));
        for(const v of variants){v.doc.output=n.id;v.label=v.label.split(' ').at(-1);}
        strip(area,variants,state.frame);
      }catch(err){toast(err.message);}
    },'compareButton');
  };
  function help(){
    panel('Assistant guide');
    const search=el(sheet,'input','search');
    search.type='search';search.placeholder='Try planets, water or glow';search.setAttribute('aria-label','Find a node');
    const select=el(sheet,'select');select.setAttribute('aria-label','Node reference');
    const recipes=el(sheet,'div'),list=el(sheet,'div');
    const show=type=>{
      search.value='';populate(type);
    };
    select.onchange=()=>{
      list.replaceChildren();if(!select.value)return;
      const target=state.doc.nodes.find(n=>n.id===state.selected&&n.type===select.value)||
        state.doc.nodes.find(n=>n.type===select.value);
      const t=ComposerTools.guide(select.value,target);
      el(list,'h3','',t.title+(target?' · #'+target.id:''));
      el(list,'p','',t.description);
      el(list,'small','',t.id+' · '+(t.inputs.join(' + ')||'Source'));
      const related=el(list,'div','related');
      for(const id of t.related)button(related,Engine.types[id].title,()=>show(id),'');
      if(t.examples){
        const next=Object.entries(t.examples.next).map(([k,v])=>Engine.types[k].title+' ×'+v);
        el(list,'p','',t.examples.projects+' bundled projects · '+t.examples.examples.join(', ')+
          (next.length?' · Next in examples: '+next.join(', '):''));
      }
      for(const [id,p] of Object.entries(t.params)){
        const row=el(list,'div','guideParam');
        el(row,'strong','',p.label+' ('+id+')');
        el(row,'small','', (p.options?.join(', ')||(p.min!==undefined?p.min+' to '+p.max+' · '+p.unit:p.type))+
          ' · Default '+p.default+(p.keyable?' · Animatable':' · Static'));
        el(row,'div','',p.hint);
        if(target&&p.type==='integer')window.parameterPreview(row,target,id);
      }
    };
    function populate(type){
      const q=search.value.trim().toLowerCase(),results=NodeGuide.search(q,30);
      recipes.replaceChildren();select.replaceChildren();
      for(const r of results.recipes.slice(0,2)){
        const card=el(recipes,'div','guideRecipe');
        el(card,'strong','',r.name);el(card,'div','',r.tip);
        const links=el(card,'div','related');
        for(const id of r.nodes)button(links,Engine.types[id].title,()=>show(id),'');
      }
      const ids=new Set(results.nodes.map(n=>n.id));
      for(const [id,t] of Object.entries(Engine.types))if(!q||[id,t.title,...Object.values(t.params).map(p=>p.label)].join(' ').toLowerCase().includes(q))ids.add(id);
      for(const id of ids)el(select,'option','',Engine.types[id].title).value=id;
      select.hidden=!ids.size;
      if(!ids.size){list.textContent='No matching node';return;}
      if(type&&ids.has(type))select.value=type;
      select.onchange();
    }
    search.oninput=()=>populate();populate(current().type);
    const skills=el(sheet,'details','guideParam');el(skills,'summary','','Assistant tools');
    for(const [name,description] of Object.entries(ComposerTools.skills)){
      el(skills,'h3','',name);el(skills,'p','',description);
    }
    button(sheet,'Back to chat',closePanel,'','chat');
  }
  function setup(){
    panel('Model connection');
    const c=connection();
    el(sheet,'p','',c.label);
    el(sheet,'p','','Use a trusted OpenAI-compatible HTTPS endpoint with Chat Completions and tool calling. Use the exact model ID from your host. Image sharing also requires vision support.');
    if(native){
      button(sheet,c.ready?'Change connection':'Connect a model',()=>native.configure(),'tile primary');
      el(sheet,'p','','Android encrypts this connection for this installation. Your API key stays out of conversations and project files.');
      button(sheet,'Copy device public key',()=>toast(native.copyDeviceKey()));
      if(c.ready)button(sheet,'Forget connection',()=>{
        panel('Forget connection?');
        el(sheet,'p','','This removes the saved credentials and device key. Chat history stays on this device.');
        button(sheet,'Forget and disconnect',()=>{native.clear();window.refreshConnection?.();setup();},'tile danger');
        button(sheet,'Cancel',setup);
      },'tile danger');
    }
    button(sheet,'Back to chat',closePanel,'tile','chat');
  }
  window.chatConfigured=()=>{window.refreshConnection?.();if(!$('shade').hidden&&$('heading').textContent==='Model connection')setup();};
  const blank=()=>({id:uuid(),name:'New session',messages:[],usage:{total:0,input:0,output:0,missing:0}});
  function action(parent,label,symbol,fn,cls=''){
    const b=button(parent,'',fn,cls,symbol);
    b.setAttribute('aria-label',label);b.title=label;
    return b;
  }
  // Store the view in artwork coordinates. New frames only replace pixels.
  function viewport(host,picture,reset){
    const pointers=new Map();
    let zoom=1,x=0,y=0,w=0,h=0,lastTap=0,start;
    function layout(){
      const d=state.doc,cw=host.clientWidth,ch=host.clientHeight;
      const fit=Math.min(cw/d.width,ch/d.height);
      w=Math.round(d.width*fit*zoom);h=Math.round(d.height*fit*zoom);
      const bound=(value,size,box)=>Math.sign(value)*Math.min(Math.abs(value),Math.max(0,(size-box)/2));
      x=bound(x,w,cw);y=bound(y,h,ch);
      Object.assign(picture.style,{width:w+'px',height:h+'px',left:Math.round((cw-w)/2+x)+'px',top:Math.round((ch-h)/2+y)+'px'});
      reset.hidden=zoom===1;
      reset.textContent=Math.round(zoom*100)+'%';
    }
    function scale(z,px,py,dx=0,dy=0){
      const box=host.getBoundingClientRect(),next=Math.max(1,Math.min(24,z));
      const ratio=next/zoom;
      x+=(px-box.left-box.width/2-x)*(1-ratio)+dx;
      y+=(py-box.top-box.height/2-y)*(1-ratio)+dy;
      zoom=next;layout();
    }
    const center=()=>{
      const [a,b=a]=pointers.values();
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
    };
    host.onpointerdown=e=>{
      if(pointers.size>=2)return;
      host.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      start=pointers.size===1?center():null;
      if(!start)lastTap=0;
    };
    host.onpointermove=e=>{
      if(!pointers.has(e.pointerId))return;
      const a=center();
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      const b=center();
      if(start&&Math.hypot(b.x-start.x,b.y-start.y)>5)start=null;
      scale(a.d&&b.d?zoom*b.d/a.d:zoom,a.x,a.y,b.x-a.x,b.y-a.y);
    };
    host.onpointerup=e=>{
      if(!pointers.delete(e.pointerId)||!start)return;
      const now=performance.now();
      if(lastTap&&now-lastTap<330){scale(zoom>1?1:2.5,e.clientX,e.clientY);lastTap=0;}
      else lastTap=now;
      start=null;
    };
    host.onpointercancel=host.onlostpointercapture=e=>{if(pointers.delete(e.pointerId))start=null;};
    host.onwheel=e=>{e.preventDefault();scale(zoom*Math.exp(-e.deltaY*.002),e.clientX,e.clientY);};
    reset.onclick=()=>{zoom=1;x=y=0;layout();};
    const observer=new ResizeObserver(layout);
    observer.observe(host);layout();
    return ()=>observer.disconnect();
  }

  // Decode locally, strip metadata, and limit both decoded pixels and request size.
  async function attachment(file){
    if(!file?.size)throw Error('Empty attachment');
    const name=file.name.slice(0,100);
    if(/^image\/(png|jpe?g|webp|gif|bmp|heic|heif)$/i.test(file.type)||/\.(png|jpe?g|webp|gif|bmp|heic|heif)$/i.test(name)){
      if(file.size>24000000)throw Error('Choose an image under 24 MB');
      const source=new Image(),url=URL.createObjectURL(file);
      try{
        source.src=url;await source.decode();
        const w=source.naturalWidth,h=source.naturalHeight;
        if(!w||!h||w*h>64000000)throw Error('Choose an image under 64 megapixels');
        const ratio=Math.min(1,896/Math.max(w,h));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='#1b1d25';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(source,0,0,canvas.width,canvas.height);
        const png=canvas.toDataURL('image/png');
        let image=png.length<=340000?png:canvas.toDataURL('image/jpeg',.86);
        if(image.length>470000)image=canvas.toDataURL('image/jpeg',.65);
        if(image.length>500000)throw Error('Try a smaller image');
        return {name,image};
      }finally{URL.revokeObjectURL(url);}
    }
    if(!/\.(txt|md|csv|json|log)$/i.test(name)&&!['text/plain','text/markdown','text/csv','application/json'].includes(file.type))
      throw Error('Choose an image, TXT, Markdown, CSV or JSON file');
    if(file.size>48000)throw Error('Choose a text file under 48 KB');
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(text.includes('\0')||text.length>16000)throw Error('Use UTF-8 text up to 16,000 characters');
    return {name,text};
  }
  // One local queue per open decision. It never paints the editor tiles,
  // writes project thumbnails, sends frames or touches the main timeline.
  function audition(item,picture,refresh){
    let dirty=false,tick=0,disposed=false,raf=0;
    const total=()=>item.after.frames||24;
    const submit=()=>{
      raf=0;
      if(disposed||!dirty||queue.active)return;
      dirty=false;
      const d=item.viewId&&item.after.nodes.some(n=>n.id===item.viewId)?{...item.after,output:item.viewId}:item.after;
      queue.submit(d,item.frame,d.output,!!tick,{visible:[],profile:Engine.limits,edge:0,solo:false});
    };
    const queue=new PreviewQueue(tiles=>{
      if(disposed)return;
      paint(picture,item.viewId||item.after.output,tiles);
      item.error='';
      if(dirty)submit();
      item.check?.();
    },reason=>{
      item.error='Preview failed · '+reason;
      pause();item.check?.();
    });
    function draw(){
      dirty=true;
      if(!raf)raf=requestAnimationFrame(submit);
      refresh();
    }
    function pause(){clearInterval(tick);tick=0;refresh();}
    function play(){
      if(tick)return pause();
      if((item.loop??item.after.loop)===false&&item.frame===total()-1){item.frame=0;draw();}
      tick=setInterval(()=>{
        if(queue.active||dirty)return;
        if((item.loop??item.after.loop)===false&&item.frame===total()-1)return pause();
        item.frame=(item.frame+1)%total();item.freeFrame=item.frame;draw();
      },1000/(item.after.fps||12)/(item.rate||1));
      refresh();
    }
    const hide=()=>{if(document.hidden)pause();};
    document.addEventListener('visibilitychange',hide);
    return {play,pause,draw,get playing(){return !!tick;},
      seek(frame){pause();item.frame=item.freeFrame=frame;draw();},
      close(){
        disposed=true;clearInterval(tick);cancelAnimationFrame(raf);
        document.removeEventListener('visibilitychange',hide);queue.clear();
      }};
  }

  function tuneCard(host,actions,item,finish){
    const box=el(host,'section','liveTune');
    const title=el(box,'div','liveTitle');
    el(title,'strong','','Live controls');
    const reset=button(title,'Reset',()=>{sync.forEach((f,i)=>f(item.fields[i].value));update();},'');
    el(box,'div','liveQuestion',item.question);
    if(item.changes.length){
      const details=el(box,'details','liveSetup');
      el(details,'summary','',item.changes.length+' staged '+(item.changes.length===1?'change':'changes')+' included');
      for(const c of item.changes){
        const show=v=>v===null?'–':typeof v==='object'?v.type||JSON.stringify(v):v;
        el(details,'div','delta',(c.id?'#'+c.id+' ':'')+c.field+'  '+show(c.before)+' → '+show(c.after));
      }
    }
    const sync=[],read=[],invalid=new Set();
    const error=el(actions,'div','liveError');error.setAttribute('role','alert');
    const row=el(actions,'div','liveActions');
    button(row,'Discard',()=>finish(item,'discard'),'');
    const done=button(row,'Commit',()=>finish(item,'commit'),'liveDone');
    const next=button(row,'Commit & continue',()=>finish(item,'continue'),'primary');
    item.check=()=>{
      const message=invalid.size?'Enter a whole number in the shown range.':item.error;
      error.textContent=message||'';error.hidden=!message;
      done.disabled=next.disabled=!!message;
    };
    function update(){
      item.values=read.map(f=>f());
      reset.disabled=!invalid.size&&item.fields.every((f,i)=>f.value===item.values[i]);
      if(!invalid.size){
        try{
          item.after=ComposerTools.tuneDraft(item.draft,item.fields,item.values);
          item.error='';item.player.draw();
        }catch(err){item.error=err.message;}
      }
      item.check();
    }
    for(const [i,f] of item.fields.entries()){
      const part=el(box,'div','liveParam');
      const head=el(part,'div','liveHead');
      const caption=el(head,'div');
      const name=f.label||f.key;
      el(caption,'strong','',name);
      const where='#'+f.id+' '+f.node+(f.frame===undefined?'':' · F'+f.frame);
      const info=el(caption,'small','',where);
      const aria=name+' · '+where;
      if(f.type==='integer'){
        const number=el(head,'input'),slider=el(part,'input');
        number.type='number';slider.type='range';
        for(const input of [number,slider]){
          input.min=f.min;input.max=f.max;input.step=1;
          input.setAttribute('aria-label',aria);
        }
        info.textContent+=' · '+f.min+'–'+f.max+(f.unit==='value'?'':' '+f.unit);
        const valid=ok=>{
          if(ok)invalid.delete(i);else invalid.add(i);
          number.setAttribute('aria-invalid',String(!ok));
        };
        sync.push(v=>{number.value=slider.value=v;valid(true);});
        slider.oninput=()=>{sync[i](slider.value);update();};
        number.oninput=()=>{
          const ok=number.value!==''&&number.validity.valid;
          valid(ok);if(ok)slider.value=number.value;update();
        };
        read.push(()=>slider.valueAsNumber);
        if(f.hint)el(part,'div','liveHint',f.hint);
      }else if(f.type==='switch'||f.options?.length===2&&f.options.includes('On')&&f.options.includes('Off')){
        const toggle=button(head,'',()=>{sync[i](!readBool());update();},'liveSwitch');
        const readBool=()=>toggle.getAttribute('aria-checked')==='true';
        toggle.setAttribute('role','switch');toggle.setAttribute('aria-label',aria);
        sync.push(v=>{const on=v===true||v==='On';toggle.setAttribute('aria-checked',String(on));toggle.textContent=on?'On':'Off';});
        read.push(()=>f.type==='switch'?readBool():readBool()?'On':'Off');
      }else if(f.type==='choice'&&f.options.length<=3&&f.options.join('').length<=27){
        let value;
        const group=el(part,'div','liveGroup');
        group.setAttribute('role','group');group.setAttribute('aria-label',aria);
        const buttons=f.options.map(v=>button(group,v,()=>{sync[i](v);update();},''));
        sync.push(v=>{value=v;buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(f.options[j]===v)));});
        read.push(()=>value);
      }else if(f.type==='color'){
        const picker=Cards.color(part,f.value,update,aria);
        sync.push(picker.set);read.push(picker.get);
      }else{
        const input=el(head,'select');
        for(const option of f.options)el(input,'option','',option).value=option;
        input.setAttribute('aria-label',aria);
        sync.push(v=>{input.value=v;});
        read.push(()=>input.value);
        input.oninput=update;
      }
      sync[i](item.recommended?.[i]??f.value);
    }
    update();
    return box;
  }

  async function open(){
    if(window.closeChat)return;
    const id=projectId,room=$('chatRoom');
    let closed=false,busy=false,stopped=false,dispose,loading=false,tuning,watching,following=true;
    document.body.classList.add('chatOpen');
    room.hidden=false;
    const edit=$('editProject'),history=$('sessions'),settings=$('chatSettings');
    edit.disabled=history.disabled=settings.disabled=true;
    window.closeChat=()=>{
      if(busy){toast('Stop the assistant before leaving chat');return;}
      closed=true;cancel();dispose?.();
      native?.progress?.('idle',0);window.agentAuto=null;
      $('project').disabled=false;
      tuning?.player.close();
      window.refreshChatPreview=null;window.closeChat=null;window.refreshConnection=null;
      history.onclick=settings.onclick=edit.onclick=null;
      room.hidden=true;room.replaceChildren();document.body.classList.remove('chatOpen');
      if(space==='timeline')syncTimeline?.();
      if(playing||state.solo||Parts.output()!==state.doc.output)draw();
    };
    edit.onclick=()=>{window.closeChat();workspace('canvas');};
    try{
      const [sessions,allowed,options]=await Promise.all([Vault.chats(id),Vault.editAccess(id),Vault.chatSettings(id)]);
      if(closed)return;
      if(!sessions.length)sessions.push(blank());
      let session=sessions[0],c=connection();
      for(const s of sessions){
        const p=s.plan,row=p?.rows[p.index];
        if(row?.status==='working'){row.status='paused';p.open=true;p.interrupted=true;}
      }
      const save=()=>Vault.chats(id,sessions).then(()=>true,()=>{
        toast('Could not save chat history. Check device storage.');return false;
      });
      const root=el(room,'div','chat');
      const stage=el(root,'div','chatStage');
      const art=el(stage,'div','chatArt');
      const picture=el(art,'canvas');picture.setAttribute('aria-label','Local output');
      const reset=button(stage,'',null,'resetZoom');reset.setAttribute('aria-label','Fit preview');
      dispose=viewport(art,picture,reset);
      const transport=el(stage,'div','transport');
      const play=action(transport,'Play preview','play',()=>{
        if(watching&&following){following=false;watching.freeFrame=watching.frame;showView();}
        const v=watching||tuning;
        if(v)v.player.play();else if(playing)stopPlayback();else startPlayback();
      },'playChat');
      const seek=el(transport,'input');
      seek.type='range';seek.min=0;seek.setAttribute('aria-label','Preview frame');
      seek.oninput=()=>{const f=+seek.value;if(watching&&following){following=false;showView();}
        if(watching||tuning)return (watching||tuning).player.seek(f);stopPlayback();state.frame=f;draw(true);refresh();};
      const pos=el(transport,'small');
      const once=action(transport,'Loop playback and GIF','loop',()=>{
        stopPlayback();
        const v=watching||tuning;
        if(v){v.loop=(v.loop??v.after.loop)===false;refresh();return;}
        const before=state.snapshot();
        state.doc.loop=state.doc.loop===false;state.commit(before);
        rebuild();refresh();autosave();refreshUndo();
      },'modeChat');
      const refresh=()=>{
        const view=watching||tuning;
        const d=view?.after||state.doc,total=d.frames||24,frame=view?.frame??state.frame;
        if(!view)paint(picture,d.output);
        seek.max=total-1;seek.value=frame;
        const pct=100*frame/Math.max(1,total-1);
        seek.style.setProperty('--progress',pct+'%');
        pos.textContent=(frame+1)+' / '+total;
        pos.title=(d.fps||12)+' fps';
        const running=view?view.player.playing:playing;
        const label=running?'Pause preview':'Play preview';
        if(play.title!==label){
          play.replaceChildren(icon(running?'pause':'play'));
          play.title=label;play.setAttribute('aria-label',label);
        }
        once.setAttribute('aria-pressed',String((view?.loop??d.loop)!==false));
      };
      window.refreshChatPreview=refresh;refresh();
      if(playing||state.solo||Parts.output()!==state.doc.output||runner.stats?.reduced)draw();
      const planBox=el(root,'div','planHost');
      const follow=button(stage,'Follow AI',()=>{
        following=!following;
        if(watching){watching.player.pause();showView();}
      },'followMode');
      const speed=button(transport,'1×',()=>{
        const v=watching||tuning;if(!v)return;
        v.rate=({1:1.5,1.5:2,2:0.5,0.5:1})[v.rate||1];
        speed.textContent=v.rate+'×';
        if(v.player.playing){v.player.pause();v.player.play();}
      },'rate');
      speed.setAttribute('aria-label','Preview speed');
      const vision=el(stage,'small','visionLabel');
      follow.hidden=speed.hidden=vision.hidden=true;
      function showView(){
        const w=watching;if(!w)return;
        const d=w.after;
        const node=d.nodes.find(n=>n.id===w.target);
        w.viewId=following&&node?node.id:d.output;
        follow.textContent=following?'Follow AI':'Free view';
        follow.setAttribute('aria-pressed',String(following));
        vision.textContent=following&&node?'#'+node.id+' '+(node.label||Engine.types[node.type].title):'Output';
        w.frame=Math.min(following?w.aiFrame:w.freeFrame,(d.frames||24)-1);
        w.player.draw();
      }
      function capture(doc,frame){
        if(!watching)return;
        observeView({doc,frame,node:doc.output});
        if(following){
          stage.classList.remove('capture');void stage.offsetWidth;stage.classList.add('capture');
          vision.textContent='Captured · F'+frame;
        }
      }
      function observeView({doc,frame,node}){
        if(!watching)return;
        watching.after=doc;
        if(frame!==undefined)watching.aiFrame=frame;
        if(node)watching.target=node;
        if(following){watching.player.pause();showView();}
        else watching.player.draw();
      }

      const log=el(root,'div','messages');log.setAttribute('role','log');
      const footer=el(root,'div','chatFooter');
      const status=el(footer,'small','tokens');status.setAttribute('role','status');
      const tray=el(footer,'div','files');
      const compose=el(footer,'div','compose');
      let comparison,review;
      const actions=el(footer,'div','liveFooter');
      actions.hidden=true;
      const attachments=[];
      const attach=action(compose,'Attach a file or photo','attach',attachmentMenu,'attach');
      const prompt=el(compose,'textarea');prompt.rows=1;prompt.maxLength=4000;
      prompt.setAttribute('aria-label','Message');
      prompt.oninput=()=>{
        prompt.style.height='auto';prompt.style.height=Math.min(prompt.scrollHeight,104)+'px';
      };
      const send=action(compose,'Send','send',run,'sendChat');
      const prefs={plan:options.plan!==false,auto:options.auto===true,preview:options.preview===true,frames:options.frames===true,reference:options.reference||'',editable:allowed};
      function badge(){
        const shared=[prefs.preview?'Preview':'',prefs.frames?'Drafts':'',prefs.reference?'Reference':''].filter(Boolean);
        settings.classList.toggle('sharing',!!shared.length);
        settings.title='Chat settings'+(shared.length?' · '+shared.join(', '):'');
        if(!busy)status.textContent=shared.length?'Sharing on send · '+shared.join(' · '):'';
      }
      function settingsMenu(){
        panel('Chat settings');
        button(sheet,c.ready?c.label:'Set up connection',setup,'chatItem','tune');
        el(sheet,'h3','','This project');
        function toggle(title,desc,value,change){
          const row=el(sheet,'label','preference');
          const body=el(row,'span');
          el(body,'strong','',title);el(body,'small','',desc);
          const input=el(row,'input');input.type='checkbox';input.checked=value;
          input.setAttribute('aria-label',title);input.onchange=()=>change(input.checked);
        }
        async function persist(key,value){
          const old=prefs[key];prefs[key]=value;badge();
          try{
            if(key==='editable')await Vault.editAccess(id,value);
            else await Vault.chatSettings(id,{plan:prefs.plan,auto:prefs.auto,preview:prefs.preview,frames:prefs.frames,reference:prefs.reference});
          }catch{
            prefs[key]=old;badge();
            if(!closed&&!$('shade').hidden&&$('heading').textContent==='Chat settings')settingsMenu();
            toast('Could not save preference');
          }
        }
        toggle('Allow edits','Commit requested changes with one-step undo.',prefs.editable,v=>persist('editable',v));
        toggle('Plan before edits','Review and change the steps before starting.',prefs.plan,v=>persist('plan',v));
        toggle('Auto-proceed while away','Use recommended answers after a minute away with an unopened notification. Never starts a plan.',prefs.auto,v=>{
          if(v)native?.notifications?.();persist('auto',v);
        });
        toggle('Preview','Include the current output with each message.',prefs.preview,v=>persist('preview',v));
        toggle('Share draft frames','Let the model see requested frames and node images. Long sequences use a grid.',prefs.frames,v=>persist('frames',v));
        el(sheet,'h3','','Reference project');
        const ref=el(sheet,'select','refSelect');ref.setAttribute('aria-label','Reference project');
        el(ref,'option','','No reference').value='';
        ref.onchange=()=>persist('reference',ref.value);
        Vault.list().then(items=>{
          for(const v of items)if(!v.kind&&v.id!==id)el(ref,'option','',v.name+' · '+v.dimensions).value=v.id;
          ref.value=prefs.reference;
        }).catch(()=>toast('Unable to load projects'));
        el(sheet,'p','','The model can inspect this project and your selected reference graph. These choices stay on across sessions until changed. Attached files are shared once.');
        el(sheet,'h3','','Startup');
        toggle('Open chat on launch','When a model is connected.',wantsChat(),v=>{
          try{localStorage.setItem('composer.chatFirst',v?'on':'off');}catch{toast('Could not save preference');}
        });
      }
      settings.onclick=settingsMenu;
      function switchTo(s){
        if(session===s){closePanel();return;}
        comparison=review=null;session=s;sessions.splice(sessions.indexOf(s),1);sessions.unshift(s);
        attachments.length=0;drawFiles();render();save();closePanel();
      }
      history.onclick=()=>{
        panel('Chat sessions');
        const bar=el(sheet,'div','sessionBar');
        button(bar,'New session',()=>{
          if(!session.messages.length){closePanel();return;}
          const s=blank();sessions.push(s);switchTo(s);
        },'primary','plus');
        button(bar,'Guide',help,'','book');
        for(const s of sessions){
          const row=el(sheet,'div','sessionItem'+(s===session?' current':''));
          const select=button(row,'',()=>switchTo(s),'sessionName');
          el(select,'strong','',s.name);
          el(select,'small','',s.messages.length+' messages · '+s.usage.total+' tokens');
          action(row,'Delete '+s.name,'trash',()=>{
            panel('Delete session?');
            el(sheet,'p','',s.name+' · Project edits will be kept.');
            button(sheet,'Delete session',()=>{
              sessions.splice(sessions.indexOf(s),1);
              if(!sessions.length)sessions.push(blank());
              if(s===session)switchTo(sessions[0]);else{save();history.onclick();}
            },'tile danger','trash');
            button(sheet,'Cancel',history.onclick);
          });
        }
        const u=session.usage;
        el(sheet,'p','',u.input+' input · '+u.output+' output tokens'+(u.missing?' · '+u.missing+' unreported':''));
      };
      function drawFiles(){
        tray.replaceChildren();
        for(const a of attachments){
          const entry=el(tray,'div','fileChip');
          if(a.image){const img=el(entry,'img');img.src=a.image;img.alt='';}
          else entry.append(icon('file'));
          el(entry,'span','',a.name);
          action(entry,'Remove '+a.name,'close',()=>{
            if(!busy){attachments.splice(attachments.indexOf(a),1);drawFiles();}
          });
        }
        attach.disabled=busy||loading||attachments.length>=3;
      }
      function attachmentMenu(){
        panel('Add context');
        function choice(label,symbol,accept,camera=false){
          const input=el(root,'input');input.type='file';input.hidden=true;input.accept=accept;
          if(camera)input.setAttribute('capture','environment');
          input.onchange=async()=>{
            const file=input.files[0];input.remove();if(!file||closed)return;
            loading=true;lock(false);
            try{
              const a=await attachment(file);
              if(!closed)attachments.push(a);
            }catch(e){toast('Cannot attach. '+e.message);}
            finally{loading=false;if(!closed){lock(false);drawFiles();}}
          };
          input.oncancel=()=>input.remove();
          button(sheet,label,()=>{closePanel();input.click();},'chatItem',symbol);
        }
        root.querySelectorAll('input[type=file]').forEach(e=>e.remove());
        choice('Choose image','photo','image/*');
        choice('Take photo','camera','image/*',true);
        choice('Choose file','file','.txt,.md,.csv,.json,.log,text/plain,application/json');
        el(sheet,'p','', 'Attach up to three images or text files. Only this message includes their contents. Images are resized for the model.');
      }
      function update(tool){
        status.textContent=tool?tool.replaceAll('_',' ')+'…':'';
        if(!tool)badge();
      }
      function activityView(lines,live=false){
        const details=el(log,'details','activity');details.open=live;
        const title=el(details,'summary');
        const rows=el(details,'div','activityLines');
        function line({text,kind}){
          el(rows,'div',kind==='hint'?'hint':'',text);
          title.textContent=(live?'Working':'Activity')+' · '+rows.childElementCount+' steps';
          if(live&&details.open){rows.scrollTop=rows.scrollHeight;log.scrollTop=log.scrollHeight;}
        }
        for(const entry of lines)line(entry);
        return line;
      }
      function showPlan(){
        planBox.replaceChildren();
        const p=session.plan;
        planBox.hidden=!p;
        if(!p)return;
        const current=p.rows[p.index],draft=!p.approved;
        const mark=(host,s)=>{
          const m=el(host,'span','stepMark '+s,({done:'✓',input:'!',failed:'×',paused:'Ⅱ'})[s]||'');
          m.setAttribute('aria-label',s);
        };
        const details=el(planBox,'details','plan');details.open=p.open;
        details.ontoggle=()=>{if(details.isConnected)p.open=details.open;};
        const head=el(details,'summary');
        mark(head,current?.status||'done');
        el(head,'strong','',draft?'Review plan':current?.title||'Plan complete');
        el(head,'small','',p.index+' / '+p.rows.length);
        const body=el(details,'div','planList');
        if(p.summary&&draft)el(body,'div','planSummary',p.summary);
        p.rows.forEach((s,i)=>{
          const row=el(body,'div','planRow'+(s===current?' current':''));
          mark(row,s.status);
          const title=el(row,'span','',s.title);
          if(s.note)el(title,'small','stepNote','No edit · '+s.note);
          if(s.before&&!busy&&!tuning)
            button(row,'Restore',()=>confirmRestore(s.before,p,i,s.offset),'restore');
        });
        const bar=el(body,'div','planActions');
        if(!busy&&!tuning){
          if(draft||current)button(bar,'Edit plan',()=>editPlan(p),'');
          if(draft)button(bar,'Start',()=>{p.approved=true;p.open=false;runStep(p);},'primary');
          else if(current?.status==='failed')button(bar,'Solve',()=>{
            const m=session.messages.findLast(m=>m.plan===p&&m.index===p.index&&m.failed);
            if(prompt.value.trim()||attachments.length)return toast('Keep or clear the current draft first');
            runStep(p,null,failureInfo(m));
          },'primary');
          else if(current?.status==='paused')button(bar,p.interrupted?'Continue':'Run step',()=>runStep(p),'primary');
          if(current?.status==='input'){
            const m=session.messages.findLast(m=>m.decision?.plan===p&&m.decision.index===p.index);
            if(m)button(bar,'Review input',()=>replay(m),'primary');
          }
        }
        if(p.open&&!draft)requestAnimationFrame(()=>{const r=body.querySelector('.current');if(r)body.scrollTop=Math.max(0,r.offsetTop-50);});
      }
      function editPlan(p){
        if(busy||p!==session.plan)return;
        panel('Edit plan');
        el(sheet,'p','','One step per line. Edit, reorder or remove the remaining steps before starting.');
        const area=el(sheet,'textarea','planText');area.rows=8;
        area.value=p.rows.slice(p.index).map(r=>r.title).join('\n');
        area.setAttribute('aria-label','Remaining steps');
        button(sheet,'Save plan',()=>{
          try{
            const rows=Work.proposal({steps:area.value.split('\n').map(v=>v.trim()).filter(Boolean)},p.goal).rows;
            if(rows.length+p.index>12)throw Error('Use up to 12 steps in total');
            p.rows.splice(p.index,Infinity,...rows);
            p.summary='';p.approved=false;p.open=true;closePanel();showPlan();save();
          }catch(e){toast(e.message);}
        },'primary');
        button(sheet,'Set plan aside',()=>{session.plan=null;closePanel();save();render();},'tile');
      }
      async function runStep(p,answer,recovery){
        if(p!==session.plan||busy||closed||tuning||projectId!==id)return;
        if(!prefs.editable){p.approved=false;p.open=true;showPlan();return toast('Enable Allow edits first');}
        const row=p.rows[p.index];
        if(!row)return;
        p.interrupted=false;
        const label='Step '+(p.index+1)+' · '+row.title;
        prompt.value=answer?answer+'\n'+label:label;
        await run(null,p,recovery);
      }
      function replay(m){
        const d=m.decision;
        confirmRestore(d.before,d.plan,d.index,m.tid,m);
      }
      function confirmRestore(doc,p,index,offset,message){
        if(busy||closed||tuning||!prefs.editable)return toast('Enable edits and finish the active decision first');
        panel(message?'Revisit this decision?':'Restore this checkpoint?');
        el(sheet,'p','','This replaces the current graph and removes later chat steps from this branch. The editor can undo the graph restore.');
        button(sheet,'Restore here',async()=>{
          if(busy||closed||projectId!==id)return;
          const at=session.messages.findIndex(m=>m.tid===offset);
          if(at<0)return toast('Checkpoint no longer available');
          closePanel();lock(true);stopPlayback();
          try{
            const restored=Work.restore(doc);
            state.commitAssistant(restored,uuid());
            Parts.reset();rebuild();refresh();
            if(!await autosave())throw Error('Restore not saved. Check storage.');
            if(closed)return;
            session.plan=p||null;
            if(p){
              if(message){
                for(const r of p.rows.slice(index+1)){r.status='pending';delete r.before;delete r.offset;delete r.answer;}
                p.index=index;p.rows[index].status='input';delete p.rows[index].answer;p.open=false;
              }else Work.rewind(p,index);
            }
            session.messages.splice(at+(message?2:0));
            comparison=review=null;
            if(message){
              delete message.receipt;delete message.actions;
              message.content='Decision reopened · awaiting input';
              openInput(message,false);
            }else if(!p)session.messages.push({role:'assistant',content:'Restored an earlier edit.'});
            await save();
          }catch(e){toast(e.message);}
          finally{if(!closed){render();lock(false);}}
        },'primary');
        button(sheet,'Cancel',closePanel);
      }
      function openInput(m,notify){
        const d=m.decision,form=d.form;
        const draft=Work.restore(form.draft);
        tuning={...form,draft,after:draft,message:m,before:state.doc,checkpoint:state.snapshot(),transaction:uuid(),
          intent:d.intent,frame:d.frame,plan:d.plan,token:++serial};
        tuning.player=audition(tuning,picture,refresh);
        if(notify)native?.progress?.('input',prefs.auto&&(form.choice||form.recommended)?tuning.token:0);
      }
      function manual(){
        if(tuning&&!tuning.manual){tuning.manual=true;native?.progress?.('input',0);}
      }
      window.agentAuto=token=>{
        if(!tuning||tuning.token!==token||tuning.manual||!prefs.auto||busy||!native?.canChoose?.(token))return;
        if(!tuning.choice&&!tuning.recommended)return;
        tuning.automatic=true;
        finishTune(tuning,'continue');
      };
      function showHistory(node,m){
        if(m.decision&&tuning?.message!==m){
          button(node,'Revisit decision',()=>replay(m),'restore checkpoint');
        }
        if(m.actions?.length){
          const list=el(node,'details','actionLog checkpoint');
          el(list,'summary','',m.actions.length+' saved '+(m.actions.length===1?'action':'actions'));
          m.actions.forEach((a,i)=>{
            button(list,'Undo to before '+(i+1)+' · '+a.label,()=>confirmRestore(a.before,m.plan,m.index,m.tid),'restore');
          });
        }
        if(m.proposed&&m.proposed!==session.plan&&!tuning){
          button(node,'View earlier plan',()=>{if(!busy){session.plan=m.proposed;session.plan.open=true;showPlan();}},'restore checkpoint');
        }
      }

      function reviewStep(host,m){
        const item=review;
        const box=el(host,'div','stepReview');
        for(const d of item.changes.slice(0,12)){
          const value=v=>typeof v==='object'?v?.type||JSON.stringify(v):v;
          el(box,'small','',(d.id?'#'+d.id+' ':'')+d.field+' · '+String(value(d.before)??'–').slice(0,70)+' → '+String(value(d.after)??'–').slice(0,70));
        }
        if(item.changes.length>12)el(box,'small','',String(item.changes.length-12)+' more changes');
        compareFrames(box,item);
        const bar=el(box,'div','compareBar');
        button(bar,'Apply step',async()=>{
          if(busy||closed||review!==item||projectId!==id)return;
          if(!prefs.editable)return toast('Enable Allow edits first');
          if(state.doc!==item.before||state.difference(item.checkpoint,state.snapshot()))return toast('Project changed. Request a new step.');
          lock(true);
          try{
            stopPlayback();
            if(item.after.parts)Parts.describe(item.after);
            if(!state.commitAssistant(item.after,item.transaction))throw Error('No effective changes');
            review=null;comparison={...item,review:false};
            m.content='Applied reviewed step · '+item.count+' operations';
            m.receipt={id:item.transaction,changes:item.changes,status:'Committed in memory',intent:item.intent};
            Parts.reset();rebuild();refresh();
            m.receipt.status=await autosave()?'Saved on device':'Committed · Not saved';
          }catch(err){toast(err.message);}
          finally{if(!closed){save();render();lock(false);}}
        },'primary');
        button(bar,'Discard',()=>{if(!busy){review=null;m.content='Discarded step. No edits applied.';save();render();}},'');
      }
      async function finishTune(item,mode){
        if(closed||busy||item!==tuning||projectId!==id)return;
        const m=item.message,p=item.plan;
        let resume=false,confirmed='';
        if(item.automatic&&(!native?.canChoose?.(item.token)||item.manual)){item.automatic=false;return;}
        lock(true);
        try{
          if(mode==='discard'){
            m.content='Discarded live controls. No changes applied.';
            if(p){p.rows[p.index].status='paused';p.open=true;}
          }else{
            if(!prefs.editable||!(await Vault.editAccess(id)))throw Error('Enable Allow edits before tuning.');
            if(closed||projectId!==id||tuning!==item)return;
            if(state.doc!==item.before||state.difference(item.checkpoint,state.snapshot()))
              throw Error('Project changed. Discard these controls and request a new set.');
            if(item.automatic&&!native?.canChoose?.(item.token)){item.automatic=false;return;}
            if(item.error)throw Error(item.error);
            const after=item.choice?Engine.validate(item.after):ComposerTools.tuneDraft(item.draft,item.fields,item.values);
            const changes=ComposerTools.changes(item.before,after);
            const picked=item.answer||item.fields.map((f,i)=>'#'+f.id+' '+f.key+
              (f.frame===undefined?'':' @ '+f.frame)+' = '+item.values[i]).join(' · ');
            if(changes.length){
              if(after.parts)Parts.describe(after);
              if(!state.commitAssistant(after,item.transaction))throw Error('No effective changes');
              comparison={transaction:item.transaction,before:item.before,after,frame:item.frame};
              m.receipt={id:item.transaction,changes,status:'Committed in memory',intent:item.intent};
              state.frame=item.frame;
            }
            confirmed=picked;
            m.content=(item.automatic?'Auto-selected · ':changes.length?'Committed choices · ':'Selected · ')+picked;
            if(p){
              const row=p.rows[p.index];row.answer=picked;row.status='paused';p.open=true;
            }
            if(changes.length){
              m.actions=[...m.decision.staged,{label:'Your selection',before:item.draft}];
              if(!ComposerTools.changes(item.draft,after).length)m.actions.pop();
            }
            resume=mode==='continue';
          }
          item.player.close();tuning=null;
          if(mode==='discard')native?.progress?.('idle',0);
          if(m.receipt){
            Parts.reset();rebuild();refresh();
            m.receipt.status=await autosave()?'Saved on device':'Committed · Not saved';
            if(m.receipt.status!=='Saved on device')resume=false;
          }else refresh();
          if(!await save())resume=false;
        }catch(err){toast(err.message);resume=false;}
        finally{
          if(!closed){
            if(!tuning)render();
            lock(false);
          }
        }
        if(!tuning&&!resume)native?.progress?.('idle',0);
        if(resume&&!closed&&projectId===id){
          if(p)return runStep(p,confirmed);
          prompt.value=confirmed+'\nContinue with my confirmed settings. Keep those values. Take the next requested step, offer new live controls if another decision matters, or finish if the goal is met.';
          await run();
        }
      }

      function bubble(text,cls,receipt){
        const node=el(log,'div','bubble '+cls,text);
        if(receipt){
          if(receipt.id&&receipt.id===comparison?.transaction)compareFrames(node,comparison);
          const detail=el(node,'details','receipt');
          const head=el(detail,'summary','',receipt.status);
          if(receipt.id){
            head.textContent+=' · '+receipt.id.slice(0,8);
            el(detail,'small','','Transaction '+receipt.id+' · frames start at 0');
            if(receipt.intent)el(detail,'small','','Request · '+receipt.intent);
            for(const change of receipt.changes){
              const show=v=>v===null?'–':typeof v!=='object'?String(v):'frame' in v?v.value+' ('+v.interpolation+')':JSON.stringify(v);
              el(detail,'div','delta',(change.id?'#'+change.id+' ':'')+change.field+'  '+show(change.before)+' → '+show(change.after));
            }
            if(!receipt.undo){
              const undo=button(node,'Undo edit',()=>undoReceipt(receipt.id),'undoChat');
              undo.dataset.transaction=receipt.id;
            }
          }else{head.className='noEdit';detail.replaceWith(head);}
        }
        log.scrollTop=log.scrollHeight;
        return node;
      }
      function refreshUndo(){
        for(const b of log.querySelectorAll('.undoChat'))b.hidden=busy||!!tuning||state.undoable!==b.dataset.transaction;
      }
      async function undoReceipt(transaction){
        if(tuning||busy||closed||projectId!==id)return;
        stopPlayback();lock(true);
        try{
          state.undoAssistant(transaction);
          const origin=session.messages.findLast(m=>m.receipt?.id===transaction);
          if(origin?.plan?.rows[origin.index]?.before&&origin.plan===session.plan)Work.rewind(origin.plan,origin.index);
          Parts.reset();rebuild();refresh();
          const saved=await autosave();
          session.messages.push({role:'assistant',content:'Undid '+transaction.slice(0,8)+(saved?' · Saved on device':' · Unsaved')});
          save();if(!closed)render();
        }catch(err){toast(err.message);}finally{if(!closed)lock(false);}
      }
      function render(){
        log.replaceChildren();
        showPlan();
        compose.hidden=!c.ready||!!tuning;
        root.classList.toggle('tuning',!!tuning);
        actions.replaceChildren();actions.hidden=!tuning;status.hidden=!!tuning;
        prompt.placeholder='Describe an effect…';
        if(!session.messages.length){
          const welcome=el(log,'div','welcome');
          el(welcome,'h2','',c.ready?'What would you like to create?':'Connect a model');
          if(c.ready){
            for(const [name,text,symbol] of [
              ['Tune','Give me live controls for the selected node so I can choose the look before committing.','tune'],
              ['Animate','Animate the selected node with a smooth transition.','time'],
              ['Find examples','Find examples for this effect.','book'],
              ['Explain','Explain my graph.','graph']]){
              button(welcome,name,()=>{prompt.value=text;prompt.oninput();prompt.focus();},'suggestion',symbol);
            }
          }else{
            el(welcome,'p','','Use a vision-capable model to work from photos and edit your project in chat.');
            button(welcome,'Set up connection',setup,'primary','tune');
            button(welcome,'Guide',help,'','book');
          }
        }
        for(const [i,m] of session.messages.entries()){
          if(m.steps?.length)activityView(m.steps);
          if(tuning?.message===m){
            const item=tuning,box=item.choice?Cards.decision(log,actions,item,finishTune,manual):tuneCard(log,actions,item,finishTune);
            box.addEventListener('input',manual,{once:true});
            box.addEventListener('pointerdown',manual,{once:true});
            requestAnimationFrame(()=>{if(tuning===item)log.scrollTop+=box.getBoundingClientRect().top-log.getBoundingClientRect().top-6;});
            continue;
          }
          const node=bubble(m.content,m.failed?'error':m.role,m.receipt);
          showHistory(node,m);
          if(m===session.messages.at(-1)&&m.interrupted&&!session.plan?.interrupted)
            button(node,'Continue',()=>{if(!busy){prompt.value=m.interrupted;run();}},'primary checkpoint');
          if(review?.message===m)reviewStep(node,m);
          if(m.failed&&!m.plan&&!m.interrupted&&session.messages[i-1]?.role==='user'){
            const request=session.messages[i-1];
            button(node,'Solve',()=>{
              if(busy||loading)return;
              if(prompt.value.trim())return toast('Clear the current draft first');
              if(session.plan?.approved&&session.plan.index<session.plan.rows.length)return toast('Finish or solve the active plan first');
              if(request.attached&&!attachments.length)return toast('Reattach the reference, then tap Solve');
              if(!request.attached&&attachments.length)return toast('Clear current attachments first');
              prompt.value=request.content.slice(0,request.promptLength);
              prompt.oninput();
              run(null,null,failureInfo(m));
            },'reuseRequest');
          }
        }
        log.scrollTop=log.scrollHeight;
        if(!c.ready&&session.messages.length)button(log,'Set up connection',setup,'primary','tune');
        refreshUndo();prompt.value='';prompt.oninput();update();
      }
      window.refreshConnection=()=>{c=connection();render();};
      function lock(value){
        busy=value;
        for(const control of [history,settings,prompt,edit,$('project')])control.disabled=value||loading;
        for(const control of [once,seek,play])control.disabled=loading||value&&!watching;
        follow.hidden=vision.hidden=!watching;speed.hidden=!watching&&!tuning;
        speed.textContent=((watching||tuning)?.rate||1)+'×';
        root.classList.toggle('running',value);
        if(!value)showPlan();
        if(tuning)history.disabled=settings.disabled=true;
        actions.inert=log.inert=value&&!!tuning;
        send.disabled=loading;
        send.replaceChildren(icon(value?'stop':'send'));
        send.title=value?'Stop':'Send';send.setAttribute('aria-label',send.title);
        drawFiles();refreshUndo();badge();
      }
      function failureInfo(m){
        return {reason:m?.content?.slice(0,600)||'Previous step failed',status:m?.receipt?.status,...m?.failure};
      }
      async function run(event,p=null,recovery){
        if(tuning)return;
        if(busy){stopped=true;cancel();return;}
        if(!p&&session.plan?.approved&&session.plan.index<session.plan.rows.length){
          const plan=session.plan;
          if(plan.rows[plan.index].status==='input')return toast('Review the pending input first');
          if(prompt.value.trim())p=plan;
        }
        if(!c.ready){setup();return;}
        const text=prompt.value.trim()||(attachments.length?'Describe the attached reference.':'');
        const display=[text,...attachments.map(a=>'↳ '+a.name)].join('\n');
        if(!text){prompt.focus();return;}
        if(review)return toast('Apply or discard the pending step first');
        abortPreview?.();
        const wasPlaying=!!playing;
        stopPlayback();
        const original=state.doc,transaction=uuid(),checkpoint=state.snapshot();
        const planning=!p&&prefs.editable&&prefs.plan;
        if(p&&!prefs.editable)return toast('Enable Allow edits to run the plan');
        const task=p?Work.begin(p,original,transaction):null;
        if(p)task.inspectOnly=/^(check|review|verify|inspect|test|compare|analy[zs]e|preview)\b/i.test(task.title);
        const staged=[];
        let last=Work.snapshot(original),advance=false;
        function observe(v){
          guard();
          if(v.write){
            const diff=ComposerTools.changes(last,v.doc);
            if(diff.length){
              staged.push({before:last,label:diff.slice(0,3).map(c=>(c.id?'#'+c.id+' ':'')+c.field).join(', ')});
              last=Work.snapshot(v.doc,last);
              if(!v.node)v.node=diff.at(-1).id;
            }
          }
          observeView(v);
        }
        const active=()=>!closed&&!stopped&&projectId===id&&state.doc===original;
        const guard=()=>{if(!active())throw Error('Stopped or project changed');};
        // Persist the request before starting network or preview work. Store a
        // fallback for interruption, but do not send this turn as its own history.
        const prior=session.messages.slice();
        const files=attachments.splice(0);
        const requestMessage={tid:transaction,role:'user',content:display,promptLength:text.length,attached:!!files.length};
        const outcome={tid:transaction,plan:p,index:p?.index,role:'assistant',failed:true,content:'Response interrupted. Check the project before retrying.'};
        if(!prior.length)session.name=text.slice(0,40);
        session.messages.push(requestMessage,outcome);
        if(!session.plan&&session.messages.length>120){
          const first=session.messages.findIndex(m=>m.role==='user');
          session.messages=[...session.messages.slice(first,first+2),...session.messages.slice(-118)];
        }
        watching={draft:original,after:original,frame:state.frame,freeFrame:state.frame,aiFrame:state.frame,rate:1};
        watching.player=audition(watching,picture,refresh);showView();
        if(wasPlaying&&!following)watching.player.play();
        native?.progress?.('working',0);
        stopped=false;lock(true);showPlan();
        prompt.value='';prompt.oninput();
        if(!prior.length)log.replaceChildren();
        bubble(display,'user');update('Checking request');
        const lines=outcome.steps=[],append=activityView(lines,true);
        function activity(text,kind){
          if(closed||lines.length>=48)return;
          const entry={text,kind};
          lines.push(entry);append(entry);
        }
        activity('Opened '+original.title+' · frame '+state.frame);
        try{
          const persisted=await save();guard();
          if(p&&!persisted)throw Error('Cannot save the checkpoint. Free some device storage.');
          let image;
          if(prefs.preview){
            if(runner.active)await new Promise(resolve=>{
              const deadline=performance.now()+8000;
              const check=()=>!active()||!runner.active||performance.now()>deadline?resolve():setTimeout(check,40);
              check();
            });
            guard();image=outputImage();capture(original,state.frame);
          }
          const ref=prefs.reference;
          if(ref&&!(await Vault.list()).some(v=>v.id===ref)){
            prefs.reference='';await Vault.chatSettings(id,{plan:prefs.plan,auto:prefs.auto,preview:prefs.preview,frames:prefs.frames,reference:''});
            throw Error('Reference was removed. Review Chat settings and retry.');
          }
          const shared=ref?await Vault.unpack(ref,await Vault.read(ref)):null;
          guard();
          const result=await ComposerTools.turn({doc:original,selected:state.selected,frame:state.frame,
            planning,step:p?Work.brief(p):undefined,observe,measure,fitImages,recovery,
            reportFailure:failure=>{outcome.failure=failure;},
            renderStrip:prefs.frames?async(doc,frames)=>{guard();return frameGrid(doc,frames,(d,f)=>{guard();capture(d,f);});}:null,
            editable:prefs.editable,reference:shared,image,attachments:files,prompt:text,history:prior,
            usage:session.usage,examples:Archive.browse,transaction,undoable:state.undoable,
            renderFrame:prefs.frames?async(doc,f)=>{guard();const img=await draftImage(doc,f);guard();capture(doc,f);return img;}:null,
            send:body=>{guard();return request(body);},activity,update:tool=>update(tool||'Working')});
          guard();
          if(state.difference(checkpoint,state.snapshot()))throw Error('The project changed during this turn');
          const receipt={status:prefs.editable?'No edits applied':'Read-only · No edits applied'};
          let answer=result.answer;
          if(result.tuning){
            const t=result.tuning;
            if(p){task.status='input';p.open=false;}
            outcome.decision={before:Work.snapshot(original),plan:p,index:p?.index,form:{...t,draft:last},staged,
              intent:text.slice(0,180),frame:Math.min(t.fields.find(f=>f.frame!==undefined)?.frame??state.frame,(t.draft.frames||24)-1)};
            openInput(outcome,true);
            if(wasPlaying)tuning.player.play();
            activity('Waiting for your settings · local preview');
            // Persist only an accurate fallback if the session is closed mid-decision.
            Object.assign(outcome,{content:'Waiting for a decision · '+t.question,failed:false});
            return;
          }
          if(result.plan){session.plan=result.plan;outcome.proposed=result.plan;}
          if(result.review){
            review={message:outcome,transaction,checkpoint,before:original,after:result.review.draft,frame:state.frame,
              changes:result.review.changes,count:result.review.count,review:true,intent:text.slice(0,180)};
            activity('Paused for review · no changes committed');
          }
          if(result.count||result.undo){
            if(result.undo)state.undoAssistant(result.undo);
            else{
              if(result.draft.parts)Parts.describe(result.draft);
              if(!state.commitAssistant(result.draft,transaction))throw Error('No effective change');
            }
            comparison={transaction,before:original,after:state.doc,frame:state.frame};
            outcome.actions=staged;
            receipt.id=transaction;receipt.undo=result.undo;receipt.intent=text.slice(0,180);
            receipt.changes=ComposerTools.changes(original,state.doc);
            const changed=new Set(receipt.changes.filter(x=>x.id).map(x=>'#'+x.id));
            answer=result.undo?'Undid '+result.undo.slice(0,8):'Applied '+result.count+' operations'+
              (changed.size?' to '+[...changed].join(', '):'')+'.';
            answer+=' '+(state.doc.frames||24)+' frames · '+(state.doc.fps||12)+' fps · '+(state.doc.loop===false?'Play once':'Loop');
            receipt.status='Committed in memory';
            send.disabled=true;
            try{
              Object.assign(outcome,{content:answer,receipt,failed:false});
              save();
              Parts.reset();rebuild();refresh();
              receipt.status=await autosave()?'Saved on device':'Committed · Not saved';
            }catch{receipt.status='Committed · Check save status';}
          }
          // The app owns the receipt. Keep the model's remaining-work notes
          // separately so a subsequent turn can continue the requested plan.
          if(receipt.id&&!receipt.undo&&result.answer&&!/^(?:done|applied|updated)[.!]?$/i.test(result.answer)){
            answer+='\n\nModel notes\n'+result.answer;
          }
          if(p){
            if(result.noOp){
              receipt.status='Completed without edits';
              task.note=result.answer;
            }
            advance=Work.finish(p,result.success===true&&(!receipt.id||receipt.status==='Saved on device'));
            if(task.status==='failed'){p.open=true;activity('Step stopped · check the result','hint');}
          }
          if(receipt.id)activity(receipt.status+' · '+receipt.changes.length+' changes');
          Object.assign(outcome,{content:answer,receipt,failed:task?.status==='failed'});
          if(!outcome.failed)delete outcome.failure;
        }catch(err){
          if(p){task.status=stopped?'paused':'failed';p.interrupted=stopped;p.open=true;}
          else if(stopped)outcome.interrupted=text;
          outcome.content='No edits applied. '+(stopped?'Stopped':err.message);
        }finally{
          // Closing chat cancels pending work. Never overwrite a newly opened
          // session with an old async callback.
          if(!closed){
            watching?.player.close();watching=null;
            if(advance){
              const recorded=await save();
              if(!recorded||stopped){
                advance=false;p.open=true;p.interrupted=stopped;
                p.rows[p.index].status='paused';
              }
            }
            if(!tuning&&!advance)native?.progress?.('idle',0);
            render();lock(false);update();refresh();
            if(advance&&!stopped&&p===session.plan&&!closed)await runStep(p);
            else await save();
          }
        }
      }
      lock(false);edit.disabled=false;render();
    }catch(err){
      window.closeChat?.();toast('Cannot open chat. '+err.message);
    }
  }
  $('assistant').onclick=open;
})();
