'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const E=require('../assets/engine'),L=E.lighting,S=require('../assets/stage'),M=require('../assets/motion');
const R=require('../assets/execution'),P=require('../assets/pipeline'),T=require('../assets/tools');
const {Model}=require('../assets/session'),Parts=require('../assets/parts');
const rgb=c=>[c&255,c>>>8&255,c>>>16&255];
function same(actual,expected,label){
  const first=actual.findIndex((v,i)=>v!==expected[i]);
  a.equal(actual.length,expected.length);
  a.equal(first,-1,label+' byte '+first+' got '+actual[first]+' expected '+expected[first]);
}
test('Laser Bolt emission matches every PixelFX light call including fractional tail positions',async()=>{
  const {core,fx}=await S.ready(),mod=fx['projectiles/laser-bolt'];
  const f=core.createFrame(128,32),p=new core.Painter(f).place(...mod.meta.origin);
  let tail=0;
  for(let i=0;i<15;i++){
    core.clearFrame(f);
    const light=new Uint8ClampedArray(128*32*4);
    const spy={
      glow(x,y,r,c,k){
        p.glow(x,y,r,c,k);if(r===4)tail++;
        L.emit(light,128,32,'radial_light',108+x,16+y,r,rgb(c),k);
      },
      glowLine(x,y,b,z,r,c,k){
        p.glowLine(x,y,b,z,r,c,k);
        L.emit(light,128,32,'segment_light',108+x,16+y,r,rgb(c),k,108+b,16+z);
      }
    };
    mod.draw(new Proxy(spy,{get:(o,k)=>o[k]||(()=>{})}),i/30,mod.meta.options);
    same(light,new Uint8ClampedArray(f.light.buffer),'all emitters at '+i);
  }
  a.ok(tail>0);
});
test('editable study matches isolated shade, glint and four primary lights, four lengths, 15 frames, three backgrounds',async()=>{
  const {core,fx}=await S.ready(),mod=fx['projectiles/laser-bolt'];
  const f=core.createFrame(128,32),p=new core.Painter(f).place(108,16),runner=new R();
  const spy=new Proxy({shade:p.shade.bind(p),px:p.px.bind(p),glowLine:p.glowLine.bind(p),
    glow:(x,y,r,c,k)=>{if(r!==4)p.glow(x,y,r,c,k);}},{get:(o,k)=>o[k]||(()=>{})});
  const d=L.example(E);
  for(const length of [40,20,56,80]){
    d.nodes.find(n=>n.id===1).p.size=length;d.nodes.find(n=>n.id===2).p.x2=108-length;
    for(let i=0;i<15;i++){
      core.clearFrame(f);mod.draw(spy,i/30,{...mod.meta.options,length});
      const actual=E.render(M.sample(d,i)).get(8),pair=L.split(actual);
      same(pair.base,new Uint8ClampedArray(f.color.buffer),'base '+i);
      same(pair.light,new Uint8ClampedArray(f.light.buffer),'light '+i);
      for(const bg of [null,'#111421','#ebe8f0']){
        const graph=bg?{...d,nodes:[...d.nodes,E.node(9,'flat',[],{color:bg}),E.node(10,'blend',[9,8])],output:10}:d;
        const expected=core.composite(f,new Uint8ClampedArray(actual.length),bg?core.hex(bg):null);
        runner.visit(graph,i,[graph.output],E.limits,(_,v,read)=>same(read(),expected,i+' / '+bg));
        same(bg?E.render(M.sample(graph,i)).get(10):actual,expected,'uncached '+i+' / '+bg);
      }
    }
  }
});
test('clipped radial, zero-length segments and rings match PixelFX on partial alpha, including saturation',async()=>{
  const {core}=await S.ready(),f=core.createFrame(17,11),p=new core.Painter(f);
  const light=new Uint8ClampedArray(f.light.byteLength),c=core.hex('#ffee81');
  for(const k of [0,0.004,0.41,2.5]){
    p.glow(-1,2,9,c,k);L.emit(light,17,11,'radial_light',-1,2,9,rgb(c),k);
    p.glowRing(4.5,3.5,6,5,c,k);L.emit(light,17,11,'ring_light',4.5,3.5,5,rgb(c),k,4.5,3.5,6);
    p.glowLine(2,2,2,2,6,c,k);L.emit(light,17,11,'segment_light',2,2,6,rgb(c),k,2,2);
    same(light,new Uint8ClampedArray(f.light.buffer),'overlap');
    f.color.fill(0x7fc08833);
    same(L.resolve(new Uint8ClampedArray(f.color.buffer),light),core.composite(f,new Uint8ClampedArray(light.length)),'alpha');
  }
});
test('light survives transform, bypass, masking and cache pressure, explicit flatten ends separation',()=>{
  const d=L.example(E),runner=new R();
  const add=(id,t,input,p)=>{d.nodes.push(E.node(id,t,input,p));d.output=id;};
  add(9,'transform',[8],{angle:15,scale:86});add(10,'mirror',[9],{axis:'Flip X'});
  add(11,'invert',[10]);d.nodes.at(-1).bypass=true;
  add(12,'flat',[],{color:'#808080'});add(13,'mask',[11,12],{channel:'Luminance'});
  E.validate(d);
  for(const i of [0,7,2,14,0]){
    const fresh=E.render(M.sample(d,i)),lit=L.split(fresh.get(8));
    for(const key of ['base','light']){
      const moved=E.process(d.nodes[13],128,32,E.process(d.nodes[12],128,32,lit[key]));
      same(L.split(fresh.get(11))[key],moved,'transform '+key);
    }
    const b=L.split(fresh.get(13)),u=L.split(fresh.get(11));
    a.ok(b.light.some((v,j)=>j%4!==3&&v>0&&v<u.light[j]));
    runner.visit(d,i,[13],{cache:8192},(_,version,read)=>same(read(),fresh.get(13),'low cache'));
    a.ok(runner.cached<=8192);
  }
  const cached=new R();cached.visit(d,0,[13],E.limits,()=>{});
  a.ok(cached.cached>cached.cache.size*d.width*d.height*4);
  const v=d.nodes.find(n=>n.id===8),raw=E.render(d).get(8);
  v.p.view='Flatten';const flat=E.render(d).get(8);
  same(flat,raw,'bake');a.ok(!L.has(flat));
  v.p.view='Base';same(E.render(d).get(8),L.split(raw).base,'base');
  v.p.view='Light';a.ok(E.render(d).get(8).every((v,i)=>i%4!==3||v===255));
  v.p.view='Composite';v.p.gain=0;same(E.render(d).get(8),L.split(raw).base,'gain zero');
});
test('graph ports, animated edits, pixel probes, undo and native-resolution playback',()=>{
  const d=E.validate(JSON.parse(JSON.stringify(L.example(E)))),model=new Model(d,8);
  const edited=T.apply(d,[{op:'key',id:8,key:'gain',frame:0,value:0},{op:'key',id:8,key:'gain',frame:14,value:200}]);
  const q=f=>L.probe(E,M.sample(edited,f),8,107,14);
  a.deepEqual(q(0).light,[0,0,0]);a.ok(q(14).light[0]>0);
  a.throws(()=>L.probe(E,d,8,128,0),/pixel/);
  model.commitAssistant(edited,'gain');model.undoAssistant('gain');a.deepEqual(model.doc,d);
  Parts.partition(d,[1,2,3,4,5,6,7,14,15,16,17],'Source');
  const g=Parts.describe(d).at(-1);
  a.equal(Parts.local(d,g,new Map([[7,E.render(d).get(7).slice()]])).nodes.length,12);
  const r=new P.Frames().render({doc:d,selected:8,edge:32,playing:true,frame:3});
  a.equal(r.metrics.width,128);same(r.updates[0].pixels,E.render(M.sample(d,3)).get(8),'playback');
  const show=S.show();show.tracks.push(S.graph(show,d,0));S.validate(show);
  a.ok(L.has(E.render(E.validate(JSON.parse(show.tracks[0].graph))).get(8)));
});
test('chat can inspect saturation and confirm a staged change using the emission plane',async()=>{
  const doc=L.example(E),seen=[];
  const call=(name,args,id)=>({tool_calls:[{id,type:'function',function:{name,arguments:JSON.stringify(args)}}]});
  const pixel={frame:4,x:109,y:16};
  const script=[call('probe_light',pixel,'1'),call('edit_project',{operations:[{op:'set',id:8,params:{gain:0}}]},'2'),
    call('probe_light',pixel,'3'),{content:'The base stays white while emission drops to zero.'}];
  const r=await T.turn({doc,frame:4,editable:true,selected:8,prompt:'Turn the light off and verify',transaction:'light',
    usage:{input:0,output:0,total:0,missing:0},history:[],update(){},send:async b=>{
      const last=b.messages.at(-1);if(last.role==='tool')seen.push(JSON.parse(last.content));
      return {choices:[{message:script.shift()}]};
    }});
  a.equal(r.count,1);a.equal(seen[0].separate,true);
  a.deepEqual(seen[0].rgba,seen[2].rgba);a.ok(seen[0].light[0]>0);
  a.deepEqual(seen[2].light,[0,0,0]);a.equal(doc.nodes.at(-1).p.gain,100);
});
test('Light mask attenuates only emission, supports inversion and leaves a shared source intact',()=>{
  const base=new Uint8ClampedArray([40,30,20,180, 10,20,40,255, 9,11,17,50]);
  const light=new Uint8ClampedArray([100,50,60,255, 100,50,60,255, 100,50,60,255]);
  const matte=new Uint8ClampedArray([105,0,0,255, 255,0,0,128, 255,255,255,0]);
  const src=L.pack(base,light),saved=light.slice();
  for(const [strength,channel,expected] of [
    [100,'Alpha',[0,0,0,0,49,24,29,255,100,50,60,255]],
    [100,'Inverse alpha',[100,50,60,255,50,25,30,255,0,0,0,0]],
    [50,'Alpha',[50,25,30,255,74,37,44,255,100,50,60,255]]
  ]){
    const n=E.node(3,'light_mask',[1,2],{strength,channel});
    const pair=L.split(L.process(n,3,1,src,matte));
    a.deepEqual(pair.base,base);a.deepEqual([...pair.light],expected);a.deepEqual(light,saved);
    a.deepEqual(L.process(n,3,1,base,matte),base);
  }
});
