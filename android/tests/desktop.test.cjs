const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const E=require('../assets/engine.js');
const D=require('../assets/desktop.js');
const M=require('../assets/motion.js');

test('PXCX offset, compressed payload, forward references and preservation',async()=>{
  const data={attributes:{surface_dimension:[12,8]},previewNode:'fx',nodes:[
    {type:'Node_Invert',id:'fx',inputs:[{from_node:'src'},null,{r:{d:0.4}}]},
    {type:'Node_Solid',id:'src',inputs:[{}, {r:{d:0xff123456}}]},
    {type:'Node_HLSL',id:'code',inputs:[{r:{d:'preserve source'}}]}
  ]};
  const header=Buffer.from([80,88,67,88,8,0,0,0]);
  const bytes=Buffer.concat([header,require('node:zlib').deflateSync(JSON.stringify(data))]);
  const r=D.convert(await D.read(bytes));
  assert.equal(r.count,2);
  assert.deepEqual(r.skipped,['Node_HLSL']);
  assert.equal(r.doc.nodes[0].p.color,'#563412');
  assert.equal(r.doc.output,1);
  assert.deepEqual(D.patch(r.doc).data,data);
  r.doc.nodes[1].p.mix=70;
  const out=D.patch(r.doc);
  assert.equal(out.changes,1);
  assert.equal(out.data.nodes[0].inputs[2].r.d,.7);
  assert.deepEqual(out.data.nodes[2],data.nodes[2]);
  assert.deepEqual(D.convert(out.data).doc.nodes[1].p.mix,70);
});
test('actual upstream PXCX fixture survives an unmodified copy',async t=>{
  const path=process.env.PXC_FIXTURE||'datafiles/ffmpeg/hlsl.pxc';
  if(!fs.existsSync(path))return t.skip('Desktop fixture not checked out');
  const data=await D.read(fs.readFileSync(path));
  const r=D.convert(data);
  assert.equal(r.count,1);
  assert.deepEqual(r.skipped,['Node_HLSL']);
  assert.deepEqual(D.patch(r.doc).data,data);
});
test('arithmetic variables and arrays sample per frame, without JS access',()=>{
  const d=E.example();
  d.variables={speed:[2,5]};
  d.nodes[2].expressions={x:'speed*frame+round(5*sin(pi/2))'};
  E.validate(d);
  assert.equal(M.sample(d,3).nodes[2].p.x,20);
  assert.equal(M.sample(d,4).nodes[2].p.x,13);
  for(const s of ['eval(42)','this.constructor','window.foo','1/0','10+']) {
    d.nodes[2].expressions.x=s;
    assert.throws(()=>E.validate(d));
  }
});
test('desktop conversion follows this device canvas limit without changing the desktop file',()=>{
  const data={attributes:{surface_dimension:[2048,600]},nodes:[{type:'Node_Solid',inputs:[]}]};
  const {doc}=D.convert(data);
  assert.deepEqual([doc.width,doc.height],[E.limits.edge,Math.min(E.limits.edge,600)]);
  assert.deepEqual(D.patch(doc).data.attributes.surface_dimension,[2048,600]);
});
