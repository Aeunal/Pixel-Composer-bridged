'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {translate}=require('./beat.cjs');
const Engine=require('../../../assets/engine'),Stage=require('../../../assets/stage'),Execution=require('../../../assets/execution');
const original=path.join(__dirname,'../../../assets/pixelfx/src/fx/projectiles/laser-bolt.js');
const source=fs.readFileSync(original,'utf8');
async function verify(){
  const {core}=await Stage.ready();
  const mod=await import(pathToFileURL(original));
  let compared=0;
  const cases=[20,40,56,80].flatMap(length=>[2,7,42].map(seed=>({length,seed})));
  cases.push({length:53,seed:93,palette:['#122334','#f65501','#926fc2','#21f299','#eb87e5']});
  for(const options of cases){
    const {length,seed}=options;
    const authored=translate(source,mod.meta,options);
    const doc=Engine.validate(JSON.parse(JSON.stringify(authored)));
    const [w,h]=mod.meta.size,[x,y]=mod.meta.origin;
    const frame=core.createFrame(w,h),p=new core.Painter(frame),run=new Execution();
    run.device=null;
    const recollections=[];
    let t=0;
    for(let i=0;i<doc.frames;i++){
      core.clearFrame(frame);
      p.reset().place(x,y);
      let ended=false;
      mod.draw({
        line:(...args)=>{if(!ended)p.line(...args);},
        glow:(...args)=>{if(!ended)p.glow(...args);},
        shade:()=>{ended=true;},dot:()=>{},px:()=>{},glowLine:()=>{}
      },t,{...mod.meta.options,...options});
      t+=1/30;
      const expected=core.composite(frame,new Uint8ClampedArray(w*h*4));
      run.visit(doc,i,[doc.output],Engine.limits,(_,__,read)=>{
        const actual=read(),pair=Engine.lighting.split(actual);
        assert.deepEqual(pair.base,new Uint8ClampedArray(frame.color.buffer),'base '+JSON.stringify({seed,length,i}));
        assert.deepEqual(pair.light,new Uint8ClampedArray(frame.light.buffer),'light '+JSON.stringify({seed,length,i}));
        assert.deepEqual(actual,expected,'final '+JSON.stringify({seed,length,i}));
        recollections.push(actual.slice());
      });
      compared++;
    }
    for(const i of [14,4,0,9,1,7])run.visit(doc,i,[doc.output],Engine.limits,(_,__,read)=>assert.deepEqual(read(),recollections[i]));
    run.clear();
  }
  const graph=translate(source,mod.meta);
  const rule=graph.nodes.find(n=>n.type==='particle_rule');
  assert.match(rule.field,/r0/);
  const widened=translate(source.replace('r.range(150, 230)','r.range(180, 230)'),mod.meta);
  assert.notEqual(rule.field,widened.nodes.find(n=>n.type==='particle_rule').field);
  assert.throws(()=>translate(source.replace('p.line(x0, y','p.rect(x0, y'),mod.meta),/Unsupported/);
  const file=path.join(__dirname,'laser-bolt-tail.pcm.json');
  const json=JSON.stringify(graph,null,2)+'\n';
  if(process.argv.includes('--write'))fs.writeFileSync(file,json);
  else assert.equal(fs.readFileSync(file,'utf8'),json,'Generated graph is stale');
  console.log(compared+' isolated beat-tail frames exact across base, light and final, plus '+(compared/15*6)+' shuffled graph reads');
}
verify().catch(err=>{console.error(err);process.exitCode=1;});
