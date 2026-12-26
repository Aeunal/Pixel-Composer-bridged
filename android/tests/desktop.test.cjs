const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const E=require('../assets/engine.js');
const D=require('../assets/desktop.js');
const M=require('../assets/motion.js');

test('PXCX offset, compressed payload, forward references and preservation',async()=>{
  const data={attributes:{surface_dimension:[12,8]},previewNode:'fx',nodes:[
    {type:'Node_Invert',id:'fx',inputs:[{from_node:'src'},null,{r:{d:0.4}}]},
    {type:'Node_Solid',id:'src',inputs:[{}, {r:{d:0xff123456}}]},
    {type:'Node_HLSL',id:'code',inputs:[{r:{d:'preserve source'}}]}
  ]};
  const header=Buffer.from([80,88,67,88,8,0,0,0]);
  const bytes=Buffer.concat([header,require('node:zlib').deflateSync(JSON.stringify(data))]);
  const r=D.convert(await D.read(bytes));
  assert.equal(r.count,2);
  assert.deepEqual(r.skipped,['Node_HLSL']);
  assert.equal(r.doc.nodes[0].p.color,'#563412');
  assert.equal(r.doc.output,1);
  assert.deepEqual(D.patch(r.doc).data,data);
  r.doc.nodes[1].p.mix=70;
  const out=D.patch(r.doc);
  assert.equal(out.changes,1);
  assert.equal(out.data.nodes[0].inputs[2].r.d,.7);
  assert.deepEqual(out.data.nodes[2],data.nodes[2]);
  assert.deepEqual(D.convert(out.data).doc.nodes[1].p.mix,70);
});
test('actual upstream PXCX fixture survives an unmodified copy',async t=>{
  const path=process.env.PXC_FIXTURE||'datafiles/ffmpeg/hlsl.pxc';
  if(!fs.existsSync(path))return t.skip('Desktop fixture not checked out');
  const data=await D.read(fs.readFileSync(path));
  const r=D.convert(data);
  assert.equal(r.count,1);
  assert.deepEqual(r.skipped,['Node_HLSL']);
  assert.deepEqual(D.patch(r.doc).data,data);
});
test('arithmetic variables and arrays sample per frame, without JS access',()=>{
  const d=E.example();
  d.variables={speed:[2,5]};
  d.nodes[2].expressions={x:'speed*frame+round(5*sin(pi/2))'};
  E.validate(d);
  assert.equal(M.sample(d,3).nodes[2].p.x,20);
  assert.equal(M.sample(d,4).nodes[2].p.x,13);
  for(const s of ['eval(42)','this.constructor','window.foo','1/0','10+']) {
    d.nodes[2].expressions.x=s;
    assert.throws(()=>E.validate(d));
  }
});
test('desktop conversion follows this device canvas limit without changing the desktop file',()=>{
  const data={attributes:{surface_dimension:[2048,600]},nodes:[{type:'Node_Solid',inputs:[]}]};
  const {doc}=D.convert(data);
  assert.deepEqual([doc.width,doc.height],[E.limits.edge,Math.min(E.limits.edge,600)]);
  assert.deepEqual(D.patch(doc).data.attributes.surface_dimension,[2048,600]);
});

const samples=process.env.ARCHIVE_FILE||__dirname+'/../assets/archive.js';
function sampleDoc(title){
  require(samples);
  const asset=PCArchive.examples.find(e=>e.section==='Sample Projects'&&e.title===title);
  return D.convert(JSON.parse(require('node:zlib').inflateSync(Buffer.from(asset.body,'base64')))).doc;
}
const archived={skip:!fs.existsSync(samples)};
test('Tree animates the actual foliage layer and preserves directional trunk outlines',archived,()=>{
  const d=sampleDoc('Tree'),phase=f=>M.sample(d,f).nodes.find(n=>n.id===26).p.phase;
  assert.deepEqual([0,7,15,29].map(phase),[0,84,180,348]);
  const render=f=>E.render(M.sample(d,f),new Map(),[23,16]);
  const start=render(0),wind=render(7);
  for(const id of [26,25,23])assert.notDeepEqual(start.get(id),wind.get(id));
  for(const id of [7,11,16])assert.deepEqual(start.get(id),wind.get(id));
  const outline=d.nodes.find(n=>n.id===15);
  assert.deepEqual(outline.renderParams.filter.map(Number),[0,0,0,1,0,0,1,0,0]);
  outline.renderParams.filter.fill(false);
  assert.notDeepEqual(render(0).get(15),start.get(15));
  assert.deepEqual(D.patch(d).data.nodes[14].attri.filter,Array(9).fill(0));
});
test('Subdivision controls and silhouette choices affect independent seeded layers',archived,()=>{
  const d=sampleDoc('Random Shape Processor'),sub=d.nodes.find(n=>n.id===6),shape=d.nodes.find(n=>n.id===42);
  assert.equal(sub.p.seed,156600);assert.equal(shape.p.seed,755153);
  const draw=()=>E.render(d,new Map(),[6,42]);
  const start=draw();
  sub.renderParams.phase=75;
  assert.notDeepEqual(draw().get(6),start.get(6));
  assert.deepEqual(draw().get(42),start.get(42));
  sub.renderParams.source=1;
  const hsv=draw().get(6);sub.renderParams.colorSeed++;
  assert.notDeepEqual(hsv,draw().get(6));
  const changed=draw().get(6);
  shape.renderParams.forms='t';shape.renderParams.aa=1;
  assert.notDeepEqual(draw().get(42),start.get(42));
  assert.deepEqual(draw().get(6),changed);
  assert.equal(D.patch(d).data.nodes[5].inputs[2].r.d,75);
});
test('Box camera has a linked normal pass, active mask, stable seeks and reversible fast mode',archived,()=>{
  const d=sampleDoc('Box Explode 3D'),p=d.nodes.find(n=>n.id===1);
  const normal=d.nodes.find(n=>n.renderParams?.normals),mix=d.nodes.find(n=>n.type==='mask_mix');
  const draw=f=>E.render(M.sample(d,f),new Map(),[d.output]);
  const fast=draw(0).get(d.output);
  assert.equal(normal.renderParams.sourceId,p.id);
  assert.equal(d.nodes.find(n=>n.id===4).inputs[0],normal.id);
  assert.equal(mix.p.mix,100);
  assert.notDeepEqual(draw(0).get(mix.id),draw(0).get(p.id));
  assert.equal(p.renderParams.view.pitch,35.2);
  const shadow=d.nodes.find(n=>n.renderParams?.alternate);
  assert.equal(shadow.renderParams.view.pitch,90);
  assert.equal(d.nodes.find(n=>n.id===13).inputs[0],shadow.id);
  D.particleCamera(d,p,true);E.validate(d);
  assert.equal(mix.p.mix,100);assert.ok(!mix.bypass);
  const camera=draw(0);
  assert.notDeepEqual(camera.get(mix.id),camera.get(p.id));
  assert.notDeepEqual(camera.get(p.id),camera.get(normal.id));
  assert.deepEqual(camera.get(p.id).filter((_,i)=>i%4===3),camera.get(normal.id).filter((_,i)=>i%4===3));
  assert.notDeepEqual(camera.get(normal.id),draw(7).get(normal.id));
  p.p.seed++;
  assert.notDeepEqual(camera.get(normal.id),draw(0).get(normal.id));
  p.p.seed--;
  assert.deepEqual(camera.get(d.output),draw(0).get(d.output));
  D.particleCamera(d,p,false);
  assert.deepEqual(fast,draw(0).get(d.output));
});

test('Smoke uses cached density by particle age and supports seeking',archived,()=>{
  const d=sampleDoc('Smoke Explosion'),emitter=d.nodes.find(n=>n.id===6);
  const draw=f=>E.render(M.sample(d,f),new Map(),[d.output]);
  const alpha=a=>a.reduce((s,c,i)=>s+(i%4===3?c:0),0);
  const burst=draw(7);
  assert.ok(alpha(burst.get(d.output))>0);
  assert.ok(alpha(draw(20).get(3))<alpha(draw(1).get(3)));
  assert.deepEqual(burst.get(d.output),draw(7).get(d.output));
  emitter.renderParams.animSpeed=[0,0];
  assert.notDeepEqual(burst.get(6),draw(7).get(6));
});
test('Legacy strand tips retain the final gradient stop',archived,()=>{
  const n=sampleDoc('Grass Block').nodes.find(n=>n.id===3);
  const green=()=>Math.max(...E.process(n,64,64).filter((_,i)=>i%4===1));
  const peak=green();n.renderParams.endpoint=false;
  assert.ok(peak>green());
});
test('Legacy region seeds select a stable palette entry',archived,()=>{
  const n=sampleDoc('Ornate circle').nodes.find(n=>n.id===26);
  const mask=new Uint8ClampedArray(64*64*4).fill(255);
  const draw=()=>E.process(n,64,64,mask);
  const old=draw();assert.deepEqual(draw(),old);
  n.renderParams.legacySeed=false;
  assert.notDeepEqual(draw(),old);
});

test('Inline Strand Force survives seeking and affects the animated strands',archived,()=>{
  const d=sampleDoc('Grass Block'),n=d.nodes.find(v=>v.id===3);
  const draw=t=>E.process(M.sample(d,t).nodes.find(v=>v.id===3),64,64);
  assert.deepEqual(n.renderParams.force.path.map(k=>k[0]),[0,19]);
  const x=draw(12);draw(18);
  assert.deepEqual(draw(12),x);
  n.renderParams.force.strength=0;
  assert.notDeepEqual(draw(12),x);
});
test('Gradient sampling retains fractional animated center coordinates',archived,()=>{
  const n=M.sample(sampleDoc('Sci-fi Hex Hole'),57).nodes.find(v=>v.id===10);
  assert.ok(Math.abs(n.renderParams.centerY-(80-130*9/19))<1e-8);
});
test('Alpha threshold retains RGB outside coverage and honors the channel mask',archived,()=>{
  const d=sampleDoc('Smoke Explosion'),n=d.nodes.find(v=>v.id===5);
  const src=Uint8ClampedArray.of(14,26,12,53,40,57,12,174);
  assert.deepEqual([...E.process(n,2,1,src)],[14,26,12,0,40,57,12,255]);
  n.renderParams.channels=7;
  assert.deepEqual(E.process(n,2,1,src),src);
  const smoke=d.nodes.find(v=>v.id===3);
  assert.ok(smoke.renderParams.sourceBuffer&&smoke.renderParams.axialMask);
});
test('FXAA uses fractional corners and channel selection with independent difference output',()=>{
  const n=E.node(1,'fxaa',[2]),src=new Uint8ClampedArray(5*5*4);
  for(let i=0;i<25;i++)src.set(i%5<=Math.floor(i/5)?[20,240,120,255]:[255,0,0,255],4*i);
  const r=n.renderParams={corner:.5,maskMix:1,channels:1};
  const draw=()=>E.process(n,5,5,src);
  const x=draw();
  assert.notDeepEqual(x,src);
  assert.ok(x.every((v,i)=>i%4===0||v===src[i]));
  r.corner=0;assert.deepEqual(draw(),src);
  r.corner=.5;r.difference=true;
  assert.ok(draw().every((v,i)=>i%4!==3||v===255));
});
test('Particle position and normal transforms can be replayed independently',archived,()=>{
  const d=sampleDoc('Box Explode 3D'),p=d.nodes.find(n=>n.id===1);
  D.particleCamera(d,p,true);
  const id=d.nodes.find(n=>n.renderParams?.normals).id;
  const draw=()=>E.render(M.sample(d,0),new Map(),[d.output]).get(id);
  const start=draw();
  p.renderParams.vertexTransform=true;
  const alternate=draw();
  assert.notDeepEqual(start,alternate);
  assert.deepEqual(draw(),alternate);
});
