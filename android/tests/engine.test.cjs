const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../assets/engine.js');

test('mobile JSON round trip retains all rendered pixels', () => {
  const d=E.example();
  const copy=E.validate(JSON.parse(JSON.stringify(d)));
  assert.deepEqual(E.render(copy), E.render(d));
});
test('all node defaults render at odd dimensions', () => {
  for (const [type,spec] of Object.entries(E.types)) {
    const d=E.blank(7,3);
    const n=E.node(2,type,spec.inputs.map(()=>1));
    if(spec.inputs[0]==='Particles')d.nodes[0]=E.node(1,'particle_emit');
    if(['camera3d','scene3d'].includes(type))d.nodes[0]=E.node(1,'box3d');
    if(type==='smoke_add')d.nodes[0]=E.node(1,'smoke_domain');
    if (type==='image') n.rgba=Buffer.alloc(7*3*4,127).toString('base64');
    d.nodes.push(n);
    d.output=2;
    const result=E.render(E.validate(d)).get(2);
    assert.equal(result.length,84,type);
    if(type==="life") assert.ok(result.every(v=>v===0),"A full board dies from overcrowding");
    else assert.ok(result.some(v=>v>0),type);
  }
});
test('rejects cycles and missing links without mutating connections', () => {
  const d=E.example();
  assert.throws(()=>E.connect(d,2,0,9), /loop/);
  assert.throws(()=>E.connect(d,2,0,42), /Missing/);
  assert.equal(E.canConnect(d,4,0,9),false);
  assert.deepEqual(d,E.example());
  E.connect(d,2,0,3);
  assert.equal(d.nodes[1].inputs[0],3);
});
test('rejects invalid projects including disconnected cycles', () => {
  for (const corrupt of [
    d=>d.width=65536,d=>d.output=42,d=>d.nodes[0].type='constructor',
    d=>d.nodes[0].p.top='invalid',d=>d.nodes[1].p.levels=1,
    d=>d.nodes.push(E.node(42,'gray',[42])),d=>d.nodes.push(d.nodes[0]),
    d=>d.nodes.push(E.node(42,'image')),d=>d.nodes[0].inputs=[2]
  ]) {
    const d=E.example(); corrupt(d); assert.throws(()=>E.validate(d));
  }
});
test('inverting and moving pixels preserves RGBA', () => {
  const d=E.blank(2,1);
  const image=E.node(1,'image');
  image.rgba=Buffer.from([1,2,3,100,10,20,30,255]).toString('base64');
  d.nodes=[image,E.node(2,'invert',[1]),E.node(3,'offset',[2],{dx:-1})];
  assert.deepEqual([...E.render(E.validate(d)).get(3)],[245,235,225,255,254,253,252,100]);
});
test('source over uses straight alpha on transparent backgrounds', () => {
  const d=E.blank(1,1);
  d.nodes[0].p.color='#0000ff';
  d.nodes.push(E.node(2,'flat',[],{color:'#ff0000'}), E.node(3,'blend',[1,2],{opacity:50}));
  assert.deepEqual([...E.render(d).get(3)],[128,0,128,255]);
  d.nodes[0]=E.node(1,'image');
  d.nodes[0].rgba='AAAAAA==';
  assert.deepEqual([...E.render(d).get(3)],[255,0,0,128]);
});
test('cached rendering invalidates only downstream surfaces', () => {
  const d=E.example(), cache=new Map();
  const orig=E.render(d,cache);
  d.nodes[2].p.x=0;
  const next=E.render(d,cache);
  assert.equal(next.get(2),orig.get(2));
  assert.notDeepEqual(next.get(9),orig.get(9));
  assert.deepEqual(next,E.render(d));
});
test('mask uses selected matte channel and preserves source color',()=>{
  const d=E.blank(1,1);
  d.nodes.push(E.node(2,'flat',[],{color:'#000000'}),E.node(3,'mask',[1,2],{channel:'Luminance'}));
  assert.deepEqual([...E.render(d).get(3)],[255,145,104,0]);
});
test('blur uses premultiplied alpha, identity transform keeps pixels',()=>{
  const d=E.blank(3,1);
  const img=E.node(1,'image');
  img.rgba=Buffer.from([0,0,0,0,255,0,0,255,0,0,0,0]).toString('base64');
  d.nodes=[img,E.node(2,'blur',[1],{radius:1}),E.node(3,'transform',[2])];
  const r=E.render(E.validate(d));
  assert.deepEqual([...r.get(2).slice(4,8)],[255,0,0,85]);
  assert.deepEqual(r.get(2),r.get(3));
});
test('Life blinker rotates and returns to its starting state',()=>{
  const d=E.blank(5,5),raw=Buffer.alloc(100);
  for(const i of [11,12,13])raw.fill(255,i*4,i*4+4);
  const n=E.node(1,'image');n.rgba=raw.toString('base64');
  d.nodes=[n,E.node(2,'life',[1])];
  function alive(){
    const pixels=E.render(d).get(2);
    return [...Array(25).keys()].filter(i=>pixels[i*4+3]!==0);
  }
  assert.deepEqual(alive(),[7,12,17]);
  d.nodes[1].p.steps=2;
  assert.deepEqual(alive(),[11,12,13]);
});
test('3D surface masks corners and keeps lit central pixels',()=>{
  for(const type of ['sphere','cube']) {
    const d=E.blank(32,32);
    d.nodes.push(E.node(2,type,[1]));
    const pixels=E.render(d).get(2);
    assert.equal(pixels[3],0);
    assert.equal(pixels[(16*32+16)*4+3],255);
  }
});
test('shader scanlines affect odd rows only and preserve alpha',()=>{
  const d=E.blank(1,2);
  d.nodes.push(E.node(2,'shader',[1],{mode:'Scanlines',strength:100}));
  assert.deepEqual([...E.render(d).get(2)],[255,145,104,255,0,0,0,255]);
});
