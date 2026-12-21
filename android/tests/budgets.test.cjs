const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../assets/resources.js');
const E=require('../assets/engine.js');
const P=require('../assets/pipeline.js');
const Execution=require('../assets/execution.js');
const {Model}=require('../assets/session.js');

test('low RAM budgets protect baseline while higher memory tiers admit larger projects',()=>{
  assert.equal(R.calculate(512,true).edge,512);
  assert.equal(R.calculate(256,false).edge,1024);
  assert.ok(R.calculate(256).cache>R.calculate(128).cache);
  const wide=E.blank(E.limits.edge,1);E.validate(wide);
  wide.width++;assert.throws(()=>E.validate(wide),/Device limit/);
  const d=E.blank(512,512);
  d.nodes=Array.from({length:3},(_,i)=>({...E.node(i+1,'image'),rgba:new Uint8ClampedArray(512*512*4)}));
  assert.equal(E.validate(d).nodes.length,3);
  assert.equal(JSON.stringify(E.split(d,P.base64)).length>2000000,true);
});
test('eviction releases dead CPU buffers and preserves fan-out, bypass and cold frame pixels',()=>{
  const runner=new Execution(),d=E.example(),budget={cache:2*d.width*d.height*4};
  d.nodes[1].bypass=true;
  for(const x of [20,30,30,40]){
    d.nodes[2].p.x=x;
    let out;
    runner.visit(d,0,[9],budget,(_,version,read)=>out=read().slice());
    assert.deepEqual(out,E.render(d).get(9));
    assert.ok(runner.cached+runner.metrics.pooled<=budget.cache);
  }
  assert.ok(runner.metrics.evictions>0&&runner.metrics.reused>0&&runner.metrics.hits>0);
});
test('hidden branches stay unevaluated, reduced previews are followed by full resolution',()=>{
  const d=E.example(),f=new P.Frames();
  d.width=512;d.height=320;d.nodes.push(E.node(11,'blur',[3]));
  const q={doc:d,selected:3,frame:0,visible:[]};
  const a=f.render({...q,edge:160});
  assert.equal(a.metrics.width,160);
  assert.equal(a.metrics.height,100);
  assert.equal(f.runner.cache.has(11),false);
  const b=f.render({...q,visible:[11]});
  assert.equal(f.runner.cache.has(11),true);
  assert.deepEqual(b.updates.find(t=>t.id===9).pixels,E.render(d).get(9));
  assert.equal(b.updates.find(t=>t.id===11).width<=144,true);
});
test('delta history reverses deletions, reorders, replacements and project edits',()=>{
  const d=E.example(),s=new Model(d),a=s.snapshot(),original=structuredClone(d);
  d.title='New';d.nodes.reverse();d.nodes.push(E.node(17,'gray',[9]));d.output=17;
  s.commit(a);const after=structuredClone(d);
  s.travel(false);assert.deepEqual(s.doc,original);
  s.travel(true);assert.deepEqual(s.doc,after);
  const b=s.snapshot();s.doc.nodes.pop();s.doc.output=9;s.commit(b);
  s.travel(false);assert.deepEqual(s.doc,after);
});
