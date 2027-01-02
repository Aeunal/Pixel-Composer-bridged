'use strict';
// Discover candidate layers, never promote an effect based on syntax alone.
const fs=require('node:fs'),path=require('node:path');
const S=require('../../assets/stage'),translate=require('./shade.cjs');
const catalog=require('./catalog.cjs');
(async()=>{
  const {fx}=await S.ready(),candidates=[],blocked={};
  let direct=0;
  for(const id of Object.keys(fx)){
    const src=fs.readFileSync(path.join(__dirname,'../../assets/pixelfx/src/fx',id+'.js'),'utf8');
    if(!/\.shade\s*\(/.test(src))continue;
    direct++;
    const binding=catalog.find(([slug,,,,config])=>(config?.category||'projectiles')+'/'+slug===id);
    const attempts=new Set(['draw',...translate.entries(src)]);
    const layers=[];
    let first;
    for(const entry of attempts){
      for(const palette of ['C','H','F','ST','P','A']){
        const spec=binding&&entry==='draw'?{inputs:binding[2],...binding[4]}:
          {entry,palette,inputs:{length:'size',size:'size',teeth:'width',seed:'seed'}};
        try{
          translate(src,spec);
          layers.push({entry,palette:spec.palette||'C'});
          break;
        }catch(e){first??=e.message.replace(/^Line \d+: /,'');}
      }
    }
    if(layers.length)candidates.push({id,layers});
    else (blocked[first]??=[]).push(id);
  }
  console.log(JSON.stringify({total:Object.keys(fx).length,direct,candidates,blocked},null,2));
})().catch(err=>{console.error(err);process.exitCode=1;});
