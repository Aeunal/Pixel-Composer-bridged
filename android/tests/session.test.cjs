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
