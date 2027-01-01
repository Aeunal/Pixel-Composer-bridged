'use strict';
const test=require('node:test'),a=require('node:assert/strict'),S=require('../assets/stage');
const id='moves/fireball-throw';
test('all templates separate the scene, every insert omits it and moves retain cues',async()=>{
  const {fx}=await S.ready();
  let count=0,moves=0;
  for(const [key,m] of Object.entries(fx)){
    const d=S.template(key),layers=S.layersFor(key,24,9);
    S.validate({...S.show(),tracks:layers});
    a.ok(layers.length);
    a.ok(layers.every(c=>!c.actor&&!c.target&&c.backdrop==='none'&&['front','back'].includes(c.role)),key);
    a.equal(d.tracks.filter(c=>c.actor).length,Number(!!m.act));
    a.ok(d.tracks.some(c=>c.role==='backdrop'));
    if(m.create?.cues){moves++;a.equal(new Set(d.tracks.filter(c=>c.role==='front').map(c=>c.cue)).size,m.create.cues.length);}
    count++;
  }
  a.equal(count,244);a.equal(moves,12);
  const d=S.template('lightning/chain-lightning');
  a.ok(d.tracks.filter(c=>c.role==='target').length>1);
  const r=S.rig('arcane/spell-charge');r.tracks[0].edits={'0':{lean:3}};
  const actor=S.template('arcane/spell-charge',r).tracks.find(c=>c.actor);
  actor.edits[0].lean=6;a.equal(r.tracks[0].edits[0].lean,3);
});
test('charge, projectile and blast preserve source ticks and isolated travel across rates',async()=>{
  await S.ready();
  const frames=S.layersFor(id).filter(c=>c.role==='front');
  a.deepEqual(frames.map(c=>c.start),[16,42,55]);
  for(const fps of [24,30,48,60]){
    const clips=S.layersFor(id,fps,7),ball=clips.find(c=>c.cue===1);
    const base=S.effect(id,fps,7);base.actor=base.target=false;
    const p=S.fxPlayer(ball),ref=S.fxPlayer(base);
    for(const f of [ball.start,ball.start+ball.length-1,ball.start+1]){
      const tick=c=>S.sourceFrame(c,S.timing(c,{fps},f),30,S.layout(id).ticks);
      a.equal(tick(ball),tick(base));
      a.deepEqual(p.read(tick(ball)).pixels,ref.read(tick(base)).pixels);
    }
  }
});
test('Z keys interpolate in clip time, limb pixels and outlines are disjoint after a mirror',async()=>{
  await S.ready();
  const d=S.template(id),body=d.tracks.find(c=>c.actor);
  body.start=3;
  S.keyDepth(body,13,20);S.keyDepth(body,3,-20);a.equal(S.zAt(body,8),0);
  body.start=6;a.equal(S.zAt(body,11),0);a.equal(S.zAt(body,16),20);
  S.keyDepth(body,16);a.equal(S.zAt(body,16),-20);
  for(const flip of [false,true]){
    body.flip=flip;
    const im=S.fxPlayer(body).read(4),groups=S.bodyPlanes(body,im);
    a.deepEqual(groups.map(p=>p.z).sort((x,y)=>x-y),[-10,10]);
    const all=groups.flatMap(p=>p.indices);
    a.equal(new Set(all).size,all.length);a.ok(all.every(i=>im.pixels[i*4+3]>0));
  }
  S.validate(d);body.limbs.nearArm=101;a.throws(()=>S.validate(d));
});
test('gem to moving target fixes release, respects gravity, tracks live, rejects cycles and survives reordering',async()=>{
  await S.ready();
  const d=S.template(id),c=d.tracks.find(t=>t.cue===1),dummy=d.tracks.find(t=>t.target);
  const staff=S.graph(d,{...require('../assets/engine').example(),points:[{name:'Gem',x:14,y:9},{name:'Handle',x:18,y:30}]},0);
  Object.assign(staff,{parent:d.tracks.findIndex(t=>t.actor),length:d.frames,pivot:'Handle',socket:'Near hand',rotation:-15,z:5});
  d.tracks.push(staff);dummy.motion='Drift';
  c.flight={from:d.tracks.indexOf(staff),to:d.tracks.indexOf(dummy),launch:'Gem',hit:'Bullseye',bend:10,arc:24,gravity:100,track:false};
  c.pivot='Cue';
  S.validate(d);
  const h=S.history(d),a0=S.world(h.where(staff,42),'Gem'),b=S.world(h.where(dummy,54),'Bullseye');
  const pos=f=>S.world(h.where(c,f),'Cue');
  a.deepEqual(pos(54),b.map(Math.round));a.deepEqual(pos(42),a0.map(Math.round));
  a.deepEqual(pos(48),[Math.round((a0[0]+b[0])/2+10),Math.round((a0[1]+b[1])/2-26)]);
  c.flight.track=true;a.notDeepEqual(h.where(c,48).route(1),b);
  a.equal(S.canAttach(d,staff,d.tracks.indexOf(c)),false);
  S.moveLayer(d,d.tracks.indexOf(staff),0);S.validate(d);a.equal(c.flight.from,0);
  a.deepEqual(S.world(S.history(d).where(c,54),'Cue'),b.map(Math.round));
  c.flight.hit='Missing';a.throws(()=>S.validate(d));c.flight.hit='Bullseye';
  S.moveLayer(d,0);S.validate(d);a.equal(c.flight,undefined);
});
test('reject invalid roles, cues, depth data and cross-layer loops',async()=>{
  await S.ready();
  for(const patch of [{cue:53},{z:-201},{role:'wrong'},{actor:true},{phase:1},{zKeys:[{frame:0,z:5},{frame:0,z:7}]}]){
    const d=S.template(id);Object.assign(d.tracks.find(c=>c.cue===1),patch);a.throws(()=>S.validate(d));
  }
  const d=S.template(id);
  d.tracks[0].flight={from:1,to:2,launch:'Center',hit:'Origin',arc:0,bend:0,gravity:0,track:false};
  Object.assign(d.tracks[2],{parent:0,socket:'Center'});a.throws(()=>S.validate(d),/Circular/);
});
test('impact cues retain their subframes, camera shake, child options and Cue pivot without modifying the source',async()=>{
  const V=require('../assets/fx-review'),E=require('../assets/engine'),M=require('../assets/motion');
  await S.ready();
  for(const move of ['moves/arrow-shot','moves/pistol-shots']){
    const raw=S.template(move),doc=V.template(move);
    const impacts=doc.tracks.filter(c=>c.fxSource==='impacts/hit-spark');
    const flashes=doc.tracks.filter(c=>c.fxSource==='projectiles/muzzle-pistol');
    a.equal(flashes.length,move==='moves/pistol-shots'?3:0);
    a.equal(impacts.length,move==='moves/arrow-shot'?1:3);
    for(const [i,clip] of doc.tracks.entries()){
      const src=raw.tracks[i];
      if(!impacts.includes(clip)){
        if(!clip.fxSource?.startsWith('projectiles/')){a.deepEqual(clip,src);continue;}
        const g=E.validate(JSON.parse(clip.graph));
        if(flashes.includes(clip)){
          const j=flashes.indexOf(clip);
          a.equal(clip.fxParent,move);
          a.equal(clip.fxOptions.seed,1+j*3);
          a.deepEqual(g.variables.muzzleHeight,[32]);
          a.deepEqual(M.sample(g,clip.start).nodes[0].fieldClock,[[3,2,0][j],216,120]);
          a.equal(g.variables.cueTicks[clip.start-1],216);
          a.equal(g.variables.cueX,undefined);
          a.equal(V.nativeLayer(raw,{...src,light:25}).kind,'fx');
          continue;
        }
        a.ok(g.variables.cueX.length===g.frames);
        const auto=structuredClone(clip);
        S.setFlow(auto);
        a.equal(auto.pivot,'Cue');
        a.equal(auto.flow.mode,move==='moves/arrow-shot'?'Face travel':'Bend trail');
        S.setFlow(auto,'Fixed');S.setFlow(auto);
        a.equal(auto.flow.mode,'Fixed');
        a.ok(g.variables.cueX[clip.start+1]>g.variables.cueX[clip.start]);
        const left=S.history(raw),right=S.history(doc);
        for(let f=clip.start;f<clip.start+clip.length;f++)
          a.deepEqual(S.world(right.where(clip,f),'Cue'),S.world(left.where(src,f),'Cue'));
        a.equal(V.nativeLayer(raw,{...src,light:25}).kind,'fx');
        g.variables.cueX[clip.start]=Infinity;
        a.throws(()=>E.validate(g));
        continue;
      }
      a.equal(clip.fxParent,move);
      a.equal(clip.fxOptions.seed,S.spec(src).options.seed);
      a.equal(src.kind,'fx');
      const g=E.validate(JSON.parse(clip.graph));
      const held=g.variables.cueTicks.slice(clip.start,clip.start+4);
      const expected=move==='moves/arrow-shot'?[3,3,3,3]:[[1,1,1,5],[0,4,4,4],[2,2,2,2]][impacts.indexOf(clip)];
      a.deepEqual(held,expected);
      a.deepEqual(M.sample(g,clip.start).nodes[0].fieldClock,[held[0],60,120]);
      a.ok(clip.cameraMoves.some(([x,y])=>x||y));
      const left=S.history(raw),right=S.history(doc);
      for(const f of [clip.start+3,clip.start,clip.start+1]){
        for(const point of ['Cue','Origin','Center'])
          a.deepEqual(S.world(right.where(clip,f),point),S.world(left.where(src,f),point));
      }
      const noLight={...src,light:85};
      a.equal(V.nativeLayer(raw,noLight),noLight);
      const custom=V.nativeLayer(raw,{...src,options:{height:17,seed:9,aim:.12},shake:false});
      a.equal(custom.cameraMoves,undefined);
      a.deepEqual(JSON.parse(custom.graph).variables.strikeHeight,[17]);
      g.variables.cueTicks[0]=-1;
      a.throws(()=>E.validate(g),/clock/);
      const bad=structuredClone(doc);bad.tracks[i].cameraMoves[2]=[3,NaN];
      a.throws(()=>S.validate(bad));
    }
  }
});
test('long moves rebase only the flash timeline and keep the authored parent offset',async()=>{
  await S.ready();
  const E=require('../assets/engine'),V=require('../assets/fx-review'),move='moves/rocket-launcher';
  const source=S.rig(move);
  for(const [offset,speed] of [[0,100],[4,85],[50,125]]){
    Object.assign(source.tracks[0],{offset,speed});
    const raw=S.template(move,source),doc=V.template(move,source);
    const index=raw.tracks.findIndex(c=>c.cue===0);
    const src=raw.tracks[index],clip=doc.tracks[index],g=E.validate(JSON.parse(clip.graph));
    a.equal(clip.fxSource,'projectiles/muzzle-shotgun');
    a.equal(clip.fxParent,move);a.equal(clip.start,src.start);a.equal(clip.phase,src.phase);
    a.equal(clip.offset,src.offset-34);a.equal(clip.length,src.length);
    a.equal(g.frames,105);a.equal(g.variables.cueTicks.length,105);
    a.equal(clip.cameraMoves.length,105);
    for(const [i,c] of doc.tracks.entries())if(i!==index)a.deepEqual(c,raw.tracks[i]);
    a.equal(V.nativeLayer(raw,{...src,offset:0}).kind,'fx');
    a.equal(V.nativeLayer(raw,{...src,repeat:true}).kind,'fx');
  }
});
