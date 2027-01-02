'use strict';
// Compare an unregistered graph without enabling it in the editor.
const fs=require('node:fs'),E=require('../assets/engine'),V=require('../assets/fx-review');
async function compare(id,file,seedKey,seed){
  const doc=E.validate(JSON.parse(fs.readFileSync(file,'utf8')));
  const options={effect_id:id};
  if(seedKey){
    if(!Object.hasOwn(doc.variables||{},seedKey))throw Error('Unknown seed variable '+seedKey);
    if(seed!==undefined)doc.variables[seedKey]=[Number(seed)];
    options.seed=doc.variables[seedKey][0];
    E.validate(doc);
  }
  const job=await V.open(doc,options);
  try{
    const {reference_frames:frames,reference_size:[width],warnings}=job.info;
    const passes=Object.fromEntries(V.channels.map(k=>[k,{pixels:0,frames:0}]));
    let matching=0;
    for(let frame=0;frame<frames;frame++){
      const {errors,reference,draft}=job.read(frame);
      let exact=true;
      for(const k of V.channels){
        if(!errors[k].changed)continue;
        exact=false;
        const p=passes[k];
        p.frames++;p.pixels+=errors[k].changed;
        if(p.first)continue;
        const a=reference[k],b=draft[k];
        const offset=a.findIndex((v,i)=>v!==b[i]&&(k!=='light'||i%4!==3)&&(k!=='alpha'||i%4===3));
        if(offset<0)throw Error('Missing difference on '+k);
        const i=Math.floor(offset/4);
        const rgba=data=>Array.from(data.subarray(i*4,i*4+4));
        p.first={frame,x:i%width,y:Math.floor(i/width),reference:rgba(a),draft:rgba(b)};
      }
      if(exact)matching++;
    }
    console.log(JSON.stringify({id,seed:options.seed,matching,frames,warnings,passes}));
    if(matching!==frames||warnings.length)process.exitCode=1;
  }finally{job.close();}
}
const [id,file,key,...seeds]=process.argv.slice(2);
(async()=>{
  if(!id||!file)throw Error('Expected effect ID, graph path and optional seed variable followed by seeds');
  for(const seed of seeds.length?seeds:[undefined])await compare(id,file,key,seed);
})().catch(error=>{console.error(error);process.exitCode=2;});
