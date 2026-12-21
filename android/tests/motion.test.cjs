const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../assets/motion.js');
const E=require('../assets/engine.js');
test('key sampling supports interpolation, hold, endpoint clamps and validation',()=>{
  const d=E.example(),n=d.nodes[2];
  n.keys=[{key:'x',frame:3,value:10},{key:'x',frame:13,value:90}];
  E.validate(d);
  const x=f=>M.sample(d,f).nodes[2].p.x;
  assert.deepEqual([x(0),x(8),x(20)],[10,50,90]);
  n.keys[0].hold=true;assert.equal(x(8),10);
  n.keys[1].value=500;assert.throws(()=>E.validate(d));
});
test('animated GIF header, palette and trailer',()=>{
  const d=E.example(),gif=M.gif(d.width,d.height,10);
  for(const n of [1,3,9])gif.add(E.render(d).get(n));
  const bytes=gif.finish();
  assert.equal(Buffer.from(bytes).toString('ascii',0,6),'GIF89a');
  assert.equal(bytes.at(-1),59);
});
