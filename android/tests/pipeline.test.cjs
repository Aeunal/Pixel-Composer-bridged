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
test('repeat playback uses immutable preview tiles and invalidates on edits, solo and pause',()=>{
  let jobs=0,screen;
  const f=new Pipeline.Frames(),q=new Queue(tiles=>screen=tiles,assert.fail,()=>({
    postMessage(msg){jobs++;this.job=structuredClone(msg);},
    finish(){this.onmessage({data:f.render(this.job)});},terminate(){}
  }));
  const profile={...E.limits,cache:65536},d=E.example();
  d.width=d.height=32;d.frames=6;
  d.nodes[2].keys=[{key:'x',frame:0,value:10},{key:'x',frame:5,value:90}];
  function visit(i,playing=true,solo=false){
    q.submit(d,i,3,playing,{profile,solo,edge:32});
    if(q.active)q.worker.finish();
    return screen.get(solo?3:d.output).pixels;
  }
  const first=visit(0).slice();
  assert.notDeepEqual(visit(1),first);
  assert.deepEqual(visit(0),first);assert.equal(jobs,2);
  assert.equal(q.stats.transferred,0);assert.equal(q.loop.hits,1);
  for(let j=1;j<6;j++)visit(j);
  assert.equal(q.loop.frames.size,4);assert.equal(q.loop.bytes,profile.cache/4);
  const requests=jobs;
  visit(0);assert.equal(jobs,requests);
  // Last worker frame is 5. Replaying 0 must not corrupt the delta for 5.
  const paused=visit(5,false);
  assert.equal(q.loop,null);assert.notDeepEqual(paused,first);
  visit(0);d.nodes[2].keys[0].value=77;
  const changed=visit(0);assert.notDeepEqual(changed,first);assert.equal(q.loop.hits,0);
  assert.notDeepEqual(visit(0,true,true),changed);
  q.clear();assert.equal(q.loop,null);
});

test('cached playback fetches new visible cards without selecting them or losing loop reuse',()=>{
  let screen,jobs=0;
  const f=new Pipeline.Frames();
  const q=new Queue(data=>screen=data,assert.fail,()=>({
    postMessage(job){this.job=job;jobs++;},
    finish(){this.onmessage({data:f.render(this.job)});},terminate(){}
  }));
  const d=E.example();d.width=d.height=32;
  d.nodes.push(E.node(11,'gray',[3]));
  const play=visible=>{
    q.submit(d,0,d.output,true,{visible,profile:E.limits,edge:32});
    if(q.active)q.worker.finish();
  };
  play([]);assert.ok(!screen.has(11));
  play([11]);assert.deepEqual(screen.get(11).pixels,E.render(d,new Map(),[11]).get(11));
  play([11]);assert.equal(jobs,2);assert.ok(screen.has(11));assert.ok(q.stats.playbackHit);
  q.clear();
});

test('visible animated cards replay the requested frame and update after a parameter edit',()=>{
  const f=new Pipeline.Frames(),d=E.example();
  let screen,jobs=0;
  const q=new Queue(data=>screen=data,assert.fail,()=>({
    postMessage(job){this.job=job;jobs++;},
    finish(){this.onmessage({data:f.render(this.job)});},terminate(){}
  }));
  d.width=d.height=32;d.frames=3;
  d.nodes[2].keys=[{key:'x',frame:0,value:10},{key:'x',frame:2,value:90}];
  const visit=frame=>{
    q.submit(d,frame,d.output,true,{profile:E.limits,visible:[3],edge:32});
    if(q.active)q.worker.finish();
    assert.ok(q.loop.bytes<=q.loop.cap);
    return screen.get(3).pixels.slice();
  };
  const first=visit(0),last=visit(2);
  assert.notDeepEqual(first,last);
  assert.deepEqual(visit(0),first);assert.equal(jobs,2);
  d.nodes[2].keys[0].value=55;
  assert.notDeepEqual(visit(0),first);assert.equal(jobs,3);
  q.clear();
});
