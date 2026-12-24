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
  // Work on a detached graph. Never interpret expressions or run embedded code.
  async function inspect(original,title,back,focus){
    try{
      const {nodes}=await open();
      const index=new Map(nodes.map(n=>[n.key.toLowerCase(),n]));
      const data=JSON.parse(JSON.stringify(original));
      const refs=new Map(data.nodes.map((n,i)=>[n.id,i+1]));
      const rows=data.nodes.map((n,i)=>({n,text:(i+1)+' · '+n.type+' '+(n.name||'')}));
      if(rows[focus])rows.unshift(...rows.splice(focus,1));
      panel('Original graph');
      button(sheet,'Back without changes',back);
      el(sheet,'p','','Edit static inputs in a copy. Opening it regenerates mobile nodes from the desktop graph. Mobile-only edits stay in the current project.');
      button(sheet,'Open edited copy',async()=>{
        try{
          const d=Desktop.convert(data).doc;d.title=title.slice(0,40);
          await loadProject(d);
        }catch(err){toast(err.message);}
      },'tile primary');
      if(data.attributes)button(sheet,'Export desktop copy',()=>deliver('pxc',new TextEncoder().encode(JSON.stringify(data))));
      search(rows,'Find node or number',(list,{n,text})=>{
        const row=el(list,'details','archiveRow');
        el(row,'summary','',text+(n.id!=null&&n.id===data.previewNode?' · Output':''));
        if(n===data.nodes[focus])row.open=true;
        const spec=index.get(String(n.type).toLowerCase());
        row.ontoggle=()=>{
          if(!row.open||row.children.length>1)return;
          el(row,'p','',spec?.desc||String(n.type));
          if(!Array.isArray(n.inputs))return;
          n.inputs.forEach((port,i)=>{
            if(!port)return;
            const [label,kind]=spec?.ports[i]||['Input',''];
            const caption=i+' · '+label;
            if(port.from_node!=null){
              el(row,'p','',caption+' ← #'+(refs.get(port.from_node)??'?')+' / '+(port.from_index??0));return;
            }
            const raw=port.r??port.raw_value,v=raw?.d;
            if(v==null||kind==='Surface'){
              el(row,'small','',caption+(port.anim?' · animated':' · unset')+'\n');return;
            }
            const simple=Number.isFinite(v)||typeof v==='boolean'||typeof v==='string'&&v.length<2000||
              Array.isArray(v)&&v.length>0&&v.length<=6&&v.every(Number.isFinite);
            if(!simple||port.anim||port.global_use){
              el(row,'small','',caption+' · retained\n');return;
            }
            const group=el(row,'label','archiveField',caption);
            const values=Array.isArray(v)?v:[v];
            values.forEach((value,k)=>{
              const input=el(group,'input');
              input.type=typeof value==='boolean'?'checkbox':'text';
              input.checked=!!value;input.value=String(value);
              input.onchange=()=>{
                let next=input.value;
                if(typeof value==='boolean')next=input.checked;
                if(typeof value==='number'){
                  if(!next.trim()||!Number.isFinite(Number(next))){
                    input.value=String(Array.isArray(v)?v[k]:raw.d);toast('Enter a finite number');return;
                  }
                  next=Number(next);
                }
                if(Array.isArray(v))v[k]=next;else raw.d=next;
              };
            });
          });
        };
      });
    }catch(err){toast(err.message);}
  }
  return {gallery,catalog,inspect};
})();
