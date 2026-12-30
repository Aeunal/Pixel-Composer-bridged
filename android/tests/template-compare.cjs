'use strict';
// Optional visual baseline. See STAGE-TEMPLATES.md for the canvas version.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createCanvas,ImageData}=require('@napi-rs/canvas');
const lib=path.resolve(process.argv[2]||path.join(__dirname,'../assets'));
const asset=name=>require(lib+'/'+name);
const Stage=asset('stage'),Engine=asset('engine');
const context={
  Stage,Engine,Effects:asset('effects'),Execution:asset('execution'),ImageData,
  document:{createElement:()=>createCanvas(1,1)},
  Vault:{binary:doc=>Engine.split(Engine.validate(doc),Engine.bytes)}
};
const Compositor=vm.runInNewContext(fs.readFileSync(lib+'/compositor.js','utf8')+'\nCompositor',context);

async function compare(){
  const {fx,core}=await Stage.ready(),data=[];
  for(const id of Object.keys(fx)){
    const d=Stage.template(id),rig=Stage.rig(id),frame=Math.floor(d.frames*.35);
    for(const c of [...rig.tracks,...d.tracks])c.shake=false;
    const reference=Stage.fxPlayer(rig.tracks[0]).read(frame).pixels;
    const scene=Compositor.create(d,core);
    const raw=scene.draw(frame).getContext('2d').getImageData(0,0,d.width,d.height).data;
    let changedPixels=0,diff=0,maxPixelSum=0;
    for(let i=0;i<raw.length;i+=4){
      let error=0;
      for(let j=i;j<i+4;j++)error+=Math.abs(raw[j]-reference[j]);
      if(error)changedPixels++;
      diff+=error;maxPixelSum=Math.max(maxPixelSum,error);
    }
    data.push({id,frame,changedPixels,mae:diff/raw.length,maxPixelSum});
    scene.clear();
  }
  console.log('Mean RGBA error',data.reduce((sum,r)=>sum+r.mae,0)/data.length);
  console.log(data.filter(x=>!x.changedPixels).length,'exact of',data.length);
  console.table(data.sort((a,b)=>b.mae-a.mae).slice(0,8));
  fs.writeFileSync(process.argv[3]||'template-errors.json',JSON.stringify(data,null,2)+'\n');
}
compare().catch(e=>{console.error(e);process.exitCode=1;});
