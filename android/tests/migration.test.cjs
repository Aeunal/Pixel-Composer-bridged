'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const V=require('../assets/fx-review'),E=require('../assets/engine'),S=require('../assets/stage');
for(const [id,count] of [['pickups/xp-orb',54],['water/whirlpool',90],['pickups/coin-spin',48]]){
  test(id+' matches every reference frame on four passes for three seeds',async()=>{
    const name=V.verified[id].inputs.seed;
    for(const seed of [undefined,7,42]){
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
    Object.assign(src.tracks[0],{flip:true,offset:2,rotation:30,scale:120,options:{seed:7}});
    const d=V.template(id,src),ref=S.template(id,src);
    a.equal(d.tracks.length,ref.tracks.length);
    for(const [i,c] of d.tracks.entries()){
      const r=ref.tracks[i];
      if(!['front','back'].includes(r.role)){a.deepEqual(c,r);continue;}
      for(const k of ['flip','scale','rotation','length','speed','offset','z'])a.equal(c[k],r[k]);
      a.equal(c.fxSource,id);a.equal(c.kind,'graph');
      const g=E.validate(JSON.parse(c.graph));
      a.deepEqual(g.variables[V.verified[id].inputs.seed],[7]);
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
    if(id==='projectiles/laser-bolt')opts.length=53;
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
