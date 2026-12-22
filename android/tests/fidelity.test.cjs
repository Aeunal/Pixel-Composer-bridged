const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../assets/engine'),D=require('../assets/desktop'),M=require('../assets/motion');
const image=(doc,frame=0)=>E.render(M.sample(doc,frame),new Map(),[doc.output]).get(doc.output);
const count=surface=>surface.filter((v,i)=>i%4===3&&v).length;
test('isometric roofs, wall and height map are four independent live inputs',()=>{
  const d=E.blank(32,32);
  d.nodes=['#ffffff','#dd0000','#ffffff','#00aa00'].map((color,j)=>E.node(j+1,'flat',[],{color}));
  d.nodes.push(E.node(5,'iso_material',[1,2,3,4],{depth:8}));d.output=5;
  const out=image(E.validate(d));
  assert.ok(out.includes(221)&&out.includes(170));
  d.nodes[2].p.color='#000000';
  const flat=image(d);
  assert.ok(count(flat)<count(out));assert.ok(!flat.includes(170));
  d.nodes[2].p.color='#ffffff';d.nodes[3].p.color='#0000bb';
  assert.ok(image(d).includes(187));
});
test('gear bore and teeth survive import and frame-number keyframes',()=>{
  const inputs=Array.from({length:48},()=>({}));
  for(const [i,d] of [[0,[32,32]],[2,'Gear'],[13,.5],[15,2],[25,8],[26,[.15,.2]]])inputs[i]={r:{d}};
  inputs[27]={anim:true,r:[[[0,0],0],[[0,10],22],[[0,29],45]]};
  const original={attributes:{surface_dimension:[32,32]},animator:{frames_total:30},previewNode:1,nodes:[{type:'Node_Shape',id:1,inputs}]};
  const {doc}=D.convert(original);
  assert.equal(doc.nodes[0].type,'gear');
  assert.equal(M.sample(doc,10).nodes[0].p.angle,22);
  const out=image(doc);
  assert.equal(out[4*(16*32+16)+3],0);
  assert.ok(count(out)>350&&count(out)<750);
  assert.notDeepEqual(image(doc,10),out);
  assert.deepEqual(D.patch(doc).data,original);
});
test('outline secondary output works even for white on white and leaves the primary intact',()=>{
  const n=E.node(2,'outline',[1],{color:'#ffffff',position:'Inside',width:1});
  const src=E.process(E.node(1,'flat',[],{color:'#ffffff'}),7,7);
  assert.equal(count(E.process({...n,renderParams:{only:true}},7,7,src)),24);
  assert.equal(count(E.process(n,7,7,src)),49);
});
test('radial copies stamp the input around an empty center',()=>{
  const d=E.blank(64,64);
  d.nodes=[E.node(1,'shape',[],{radius:4}),E.node(2,'radial_repeat',[1],{count:8})];d.output=2;
  const out=image(d);
  assert.equal(out[(32*64+32)*4+3],0);
  assert.ok(count(out)>7*count(E.render(d).get(1)));
});
test('worker evaluation refreshes textures beyond the first two inputs',()=>{
  const d=E.blank(32,32),run=new (require('../assets/execution'))();
  d.nodes=['#ffffff','#dd0000','#ffffff','#00aa00'].map((color,k)=>E.node(k+1,'flat',[],{color}));
  d.nodes.push(E.node(5,'iso_material',[1,2,3,4],{depth:12}));d.output=5;
  let last;
  for(const [id,color] of [[4,'#00aaaa'],[4,'#0000ff'],[3,'#000000']]){
    d.nodes[id-1].p.color=color;
    let pixels;
    run.visit(d,0,[5],E.limits,(_,version,read)=>pixels=read().slice());
    assert.deepEqual(pixels,image(d));assert.notDeepEqual(last,pixels);last=pixels;
  }
});
test('seeded particle playback is independent of seek order and sprite edits propagate',()=>{
  const d=E.blank(32,32);
  const n=E.node(2,'sprite_emitter',[1],{count:3});
  n.renderParams={sprite:[3,5],dims:[32,32],frames:20,loop:true,life:[6,9],speed:[1,2],direction:[0,0,360]};
  n.keys=[{key:'phase',frame:0,value:0},{key:'phase',frame:19,value:100}];
  d.nodes=[E.node(1,'flat',[],{color:'#77ffaa'}),n];d.frames=20;d.output=2;
  const a=image(d,3);
  assert.notDeepEqual(a,image(d,14));
  assert.deepEqual(a,image(d,3));
  d.nodes[0].p.color='#ee4422';assert.notDeepEqual(a,image(d,3));
});
test('loop, hold, maximum and feedback replay upstream keys without requiring playback',()=>{
  const d=E.blank(32,24);d.frames=8;
  const a=E.node(1,'shape',[],{radius:8,color:'#ff0000'});
  a.keys=[{key:'x',frame:0,value:10},{key:'x',frame:7,value:90}];
  const n=E.node(2,'frame_history',[1],{start:1,count:3});
  n.keys=[{key:'frame',frame:0,value:0},{key:'frame',frame:7,value:7}];
  d.nodes=[a,n];d.output=2;E.validate(d);
  assert.deepEqual(image(d,6),image({...d,output:1},3));
  n.p.mode='Hold';assert.deepEqual(image(d,7),image({...d,output:1},1));
  n.p.mode='Maximum';assert.ok(count(image(d,7))>count(image({...d,output:1},7)));
  n.p.mode='Feedback';assert.equal(count(image(d)),0);
  const run=new (require('../assets/execution'))();
  for(const frame of [4,7,2,4]){
    let pixels;
    run.visit(d,frame,[2],E.limits,(_,version,read)=>pixels=read().slice());
    assert.deepEqual(pixels,image(d,frame));
  }
});
test('animated desktop stripe offsets and gradient shifts keep moving',()=>{
  const inputs=Array.from({length:18},()=>({})),timed=(start,end)=>({anim:true,unit:false,r:[[[0,0],start],[[0,9],end]]});
  inputs[1]={unit:true,r:{d:.25}};inputs[2]={r:{d:90}};inputs[4]=timed([0,0],[0,3]);inputs[10]={r:{d:.5}};
  const grad=Array.from({length:12},()=>({}));grad[5]=timed(.3,-.3);
  const {doc}=D.convert({attributes:{surface_dimension:[32,32]},animator:{frames_total:10},nodes:[{id:1,type:'Node_Stripe',inputs},{id:2,type:'Node_Gradient',inputs:grad}],previewNode:1});
  assert.equal(M.sample(doc,9).nodes[0].p.dy,3);assert.notDeepEqual(image(doc),image(doc,9));
  doc.output=2;assert.notDeepEqual(image(doc),image(doc,9));
});
