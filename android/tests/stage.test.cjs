'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const S=require('../assets/stage'),E=require('../assets/engine');
test('stage embeds an independent graph, preserves offsets, and retimes playback at different rates',()=>{
  const src=E.example(),d=S.show(),clip=S.graph(d,src,6);
  d.tracks.push(clip);src.title='Changed';
  a.equal(JSON.parse(clip.graph).title,'Dusk ridge');
  a.equal(S.timing(clip,d,5),null);
  a.equal(S.sourceFrame(clip,S.timing(clip,d,8),12,24),1);
  clip.offset=23;a.equal(S.sourceFrame(clip,S.timing(clip,d,8),12,24),0);
  clip.repeat=false;a.equal(S.sourceFrame(clip,S.timing(clip,d,8),12,24),23);
  a.equal(S.timing(clip,d,6+clip.length),null);
  a.deepEqual(S.validate(JSON.parse(JSON.stringify(d))),d);
  clip.graph='{}';a.throws(()=>S.validate(d));
});
test('timed captions are independently switchable and exported in chronological WebVTT order',()=>{
  const d=S.show(),first=S.caption(d,0),last=S.caption(d,108);
  first.text='<Start> & go';last.text='Finish';d.tracks.push(last,first);d.captions=false;
  a.equal(S.timing(first,d,2),null);
  a.equal(S.vtt(d),'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\n&lt;Start&gt; &amp; go\n\n00:00:04.500 --> 00:00:05.000\nFinish\n\n');
  d.captions=true;a.ok(S.timing(first,d,2));
  first.size=800;a.throws(()=>S.validate(d));
});
test('244 effects, including 73 performances, match direct upstream rendering at a reproducible frame',async()=>{
  const {fx,core,categories}=await S.ready();
  a.equal(Object.keys(fx).length,244);a.equal(categories.length,21);
  let performed=0;
  for(const [id,mod] of Object.entries(fx)){
    const d=S.validate(S.rig(id)),c=d.tracks[0],{w,h,ox,oy}=S.layout(id);
    const player=S.fxPlayer(c),tick=Math.floor(c.length*.35);
    const actual=player.read(tick);
    const image=core.createFrame(w,h),expected=new Uint8ClampedArray(w*h*4);
    const inst=(mod.act?core.createAct:core.createFx)(mod,{x:ox,y:oy});
    if(mod.act)performed++;
    for(let i=0;i<tick;i++)inst.update(1/30);
    if(mod.act)inst.draw(image);
    else{inst.draw(image,'back');inst.draw(image,'front');}
    core.composite(image,expected,core.backdrop(c.backdrop,w,h,oy));
    a.ok(Buffer.from(actual.pixels).equals(Buffer.from(expected)),id);
  }
  a.equal(performed,73);
});
test('actor changes persist, scrubbing is reproducible and imported presets cannot replace effect code',async()=>{
  await S.ready();
  const d=S.rig('moves/fireball-throw'),c=d.tracks[0],src=S.fxPlayer(c);
  const first=src.read(0).pixels.slice();
  src.read(12);a.deepEqual(src.read(0).pixels,first);
  c.edits[0]={lean:14,fx:5};const p=S.fxPlayer(S.validate(structuredClone(d)).tracks[0]);
  a.notDeepEqual(p.read(0).pixels,first);
  c.options.create='bad';a.throws(()=>S.validate(d));c.options={};
  c.id='constructor';a.throws(()=>S.validate(d));
});
