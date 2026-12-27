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
  const draw=f=>E.render(M.sample(d,f),new Map(),[d.output,p.id]);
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
  const intensity=a=>a.reduce((s,c,i)=>s+(i%4===0?c:0),0);
  assert.ok(intensity(draw(20).get(3))<intensity(burst.get(3)));
  assert.equal(alpha(burst.get(3)),255*d.width*d.height);
  assert.deepEqual(burst.get(3),burst.get(5));
  d.nodes.find(n=>n.id===3).renderParams.legacyMask=true;
  assert.ok(alpha(draw(20).get(3))<alpha(draw(1).get(3)));
  d.nodes.find(n=>n.id===3).renderParams.legacyMask=false;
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

test('Hex Hole has one editable Outline with a linked second socket and a source camera',archived,()=>{
  const d=sampleDoc('Sci-fi Hex Hole'),outline=d.nodes.find(n=>n.id===15);
  const edge=d.nodes.find(n=>n.outputOf===15);
  assert.equal(d.nodes.find(n=>n.id===29).inputs[0],edge.id);
  assert.equal(d.nodes.find(n=>n.id===2).desktopIndex,1);
  assert.deepEqual(outline.inputs,[28]);
  outline.p.width=6;
  const surface=E.order(d,[edge.id]).at(-1);
  assert.equal(surface.p.width,6);
  assert.ok(surface.renderParams.only);
  const written=D.patch(d).data;
  assert.equal(written.nodes[28].inputs[0].from_index,1);
  assert.equal(written.nodes[28].inputs[0].from_node,written.nodes[14].id);
  assert.deepEqual(written.nodes[17].inputs.slice(1,3).map(p=>p.from_node),[written.nodes[0].id,written.nodes[15].id]);
});

test('Source edits recompile folded smoke settings, survive undo and export the active alpha cutoff',archived,()=>{
  const d=sampleDoc('Smoke Explosion'),m=new (require('../assets/session').Model)(d),before=m.snapshot();
  const src=D.patch(d).data;
  src.nodes[1].inputs[12].r.d=.75;
  m.doc=D.reconcile(d,src);
  const density=()=>m.doc.nodes.find(n=>n.type==='smoke_density');
  assert.equal(density().renderParams.dt,.75);
  assert.ok(m.commit(before));m.travel(false);
  assert.equal(density().renderParams.dt,1);
  assert.equal(m.doc.desktop.nodes[1].inputs[12].r.d,1);
  m.travel(true);assert.equal(density().renderParams.dt,.75);
  m.doc.nodes.find(n=>n.id===5).p.cut=31;
  const updated=D.patch(m.doc).data.nodes[4];
  assert.equal(updated.inputs[8].r.d,.31);
  assert.equal(updated.inputs[2].r.d,.5);
});

test('A subproject consumes compiled inputs and rejects cycles at the project boundary',()=>{
  const Parts=require('../assets/parts'),d=E.example(),out=E.render(d).get(9);
  Parts.partition(d,[1,2,3,4],'Sky');
  const groups=Parts.describe(E.validate(d));
  assert.equal(groups.length,2);
  assert.equal(groups[1].inputs[0].source,4);
  const local=Parts.local(d,groups[1],E.render(d));
  assert.equal(local.nodes.find(n=>n.id===4).type,'image');
  assert.deepEqual(E.render(local).get(9),out);
  assert.throws(()=>Parts.partition(E.example(),[2,6],'Cycle'),/cycle/);
  assert.deepEqual(Parts.describe(JSON.parse(JSON.stringify(d))),groups);
});
test('Junctions preserve the surface and direct surface wires export to their source IDs',()=>{
  const d=E.example();d.nodes.push(E.node(11,'junction',[4]));
  const out=E.render(d).get(9);E.connect(d,6,0,11);
  assert.deepEqual(E.render(E.validate(d)).get(9),out);
  const data={attributes:{surface_dimension:[8,8]},nodes:[
    {type:'Node_Solid',id:'a',inputs:[{},{r:{d:0xff202020}}]},
    {type:'Node_Solid',id:'b',inputs:[{},{r:{d:0xff404040}}]},
    {type:'Node_Invert',id:'out',inputs:[{from_node:'a',from_index:0}]}],previewNode:'out'};
  const x=D.convert(data).doc;E.connect(x,3,0,2);
  assert.equal(D.patch(x).data.nodes[2].inputs[0].from_node,'b');
});
test('Desktop floor changes previews, Follow Path drives the camera, and cube dimensions export',archived,()=>{
  const d=sampleDoc('Box Explode 3D'),n=d.nodes.find(n=>n.id===1),r=n.renderParams.emitter;
  const draw=()=>E.render(M.sample(d,7),new Map(),[1]).get(1);
  const start=draw();r.floor=false;assert.notDeepEqual(draw(),start);
  r.floor=true;D.particleCamera(d,n,true);const camera=draw();
  r.follow=true;r.followPoints=[[-.75,0,.5],[.75,0,.5]];
  assert.notDeepEqual(draw(),camera);
  n.p.size=12;
  assert.deepEqual(D.patch(d).data.nodes[1].inputs[2].r.d,[.12,.12,.24]);
});
test('Added Perlin nodes use the same seeded lattice as desktop imports',archived,()=>{
  const d=sampleDoc('Grass Block'),n=d.nodes.find(n=>n.id===19);
  const m=new (require('../assets/session').Model)(E.blank(16,16));
  const p=m.add('perlin');p.renderParams.lattice=[5.96,5.96];p.p.seed=868571;p.p.octaves=1;
  assert.deepEqual(E.process(n,16,16),E.process(p,16,16));
});

test('Android WebView serves every editor startup script',()=>{
  const html=fs.readFileSync(__dirname+'/../assets/index.html','utf8');
  const java=fs.readFileSync(__dirname+'/../src/io/github/aeunal/composer/Editor.java','utf8');
  const scripts=Array.from(html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g),m=>m[1]);
  assert.ok(scripts.includes('parts.js'));
  for(const script of scripts){
    assert.ok(java.includes('case "'+script+'":'),'Missing WebView asset '+script);
    assert.ok(fs.existsSync(__dirname+'/../assets/'+script),script);
  }
});

test('Region Fill quantizes bounds before both desktop seed formulas',archived,()=>{
  // Isolated white components with bounds from the 1024px Ornate source.
  // Expected indices come from the two upstream sh_region_fill_color shaders
  // replayed with the same RGBA8 coordinate texture.
  const n=sampleDoc('Ornate circle').nodes.find(n=>n.id===26);
  const samples=[[84,39,3,3],[492,113,1,3],[395,169,5,6],[637,142,6,3],[224,224,1,6]];
  const mask=new Uint8ClampedArray(1024*1024*4);
  for(const [x,y] of samples)mask.fill(255,(y*1024+x)*4,(y*1024+x+1)*4);
  for(const legacy of [true,false]){
    n.renderParams.legacySeed=legacy;
    const out=E.process(n,1024,1024,mask);
    for(const [x,y,old,modern] of samples){
      const color=n.renderParams.palette[legacy?old:modern],i=(y*1024+x)*4;
      assert.deepEqual(Array.from(out.slice(i,i+4)),[0,8,16,24].map(k=>color>>>k&255));
    }
  }
});

test('Hex material, meshes and scene remain editable before camera projection',archived,()=>{
  const d=sampleDoc('Sci-fi Hex Hole'),at=id=>d.nodes.find(n=>n.id===id);
  for(const [id,type,inputs] of [[4,'material3d',[11]],[1,'cylinder3d',[4]],[16,'plane3d',[17]],
    [18,'scene3d',[1,16]],[2,'camera3d',[18]]]){
    assert.equal(at(id).type,type);
    assert.deepEqual(at(id).inputs,inputs);
  }
  const draw=()=>E.render(M.sample(d,24),new Map(),[2]).get(2);
  const original=draw();
  at(4).p.u=200;
  assert.notDeepEqual(draw(),original);
  assert.equal(D.convert(D.patch(d).data).doc.nodes.find(n=>n.id===4).p.u,200);
  const changed=draw();
  at(2).p.pass='Normals';
  assert.notDeepEqual(draw(),changed);
  at(2).p.pass='Depth';
  assert.notDeepEqual(draw(),changed);
  at(18).inputs=[11];
  assert.throws(()=>E.validate(d),/Scene inputs/);
});

test('Box particles use one cube and drive separate camera passes',archived,()=>{
  const d=sampleDoc('Box Explode 3D'),at=id=>d.nodes.find(n=>n.id===id);
  assert.equal(at(2).type,'box3d');
  assert.deepEqual(at(1).inputs,[2]);
  assert.deepEqual(at(3).inputs,[1]);
  const draw=()=>E.render(M.sample(d,5),new Map(),[3]).get(3);
  const before=draw();
  at(2).p.sx+=15;
  assert.notDeepEqual(draw(),before);
  const after=draw();
  at(3).p.yaw+=3500;
  assert.notDeepEqual(draw(),after);
  assert.deepEqual(draw(),draw());
});

test('Smoke replays native RGBA, retains the raw blend enum and permits live simulation',archived,async()=>{
  require(samples);
  const item=PCArchive.examples.find(e=>e.title==='Smoke Explosion'&&e.section==='Sample Projects');
  const data=await D.read(Buffer.from(item.body,'base64'));
  const d=D.convert(data).doc,at=id=>d.nodes.find(n=>n.id===id);
  assert.deepEqual([2,4,3,5,7].map(i=>at(i).type),['smoke_domain','smoke_add','smoke_density','threshold','cache_frames']);
  assert.equal(at(6).renderParams.mode,3);
  assert.equal(D.patch(d).data.nodes[5].inputs[73].r.d,4);
  const frame=JSON.parse(data.nodes[6].cache)[7];
  const native=require('node:zlib').inflateSync(Buffer.from(frame.buffer,'base64'));
  const draw=()=>E.render(M.sample(d,7),new Map(),[7]).get(7);
  const pixels=draw();
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const i=4*(y*64+x),j=4*((y>>1)*32+(x>>1));
    for(let c=0;c<4;c++)assert.equal(pixels[i+c],native[j+c]);
  }
  at(7).p.source='Live';
  assert.notDeepEqual(draw(),pixels);
});

test('Feedback reads the preceding adjusted surface even on random seeks',archived,()=>{
  const d=sampleDoc('Smoke Explosion');
  const draw=(f,id)=>E.render(M.sample(d,f),new Map(),[id]).get(id);
  const previous=draw(7,17);
  assert.deepEqual(previous,draw(6,9));
  assert.notDeepEqual(previous,draw(3,17));
  assert.deepEqual(previous,draw(7,17));
});

test('Live smoke stays close to every native frame without reading Cache Array',archived,()=>{
  const d=sampleDoc('Smoke Explosion'),data=D.patch(d).data;
  const frames=JSON.parse(data.nodes[6].cache).filter(f=>f.buffer);
  assert.equal(frames.length,24);
  const live=E.order(d,[5]).map(n=>n.id);
  assert.deepEqual(live,[2,4,3,5]);
  for(const [f,entry] of frames.entries()){
    const native=require('node:zlib').inflateSync(Buffer.from(entry.buffer,'base64'));
    const pixels=E.render(M.sample(d,f),new Map(),[5]).get(5);
    let error=0;
    for(let y=0;y<32;y++)for(let x=0;x<32;x++){
      const i=4*(y*2*64+x*2),j=4*(y*32+x);
      for(let c=0;c<3;c++)error+=Math.abs(pixels[i+c]-native[j+c]);
      assert.equal(pixels[i+3],native[j+3]);
    }
    assert.ok(error/(32*32*3)<.6,'Live frame '+f);
  }
  for(const i of [2,9]){
    const port=data.nodes[3].inputs[i];
    port.unit=false;port.r.d=port.r.d.map(x=>x*32);
  }
  const absolute=D.convert(data).doc;
  const draw=doc=>E.render(M.sample(doc,7),new Map(),[5]).get(5);
  assert.deepEqual(draw(absolute),draw(d));
  const add=absolute.nodes.find(n=>n.id===4);
  add.p.x=25;add.p.radius=25;
  assert.notDeepEqual(draw(absolute),draw(d));
  const patched=D.patch(absolute).data.nodes[3].inputs;
  assert.deepEqual(patched[2].r.d,[8,22.4]);
  assert.deepEqual(patched[9].r.d,[8,8]);
});
test('CW keeps the rotated floor in front of the open cylinder for either rotation encoding',archived,()=>{
  const d=sampleDoc('Sci-fi Hex Hole'),at=id=>d.nodes.find(n=>n.id===id);
  const cam=at(2),plane=at(16),scene=at(18);
  assert.equal(cam.p.cull,'CW');
  assert.equal(plane.p.ry,180);
  assert.equal(plane.p.both,'Off');
  const draw=(doc=d,id=2,frame=24)=>E.render(M.sample(doc,frame),new Map(),[id]).get(id);
  const original=draw(),px=(32+46*d.width)*4;
  scene.p.visible='A';
  const wall=draw();
  assert.ok(wall[px+3]===0&&original[px+3]===255);
  assert.ok(original.filter((v,i)=>i%4===3&&v!==wall[i]).length>150);
  scene.p.visible='B';
  const floor=draw();
  cam.p.cull='CCW';assert.ok(!draw().some(Boolean));
  plane.p.both='On';assert.deepEqual(draw(),floor);
  plane.p.both='Off';cam.p.cull='CW';scene.p.visible='Both';
  const data=D.patch(d).data;
  assert.deepEqual(data.nodes[15].inputs[1].r.d,[0,180,0]);
  data.nodes[15].inputs[1].r.d=[0,1,0,0];
  const quaternion=D.convert(data).doc;
  assert.deepEqual(draw(quaternion),original);
  for(const f of [24,57])assert.deepEqual(draw(quaternion,d.output,f),draw(d,d.output,f));
  plane.p.ry=0;assert.deepEqual(draw(),wall);
  assert.deepEqual(D.patch(d).data.nodes[15].inputs[1].r.d,[0,0,0]);
  plane.p.ry=180;
  // Saved 0.21.0 documents stored the rotation only in the descriptor.
  delete plane.renderParams.initialRotation;plane.renderParams.meshWinding=false;plane.p.ry=0;
  assert.deepEqual(draw(),original);
});
test('Camera clip planes, positioning and normal direction survive PXC edits',archived,()=>{
  const d=sampleDoc('Sci-fi Hex Hole'),cam=d.nodes.find(n=>n.id===2);
  const draw=()=>E.render(M.sample(d,24),new Map(),[2]).get(2);
  const original=draw();
  cam.renderParams.clip=[.01,1];assert.ok(!draw().some(Boolean));
  cam.renderParams.clip=[.1,20];cam.renderParams.placement=1;cam.renderParams.eye=[0,3,2];
  assert.notDeepEqual(draw(),original);
  const out=D.patch(d).data.nodes[1].inputs;
  assert.deepEqual(out[5].r.d,[.1,20]);assert.equal(out[13].r.d,1);
  assert.deepEqual(out[0].r.d,[0,3,2]);
  cam.p.pass='Normals';const normals=draw();
  cam.renderParams.flipNormalX=true;
  assert.notDeepEqual(draw(),normals);
});
