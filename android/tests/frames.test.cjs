'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const F=require('../assets/frames'),T=require('../assets/tools'),E=require('../assets/engine');
const call=(name,args)=>({tool_calls:[{id:'c',type:'function',function:{name,arguments:JSON.stringify(args)}}]});
const step={task:'Decide what to do',current:1},skip=call('finish_step',{success:true,no_op:true,summary:'This step is redundant.'});
async function run(script,options={}){
  const seen=[],doc=E.example();
  const r=await T.turn({doc,frame:0,selected:3,editable:true,history:[],update(){},prompt:'Check the loop',
    usage:{input:0,output:0,total:0,missing:0},
    send:async body=>{seen.push(structuredClone(body));return {choices:[{message:script.shift()||{content:'No.'}}]};},...options});
  return {...r,seen,doc,read:i=>JSON.parse(seen[i].messages.at(-1).content)};
}
test('visible premultiplied differences include alpha, ignore transparent RGB, and locate changes',()=>{
  const x=[0,0,0,0,255,0,0,255,0,0,0,0,0,0,0,0],y=x.slice();
  y[0]=255;
  a.equal(F.difference(x,y,2,2).changed_pixels,0);
  y[7]=0;
  a.deepEqual(F.difference(x,y,2,2),{changed_pixels:1,changed_percent:25,mean_abs_rgba:31.875,max_channel_delta:255,bounds_xywh:[1,0,1,1]});
});
test('local comparisons include different nodes, any frames, a staged graph and no image sharing',async()=>{
  const r=await run([call('compare_frames',{node_a:3,node_b:1,frame:12}),
    call('set_param',{id:3,key:'x',value:25}),call('compare_frames',{}),{content:'Checked.'}]);
  a.ok(r.read(1).changed_pixels>0);a.equal(r.read(1).b.frame,12);
  a.equal(r.read(3).a.node_id,r.doc.output);a.equal(r.read(3).changed_pixels,0);
  a.equal(r.read(3).b.frame,23);
  a.throws(()=>F.measure(r.doc,'compare_frames',{node_b:1234}),/Unknown node/);
  a.throws(()=>F.measure(r.doc,'compare_frames',{frame_b:24}),/0–23/);
  a.ok(!JSON.stringify(r.seen).includes('image_url'));
});
test('cadence compares wrap against each neighbor and reports holds, static output and jumps',()=>{
  const key=(frame,value)=>({op:'key',id:3,key:'x',frame,value});
  const doc=T.apply(E.example(),[key(0,20),key(23,60)]);
  const before=structuredClone(doc),seen=[];
  const r=F.measure(doc,'check_loop',{node_id:3},p=>seen.push(p.frame));
  a.equal(seen.length,24);a.equal(r.adjacent_means.length,23);a.match(r.signal,/largest/);
  a.deepEqual(doc,before);
  a.equal(r.seam.mean_abs_rgba,F.measure(doc,'compare_frames',{node_id:3,frame_a:23,frame_b:0}).mean_abs_rgba);
  const held=T.apply(doc,[key(10,60),key(23,20)]);
  a.match(F.measure(held,'check_loop',{node_id:3}).signal,/identical/);
  a.equal(F.measure(doc,'check_loop',{node_id:1}).signal,'static');
});
test('full timeline and further image requests are allowed, old previews release and user files remain',async()=>{
  const ids=[],frames=Array.from({length:24},(_,i)=>i);
  const r=await run([call('compare_preview',{frames,node_id:3}),call('render_frame',{frame:12,node_id:1}),{content:'Reviewed.'}],
    {renderFrame:(d,f)=>{ids.push([d.output,f]);return 'shot'+f;},attachments:[{name:'my file',image:'keep-me'}]});
  a.deepEqual(ids,[...frames.map(f=>[3,f]),[1,12]]);
  a.match(JSON.stringify(r.seen[2].messages),/keep-me/);
  a.doesNotMatch(JSON.stringify(r.seen[2].messages),/shot23/);
  a.equal(r.seen[2].messages.at(-1).content[1].image_url.url,'shot12');
});
test('a sixth tool error returns to the model with the range and it can repair its call',async()=>{
  const errors=[];
  const r=await run([...Array.from({length:6},(_,i)=>call('compare_frames',{frame_a:24+i})),call('check_loop',{}),skip],
    {step,reportFailure:e=>errors.push(e)});
  a.equal(errors.length,6);
  a.deepEqual(r.read(6).valid_frames,[0,23]);a.equal(r.read(6).failed_tool,'compare_frames');
  a.equal(r.read(7).signal,'static');a.equal(r.noOp,true);a.equal(r.count,0);
});
test('explicit explained no-op advances without inspection or undo, never masks a failed or pending edit',async()=>{
  const r=await run([skip],{step});
  a.ok(r.noOp&&r.success);a.equal(r.draft,r.doc);a.equal(r.count,0);a.deepEqual(r.changes,[]);
  for(const value of [32,999]){
    await a.rejects(run([call('set_param',{id:3,key:'x',value}),skip],{step}));
  }
  await a.rejects(run([call('finish_step',{success:true,no_op:true,summary:' '})],{step}));
});
test('check_loop emits its sentence once instead of the letters C, o, m, p',async()=>{
  const lines=[];
  await run([call('check_loop',{}),{content:'Checked.'}],{activity:text=>lines.push(text)});
  a.equal(lines.filter(s=>s.startsWith('Compare wrap')).length,1);
  a.ok(lines.every(s=>s.length>1));
});
