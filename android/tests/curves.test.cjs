'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const S=require('../assets/stage'),P=S.paths,E=require('../assets/engine');
function scene(){
  const d=Object.assign(S.show(),{fps:10,width:96,height:80,frames:20});
  const doc={...E.example(),points:[{name:'Origin',x:48,y:32},{name:'Tail',x:13,y:32}]};
  const c=Object.assign(S.graph(d,doc,0),{scale:100,length:20,path:{...P.stroke(),samples:[[0,10,10,1],[50,40,10,.2],[100,40,30,1]]}});
  d.tracks=[c];S.setFlow(c,'Bend trail');c.flow.head=3;
  return {d,c};
}
test('subframe turn bends a named attachment around a corner, with independent rigid facing',()=>{
  const {d,c}=scene();
  const child=Object.assign(S.caption(d,0),{parent:0,socket:'Tail',x:0,y:0});
  d.tracks.push(child);S.validate(d);
  const h=S.history(d),read=()=>h.where(c,1);
  a.equal(read().angle,Math.PI/2);
  a.deepEqual(S.world(read(),'Tail'),[25,10]);
  a.equal(h.where(child,1).x,25);a.equal(h.where(child,1).y,10);
  a.ok(read().spine.section(20).ny<.7);
  c.flow.pressure=false;a.ok(read().spine.section(20).ny>.7);
  c.flow.mode='Face travel';a.equal(read().spine,undefined);
  a.deepEqual(S.world(read(),'Tail'),[40,-5]);
  c.flow.mode='Fixed';a.deepEqual(S.world(read(),'Tail'),[5,30]);
  a.equal(h.where(child,1).x,5);
});
test('live pen samples at frame zero, paused tail expiry, seeks and pressure survive a round trip',()=>{
  const {d,c}=scene(),h=S.history(d);
  P.live.set(c.path,0);
  a.equal(h.where(c,0).spine.end,50);
  a.equal(h.trace(c,0,'Pivot',550).length,3);
  P.live.delete(c.path);
  a.equal(h.where(c,0).spine.end,3);
  a.equal(h.where(c,10).spine.end,3);
  a.equal(h.where(c,1).spine.end,50);
  c.flow.life=25;a.equal(h.where(c,1).spine.end,10);
  const doc=S.validate(JSON.parse(JSON.stringify(d)));
  a.equal(S.history(doc).where(doc.tracks[0],1).spine.end,10);
  for(const mode of ['Fit clip','Even speed']){
    c.path.mode=mode;c.flow.life=2000;
    a.equal(h.where(c,19).spine.end,50);
  }
});
test('inverse mapping turns paint and light together, without filling the original straight tail',()=>{
  const {d,c}=scene();
  c.flow.pressure=false;
  const pos=S.history(d).where(c,1),{width:w,height:h}=pos.state.ctx.canvas;
  const base=new Uint8ClampedArray(w*h*4),light=base.slice();
  for(let y=30;y<34;y++)for(let x=4;x<51;x++){
    base.set([255,125,22,255],4*(y*w+x));light.set([11,30,92,255],4*(y*w+x));
  }
  const tile=P.warp(pos,base,light,d.width,d.height);
  const pixel=(x,y)=>4*((y-tile.y)*tile.width+x-tile.x);
  for(const [x,y] of [[25,10],[40,23],[40,30]]){
    const k=pixel(x,y);a.equal(tile.base[k],255);a.equal(tile.light[k+2],92);
  }
  a.equal(tile.base[pixel(25,29)],0);
  a.equal(tile.light[pixel(25,29)],0);
  a.deepEqual(tile,P.warp(pos,base,light,d.width,d.height));
  pos.x=-500;a.equal(P.warp(pos,base,light,d.width,d.height),null);
});
test('guided fireball keeps launch and impact while changing direction and supporting reverse seek',async()=>{
  await S.ready();
  const d=S.template('moves/fireball-throw'),c=d.tracks.find(c=>c.cue===1);
  const from=d.tracks.findIndex(k=>k.actor),to=d.tracks.findIndex(k=>k.target);
  c.flight={from,to,launch:'Near hand',hit:'Bullseye',arc:48,bend:0,gravity:180,track:false};
  S.setFlow(c);S.validate(d);
  a.equal(c.pivot,'Cue');a.equal(c.flow.mode,'Bend trail');
  const h=S.history(d);
  for(const f of [54,42,54]){
    const pos=h.where(c,f),start=f===42;
    a.ok(start?pos.angle<0:pos.angle>0);
    a.deepEqual(S.world(pos,'Cue'),S.world(h.where(d.tracks[start?from:to],f),start?'Near hand':'Bullseye').map(Math.round));
  }
  c.flight.track=true;a.ok(h.where(c,50).spine.end>50);
  const arrow=S.layersFor('projectiles/arrow')[0];S.setFlow(arrow);
  a.equal(arrow.flow.mode,'Face travel');
  const fire=S.layersFor('fire/fireball')[0];S.setFlow(fire);
  a.equal(fire.pivot,'Origin');a.equal(fire.flow.mode,'Bend trail');
});
test('mirror, rotation offsets, malformed settings and incompatible simulation flags',()=>{
  const {d,c}=scene();
  c.flip=true;c.rotation=90;S.setFlow(c,'Face travel');
  const pos=S.history(d).where(c,1);
  a.ok(Math.abs(pos.angle-2*Math.PI)<1e-9);
  c.world=true;S.validate(d);
  for(const f of [{mode:'Bend trail'},{mode:'random'},{life:0},{head:9999},{pressure:3}]){
    const copy=structuredClone(d);
    Object.assign(copy.tracks[0].flow,f);a.throws(()=>S.validate(copy),/motion path/);
  }
});
