const test=require('node:test');
const assert=require('node:assert/strict');
const {Model}=require('../assets/session.js');
const E=require('../assets/engine.js');
const Execution=require('../assets/execution.js');
test('inserting an effect on one connection retains the pinned output and supports undo',()=>{
  const state=new Model(E.example(),3),last=state.snapshot();
  const newNode=state.add('invert',{target:4,port:1,source:3});
  state.commit(last);
  assert.equal(state.doc.output,9);
  assert.equal(state.doc.nodes[3].inputs[1],newNode.id);
  assert.deepEqual(newNode.inputs,[3]);
  state.travel(false);assert.deepEqual(state.doc,E.example());
  state.travel(true);assert.equal(state.doc.nodes.length,11);
  state.open(E.blank(32,32));assert.equal(state.travel(false),false);
});
test('branch preview leaves output alone and skips disconnected surfaces',()=>{
  const s=new Model(E.example(),3),runner=new Execution();
  const n=s.add('blur');
  assert.equal(s.doc.output,9);assert.ok(s.solo);
  assert.equal(runner.evaluate(s.doc,0).has(n.id),false);
  const branch=runner.evaluate(s.doc,0,[n.id]);
  assert.equal(branch.size,2);
  n.bypass=true;assert.equal(runner.evaluate(s.doc,0,[n.id]).get(n.id),branch.get(3));
  n.bypass=false;assert.notEqual(runner.evaluate(s.doc,0,[n.id]).get(n.id),branch.get(3));
});
test('invalid edits roll back without consuming history',()=>{
  const s=new Model(E.example()),before=s.snapshot();
  s.doc.nodes[1].inputs[0]=9;
  assert.throws(()=>s.commit(before));assert.deepEqual(s.doc,E.example());assert.equal(s.past.length,0);
});
test('40 undo steps share an embedded image and keep the original desktop payload',()=>{
  const d=E.blank(256,256),src=Buffer.alloc(256*256*4,42).toString('base64');
  d.desktop={metadata:'x'.repeat(240000)};
  d.nodes=[E.node(1,'image'),E.node(2,'invert',[1])];
  d.nodes[0].rgba=src;d.output=2;
  const s=new Model(d);
  for(let i=0;i<45;i++){
    const before=s.snapshot();
    s.doc.nodes[1].p.mix=i;
    assert.ok(s.commit(before));
  }
  assert.equal(s.past.length,40);
  assert.ok(s.past.every(item=>item.records.size===1&&item.records.get(2).data.length<500&&!item.meta&&!item.order));
  const before=s.snapshot();
  s.doc.nodes[0].rgba=Buffer.alloc(256*256*4,11).toString('base64');
  assert.ok(s.commit(before));
  s.travel(false);assert.equal(s.doc.nodes[0].rgba,src);
  s.travel(true);assert.notEqual(s.doc.nodes[0].rgba,src);
  for(let i=0;i<40;i++)assert.ok(s.travel(false));
  assert.equal(s.doc.nodes[0].rgba,src);
  assert.equal(s.doc.desktop,d.desktop);
  assert.equal(s.travel(false),false);
});
test('changing inputs while a downstream branch is idle refreshes its cached result',()=>{
  const d=E.example(),r=new Execution();
  const a=r.evaluate(d,0);
  d.nodes[2].p.x=10;
  r.evaluate(d,0,[3]);
  const b=r.evaluate(d,0);
  assert.notEqual(a.get(9),b.get(9));
  assert.deepEqual(b,new Execution().evaluate(d,0));
  assert.ok([...r.cache.values()].every(entry=>entry.deps.every(v=>typeof v==='symbol')));
});
test('undo and redo restore the solo preview and selection of a new branch',()=>{
  const state=new Model(E.example(),3);
  const before=state.snapshot(),added=state.add('invert');
  state.commit(before);state.travel(false);
  assert.deepEqual([state.solo,state.selected],[false,3]);
  state.travel(true);assert.deepEqual([state.solo,state.selected],[true,added.id]);
});
