const {test}=require('node:test');
const assert=require('node:assert/strict');
const Pipeline=require('../assets/pipeline.js');
const Queue=require('../assets/scheduler.js');
const E=require('../assets/engine.js');
const request=(doc,serial=1)=>({doc,frame:0,selected:doc.output,serial});

test('only changed surfaces cross the worker boundary and transfers preserve the cache',()=>{
  const f=new Pipeline.Frames(),doc=E.example();
  doc.width=256;doc.height=160;
  const first=f.render(request(doc));
  const copy=structuredClone(first,{transfer:first.updates.map(t=>t.pixels.buffer)});
  assert.equal(first.updates[0].pixels.byteLength,0);
  assert.deepEqual(copy.updates.find(t=>t.id===9).pixels,E.render(doc).get(9));
  assert.ok(copy.updates.filter(t=>t.id!==9).every(t=>t.width<=144&&t.height<=88));
  assert.equal(f.render(request(doc)).updates.length,0);
  doc.nodes[2].p.x=11;
  const changed=f.render(request(doc));
  assert.deepEqual(changed.updates.map(t=>t.id),[3,4,6,8,9]);
  assert.deepEqual(changed.updates.at(-1).pixels,E.render(doc).get(9));
});
test('image bytes are sent once, refreshed on edit and omitted from desktop metadata',()=>{
  const f=new Pipeline.Frames(),doc=E.blank(2,1);
  doc.desktop={extra:'ignored'};
  doc.nodes[0]=E.node(1,'image');
  doc.nodes[0].rgba='AAECAwQFBgc=';
  const initial=Pipeline.pack(doc);
  assert.equal(initial.doc.desktop,undefined);
  assert.equal(f.render(request(initial.doc)).updates.length,1);
  const next=Pipeline.pack(doc,initial.images);
  assert.equal(next.doc.nodes[0].rgba,undefined);
  assert.equal(f.render(request(next.doc)).updates.length,0);
  doc.nodes[0].rgba='BwcHBwcHBwc=';
  assert.deepEqual([...f.render(request(Pipeline.pack(doc,next.images).doc)).updates[0].pixels],Array(8).fill(7));
});
test('a burst of requests presents only the newest complete frame and ignores prior projects',()=>{
  const workers=[],presentations=[];
  const q=new Queue(data=>presentations.push(data),assert.fail,()=>{
    const frames=new Pipeline.Frames(),worker={
      postMessage(msg){this.job=structuredClone(msg);},
      finish(){this.onmessage({data:frames.render(this.job)});},
      terminate(){this.dead=true;}
    };
    workers.push(worker);return worker;
  });
  const d=E.example();
  q.submit(d,0,3,false);
  for(let i=1;i<=30;i++){d.nodes[2].p.x=i;q.submit(d,i,3,false);}
  workers[0].finish();
  assert.equal(presentations.length,0);
  workers[0].finish();
  assert.equal(presentations.length,1);
  assert.equal(q.stats.skipped,30);
  assert.deepEqual(presentations[0].get(9).pixels,E.render(d).get(9));
  assert.ok(presentations[0].has(1));
  q.submit(d,0,3,false);q.clear();
  q.submit(E.blank(1,1),0,1,false);
  workers[0].finish();assert.equal(presentations.length,1);
  workers[1].finish();assert.equal(presentations.at(-1).size,1);
  assert.ok(workers[0].dead);q.clear();
});
test('continuous drags show intermediate drafts but release suppresses a late draft',()=>{
  const frames=new Pipeline.Frames(),widths=[];
  const worker={
    postMessage(msg){this.job=structuredClone(msg);},
    finish(){this.onmessage({data:frames.render(this.job)});},
    terminate(){}
  };
  const doc=E.example(),q=new Queue(data=>widths.push(data.get(9).width),assert.fail,()=>worker);
  function move(x,edge=64){doc.nodes[2].p.x=x;q.submit(doc,0,3,false,{edge,visible:[]});}
  move(10);move(20);move(30);worker.finish();
  assert.deepEqual(widths,[64]);
  move(40);worker.finish();
  move(50,0);worker.finish();worker.finish();
  assert.deepEqual(widths,[64,64,128]);
  assert.deepEqual(q.tiles.get(9).pixels,E.render(doc).get(9));
  q.clear();
});
