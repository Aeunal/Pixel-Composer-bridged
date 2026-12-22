const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../assets/engine.js');
test('CPU operations use every output byte and leave both inputs unchanged',()=>{
  for(const [id,s] of Object.entries(E.types)){
    if(s.backend!=='kernel')continue;
    for(const [w,h] of [[1,1],[1,11],[19,1],[31,23]]){
      const n=E.node(3,id,s.inputs.map((_,i)=>i+1));
      const inputs=n.inputs.map(k=>Uint8ClampedArray.from({length:w*h*4},(_,i)=>i*(37+k)%251));
      const orig=inputs.map(a=>a.slice());
      const first=E.process(n,w,h,...inputs);
      const spare=new Uint8ClampedArray(first.length).fill(47);
      assert.equal(E.process(n,w,h,inputs[0],inputs[1],spare),spare,id);
      assert.deepEqual(spare,first,id);
      assert.deepEqual(inputs,orig,id);
    }
  }
});
test('edge behavior, alpha conversion, channel selection and straight alpha blur',()=>{
  const rgba=Uint8ClampedArray.of(255,0,0,255,0,255,0,0,0,0,255,128);
  const run=(id,p={})=>Array.from(E.process(E.node(2,id,[1],p),3,1,rgba));
  assert.deepEqual(run('flip'),[0,0,255,128,0,255,0,0,255,0,0,255]);
  assert.deepEqual(run('alpha_grey'),[255,255,255,255,0,0,0,255,128,128,128,255]);
  assert.deepEqual(run('rgb_channel'),[255,255,255,255,0,0,0,0,0,0,0,128]);
  assert.equal(run('gaussian')[5],0);
  assert.equal(run('dilate',{radius:1})[7],255);
  assert.equal(run('erode',{radius:1})[3],0);
});
test('fluid and volume replay from the seed across frame seeks',()=>{
  for(const [type,key] of [['flip_group_inline','steps'],['3d_particle','phase']]){
    const n=E.node(1,type);
    const first=E.process(n,64,48);
    assert.ok(first.some(v=>v!==0));
    const initial=n.p[key];
    n.p[key]=2;
    assert.notDeepEqual(E.process(n,64,48),first);
    n.p[key]=initial;
    assert.deepEqual(E.process(n,64,48),first);
  }
});
test('inner borders include the canvas edge and alpha locks exclude the transparent background',()=>{
  const src=E.process(E.node(1,'flat',[],{color:'#ffffff'}),5,5);
  const bordered=E.process(E.node(2,'outline',[1],{position:'Inside',color:'#cc5522'}),5,5,src);
  assert.deepEqual([...bordered.slice(0,4)],[204,85,34,255]);
  assert.deepEqual([...bordered.slice(48,52)],[255,255,255,255]);
  const top=E.process(E.node(3,'flat',[],{color:'#444444'}),5,5);
  const n=E.node(4,'blend',[2,3],{alpha:'Keep background',mode:'Subtract'});
  bordered[3]=0;
  const output=E.process(n,5,5,bordered,top);
  assert.equal(output[3],0);
  assert.equal(output[48],187);
});
