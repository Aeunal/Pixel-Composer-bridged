'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const S=require('../assets/stage'),E=require('../assets/engine'),T=require('../assets/tools'),Session=require('../assets/session');
const canvas=(width,height)=>({ctx:{canvas:{width,height}}});
test('all 72 Laser Bolt dashes match the reference pixel grid, including clipped and single pixels',async()=>{
  const {core,fx}=await S.ready(),m=fx['projectiles/laser-bolt'];
  const frame=core.createFrame(128,32),p=new core.Painter(frame).place(108,16);
  let count=0,time=0;
  for(let f=0;f<15;f++,time+=1/30){
    m.draw(new Proxy({line(x,y,u,v,color){
      core.clearFrame(frame);p.line(x,y,u,v,color);count++;
      const d=E.blank(128,32);
      d.nodes=[E.node(1,'pixel_line',[],{x1:108+Math.floor(x),y1:16+Math.floor(y),x2:108+Math.floor(u),y2:16+Math.floor(v),
        color:'#'+[0,8,16].map(k=>((color>>>k)&255).toString(16).padStart(2,'0')).join('')})];
      a.deepEqual(E.render(E.validate(d)).get(1),new Uint8ClampedArray(frame.color.buffer));
    }},{get:(o,k)=>o[k]||(()=>{})}),time,m.meta.options);
  }
  a.equal(count,72);
  for(const [x1,y1,x2,y2] of [[3,2,3,2],[-9,-3,5,3],[128,32,0,0],[127,31,0,31]]){
    const d=E.blank(128,32);d.nodes=[E.node(1,'pixel_line',[],{x1,y1,x2,y2,color:'#ffffff'})];
    core.clearFrame(frame);p.place(0,0).line(x1,y1,x2,y2,0xffffffff);
    a.deepEqual(E.render(d).get(1),new Uint8ClampedArray(frame.color.buffer));
  }
});
test('pixel shape bounds and graph points survive chat edits, graph embedding and undo',()=>{
  const d=E.blank(17,11),model=new Session.Model(d,1);
  const draft=T.apply(d,[{op:'point',label:'Origin',x:13,y:5},{op:'point',label:'Muzzle',x:16,y:7},
    {op:'add',type:'pixel_shape',inputs:[],params:{x:15,y:8,w:3,h:3}},{op:'output',id:2}]);
  a.equal(E.render(draft).get(2).filter((v,i)=>i%4===3&&v).length,6);
  a.equal(d.points,undefined);a.deepEqual(T.inspect(draft).points,draft.points);
  a.equal(T.changes(d,draft)[0].field,'points');
  a.throws(()=>T.apply(draft,[{op:'point',label:'Origin',x:0.1,y:0}]));
  a.throws(()=>T.apply(draft,[{op:'point',label:'Center',x:1,y:1}]));
  a.throws(()=>E.validate({...draft,points:[...draft.points,draft.points[1]]}));
  a.equal(T.apply(draft,[{op:'remove_point',label:'Muzzle'}]).points.length,1);
  model.commitAssistant(draft,'points');model.undoAssistant('points');a.equal(model.doc.points,undefined);model.travel(true);
  const show=S.show(),c=S.graph(show,model.doc,0);show.tracks.push(c);
  c.pivot='Muzzle';S.validate(JSON.parse(JSON.stringify(show)));
  a.deepEqual(S.pointNames(c),['Center','Origin','Muzzle']);
  c.flip=true;a.deepEqual(S.point(c,c.pivot,{...canvas(17,11),doc:draft}),[1,7]);
  c.pivot='Typo';a.throws(()=>S.validate(show));
});
test('Laser Bolt pivot, mirror, drawing order, rotation, scale, offscreen parent and deletion',async()=>{
  const {fx}=await S.ready();
  a.equal(Object.values(fx).filter(m=>m.meta.origin).length,244);
  const d=S.show(),bolt=S.effect('projectiles/laser-bolt'),child=S.caption(d,0);
  d.width=321;d.height=181;d.tracks=[child,bolt];
  const fetch=c=>c===bolt?{...canvas(128,32),image:S.fxPlayer(c).read(0)}:canvas(31,15);
  const at=c=>S.placements(d,0,fetch).get(c);
  a.deepEqual([at(bolt).px,at(bolt).py],[64,16]);
  Object.assign(bolt,{pivot:'Origin',rotation:90,scale:200});
  Object.assign(child,{parent:1,socket:'Center',y:0});
  S.validate(d);a.deepEqual([at(child).x,at(child).y],[161,3]);
  bolt.flip=true;a.equal(at(bolt).px,20);a.equal(at(child).y,179);
  child.socket='Origin';a.deepEqual([at(child).x,at(child).y],[161,91]);
  bolt.hidden=true;a.equal(at(child),null);bolt.hidden=false;
  bolt.start=1;a.equal(at(child),null);bolt.start=0;
  a.equal(S.canAttach(d,bolt,0),false);
  a.throws(()=>S.validate({...d,tracks:[child,{...bolt,parent:0,socket:'Center'}]}),/Circular/);
  S.moveLayer(d,1,0);a.equal(child.parent,0);S.validate(d);
  S.moveLayer(d,0);a.equal(child.parent,undefined);S.validate(d);
});
test('attachment follows an animated hand with deterministic backward seeking',async()=>{
  const {core}=await S.ready(),d=S.show(),rig=S.effect('moves/fireball-throw'),bolt=S.effect('projectiles/laser-bolt');
  d.tracks=[rig,bolt];d.fps=30;
  Object.assign(bolt,{parent:0,socket:'Near hand',pivot:'Origin',length:rig.length});
  const player=S.fxPlayer(rig),g=S.layout(rig.id);
  const at=f=>{
    const image=player.read(f),q=image.pose;
    const result=S.placements(d,f,c=>c===rig?{...canvas(g.w,g.h),image,shift:image.shift}:{...canvas(128,32),image:{ox:108,oy:16}});
    const pos=result.get(bolt),[x,y]=core.skeleton(q).joints.handN;
    a.deepEqual([pos.x,pos.y],[Math.round(160+g.ox-Math.round(g.w/2)+x+(q.x||0)+image.shift[0]),
      Math.round(90+g.oy-Math.round(g.h/2)+y+(q.y||0)+image.shift[1])]);
    return [pos.x,pos.y];
  };
  S.validate(d);const start=at(0);
  a.ok(Array.from({length:rig.length},(_,i)=>at(i)).some(p=>p[0]!==start[0]||p[1]!==start[1]));
  a.deepEqual(at(0),start);
});
