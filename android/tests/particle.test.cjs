'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const E=require('../assets/engine'),M=require('../assets/motion'),P=E.particles,S=require('../assets/stage');
const Runner=require('../assets/execution'),T=require('../assets/tools'),{Model}=require('../assets/session'),Pipeline=require('../assets/pipeline');
function match(actual,expected,label){
  const i=actual.findIndex((v,j)=>v!==expected[j]);
  a.equal(actual.length,expected.length);a.equal(i,-1,label+' byte '+i+': '+actual[i]+' expected '+expected[i]);
}
test('complete editable Laser Bolt matches unmodified PixelFX, including color, alpha, light and seek order',async()=>{
  const {core,fx}=await S.ready(),mod=fx['projectiles/laser-bolt'];
  const doc=E.validate(JSON.parse(JSON.stringify(P.example(E)))),frame=core.createFrame(128,32),runner=new Runner();
  for(const length of [40,20,56,80])for(const seed of [2,7,42]){
    const d=T.apply(doc,[{op:'variable',key:'beamLength',value:length},{op:'variable',key:'trailSeed',value:seed}]);
    const original=core.createFx(mod,{length,seed,x:108,y:16}),refs=[];
    for(let i=0;i<15;i++){
      core.clearFrame(frame);original.draw(frame);
      const out=E.render(M.sample(d,i)).get(d.output),pair=E.lighting.split(out);
      const ref=core.composite(frame,new Uint8ClampedArray(out.length));refs.push(ref);
      const tag=length+'/'+seed+' f'+i;
      match(pair.base,new Uint8ClampedArray(frame.color.buffer),tag+' color');
      match(pair.light,new Uint8ClampedArray(frame.light.buffer),tag+' emission');
      match(out,ref,tag+' composite');original.update(1/30);
    }
    for(const i of [14,0,7,5,10,1,3,9,2,6,11,13,4,8,12,0])runner.visit(d,i,[d.output],E.limits,(_,version,get)=>match(get(),refs[i],'seek '+i));
  }
  a.deepEqual(doc.variables.beamLength,[40]);
  const graph=S.graph(S.show(),doc,0);
  a.deepEqual(S.pointNames(graph),['Center','Origin']);
  const source=E.validate(JSON.parse(graph.graph));
  match(E.render(M.sample(source,4)).get(8),E.render(M.sample(doc,4)).get(8),'embedded');
});
test('Beat, Cycle and finite Stream match upstream birth times and lifetimes, including overlapping generations',async()=>{
  const {core}=await S.ready(),{beat}=await import('../assets/pixelfx/src/fx/projectiles/_lib.js');
  const base={count:12,seed:101,life:620,variation:200,rate:10,start:0};
  for(const mode of ['Beat','Cycle','Stream'])for(const t of [0,0.1,0.4,0.5,0.85,1.4,3]){
    const expected=[],life=r=>r.range(.62,.82),take=(age,L,r,id)=>expected.push({age,L,id});
    if(mode==='Stream')core.stream(t,0,1.1,10,101,life,take);
    else (mode==='Beat'?beat:core.cycle)(t,.5,12,101,life,take);
    const actual=P.spawn({...base,mode},t,.5);
    a.equal(actual.length,expected.length,mode);
    actual.forEach((v,i)=>{
      a.equal(v.id,expected[i].id);a.ok(Math.abs(v.life-expected[i].L)<1e-12);
      a.ok(Math.abs(v.age-expected[i].age)<1e-12);
    });
    a.equal(new Set(actual.map(q=>[q.id,q.generation].join('/'))).size,actual.length);
  }
  const p={...base,mode:'Burst',start:100};
  a.equal(P.spawn(p,.09,1).length,0);a.equal(P.spawn(p,.1,1).length,12);a.equal(P.spawn(p,2,1).length,0);
  a.equal(P.spawn({...p,mode:'Array'},2,1).length,12);
  const loop={...base,mode:'Beat',count:1};
  const [age0,age1]=[.49,.51].map(t=>P.spawn(loop,t,.5).find(q=>q.generation===0));
  a.equal(age0.copy,0);a.equal(age1.copy,1);a.ok(Math.abs(age1.age-age0.age-.02)<1e-10);
});
function fountain(){
  const d=E.blank(96,64);d.frames=24;d.fps=24;
  d.nodes=[E.node(1,'particle_emit',[],{mode:'Burst',count:32,life:1200}),
    E.node(2,'particle_motion',[1],{angle:0,speed:35,spread:0,variation:0,gravity:60}),
    E.node(3,'particle_rule',[2]),E.node(4,'particle_paint',[3],{shape:'Streak',intensity:35})];
  d.output=4;d.nodes[2].field='dy = r1*5\nindex = id%4\nglow = 1-progress';
  return E.validate(d);
}
test('age-based motion matches fly and flyV with and without drag, seeded rule streams remain independent',async()=>{
  const {core}=await S.ready(),d=fountain();
  for(const drag of [0,175]){
    d.nodes[1].p.drag=drag;
    const q=P.inspect(E,M.sample(d,12),2,4).particle;
    a.deepEqual([q.x,q.y],core.fly(0,0,35,0,.5,60,drag/100));
    a.deepEqual([q.vx,q.vy],core.flyV(35,0,.5,60,drag/100));
  }
  const read=()=>P.inspect(E,M.sample(d,6),4,3).particle;
  const q=read();d.nodes[2].p.stream=17;
  a.notEqual(read().y,q.y);a.equal(read().x,q.x);a.equal(read().life,q.life);
  d.nodes[2].p.stream=0;a.deepEqual(read(),q);
  const p=new Pipeline.Frames(),render=()=>p.render({doc:d,selected:4,playing:true,frame:6,edge:15}).updates[0];
  const old=render();a.equal(old.width,96);a.equal(render(),undefined);
  d.nodes[0].p.seed++;a.notDeepEqual(render().pixels,old.pixels);
  d.nodes[0].p.seed--;a.deepEqual(render().pixels,old.pixels);
  const paints=new Set(),byShape=new Map();
  for(const shape of E.types.particle_paint.params.shape.options){
    d.nodes[3].p.shape=shape;d.nodes[2].field='dy=r1*5\nendX=-7\nendY=-2';
    const out=E.render(M.sample(d,6)).get(4),pair=E.lighting.split(out);
    const pixels=Buffer.from(pair.base).toString('base64');
    byShape.set(shape,pixels);
    if(!['Star','Ramp pixel'].includes(shape))paints.add(pixels);
    a.ok(pair.light.some(v=>v>0));
  }
  a.equal(paints.size,8);
  a.ok(byShape.has('Star')&&!paints.has(byShape.get('Star')));
  a.equal(byShape.get('Ramp pixel'),byShape.get('Pixel'));
  d.nodes[3].p.shape='Ramp pixel';
  d.nodes[2].field+='\nrampMix=.5';
  const ramp=E.lighting.split(E.render(M.sample(d,6)).get(4));
  a.notEqual(Buffer.from(ramp.base).toString('base64'),byShape.get('Pixel'));
});
test('invalid particle inputs, oversized schedules, bad IDs and scripts fail before mutation',()=>{
  const d=fountain();
  a.throws(()=>P.inspect(E,d,4,32),/particle ID/);
  a.throws(()=>T.apply(d,[{op:'field',id:3,formula:'dx = window.alert(1)'}]),/Unknown|Unexpected/);
  a.throws(()=>T.apply(d,[{op:'field',id:3,formula:'dx = sample(1,2,0)'}]),/image input/);
  a.throws(()=>T.apply(d,[{op:'set',id:1,params:{mode:'Beat',period:1}}]),/1024/);
  a.throws(()=>T.apply(d,[{op:'set',id:1,params:{mode:'Cycle'}},{op:'key',id:1,key:'period',frame:0,value:1000},{op:'key',id:1,key:'period',frame:21,value:1}]),/1024/);
  const view=new Model(d,4);a.throws(()=>view.add('particle_rule'),/Select/);
  const flat=E.node(5,'flat');d.nodes.push(flat);
  a.throws(()=>E.connect(d,3,0,5),/Connect/);a.deepEqual(d.nodes[2].inputs,[2]);
  a.throws(()=>P.compile('a=1'),/output/);
  a.ok(T.guide('particle_rule').outputs.includes('endX'));
  const updated=T.apply(d,[{op:'field',id:3,preset:'Orbit'}]);a.equal(updated.nodes[2].field,P.presets.Orbit);
});
test('assistant reads a live ID, changes shared length and re-probes the staged particle before undo',async()=>{
  const doc=P.example(E),seen=[],model=new Model(doc,8);
  const call=(name,args,id)=>({tool_calls:[{id,type:'function',function:{name,arguments:JSON.stringify(args)}}]});
  const point={frame:0,node_id:20,particle_id:0};
  const script=[call('probe_particle',point,'1'),call('edit_project',{operations:[{op:'variable',key:'beamLength',value:60}]},'2'),
    call('probe_particle',point,'3'),{content:'Moved the tail by 16 pixels.'}];
  const result=await T.turn({doc,frame:0,editable:true,selected:8,prompt:'Make the beam longer',transaction:'beam',
    usage:{input:0,output:0,total:0,missing:0},history:[],update(){},send:async b=>{
      const last=b.messages.at(-1);if(last.role==='tool')seen.push(JSON.parse(last.content));
      return {choices:[{message:script.shift()}]};
    }});
  a.equal(result.count,1);a.ok(seen[0].alive);
  a.equal(seen[0].particle.canvasX-seen[2].particle.canvasX,16);
  a.equal(result.changes[0].field,'variables');model.commitAssistant(result.draft,'beam');model.undoAssistant('beam');
  a.deepEqual(model.doc,doc);
});
test('parametric plots keep ordered light, editable curves, old exp names and bounded work',()=>{
  const d=E.blank(7,3);
  d.nodes=[E.node(1,'particle_emit',[],{mode:'Array',count:1}),
    E.node(2,'particle_rule',[1]),E.node(3,'particle_plot',[2],{c0:'#010203',c1:'#040506',lightColor:'#154579'})];
  d.output=3;
  d.nodes[1].field='velocity = 4';
  const formula='dx = floor(progress*2)\nindex = progress>=.75\nglow = .5';
  const changed=T.apply(d,[{op:'field',id:3,formula}]);
  const out=E.render(E.validate(changed)).get(3),pair=E.lighting.split(out);
  a.deepEqual([...pair.base.slice(40,48)],[1,2,3,255,4,5,6,255]);
  a.deepEqual([...pair.light.slice(40,44)],[20,68,120,255]);
  a.equal(d.nodes[2].field,undefined);
  a.match(T.guide('particle_plot').formula,/progress/);
  a.doesNotThrow(()=>P.compile('exp = 3\ndx = exp'));
  a.doesNotThrow(()=>P.compile('exp(z) = z+1\ndx = exp(4)'));
  a.doesNotThrow(()=>P.compile('dx = exp(-1)'));
  a.throws(()=>T.apply(d,[{op:'field',id:3,formula:'dx=sample(1,2,3)'}]),/image input/);
  d.nodes[0].p.count=512;
  d.nodes[1].field='velocity = 4000';
  d.nodes[2].field='dx = '+Array(55).fill('progress').join('+');
  a.throws(()=>E.render(E.validate(d)),/Reduce plot samples/);
});
test('colliding bursts use their birth transform in world mode, arrays stay local and long replays are bounded',()=>{
  const V=require('../assets/fx-review'),d=V.example('impacts/hit-spark');
  const ids=['Two-tone streaks','Cooling grit','Taper and burn away'].map(name=>d.nodes.find(n=>n.label===name).id);
  const run=new Runner();run.device=null;
  const draw=(at,offset)=>{
    const planes=[];
    run.visit(d,at,ids,E.limits,(id,version,read)=>{planes.push(Buffer.from(read()));},
      offset?{frame:at,offset:age=>[age*offset,0]}:null);
    return planes;
  };
  const local=draw(1),moved=draw(1,180);
  a.ok(!local[0].equals(moved[0]));a.ok(!local[1].equals(moved[1]));
  a.ok(local[2].equals(moved[2]));
  draw(11,180);draw(0,180);
  a.deepEqual(draw(1,180),moved);a.deepEqual(draw(1),local);
  run.clear();
  const large={...E.blank(8,8),frames:120,fps:1,output:2,nodes:[
    E.node(1,'particle_emit',[],{count:512,mode:'Array'}),E.node(2,'particle_bounce',[1])]};
  a.throws(()=>E.render(M.sample(E.validate(large),100)),/240,000/);
});
test('fractional aim can be edited by the assistant without rounding the source variable',()=>{
  const d=require('../assets/fx-review').example('impacts/hit-spark');
  const aim=value=>T.apply(d,[{op:'variable',key:'hitAim',value}]);
  a.equal(M.sample(aim(.73),0).nodes.find(n=>n.label==='Launch cone').p.rate,730);
  a.deepEqual(d.variables.hitAim,[.1]);
  for(const value of ['.7',Infinity,1e30])a.throws(()=>aim(value));
});
test('drift respects delay, rotation and seek order, slide reports contact and settles',()=>{
  const d=E.blank(48,48);d.frames=60;d.fps=30;
  d.nodes=[E.node(1,'particle_emit',[],{mode:'Array',count:1}),E.node(2,'particle_rule',[1]),
    E.node(3,'particle_drift',[2],{wind:0,lift:0,drag:0}),E.node(4,'particle_rule',[3])];
  d.nodes[1].field='speedX = 120\nturnRate = 30*pi\ndelaySeconds = .01\nlifeSeconds = 1';
  d.nodes[3].field='dx = rotation\ndy = hitAge';
  d.output=4;E.validate(d);
  const read=f=>P.inspect(E,M.sample(d,f),3,0).particle;
  a.equal(read(0).visible,false);
  const q=read(1);
  a.ok(Math.abs(q.x-Math.SQRT1_2)<1e-9&&Math.abs(q.y-1-Math.SQRT1_2)<1e-9);
  a.equal(read(35).visible,false);a.deepEqual(read(1),q);
  d.nodes[1].field='speedX = 30\ndy = -18\nturnRate = 6';
  d.nodes[2]=E.node(3,'particle_slide',[2],{gravity:400,inset:0,bounce:25});
  E.validate(d);
  a.equal(read(8).hitAge,-1);
  const rest=read(37);
  a.ok(rest.hitAge>.9&&rest.x>9);a.equal(rest.y,0);a.equal(rest.rotation,Math.PI);
  a.deepEqual(read(37),rest);
  d.nodes[3].field='dx = 5\nrotation = 3\nhitAge = rotation\ndy = hitAge';
  const local=P.inspect(E,M.sample(d,37),4,0).particle;
  a.equal(local.x,rest.x+5);a.equal(local.y,rest.y+3);
});
test('the 120 Hz emitter clock preserves the final substep below a flash cutoff',()=>{
  const d=E.blank(32,32);d.frames=30;d.fps=30;
  const src=E.node(1,'particle_emit',[],{mode:'Array',count:1});
  d.nodes=[src,E.node(2,'particle_rule',[1])];d.output=2;
  d.nodes[1].field='visible = stepTime<.1\ndx = stepTime';
  const read=f=>P.inspect(E,M.sample(d,f),2,0).particle;
  a.equal(read(3).visible,false);
  src.p.clock='120 Hz substeps';E.validate(d);
  a.equal(read(4).visible,false);
  const q=read(3);a.equal(q.visible,true);
  let t=0;for(let i=0;i<12;i++)t+=1/120;
  a.equal(q.x,t);a.equal(q.age,.1);
});
test('timed plasma drops and lights keep independent birth transforms while the head stays attached',()=>{
  const d=E.validate(require('../assets/fx-review').example('projectiles/plasma-shot'));
  const ids=['Skin, inner heat and white core','Drop lights','Arc light'].map(name=>d.nodes.find(n=>n.label===name).id);
  const run=new Runner();run.device=null;
  const render=(frame,speed)=>{
    const planes=[];
    run.visit(d,frame,ids,E.limits,(id,version,read)=>planes.push(Buffer.from(read())),
      speed?{frame,offset:age=>[-age*speed,age*speed*.2]}:null);
    return planes;
  };
  const local=render(12,0),world=render(12,70);
  a.ok(!local[0].equals(world[0]));a.ok(!local[1].equals(world[1]));a.deepEqual(local[2],world[2]);
  render(23,70);render(0,70);a.deepEqual(render(12,70),world);a.deepEqual(render(12,0),local);
  run.clear();
});
test('distance emission advances a filtered stream, preserves siblings and bounds dense trails',()=>{
  const d=E.blank(64,32);d.frames=24;d.fps=30;
  d.nodes=[E.node(1,'particle_emit',[],{mode:'Burst',count:2,life:850,variation:0}),
    E.node(2,'particle_rule',[1]),E.node(3,'particle_distance',[2],{carrier:1,gravity:0,spacing:100,minX:1,offset:8,stride:3}),
    E.node(4,'particle_rule',[3])];
  d.nodes[1].field='speedX = id*120';
  d.nodes[3].field='dy = bornTime\nindex = randStart%4';d.output=4;E.validate(d);
  const read=(f,id=1,copy=0)=>P.inspect(E,M.sample(d,f),4,id,copy).particle;
  a.equal(read(1,0).y,0);
  const first=read(1);
  a.equal(first.bornTime,2/120);a.equal(first.age,3/120);a.equal(first.randStart,9);
  a.equal(read(1,1,1).randStart,13);
  read(20);a.deepEqual(read(1),first);
  d.nodes[2].p.minX=2;a.equal(read(1).randStart,10);
  d.nodes[1].field='speedX = 3000';d.nodes[2].p.spacing=1;
  a.throws(()=>read(20),/1024 distance/);
});
