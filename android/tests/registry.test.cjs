const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../assets/registry.js');
const E=require('../assets/engine.js');
const D=require('../assets/desktop.js');
const {Model}=require('../assets/session.js');

test('every shipped node has a unique category and a versioned descriptor',()=>{
  const entries=Object.values(R.categories).flat();
  assert.deepEqual(entries.sort(),Object.keys(E.types).sort());
  for(const id of entries){
    const t=R.types[id];
    assert.equal(t.version,E.node(1,id).version);
    assert.ok(Object.isFrozen(t.params));
    assert.equal(t.id,id);
  }
});
test('pre-0.7 projects upgrade without changing pixels or the source file',()=>{
  const old=E.example();
  delete old.schema;
  for(const n of old.nodes)delete n.version;
  old.nodes[2].keys=[{frame:2,key:'x',value:70}];
  old.desktop={preserve:['opaque']};
  const original=JSON.stringify(old);
  const next=new Model(old).doc;
  assert.equal(next.schema,2);
  assert.equal(JSON.stringify(old),original);
  assert.deepEqual(E.render(old),E.render(next));
  assert.equal(E.validate(next),next);
  assert.deepEqual(next.desktop,old.desktop);
  assert.deepEqual(next.nodes[2].keys,old.nodes[2].keys);
  assert.throws(()=>E.validate({...old,schema:99}),/schema/);
  next.nodes[0].version=2;
  assert.throws(()=>E.validate(next),/version/);
});
test('all desktop mappings round trip static inputs and opaque metadata',()=>{
  for(const [type,[id,fields]] of Object.entries(R.mappings)){
    const inputs=Array.from({length:80},()=>({r:{d:1},custom:'retain'}));
    R.types[id].inputs.forEach((_,i)=>inputs[type==='node_normal_light'?1:type==='node_3d_mesh_extrude'?4:type==='node_composite'?4+i*8:type==='node_3d_transform_image'?4:type==='node_pixel_math'&&i===1?2:i]={from_node:1});
    const data={attributes:{surface_dimension:[7,3]},nodes:[
      {type:'node_solid',id:1,inputs:[{}, {r:{d:0xff001122}}]},
      {type,id:2,inputs,plugin:{unknown:true}}
    ],previewNode:2};
    const doc=D.convert(data).doc;
    assert.equal(doc.nodes.at(-1).type,id);
    assert.deepEqual(D.patch(doc).data,data);
    for(const [key,[port,kind]] of Object.entries(fields)){
      const p=R.types[id].params[key];
      const value=kind==='color'?'#123456':doc.nodes.at(-1).p[key]===p.min?p.max:p.min;
      doc.nodes.at(-1).p[key]=value;
      const copy=D.patch(doc).data;
      assert.deepEqual(copy.nodes[1].plugin,data.nodes[1].plugin);
      assert.equal(copy.nodes[1].inputs[port].custom,'retain');
      assert.equal(D.convert(copy).doc.nodes.at(-1).p[key],value,type+' '+key);
    }
  }
});
test('legacy 3D and emitter defaults preserve pixels, new pivots and arc change them',()=>{
  for(const type of ['sphere','cube','particles']){
    const d=E.blank(64,40),n=E.node(2,type,type==='particles'?[]:[1]);
    d.nodes.push(n);d.output=2;
    if(type==='particles'){delete n.p.arc;delete n.p.direction;}
    else{delete n.p.x;delete n.p.y;}
    const old=E.render(d).get(2);
    const next=E.validate(d);
    assert.deepEqual(E.render(next).get(2),old);
    next.nodes[1].p[type==='particles'?'arc':'x']=15;
    assert.notDeepEqual(E.render(next).get(2),old);
  }
});
