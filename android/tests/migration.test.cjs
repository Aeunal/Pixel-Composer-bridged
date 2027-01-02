'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const V=require('../assets/fx-review'),E=require('../assets/engine'),S=require('../assets/stage');
for(const [id,count] of [['holy/halo',60],['water/water-jet',30],['impacts/ricochet',33],['water/bubbles',120],['projectiles/rocket',36],['projectiles/cannonball',114],['projectiles/plasma-shot',24],['projectiles/muzzle-smg',30],['projectiles/muzzle-shotgun',96],['projectiles/muzzle-pistol',54],['impacts/parry',30],['impacts/hit-spark',15],['water/drip',48],['water/ripples',60],['pickups/loot-beam',72],['pickups/crystal-shard',96],['pickups/potion',72],['pickups/power-star',48],['shadow/eclipse',120],['pickups/key-glint',60],['holy/sunburst',120],['projectiles/bullet-tracer',18],['projectiles/energy-disc',15],['projectiles/arrow',18],['impacts/impact-frame',9],['pickups/collect-burst',41],['pickups/heart-pickup',36],['pickups/gem-spin',72],['pickups/xp-orb',54],['water/whirlpool',90],['pickups/coin-spin',48]]){
  test(id+' matches every reference frame on four passes for three seeds',async()=>{
    const name=V.verified[id].inputs.seed;
    for(const seed of [undefined,id==='pickups/key-glint'?17:7,42]){
      const doc=V.example(id);
      a.equal(V.keyFor(doc),id);
      if(seed!==undefined)doc.variables[name]=[seed];
      E.validate(doc);
      const result=await V.scan(JSON.parse(JSON.stringify(doc)));
      a.equal(result.options.seed,doc.variables[name][0]);
      a.equal(result.tested,count);
      a.equal(result.matching,count,JSON.stringify(result.passes));
      a.equal(result.motion.gap,0);
    }
  });
}
test('new graph layers preserve timing, transforms, separate passes and independent snapshots',async()=>{
  const {fx,core}=await S.ready();
  for(const id of Object.keys(V.verified)){
    const src=S.rig(id);
    if(id==='holy/halo')src.tracks[0].actor=false;
    Object.assign(src.tracks[0],{flip:true,offset:2,rotation:30,scale:120,options:{seed:7}});
    const d=V.template(id,src),ref=S.template(id,src);
    a.equal(d.tracks.length,ref.tracks.length);
    for(const [i,c] of d.tracks.entries()){
      const r=ref.tracks[i];
      a.equal(c.fxRole,r.role);
      for(const k of ['flip','scale','rotation','length','speed','offset','z'])a.equal(c[k],r[k]);
      a.equal(c.fxSource,id);a.equal(c.kind,'graph');
      const g=E.validate(JSON.parse(c.graph));
      if(['front','back'].includes(r.role))a.deepEqual(g.variables[V.verified[id].inputs.seed],[7]);
      a.ok(S.pointNames(c).includes('Origin'));
    }
    const c=ref.tracks.at(-1);
    c.light=20;a.equal(V.nativeLayer(d,c),c);
    c.light=100;c.options.palette=['#000000','#eeeeee'];a.equal(V.nativeLayer(d,c).kind,'graph');
    c.options.unknown=true;a.equal(V.nativeLayer(d,c),c);
  }
  const d=V.template('pickups/coin-spin');
  const [, ,rear,front]=d.tracks;
  const pixels=c=>{const g=JSON.parse(c.graph);return E.render(g).get(g.output);};
  const shadow=pixels(rear),gold=pixels(front);
  a.ok(shadow.some(v=>v));a.ok(gold.some(v=>v));
  // The front halo overlaps the floor. Compare both planes separately.
  for(const [layer,clip] of [['back',rear],['front',front]]){
    const f=core.createFrame(56,56),ref=core.createFx(fx['pickups/coin-spin'],{x:28,y:48});
    const doc=JSON.parse(clip.graph),run=new (require('../assets/execution'))();
    run.device=null;
    for(let tick=0;tick<48;tick++){
      core.clearFrame(f);ref.draw(f,layer);
      run.visit(doc,tick,[doc.output],E.limits,(_,version,get)=>{
        const rgba=get(),pair=E.lighting.split(rgba);
        a.deepEqual(pair?.base||rgba,new Uint8ClampedArray(f.color.buffer));
        a.deepEqual(rgba,core.composite(f,new Uint8ClampedArray(56*56*4)));
      });
      ref.update(1/30);
    }
    run.clear();
  }
  for(const c of S.layersFor('moves/fireball-throw'))a.equal(V.nativeLayer(d,c),c);
});
test('graph snapshots retain desktop wiring and stay detached when taken back to the editor',()=>{
  const src=E.example(),d=S.show();
  src.desktop={nodes:[{id:11,type:'shape',name:'Original'}]};
  d.tracks.push(S.graph(d,src,0));
  src.desktop.nodes[0].name='Renamed';
  a.equal(JSON.parse(S.validate(d).tracks[0].graph).desktop.nodes[0].name,'Original');
});
for(const id of Object.keys(V.verified)){
  test(id+' resamples a custom palette, preserves white highlights and survives reverse seeks',async()=>{
    const palette=['#122334','#f65501','#926fc2','#21f299','#eb87e5'];
    const opts={seed:93,palette};
    if(id==='water/water-jet')opts.length=137;
    if(id==='impacts/ricochet')opts.stone='#dae1a3';
    if(id==='projectiles/muzzle-shotgun')Object.assign(opts,{height:32,shell:palette.slice(0,2),smoke:palette.slice(1)});
    if(id==='projectiles/muzzle-smg')Object.assign(opts,{height:32,brass:palette.slice(0,2),smoke:palette.slice(1)});
    if(id==='projectiles/muzzle-pistol')Object.assign(opts,{height:32,brass:palette.slice(0,2),smoke:palette.slice(1)});
    if(id==='impacts/parry')opts.height=21;
    if(id==='impacts/hit-spark')Object.assign(opts,{height:25,aim:.35});
    if(id==='water/drip')Object.assign(opts,{height:45,source:false});
    if(id==='holy/sunburst')opts.rays=11;
    if(id==='shadow/eclipse')opts.pearl=palette.slice(1,4);
    if(id==='projectiles/laser-bolt')opts.length=53;
    if(id==='projectiles/bullet-tracer')Object.assign(opts,{length:137,speed:729,smoke:palette.slice(0,3)});
    if(id==='impacts/impact-frame')opts.lines=91;
    if(id==='projectiles/cannonball')Object.assign(opts,{height:15,iron:palette.slice(0,3),smoke:palette.slice(1)});
    if(id==='projectiles/rocket')Object.assign(opts,{speed:195,metal:palette.slice(0,4),paint:palette.slice(1,4),smoke:palette.slice(1)});
    if(id==='projectiles/plasma-shot')Object.assign(opts,{size:9,speed:319});
    if(id==='projectiles/energy-disc')Object.assign(opts,{size:13,teeth:11,speed:320});
    if(id==='projectiles/arrow')Object.assign(opts,{wood:palette.slice(0,2),steel:palette.slice(1),wind:'#55aabb'});
    const doc=E.validate(JSON.parse(JSON.stringify(V.recipe(id,opts))));
    const check=await V.open(doc);
    try{
      a.deepEqual(check.info.options,opts);
      for(let frame=doc.frames-1;frame>=0;frame--){
        const {errors}=check.read(frame);
        for(const pass of V.channels)a.equal(errors[pass].changed,0,pass+' frame '+frame+' '+JSON.stringify(errors[pass]));
      }
    }finally{check.close();}
  });
}

test('repeated particles keep independent copies, share birth motion and respect the live budget',()=>{
  const g=V.example('pickups/heart-pickup');
  const copies=g.nodes.find(n=>n.type==='particle_repeat');
  const emit=g.nodes.find(n=>n.type==='particle_emit');
  const paint=g.nodes.find(n=>n.label==='Miniature hearts');
  const sampled=require('../assets/motion').sample(g,8);
  const q=E.particles.inspect(E,sampled,paint.id,0);
  const [id,copy]=q.first[0];
  const one=E.particles.inspect(E,sampled,paint.id,id,copy).particle;
  const two=E.particles.inspect(E,sampled,paint.id,id,copy+1).particle;
  a.equal(two.age,one.age);a.equal(two.x,one.x+1);
  a.equal(two.y,one.y);a.notDeepEqual(one.rules,two.rules);
  emit.p.count=52;
  a.throws(()=>E.validate(g),/1024/);
  copies.p.repeats=19;E.validate(g);
  copies.keys=[{frame:5,key:'repeats',value:20}];
  a.throws(()=>E.validate(g),/1024/);
});

test('facet geometry, light direction and edge formula each alter a saved cut independently',()=>{
  const doc=V.example('pickups/gem-spin');
  function pixels(g){return E.render(E.validate(g)).get(g.output);}
  const baseline=pixels(doc);
  for(const edit of [{sides:5},{tilt:48},{lightX:64},{specular:0}]){
    const d=structuredClone(doc);
    Object.assign(d.nodes.find(n=>n.type==='facet_map').p,edit);
    a.ok(!Buffer.from(baseline).equals(Buffer.from(pixels(d))));
  }
  const d=structuredClone(doc);
  d.nodes.find(n=>n.type==='field_filter').field='index = 3\nalpha = opacity';
  a.notDeepEqual(pixels(d),baseline);
  a.deepEqual(pixels(JSON.parse(JSON.stringify(doc))),baseline);
});

test('every native template has editable scenery and reopens without loading the reference modules',async()=>{
  await S.ready();
  const StageOnly=require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../assets/stage'),'utf8')+'\nStage',
    {Engine:E,Pipeline:require('../assets/pipeline'),Paths:require('../assets/paths'),structuredClone});
  for(const id of Object.keys(V.verified)){
    for(const kind of ['dark','sky','light','ground','black']){
      const source=S.rig(id);
      if(id==='holy/halo')source.tracks[0].actor=false;
      source.tracks[0].backdrop=kind;
      const raw=S.template(id,source);
      const saved=JSON.parse(JSON.stringify(V.template(id,source)));
      StageOnly.validate(saved);
      for(const [i,c] of saved.tracks.entries()){
        a.equal(c.kind,'graph');
        if(!c.fxBackground)continue;
        const d=JSON.parse(c.graph),expected=S.fxPlayer(raw.tracks[i]).read(0).pixels;
        a.ok(Buffer.from(expected).equals(Buffer.from(E.render(d).get(d.output))),id+' '+kind);
      }
    }
  }
});
test('arc trails sample earlier positions and drag, bounce and new seeds change independent flight',()=>{
  const doc=V.example('pickups/collect-burst'),motion=require('../assets/motion');
  const arc=doc.nodes.find(n=>n.type==='particle_arc');
  function at(id,copy){
    const sample=motion.sample(doc,6);
    return E.particles.inspect(E,sample,arc.id,id,copy).particle;
  }
  const head=at(3,3),tail=at(3,0);
  a.notEqual(head.x,tail.x);
  arc.p.bounce=0;doc.variables.floorPx=[-29];
  a.equal(at(3,3).y,-29);
  doc.variables.floorPx=[-2];arc.p.bounce=50;
  doc.variables.burstDrag=[10];a.notEqual(at(3,3).x,head.x);
  doc.variables.burstDrag=[430];doc.variables.burstSeed=[91];a.notEqual(at(3,3).x,head.x);
  doc.variables.burstSeed=[3];a.deepEqual(at(3,3),head);
});

test('disc size, teeth and speed bounds preserve all four passes across out-of-order seeks',async()=>{
  const id='projectiles/energy-disc';
  for(const opts of [{size:4,teeth:4,speed:110,seed:0},{size:16,teeth:14,speed:385,seed:99999}]){
    const d=V.recipe(id,opts),job=await V.open(E.validate(d));
    try{
      for(let i=0;i<d.frames;i++){
        const f=(i*7)%d.frames;
        for(const [channel,error] of Object.entries(job.read(f).errors))
          a.equal(error.changed,0,channel+' frame '+f+' '+JSON.stringify(error));
      }
    }finally{job.close();}
  }
});
test('pixel stamp edits survive reload, invalidate cached frames and reject invalid pose data',()=>{
  const d=V.example('projectiles/arrow'),node=d.nodes.find(n=>n.label==='Fluttering feathers');
  const run=new (require('../assets/execution'))();run.device=null;
  function read(doc){
    let bytes;
    run.visit(doc,0,[doc.output],E.limits,(_,v,get)=>{bytes=Buffer.from(get());});
    return bytes;
  }
  node.p.mode='Fixed';
  const before=read(E.validate(d)),poses=E.fields.stamps(node.field);
  poses[0][0]='000000000000';
  node.field=poses.map(rows=>rows.join('\n')).join('\n\n');
  const after=read(E.validate(d));
  a.ok(!before.equals(after));a.ok(after.equals(read(E.validate(JSON.parse(JSON.stringify(d))))));
  run.clear();
  for(const invalid of ['','1\n22','1x','.'.repeat(65),'3\n\n'.repeat(33)]){
    node.field=invalid;a.throws(()=>E.validate(d),/rows|poses/);
  }
});
test('tracer smoke and dashed taper stay aligned at length and speed limits',async()=>{
  for(const opts of [{length:60,speed:260,seed:0},{length:210,speed:910,seed:99999},
    {length:163,speed:531,seed:93,smoke:['#000011','#855566','#fbc666'],palette:['#aaaaaa','#ffffdd']}]){
    const d=V.recipe('projectiles/bullet-tracer',opts),job=await V.open(E.validate(d));
    try{
      for(let i=0;i<d.frames;i++){
        const f=(i*7)%d.frames;
        for(const [channel,error] of Object.entries(job.read(f).errors))
          a.equal(error.changed,0,channel+' frame '+f+' '+JSON.stringify(opts)+' '+JSON.stringify(error));
      }
    }finally{job.close();}
  }
});
test('sunburst preserves dither, moving highlights and overlapping rays at both count limits',async()=>{
  for(const opts of [{rays:4,seed:0},{rays:14,seed:99999}]){
    const d=V.recipe('holy/sunburst',opts),job=await V.open(E.validate(d));
    try{
      for(let i=0;i<d.frames;i++){
        const f=(i*7)%d.frames;
        for(const [channel,error] of Object.entries(job.read(f).errors))
          a.equal(error.changed,0,channel+' frame '+f+' '+JSON.stringify(opts)+' '+JSON.stringify(error));
      }
    }finally{job.close();}
  }
});
test('segment endpoints retain local precision on the vertical Sunburst rays',async()=>{
  const d=V.recipe('holy/sunburst',{seed:19,palette:['#215489','#8eb8f3','#fbbeaf','#c1f258']});
  const job=await V.open(E.validate(d));
  try{a.equal(job.read(60).errors.light.changed,0);}
  finally{job.close();}
});
test('native slide controls follow source ranges and swatches without replacing hand edits',async()=>{
  const {fx}=await S.ready();
  for(const id of Object.keys(V.verified)){
    const opts=fx[id].meta.options;
    for(const part of V.record(id).back?['back','front']:['front']){
      const d=V.recipe(id,{},part),ui=V.sourceControls(d,id,part);
      a.ok(ui,id+' '+part);
      const changed={};
      for(const [key,value] of Object.entries(opts)){
        if(typeof value==='number'){
          const name=V.verified[id].inputs[key];
          a.deepEqual(ui.ranges[name],S.numbers(opts)[key]);
          a.deepEqual(d.variables[name],[value]);
          continue;
        }
        if(typeof value==='boolean'){
          const name=V.verified[id].inputs[key];
          a.equal(ui.switches[name],key);
          a.deepEqual(d.variables[name],[Number(value)]);
          a.equal(ui.swatches[key],undefined);
          continue;
        }
        a.deepEqual(ui.swatches[key],value);
        const colors=Array.isArray(value)?value.map((_,i)=>i%2?'#534567':'#cadcde'):['#cdeffe'];
        colors.forEach((color,i)=>a.ok(ui.tint(key,i,color)));
        changed[key]=Array.isArray(value)?colors:colors[0];
      }
      a.deepEqual(d,V.recipe(id,changed,part),id+' '+part);
    }
  }
  const id='projectiles/arrow',d=V.example(id),n=d.nodes.find(n=>n.type==='pixel_stamp');
  const ui=V.sourceControls(d,id,'front'),wires=d.nodes.map(n=>n.inputs);
  n.p.c0='#123456';n.field=n.field.slice(1).padStart(n.field.length,'0');
  const field=n.field;
  a.ok(ui.tint('palette',0,'#880000'));a.ok(ui.tint('palette',1,'#224466'));
  a.equal(n.p.c0,'#123456');a.equal(n.p.c1,'#224466');
  a.equal(n.field,field);a.deepEqual(d.nodes.map(n=>n.inputs),wires);
  a.equal(V.sourceControls(d,id,'backdrop'),null);
  a.equal(V.sourceControls(d,'unrelated','front'),null);
  a.equal(ui.tint('unknown',0,'#123456'),false);
  a.equal(ui.tint('palette',99,'#123456'),false);
});
test('editable convex planes and projected paths survive save, invalidate caches and validate rows',()=>{
  const d=V.example('pickups/crystal-shard'),S3=require('../assets/spatial');
  const solid=d.nodes.find(n=>n.type==='cut_hull'),line=d.nodes.find(n=>n.type==='path_light');
  const runner=new (require('../assets/execution'))();runner.device=null;
  function read(id){
    let pixels;
    runner.visit(E.validate(JSON.parse(JSON.stringify(d))),3,[id],E.limits,(_,version,get)=>{pixels=Buffer.from(get());});
    return pixels;
  }
  const original=solid.field,lit=line.field,base=read(d.output);
  const rows=S3.rows(solid.type,solid.field);
  a.equal(rows.length,22);
  rows[0][3]=1;
  solid.field=rows.map(row=>row.join(' ')).join('\n');
  a.ok(!read(d.output).equals(base));
  solid.field=original;
  line.field='0 -3 0 0 5 0';
  a.ok(!read(d.output).equals(base));
  line.field=lit;
  a.ok(read(d.output).equals(base));
  runner.clear();
  for(const data of ['0 0 0 1 6','1 0 NaN 1 6','1 0 0 1 11','1 0 0 1 3\n'.repeat(49)]){
    solid.field=data;a.throws(()=>E.validate(d),/row/);
  }
  solid.field=original;line.field='0 0 0 0 0 257';
  a.throws(()=>E.validate(d),/row/);
});
test('water/drip preserves both source states and both height limits in scrambled order',async()=>{
  const id='water/drip';
  a.equal(V.recipe(id,{source:1}),null);
  for(const opts of [{height:31,source:true,seed:0},{height:109,source:false,seed:99999}]){
    const d=V.recipe(id,opts),job=await V.open(E.validate(d));
    try{
      a.deepEqual(job.info.options,opts);
      for(let i=0;i<d.frames;i++){
        const f=(i*7)%d.frames;
        for(const [channel,error] of Object.entries(job.read(f).errors))
          a.equal(error.changed,0,channel+' frame '+f+' '+JSON.stringify(opts)+' '+JSON.stringify(error));
      }
    }finally{job.close();}
  }
});
test('impacts/hit-spark replays rebounds at the aim and height limits and retains unsupported precision',async()=>{
  const id='impacts/hit-spark';
  a.equal(V.recipe(id,{aim:.12345}),null);
  for(const opts of [{height:10,aim:.05,seed:0},{height:35,aim:1,seed:99999},{height:10,aim:.75,seed:257}]){
    const d=V.recipe(id,opts),job=await V.open(E.validate(d));
    try{
      a.deepEqual(job.info.options,opts);
      for(let i=0;i<d.frames;i++){
        const f=(i*7)%d.frames;
        for(const [channel,error] of Object.entries(job.read(f).errors))
          a.equal(error.changed,0,channel+' frame '+f+' '+JSON.stringify(opts)+' '+JSON.stringify(error));
      }
    }finally{job.close();}
  }
});
test('impacts/parry clips broken arcs to the floor and keeps mote and star light on shuffled seeks',async()=>{
  for(const opts of [{height:15,seed:0},{height:53,seed:99999}]){
    const d=V.recipe('impacts/parry',opts),job=await V.open(E.validate(d));
    try{
      for(let i=0;i<d.frames;i++){
        const f=(i*7)%d.frames;
        for(const [channel,error] of Object.entries(job.read(f).errors))
          a.equal(error.changed,0,channel+' frame '+f+' '+JSON.stringify(opts)+' '+JSON.stringify(error));
      }
    }finally{job.close();}
  }
});
test('projectiles/muzzle-pistol replays both height limits in shuffled order',async()=>{
  for(const opts of [{height:13,seed:0},{height:46,seed:99999}]){
    const d=V.recipe('projectiles/muzzle-pistol',opts),job=await V.open(E.validate(d));
    try{
      for(let i=0;i<d.frames;i++){
        const f=(i*7)%d.frames;
        for(const [channel,error] of Object.entries(job.read(f).errors))
          a.equal(error.changed,0,channel+' frame '+f+' '+JSON.stringify(opts)+' '+JSON.stringify(error));
      }
    }finally{job.close();}
  }
});
test('projectiles/muzzle-shotgun replays both height limits in shuffled order',async()=>{
  for(const opts of [{height:13,seed:0},{height:46,seed:99999}]){
    const d=V.recipe('projectiles/muzzle-shotgun',opts),job=await V.open(E.validate(d));
    try{
      for(let i=0;i<d.frames;i++){
        const f=(i*7)%d.frames;
        for(const [channel,error] of Object.entries(job.read(f).errors))
          a.equal(error.changed,0,channel+' frame '+f+' '+JSON.stringify(opts)+' '+JSON.stringify(error));
      }
    }finally{job.close();}
  }
});
test('projectiles/muzzle-smg replays both height limits in shuffled order',async()=>{
  for(const opts of [{height:13,seed:0},{height:46,seed:99999}]){
    const d=V.recipe('projectiles/muzzle-smg',opts),job=await V.open(E.validate(d));
    try{
      for(let i=0;i<d.frames;i++){
        const f=(i*7)%d.frames;
        for(const [channel,error] of Object.entries(job.read(f).errors))
          a.equal(error.changed,0,channel+' frame '+f+' '+JSON.stringify(opts)+' '+JSON.stringify(error));
      }
    }finally{job.close();}
  }
});
test('projectiles/plasma-shot replays both size and speed limits in shuffled order',async()=>{
  for(const opts of [{size:3,speed:350,seed:0},{size:11,speed:100,seed:99999}]){
    const d=V.recipe('projectiles/plasma-shot',opts),job=await V.open(E.validate(d));
    try{
      for(let i=0;i<d.frames;i++){
        const f=(i*7)%d.frames;
        for(const [channel,error] of Object.entries(job.read(f).errors))
          a.equal(error.changed,0,channel+' frame '+f+' '+JSON.stringify(opts)+' '+JSON.stringify(error));
      }
    }finally{job.close();}
  }
});
test('projectiles/cannonball replays both height limits in shuffled order',async()=>{
  for(const opts of [{height:6,seed:0},{height:21,seed:99999}]){
    const d=V.recipe('projectiles/cannonball',opts),job=await V.open(E.validate(d));
    try{
      for(let i=0;i<d.frames;i++){
        const f=(i*7)%d.frames;
        for(const [channel,error] of Object.entries(job.read(f).errors))
          a.equal(error.changed,0,channel+' frame '+f+' '+JSON.stringify(opts)+' '+JSON.stringify(error));
      }
    }finally{job.close();}
  }
});
test('projectiles/rocket replays both speed limits in shuffled order',async()=>{
  for(const opts of [{speed:60,seed:0},{speed:210,seed:99999}]){
    const d=V.recipe('projectiles/rocket',opts),job=await V.open(E.validate(d));
    try{
      for(let i=0;i<d.frames;i++){
        const f=(i*7)%d.frames;
        for(const [channel,error] of Object.entries(job.read(f).errors))
          a.equal(error.changed,0,channel+' frame '+f+' '+JSON.stringify(opts)+' '+JSON.stringify(error));
      }
    }finally{job.close();}
  }
});
test('halo matches the stock hair, moving glint and dust across the full loop',async()=>{
  const id='holy/halo';
  for(const options of [{},{seed:29},{seed:0,palette:['#2b1420','#a75448','#f7b660','#fff6da']}]){
    const doc=V.recipe(id,options);
    a.ok(V.fits(doc));
    const result=await V.scan(doc,{effect_id:id});
    a.equal(result.tested,60);
    a.equal(result.matching,60,JSON.stringify(result.first_difference));
    a.equal(result.exact,true);
    a.deepEqual(result.options,{seed:5,...options});
    for(const channel of V.channels)a.equal(result.passes[channel].changed_pixels,0);
  }
  const scene=V.template(id);
  a.ok(scene.tracks.some(t=>t.role==='actor'&&t.reaction));
  a.ok(scene.tracks.some(t=>t.role==='front'&&t.kind==='fx'&&t.reaction));
});
