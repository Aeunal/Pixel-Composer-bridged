'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const E=require('../assets/engine'),T=require('../assets/tools'),{Model}=require('../assets/session');
const call=(name,args)=>({tool_calls:[{id:'step',type:'function',function:{name,arguments:JSON.stringify(args)}}]});
const choose=(...controls)=>call('request_controls',{controls,question:'How big should the sun be?'});
const radius={node_id:3,key:'radius'};
const run=(messages,options={})=>T.turn({doc:E.example(),frame:0,selected:3,editable:true,history:[],update(){},prompt:'Let me choose the size',
  usage:{input:0,output:0,total:0,missing:0},send:async()=>({choices:[{message:messages.shift()}]}),...options});

test('a decision pauses even with staged setup and commits exactly one reversible transition',async()=>{
  const state=new Model(E.example(),3),before=state.doc;
  const r=await run([call('set_param',{id:3,key:'x',value:37}),choose(radius,{node_id:2,key:'enabled'})],{doc:before});
  a.equal(r.count,0);a.equal(r.draft,before);a.equal(r.tuning.changes.length,1);
  const {fields,draft}=r.tuning;
  a.deepEqual(fields.map(f=>f.value),[20,true]);
  a.equal(T.tuneDraft(draft,fields,[20,true]),draft);
  const after=T.tuneDraft(draft,fields,[29,false]);
  a.equal(after.nodes[2].p.x,37);a.equal(after.nodes[1].bypass,true);
  a.equal(after.nodes[2].p.radius,29);a.equal(draft.nodes[2].p.radius,20);
  a.notDeepEqual(E.render(after).get(9),E.render(draft).get(9));
  a.equal(state.past.length,0);a.equal(before.nodes[2].p.x,64);
  state.commitAssistant(after,'live');a.equal(state.past.length,1);
  state.undoAssistant('live');a.deepEqual(state.doc,before);
});
test('the registry supplies limits, colors and choices and rejects invalid inputs',()=>{
  const d=E.example(),{fields}=T.tuning(d,{controls:[{...radius,min:-100,max:6000},{node_id:3,key:'shape'},{node_id:3,key:'color'}]});
  a.deepEqual(fields.map(f=>f.type),['integer','choice','color']);
  a.equal(fields[0].min,1);a.equal(fields[0].max,100);
  a.equal(T.tuneDraft(d,fields,[12,'Diamond','#ff6543']).nodes[2].p.shape,'Diamond');
  for(const v of [[101,'Box','#aaaaaa'],[7.1,'Box','#aaaaaa'],[20,'bad','#aaaaaa'],[9,'Circle','#gggggg']])
    a.throws(()=>T.tuneDraft(d,fields,v));
  for(const controls of [[],Array(7).fill(radius),[radius,radius],[{node_id:876,key:'radius'}],[{node_id:1,key:'enabled'}],
    [{...radius,frame:0}],[{node_id:3,key:'constructor'}]])a.throws(()=>T.tuning(d,{controls}));
  d.nodes[2].expressions={radius:'4'};a.throws(()=>T.tuning(d,{controls:[radius]}),/expression/);
});
test('keyframe controls preserve interpolation and avoid changing the other endpoint',()=>{
  const d=T.apply(E.example(),[0,23].map((frame,i)=>({op:'key',id:3,key:'radius',frame,value:i?28:12,interpolation:'smooth'})));
  a.throws(()=>T.tuning(d,{controls:[radius]}),/animated/);
  const {fields}=T.tuning(d,{controls:[{...radius,frame:0},{...radius,frame:23}]});
  const after=T.tuneDraft(d,fields,[16,28]);
  a.equal(T.sample(after,0,3).nodes[0].params.radius,16);
  a.equal(T.sample(after,23,3).nodes[0].params.radius,28);
  a.equal(T.inspect(after,3).keyframes[0].interpolation,'smooth');
});
test('live controls require permission, reject pending failures and let the model repair unknown fields',async()=>{
  a.ok(!T.definitions(false).some(t=>t.function.name==='request_controls'));
  await a.rejects(run([choose(radius)],{editable:false}),/unavailable/);
  const fixed=await run([choose({...radius,key:'size'}),choose(radius)]);
  a.equal(fixed.tuning.fields[0].key,'radius');
  await a.rejects(run([call('set_param',{id:3,key:'radius',value:1111}),choose(radius),{content:'Done.'}]),/Invalid radius/);
});
test('explicit slider requests cannot silently commit a substitute edit',async()=>{
  const options={prompt:'Give me a slider for radius'};
  const r=await run([call('set_param',{id:3,key:'radius',value:42}),{content:'Try this.'},{content:'Finished.'}],options);
  a.equal(r.count,0);a.equal(r.draft.nodes[2].p.radius,20);a.equal(r.review.draft.nodes[2].p.radius,42);
  const retry=await run([{content:'Here is the slider.'},choose(radius)],options);
  a.ok(retry.tuning);
});
