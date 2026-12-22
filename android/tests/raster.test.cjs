const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../assets/engine'),R=require('../assets/raster'),M=require('../assets/motion');
test('seeded shape draws are reproducible across buffers and do not share state',()=>{
  const rng=R.artRandom(755153);
  assert.deepEqual(Array.from({length:6},()=>Math.round(2147483647*rng.next())),
    [944821375,2073356885,576464955,570813712,1910094698,590167040]);
  const n=E.node(1,'random_shape',[],{size:15,count:2,seed:13});
  n.renderParams={amount:[2],forms:'ret',mirror:'b',offset:[0,1],range:[.25,.5],cut:0};
  const x=E.process(n,32,32);
  n.p.seed=14;assert.notDeepEqual(x,E.process(n,32,32));
  n.p.seed=13;assert.deepEqual(E.process(n,32,32,null,null,x.slice().fill(255)),x);
});
test('legacy adjustments preserve alpha and exposure is applied once',()=>{
  const d=E.blank(1,1),n=E.node(2,'adjust',[1]);
  delete n.p.exposure;
  d.nodes.push(n);d.output=2;
  const m=E.validate(d).nodes[1];
  assert.equal(m.p.exposure,100);
  const src=new Uint8ClampedArray([200,90,6,37]);
  assert.deepEqual(E.process(m,1,1,src),src);
  m.p.exposure=150;
  assert.deepEqual(Array.from(E.process(m,1,1,src)),[255,135,9,37]);
});
test('outline window rejects empty neighborhoods without changing interior or edge pixels',()=>{
  const w=33,h=27,src=new Uint8ClampedArray(w*h*4);
  for(let y=1;y<22;y++)for(let x=2;x<15;x++)src[(y*w+x)*4+3]=255;
  for(const position of ['Inside','Outside']){
    const n=E.node(2,'outline',[1],{width:4,position});
    n.renderParams={only:true,stroke:true,profile:1,threshold:.5};
    const out=E.process(n,w,h,src);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const inside=x>=2&&x<15&&y>=1&&y<22;
      const expected=position==='Inside'?inside&&(x<6||x>=11||y<5||y>=18):!inside&&x<19&&y<26;
      assert.equal(out[(y*w+x)*4+3],expected?255:0);
    }
  }
});
test('animated camera import retains separate floor and wall tracks, profile, offsets and exposure',t=>{
  const file=process.env.ARCHIVE_FILE||__dirname+'/../assets/archive.js';
  if(!require('node:fs').existsSync(file))return t.skip('Requires packed examples');
  require(file);
  const e=PCArchive.examples.find(e=>e.title==='Sci-fi Hex Hole');
  const data=JSON.parse(require('node:zlib').inflateSync(Buffer.from(e.body,'base64')));
  const {doc}=require('../assets/desktop').convert(data);
  const at=(id,frame)=>M.sample(doc,frame).nodes.find(n=>n.id===id);
  assert.equal(at(2,0).p.height,0);assert.equal(at(2,9).p.height,30);
  assert.equal(at(2,48).p.floorScale,52);assert.equal(at(2,49).p.floorScale,0);
  assert.equal(at(2,9).renderParams.segments,6);
  assert.equal(at(7,69).p.dy,128);
  assert.equal(at(41,48).p.exposure,125);
  assert.equal(at(19,48).p.strength,200);
  const wall=at(2,24),tex=new Uint8ClampedArray(64*64*4).fill(255);
  const before=E.process(wall,64,64,tex,tex);
  wall.p.yaw+=20;
  assert.notDeepEqual(before,E.process(wall,64,64,tex,tex));
});
