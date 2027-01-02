'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const E=require('../../assets/engine'),V=require('../../assets/fx-review'),S=require('../../assets/stage'),M=require('../../assets/motion');
const translate=require('./shade.cjs');
const examples=require('./catalog.cjs'),manual=require('./manual.json');
(async()=>{
 const {core,fx}=await S.ready();
 for(const [slug,nodeId,inputs,variants,config] of examples){
   const id=(config?.category||'projectiles')+'/'+slug,mod=fx[id];
   const source=fs.readFileSync(path.join(__dirname,'../../assets/pixelfx/src/fx',id+'.js'),'utf8');
   const field=translate(source,{inputs,...config});
   console.log(slug,field.length);
   for(const opts of variants){
     const original=V.recipe(id,opts),doc=structuredClone(original);
     const node=doc.nodes.find(n=>n.id===nodeId);
     assert.equal(node.field,field,'Production field is stale');
     original.nodes.find(n=>n.id===nodeId).field=manual[slug].join('\n');
     E.validate(doc);
     const job=await V.open(doc,{effect_id:id});
     try{
       const f=core.createFrame(doc.width,doc.height);
       const painter=new core.Painter(f).place(...mod.meta.origin);
       let calls=0;
       const isolated=new Proxy({shade(...args){
         if(config?.box&&!config.box.every((v,j)=>args[j]===v))return;
         calls++;painter.shade(...args);
       }},{get:(o,k)=>o[k]||(()=>{})});
       let t=0;
       for(let i=0;i<doc.frames;i++,t+=1/30){
         core.clearFrame(f);
         mod.draw(isolated,t,{...mod.meta.options,...opts});
         assert.equal(calls,i+1,'Expected the selected shade once per frame');
         const pixels=d=>{
           const sampled=M.sample(d,i);
           sampled.nodes=sampled.nodes.filter(n=>n.id===nodeId);
           sampled.output=nodeId;
           return Buffer.from(E.render(sampled).get(nodeId));
         };
         const actual=pixels(doc);
         assert(actual.equals(Buffer.from(f.color.buffer)),slug+' source layer '+i);
         assert(actual.equals(pixels(original)),slug+' manual layer '+i);
       }
       for(const i of [...Array(doc.frames).keys(),doc.frames-1,0,7,2,11,3]){
         const {errors}=job.read(i);
         for(const k of V.channels)assert.equal(errors[k].changed,0,slug+' '+i+' '+k);
       }
       console.log(opts,doc.frames,'exact');
       if(process.argv[2]&&!Object.keys(opts).length)fs.writeFileSync(path.join(process.argv[2],slug+'.pcm.json'),JSON.stringify(doc,null,2)+'\n');
     }finally{job.close();}
   }
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
