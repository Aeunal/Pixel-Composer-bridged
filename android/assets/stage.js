'use strict';
// Slideshow and rig files embed graph snapshots and data, never executable source.
const Stage=(()=>{
  const E=typeof module==='undefined'?Engine:require('./engine');
  const P=typeof module==='undefined'?Pipeline:require('./pipeline');
  const paths=typeof module==='undefined'?Paths:require('./paths');
  const prepared=new WeakMap();
  function pathAt(c,d,frame){
    const p=c.path;
    if(!p)return null;
    let table=prepared.get(p);
    if(!table||table.count!==p.samples.length||table.tail!==p.samples.at(-1)||table.smooth!==p.smooth){
      table={...paths.prepare(p),tail:p.samples.at(-1),count:p.samples.length,smooth:p.smooth};
      prepared.set(p,table);
    }
    return paths.sample(p,paths.live.get(p)===frame?table.ms:(frame-c.start)*1000/d.fps,(c.length-1)*1000/d.fps,table);
  }
  const maxFrames=3600,format='pcm-stage-1',color=/^#[0-9a-f]{6}$/i;
  const shaders=['None','Vignette','Scanlines','RGB split'];
  const motions=['Still','Fade','Rise','Slide left','Pop','Typewriter','Drift','Zoom'];
  const fonts=['sans-serif','serif','monospace','cursive'];
  const blends=['source-over','screen','multiply','lighter','overlay','difference'];
  const poseRanges={lean:[-16,16],crouch:[-4,18],yaw:[-180,180],fx:[-32,32],fy:[-48,8],bx:[-32,32],by:[-48,8],ffx:[-22,22],ffy:[-22,8],fbx:[-22,22],fby:[-22,8]};
  const poses={lean:'Lean',crouch:'Crouch',yaw:'Turn °',fx:'Near hand X',fy:'Near hand Y',bx:'Far hand X',by:'Far hand Y',ffx:'Near foot X',ffy:'Near foot Y',fbx:'Far foot X',fby:'Far foot Y'};
  let modules,core,fx,categories;
  async function ready(){
    modules??=Promise.all([import('./pixelfx/src/core/index.js'),import('./pixelfx/src/fx/index.js')]);
    [core,{effects:fx,categories}]=await modules;
    return {core,fx,categories};
  }
  function base(kind,title,width,height,frames,fps){
    return {format,kind,title,width,height,frames,fps,bg:'#111421',transparent:false,loop:true,captions:true,shader:'None',strength:35,tracks:[]};
  }
  const show=()=>base('show','New slideshow',320,180,120,24);
  function clip(kind,name,start,length){
    return {kind,name,start,length,offset:0,x:0,y:0,scale:100,opacity:100,rotation:0,speed:100,repeat:true,hidden:false,
      blend:'source-over',motion:'Still',fade:6,shader:'None',strength:35};
  }
  function caption(d,start){
    return {...clip('caption','Caption',start,Math.min(d.frames-start,2*d.fps)),text:'Your caption',size:Math.max(8,Math.round(d.height/10)),
      font:fonts[0],bold:true,ink:'#ffffff',fill:'#111421',plate:70,border:'#090912',stroke:1,y:Math.round(d.height*.32),motion:'Fade'};
  }
  function graph(d,source,start){
    E.validate(source);
    const snapshot=E.split(P.pack(source).doc,v=>P.base64(E.bytes(v)));
    const length=Math.ceil((source.frames||24)*d.fps/(source.fps||12));
    return {...clip('graph',source.title,start,length),graph:JSON.stringify(snapshot),
      repeat:source.loop!==false,scale:Math.max(1,Math.round(100*Math.min(d.width/source.width,d.height/source.height)))};
  }
  function geometry(mod){
    const m=mod.meta,act=!!mod.act;
    if(!act)return {w:m.size[0],h:m.size[1],ox:m.origin[0],oy:m.origin[1],ticks:Math.ceil(m.duration*30)};
    const b=core.actBounds(mod),timing=core.actTiming(mod);
    const secs=m.duration+timing.windup+timing.recovery+timing.hits.reduce((s,t)=>s+Math.ceil(t.freeze*30)/30,0);
    return {w:b.x1-b.x0,h:b.y1-b.y0,ox:-b.x0,oy:-b.y0,ticks:Math.ceil(secs*30)};
  }
  const layouts=new Map();
  function layout(id){
    if(!layouts.has(id))layouts.set(id,geometry(fx[id]));
    return layouts.get(id);
  }
  function effect(id,fps=30,start=0){
    if(!Object.hasOwn(fx,id))throw Error('Unknown PixelFX effect');
    const mod=fx[id],m=mod.meta,g=layout(id);
    return {...clip('fx',m.name,start,Math.ceil(g.ticks*fps/30)),id,options:{},edits:{},actor:!!mod.act,target:true,
      flip:false,shake:true,light:100,backdrop:'none',repeat:!!m.loop};
  }
  function rig(id){
    const c=effect(id),g=layout(id),d=base('rig',c.name,g.w,g.h,c.length,30);
    d.transparent=true;c.backdrop=fx[id].meta.bg||'dark';d.tracks.push(c);return d;
  }
  function valid(condition){if(!condition)throw Error('Invalid stage data');}
  function range(v,min,max){valid(Number.isInteger(v)&&v>=min&&v<=max);}
  const text=(v,n)=>valid(typeof v==='string'&&v.length<=n);
  const colors=(...values)=>valid(values.every(x=>typeof x==='string'&&color.test(x)));
  function numbers(options){
    const result={};
    for(const [k,v] of Object.entries(options)){
      if(typeof v==='number')result[k]=k==='seed'?[0,99999,1]:
        [Number.isInteger(v)?Math.max(1,Math.floor(v*.5)):Math.max(.01,+(.5*v).toFixed(2)),Math.ceil(v*1.75),Number.isInteger(v)?1:.01];
    }
    return result;
  }
  function validateFx(c){
    valid(Object.hasOwn(fx,c.id));
    const mod=fx[c.id],opts=mod.meta.options||{},limits=numbers(opts);
    valid([...core.BACKDROPS,'none'].includes(c.backdrop));
    range(c.light,0,300);
    for(const k of ['flip','target','actor','shake'])valid(typeof c[k]==='boolean');
    for(const [key,v] of Object.entries(c.options)){
      valid(Object.hasOwn(opts,key));
      const original=opts[key];
      if(Object.hasOwn(limits,key)){
        const [lo,hi,step]=limits[key];
        valid(typeof v==='number'&&v>=lo&&v<=hi&&(step!==1||Number.isInteger(v)));
      }else if(Array.isArray(original)&&typeof original[0]==='number'){
        valid(Array.isArray(v)&&v.length===2);v.forEach((x,i)=>range(x,0,mod.meta.size[i]));
      }else if(Array.isArray(original)){
        valid(Array.isArray(v)&&v.length>=2&&v.length<=24);colors(...v);
      }else if(typeof original==='string'){
        if(original.startsWith('#'))colors(v);else text(v,40);
      }else valid(typeof original==='boolean'&&typeof v==='boolean');
    }
    for(const [key,patch] of Object.entries(c.edits)){
      valid(/^\d+$/.test(key)&&mod.act?.poses?.[key]);
      for(const [p,value] of Object.entries(patch)){
        valid(Object.hasOwn(poseRanges,p));range(value,...poseRanges[p]);
      }
    }
  }
  // Points live in source pixel coordinates. Attachments inherit the position
  // of a transformed point. Their own offsets and rotation remain independent.
  const sockets={'Near hand':'handN','Far hand':'handF','Near ankle':'ankleN','Far ankle':'ankleF',
    Head:'head',Chest:'chest',Pelvis:'pelvis'};
  function pointNames(c,doc){
    if(c.kind==='caption')return ['Center'];
    if(c.kind==='fx')return ['Center','Origin',...(fx[c.id].act?Object.keys(sockets):[])];
    return ['Center',...(doc||JSON.parse(c.graph)).points?.map(p=>p.name)||[]];
  }
  function point(c,name,state){
    const {width:w,height:h}=state.ctx.canvas,center=[Math.round(w/2),Math.round(h/2)];
    if(!name||name==='Center')return center;
    if(name==='Custom')return [c.flip?w-c.pivotX:c.pivotX,c.pivotY];
    if(c.kind==='graph'){
      const p=state.doc.points.find(p=>p.name===name);
      return [c.flip?w-p.x:p.x,p.y];
    }
    const {ox,oy,pose}=state.image;
    if(name==='Origin'||!pose)return [ox,oy];
    const [x,y]=core.skeleton(pose).joints[sockets[name]];
    return [ox+(c.flip?-1:1)*(x+(pose.x||0)),oy+y+(pose.y||0)];
  }
  function world(placement,name){
    const {c,state,px,py,x,y,time}=placement,[sx,sy]=point(c,name,state),[dx,dy]=state.shift||[0,0];
    const a=c.rotation*Math.PI/180,co=Math.cos(a),si=Math.sin(a);
    const u=(sx+dx-px)*time.scale,v=(sy+dy-py)*time.scale;
    return [x+u*co-v*si,y+u*si+v*co];
  }
  function placements(d,frame,fetchLayer,target){
    const result=new Map(),pending=new Set();
    function resolve(c){
      if(result.has(c))return result.get(c);
      if(pending.has(c))throw Error('Circular layer attachment');
      pending.add(c);
      const time=timing(c,d,frame);
      let pos=null;
      if(time){
        const parent=c.parent===undefined?null:resolve(d.tracks[c.parent]);
        if(c.parent===undefined||parent){
          let {x,y}=time;
          if(parent){
            const target=world(parent,c.socket);
            x+=Math.round(target[0])-Math.round(d.width/2);
            y+=Math.round(target[1])-Math.round(d.height/2);
          }
          const state=fetchLayer(c,time),[px,py]=point(c,c.pivot,state);
          pos={c,state,time,px,py,x,y};
        }
      }
      pending.delete(c);result.set(c,pos);return pos;
    }
    if(target)resolve(target);else d.tracks.forEach(resolve);
    return result;
  }
  function canAttach(d,c,parent){
    for(let i=parent;i!==undefined;i=d.tracks[i].parent){
      if(d.tracks[i]===c)return false;
    }
    return true;
  }
  function moveLayer(d,from,to){
    const old=d.tracks.slice(),[moved]=d.tracks.splice(from,1);
    if(to!==undefined)d.tracks.splice(to,0,moved);
    for(const c of d.tracks)if(c.parent!==undefined){
      const i=d.tracks.indexOf(old[c.parent]);
      if(i<0){delete c.parent;delete c.socket;}else c.parent=i;
    }
  }
  function validate(d){
    valid(d.format===format&&['show','rig'].includes(d.kind));text(d.title,60);
    range(d.width,1,E.limits.edge);range(d.height,1,E.limits.edge);range(d.frames,1,maxFrames);range(d.fps,1,60);
    colors(d.bg);valid(shaders.includes(d.shader));range(d.strength,0,100);
    valid(Array.isArray(d.tracks)&&d.tracks.length<=40);
    if(d.kind==='rig')valid(d.tracks.length===1&&d.tracks[0].kind==='fx');
    const names=[];
    let size=0;
    for(const c of d.tracks){
      text(c.name,80);range(c.start,0,maxFrames-1);range(c.length,1,maxFrames);range(c.offset,0,maxFrames);
      range(c.x,-2048,2048);range(c.y,-2048,2048);range(c.scale,1,102400);range(c.speed,10,400);
      range(c.rotation,-360,360);range(c.opacity,0,100);range(c.fade,0,600);
      valid(motions.includes(c.motion)&&blends.includes(c.blend)&&shaders.includes(c.shader));range(c.strength,0,100);
      let graphDoc;
      if(c.kind==='fx')validateFx(c);
      else if(c.kind==='graph'){
        text(c.graph,34000000);size+=c.graph.length;valid(size<=34000000);graphDoc=E.validate(JSON.parse(c.graph));
      }else if(c.kind==='caption'){
        text(c.text,600);range(c.size,4,180);colors(c.ink,c.fill,c.border);range(c.stroke,0,12);range(c.plate,0,100);valid(fonts.includes(c.font));
      }else valid(false);
      const points=pointNames(c,graphDoc);names.push(points);
      paths.validate(c,points);
      if(c.kind==='graph'&&c.flip!==undefined)valid(typeof c.flip==='boolean');
      if(c.pivot==='Custom'){
        valid(c.kind!=='caption');range(c.pivotX,-2048,2048);range(c.pivotY,-2048,2048);
      }else if(c.pivot!==undefined)valid(points.includes(c.pivot));
      if(c.parent!==undefined)range(c.parent,0,d.tracks.length-1);
      else valid(c.socket===undefined);
    }
    for(const c of d.tracks)if(c.parent!==undefined){
      valid(names[c.parent].includes(c.socket));
      const seen=new Set([c]);
      for(let target=d.tracks[c.parent];target;target=d.tracks[target.parent]){
        if(seen.has(target))throw Error('Circular layer attachment');
        seen.add(target);
      }
    }
    return d;
  }
  function timing(c,d,frame){
    const elapsed=frame-c.start;
    if(c.hidden||elapsed<0||elapsed>=c.length||c.kind==='caption'&&!d.captions)return null;
    const t=elapsed/Math.max(1,c.length-1),enter=Math.min(1,(elapsed+1)/Math.max(1,c.fade));
    let alpha=c.opacity/100,x=c.x,y=c.y,scale=c.scale/100;
    if(c.motion==='Fade')alpha*=Math.min(enter,(c.length-elapsed)/Math.max(1,c.fade));
    if(c.motion==='Rise')y+=(1-enter)**2*d.height*.35;
    if(c.motion==='Slide left')x+=(1-enter)**2*d.width;
    if(c.motion==='Pop')scale*=1-(1-enter)**3;
    if(c.motion==='Zoom')scale*=1+t*.3;
    if(c.motion==='Drift')x+=(t-.5)*d.width*.4;
    const sample=pathAt(c,d,frame);
    if(sample){x+=sample.x-d.width/2;y+=sample.y-d.height/2;}
    return {alpha,x:Math.round(x+d.width/2),y:Math.round(y+d.height/2),scale,t,seconds:elapsed*c.speed/100/d.fps};
  }
  function sourceFrame(c,t,fps,frames){
    const f=c.offset+Math.floor(t.seconds*fps+1e-8);
    return c.repeat?f%frames:Math.min(frames-1,f);
  }
  function fxPlayer(c){
    const raw=fx[c.id],g=layout(c.id),{w,h,ox,oy}=g;
    let mod=raw;
    if(raw.act&&Object.keys(c.edits).length){
      const keys=raw.act.poses.map(([t,p,...rest],i)=>{
        const delta={...c.edits[i]};
        if(delta.yaw!==undefined)delta.yaw*=Math.PI/180;
        return [t,{...p,...delta},...rest];
      });
      mod={...raw,act:{...raw.act,poses:keys}};
    }
    const options={...c.options,x:c.flip?w-ox:ox,y:oy,flip:c.flip,light:c.light/100};
    const frame=core.createFrame(w,h),pixels=new Uint8ClampedArray(w*h*4);
    const bg=c.backdrop==='none'?null:core.backdrop(c.backdrop,w,h,oy);
    let instance,tick=-1;
    return {read(n){
      if(tick<0||n<tick){
        instance=(mod.act?core.createAct:core.createFx)(mod,options);tick=0;
      }
      while(tick<n){instance.update(1/30);tick++;}
      core.clearFrame(frame);
      instance.draw(frame,mod.act?{body:c.actor,target:c.target}:undefined);
      core.composite(frame,pixels,bg);
      return {pixels,width:w,height:h,shift:c.shake&&mod.act?instance.shake:[0,0],pose:instance.pose,ox:options.x,oy};
    }};
  }
  // Historical queries use geometry only. Do not seek the visible player,
  // retain its pixel buffers or recursively render a graph to find a pivot.
  function history(d){
    const layers=new Map();
    function geometry(c,t){
      let info=layers.get(c);
      if(!info){
        if(c.kind==='fx'){
          const g=layout(c.id);
          info={ctx:{canvas:{width:g.w,height:g.h}},poses:new Map(),g};
        }else if(c.kind==='graph'){
          const {width,height,points}=JSON.parse(c.graph);
          info={ctx:{canvas:{width,height}},doc:{points}};
        }else info={ctx:{canvas:{width:0,height:0}}};
        layers.set(c,info);
      }
      if(!info.g)return info;
      const {w,ox,oy,ticks}=info.g;
      if(!fx[c.id].act)return {ctx:info.ctx,image:{ox:c.flip?w-ox:ox,oy}};
      const n=sourceFrame(c,t,30,ticks);
      if(!info.poses.has(n)){
        info.player??=fxPlayer(c);
        const {pose,ox,oy,shift}=info.player.read(n);
        info.poses.set(n,{ctx:info.ctx,shift,image:{pose,ox,oy}});
      }
      return info.poses.get(n);
    }
    const where=(c,f)=>placements(d,f,geometry,c).get(c);
    function trace(c,frame,point,ms){
      const out=[];
      // Sample in chronological order to share the character's tick clock.
      const first=Math.max(c.start,frame-Math.ceil(ms*d.fps/1000));
      for(let f=first;f<=frame;f++){
        const pos=where(c,f);
        if(!pos){out.length=0;continue;}
        const [x,y]=point==='Pivot'?[pos.x,pos.y]:world(pos,point);
        let p=1;
        for(let layer=c;layer;layer=d.tracks[layer.parent]){
          if(layer.path){p=pathAt(layer,d,f).pressure;break;}
          if(layer.parent===undefined)break;
        }
        out.push({x,y,p,t:f*1000/d.fps});
      }
      // Preserve corners drawn between stage frames. Rig poses are sampled
      // at stage ticks, while an independent stroke has its own timestamps.
      if(c.path&&c.parent===undefined&&out.length>=2){
        const table=prepared.get(c.path),start=c.start*1000/d.fps,span=(c.length-1)*1000/d.fps;
        const extra=[];
        for(const v of table.pts){
          const u=c.path.mode==='Even speed'&&table.length?v.s/table.length:v.t/(table.ms||1);
          const t=start+(c.path.mode==='Recorded'?v.t:u*span);
          if(t<=out[0].t||t>=out.at(-1).t)continue;
          const pos=where(c,t*d.fps/1000);
          if(!pos)continue;
          const [x,y]=point==='Pivot'?[pos.x,pos.y]:world(pos,point);
          extra.push({t,x,y,p:v.p});
        }
        if(extra.length)return out.concat(extra).sort((a,b)=>a.t-b.t);
      }
      return out;
    }
    function births(c,frame,doc){
      const now=where(c,frame),angle=c.rotation*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle);
      const factor=c.flip?-1:1,fps=doc.fps||12;
      const clock=(frame-c.start)*c.speed/100*fps/d.fps;
      const shown=Math.floor(clock+1e-8);
      const tick=c.repeat?shown:Math.min(shown,Math.max(0,(doc.frames||24)-1-c.offset));
      const cache=new Map();
      function at(f){
        if(!cache.has(f))cache.set(f,where(c,f)||now);
        return cache.get(f);
      }
      function anchor(pos,x,y){
        const u=((c.flip?doc.width-x:x)-pos.px)*pos.time.scale,v=(y-pos.py)*pos.time.scale;
        return [pos.x+co*u-si*v,pos.y+si*u+co*v];
      }
      return {frame,offset(age,x,y){
        const start=Math.max(0,tick/fps-age)*100/c.speed*d.fps+c.start;
        const f=Math.floor(start),u=start-f;
        const a=anchor(at(f),x,y),b=anchor(at(Math.min(frame,f+1)),x,y),here=anchor(now,x,y);
        const dx=a[0]+(b[0]-a[0])*u-here[0],dy=a[1]+(b[1]-a[1])*u-here[1];
        return [factor*(co*dx+si*dy)/now.time.scale,(-si*dx+co*dy)/now.time.scale];
      }};
    }
    return {where,trace,births};
  }
  function vtt(d){
    const time=f=>new Date(Math.round(f*1000/d.fps)).toISOString().slice(11,23);
    return 'WEBVTT\n\n'+d.tracks.filter(c=>c.kind==='caption'&&!c.hidden&&c.start<d.frames&&c.text.trim()).sort((a,b)=>a.start-b.start)
      .map(c=>time(c.start)+' --> '+time(Math.min(d.frames,c.start+c.length))+'\n'+
        c.text.trim().replace(/\r/g,'').replace(/\n\s*\n/g,'\n').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'\n\n').join('');
  }
  return {history,paths,pathAt,pointNames,point,world,placements,moveLayer,canAttach,ready,format,show,caption,graph,rig,effect,validate,numbers,fxPlayer,layout,timing,sourceFrame,vtt,poses,poseRanges,blends,fonts,motions,shaders,maxFrames};
})();
if(typeof module!=='undefined')module.exports=Stage;
