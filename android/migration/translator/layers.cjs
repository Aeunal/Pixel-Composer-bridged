'use strict';
// Build editable subgraphs for the metal layers. Only original draw calls
// with the reviewed bounds contribute to the independent reference frame.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const E=require('../../assets/engine'),S=require('../../assets/stage'),translate=require('./shade.cjs');
const cases=[
  ['hologram',[['draw','Projector housing',[-16,-8,16,2]]]],
  ['energy-core',[['plinth','Metal plinth',[-30,-10,30,2]],['draw','Emitter cap',[-15,-71,15,-64]]]]
];
(async()=>{
  const {core,fx}=await S.ready();
  for(const [slug,parts] of cases){
    const id='scifi/'+slug,mod=fx[id],{name,size:[w,h],origin:[x,y],options,duration}=mod.meta;
    const src=fs.readFileSync(path.join(__dirname,'../../assets/pixelfx/src/fx',id+'.js'),'utf8');
    const doc={...E.blank(w,h),title:name+' · Metal layers',nodes:[],points:[{name:'Origin',x,y}],fps:30,frames:Math.round(duration*30),loop:true};
    const inks=Object.fromEntries(options.metal.map((c,i)=>['c'+i,c]));
    for(const [entry,label] of parts){
      const node=E.node(doc.nodes.length+1,'math_field',[],{originX:x,originY:y,...inks});
      node.label=label;
      node.field=translate(src,{entry,palette:'H'});
      doc.nodes.push(node);
      if(doc.nodes.length>1)doc.nodes.push({...E.node(doc.nodes.length+1,'blend',[doc.output,node.id]),label:'Housing layers'});
      doc.output=doc.nodes.length;
    }
    E.validate(doc);
    const frame=core.createFrame(w,h);
    const brush=new core.Painter(frame).place(x,y);
    const seen=[];
    const painter=new Proxy({shade(...args){
      const i=parts.findIndex(([, ,box])=>box.every((v,j)=>args[j]===v));
      if(i<0)return;
      seen.push(i);brush.shade(...args);
    }},{get:(target,k)=>target[k]||(()=>{})});
    for(const seed of [options.seed,7,42]){
      const custom=seed===42;
      const metal=custom?['#ffddba','#b14ca0','#136462','#1b2635','#dceabc','#ffffff']:options.metal;
      const draft=structuredClone(doc);
      for(const n of draft.nodes)if(n.type==='math_field')metal.forEach((v,i)=>n.p['c'+i]=v);
      const pixels=Buffer.from(E.render(draft).get(draft.output));
      assert(pixels.some(v=>v));
      let t=0;
      for(let i=0;i<doc.frames;i++,t+=1/30){
        seen.length=0;core.clearFrame(frame);
        mod.draw(painter,t,{...options,metal,seed});
        assert.deepEqual(seen,parts.map((_,i)=>i));
        assert(pixels.equals(Buffer.from(frame.color.buffer)),slug+' frame '+i);
      }
    }
    const file=path.join(__dirname,slug+'-metal.pcm.json'),json=JSON.stringify(doc,null,2)+'\n';
    if(process.argv.includes('--write'))fs.writeFileSync(file,json);
    else assert.equal(fs.readFileSync(file,'utf8'),json);
    console.log(id,parts.length,'layers',doc.frames*3,'exact source comparisons');
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
