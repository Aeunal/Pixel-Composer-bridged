'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const S=require('../assets/stage'),P=S.paths,E=require('../assets/engine'),R=require('../assets/execution');
function stage(){
  const d=Object.assign(S.show(),{width:96,height:64,fps:10,frames:20});
  const doc=Object.assign(E.blank(96,64),{frames:20,fps:10,nodes:[
    E.node(1,'particle_emit',[],{mode:'Burst',count:1,life:1800,variation:0}),
    E.node(2,'particle_paint',[1],{shape:'Pixel'})],output:2});
  const c=S.graph(d,doc,0);
  c.path={...P.stroke(),samples:[[0,40,32,.1],[500,60,32,.8],[1000,60,42,1]]};
  d.tracks.push(c);
  return {d,c,doc};
}
test('timestamped pen, even speed and fit modes preserve endpoints, pressure and speed units',()=>{
  const {d,c}=stage();
  const q=S.pathAt(c,d,2.5);
  a.equal(q.x,50);a.equal(q.speed,40);a.equal(q.direction,0);
  a.ok(Math.abs(q.pressure-.45)<1e-6);
  a.equal(S.pathAt(c,d,11).speed,0);
  a.equal(S.pathAt(c,d,7).direction,90);
  c.path.mode='Fit clip';a.equal(S.pathAt(c,d,9.5).x,60);
  c.path.mode='Even speed';a.equal(S.pathAt(c,d,9.5).x,55);
  c.path.smooth=2;
  a.ok(S.pathAt(c,d,9.5).x<55);
  a.equal(S.pathAt(c,d,0).x,40);a.equal(S.pathAt(c,d,19).y,42);
  a.equal(c.path.samples[1][1],60);
});
test('letterboxing, zoom, pan and long stylus takes stay bounded and serializable',()=>{
  const r={left:-200,top:-50,width:800,height:600};
  a.deepEqual(P.project(r,100,50,200,250),[50,25]);
  a.deepEqual(P.project(r,100,50,-240,80),[0,3.75]);
  const {d,c}=stage();c.path=P.stroke();
  for(let i=0;i<9000;i++)P.append(c.path,i,10,i%45,1);
  P.append(c.path,8999,60,5,.25);
  a.ok(c.path.samples.length<=P.limit);
  a.deepEqual(c.path.samples.at(-1),[8999,60,5,.25]);
  a.equal(c.path.samples[0][0],0);
  a.deepEqual(S.validate(JSON.parse(JSON.stringify(d))),d);
});
test('world particles stay at birth after mirroring, rotation, hold and reverse seeking',()=>{
  const {d,c,doc}=stage();c.world=true;
  const run=new R(),history=S.history(d);
  for(const [flip,rotation] of [[false,0],[true,90],[false,180]]){
    c.flip=flip;c.rotation=rotation;run.clear();
    for(const f of [5,10,0,8,2,10]){
      const binding=history.births(c,f,doc),pos=history.where(c,f);
      let pixels;run.visit(doc,f,[2],E.limits,(_,v,read)=>pixels=read(),binding);
      const i=Math.floor(pixels.findIndex((x,i)=>i%4===3&&x>0)/4);
      a.ok(i>=0);
      const u=(i%96-48)*(flip?-1:1),v=Math.floor(i/96)-32,r=rotation*Math.PI/180;
      a.ok(Math.abs(pos.x+Math.cos(r)*u-Math.sin(r)*v-40)<=1);
      a.ok(Math.abs(pos.y+Math.sin(r)*u+Math.cos(r)*v-32)<=1);
    }
  }
  run.visit(doc,10,[2],E.limits,(_,v,read)=>a.equal(read()[(48+32*96)*4+3],255));
  c.speed=200;c.repeat=false;
  a.ok(history.births(c,14,doc).offset(1.9,48,32).every(Number.isFinite));
});
test('distance sampling retains subframe corners, does not pile up at rest and expires',()=>{
  const {d,c}=stage();c.trail=P.brush();c.trail.spacing=2;
  c.path.samples=[[0,0,0,1],[50,10,0,.5],[100,10,10,1]];
  const h=S.history(d);
  const items=f=>P.stamps(h.trace(c,f,'Pivot',320),c.trail,f*100);
  a.deepEqual(items(1).map(p=>[p.x,p.y]),[[10,10],[10,8],[10,6],[10,4],[10,2],[10,0],[8,0],[6,0],[4,0],[2,0]]);
  a.ok(items(1)[5].scale<.65);
  a.equal(items(2).length,10);a.equal(items(5).length,0);
  c.trail.pressure=false;a.ok(items(1)[5].scale>.8);
  a.equal(P.stamps([{t:0,x:0,y:0,p:1},{t:100,x:8192,y:8192,p:1}],c.trail,100).length,1024);
});
test('joint history agrees with the visible player through time scaling, hit stop and reverse scrubbing',async()=>{
  await S.ready();const {d,c}=stage(),actor=S.effect('moves/fireball-throw');
  Object.assign(actor,{length:60,flip:true,rotation:-25,scale:80,speed:130,offset:3});
  Object.assign(c,{parent:1,socket:'Near hand',length:60,trail:P.brush()});delete c.path;
  d.tracks.push(actor);d.frames=60;S.validate(d);
  const h=S.history(d),player=S.fxPlayer(actor),g=S.layout(actor.id);
  const read=(v,t)=>{
    if(v===c)return {ctx:{canvas:{width:96,height:64}}};
    const image=player.read(S.sourceFrame(v,t,30,g.ticks));
    return {ctx:{canvas:{width:g.w,height:g.h}},image,shift:image.shift};
  };
  for(const f of [21,9,3,15,0,7,22,37,4,57]){
    const here=S.placements(d,f,read).get(c),q=h.trace(c,f,'Pivot',500).at(-1);
    a.deepEqual([q.x,q.y],[here.x,here.y]);
  }
});
test('stage import rejects ambiguous clocks, out-of-range brush settings and malformed pressure',()=>{
  const {d,c}=stage();c.trail=P.brush();
  for(const edit of [v=>v.path.samples[1][0]=0,v=>v.path.samples[0][3]=NaN,v=>v.path.smooth=99,
    v=>v.path.mode='unknown',v=>v.path.samples=[],v=>v.trail.spacing=0,v=>v.trail.life=1e9,
    v=>v.trail.point='Missing',v=>v.world='true']){
    const altered=structuredClone(d);edit(altered.tracks[0]);a.throws(()=>S.validate(altered),/motion path/);
  }
});
test('streamed GIFs preserve the recorded duration to within half a centisecond at every frame',()=>{
  const Motion=require('../assets/motion');
  for(const fps of [1,12,24,30,48,60]){
    const gif=Motion.gif(1,1,fps,false);
    gif.drain();
    let ticks=0;
    for(let i=1;i<=fps*3;i++){
      gif.add(new Uint8Array([1,2,3,255]));
      const data=gif.drain();
      a.deepEqual([...data.slice(0,4)],[33,249,4,9]);
      ticks+=data[4]+256*data[5];
      a.equal(ticks,Math.round(i*100/fps));
    }
    a.equal(ticks,300);
  }
});
