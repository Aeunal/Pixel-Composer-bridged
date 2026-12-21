const test=require('node:test');
const assert=require('node:assert/strict');
const {inflateSync}=require('node:zlib');
const Streams=require('../assets/streams.js');
const E=require('../assets/engine.js');
const M=require('../assets/motion.js');
const profile=E.limits;

test('streamed GIF chunks match the original encoding exactly',async()=>{
  const doc=E.example(),chunks=[];
  doc.frames=6;
  const reference=M.gif(doc.width,doc.height,12);
  for(let i=0;i<6;i++)reference.add(E.render(doc).get(doc.output));
  await Streams.render({doc,kind:'gif',profile},()=>{},()=>false,part=>chunks.push(Buffer.from(part)));
  assert.equal(chunks.length,7);
  assert.deepEqual(Buffer.concat(chunks),Buffer.from(reference.finish()));
});
test('512 square animation crosses the old 3MP cap with one frame in flight',async()=>{
  const doc=E.blank(512,512);
  doc.frames=24;
  let calls=0,progress=0,bytes=0,outstanding=false;
  await Streams.render({doc,kind:'gif',profile},i=>{assert.ok(!outstanding);progress=i;},()=>false,async part=>{
    outstanding=true;
    assert.ok(part.length<320000);
    calls++;bytes+=part.length;
    await new Promise(resolve=>setImmediate(resolve));
    outstanding=false;
  });
  assert.equal(progress,24);assert.equal(calls,25);assert.ok(bytes>6000000);
  console.log('24-frame 512 GIF streamed',bytes,'bytes');
});
test('PNG bands contain exact frame pixels and transparent padding',async()=>{
  const doc=E.blank(12,9);
  doc.nodes=[E.node(1,'shape')];
  doc.nodes[0].keys=[{frame:0,key:'x',value:15},{frame:4,key:'x',value:90}];
  doc.frames=5;
  const chunks=[];
  await Streams.render({doc,kind:'png',profile},()=>{},()=>false,bytes=>chunks.push(Buffer.from(bytes)));
  const raw=inflateSync(Buffer.concat(chunks.filter(b=>b.toString('ascii',4,8)==='IDAT').map(b=>b.subarray(8,-4))));
  const stride=36*4+1;
  assert.equal(raw.length,18*stride);
  for(let f=0;f<6;f++){
    const frame=f===5?Buffer.alloc(12*9*4):Buffer.from(E.render(M.sample(doc,f)).get(1));
    for(let y=0;y<9;y++){
      const start=(Math.floor(f/3)*9+y)*stride+1+(f%3)*48;
      assert.deepEqual(raw.subarray(start,start+48),frame.subarray(y*48,y*48+48));
    }
  }
});
test('cancelled job stops before the next frame',async()=>{
  let count=0;
  await assert.rejects(Streams.render({doc:E.example(),kind:'gif',profile},()=>{},()=>count===2,()=>count++),/Cancelled/);
  assert.equal(count,2);
});
