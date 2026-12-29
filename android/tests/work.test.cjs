'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const W=require('../assets/work'),E=require('../assets/engine'),T=require('../assets/tools');
const call=(name,args)=>({tool_calls:[{id:'call',type:'function',function:{name,arguments:JSON.stringify(args)}}]});
const step={task:'Move sun',current:1},success=call('finish_step',{success:true,summary:'Position checked.'});
const move=call('edit_project',{operations:[{op:'set',id:3,key:'x',value:44},{op:'set',id:3,key:'y',value:18}]});
async function run(script,options={}){
  const seen=[],events=[],doc=E.example();
  const r=await T.turn({doc,frame:0,selected:3,editable:true,history:[],update(){},prompt:'Make a sunrise',
    usage:{input:0,output:0,total:0,missing:0},observe:v=>events.push(v),
    send:async body=>{seen.push(structuredClone(body));return {choices:[{message:script.shift()||{content:'No.'}}]};},...options});
  return {...r,seen,events,doc};
}
test('review gate removes writes and a plan can only advance after success',async()=>{
  const r=await run([move,call('propose_plan',{steps:['Move sun','Sky']})],{planning:true});
  a.ok(!r.seen[0].tools.some(t=>t.function.name==='edit_project'));
  a.equal(r.draft,r.doc);a.equal(r.doc.nodes[2].p.x,64);
  const p=r.plan;
  a.throws(()=>W.begin(p,r.doc,'t'));p.approved=true;
  W.begin(p,r.doc,'t');a.equal(W.finish(p,false),false);a.equal(p.index,0);
  W.begin(p,r.doc,'t');a.equal(W.finish(p,true),true);
  W.begin(p,r.doc,'u');a.equal(W.finish(p,true),false);
  W.rewind(p,0);a.deepEqual(p.rows.map(s=>s.status),['paused','pending']);
});
test('working snapshots and checkpoints are independent for each action',async()=>{
  const r=await run([move,success],{step});
  a.equal(r.success,true);a.equal(r.events.length,2);
  const [x,xy]=r.events.map(v=>v.doc.nodes[2].p);
  a.deepEqual([x.x,x.y,xy.x,xy.y],[44,43,44,18]);
  const saved=W.snapshot(r.events[0].doc),final=W.snapshot(r.draft,saved);
  a.equal(saved.nodes[0],final.nodes[0]);
  W.restore(final).nodes[2].p.x=11;a.equal(final.nodes[2].p.x,44);
  const failed=await run([move,call('finish_step',{success:false,summary:'Missing data.'})],{step});
  a.equal(failed.success,false);a.equal(failed.draft,failed.doc);
});
test('no completed write is inferred from a claim or an unresolved error',async()=>{
  await a.rejects(run([success],{step}));
  await a.rejects(run([call('set_param',{id:3,key:'x',value:400}),success],{step}));
  a.ok((await run([call('sample_frame',{frame:0}),success],{step:{...step,inspectOnly:true}})).success);
});
test('choices validate their recommendation and staged graph, including suggested sliders',async()=>{
  const options=['Blue','Warm'];
  a.throws(()=>W.choice({question:'Sky?',options,recommended:2}));
  a.throws(()=>W.choice({question:'Sky?',options:['A','A']}));
  const r=await run([move,call('ask_choice',{question:'Sky?',options,recommended:1})],{step});
  a.equal(r.tuning.choice.recommended,1);a.equal(r.count,0);a.equal(r.tuning.changes.length,2);
  const c={node_id:3,key:'radius',recommended:15};
  a.deepEqual(T.tuning(r.doc,{controls:[c]}).recommended,[15]);
  a.throws(()=>T.tuning(r.doc,{controls:[{...c,recommended:999}]}));
});
test('editable palettes survive sampling and invalidate cached CPU and worker output',async()=>{
  const colors=['#000000','#ff0000','#ffffff'],options=[{name:'Red',colors},{name:'Sea',colors:['#113355','#ccffee']}];
  const r=await run([call('ask_palette',{node_id:1,question:'Dawn?',options,recommended:0})],{step});
  const d=r.doc;d.height=81;d.output=1;
  const engine=require('../assets/pipeline'),frames=new engine.Frames();
  const render=()=>frames.render({doc:engine.pack(d).doc,visible:[],selected:1,frame:0}).updates.find(t=>t.id===1)?.pixels;
  const original=render();
  d.nodes[0].colorRamp=r.tuning.choice.sets[0];
  const read=render(),k=40*128*4;
  a.notDeepEqual(read,original);a.ok(read[k]>=254&&read[k+1]<3&&read[k+2]<3);
  a.deepEqual(read,E.render(W.restore(d)).get(1));
  delete d.nodes[0].colorRamp;a.deepEqual(render(),original);
  d.nodes[0].colorRamp=['#xyz'];a.throws(()=>E.validate(d));
});
