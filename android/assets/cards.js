'use strict';
// Bundled card widgets. A model supplies data, never markup or event handlers.
const Cards=(()=>{
  function color(host,initial,change,label='Custom color'){
    let current=initial;
    const row=el(host,'div','rgbBar'),chip=el(row,'span','colorChip');
    const picker=el(row,'input');picker.type='color';picker.setAttribute('aria-label',label);
    const hex=el(row,'input');hex.maxLength=7;hex.setAttribute('aria-label',label+' hex');
    const sliders=el(host,'div','rgbSliders');
    const ranges=['Red','Green','Blue'].map(name=>{
      const line=el(sliders,'label','rgbLine',name),s=el(line,'input'),value=el(line,'span');
      s.type='range';s.min=0;s.max=255;s.setAttribute('aria-label',label+' '+name);
      s.oninput=()=>use('#'+ranges.map(r=>(+r.s.value).toString(16).padStart(2,'0')).join(''));
      return {s,value};
    });
    function set(v){
      current=v;picker.value=v;chip.style.background=v;hex.value=v;hex.setCustomValidity('');
      ranges.forEach(({s,value},i)=>value.textContent=s.value=parseInt(v.slice(1+2*i,3+2*i),16));
    }
    function use(v){set(v);change(v);}
    picker.oninput=()=>use(picker.value);
    hex.oninput=()=>{
      if(/^#[0-9a-f]{6}$/i.test(hex.value))use(hex.value);
      else hex.setCustomValidity('Enter #RRGGBB');
    };
    hex.onblur=()=>set(current);set(initial);
    return {set,use,get:()=>current};
  }
  function ramp(host,values,change){
    const box=el(host,'div','rampStops');
    let stops=values.slice(),selected=0;
    const samples=el(box,'div','rampSamples');
    const tools=el(box,'div','rampActions');
    const add=button(tools,'Add color',()=>{
      const left=stops[selected],right=stops[selected+1]||left;
      const mid='#'+[1,3,5].map(i=>Math.round((parseInt(left.slice(i,i+2),16)+parseInt(right.slice(i,i+2),16))/2).toString(16).padStart(2,'0')).join('');
      stops.splice(++selected,0,mid);sync();change(stops.slice());
    },'');
    const remove=button(tools,'Remove',()=>{
      stops.splice(selected,1);selected=Math.min(selected,stops.length-1);sync();change(stops.slice());
    },'');
    button(tools,'Reverse',()=>{stops.reverse();selected=stops.length-1-selected;sync();change(stops.slice());},'');
    const editor=color(box,stops[0],v=>{stops[selected]=v;samples.children[selected].style.background=v;change(stops.slice());});
    function sync(){
      samples.replaceChildren();
      stops.forEach((v,i)=>{
        const b=button(samples,'',()=>{selected=i;sync();},'');
        b.style.background=v;b.setAttribute('aria-pressed',String(i===selected));b.setAttribute('aria-label','Color '+(i+1));
      });
      add.disabled=stops.length>=12;remove.disabled=stops.length<=2;editor.set(stops[selected]);
    }
    sync();return v=>{selected=0;stops=v.slice();sync();};
  }
  function inspector(n){
    const endpoints=Engine.rampKeys(n);
    if(!endpoints)return;
    panel('Color palette');
    let stops=n.colorRamp||endpoints.map(k=>n.p[k]);
    el(sheet,'p','','The palette replaces both endpoint colors in the mobile render. Remove it to use the original values and keys.');
    ramp(sheet,stops,v=>stops=v);
    button(sheet,'Apply palette',()=>edit(()=>{n.colorRamp=stops.slice();}),'tile primary');
    if(n.colorRamp)button(sheet,'Use original colors',()=>edit(()=>{delete n.colorRamp;}));
  }
  function decision(host,actions,item,finish,manual){
    const c=item.choice,box=el(host,'section','liveTune questionCard');
    el(box,'strong','decisionTitle',c.sets?'Choose a palette':'Your decision');
    el(box,'div','liveQuestion',c.question);
    let active=c.recommended,custom,choose;
    const rows=c.options.map((option,i)=>{
      const b=button(box,'',()=>{manual();select(i);},'decision');
      el(b,'span','',option);
      if(i===c.recommended)el(b,'small','','Recommended');
      if(c.sets){
        const strip=el(b,'div','colorStrip');
        c.sets[i].forEach(v=>el(strip,'span').style.background=v);
      }
      return b;
    });
    const palettes=c.sets?.map(a=>a.slice());
    const field=el(box,'textarea','customOption');
    field.placeholder='Or write your own choice…';field.maxLength=800;
    field.setAttribute('aria-label','Custom answer');field.rows=2;
    field.oninput=()=>{manual();select(field.value.trim()?-1:active<0?c.recommended:active);};
    if(c.sets){
      const details=el(box,'details','customColors');el(details,'summary','','Customize palette');
      details.ontoggle=()=>{if(details.open)manual();};
      custom=ramp(details,palettes[active],v=>{manual();palettes[active]=v;apply();});
    }
    const row=el(actions,'div','liveActions');
    button(row,'Discard',()=>finish(item,'discard'),'');
    choose=button(row,'Use & continue',()=>finish(item,'continue'),'primary');
    function select(i){
      active=i;
      rows.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      if(i>=0){field.value='';custom?.(palettes?.[i]);}
      if(c.sets)field.nextElementSibling?.toggleAttribute('hidden',i<0);
      apply();
    }
    function apply(){
      item.answer=active<0?field.value.trim():c.options[active];
      item.after=item.draft;
      if(palettes&&active>=0){
        const colors=palettes[active];
        item.after={...item.draft,nodes:item.draft.nodes.map(n=>n.id===c.node_id?{...n,colorRamp:colors.slice()}:n)};
        item.answer+=' · #'+c.node_id+' '+colors.join(' ');
        const strip=rows[active].querySelector('.colorStrip');
        strip.replaceChildren();colors.forEach(v=>el(strip,'span').style.background=v);
      }
      choose.textContent=active<0?'Send answer':'Use & continue';
      item.player.draw();
    }
    if(item.changes.length){
      const detail=el(box,'details');
      el(detail,'summary','',item.changes.length+' staged changes included');
      for(const v of item.changes)el(detail,'div','delta',(v.id?'#'+v.id+' ':'')+v.field+' → '+JSON.stringify(v.after));
    }
    select(active);
    return box;
  }
  return {color,inspector,decision};
})();
