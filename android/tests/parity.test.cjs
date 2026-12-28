const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../assets/engine'),V=require('../assets/values'),D=require('../assets/desktop'),T=require('../assets/tools');
const v=d=>({r:{d}}),link=(from_node,from_index=0)=>({from_node,from_index});
test('group input uses the user label, subtype, bounds and step',()=>{
  const n={type:'Node_Group',attri:{custom_input_list:[42]}};
  const input={type:'Node_Group_Input',name:'Pitch',inputs:[4,[-5,5],1,'',0,0,true,.25].map(v)};
  assert.deepEqual(D.inputDescriptor({},n,0,id=>id===42&&input),['Pitch','Slider',{bounds:[-5,5,.25]}]);
  assert.equal(D.inputDescriptor({},n,1,()=>null),undefined);
});
test('desktop array, switch, HSV, palette and vector values fold without mutating inputs',()=>{
  const nodes=[
    ['Array',2,false,5,8,6],['Array_Shift',link(0),1,0],['Array_Split',link(1),3],
    ['Switch','',0,0,1,1,link(2,2)],['Color_HSV',1/3,1,1,true,1],
    ['Color_to_RGB',link(4)],['Color_to_HSV',link(4)],['Array_Uniform',1,5000],
    ['Array_Set',link(0),-1,9],['Array_Insert',link(0),1,7,false],
    ['Array_Remove',link(0),1,0,8,false],['Array_Add',link(0),true,[1,2]],
    ['Palette',[0,1,2,3],[.75,.25]],['Vector_Direction',[0,1],false]
  ].map(([type,...values],id)=>({id,type:'Node_'+type,inputs:values.map(x=>x?.from_node!=null?x:v(x))}));
  const r=V.resolver({nodes}),read=(i,k)=>r.read(link(i,k));
  assert.equal(read(3),8);assert.equal(read(4),0xff00ff00);
  assert.equal(read(5,1),255);assert.equal(read(6,0),85);assert.equal(read(7),undefined);
  assert.deepEqual(read(8),[5,8,9]);assert.deepEqual(read(9),[5,7,8,6]);
  assert.deepEqual(read(10),[5,6]);assert.deepEqual(read(11),[5,8,6,1,2]);
  assert.deepEqual(read(12),[1,2]);assert.equal(read(13),270);
  assert.deepEqual(read(0),[5,8,6]);
});
test('combine surfaces sample channel and greyscale, observe opacity and round trip switches',()=>{
  const data={attributes:{surface_dimension:[8,8]},previewNode:2,nodes:[
    {id:1,type:'Node_Solid',inputs:[null,v(0xff0000ff)]},
    {id:2,type:'Node_Combine_RGB',inputs:[link(1),null,null,link(1),v(0),v(0),null,v(false)]}
  ]};
  const d=D.convert(data).doc,n=d.nodes.at(-1);
  const pixel=d=>Array.from(E.render(d).get(d.output).slice(0,4));
  assert.deepEqual(pixel(d),[255,0,0,255]);assert.deepEqual(D.patch(d).data,data);
  n.p.sampling='Greyscale';
  assert.deepEqual(pixel(d),[85,0,0,85]);assert.deepEqual(pixel(D.convert(D.patch(d).data).doc),[85,0,0,85]);
  const hsv=E.node(3,'combine_hsv');hsv.renderParams={maps:['hue','saturation','value']};
  const full=Uint8ClampedArray.of(255,255,255,255);
  assert.deepEqual([...E.process(hsv,1,1,Uint8ClampedArray.of(85,85,85,255),full,null,[full])],[0,255,0,255]);
  hsv.p.space='HSL';assert.deepEqual([...E.process(hsv,1,1,full,full,null,[full])],[255,255,255,255]);
});
test('example lookup is optional, read-only and can guide a single validated map edit',async()=>{
  const doc=E.example();let pass=0;
  const result=await T.turn({doc,selected:3,frame:0,editable:true,prompt:'Use a red channel',history:[],usage:{total:0,input:0,output:0},update(){},
    examples:async({query})=>({title:query}),send:async({tools,messages})=>{
      assert.ok(tools.some(t=>t.function.name==='browse_examples'));
      if(pass===1)assert.equal(messages.at(-1).content,'{"title":"Hex"}');
      const [name,args]=[['browse_examples',{query:'Hex'}],['edit_project',{operations:[
        {op:'add',id:11,type:'combine_rgb'},{op:'map',key:'red',source:3,id:11},{op:'output',id:11}]}]][pass++]||[];
      return {choices:[{message:name?{tool_calls:[{id:String(pass),type:'function',function:{name,arguments:JSON.stringify(args)}}]}:{content:'Done'}}]};
    }});
  assert.equal(doc.nodes.length,10);assert.deepEqual(result.draft.nodes.at(-1).inputs,[3]);
  assert.throws(()=>T.apply(result.draft,[{op:'map',id:11,key:'green',source:11}]));
});
