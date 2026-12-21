const assert=require('node:assert/strict');
// Compare v0.6's independent evaluator with the schema migration and worker
// path. The reference checkout is fixed to the exact v0.6 release commit.
const src=__dirname+'/../assets/';
const referenceRoot=require('node:path').resolve(process.argv[2]||'previous/android/assets');
const old=require(referenceRoot+'/engine.js'),E=require(src+'engine.js');
const oldM=require(referenceRoot+'/motion.js'),M=require(src+'motion.js');
const P=require(src+'pipeline.js');
const {Model}=require(src+'session.js');
let graphs=0,checks=0;
for(const [id,spec] of Object.entries(old.types)){
  const doc=old.example();
  doc.width=49;doc.height=35;
  const n=old.node(11,id,spec.inputs.map((_,i)=>i===0?9:3));
  if(id==='image')n.rgba=Buffer.from(Uint8Array.from({length:49*35*4},(_,i)=>i%251)).toString('base64');
  doc.nodes.push(n);doc.output=11;
  doc.nodes[2].keys=[{frame:0,key:'x',value:32},{frame:11,key:'x',value:74}];
  const next=E.validate(JSON.parse(JSON.stringify(old.validate(doc))));
  // Project the three expanded descriptors back to the fields v0.6 supports.
  const legacy=JSON.parse(JSON.stringify(next));
  for(const node of legacy.nodes)for(const key of Object.keys(node.p))
    if(!Object.hasOwn(old.types[node.type].params,key))delete node.p[key];
  const back=old.validate(legacy);
  back.nodes.push(old.node(12,'gray',[11]));
  assert.equal(E.validate(back).nodes.at(-1).version,1);
  const frames=new P.Frames();
  for(const frame of [0,5,11,23]){
    const reference=old.render(oldM.sample(doc,frame)).get(11);
    assert.deepEqual(E.render(M.sample(next,frame)).get(11),reference,id);
    assert.deepEqual(old.render(oldM.sample(back,frame)).get(11),reference,id);
    frames.render({doc:next,selected:11,frame});
    assert.deepEqual(frames.runner.cache.get(11).surface,reference,id);
    checks++;
  }
  graphs++;
}
console.log('0.6 vs 0.8 and legacy fields',graphs,'graphs',checks,'matching frames');
const pipeline=new P.Frames(),doc=E.example();doc.width=doc.height=512;
for(const x of [64,64,67]){
 doc.nodes[2].p.x=x;
 const data=pipeline.render({doc,selected:3,frame:0});
 const sent=data.updates.reduce((s,t)=>s+t.pixels.byteLength,0);
 assert.ok(sent<data.bytes/4);
 console.log('512x512',x,'preview bytes',sent,'full surfaces',data.bytes);
}
const legacy=new (require(referenceRoot+'/session.js').Model)(old.blank(256,256)),latest=new Model(E.blank(256,256));
for(const [name,engine,state] of [['0.6',old,legacy],['0.8',E,latest]]){
 const doc=state.doc;
 doc.nodes=[engine.node(1,'image'),engine.node(2,'invert',[1])];doc.output=2;
 doc.nodes[0].rgba=Buffer.alloc(256*256*4,10).toString('base64');
 doc.desktop={metadata:'x'.repeat(240000)};
 for(let k=0;k<40;k++){const before=state.snapshot();doc.nodes[1].p.mix=k;state.commit(before);}
 assert.equal(state.past.length,name==='0.6'?10:40);
 console.log(name,'undo count',state.past.length);
}
