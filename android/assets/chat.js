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
  function cancel(){
    abortPreview?.();
    const task=pending;
    if(!task)return;
    pending=null;clearTimeout(task.timer);native.cancel();
    task.reject(Error('Stopped'));
  }
  function request(body){
    return new Promise((resolve,reject)=>{
      const id=++serial;
      pending={id,resolve,reject,timer:setTimeout(cancel,115000)};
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
  function draftImage(d,frame){
    return new Promise((resolve,reject)=>{
      const worker=new Worker('worker.js');
      const stop=()=>{clearTimeout(timer);worker.terminate();abortPreview=null;};
      abortPreview=()=>{stop();reject(Error('Preview stopped'));};
      const timer=setTimeout(abortPreview,20000);
      worker.onerror=abortPreview;
      worker.onmessage=({data})=>{
        stop();
        const tile=data.updates?.find(t=>t.id===d.output);
        try{if(!tile)throw Error('Draft render unavailable');resolve(png(tile));}
        catch(e){reject(e);}
      };
      worker.postMessage({doc:Pipeline.pack(d).doc,frame,serial:1,selected:d.output,visible:[],edge:256});
    });
  }
  function help(){
    panel('Assistant guide');
    button(sheet,'Back to chat',open,'','chat');
    for(const [name,description] of Object.entries(ComposerTools.skills)){
      el(sheet,'h3','',name);el(sheet,'p','',description);
    }
    el(sheet,'h3','','Node reference');
    const search=el(sheet,'input','search');
    search.type='search';search.placeholder='Search nodes and parameters';search.setAttribute('aria-label','Find a node');
    const select=el(sheet,'select');select.setAttribute('aria-label','Node reference');
    for(const [id,t] of Object.entries(Engine.types))el(select,'option','',t.title).value=id;
    const list=el(sheet,'div');
    select.value=current().type;
    select.onchange=()=>{
      list.replaceChildren();
      const t=ComposerTools.guide(select.value);
      el(list,'p','',select.value+' · '+(t.inputs.join(' + ')||'Source'));
      for(const [id,p] of Object.entries(t.params))el(list,'p','',p.label+' ('+id+') · '+(p.options?.join(', ')||(p.min!==undefined?p.min+' to '+p.max:p.type))+' · Default '+p.default+(p.keyable?' · Animatable':' · Static'));
    };
    search.oninput=()=>{
      const q=search.value.toLowerCase().trim();
      for(const option of select.options){
        const node=Engine.types[option.value];
        option.hidden=![node.title,node.id,...Object.values(node.params).map(p=>p.label)].join(' ').toLowerCase().includes(q);
      }
      const first=[...select.options].find(o=>!o.hidden);
      select.hidden=!first;
      if(!first){list.textContent='No matching node';return;}
      select.value=first.value;select.onchange();
    };
    select.onchange();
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
        button(sheet,'Forget and disconnect',()=>{native.clear();setup();},'tile danger');
        button(sheet,'Cancel',setup);
      },'tile danger');
    }
    button(sheet,'Back to chat',open,'tile','chat');
  }
  window.chatConfigured=()=>{if(!$('shade').hidden&&$('heading').textContent==='Model connection')setup();};
  const blank=()=>({id:uuid(),name:'New session',messages:[],usage:{total:0,input:0,output:0,missing:0}});
  async function open(){
    panel('Project assistant');
    $('shade').classList.add('chatScreen');
    const id=projectId;
    let closed=false,busy=false,stopped=false;
    window.closeChat=()=>{
      closed=true;window.refreshChatPreview=null;cancel();stopPlayback();window.closeChat=null;
      $('shade').classList.remove('chatScreen');
      if(space==='timeline')syncTimeline?.();
      if(state.solo||Parts.output()!==state.doc.output)draw();
    };
    try{
      const [sessions,allowed]=await Promise.all([Vault.chats(id),Vault.editAccess(id)]);
      if(closed)return;
      if(!sessions.length)sessions.push(blank());
      let session=sessions[0];
      const root=el(sheet,'div','chat');
      const stage=el(root,'div','chatStage');
      const picture=el(stage,'canvas');picture.setAttribute('aria-label','Local output');
      const caption=el(stage,'small','stageCaption');
      const transport=el(stage,'div','transport');
      const play=button(transport,'Play',()=>playing?stopPlayback():startPlayback(),'playChat');
      play.setAttribute('aria-label','Play or pause preview');
      const seek=el(transport,'input');
      seek.type='range';seek.min=0;seek.setAttribute('aria-label','Preview frame');
      seek.oninput=()=>{const f=+seek.value;stopPlayback();state.frame=f;draw(true);refresh();};
      const pos=el(transport,'small');
      const once=button(transport,'',()=>{
        stopPlayback();
        const before=state.snapshot();
        state.doc.loop=state.doc.loop===false;state.commit(before);
        rebuild();refresh();autosave();refreshUndo();
      },'modeChat');
      once.setAttribute('aria-label','Loop playback and GIF');
      const tune=button(transport,'Tune',()=>{closePanel();workspace('canvas');},'tuneChat');
      const refresh=()=>{
        const d=state.doc,total=d.frames||24;
        paint(picture,d.output);
        caption.textContent=d.title+' · '+d.width+' × '+d.height+' · '+(d.fps||12)+' fps';
        seek.max=total-1;seek.value=state.frame;
        pos.textContent=(state.frame+1)+'/'+total;
        play.textContent=playing?'Pause':'Play';
        once.textContent=d.loop===false?'Once':'Loop';
        once.setAttribute('aria-pressed',String(d.loop!==false));
      };
      window.refreshChatPreview=refresh;refresh();
      if(state.solo||Parts.output()!==state.doc.output)draw();
      const bar=el(root,'div','row');
      const picker=el(bar,'select');picker.setAttribute('aria-label','Chat session');
      const save=()=>Vault.chats(id,sessions).catch(()=>toast('Could not save chat history'));
      const add=button(bar,'',()=>{
        if(!session.messages.length)return;
        session=blank();sessions.unshift(session);render();save();
      },'','plus');
      add.setAttribute('aria-label','New session');
      const manage=button(bar,'',()=>{
        if(manage.dataset.confirm!=='yes'){manage.dataset.confirm='yes';manage.textContent='Delete?';return;}
        sessions.splice(sessions.indexOf(session),1);
        if(!sessions.length)sessions.push(blank());
        session=sessions[0];render();save();
      },'');
      manage.setAttribute('aria-label','Delete session');
      picker.onchange=()=>{
        session=sessions.splice(picker.selectedIndex,1)[0];sessions.unshift(session);
        render();save();
      };
      const c=connection();
      const meta=el(root,'div','connection');
      const setupButton=button(meta,c.ready?c.label:'Set up connection',()=>{window.closeChat();setup();},'','tune');
      const docs=button(bar,'Guide',()=>{window.closeChat();help();},'');
      if(!c.ready)root.classList.add('offline');
      const log=el(root,'div','messages');log.setAttribute('role','log');
      const status=el(root,'small','tokens');
      const context=el(root,'details');
      const summary=el(context,'summary','','Sharing');
      const settings=el(context,'div','shareSettings');
      settings.appendChild(meta);
      el(settings,'p','','Sending shares your prompt, recent conversation and the current graph when requested. Preview shares output pixels. A reference shares that project’s graph only. Images and reference reset after sending. Allow edits stays on for this project until you turn it off.');
      el(settings,'p','','The assistant can look up included examples. Other saved projects stay private unless you choose a reference.');
      const startup=el(settings,'label','chatStart','Open chat on launch');
      const start=el(startup,'input');start.type='checkbox';startup.prepend(start);start.checked=wantsChat();
      start.onchange=()=>{try{localStorage.setItem('composer.chatFirst',start.checked?'on':'off');}catch{toast('Could not save preference');}};
      const reference=el(settings,'select');reference.setAttribute('aria-label','Reference project');
      el(reference,'option','','No reference project').value='';
      Vault.list().then(items=>{
        for(const item of items)if(item.id!==id)el(reference,'option','',item.name+' · '+item.dimensions).value=item.id;
      }).catch(()=>{});
      const options=el(root,'div','chatOptions');
      function toggle(text){
        const label=el(options,'label','',text),input=el(label,'input');input.type='checkbox';label.prepend(input);return input;
      }
      const vision=toggle('Preview'),editable=toggle('Allow edits');
      editable.checked=allowed;
      editable.onchange=()=>{
        const next=editable.checked;
        Vault.editAccess(id,next).catch(()=>{
          editable.checked=false;toast('Could not save edit access. Check device storage.');
        });
      };
      const draftLabel=el(settings,'label','chatStart','Share up to 3 draft frames this turn');
      const frames=el(draftLabel,'input');frames.type='checkbox';draftLabel.prepend(frames);
      options.append(context);
      reference.onchange=frames.onchange=()=>summary.textContent=reference.value||frames.checked?'Sharing •':'Sharing';
      if(!c.ready){bar.before(meta);meta.classList.add('setupModel');}
      const compose=el(root,'div','compose');
      if(!c.ready){options.hidden=true;context.hidden=true;compose.hidden=true;}
      const prompt=el(compose,'textarea');prompt.rows=2;prompt.maxLength=4000;prompt.placeholder='Ask about '+state.doc.title+'…';
      prompt.setAttribute('aria-label','Message');
      const send=button(compose,c.ready?'Send':'Set up',run,'primary');
      if(!c.ready){prompt.placeholder='Connect a model first';prompt.disabled=true;vision.disabled=editable.disabled=true;}
      function update(tool){
        const u=session.usage;
        status.textContent=(tool?tool.replaceAll('_',' ')+' · ':'')+u.total+' tokens · '+u.input+' in · '+u.output+' out'+(u.missing?' · '+u.missing+' unreported':'');
      }
      function bubble(text,cls,receipt){
        const node=el(log,'div','bubble '+cls,text);
        if(receipt){
          const detail=el(node,'details','receipt');
          const head=el(detail,'summary','',receipt.status);
          if(receipt.id){
            head.textContent+=' · '+receipt.id.slice(0,8);
            el(detail,'small','','Transaction '+receipt.id+' · frames start at 0');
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
      }
      function refreshUndo(){
        for(const b of log.querySelectorAll('.undoChat'))b.hidden=busy||state.undoable!==b.dataset.transaction;
      }
      async function undoReceipt(transaction){
        if(busy||closed||projectId!==id)return;
        stopPlayback();lock(true);
        try{
          state.undoAssistant(transaction);Parts.reset();rebuild();refresh();
          const saved=await autosave();
          session.messages.push({role:'assistant',content:'Undid '+transaction.slice(0,8)+(saved?' · Saved on device':' · Unsaved')});
          save();if(!closed)render();
        }catch(err){toast(err.message);}finally{if(!closed)lock(false);}
      }
      function render(){
        picker.replaceChildren();manage.dataset.confirm='';manage.replaceChildren(icon('trash'));
        for(const s of sessions)el(picker,'option','',s.name).value=s.id;
        picker.value=session.id;log.replaceChildren();
        add.disabled=!session.messages.length;
        if(!session.messages.length){
          el(log,'h2','','Work on '+state.doc.title);
          el(log,'p','',c.ready?'Ask for an effect, inspect a node or animate the scene.':'Connect a model to send messages. The tool guide works offline.');
          if(!c.ready){

            el(log,'p','','Use the Guide to explore node parameters and editing tools. Your artwork stays on your device until you send a request.');
          }
          for(const hint of ['Find an example for this effect','Explain my graph','Animate the selected node']){
            if(c.ready)button(log,hint,()=>{prompt.value=hint;prompt.focus();},'suggestion');
          }
        }
        for(const m of session.messages)bubble(m.content,m.role,m.receipt);
        refreshUndo();
        prompt.value='';update();
      }
      function lock(value){
        busy=value;
        for(const control of [picker,add,manage,prompt,vision,editable,reference,setupButton,docs,tune,frames,once,seek,play])control.disabled=value;
        add.disabled=value||!session.messages.length;
        send.textContent=value?'Stop':'Send';refreshUndo();
      }
      async function run(){
        if(busy){stopped=true;cancel();return;}
        if(!c.ready){window.closeChat();setup();return;}
        const text=prompt.value.trim();
        if(!text){prompt.focus();return;}
        stopPlayback();context.open=false;
        const original=state.doc,transaction=uuid(),checkpoint=state.snapshot();
        const active=()=>!closed&&!stopped&&projectId===id&&state.doc===original;
        const guard=()=>{if(!active())throw Error('Stopped or project changed');};
        stopped=false;lock(true);
        try{
          const image=vision.checked?outputImage():null;
          const ref=reference.value;
          const shared=ref?await Vault.unpack(ref,await Vault.read(ref)):null;
          if(closed||stopped)return;
          if(!session.messages.length)log.replaceChildren();
          bubble(text,'user');update('Thinking');
          const result=await ComposerTools.turn({doc:original,selected:state.selected,frame:state.frame,
            editable:editable.checked,reference:shared,image,prompt:text,history:session.messages,
            usage:session.usage,examples:Archive.browse,transaction,undoable:state.undoable,
            renderFrame:frames.checked?(doc,f)=>{guard();return draftImage(doc,f);}:null,
            send:body=>{guard();return request(body);},update:tool=>update(tool||'Thinking')});
          guard();
          if(state.difference(checkpoint,state.snapshot()))throw Error('The project changed during this turn');
          const receipt={status:editable.checked?'No edits applied':'Read-only · No edits applied'};
          let answer=result.answer;
          if(result.count||result.undo){
            if(result.undo)state.undoAssistant(result.undo);
            else{
              if(result.draft.parts)Parts.describe(result.draft);
              if(!state.commitAssistant(result.draft,transaction))throw Error('No effective change');
            }
            receipt.id=transaction;receipt.undo=result.undo;
            receipt.changes=ComposerTools.changes(original,state.doc);
            const changed=new Set(receipt.changes.filter(x=>x.id).map(x=>'#'+x.id));
            answer=result.undo?'Undid '+result.undo.slice(0,8):'Applied '+result.count+' operations'+
              (changed.size?' to '+[...changed].join(', '):'')+'.';
            answer+=' '+(state.doc.frames||24)+' frames · '+(state.doc.fps||12)+' fps · '+(state.doc.loop===false?'Play once':'Loop');
            receipt.status='Committed in memory';
            send.disabled=true;
            try{
              Parts.reset();rebuild();refresh();
              receipt.status=await autosave()?'Saved on device':'Committed · Not saved';
            }catch{receipt.status='Committed · Check save status';}
          }
          if(!session.messages.length)session.name=text.slice(0,40);
          session.messages.push({role:'user',content:text},{role:'assistant',content:answer,receipt});
          session.messages=session.messages.slice(-120);
          if(!closed)render();
        }catch(err){
          if(!closed)bubble('No edits applied. '+err.message,'error');
        }finally{
          if(!closed){send.disabled=false;lock(false);update();reference.value='';vision.checked=frames.checked=false;reference.onchange();}
          save();
        }
      }
      render();
    }catch{el(sheet,'p','','Cannot open local sessions. Check device storage.');}
  }
  $('assistant').onclick=open;
})();
