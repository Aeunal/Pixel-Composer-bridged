const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../assets/desktop.js'),V=require('../assets/values.js'),E=require('../assets/engine.js');
const value=d=>({r:{d}}),link=from_node=>({from_node});
test('linked numeric values fold on import and are preserved on export',()=>{
  const data={attributes:{},nodes:[
    {id:1,type:'Node_Number',inputs:[value(.25)]},
    {id:2,type:'Node_Math',inputs:[value(2),link(1),value(2)]},
    {id:3,type:'Node_Solid',inputs:[]},
    {id:4,type:'Node_Invert',inputs:[link(3),null,link(2)]}
  ]};
  const {doc,folded}=D.convert(data);
  assert.equal(folded,2);assert.equal(doc.nodes.at(-1).p.mix,50);
  doc.nodes.at(-1).p.mix=30;
  assert.deepEqual(D.patch(doc).data,data);
});
test('array ranges, vector math, Unicode, cyclic values and allocation limits',()=>{
  const nodes=[
    ['Array_Range',value(3),value(-1),value(2),value(true)],
    ['Vector_Dot',link(0),value([2,4,8])],
    ['String_Length',value('🪶 a')],
    ['Array_Range',value(0),value(1e9),value(1)],
    ['Number',link(5)],['Number',link(4)]
  ].map(([name,...inputs],id)=>({id,type:'Node_'+name,inputs}));
  const v=V.resolver({nodes});
  assert.deepEqual(v.read(link(0)),[3,1,-1]);
  assert.equal(v.read(link(1)),2);assert.equal(v.read(link(2)),3);
  assert.equal(v.read(link(3)),undefined);assert.equal(v.read(link(4)),undefined);
});
test('collection inputs and legacy keyframes apply to a detached project',()=>{
  const data={version:2,nodes:[{id:'fx',type:'Node_Transform',inputs:[link('external'),null,
    {anim:1,raw_value:[[0,[.5,-.5]],[1,[.5,1.5]]]}]}]};
  const result=D.convert(data),base=E.example();
  const doc=D.apply(result,base,3);
  assert.equal(doc.nodes.at(-1).inputs[0],3);
  assert.equal(doc.nodes.at(-1).keys.find(k=>k.key==='y').value,-50);
  assert.deepEqual(base,E.example());assert.deepEqual(D.patch(doc).data,data);
});
