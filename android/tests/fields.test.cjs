'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const E=require('../assets/engine'),F=require('../assets/fields'),T=require('../assets/tools'),M=require('../assets/motion');
const S=require('../assets/stage'),Execution=require('../assets/execution'),Pipeline=require('../assets/pipeline');
const Model=require('../assets/session').Model,Parts=require('../assets/parts');
function field(formula){
  const d=E.blank(8,4);
  d.nodes=[{...E.node(1,'math_field'),field:formula}];
  return E.validate(d);
}
test('field body matches isolated PixelFX shade, 15 frames × four lengths, cached and cold',async()=>{
  const {core,fx}=await S.ready(),m=fx['projectiles/laser-bolt'],d=E.validate(F.example(E)),runner=new Execution();
  const screen=core.createFrame(128,32),p=new core.Painter(screen).place(...m.meta.origin);
  const shadeOnly=new Proxy({shade:p.shade.bind(p)},{get:(o,k)=>o[k]||(()=>{})});
  for(const size of [40,20,56,80]){
    d.nodes[0].p.size=size;
    let time=0;
    for(let i=0;i<15;i++,time+=1/30){
      core.clearFrame(screen);m.draw(shadeOnly,time,{...m.meta.options,length:size});
      const expected=new Uint8ClampedArray(screen.color.buffer);
      a.deepEqual(E.render(M.sample(d,i)).get(1),expected);
      runner.visit(d,i,[1],E.limits,(_,v,get)=>a.deepEqual(get(),expected));
    }
  }
  const stage=S.show();stage.tracks.push(S.graph(stage,d,0));S.validate(stage);
  const copy=E.validate(JSON.parse(stage.tracks[0].graph));
  a.equal(copy.nodes[0].field,d.nodes[0].field);
  for(const f of [7,0,14,3])a.deepEqual(runner.evaluate(copy,f).get(1),E.render(M.sample(d,f)).get(1));
});
test('field calls have explicit ports, bounded expansion and no executable input',()=>{
  const n=field('twice(t) = t*2\nsquare(t) = t*t\nindex = twice(square(1+1)) - 1');
  a.deepEqual(F.compile(n.nodes[0].field).groups.map(g=>g.inputs),[['t'],['t']]);
  a.equal(F.probe(E,n,1,0,0).signals.index,7);
  for(const code of ['','index=globalThis.alert(2)','index=1;alert(2)','index=({})','a=b\nb=a\nindex=a',
    'index=sin(1,2)','index=1\nindex=3','loop(t)=loop(t)\nindex=loop(2)','index=constructor(2)',
    'index=sample(1,2)','index=(2+2','index=4\nalpha=1\nA()=1','index='+ '1+'.repeat(5000)+'1',
    'f(t)=t\ng(t)=f(t)\nhh(t)=g(t)\nii(t)=hh(t)\njj(t)=ii(t)\nindex=jj(2)',
    'f(t)=t+t+t+t+t+t\ng(t)=f(t)+f(t)+f(t)+f(t)+f(t)+f(t)\nindex='+Array(8).fill('g(x)').join('+')])
    a.throws(()=>field(code),/Field|field/);
  const d=F.example(E);d.width=512;d.height=512;
  a.throws(()=>F.validate(d,0),/budget/);F.validate(d,2);
  a.equal(F.probe(E,field('index=1/0+sqrt(-1)+pow(0,4)'),1,0,0).signals.index,0);
});
test('field samples source channels, interpolates palette and handles alpha and numeric tracks',()=>{
  const d=field('index=clamp(px-0.5,0,7)\nalpha=py/h');
  const p=d.nodes[0].p;p.c0='#000000';p.c1='#ffffff';
  const filter=E.node(2,'field_filter',[1],{c0:'#000000',c1:'#ffffff'});
  filter.field='index = mix(red,sample(px+1,py,0),0.5)\nalpha=opacity';
  d.nodes.push(filter);d.output=2;
  const v=E.render(E.validate(d)).get(2);
  a.deepEqual([...v.slice(0,4)],[128,128,128,32]);
  a.equal(F.probe(E,d,2,0,0).signals.index,.5);
  a.throws(()=>F.probe(E,d,2,8,0),/inside/);
  const animated=T.apply(d,[{op:'field',id:1,formula:'index=amount+time+frame+phase'},
    {op:'key',id:1,key:'amount',frame:0,value:0},{op:'key',id:1,key:'amount',frame:12,value:4}]);
  a.equal(F.probe(E,M.sample(animated,6),1,0,0).signals.index,8.75);
});
test('seeded noise, formulas and playback clocks invalidate preview caches at source resolution',()=>{
  const d=field('index=7*noise(x/2,y/2)'),p=new Pipeline.Frames();
  const render=(frame=0)=>p.render({doc:d,selected:1,playing:true,edge:3,frame}).updates[0];
  const initial=render();a.equal(initial.width,8);
  a.equal(render(),undefined);
  d.nodes[0].p.seed++;a.notDeepEqual(render().pixels,initial.pixels);
  d.nodes[0].p.seed--;a.deepEqual(render().pixels,initial.pixels);
  d.nodes[0].field='index = 7*phase';
  const zero=render().pixels,mid=render(12).pixels;a.notDeepEqual(mid,zero);
  d.frames=48;a.notDeepEqual(render(12).pixels,mid);a.deepEqual(render().pixels,zero);
});
test('reuse native RGBA groups with new inputs and stable remapped output, then undo',()=>{
  const d=field('index=7*u');
  d.nodes.push(E.node(2,'flat'),E.node(3,'field_filter',[1]),E.node(4,'invert',[3]));
  d.output=4;const model=new Model(d,4);
  const grouped=T.apply(d,[{op:'group',inputs:[3,4],label:'Shading'}]);
  const draft=T.apply(grouped,[{op:'instance',id:1,inputs:[2],label:'Other'}]);
  a.deepEqual(draft.nodes.slice(-2).map(n=>n.inputs),[[2],[5]]);
  a.deepEqual(T.inspect(draft).subgraphs.find(g=>g.name==='Other').outputs,[6]);
  a.deepEqual(E.render(draft,new Map(),[6]).get(6),E.process(E.node(4,'invert',[3]),8,4,E.process(E.node(3,'field_filter',[2]),8,4,E.render(d,new Map(),[2]).get(2))));
  draft.nodes.at(-1).label='Edit';a.equal(draft.nodes[3].label,undefined);
  model.commitAssistant(draft,'reuse');model.undoAssistant('reuse');a.equal(model.doc.nodes.length,4);
  model.travel(true);a.equal(Parts.describe(model.doc).length,3);
  a.throws(()=>Parts.instance(grouped,1,[]),/input/);
  a.throws(()=>T.apply(E.example(),[{op:'group',inputs:[2,6]}]),/cycle/);
});
test('assistant validates, repairs, stages and probes a field through the real tool dispatcher',async()=>{
  const d=field('index=0'),seen=[];
  const call=(name,args,id)=>({tool_calls:[{id,type:'function',function:{name,arguments:JSON.stringify(args)}}]});
  const op=formula=>({operations:[{op:'field',id:1,formula}]});
  const script=[call('edit_project',op('index=oops'),'1'),call('validate_edit',op('index=x+frame'),'2'),
    call('edit_project',op('index=x+frame'),'3'),call('probe_field',{node_id:1,frame:2,x:3,y:1},'4'),{content:'Field evaluated.'}];
  const r=await T.turn({doc:d,frame:0,editable:true,selected:1,prompt:'Change my field',transaction:'field',
    usage:{input:0,output:0,total:0,missing:0},history:[],update(){},send:async b=>{
      const last=b.messages.at(-1);if(last.role==='tool')seen.push(JSON.parse(last.content));
      return {choices:[{message:script.shift()}]};
    }});
  a.match(JSON.stringify(seen[0]),/Unknown input/);a.equal(seen[1].dry_run,true);
  a.equal(seen.at(-1).signals.index,5.5);a.equal(r.count,1);
  a.equal(r.changes[0].field,'formula');a.equal(T.inspect(r.draft,1).formula,'index=x+frame');
  a.equal(d.nodes[0].field,'index=0');
});
test('local math fields clip around the origin and charge the full budget for animated extents',()=>{
  const d=field('index = 1'),n=d.nodes[0];
  Object.assign(n.p,{originX:3,originY:2,extentX:2,extentY:1});
  const img=E.render(E.validate(d)).get(1);
  for(let y=0;y<4;y++)for(let x=0;x<8;x++)
    a.equal(img[(y*8+x)*4+3],x>=1&&x<5&&y>=1&&y<3?255:0);
  a.equal(F.render(n,8,4,null,null,{x:5,y:2}).alpha,0);
  n.field='index = '+Array(5).fill('noise(x,y)').join('+');
  d.width=d.height=512;
  a.doesNotThrow(()=>F.validate(d,0));
  n.expressions={extentX:'frame',extentY:'frame'};
  a.throws(()=>F.validate(d,0),/budget/);
});

test('direct RGB fields clamp bytes and keep legacy palette locals',()=>{
  const rgb='outRed = -1\noutGreen = 99\noutBlue = 270\nalpha = .5';
  const pixel=source=>Array.from(E.render(field(source)).get(1).slice(0,4));
  a.deepEqual(pixel(rgb),[0,99,255,128]);
  a.deepEqual(pixel(rgb+'\nindex = 3'),pixel('index = 3\nalpha = .5'));
  a.throws(()=>field('outRed = 1\noutBlue = 2'),/index/);
  a.throws(()=>field(rgb+'\ncoatIndex = 2\ncoatAlpha = 1'),/undercoat/);
});
