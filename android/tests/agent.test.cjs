const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../assets/tools.js'),E=require('../assets/engine.js');
const M=require('../assets/motion.js'),{Model}=require('../assets/session.js');
const call=(name,args={})=>({tool_calls:[{type:'function',id:'q',function:{name,arguments:JSON.stringify(args)}}]});
const done={content:'Done'};
async function simulate(replies,opts={}){
  const bodies=[];
  const result=await T.turn({doc:E.example(),selected:3,frame:0,history:[],prompt:'Apply',editable:true,transaction:'t1',
    usage:{total:0,input:0,output:0,missing:0},update(){},send:async body=>{
      bodies.push(structuredClone(body));
      return {choices:[{message:replies.shift()}]};
    },...opts});
  return {...result,bodies,read:i=>JSON.parse(bodies[i].messages.at(-1).content)};
}
const dawn=[{op:'timing',loop:false},
  ...[[3,'y',55,20],[1,'top','#0d0a26','#403384'],[1,'bottom','#2b1a3d','#ff9562'],[3,'color','#ff7a4d','#ffda87']]
    .flatMap(([id,param,a,b])=>[0,23].map(frame=>({op:'key',id,param,frame,value:frame?b:a})))];
test('Dusk ridge supports one-shot sky and sun keys, readback, sampled values and GIF',async()=>{
  const r=await simulate([call('session_status'),call('validate_edit',{operations:dawn}),call('read_project'),
    call('edit_project',{operations:dawn}),call('sample_frame',{node_id:3,frame:12}),call('read_project'),done]);
  assert.equal(r.read(1).editable,true);
  assert.equal(r.read(2).dry_run,true);
  assert.equal(r.read(3).nodes[0].keys,0);
  assert.equal(r.read(4).committed,false);
  assert.equal(r.read(4).transaction_id,'t1');
  assert.equal(r.read(5).nodes[0].params.y,37);
  assert.equal(r.read(6).loop,false);
  assert.equal(r.read(6).nodes[0].keyframes.length,4);
  assert.equal(T.inspect(r.draft,1).schema.top.keyable,true);
  assert.equal(T.guide('gradient').params.direction.keyable,false);
  assert.equal(T.sample(r.draft,0,1).nodes[0].params.top,'#0d0a26');
  assert.equal(T.sample(r.draft,23,1).nodes[0].params.bottom,'#ff9562');
  assert.equal(T.sample(r.draft,12,1).nodes[0].params.top,'#281f57');
  assert.equal(r.changes.length,dawn.length);
  const gif=M.gif(128,80,12,r.draft.loop);
  for(let f=0;f<24;f++)gif.add(E.render(M.sample(r.draft,f)).get(9));
  assert.ok(!Buffer.from(gif.finish()).includes('NETSCAPE2.0'));
  assert.ok(Buffer.from(M.gif(1,1,1).finish()).includes('NETSCAPE2.0'));
});
test('interpolation is shared between sampler and renderer, legacy hold keys work',()=>{
  for(const [mode,y] of [['hold',0],['ease-in',6],['ease-out',44],['smooth',16],['linear',25]]){
    const d=T.apply(E.example(),[{op:'key',id:3,key:'y',frame:0,value:0,interpolation:mode},{op:'key',id:3,key:'y',frame:4,value:100}]);
    assert.equal(T.sample(d,1,3).nodes[0].params.y,y);
    const key=d.nodes[2].keys[0];delete key.interpolation;key.hold=true;
    assert.equal(T.sample(d,3,3).nodes[0].params.y,0);
    assert.equal(T.sample(d,4,3).nodes[0].params.y,100);
  }
});
test('auto IDs, direct tools, failed batch repair, transaction and guarded undo',async()=>{
  const r=await simulate([call('add_key',{id:3,param:'y',value:1,frame:24}),
    call('edit_project',{operations:[{op:'add',ref:'fx',type:'glow',inputs:[3]},{op:'connect',id:4,port:1,source:'fx'}]}),
    call('set_param',{id:11,key:'strength',value:83}),done]);
  assert.match(r.read(1).error,/0–23/);
  assert.equal(r.read(2).allocated[0].id,11);
  assert.equal(r.read(3).changes[0].after,83);
  const state=new Model(E.example(),3);
  state.commitAssistant(r.draft,'t1');
  assert.equal(state.past.length,1);
  assert.throws(()=>state.undoAssistant('stale'));
  const undo=await simulate([call('undo_edit',{transaction_id:'t1'}),done],{doc:state.doc,undoable:state.undoable});
  state.undoAssistant(undo.undo);assert.deepEqual(state.doc,E.example());
  state.commitAssistant(r.draft,'t2');
  const before=state.snapshot();state.doc.title='Manual';state.commit(before);
  assert.throws(()=>state.undoAssistant('t2'));
  assert.equal(state.doc.title,'Manual');
});
test('read-only and ungrounded success, invalid staged turns and incomplete tool loops stay unchanged',async()=>{
  const r=await simulate([call('session_status'),done],{editable:false});
  assert.equal(r.read(1).editable,false);
  assert.match(r.answer,/Read-only/);
  assert.equal(r.bodies[0].tools.some(t=>t.function.name==='render_frame'),false);
  const rejected=await simulate([done,done]);
  assert.equal(rejected.count,0);assert.doesNotMatch(rejected.answer,/Done/);
  const doc=E.example();
  await assert.rejects(simulate([call('add_node',{type:'flat'}),call('remove_node',{id:3}),done],{doc}),/Rewire/);
  assert.deepEqual(doc,E.example());
  for(const op of [{op:'key',id:1,key:'direction',value:'Down',frame:0},{op:'key',id:1,key:'top',value:'#00f',frame:0},
    {op:'timing',loop:'false'},{op:'remove',id:9},{op:'key',id:3,key:'x',frame:-1,value:1}]){
    assert.throws(()=>T.apply(doc,[op]));
  }
});
test('opt-in draft images use staged values, only the requested frame and no image in readback',async()=>{
  const r=await simulate([call('edit_project',{operations:dawn}),call('render_frame',{frame:23}),done],
    {renderFrame:(d,f)=>'preview-'+T.sample(d,f,3).nodes[0].params.y});
  assert.equal(r.bodies[2].messages.at(-1).content[1].image_url.url,'preview-20');
  assert.ok(!JSON.stringify(r.changes).includes('preview-'));
});

test('Orbit retry receives the opening request, failed outcome, older corrections and recent receipts',async()=>{
  const history=[{role:'user',content:'Build a luminous orbit with a rotating planet. Keep the gold trail.'},
    {role:'assistant',content:'No edits applied. Server returned HTTP 503',failed:true}];
  for(let i=0;i<22;i++)history.push({role:'user',content:'Follow-up '+i},{role:'assistant',content:'Noted '+i});
  history.at(-1).receipt={id:'t0',status:'Saved on device',changes:[{id:3,field:'gravity',before:5,after:0}]};
  const r=await simulate([call('read_history',{offset:2,limit:2}),{content:'Keep the gold trail.'}],
    {history,prompt:'What was my initial request?',editable:false});
  const messages=r.bodies[0].messages;
  assert.equal(messages[1].content,history[0].content);
  assert.match(messages[2].content,/No edits applied/);
  assert.match(messages.at(-2).content,/gravity/);
  assert.equal(messages.at(-1).content,'What was my initial request?');
  assert.deepEqual(r.read(1).messages,history.slice(2,4));
  assert.equal(r.read(1).next,4);
  assert.ok(messages.length<20);
  assert.equal(r.count,0);
});

test('Orbit repairs a later write, even within a parallel tool group, without replaying the first step',async()=>{
  const doc=E.blank(128,128);doc.title='Orbit';
  doc.nodes=[E.node(1,'checker'),E.node(2,'sphere',[1]),E.node(3,'particles',[],{gravity:5}),
    E.node(4,'blend',[2,3]),E.node(5,'shader',[4],{mode:'Scanlines',strength:25})];doc.output=5;
  const op=(id,key,value)=>call('set_param',{id,key,value}).tool_calls[0];
  const first={tool_calls:[op(3,'gravity',0),{...op(5,'opacity',10),id:'bad'},{...op(3,'gravity',9),id:'later'}]};
  const r=await simulate([first,{content:'I failed.'},call('read_project',{node_id:3}),
    call('edit_project',{operations:[{op:'set',id:5,params:{strength:10}}]}),done],
    {doc,prompt:'Make the edits in steps'});
  const errors=r.bodies[1].messages.slice(-3).map(m=>JSON.parse(m.content));
  assert.equal(errors[0].staged,1);assert.match(errors[1].error,/Unknown parameter/);
  assert.ok(errors[1].node.keys.includes('strength'));assert.equal(errors[2].skipped,true);
  assert.match(JSON.stringify(r.bodies[2]),/unresolved/);
  assert.equal(r.read(3).params.gravity,0);
  assert.equal(r.count,2);assert.equal(r.changes.length,2);
  assert.equal(r.draft.nodes[4].p.strength,10);
  assert.equal(doc.nodes[2].p.gravity,5);assert.equal(doc.nodes[4].p.strength,25);
});

test('retryable transport and truncated replies can recover without running incomplete calls',async()=>{
  const delays=[],bodies=[],doc=E.example();
  const replies=[{error:'Server returned HTTP 503'},{choices:[{finish_reason:'length',message:call('add_node',{type:'flat'})}]},
    {choices:[{message:call('set_param',{id:3,key:'x',value:31})}]},{error:'Server returned HTTP 429'},{choices:[{message:done}]}];
  const r=await simulate([],{doc,wait:ms=>delays.push(ms),send:async body=>{bodies.push(structuredClone(body));return replies.shift();}});
  assert.deepEqual(delays,[1000,2000]);
  assert.deepEqual(bodies[0],bodies[1]);assert.deepEqual(bodies[3],bodies[4]);
  assert.equal(r.draft.nodes.length,doc.nodes.length);assert.equal(r.count,1);
  assert.equal(r.draft.nodes[2].p.x,31);
  for(const error of ['Stopped','Server returned HTTP 401','Server returned HTTP 503']){
    let attempts=0;
    await assert.rejects(simulate([],{wait:async()=>{},send:async()=>{attempts++;return {error};}}),new RegExp(error));
    assert.equal(attempts,error.endsWith('503')?3:1);
  }
});

test('invalid second batch can recover but an unresolved batch never commits a partial draft',async()=>{
  const doc=E.example(),first=call('add_node',{type:'flat'}),bad=call('remove_node',{id:3});
  const r=await simulate([first,bad,call('session_status'),call('set_param',{id:3,key:'x',value:42}),done],{doc});
  assert.equal(r.read(3).staged,1);
  assert.equal(r.draft.nodes.length,doc.nodes.length+1);
  await assert.rejects(simulate([first,bad,done,done,done],{doc}),/Rewire/);
  assert.deepEqual(doc,E.example());
});
