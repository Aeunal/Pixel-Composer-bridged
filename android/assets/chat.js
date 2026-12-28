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
    const original=document.createElement('canvas'),thumb=document.createElement('canvas');
    original.width=d.width;original.height=d.height;
    original.getContext('2d').putImageData(new ImageData(source.pixels,d.width,d.height),0,0);
    const ratio=Math.min(1,512/Math.max(d.width,d.height));
    thumb.width=Math.max(1,Math.round(d.width*ratio));thumb.height=Math.max(1,Math.round(d.height*ratio));
    const ctx=thumb.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(original,0,0,thumb.width,thumb.height);
    return thumb.toDataURL('image/png');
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
      for(const [id,p] of Object.entries(t.params))el(list,'p','',p.label+' ('+id+') · '+(p.options?.join(', ')||(p.min!==undefined?p.min+' to '+p.max:p.value)));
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
    el(sheet,'p','','Use a trusted OpenAI-compatible HTTPS endpoint with Chat Completions, vision and tool calling. Enter the exact Qwen 3.6 35B model ID served by your host.');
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
    const id=projectId;
    let closed=false,busy=false,stopped=false;
    window.closeChat=()=>{closed=true;window.refreshChatPreview=null;cancel();window.closeChat=null;};
    try{
      const sessions=await Vault.chats(id);
      if(closed)return;
      if(!sessions.length)sessions.push(blank());
      let session=sessions[0];
      const root=el(sheet,'div','chat');
      const stage=el(root,'div','chatStage');
      const picture=el(stage,'canvas');picture.setAttribute('aria-label','Local output');
      const name=el(stage,'div');
      el(name,'strong','',state.doc.title);
      const summaryLine=el(name,'small');
      const refresh=()=>{
        paint(picture,state.doc.output);
        summaryLine.textContent=state.doc.width+' × '+state.doc.height+' · '+state.doc.nodes.length+' layers';
      };
      window.refreshChatPreview=refresh;refresh();
      const tune=button(stage,'Tune',()=>{closePanel();workspace('canvas');},'','tune');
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
      const docs=button(meta,'Guide',()=>{window.closeChat();help();},'');
      if(!c.ready)root.classList.add('offline');
      const log=el(root,'div','messages');log.setAttribute('role','log');
      const status=el(root,'small','tokens');
      const context=el(root,'details');
      const summary=el(context,'summary','','Shared context · Current project');
      el(context,'p','','Sending shares your prompt, recent conversation and the current graph when requested. Preview shares output pixels. A reference shares that project’s graph only. Selections reset after sending.');
      el(context,'p','','The assistant can look up included examples. Other saved projects stay private unless you choose a reference.');
      const startup=el(context,'label','chatStart','Open chat on launch');
      const start=el(startup,'input');start.type='checkbox';startup.prepend(start);start.checked=wantsChat();
      start.onchange=()=>{try{localStorage.setItem('composer.chatFirst',start.checked?'on':'off');}catch{toast('Could not save preference');}};
      const reference=el(context,'select');reference.setAttribute('aria-label','Reference project');
      el(reference,'option','','No reference project').value='';
      Vault.list().then(items=>{
        for(const item of items)if(item.id!==id)el(reference,'option','',item.name+' · '+item.dimensions).value=item.id;
      }).catch(()=>{});
      const options=el(root,'div','chatOptions');
      function toggle(text){
        const label=el(options,'label','',text),input=el(label,'input');input.type='checkbox';label.prepend(input);return input;
      }
      const vision=toggle('Preview'),editable=toggle('Allow edits');
      reference.onchange=()=>summary.textContent='Shared context · '+(reference.value?'Two projects':'Current project');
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
      function bubble(text,cls){el(log,'div','bubble '+cls,text);log.scrollTop=log.scrollHeight;}
      function render(){
        picker.replaceChildren();manage.dataset.confirm='';manage.replaceChildren(icon('trash'));
        for(const s of sessions)el(picker,'option','',s.name).value=s.id;
        picker.value=session.id;log.replaceChildren();
        add.disabled=!session.messages.length;
        if(!session.messages.length){
          el(log,'h2','','Work on '+state.doc.title);
          el(log,'p','',c.ready?'Start with a question or allow one undoable edit.':'Connect a model to send messages. The tool guide works offline.');
          if(!c.ready){

            el(log,'p','','Use the Guide to explore node parameters and editing tools. Your artwork stays on your device until you send a request.');
          }
          for(const hint of ['Find an example for this effect','Explain my graph','Animate the selected node']){
            if(c.ready)button(log,hint,()=>{prompt.value=hint;prompt.focus();},'suggestion');
          }
        }
        for(const m of session.messages)bubble(m.content,m.role);
        prompt.value='';update();
      }
      function lock(value){
        busy=value;
        for(const control of [picker,add,manage,prompt,vision,editable,reference,setupButton,docs,tune])control.disabled=value;
        add.disabled=value||!session.messages.length;
        send.textContent=value?'Stop':'Send';
      }
      async function run(){
        if(busy){stopped=true;cancel();return;}
        if(!c.ready){window.closeChat();setup();return;}
        const text=prompt.value.trim();
        if(!text){prompt.focus();return;}
        const original=state.doc;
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
            usage:session.usage,examples:Archive.browse,send:request,update:tool=>update(tool||'Thinking')});
          if(closed||projectId!==id||state.doc!==original)return;
          let note='';
          if(result.count){
            const snapshot=state.snapshot();
            state.doc=result.draft;
            if(state.commit(snapshot)){
              state.solo=false;rebuild();autosave();
              note='\n\nApplied '+result.count+' operations · Undo once to revert.';
            }else note='\n\nNo project changes.';
          }
          if(!session.messages.length)session.name=text.slice(0,40);
          session.messages.push({role:'user',content:text},{role:'assistant',content:result.answer+note});
          session.messages=session.messages.slice(-120);
          render();
        }catch(err){
          if(!closed)bubble('No edits applied. '+err.message,'error');
        }finally{
          if(!closed){lock(false);update();reference.value='';reference.onchange();vision.checked=editable.checked=false;}
          save();
        }
      }
      render();
    }catch{el(sheet,'p','','Cannot open local sessions. Check device storage.');}
  }
  $('assistant').onclick=open;
})();
