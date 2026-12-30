// Workload timings on the current runner. Cache invariants are hard checks.
// Compare wall-clock numbers only between similar machines.
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const E=require('../assets/engine.js');
const Execution=require('../assets/execution.js');
const fs=require('node:fs');
const results=[];
function timing(operation,runs=12){
  const values=[];
  for(let i=0;i<runs+2;i++){
    const start=performance.now();
    operation(i);
    if(i>=2)values.push(performance.now()-start);
  }
  values.sort((a,b)=>a-b);
  return {median:+values[Math.floor(runs/2)].toFixed(3),p95:+values[Math.ceil(runs*.95)-1].toFixed(3)};
}
for(const size of [128,256,512]){
  const d=E.example();d.width=size;d.height=size;
  d.nodes.push(E.node(11,'blur',[9]));
  const runner=new Execution();
  const first=runner.evaluate(d,0);
  assert.equal(first.size,10);
  assert.equal(first.has(11),false);
  const second=runner.evaluate(d,0);
  for(const [id,buf] of first)assert.equal(buf,second.get(id));
  const cold=timing(()=>new Execution().evaluate(d,0));
  const same=timing(()=>runner.evaluate(d,0),50);
  const edit=timing(i=>{d.nodes[2].p.x=i%100;runner.evaluate(d,0);});
  const last=runner.evaluate(d,0);
  assert.equal(first.get(1),last.get(1));assert.notEqual(first.get(9),last.get(9));
  assert.deepEqual(last,new Execution().evaluate(d,0));
  results.push({size,liveSurfaces:last.size,outputBytes:[...last.values()].reduce((s,b)=>s+b.byteLength,0),cold,same,edit});
}
const field=E.fields.example(E),fieldRunner=new Execution();
const fieldTiming=timing(i=>fieldRunner.visit(field,i%15,[1],E.limits,()=>{}));
console.log('Laser body 128 x 32 field (ms)',fieldTiming);
const study=E.lighting.example(E),litRunner=new Execution();
const lightTiming=timing(i=>litRunner.visit(study,i%15,[study.output],E.limits,()=>{}));
console.log('Light study at 128 x 32 (ms)',lightTiming);
const bolt=E.particles.example(E),boltRunner=new Execution();
const particleTiming=timing(i=>boltRunner.visit(bolt,i%15,[bolt.output],E.limits,()=>{}),30);
console.log('Editable particle graph at 128 x 32 (ms)',particleTiming);
const report={particleTiming,lightTiming,fieldTiming,runtime:process.version,cpu:require('node:os').cpus()[0]?.model,units:'ms',results};
console.log(JSON.stringify(report,null,2));
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2));
if(process.env.GITHUB_STEP_SUMMARY) {
  const rows=results.map(r=>'| '+[r.size,r.cold.median,r.same.median,r.edit.median,r.edit.p95,r.outputBytes/1048576].join(' | ')+' |');
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,[
    '### Dusk ridge · Node.js CPU timings in ms','','| Square px | Cold | Cached | Edit | Edit p95 | Surfaces MiB |',
    '|--:|--:|--:|--:|--:|--:|',...rows,'','Cold, cached and edit columns show medians. These are runner measurements.',''
  ].join('\n'));
}
