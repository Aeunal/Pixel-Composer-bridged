const test=require('node:test'),a=require('node:assert/strict');
const E=require('../assets/engine'),G=require('../assets/advice'),T=require('../assets/tools'),{Model}=require('../assets/session');
function planet(scale){
  const d=E.blank(128,128);
  d.nodes=[E.node(1,'perlin',[],{seed:42,scale,octaves:2,a:'#000000',b:'#ffffff'}),
    E.node(2,'threshold',[1],{a:'#145fae',b:'#74b961',cut:50}),E.node(3,'sphere',[2])];
  d.output=3;return E.validate(d);
}
function edges(d){
  const p=E.render(d).get(2);let n=0;
  for(let x=1;x<128;x++)for(let y=0;y<128;y++){
    const i=(y*128+x)*4;if(p[i]!==p[i-4])n++;
  }
  return n;
}
const call=(name,args={})=>({tool_calls:[{id:'a',type:'function',function:{name,arguments:JSON.stringify(args)}}]});
const end={content:'Finished this step.'};
async function run(replies,options={}){
  const sent=[],events=[];
  const r=await T.turn({doc:planet(4),frame:0,editable:true,selected:3,transaction:'tx',history:[],
    usage:{input:0,output:0,total:0,missing:0},update(){},prompt:'Larger landmasses',activity:s=>events.push(s),
    send:async b=>{sent.push(structuredClone(b));return {choices:[{message:replies.shift()}]};},...options});
  return {...r,sent,events};
}
test('effect discovery, valid recipe references and live control metadata',()=>{
  for(const [q,id] of [['planet','sphere'],['clouds','flow_noise'],['static TV','shader'],['lava','ridge_noise'],['coastline','threshold']])
    a.ok(G.search(q).nodes.some(n=>n.id===id));
  for(const r of G.techniques)for(const id of r.nodes)a.ok(E.types[id]);
  for(const [id,t] of Object.entries(E.types)){
    const info=T.guide(id);a.ok(info.description);
    for(const related of info.related)a.ok(E.types[related]);
    for(const key of Object.keys(t.params)){
      const p=info.params[key];a.ok(p.hint&&p.unit);if(p.type==='integer'){a.notEqual(p.unit,'value');a.doesNotMatch(p.hint,/Compare a low and high/);}a.equal(p.default,t.params[key].value);
    }
  }
  a.ok(G.info('perlin').examples.next.threshold>=1);
});
test('rendered coastlines get broader with pixel spacing and finer with direct lattice count',()=>{
  const small=planet(4),big=planet(24);
  a.ok(edges(small)>edges(big)*2);
  const model=new Model(E.blank(128,128));const direct=model.add('perlin');
  for(const d of [small,big])d.nodes[0].renderParams=direct.renderParams;
  a.ok(edges(big)>edges(small)*2);
  a.match(T.inspect(big,1).schema.scale.hint,/smaller features/);
  a.match(T.inspect(planet(4),1).schema.scale.hint,/larger/);
});
test('parameter sweep, frame strip and original vs draft respect sharing and do not mutate the document',async()=>{
  const doc=planet(4),original=structuredClone(doc),seen=[];
  const renderFrame=(d,f)=>{seen.push([d.nodes[0].p.scale,f]);return 'frame-'+f+'-'+d.nodes[0].p.scale;};
  const sweep=call('compare_preview',{node_id:1,key:'scale',values:[4,20,40]});
  const r=await run([sweep,end],{doc,renderFrame,editable:false});
  a.deepEqual(seen,[[4,0],[20,0],[40,0]]);a.deepEqual(doc,original);a.equal(r.count,0);
  a.ok(!(await run([end])).sent[0].tools.some(t=>t.function.name==='compare_preview'));
  seen.length=0;
  await run([call('set_param',{id:1,key:'scale',value:24}),call('compare_preview',{frame:8}),end],{doc,renderFrame});
  a.deepEqual(seen,[[4,8],[24,8]]);
  seen.length=0;
  await run([call('compare_preview',{frames:[0,12,23]}),end],{doc,renderFrame});
  a.deepEqual(seen,[[4,0],[4,12],[4,23]]);
  a.deepEqual(doc,original);
});
test('compaction retains intent, tool boundaries, permission and draft progress',async()=>{
  const ops=[call('set_param',{id:1,key:'scale',value:20}),...Array.from({length:10},(_,frame)=>call('sample_frame',{frame}))];
  const r=await run([...ops,end]);
  a.equal(r.count,1);a.equal(r.draft.nodes[0].p.scale,20);
  for(const index of [5,10]){
    const {messages}=r.sent[index];
    a.ok(messages.length<=5);
    a.match(messages[0].content,/Current app checkpoint/);a.match(messages[0].content,/"staged":1/);
    a.equal(messages[1].content,'Larger landmasses');a.equal(messages.at(-2).tool_calls[0].id,messages.at(-1).tool_call_id);
  }
  a.equal(r.events.filter(s=>s.includes('Condensed')).length,2);
});
test('repeated tool calls trigger a final response or explicit draft review, never an implicit partial commit',async()=>{
  const change=call('set_param',{id:1,key:'scale',value:20}),read=call('read_project',{node_id:1});
  const r=await run([change,read,read,read,read]);
  a.equal(r.count,0);a.equal(r.draft.nodes[0].p.scale,4);a.equal(r.review.draft.nodes[0].p.scale,20);
  a.equal(r.sent.at(-1).tools.length,0);a.match(r.answer,/review/);
  const full=await run([change,...Array.from({length:15},(_,frame)=>call('sample_frame',{frame}))]);
  a.equal(full.count,0);a.equal(full.review.count,1);a.equal(full.sent.length,15);
  const good=await run([change,change,end]);
  a.equal(good.count,1);
});
test('reversals and repeated edits are visible, internal receipts stay out of prose',async()=>{
  const history=[12,8,4].flatMap(after=>[{role:'user',content:'More'}, {role:'assistant',content:'Previous step',receipt:{changes:[{id:1,field:'scale',before:after+4,after}]}}]);
  const r=await run([call('set_param',{id:1,key:'scale',value:20}),{content:'Applied 1 operations to #1.\nTried 20.\nHistorical app receipt {"status":"ok"}'}],{history});
  a.ok(r.events.some(e=>e.includes('reverses')));a.ok(r.events.some(e=>e.includes('recent values')));
  a.equal(r.answer,'Tried 20.');
});
test('spacing direction warnings and effective animated values come from the actual draft',async()=>{
  const wrong=await run([call('set_param',{id:1,key:'scale',value:2}),end]);
  a.match(wrong.events.join(' '),/tends to make features smaller/);
  a.equal(wrong.draft.nodes[0].p.scale,2);
  const direct=new Model(E.blank(64,64)).add('perlin');
  a.equal(G.spacingWarning(direct,4,2,'Larger islands'),undefined);
  a.match(G.spacingWarning(direct,4,8,'Larger islands'),/smaller/);
  const doc=planet(4);doc.nodes[0].keys=[{key:'scale',frame:0,value:7}];
  const t=await run([call('add_key',{id:1,key:'scale',value:24,frame:23}),end],{doc});
  const r=JSON.parse(t.sent[1].messages.at(-1).content);
  a.deepEqual(r.sampled,[{id:1,key:'scale',frame:0,before:7,after:7}]);
  a.match(r.guidance.join(' '),/unchanged/);
});
test('a complete planet step keeps the scale hint intact across context compaction',async()=>{
  const r=await run([
    call('search_nodes',{query:'continents'}),call('read_project',{node_id:1}),call('guide',{node_id:1}),
    call('compare_preview',{node_id:1,key:'scale',values:[4,20,40]}),
    call('validate_edit',{operations:[{op:'set',id:1,key:'scale',value:20}]}),
    call('set_param',{id:1,key:'scale',value:20}),call('sample_frame',{node_id:1,frame:0}),end
  ],{renderFrame:d=>'picture-'+d.nodes[0].p.scale});
  const index=r.events.findIndex(s=>s.startsWith('Inspected #1'));
  a.ok(index>=0);a.match(r.events[index+1],/Higher makes larger/);
  a.ok(r.events.every(s=>s.length>1));
  a.doesNotMatch(JSON.stringify(r.sent[5]),/picture-40/);
  a.deepEqual(r.changes,[{id:1,field:'scale',before:4,after:20}]);
});
