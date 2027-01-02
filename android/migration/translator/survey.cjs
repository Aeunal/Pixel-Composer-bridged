'use strict';
// A syntactic candidate count, not evidence of parity or complete migration.
const fs=require('node:fs'),path=require('node:path');
const S=require('../../assets/stage'),translate=require('./shade.cjs');
(async()=>{
  const {fx}=await S.ready(),candidates=[],blocked={};
  let direct=0;
  for(const id of Object.keys(fx)){
    const src=fs.readFileSync(path.join(__dirname,'../../assets/pixelfx/src/fx',id+'.js'),'utf8');
    if(!/\.shade\s*\(/.test(src))continue;
    direct++;
    try{
      translate(src,{inputs:{length:'size',size:'size',teeth:'width',seed:'seed'},
        ...(id==='projectiles/bullet-tracer'?{palette:'F',offset:1}:{})});
      candidates.push(id);
    }catch(e){
      const reason=e.message.replace(/^Line \d+: /,'');
      (blocked[reason]??=[]).push(id);
    }
  }
  console.log(JSON.stringify({total:Object.keys(fx).length,direct,candidates,blocked},null,2));
})().catch(err=>{console.error(err);process.exitCode=1;});
