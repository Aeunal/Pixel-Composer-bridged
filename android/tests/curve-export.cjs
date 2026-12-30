'use strict';
// Optional release test for the stage renderer and both export paths.
// Use the same @napi-rs/canvas version as template-compare.cjs.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createCanvas,ImageData}=require('@napi-rs/canvas');
const lib=path.resolve(process.argv[2]||path.join(__dirname,'../assets'));
const asset=name=>require(lib+'/'+name);
const Stage=asset('stage'),Engine=asset('engine'),Streams=asset('streams');
const context={
  Stage,Engine,Effects:asset('effects'),Execution:asset('execution'),ImageData,
  document:{createElement:()=>createCanvas(1,1)},
  Vault:{binary:doc=>Engine.split(Engine.validate(doc),Engine.bytes)}
};
const Compositor=vm.runInNewContext(fs.readFileSync(lib+'/compositor.js','utf8')+'\nCompositor',context);

async function check(){
  const {core}=await Stage.ready();
  for(const name of ['Curved-Flight','Pen-Fireball']){
    const doc=Stage.validate(require('../examples/'+name+'.pcm.json')),frames=[];
    const once=async(kind,seek)=>{
      const job=Compositor.create(structuredClone(doc),core);
      if(seek)for(const f of [61,17,54,5,72,38,1])job.draw(f);
      const parts=[];
      await Streams.render({doc,kind,profile:Engine.limits,readPixels:i=>{
        const frame=job.draw(i).getContext('2d').getImageData(0,0,doc.width,doc.height).data;
        if(!seek&&kind==='gif')frames.push(Buffer.from(frame));
        else assert.ok(frames[i].equals(Buffer.from(frame)),name+' frame '+i+' changed');
        return frame;
      }},()=>{},()=>false,p=>parts.push(Buffer.from(p)));
      job.clear();
      return Buffer.concat(parts);
    };
    for(const kind of ['gif','sheet']){
      const bytes=await once(kind,false);
      assert.ok(bytes.length&&bytes.equals(await once(kind,true)));
      console.log(name,kind,doc.frames,'frames and',bytes.length,'bytes matched after seeking');
    }
  }
}
check().catch(e=>{console.error(e);process.exitCode=1;});
