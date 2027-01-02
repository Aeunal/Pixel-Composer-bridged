'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const E=require('../../../assets/engine'),S=require('../../../assets/stage'),Execution=require('../../../assets/execution');
const compile=require('./translate.cjs');
const fixtures=[
 ['lightning/spark-arc','p.rect(-18',{},'Stand base'],
 ['lightning/spark-arc','p.line(-18',{},'Stand highlight'],
 ['shadow/shadow-flames','p.ellipse(0, 0.5',{entry:'drawBack'},'Scorched floor'],
 ['ui/damage-number','p.circle(0, -4',{entry:'draw'},'Burst heart'],
 ['ui/damage-number','p.ring(0, -4',{entry:'draw'},'Expanding ring']
];
const code='export function draw(p,t){p.line(0,0,t,8,WHITE);}';
for(const bad of [
 code.replace('t,8','unknown(t),8'),code.replace('p.line','while(t) p.line'),
 code.replace('WHITE','unknownColor'),code.replace('p.line','p.beam'),code.replace('p.line','t && p.line')
])assert.throws(()=>compile(bad,{line:1}));
function document(meta,compiled,title){
 const [width,height]=meta.size,[originX,originY]=meta.origin;
 const doc={...E.blank(width,height),title,fps:30,frames:Math.round(meta.duration*30),loop:meta.loop,points:[{name:'Origin',x:originX,y:originY}]};
 const palette=Object.fromEntries(compiled.colors.map((ink,i)=>['c'+i,ink]));
 doc.nodes=[E.node(1,'math_field',[],{...palette,originX,originY})];
 doc.nodes[0].field=compiled.field;
 return E.validate(doc);
}
function checkLines(core){
 const meta={size:[40,40],origin:[20,20],duration:1/30,loop:false};
 let count=0;
 for(const dx of [-8,-5,-2,0,2,5,8])for(const dy of [-8,-5,-2,0,2,5,8]){
   const source=`export function draw(p,t){p.line(-1.4,.2,${dx+.6},${dy+.4},u=>u<.5?WHITE:C[0],u=>.75+u*.2);}`;
   const compiled=compile(source,{line:1,palettes:{C:['#234650']}});
   const doc=document(meta,compiled,'Octant raster check');
   const expected=core.createFrame(40,40),p=new core.Painter(expected);
   p.place(20,20);
   p.line(-1.4,.2,dx+.6,dy+.4,u=>u<.5?core.WHITE:core.hex('#234650'),u=>.75+u*.2);
   assert.deepEqual(E.render(doc).get(doc.output),new Uint8ClampedArray(expected.color.buffer),`endpoint ${dx},${dy}`);
   count++;
 }
 console.log(count+' sloped, axis and coincident endpoint comparisons');
}
(async()=>{
 const {core,fx}=await S.ready();
 checkLines(core);
 for(const [id,needle,cfg,title] of fixtures){
   const mod=fx[id],meta=mod.meta,[w,h]=meta.size,[x,y]=meta.origin;
   const source=fs.readFileSync(path.resolve(__dirname,'../../../assets/pixelfx/src/fx',id+'.js'),'utf8');
   const line=source.split('\n').findIndex(text=>text.includes(needle))+1;
   assert.ok(line,needle);
   let samples=0,writes=0;
   let shipped;
   for(const palette of [meta.options.palette,['#350913','#81304c','#b59e0f','#ce873f','#ebbb28','#ffc15f','#fff2aa','#ffffff']]){
     const fitted=core.fit(palette,8).map(core.toHex);
     const compiled=compile(source,{line,palettes:{C:fitted},...cfg});
     const doc=document(meta,compiled,title);
     shipped??=doc;
     const original=core.createFx(mod,{x,y,palette}),base=core.createFrame(w,h),isolated=core.createFrame(w,h);
     const method=core.Painter.prototype[compiled.kind],painter=new core.Painter(isolated);
     const run=new Execution();run.device=null;
     let calls=0;
     core.Painter.prototype[compiled.kind]=function(...args){
       const stack=new Error().stack.split('\n')[2];
       if(stack.includes('/'+id+'.js:'+line+':')){
         calls++;
         painter.place(this.tx,this.ty,this.fx===-1);
         method.call(painter,...args);
       }
       return method.call(this,...args);
     };
     try{
       for(let frame=0;frame<doc.frames;frame++){
         core.clearFrame(base);core.clearFrame(isolated);calls=0;
         original.draw(base);
         assert.ok(calls<=1,id+' selected more than one invocation');
         writes+=calls;
         run.visit(doc,frame,[doc.output],E.limits,(_,version,get)=>{
           assert.deepEqual(get(),new Uint8ClampedArray(isolated.color.buffer),id+' '+compiled.kind+' frame '+frame);
         });
         samples++;
         original.update(1/30);
       }
     }finally{
       core.Painter.prototype[compiled.kind]=method;
       run.clear();
     }
   }
   assert.ok(writes,title+' never executed');
   const file=path.join(__dirname,title.toLowerCase().replaceAll(' ','-')+'.pcm.json');
   if(process.argv.includes('--write'))fs.writeFileSync(file,JSON.stringify(shipped,null,2)+'\n');
   else assert.deepEqual(require(file),shipped,title+' generated graph drift');
   console.log(id,title,samples+' exact frames',writes+' calls');
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
