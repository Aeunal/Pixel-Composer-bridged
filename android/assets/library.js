'use strict';
// The archive is loaded on demand, outside the worker and project history.
const Archive=(()=>{
  let loading;
  function open(){
    if(!loading)loading=new Promise((resolve,reject)=>{
      const tag=document.createElement('script');
      tag.onload=()=>resolve(globalThis.PCArchive);
      tag.onerror=()=>{loading=null;reject(Error('Desktop library unavailable'));};
      tag.src='archive.js';
      document.head.append(tag);
    });
    return loading;
  }
  function search(rows,placeholder,render,initial='',cls=''){
    const box=el(sheet,'input','search');
    box.type='search';box.placeholder=placeholder;box.value=initial;
    box.setAttribute('aria-label',placeholder);
    const list=el(sheet,'div',cls);
    function draw(){
      list.replaceChildren();
      const q=box.value.toLowerCase().trim();
      const filtered=rows.filter(r=>r.text.toLowerCase().includes(q));
      if(!filtered.length)el(list,'p','','No results');
      let index=0;
      function page(){
        for(const r of filtered.slice(index,index+24))render(list,r,()=>box.value);
        index+=24;
        if(index<filtered.length){
          const more=button(list,'Show more · '+(filtered.length-index)+' left',()=>{more.remove();page();});
        }
      }
      page();
    }
    box.oninput=draw;draw();
  }
  async function gallery(category='Sample Projects',query=''){
    try{
      const {examples}=await open();
      panel('Desktop examples');
      const filters=el(sheet,'div','filters');
      const group=item=>item.collection?'Collections':item.section;
      for(const name of ['Sample Projects','Getting started','Templates','Collections','All']){
        const total=examples.filter(x=>group(x)===name||name==='All').length;
        const b=button(filters,name+' · '+total,()=>gallery(name),name===category?'selected':'');
        if(name===category)filters.scrollLeft=b.offsetLeft-filters.offsetLeft;
      }
      const rows=examples.filter(x=>category==='All'||group(x)===category).map(e=>({...e,text:e.title+' '+e.section}));
      search(rows,'Search '+rows.length+' examples',(list,e,q)=>{
        const b=button(el(list,'article'),'',()=>detail(e,()=>gallery(category,q())),'openSaved');
        if(e.image){
          const img=el(b,'img');img.alt='';img.loading='lazy';img.src=e.image;
        }
        el(b,'strong','',e.title);el(b,'small','',e.section+' · '+e.size+' nodes');
      },query,'gallery');
    }catch(err){toast(err.message);}
  }
  async function detail(e,back){
    try{
      const data=await Desktop.read(Uint8Array.from(atob(e.body),c=>c.charCodeAt(0)));
      const result=Desktop.convert(data);
      result.doc.title=e.title.slice(0,40);
      function show(){
        panel(e.title);
        button(sheet,'Back to examples',back);
        if(e.image){
          const img=el(sheet,'img','archivePreview');img.src=e.image;img.alt='Saved desktop preview';
          el(sheet,'small','','Saved desktop preview');
        }
        el(sheet,'p','',result.count+' of '+data.nodes.length+' nodes approximated. '+(result.outputMapped?'':'Original output unavailable. ')+
          'Mobile controls can differ. Supported keyframes use linear interpolation. Original simulations, expressions and scripts are retained without execution.');
        if(result.folded)el(sheet,'p','',result.folded+' linked value nodes evaluated at import.');
        if(result.slots.length&&result.count){
          el(sheet,'p','',result.slots.length===1?'Try with a demo gradient or use the selected layer from your current project.':'Use the selected layer and current output as the two inputs, or try the demo surfaces.');
          button(sheet,'Apply to a copy of my project',async()=>{
            try{
              const d=Desktop.apply(result,state.doc,state.selected);
              d.title=(state.doc.title+' · '+e.title).slice(0,40);
              await loadProject(d);
            }catch(err){toast(err.message);}
          },'tile primary');
        }
        if(result.count)button(sheet,result.slots.length?'Try with demo input':'Open mobile graph',()=>loadProject(result.doc),'tile primary');
        button(sheet,'Explore original graph',()=>inspect(data,e.title,show));
        if(e.title==='Canvas'&&e.section==='Templates')button(sheet,'Start drawing',async()=>{
          const canvas=result.doc.nodes.find(n=>n.type==='image');
          if(!canvas)return;
          await loadProject(result.doc,uuid(),canvas.id);
          if(state.doc.desktop===data)paintEditor(current());
        });
        if(e.image)button(sheet,'Edit preview as pixels',async()=>{
          try{
            const img=new Image();img.src=e.image;await img.decode();
            const canvas=document.createElement('canvas'),k=Math.min(1,Engine.limits.edge/Math.max(img.width,img.height));
            const w=canvas.width=Math.max(1,Math.round(img.width*k)),h=canvas.height=Math.max(1,Math.round(img.height*k));
            const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(img,0,0,w,h);
            const d=Engine.blank(w,h);d.title=e.title.slice(0,40);
            d.nodes=[Engine.node(1,'image')];d.nodes[0].rgba=ctx.getImageData(0,0,w,h).data;
            d.desktop=data;await loadProject(d);
          }catch(err){toast(err.message);}
        });
        const notes=data.nodes.filter(n=>n.type==='Node_Display_Text').sort((a,b)=>a.y-b.y||a.x-b.x);
        if(notes.length)el(sheet,'h3','','Project notes');
        for(const n of notes){
          const note=n.inputs?.find(i=>typeof i?.r?.d==='string'&&i.r.d.length)?.r.d;
          if(note)el(sheet,'p','',note.replace(/<bt ([^>]+)>/g,'$1').replace(/<spr [^>]+>/g,''));
        }
      }
      show();
    }catch(err){toast('Could not open example. '+err.message);}
  }
  async function catalog(options={}){
    try{
      const {nodes}=await open();
      panel('Desktop catalog');
      el(sheet,'p','',nodes.length+' definitions. Tap an adapter to add its mobile equivalent. Graph only entries are editable in imported files.');
      search(nodes.map(n=>({...n,text:[n.key,n.title,n.category,n.desc].join(' ')})),'Search desktop nodes',(list,n)=>{
        const key=n.key.toLowerCase(),id=Desktop.mappings[key]?.[0],t=Engine.types[id];
        const status=id?'Adapter':Values.types.includes(key)?'Static value':
          ['node_group','node_group_input','node_group_output','node_pin','node_tunnel_in','node_tunnel_out','node_export'].includes(key)?'Routing':'Graph only';
        const row=el(list,'details','archiveRow');
        el(row,'summary','',n.title+' · '+n.category+' · '+status);
        el(row,'p','',n.desc||n.key);
        el(row,'small','',Object.entries(n.ports).map(([k,[label]])=>k+' '+label).join(' · '));
        if(id&&!(options.insert&&t.inputs.length!==1)&&!(options.target!==undefined&&!options.insert&&t.inputs.length)&&
          !(options.source!==undefined&&!t.inputs.length))button(row,'Add '+t.title,()=>addNode(id,options));
      });
    }catch(err){toast(err.message);}
  }
  // Both advanced editors work on detached drafts. Preview one output on a
  // bounded worker, coalesce edits and release its surfaces on sheet dismissal.
  let release;
  function dispose(){release?.();release=null;}
  function tuner(root,apply,build,sections=[]){
    const dock=el(sheet,'div','tuneDock');
    sheet.prepend(dock);
    const head=el(dock,'div','tuneHead');
    const zoom=button(head,'',()=>{
      const expanded=head.classList.toggle('expanded');
      zoom.setAttribute('aria-expanded',String(expanded));
    },'previewSize');
    zoom.setAttribute('aria-label','Resize draft preview');zoom.setAttribute('aria-expanded','false');
    const canvas=el(zoom,'canvas');canvas.setAttribute('aria-label','Draft preview');
    const info=el(head,'div');
    el(info,'strong','','Frame '+(state.frame+1));
    const note=el(info,'small','','Current output');
    head.append(apply);
    if(state.selected!==state.doc.output){
      let selected=false;
      const toggle=button(info,'Show layer',()=>{
        selected=!selected;
        toggle.textContent=selected?'Show output':'Show layer';
        focus=selected?state.selected:state.doc.output;
        paint(cache.get(focus)||results.get(focus));update();
      },'targetSwitch');
    }
    const filter=el(dock,'input','search');
    filter.type='search';filter.placeholder='Find a setting';filter.setAttribute('aria-label',filter.placeholder);
    const nav=el(dock,'div','tuneTabs');
    const empty=el(root,'p','','No matching settings');
    const entries=[...root.children].filter(v=>v!==empty);
    let tab='',section='General';
    const groups=new Map(),names=new Map();
    for(const [name,ports] of sections)for(const i of ports)names.set(i,name);
    const ordered=[...names.keys()];
    for(const field of entries){
      if(field.tagName==='H3'){section=field.textContent;field.remove();continue;}
      const name=field.dataset.port!==undefined?names.get(+field.dataset.port)||'Other':section;
      if(!groups.has(name))groups.set(name,[]);
      groups.get(name).push(field);
    }
    const tabs=[];
    function draw(){
      const q=filter.value.toLowerCase().trim();
      let count=0;
      for(const [name,fields] of groups){
        let visible=0;
        for(const field of fields){
          const show=(!tab||name===tab)&&(!q||(name+' '+field.textContent).toLowerCase().includes(q));
          field.classList.toggle('filtered',!show);
          if(show&&!field.hidden)visible++;
        }
        fields.heading.hidden=!visible;
        count+=visible;
      }
      empty.hidden=count>0;
      for(const [name,b] of tabs)b.setAttribute('aria-pressed',String(name===tab));
    }
    function chip(name){
      const b=button(nav,name||'All',()=>{tab=name;filter.value='';draw();sheet.scrollTop=0;b.scrollIntoView({block:'nearest',inline:'nearest'});},'');
      tabs.push([name,b]);
    }
    chip('');
    const order=[...new Set([...names.values(),...groups.keys()])];
    for(const name of order){
      const fields=groups.get(name);if(!fields)continue;
      chip(name);
      fields.heading=el(root,'h3','tuneGroup',name);
      if(ordered.length)fields.sort((a,b)=>ordered.indexOf(+a.dataset.port)-ordered.indexOf(+b.dataset.port));
      root.append(...fields);
    }
    nav.hidden=groups.size<2;
    filter.oninput=()=>{tab='';draw();sheet.scrollTop=0;};
    draw();
    function paint(tile){
      if(!tile)return;
      canvas.width=tile.width;canvas.height=tile.height;
      canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(tile.pixels),tile.width,tile.height),0,0);
    }
    let focus=state.doc.output;
    paint(results.get(focus));
    const cache=new Map();
    let timer,worker,busy=false,pending=false,revision=0,known;
    function submit(){
      if(busy){pending=true;return;}
      try{
        const d=build();
        if(!d){note.textContent='Check input';return;}
        if(!worker){
          worker=new Worker('worker.js');
          worker.onmessage=({data})=>{
            busy=false;
            for(const tile of data.updates||[])cache.set(tile.id,tile);
            if(data.serial===revision){
              if(!data.error)paint(cache.get(focus));
              note.textContent=data.error?'Preview unavailable':focus===state.doc.output?'Draft output':'Draft layer';
            }
            if(pending){pending=false;submit();}
          };
          worker.onerror=()=>{busy=false;note.textContent='Preview unavailable';worker.terminate();worker=null;known=null;};
        }
        const pack=Pipeline.pack(d,known||new Map());
        worker.postMessage({doc:pack.doc,selected:focus,frame:state.frame,visible:[],serial:revision,edge:256});
        known=pack.images;busy=true;
      }catch(err){note.textContent='Check settings';}
    }
    function update(){
      draw();revision++;pending=false;clearTimeout(timer);
      note.textContent='Updating…';timer=setTimeout(submit,280);
    }
    root.addEventListener('input',update);
    root.addEventListener('change',update);
    root.addEventListener('click',e=>{if(e.target.closest('button'))update();});
    release=()=>{clearTimeout(timer);worker?.terminate();};
    return draw;
  }
  // Work on a detached graph. Never interpret expressions or run embedded code.
  async function inspect(original,title,back,focus,inPlace=false){
    try{
      const {nodes}=await open();
      const index=new Map(nodes.map(n=>[n.key.toLowerCase(),n]));
      const data=JSON.parse(JSON.stringify(original));
      const queried=new WeakSet();
      let imported;
      try{imported=Desktop.convert(data,queried).doc;}catch{/* Graph-only files can still be edited. */}
      const rendered=new Set(imported?.nodes.map(n=>n.desktopIndex));
      const refs=new Map(data.nodes.map((n,i)=>[n.id,i+1]));
      const rows=data.nodes.map((n,i)=>({n,text:(i+1)+' · '+n.type+' '+(n.name||'')}));
      if(rows[focus])rows.unshift(...rows.splice(focus,1));
      const target=inPlace&&data.nodes[focus];
      panel(target?(index.get(target.type.toLowerCase())?.title||target.type)+' · #'+(focus+1):'Original graph');
      const extras=el(sheet,target?'details':'div',target?'tuneMore':'');
      if(target)el(extras,'summary','','Graph and export');
      button(extras,'Back without changes',back);
      el(extras,'p','','Opening a copy rebuilds mobile layers from the desktop graph. Mobile-only edits stay in this project.');
      el(extras,'small','','Read on import means a setting may affect the mobile preview. Retained values are saved for desktop export.');
      const valid=()=>![...invalid].some(g=>g.isConnected);
      const invalid=new Set();
      const ready=()=>{
        for(const group of invalid)if(!group.isConnected)invalid.delete(group);
        if(!invalid.size)return true;
        toast('Correct the invalid setting before continuing');return false;
      };
      function structured(parent,label,value,apply){
        const group=el(parent,'details','archiveField');
        el(group,'summary','',label);
        group.ontoggle=()=>{
          if(!group.open||group.children.length>1)return;
          const initial=JSON.stringify(value,null,2);
          const input=el(group,'textarea');
          input.rows=7;input.spellcheck=false;input.setAttribute('aria-label',label);
          input.style.cssText='width:100%;min-width:0;box-sizing:border-box;font:13px monospace';
          input.value=initial;
          const status=el(group,'small');
          input.oninput=()=>{
            try{
              apply(Desktop.setting(input.value,value));
              invalid.delete(group);status.textContent='';input.setAttribute('aria-invalid','false');
            }catch(err){
              invalid.add(group);status.textContent=err.message;input.setAttribute('aria-invalid','true');
            }
          };
          button(group,'Restore this field',()=>{input.value=initial;input.oninput();});
        };
      }
      function control(parent,caption,kind,meta,v,apply){
        const group=el(parent,'div','archiveField');
        el(group,'strong','',caption.replace(/^\d+ · /,''));
        const field=(type,label,value)=>{
          const at=el(group,'label','socketValue',label);
          const input=el(at,'input');input.type=type;input.value=value;
          input.setAttribute('aria-label',caption+' · '+label);
          return input;
        };
        const initial=meta?.default;
        const compatible=Array.isArray(v)?Array.isArray(initial)&&v.length===initial.length&&initial.every(Number.isFinite):
          typeof v===typeof initial&&!Array.isArray(initial);
        if(compatible&&kind!=='Surface'){
          const reset=button(group,'Reset',()=>{
            const next=Array.isArray(initial)?initial.slice():initial;
            invalid.delete(group);
            apply(next);
            group.replaceWith(control(parent,caption,kind,meta,next,apply));
          },'portReset');
          reset.setAttribute('aria-label',caption+' · Reset to desktop default');
        }
        if(kind==='Toggle'&&Number.isInteger(v)&&meta?.options?.length<=30){
          let bits=v;
          meta.options.forEach((name,i)=>{
            const toggle=field('checkbox',name,'');toggle.parentNode.classList.add('bitToggle');
            toggle.checked=!!(bits&(1<<i));
            toggle.onchange=()=>{bits=toggle.checked?bits|(1<<i):bits&~(1<<i);apply(bits);};
          });
          return group;
        }
        if(typeof v==='boolean'&&kind!=='Toggle'&&meta?.options?.length===2){
          const choice=el(group,'select','trackTarget');
          choice.setAttribute('aria-label',caption);
          meta.options.forEach((name,k)=>el(choice,'option','',name).value=k);
          choice.value=Number(v);choice.onchange=()=>apply(choice.value==='1');return group;
        }
        if(kind==='Bool'&&[0,1].includes(v)){
          const toggle=field('checkbox','Value','');
          toggle.checked=!!v;toggle.onchange=()=>apply(Number(toggle.checked));return group;
        }
        if(meta?.options?.length&&kind!=='Toggle'&&(Number.isInteger(v)||typeof v==='string')){
          const select=el(group,'select','trackTarget');
          select.setAttribute('aria-label',caption);
          const named=typeof v==='string';
          meta.options.forEach((s,i)=>el(select,'option','',s).value=named?s:i);
          if(named?!meta.options.includes(v):!Object.hasOwn(meta.options,v))el(select,'option','','Saved '+v).value=v;
          select.value=v;select.onchange=()=>apply(named?select.value:Number(select.value));return group;
        }
        if(kind==='Color'&&Number.isInteger(v)){
          const hex=[0,8,16].map(k=>((v>>>k)&255).toString(16).padStart(2,'0')).join('');
          const swatch=field('color','Color','#'+hex);
          const alpha=field('number','Alpha',v>>>24);
          alpha.min=0;alpha.max=255;alpha.step=1;
          const set=()=>{
            if(!alpha.value||!alpha.checkValidity()){invalid.add(group);return;}
            invalid.delete(group);
            const [r,g,b]=swatch.value.slice(1).match(/../g).map(x=>parseInt(x,16));
            apply((r|g<<8|b<<16|Number(alpha.value)<<24)>>>0);
          };
          swatch.oninput=alpha.oninput=set;return group;
        }
        const parts=Array.isArray(v)?v:[v];
        const names=kind==='Dimension'?['Width','Height']:/^(I?Range|SliRange|Slider_Range)$/i.test(kind)?['Minimum','Maximum']:
          kind==='Quaternion'&&parts.length===3?['X °','Y °','Z °']:['X','Y','Z','W'];
        const bad=new Set();
        parts.forEach((value,k)=>{
          const num=typeof value==='number',bool=typeof value==='boolean';
          const input=field(bool?'checkbox':num?'number':'text',parts.length===1?'Value':names[k]||String(k+1),value);
          input.checked=!!value;
          const put=next=>{
            if(Array.isArray(v)){parts[k]=next;apply(parts);}else apply(next);
          };
          if(bool){input.onchange=()=>put(input.checked);return;}
          if(!num){input.oninput=()=>put(input.value);return;}
          input.step=/^(Int|ISlider|IVec[234]|IRange)$/i.test(kind)?'1':'any';
          let slider;
          if(meta?.bounds&&parts.length<=2){
            const [lo,hi,step]=meta.bounds;
            slider=field('range',parts.length===1?'Slider':names[k]+' slider',value);
            slider.min=lo;slider.max=hi;slider.step=input.step==='1'?Math.max(1,Math.round(step)):step;slider.value=value;
            slider.oninput=()=>{input.value=slider.value;input.oninput();};
          }
          input.oninput=()=>{
            const x=input.valueAsNumber;
            if(Number.isFinite(x)&&input.validity.valid){
              bad.delete(k);put(x);if(slider)slider.value=x;
            }else bad.add(k);
            if(bad.size)invalid.add(group);else invalid.delete(group);
            input.setAttribute('aria-invalid',String(bad.has(k)));
          };
        });
        return group;
      }
      const applyButton=inPlace&&button(sheet,'Apply to this project',()=>{
        if(!ready())return;
        edit(()=>{
          const d=state.doc;
          const merged=Desktop.reconcile(d,data);
          if(d.parts)Parts.describe(merged);
          state.doc=merged;
          if(!get(state.selected))state.selected=merged.output;
        });
      },'tile primary');
      button(extras,'Open edited copy',async()=>{
        try{
          if(!ready())return;
          const d=Desktop.convert(data).doc;d.title=title.slice(0,40);
          await loadProject(d);
        }catch(err){toast(err.message);}
      },'tile primary');
      if(data.attributes)button(extras,'Export desktop copy',()=>ready()&&deliver('pxc',new TextEncoder().encode(JSON.stringify(data))));
      if(target){
        applyButton.setAttribute('aria-label','Apply to this project');
        applyButton.textContent='Apply';
      }
      if(target)button(extras,'All nodes',()=>ready()&&inspect(data,title,back,undefined,true));
      function renderNode(list,{n,text}){
        const row=el(list,target?'div':'details',target?'tuneBody':'archiveRow');
        if(!target){
          el(row,'summary','',text+(n.id!=null&&n.id===data.previewNode?' · Output':''));
          if(n===data.nodes[focus])row.open=true;
        }
        const spec=index.get(String(n.type).toLowerCase());
        function populate(){
          if(!target&&(!row.open||row.children.length>1))return;
          if(!target){
            el(row,'p','',spec?.desc||String(n.type));
            if(rendered.has(refs.get(n.id)-1))el(row,'small','','Mapped mobile layer');
          }
          if(n.attri)structured(target?extras:row,'Node attributes',n.attri,x=>n.attri=x);
          if(!Array.isArray(n.inputs))return;
          const conditional=[];let redraw;
          function refresh(){
            for(const [box,tests] of conditional){
              box.hidden=!showAll?.checked&&!tests.some(([id,op,target])=>{
                const ref=n.inputs[id],value=(ref?.r??ref?.raw_value)?.d;
                // Linked, animated and global inputs can change at runtime.
                if(!ref||ref.from_node!=null||ref.anim||ref.global_use||
                   !(typeof value==='boolean'||Number.isFinite(value)))return true;
                return op==='!'?!value:op==='?'?!!value:op==='=='?Number(value)===target:Number(value)!==target;
              });
            }
            redraw?.();
          }
          let showAll;
          if(Object.values(spec?.ports||{}).some(p=>p[2]?.visibleIf)){
            const label=el(target?extras:row,'label','socketValue','Show inactive settings');
            showAll=el(label,'input');showAll.type='checkbox';showAll.onchange=refresh;
          }
          const container=row;
          n.inputs.forEach((port,i)=>{
            if(!port)return;
            const [label,kind,meta]=Desktop.inputDescriptor(spec,n,i,id=>data.nodes[refs.get(id)-1])||[port.name||'Input',''];
            const row=el(container,'div','desktopPort');
            row.dataset.port=i;
            if(meta?.visibleIf)conditional.push([row,meta.visibleIf]);
            const caption=i+' · '+label;
            const raw=port.r??port.raw_value,v=raw?.d;
            const linked=port.from_node!=null;
            const status=queried.has(port)?'Read on import':'Retained';
            el(row,'small',queried.has(port)?'readPort':'savedPort',status+(kind?' · '+kind:''));
            if(target&&port.attri)structured(extras,caption+' · attributes',port.attri,x=>port.attri=x);
            if(linked){
              const upstream=data.nodes[refs.get(port.from_node)-1];
              const from=index.get(upstream?.type?.toLowerCase())?.title||upstream?.name||'Source';
              el(row,'strong','',label);
              el(row,'p','wireName',from+' · #'+(refs.get(port.from_node)??'?')+' · Output '+(port.from_index??0));
              const original=data.nodes[refs.get(port.from_node)-1];
              const outputs=original?.outputs;
              if(outputs?.length>1){
                const pick=el(row,'select','trackTarget');
                pick.setAttribute('aria-label',caption+' source output');
                outputs.forEach((x,index)=>el(pick,'option','',original.type==='Node_Outline'&&index===1?'Outline only':'Output '+index).value=index);
                pick.value=port.from_index??0;
                pick.onchange=()=>{port.from_index=+pick.value;};
              }
            }
            const simple=!linked&&kind!=='Surface'&&!port.anim&&!port.global_use&&
              (Number.isFinite(v)||typeof v==='boolean'||typeof v==='string'&&v.length<2000&&!/^[{[]/.test(v)||
              Array.isArray(v)&&v.length>0&&v.length<=6&&v.every(Number.isFinite));
            if(!linked&&!port.anim&&!port.global_use&&kind==='Palette'&&Array.isArray(v)&&
               v.length&&v.length<=256&&v.every(Number.isInteger)){
              const fold=el(row,'details','archiveField');
              el(fold,'summary','',caption+' · '+v.length+' colors');
              fold.ontoggle=()=>{
                if(!fold.open||fold.children.length>1)return;
                v.forEach((x,j)=>control(fold,'Color '+(j+1),'Color',null,x,color=>v[j]=color));
              };
              if(!target&&port.attri)structured(row,caption+' · attributes',port.attri,x=>port.attri=x);
              return;
            }
            if(!linked&&!port.anim&&!port.global_use&&Array.isArray(v)&&v.length>6&&v.length<=128&&
                v.every(Number.isFinite)&&/^(Float|Int|Slider|ISlider|Rotation|Color|Seed)$/i.test(kind)){
              const fold=el(row,'details','archiveField');
              el(fold,'summary','',label+' · '+v.length+' values');
              fold.ontoggle=()=>{
                if(!fold.open||fold.children.length>1)return;
                v.forEach((x,j)=>control(fold,label+' '+(j+1),kind,meta,x,next=>v[j]=next));
              };
              return;
            }
            if(!simple){
              if(!linked&&port.anim&&Array.isArray(port.r)&&port.r.length<=120){
                const entries=port.r;
                if(entries.length&&entries.every(k=>Number.isFinite(k?.[0]?.[1])&&
                  (Number.isFinite(k[1])||typeof k[1]==='boolean'||Array.isArray(k[1])&&k[1].length<=4&&k[1].every(Number.isFinite)))){
                  const fold=el(row,'details','archiveField');
                  el(fold,'summary','',caption+' · '+entries.length+' keyframes');
                  fold.ontoggle=()=>{
                    if(!fold.open||fold.children.length>1)return;
                    for(const key of entries)control(fold,'Frame '+(key[0][1]+1),kind,meta,key[1],v=>key[1]=v);
                  };
                  if(!target&&port.attri)structured(row,caption+' · attributes',port.attri,x=>port.attri=x);
                  return;
                }
              }
              if(!linked&&!port.anim&&!port.global_use&&typeof v==='string'&&v.startsWith('{')){
                try{
                  const parsed=JSON.parse(v);
                  if(kind==='Gradient'&&Array.isArray(parsed?.keys)&&parsed.keys.length>0&&parsed.keys.length<=128&&
                     parsed.keys.every(k=>Number.isFinite(k?.time)&&Number.isInteger(k.value))){
                    const fold=el(row,'details','archiveField');
                    el(fold,'summary','',caption+' · Gradient stops');
                    const update=()=>{raw.d=JSON.stringify({...parsed,keys:parsed.keys.slice().sort((a,b)=>a.time-b.time)});};
                    fold.ontoggle=()=>{
                      if(!fold.open||fold.children.length>1)return;
                      control(fold,'Interpolation','EScroll',{options:['RGB','Step','HSV','OKLab','Linear RGB','HSV reverse','CMYK']},
                        parsed.type??0,x=>{parsed.type=x;update();});
                      const list=el(fold,'div');
                      const renderStops=()=>{
                        list.replaceChildren();
                        parsed.keys.forEach((stop,j)=>{
                          control(list,'Stop '+(j+1),'Color',null,stop.value,x=>{stop.value=x;update();});
                          control(list,'Position '+(j+1),'Slider',{bounds:[0,1,.01]},stop.time,x=>{stop.time=x;update();});
                          if(parsed.keys.length>1)button(list,'Remove stop '+(j+1),()=>{
                            if(!ready())return;
                            parsed.keys.splice(j,1);update();renderStops();
                          });
                        });
                        if(parsed.keys.length<128)button(list,'Add stop',()=>{
                          if(!ready())return;
                          parsed.keys.push({time:.5,value:parsed.keys.at(-1).value});update();renderStops();
                        });
                      };
                      renderStops();
                    };
                    if(!target&&port.attri)structured(row,caption+' · attributes',port.attri,x=>port.attri=x);
                    return;
                  }
                  if(parsed&&typeof parsed==='object'){
                    structured(row,caption+' · value',parsed,x=>raw.d=JSON.stringify(x));
                    if(!target&&port.attri)structured(row,caption+' · attributes',port.attri,x=>port.attri=x);
                    return;
                  }
                }catch{/* Non-JSON strings remain editable through the port. */}
              }
              const tag=linked?'connection':port.anim?'keyframes':port.global_use?'global binding':'value and options';
              if(target&&linked)el(row,'small','','Edit wiring in Graph');
              structured(target&&linked?extras:row,caption+' · '+tag,port,x=>{
                if(x.from_node!=null&&!refs.has(x.from_node))throw Error('Unknown source node');
                if(x.from_index!=null&&(!Number.isInteger(x.from_index)||x.from_index<0))throw Error('Invalid source output');
                n.inputs[i]=x;
              });
              return;
            }
            if(!target&&port.attri)structured(row,caption+' · attributes',port.attri,x=>port.attri=x);
            control(row,caption,kind,meta,v,x=>{raw.d=x;refresh();});
            if('unit' in port&&['Vec2','Vec3','Vec4','Position','Dimension'].includes(kind)){
              const unit=el(row,'label','socketValue','Relative units');
              const toggle=el(unit,'input');toggle.type='checkbox';toggle.checked=!!port.unit;
              toggle.onchange=()=>port.unit=typeof port.unit==='boolean'?toggle.checked:Number(toggle.checked);
            }

          });
          refresh();
          if(target){
            redraw=tuner(row,applyButton,()=>valid()?Desktop.reconcile(state.doc,data):null,spec?.sections);
            sheet.append(extras);
          }
        }
        if(target)populate();else row.ontoggle=populate;
      }
      if(target)renderNode(sheet,rows[0]);else search(rows,'Find node or number',renderNode);
    }catch(err){toast(err.message);}
  }
  // The assistant can browse the bundled examples without access to Vault.
  // Decode only the requested graph and return the same redacted view as chat.
  async function browse({query='',example_id,node_id}){
    const {examples}=await open();
    if(example_id===undefined){
      const words=String(query).toLowerCase().replace(/[_-]/g,' ').trim().split(/\s+/).slice(0,8);
      const found=[];
      examples.forEach((e,i)=>{
        const haystack=[e.title,e.section,...(e.types||[])].join(' ').replace(/[_-]/g,' ').toLowerCase();
        if(words.every(q=>haystack.includes(q)))found.push({example_id:i+1,title:e.title,section:e.section,nodes:e.size});
      });
      return {total:found.length,items:found.slice(0,24)};
    }
    if(!Number.isInteger(example_id)||example_id<1||example_id>examples.length)return {error:'Unknown example'};
    const e=examples[example_id-1];
    const data=await Desktop.read(Uint8Array.from(atob(e.body),c=>c.charCodeAt(0)));
    const result=Desktop.convert(data);
    const graph=ComposerTools.inspect(result.doc,node_id);
    return {example_id,title:e.title,outputMapped:result.outputMapped,mapped:result.count,total:e.size,graph};
  }
  return {gallery,catalog,inspect,tuner,dispose,browse};
})();
