'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const V=require('../assets/fx-review'),E=require('../assets/engine'),S=require('../assets/stage'),T=require('../assets/tools');
const example=()=>E.particles.example(E),id='projectiles/laser-bolt';
test('the inventory covers every reference, dependency, option and native mapping, including direct weather row helpers',async()=>{
  const {fx}=await S.ready(),all=Object.entries(fx);
  a.equal(all.length,244);a.deepEqual(Object.keys(require('../assets/fx-index').records),Object.keys(fx));
  let ticks=0;
  for(const [effect_id,m] of all){
    const r=await V.search({effect_id});ticks+=r.frames;
    a.equal(r.frames,Math.ceil(m.meta.duration*30));
    a.deepEqual(r.options,m.meta.options||{});
    for(const child of r.children)a.ok(fx[child]);
    for(const v of Object.values(r.mapping.candidates))a.ok(v===null||E.types[v],v);
  }
  a.equal(ticks,21912);
  const laser=await V.search({effect_id:id});
  a.deepEqual(laser.drawing_calls,{line:72,glow:80,shade:15,dot:315,px:347,glowLine:15});
  a.ok(laser.helpers.includes('projectiles/_lib#beat'));
  a.ok((await V.search({effect_id:'weather/fog'})).helpers.includes('weather/_lib#rows'));
  a.equal((await V.search({query:'laser bolt'})).results[0].effect_id,id);
  a.equal((await V.search({query:'verified'})).total,Object.keys(V.verified).length);
  a.equal((await V.search({query:'rig'})).results.some(r=>r.rig),true);
  await a.rejects(V.search({effect_id:'__proto__'}),/Unknown effect/);
});
test('full timeline compares four planes, variable bindings and motion. Single-frame matches never certify a graph',async()=>{
  const doc=example(),before=structuredClone(doc);
  for(const [length,seed] of [[40,2],[56,42],[80,7]]){
    const d=T.apply(doc,[{op:'variable',key:'beamLength',value:length},{op:'variable',key:'trailSeed',value:seed}]);
    const q=await V.scan(d);
    a.ok(q.exact);a.equal(q.matching,15);a.equal(q.first_difference,null);
    a.deepEqual(q.options,{length,seed});a.equal(q.motion.gap,0);a.equal(q.seam.reference,q.seam.draft);
    for(const pass of V.channels)a.equal(q.passes[pass].changed_pixels,0);
  }
  const one=await V.scan(doc,{frame:14});
  a.equal(one.matching,1);a.equal(one.exact,false);
  a.deepEqual(doc,before);
});
test('missing spiral, dimmed light, shifted pivot and time offset have distinct numeric signatures',async()=>{
  const missing=example();missing.nodes.find(n=>n.id===16).inputs[0]=24;
  const report=await V.scan(missing);
  a.deepEqual(report.first_difference.passes,['base','final']);
  a.equal(report.passes.base.changed_frames,15);a.equal(report.passes.light.changed_frames,0);
  const dim=example();dim.nodes.find(n=>n.id===4).p.intensity=0;
  const dark=await V.scan(dim);
  a.equal(dark.passes.base.changed_pixels,0);a.equal(dark.passes.light.changed_frames,15);
  a.ok(dark.passes.alpha.changed_pixels>0);a.equal(dark.passes.light.worst.peak_xy.length,2);
  const shifted=example();shifted.points[0].x++;
  const spatial=await V.scan(shifted);
  a.deepEqual(spatial.draft_shift,[-1,0]);a.equal(spatial.first_difference.passes.length,4);
  const timing=await V.scan(example(),{frame_offset:1});
  a.equal(timing.first_difference.draft_frame,1);a.ok(timing.motion.gap>0);
  const noMatch=await V.scan(example(),{node_id:20,frame:1});
  a.equal(noMatch.node_id,20);a.equal(noMatch.matching,0);
});
test('cancel and validation leave the draft intact. Raw reference playback and heat maps are seekable',async()=>{
  const d=example(),before=structuredClone(d);
  await a.rejects(V.scan(d,{},()=>{},()=>true),/cancelled/);
  await a.rejects(V.scan(d,{frame:15}),/0 to 14/);
  await a.rejects(V.scan(d,{node_id:777}),/Unknown node/);
  await a.rejects(V.scan(d,{seed:-1}),/Unsupported/);
  const job=await V.open(d,{effect_id:'moves/fireball-throw'});
  try{
    const pixels=V.picture(job.read(26),'final');
    a.equal(pixels[2].some(v=>v),true);
    job.read(4);a.deepEqual(V.picture(job.read(26),'final'),pixels);
    a.ok(job.info.warnings.length);
  }finally{job.close();}
  a.deepEqual(d,before);
});
test('chat compares the staged graph, detects the bad pass and verifies the repair with no vision permission',async()=>{
  const doc=example(),seen=[],messages=[];
  const call=(name,args)=>({tool_calls:[{type:'function',id:'t',function:{name,arguments:JSON.stringify(args)}}]});
  const set=value=>call('edit_project',{operations:[{op:'set',id:4,param:'intensity',value}]});
  const compare=call('compare_pixelfx',{effect_id:id});
  const script=[call('search_pixelfx',{effect_id:id}),set(0),compare,set(doc.nodes.find(n=>n.id===4).p.intensity),compare,{content:'Compared the repaired graph.'}];
  await T.turn({doc,editable:true,selected:4,frame:0,history:[],prompt:'Check and repair light',transaction:'proof',
    usage:{total:0,input:0,output:0,missing:0},update(){},send:async body=>{
      const msg=body.messages.at(-1);if(msg.role==='tool')seen.push(JSON.parse(msg.content));
      messages.push(body);return {choices:[{message:script.shift()||{content:'Finished.'}}]};
    }});
  a.equal(seen[0].effect_id,id);a.ok(seen[2].passes.light.changed_frames);
  a.equal(seen[4].exact,true);a.ok(!JSON.stringify(seen).includes('data:image'));
  a.ok(T.definitions(false).some(t=>t.function.name==='compare_pixelfx'));
});
