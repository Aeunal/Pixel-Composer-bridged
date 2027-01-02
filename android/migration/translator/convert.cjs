'use strict';
// Run generators in separate processes so graph factories cannot cache old fields.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const write=process.argv.includes('--write');
const run=(script,...args)=>execFileSync(process.execPath,[...process.execArgv,path.resolve(__dirname,script),...args],{stdio:'inherit'});
const flags=write?['--write']:[];
run('generate.cjs',...flags);
run('layers.cjs',...flags);
run('guards.cjs');
const out=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'pcm-shade-'));
try{
  run('check.cjs',out);
  for(const [slug,,,,config] of require('./catalog.cjs')){
    const src=path.join(out,slug+'.pcm.json');
    const name=slug.replace(/(^|-)[a-z]/g,v=>v.toUpperCase())+'.pcm.json';
    const file=path.join(__dirname,'../../examples',name);
    if(write)fs.copyFileSync(src,file);
    else require('node:assert/strict').deepEqual(JSON.parse(fs.readFileSync(file)),JSON.parse(fs.readFileSync(src)),name);
    if(process.argv.includes('--stage'))run('../../tests/fx-stages.cjs',path.resolve(__dirname,'../../assets'),(config?.category||'projectiles')+'/'+slug);
  }
}finally{fs.rmSync(out,{recursive:true,force:true});}
