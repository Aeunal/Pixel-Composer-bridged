'use strict';
// The inspector owns its runner. Scrubbing and scans never write to the session.
const FxPanel=(()=>{
  const V=FxReview;
  const labels={final:'Final',base:'Base',light:'Light',alpha:'Alpha'};
  const num=v=>Number(v.toFixed(3));
  async function show(doc){
    panel('PixelFX comparison');
    const root=el(sheet,'div','fxReview'),note=el(root,'small','fxSummary','Loading reference library…');
    let generation=0,job,stopped=false,request;
    cancelTask=()=>{stopped=true;generation++;cancelAnimationFrame(request);job?.close();};
    try{
      const {fx}=await Stage.ready();
      if(stopped)return;
      const all=Object.entries(fx);
      const inputs=el(root,'div','fxPick');
      function control(parent,tag,name){
        const e=el(parent,tag);e.setAttribute('aria-label',name);return e;
      }
      const search=control(inputs,'input','Search references');search.placeholder='Find an effect or technique';search.type='search';
      const select=control(inputs,'select','Reference effect');
      const desc=el(root,'div','fxDesc');
      const header=el(root,'div','fxSummary');
      const view=el(root,'div','fxTriplet');
      const pictures=['PixelFX','Current graph','Difference'].map(name=>{
        const col=el(view,'div');el(col,'small','',name);return control(col,'canvas',name+' pixels');
      });
      const rail=el(root,'div','fxPick'),frame=control(rail,'input','Reference frame'),tick=el(rail,'small');
      frame.type='range';frame.min=0;frame.value=0;
      const bar=el(root,'div','fxPasses'),passes={};
      let selected='final',result;
      for(const [key,name] of Object.entries(labels)){
        passes[key]=button(bar,name,()=>{selected=key;draw();},'');
      }
      const metric=el(root,'div','fxMetric'),legend=el(root,'small','fxLegend','Pink missing  ·  Cyan extra  ·  Yellow changed');
      const scan=button(root,'Check all frames',start,'tile primary');
      const findings=el(root,'div','fxFindings');
      const layer=control(root,'select','Compare graph node');
      for(const n of doc.nodes){
        const label=n.label||Engine.types[n.type]?.title||n.type;
        el(layer,'option','','#'+n.id+' · '+label+(n.id===doc.output?' · Output':'')).value=n.id;
      }
      layer.value=doc.output;
      const options=el(root,'details','fxAudit');el(options,'summary','','Source and coverage');
      const details=el(options,'div');
      function args(){return {effect_id:select.value,node_id:+layer.value};}
      function draw(){
        if(!result)return;
        const images=V.picture(result,selected),[w,h]=job.info.reference_size;
        for(const [k,b] of Object.entries(passes))b.setAttribute('aria-pressed',k===selected);
        pictures.forEach((cv,i)=>{
          cv.width=w;cv.height=h;
          cv.getContext('2d').putImageData(new ImageData(images[i],w,h),0,0);
        });
        tick.textContent='F '+result.frame+' / '+frame.max;
        const diff=result.errors[selected];
        metric.textContent=diff.changed?diff.changed+' pixels differ · peak '+diff.peak+' at '+diff.peak_xy.join(', ')+' · MAE '+num(diff.mae):
          'No '+labels[selected].toLowerCase()+' differences at F'+result.frame;
        metric.classList.toggle('warn',!!diff.changed);
        legend.hidden=!diff.changed;
      }
      function seek(){
        if(!job)return;
        try{result=job.read(+frame.value);draw();}
        catch(e){metric.textContent=e.message;}
      }
      function reset(){
        generation++;cancelAnimationFrame(request);scan.dataset.running='false';scan.textContent='Check all frames';scan.disabled=true;
        job?.close();job=null;result=null;
        details.replaceChildren();findings.replaceChildren();desc.replaceChildren();
        header.textContent='';metric.textContent='';legend.hidden=true;
        for(const cv of pictures)cv.width=cv.width;
      }
      async function choose(){
        reset();const id=select.value,token=generation;
        if(!id){desc.textContent='No match. Try glow, sparkle, rig or fog.';return;}
        const mod=fx[id],q=V.record(id),m=mod.meta,proof=V.verified[id],map=V.map(id);
        el(desc,'strong','',proof?'Verified example available':'Reference only');
        if(proof&&V.canOpen(id))button(desc,'Open editable copy',()=>loadProject(V.example(id)),'');
        else if(proof)el(desc,'p','','The complete graph exceeds this device’s budget. Open Templates to edit the layers that fit.');
        el(details,'p','',m.desc);
        el(details,'p','','Raw effect · no backdrop, actor performance or camera shake. Preview uses native effect size.');
        if(map.needs_runtime.length)el(details,'p','','Review runtime dependencies · '+map.needs_runtime.join(', '));
        el(details,'p','',id+' · '+(mod.act?'Character performance available · ':'')+'Origin '+m.origin.join(', '));
        el(details,'p','',proof?.evidence||'No verified native example yet.');
        el(details,'p','','Default effect calls · '+(Object.entries(q.calls).map(([k,n])=>k+' × '+n).join(' · ')||'Direct row writes'));
        if(q.helpers.length)el(details,'p','','Imported helpers · '+q.helpers.join(', '));
        if(q.children.length)el(details,'p','','Uses · '+q.children.join(', '));
        el(details,'p','','Candidate nodes · '+([...new Set(Object.values(map.candidates).filter(Boolean))].join(', ')||'Review custom helpers'));
        if(map.unmapped.length)el(details,'p','','Unmapped · '+map.unmapped.join(', '));
        try{
          const next=await V.open(doc,args());
          if(stopped||token!==generation){next.close();return;}
          job=next;frame.max=q.frames-1;frame.value=0;
          const bindings=Object.entries(job.info.options).map(([k,v])=>k+' '+v);
          header.textContent=[m.size.join(' × '),q.frames+' frames',m.loop?'Loop':'One shot',...bindings].join(' · ');
          for(const warning of job.info.warnings)el(details,'p','',warning);
          if(job.info.warnings.length)header.textContent+=' · '+job.info.warnings[0];
          scan.disabled=false;seek();
        }catch(e){if(token===generation)metric.textContent=e.message;}
      }
      async function start(){
        if(scan.dataset.running==='true'){
          generation++;scan.dataset.running='false';scan.textContent='Check all frames';
          findings.textContent='Check cancelled';return;
        }
        const token=++generation;
        scan.dataset.running='true';scan.textContent='Stop check';findings.replaceChildren();
        try{
          const report=await V.scan(doc,args(),(done,total)=>{scan.textContent='Stop check · '+done+' / '+total;},()=>stopped||token!==generation);
          if(token!==generation)return;
          el(findings,'strong','',report.matching+' / '+report.tested+' frames match'+(report.exact?' · Exact':''));
          for(const [k,p] of Object.entries(report.passes))if(p.changed_frames){
            const w=p.worst;
            button(findings,labels[k]+' · '+p.changed_frames+' frames · worst F'+w.frame+' · '+w.changed+' px',()=>{
              frame.value=w.frame;selected=k;seek();view.scrollIntoView({block:'center'});
            },'');
          }
          if(report.seam)el(findings,'small','','Wrap MAE · reference '+num(report.seam.reference)+' · graph '+num(report.seam.draft));
          el(findings,'small','','Comparison time · '+num(report.timing_ms.mean)+' ms/frame');
          if(report.first_difference){
            selected=report.first_difference.passes.includes('final')?'final':report.first_difference.passes[0];
            frame.value=report.first_difference.frame;seek();
          }
        }catch(e){if(token===generation)findings.textContent=e.message;}
        finally{if(token===generation){scan.dataset.running='false';scan.textContent='Check all frames';}}
      }
      function filter(){
        const desired=select.value||V.keyFor(doc);
        select.replaceChildren();
        for(const [id,m] of all)if(V.matches(id,m,search.value))el(select,'option','',m.meta.name+' · '+id.split('/')[0]).value=id;
        if([...select.options].some(o=>o.value===desired))select.value=desired;
        note.textContent=select.options.length+' / '+all.length+' references · '+Object.keys(V.verified).length+' verified graphs · 30 fps';
        choose();
      }
      search.oninput=filter;select.onchange=layer.onchange=choose;
      frame.oninput=()=>{cancelAnimationFrame(request);request=requestAnimationFrame(seek);};
      filter();
    }catch(e){note.textContent='Could not load PixelFX. '+e.message;}
  }
  return {show};
})();
