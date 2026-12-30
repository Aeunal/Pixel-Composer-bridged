const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../assets/tools.js'),E=require('../assets/engine.js');
const usage=()=>({total:0,input:0,output:0,missing:0});
const call=(name,args)=>({id:'tool1',type:'function',function:{name,arguments:JSON.stringify(args)}});
const response=(message,usage)=>({choices:[{message}],usage});
function job(replies,editable=true){
  const doc=E.example(),history=[],totals=usage();
  async function send(body){history.push(structuredClone(body));return replies.shift();}
  return {doc,history,totals,run:()=>T.turn({doc,selected:3,frame:0,editable,prompt:'edit',history:[],send,usage:totals,update(){}})};
}
test('every node is documented, reference inspection omits desktop data and pixels',()=>{
  for(const id of Object.keys(E.types))assert.equal(T.guide(id).title,E.types[id].title);
  const doc=E.blank(2,2);
  doc.desktop={secret:'desktop-data'};
  doc.nodes[0]=E.node(1,'image');doc.nodes[0].rgba='private';
  assert.doesNotMatch(JSON.stringify([T.inspect(doc),T.inspect(doc,1)]),/desktop-data|private|rgba/);
});
test('one valid draft supports insertion, renaming, timing and keys without mutating the original',()=>{
  const doc=E.example(),d=T.apply(doc,[
    {op:'add',id:11,type:'invert',inputs:[3]},{op:'connect',id:4,port:1,source:11},
    {op:'rename',id:11,label:'Evening'},{op:'set',id:11,params:{mix:90}},
    {op:'timing',frames:12,fps:8},{op:'key',id:11,key:'mix',value:25,frame:0},
    {op:'bypass',id:11,enabled:false},{op:'output',id:4}]);
  assert.equal(T.inspect(d,11).layer,4);
  assert.equal(d.output,4);assert.deepEqual(T.inspect(d,4).inputs,[2,11]);
  assert.deepEqual(doc,E.example());
});
test('invalid edits, cycles, unsupported commands and unauthorized tools fail closed',async()=>{
  const doc=E.example();
  for(const bad of [{op:'set',id:3,params:{x:-1}},{op:'connect',id:2,port:0,source:9},
    {op:'set',id:3,params:{anything:42}},{op:'delete',id:1}]){
    assert.throws(()=>T.apply(doc,[{op:'rename',id:3,label:'Uncommitted'},bad]));
    assert.deepEqual(doc,E.example());
  }
  const j=job([response({tool_calls:[call('edit_project',{operations:[{op:'output',id:1}]})]})],false);
  await assert.rejects(j.run(),/unavailable/);
  assert.deepEqual(j.history[0].tools.map(t=>t.function.name),['search_nodes','session_status','guide','read_project','search_pixelfx','compare_pixelfx','probe_particle','probe_light','probe_field','sample_frame','compare_frames','check_loop','validate_edit']);
  assert.equal(j.doc.output,9);
});
test('assistant reads its own draft, counts each response once and rejects an unfinished turn',async()=>{
  const op=call('edit_project',{operations:[{op:'output',id:1}]});
  const j=job([response({tool_calls:[op]},{prompt_tokens:30,completion_tokens:4}),
    response({tool_calls:[call('read_project',{})]},{total_tokens:10}),response({content:'Done'})]);
  const result=await j.run();
  assert.equal(result.draft.output,1);assert.equal(j.doc.output,9);
  assert.deepEqual(j.totals,{input:30,output:4,total:44,missing:1});
  assert.equal(JSON.parse(j.history[2].messages.at(-1).content).output,1);
  const broken=job([response({tool_calls:[op]}),{error:'Stopped'}]);
  await assert.rejects(broken.run(),/Stopped/);assert.equal(broken.doc.output,9);
});
