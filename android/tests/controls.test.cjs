const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const E=require('../assets/engine'),D=require('../assets/desktop'),R=require('../assets/registry');
const archive=__dirname+'/../assets/archive.js';
const val=d=>({r:{d}});
const surface=id=>({from_node:id,from_index:0});
function graph(type,inputs){
  return {attributes:{surface_dimension:[8,8]},previewNode:'out',nodes:[
    {id:'base',type:'Node_Solid',inputs:[null,val(0xff302010)]},
    {id:'mask',type:'Node_Solid',inputs:[null,val(0xff0000ff)]},
    {id:'out',type,inputs:[surface('base'),...inputs]}]};
}
function pixel(doc){
  return Array.from(E.render(doc,new Map(),[doc.output]).get(doc.output).slice(0,4));
}

test('compiled inspector follows desktop constructors and every common effect socket',{skip:!fs.existsSync(archive)},()=>{
  require(archive);
  const all=new Map(PCArchive.nodes.map(n=>[n.key.toLowerCase(),n]));
  const ports=k=>all.get('node_'+k).ports;
  assert.deepEqual(ports('level')[12],['White out','SliRange',{default:[0,1],bounds:[0,1,.01]}]);
  assert.equal(ports('level_selector')[0][1],'Surface');
  assert.equal(ports('bw')[1][0],'Brightness');
  assert.deepEqual(ports('invert')[4][2].options,['Red','Green','Blue','Alpha']);
  assert.deepEqual(ports('3d_camera')[4][2].visibleIf,[[7,'==',0]]);
  assert.deepEqual(ports('3d_camera')[12][2].bounds,[.01,4,.01]);
  assert.deepEqual(ports('3d_camera_set')[39].slice(0,2),['L1 H angle','Rotation']);
  assert.equal(ports('outline')[5][2].options[2],'Middle');
  assert.equal(ports('gradient')[2][2].options[2],'Radial');
  assert.equal(ports('gradient')[10][1],'Surface');
  assert.ok(ports('shape')[2][2].options.includes('Teardrop'));
  assert.equal(ports('gradient')[16][1],'GradientRange');
  assert.equal(all.get('node_composite').repeat[5][0],'Opacity');
  assert.equal(all.get('node_camera').repeat[4][0],'Parallax');
  assert.equal(all.get('node_normal_light').repeat[3][0],'Intensity');
  assert.equal(all.get('node_path').repeat[0][1],'Path_Anchor');
  assert.equal(all.get('node_pb_draw_triangle').repeatFrom,12);
  assert.equal(all.get('node_pb_draw_triangle').repeat[0][2].options[1],'Stroke');
  for(const [key,indices] of Object.entries(R.effectPorts)){
    const spec=all.get(key).ports;
    for(const [field,i] of Object.entries(indices)){
      assert.equal(spec[i][0],{active:'Active',channel:'Channel',mask:'Mask',mix:'Mix',invert:'Invert mask'}[field],key+' '+field);
      if(field==='invert')assert.equal(spec[i+1][0],'Mask feather');
    }
  }
});

test('Invert respects mask brightness, inversion, alpha, mix, selected channels and edited wires',()=>{
  const data=graph('Node_Invert',[surface('mask'),val(.5),val(true),val(5),val(false),val(0),val(false)]);
  const d=D.convert(data).doc,n=d.nodes.find(n=>n.type==='invert');
  assert.deepEqual(E.inputLabels(n),['Surface','Effect mask']);
  assert.deepEqual(pixel(d),[53,32,74,255]);
  assert.deepEqual(D.patch(d).data,data);
  const edit=structuredClone(data);
  edit.nodes[2].inputs[5].r.d=true;
  assert.deepEqual(pixel(D.reconcile(d,edit)),[90,32,101,255]);
  edit.nodes[2].inputs[1].attri={mask_alpha_only:true};
  assert.deepEqual(pixel(D.reconcile(d,edit)),[16,32,48,255]);
  E.setMap(d,n,'effectMask',null);
  assert.equal(D.patch(d).data.nodes[2].inputs[1].from_node,undefined);
  n.p.mix=100;
  assert.deepEqual(pixel(d),[239,32,207,255]);
  const alpha=D.convert(graph('Node_Invert',[null,val(1),val(true),val(8),val(false),val(0),val(true)])).doc;
  assert.deepEqual(pixel(alpha),[16,32,48,0]);
});

test('Greyscale, BW and Grey Alpha respond to edited desktop controls',()=>{
  const data=graph('Node_Greyscale',[val(.2),val(2),null,val(1),val(true),val(15)]);
  const doc=D.convert(structuredClone(data)).doc;
  assert.deepEqual(pixel(doc),[162,162,162,255]);
  data.nodes[2].inputs[5].r.d=false;
  assert.deepEqual(pixel(D.reconcile(doc,data)),[16,32,48,255]);
  data.nodes[2].type='Node_BW';data.nodes[2].inputs[5].r.d=true;
  assert.deepEqual(pixel(D.convert(data).doc),[255,255,255,255]);
  const alpha=graph('Node_Grey_Alpha',[val(false),val(0x80ffffff),val(true),null,val(true)]);
  assert.deepEqual(pixel(D.convert(alpha).doc),[16,32,48,225]);
  alpha.nodes[2].inputs[1].r.d=true;
  assert.deepEqual(pixel(D.convert(alpha).doc),[255,255,255,113]);
});

test('all seven desktop gradient modes and unsampled stops affect the renderer',()=>{
  const F=require('../assets/fidelity');
  const pair=[[0,0xff0000ff],[1,0xffff0000]];
  const mid=Array.from({length:7},(_,i)=>F.lut(pair,null,null,i)[128]);
  assert.equal(new Set(mid.map(String)).size,6); // saturated primaries agree for CMYK and RGB
  assert.deepEqual(mid[1],[255,0,0,255]);
  const keys=Array.from({length:7},(_,j)=>({time:j/6,value:0xff000000}));
  const draw=()=>{
    const inputs=[val([32,32]),val(JSON.stringify({type:0,keys})),val(0),val(0),val(.5),val(0),val([.5,.5])];
    const {doc}=D.convert({attributes:{surface_dimension:[32,32]},previewNode:'g',nodes:[{id:'g',type:'Node_Gradient',inputs}]});
    assert.deepEqual(JSON.parse(D.patch(doc).data.nodes[0].inputs[1].r.d).keys,keys);
    return E.render(doc).get(doc.output);
  };
  const original=draw();keys[3].value=0xffffffff;
  assert.notDeepEqual(draw(),original);
});
