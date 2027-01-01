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
    const snapshot=E.split(source,v=>P.base64(E.bytes(v)));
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
  const depths={backdrop:-50,ground:-40,back:-20,target:-15,actor:0,front:20};
  const limbs={nearArm:10,farArm:-10,nearLeg:10,farLeg:-10};
  function zAt(c,frame){
    const keys=c.zKeys,at=frame-c.start;
    if(!keys?.length)return c.z??0;
    const i=keys.findIndex(k=>k.frame>=at);
    if(i<0)return keys.at(-1).z;
    if(!i)return keys[0].z;
    const a=keys[i-1],b=keys[i];
    return a.z+(b.z-a.z)*(at-a.frame)/(b.frame-a.frame);
  }
  function keyDepth(c,frame,z){
    const local=frame-c.start;
    if(local<0||local>=c.length)return false;
    const keys=(c.zKeys||[]).filter(k=>k.frame!==local);
    if(z!==undefined)keys.push({frame:local,z});
    if(keys.length>120)return false;
    if(keys.length)c.zKeys=keys.sort((a,b)=>a.frame-b.frame);
    else{c.z=Math.round(zAt(c,frame));delete c.zKeys;}
    return true;
  }
  const cueOf=c=>fx[c.id].create?.cues?.[c.cue];
  function spec(c){
    const cue=cueOf(c);
    if(!cue)return fx[c.id].meta;
    const options={...cue.fx.meta.options};
    for(const key in options)if(Object.hasOwn(cue,key))options[key]=cue[key];
    if('seed' in options)options.seed=(fx[c.id].meta.options?.seed??1)+c.cue;
    return {...cue.fx.meta,options};
  }
  // Let the real hit-stop and substep clocks decide which ticks contain a
  // cue. Inert children have the same lifetimes without running simulations.
  const cueCache=new Map();
  function spans(id){
    if(cueCache.has(id))return cueCache.get(id);
    const mod=fx[id],cues=mod.create.cues,spans=cues.map(()=>[]);
    const dummy=core.chain(cues.map(c=>({...c,fx:{meta:c.fx.meta,draw(){}}})));
    let clock;
    const player=core.createAct({...mod,create:o=>(clock=dummy(o))});
    for(let n=0;n<layout(id).ticks;n++){
      if(n)player.update(1/30);
      spans.forEach((s,i)=>{if(clock.active(i)){s[0]??=n;s[1]=n+1;}});
    }
    cueCache.set(id,spans);return spans;
  }
  // Store catalogue IDs and cue numbers only. No executable motion functions
  // are copied into a project. Existing monolithic rig clips stay readable.
  function layersFor(id,fps=30,start=0,scene=false,source){
    const mod=fx[id],root=effect(id,fps,start),out=[];
    if(source){
      for(const k of ['flip','shake','light','scale','rotation','opacity','x','y','speed','offset','repeat','blend','motion','fade','shader','strength'])root[k]=source[k];
      root.length=source.length;
    }
    const make=(role,name,extras={})=>({...root,role,name,z:depths[role],actor:role==='actor',target:role==='target',
      options:{},edits:{},...extras});
    const seed=source?.options.seed;
    if(scene){
      const bg=source?.backdrop??mod.meta.bg??'dark';
      if(bg!=='none')out.push(make('backdrop','Background',{backdrop:bg==='ground'?'dark':bg}));
      if(bg==='ground')out.push(make('ground','Ground'));
      if(mod.act){
        if(source?.target!==false)core.actTiming(mod).targets.forEach((_,i)=>out.push(make('target','Dummy '+(i+1),{dummy:i,options:seed===undefined?{}:{seed}})));
        if(source?.actor!==false)out.push(make('actor','Character',{...(mod.act.onBody?{reaction:true}:{}),limbs:{...limbs},edits:structuredClone(source?.edits||{}),options:structuredClone(source?.options||{})}));
      }
    }
    const catalogue=typeof module==='undefined'?FxIndex:require('./fx-index');
    const cues=mod.create?.cues;
    for(let i=0;i<(cues?.length||1);i++){
      const child=cues?.[i]?.fx||mod;
      const childId=cues?Object.keys(fx).find(k=>fx[k].meta===child.meta):id;
      const back=catalogue.records[childId].back,extra={options:structuredClone(source?.options||{})};
      if(scene&&mod.act?.onBody&&source?.actor!==false)Object.assign(extra,{reaction:true,edits:structuredClone(source?.edits||{})});
      if(cues){
        const [from,to]=spans(id)[i];
        const rate=30*root.speed/100/fps;
        const first=Math.max(0,Math.ceil((from-root.offset)/rate-1e-8));
        const last=Math.min(root.length,Math.ceil((to-root.offset)/rate-1e-8));
        if(from===undefined||last<=first)continue;
        const f=first*rate+root.offset,offset=Math.floor(f);
        Object.assign(extra,{cue:i,start:start+first,length:last-first,offset,phase:f-offset,repeat:false,
          options:seed!==undefined&&child.meta.options?.seed!==undefined?{seed:Math.min(99999,seed+i)}:{}});
      }
      const title=(cues?(i+1)+' · ':'')+child.meta.name;
      if(back)out.push(make('back',title+' · Rear',structuredClone(extra)));
      out.push(make('front',title+(back?' · Front':''),extra));
    }
    return out.sort((a,b)=>a.z-b.z);
  }
  function template(id,source){
    const d=source?structuredClone(source):rig(id);
    d.kind='show';d.tracks=layersFor(id,d.fps,0,true,source?.tracks[0]);
    return validate(d);
  }
  function validateDepth(c){
    if(c.z!==undefined)range(c.z,-200,200);
    if(c.zKeys!==undefined){
      valid(Array.isArray(c.zKeys)&&c.zKeys.length>0&&c.zKeys.length<=120);
      let last=-1;
      for(const k of c.zKeys){range(k.frame,last+1,maxFrames-1);range(k.z,-200,200);last=k.frame;}
    }
    if(c.limbs!==undefined){
      valid(c.role==='actor');
      for(const k in limbs)range(c.limbs[k],-100,100);
    }
    if(c.kind!=='fx')valid(c.role===undefined&&(c.phase===undefined||c.kind==='graph'&&typeof c.fxParent==='string'));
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
    const mod=fx[c.id];
    if(c.role!==undefined){
      valid(Object.hasOwn(depths,c.role)&&c.actor===(c.role==='actor')&&c.target===(c.role==='target'));
      if(c.role==='actor'||c.role==='target')valid(mod.act);
      if(c.role!=='backdrop')valid(c.backdrop==='none');
    }
    if(c.reaction!==undefined)valid(mod.act?.onBody&&['actor','back','front'].includes(c.role)&&typeof c.reaction==='boolean');
    if(c.role==='target')range(c.dummy,0,core.actTiming(mod).targets.length-1);
    if(c.cue!==undefined){
      valid(['front','back'].includes(c.role));
      range(c.cue,0,(mod.create?.cues?.length||0)-1);
      valid(Number.isFinite(c.phase)&&c.phase>=0&&c.phase<1);
    }else valid(c.phase===undefined);
    const meta=spec(c),opts=meta.options||{},limits=numbers(opts);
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
        valid(Array.isArray(v)&&v.length===2);v.forEach((x,i)=>range(x,0,meta.size[i]));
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
    if(c.kind==='fx')return ['Center','Origin',...(c.role==='target'?['Bullseye','Base']:c.cue!==undefined?['Cue']:[]),...(fx[c.id].act&&(!c.role||c.actor)?Object.keys(sockets):[])];
    return ['Center',...(doc||JSON.parse(c.graph)).points?.map(p=>p.name)||[]];
  }
  function point(c,name,state){
    const {width:w,height:h}=state.ctx.canvas,center=[Math.round(w/2),Math.round(h/2)];
    if(!name||name==='Center')return center;
    if(name==='Custom')return [c.flip?w-c.pivotX:c.pivotX,c.pivotY];
    if(c.kind==='graph'){
      const p=state.doc.points.find(p=>p.name===name);
      const dx=name==='Cue'?state.travelX||0:0;
      return [c.flip?w-p.x-dx:p.x+dx,p.y];
    }
    const {ox,oy,pose,aim,base,cue}=state.image;
    if(name==='Bullseye')return aim;
    if(name==='Base')return base;
    if(name==='Cue')return cue;
    if(name==='Origin'||!pose)return [ox,oy];
    const [x,y]=core.skeleton(pose).joints[sockets[name]];
    return [ox+(c.flip?-1:1)*(x+(pose.x||0)),oy+y+(pose.y||0)];
  }
  function moving(c){
    return !!(c.path||c.flight||c.parent!==undefined||['Rise','Slide left','Drift'].includes(c.motion));
  }
  function canFlow(c){
    return c.kind==='graph'||c.kind==='fx'&&!c.actor&&!c.target&&c.backdrop==='none'&&!['ground','backdrop'].includes(c.role);
  }
  // Auto-select only for a newly recorded or newly guided projectile with
  // an authored forward pivot. Older projects remain fixed until edited.
  function setFlow(c,mode){
    if(!canFlow(c))return;
    const m=c.kind==='fx'?spec(c):null,tags=m?.tags||[];
    if(!mode&&!c.flow&&c.kind==='graph'&&c.fxParent)mode=c.travelMode;
    if(!mode){
      if(c.flow||!tags.includes('directional')||!tags.includes('projectile')||m.origin[0]<.6*m.size[0])return;
      mode=tags.includes('arrow')||tags.includes('lance')?'Face travel':'Bend trail';
    }
    if(!paths.orientations.includes(mode)||c.world&&mode==='Bend trail')return;
    c.flow={...(c.flow||paths.flow(mode,tags.includes('rocket')?17:7)),mode};
    if(mode!=='Fixed'&&(!c.pivot||c.pivot==='Center')){
      const names=pointNames(c);
      c.pivot=names.includes('Cue')?'Cue':names.includes('Origin')?'Origin':'Center';
    }
  }
  function world(placement,name){
    const {c,state,px,py,x,y,time}=placement,[sx,sy]=point(c,name,state),[dx,dy]=state.shift||[0,0];
    if(placement.spine)return paths.warpedPoint(placement,sx,sy);
    const a=placement.angle??c.rotation*Math.PI/180,co=Math.cos(a),si=Math.sin(a);
    const u=(sx+dx-px)*time.scale,v=(sy+dy-py)*time.scale;
    return [x+u*co-v*si,y+u*si+v*co];
  }
  function placements(d,frame,fetchLayer,target,past,pivotOnly=false){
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
          let {x,y}=time,route;
          if(c.flight){
            const f=c.flight,seconds=(c.length-1)/d.fps;
            const anchor=(i,k,at)=>{
              const ref=d.tracks[i];
              const resolved=at===frame?resolve(ref):(past??=history(d)).fixed(ref,at);
              return resolved&&world(resolved,k);
            };
            const a=anchor(f.from,f.launch,c.start);
            const b=anchor(f.to,f.hit,f.track?frame:c.start+c.length-1);
            if(!a||!b){pending.delete(c);result.set(c,null);return null;}
            route=t=>flightPoint(a,b,t,seconds,f);
            const [u,v]=route(time.t);
            x+=Math.round(u)-Math.round(d.width/2);y+=Math.round(v)-Math.round(d.height/2);
          }
          if(parent){
            const target=world(parent,c.socket);
            x+=Math.round(target[0])-Math.round(d.width/2);
            y+=Math.round(target[1])-Math.round(d.height/2);
          }
          if(pivotOnly&&c===target)pos={x,y};
          else{
            let state=fetchLayer(c,time);
            if(c.cameraMoves&&!c.flight){
              const tick=sourceFrame(c,time,30,c.cameraMoves.length);
              state={...state,shift:c.cameraMoves[tick]};
            }
            if(c.kind==='graph'&&state.doc?.effectClock?.travel){
              const doc=state.doc,values=doc.variables[doc.effectClock.travel];
              const tick=sourceFrame(c,time,doc.fps,doc.frames);
              state={...state,travelX:values[tick%values.length]};
            }
            const [px,py]=point(c,c.pivot,state);
            pos={c,state,time,px,py,x,y,route};
            if(c.flow&&c.flow.mode!=='Fixed')(past??=history(d)).orient(pos,frame);
          }
        }
      }
      pending.delete(c);result.set(c,pos);return pos;
    }
    if(target)resolve(target);else d.tracks.forEach(resolve);
    return result;
  }
  // Endpoints are stage-space points. Positive gravity accelerates down,
  // compensating the initial velocity so both requested endpoints still hold.
  function flightPoint(a,b,t,seconds,f){
    const u=t*(1-t);
    return [a[0]+(b[0]-a[0])*t+4*u*f.bend,
      a[1]+(b[1]-a[1])*t-u*(4*f.arc+0.5*f.gravity*seconds*seconds)];
  }
  function dependencies(c){
    return c.flight?[c.flight.from,c.flight.to]:c.parent===undefined?[]:[c.parent];
  }
  function canAttach(d,c,parent){
    const seen=new Set(),stack=[parent];
    while(stack.length){
      const i=stack.pop();
      if(seen.has(i))continue;
      if(d.tracks[i]===c)return false;
      seen.add(i);stack.push(...dependencies(d.tracks[i]));
    }
    return true;
  }
  function moveLayer(d,from,to){
    const old=d.tracks.slice(),[moved]=d.tracks.splice(from,1);
    if(to!==undefined)d.tracks.splice(to,0,moved);
    for(const c of d.tracks)if(c.flight){
      const from=d.tracks.indexOf(old[c.flight.from]),to=d.tracks.indexOf(old[c.flight.to]);
      if(from<0||to<0)delete c.flight;
      else c.flight={...c.flight,from,to};
    }else if(c.parent!==undefined){
      const i=d.tracks.indexOf(old[c.parent]);
      if(i<0){delete c.parent;delete c.socket;}else c.parent=i;
    }
  }
  function validate(d){
    valid(d.format===format&&['show','rig'].includes(d.kind));text(d.title,60);
    range(d.width,1,E.limits.edge);range(d.height,1,E.limits.edge);range(d.frames,1,maxFrames);range(d.fps,1,60);
    colors(d.bg);valid(shaders.includes(d.shader));range(d.strength,0,100);
    valid(Array.isArray(d.tracks)&&d.tracks.length<=40);
    if(d.kind==='rig')valid(d.tracks.length===1&&!d.tracks[0].role&&d.tracks[0].kind==='fx');
    const names=[];
    let size=0;
    for(const c of d.tracks){
      validateDepth(c);text(c.name,80);range(c.start,0,maxFrames-1);range(c.length,1,maxFrames);range(c.offset,0,maxFrames);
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
      if(c.cameraMoves!==undefined){
        valid(c.kind==='graph'&&Array.isArray(c.cameraMoves)&&c.cameraMoves.length>0&&c.cameraMoves.length<=120);
        for(const xy of c.cameraMoves){
          valid(Array.isArray(xy)&&xy.length===2);for(const n of xy)range(n,-2048,2048);
        }
      }
      if(c.kind==='graph'&&c.phase!==undefined)valid(Number.isFinite(c.phase)&&c.phase>=0&&c.phase<1);
      if(c.kind==='graph'&&c.flip!==undefined)valid(typeof c.flip==='boolean');
      if(c.pivot==='Custom'){
        valid(c.kind!=='caption');range(c.pivotX,-2048,2048);range(c.pivotY,-2048,2048);
      }else if(c.pivot!==undefined)valid(points.includes(c.pivot));
      if(c.parent!==undefined)range(c.parent,0,d.tracks.length-1);
      else valid(c.socket===undefined);
    }
    for(const c of d.tracks){
      const f=c.flight;
      if(f!==undefined){
        valid(f&&c.parent===undefined&&c.path===undefined&&typeof f.track==='boolean');
        for(const i of [f.from,f.to])range(i,0,d.tracks.length-1);
        valid(names[f.from].includes(f.launch)&&names[f.to].includes(f.hit));
        range(f.arc,-2048,2048);range(f.bend,-2048,2048);range(f.gravity,-4000,4000);
      }
      if(c.parent!==undefined)valid(names[c.parent].includes(c.socket));
    }
    for(const c of d.tracks)for(const i of dependencies(c)){
      if(!canAttach(d,c,i))throw Error('Circular layer attachment');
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
    const f=c.offset+Math.floor(t.seconds*fps+(c.phase||0)+1e-8);
    return c.repeat?f%frames:Math.min(frames-1,f);
  }
  // Derive timing only. Neither effect pixels nor executable cue functions
  // are stored. The child clock advances only while its parent is running.
  function cuePlan(c){
    const cue=cueOf(c),mod=fx[c.id];
    if(!cue||!mod.act||cue.flip||cue.light!==undefined||c.reaction||c.light!==100)return null;
    const id=Object.keys(fx).find(k=>fx[k].meta===cue.fx.meta);
    const moving=id==='projectiles/arrow'&&c.id==='moves/arrow-shot'||
      id==='projectiles/bullet-tracer'&&c.id==='moves/pistol-shots';
    const muzzle=id==='projectiles/muzzle-pistol'&&c.id==='moves/pistol-shots'||
      id==='projectiles/muzzle-shotgun'&&c.id==='moves/rocket-launcher';
    if((!moving&&!muzzle&&id!=='impacts/hit-spark')||c.role!=='front'||!Number.isInteger(cue.y??0))return null;
    if(!moving&&!Number.isInteger(cue.x??0))return null;
    const g=layout(c.id);
    // Long moves can still contain short cues. Keep the entire active
    // window, including pauses, and rebase the clip's source offset.
    const [first,last]=g.ticks>120?spans(c.id)[c.cue]:[0,g.ticks];
    if(first===undefined||last-first>120||c.offset<first||c.offset>=last||first&&c.repeat)return null;
    let ticks=0,clock;
    const inert={meta:cue.fx.meta,create:()=>({update(){ticks++;}})};
    const make=core.chain([{...cue,fx:inert}]);
    const parent=core.createAct({...mod,create:o=>clock=make(o)},{flip:c.flip,seed:c.options.seed});
    const track=[],moves=[],travel=moving?[]:null,duration=Math.round(cue.fx.meta.duration*120);
    for(let frame=0;frame<last;frame++){
      if(frame)parent.update(1/30);
      if(frame<first)continue;
      track.push(clock.active(0)?Math.min(ticks,duration):duration);
      moves.push(parent.shake);
      if(travel)travel.push(clock.position(0)[0]);
    }
    const options={...spec(c).options,...c.options};
    return {id,options,g:{...g,ticks:last-first},first,x:moving?0:cue.x??0,y:cue.y??0,track,moves,duration,travel};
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
    const role=c.role,frame=core.createFrame(w,h),pixels=new Uint8ClampedArray(w*h*4);
    const bg=c.backdrop==='none'?null:core.backdrop(c.backdrop,w,h,oy);
    if(role==='ground'||role==='backdrop'){
      if(role==='ground'){
        frame.color.set(core.backdrop('ground',w,h,oy));
        frame.color.fill(0,0,Math.min(h,Math.max(0,oy))*w);
      }
      core.composite(frame,pixels,bg);
      return {read:()=>({pixels,width:w,height:h,shift:[0,0],ox:options.x,oy})};
    }
    let chain;
    if(role==='actor'&&!c.reaction||role==='target'){
      mod={...mod,act:{...mod.act,onBody:false},create:()=>({draw(){}})};
    }else if(c.cue!==undefined){
      const cue=cueOf(c);
      // Preserve the parent seed sequence and the child's moving origin.
      const create=core.chain([{...cue,...c.options,fx:cue.fx,light:c.light/100}]);
      mod={...mod,create:o=>chain=create({...o,seed:c.options.seed??(raw.meta.options?.seed??1)+c.cue})};
    }
    let instance,tick=-1;
    return {read(n){
      if(tick<0||n<tick){
        instance=(mod.act?core.createAct:core.createFx)(mod,options);tick=0;
      }
      while(tick<n){instance.update(1/30);tick++;}
      core.clearFrame(frame);
      if(c.reaction)instance.draw(frame,{body:true,target:false,pass:role});
      else if(role==='front'||role==='back'){
        if(!mod.act)instance.draw(frame,role);
        else if(instance.t>=0)instance.fx.draw(frame,role);
      }else if(role==='target'){
        const dummy=instance.targets[c.dummy];
        dummy.draw(frame.color,w,h,options.x,oy,c.flip);
        dummy.drawStraw(frame.color,w,h,options.x,oy,c.flip);
      }else instance.draw(frame,mod.act?{body:c.actor,target:c.target}:undefined);
      let data=pixels;
      if(role&&role!=='actor'&&frame.light.some(v=>v&0xffffff)){
        // Native PixelFX color and additive light are packed RGBA on Android.
        const bytes=a=>new Uint8ClampedArray(a.buffer);
        data=E.lighting.pack(bytes(frame.color),bytes(frame.light),pixels);
      }else core.composite(frame,pixels,bg);
      const sign=c.flip?-1:1,extras={};
      if(chain){
        const [x,y]=chain.position(0);
        extras.cue=[options.x+sign*x,oy+y];
      }
      if(role==='target'){
        const g=instance.targets[c.dummy],jitter=g.shiver>0?(Math.floor(g.clock*30)&1?1:-1):0;
        const base=options.x+sign*g.x-(c.flip?2:0);
        extras.base=[base,oy];
        extras.aim=[base+sign*(Math.round(25*Math.tan(g.theta)*0.8)+jitter),oy-26];
      }
      return {...extras,pixels:data,width:w,height:h,shift:!c.flight&&c.shake&&mod.act?instance.shake:[0,0],pose:instance.pose,ox:options.x,oy};
    }};
  }
  // Partition the visible raster, including the matching outline pixels.
  // Do not generate outlines along the new internal seams.
  function bodyPlanes(c,image){
    const {width:w,height:h,pose,ox,oy}=image,r=core.posed(pose),groups=new Map();
    const x=ox+(c.flip?-1:1)*Math.round(pose.x??0),y=oy+Math.round(pose.y??0);
    const {nearArm,farArm,nearLeg,farLeg}=c.limbs||limbs;
    for(let i=0;i<r.n;i++){
      const k=r.part[i];
      const z=k<7?0:k<=10?nearArm:k<=14?farArm:k<=18?nearLeg:k<=22?farLeg:0;
      if(!z)continue;
      const u=x+(c.flip?-1-r.xs[i]:r.xs[i]),v=y+r.ys[i];
      if(u<0||u>=w||v<0||v>=h)continue;
      if(!groups.has(z))groups.set(z,{z,x:u,y:v,right:u,bottom:v,indices:[]});
      const g=groups.get(z);
      g.x=Math.min(g.x,u);g.right=Math.max(g.right,u);g.y=Math.min(g.y,v);g.bottom=Math.max(g.bottom,v);
      g.indices.push(v*w+u);
    }
    return [...groups.values()];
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
          const {width,height,points,effectClock,variables,fps,frames}=JSON.parse(c.graph);
          info={ctx:{canvas:{width,height}},doc:{points,effectClock,variables,fps,frames}};
        }else info={ctx:{canvas:{width:0,height:0}}};
        layers.set(c,info);
      }
      if(!info.g)return info;
      const {w,ox,oy,ticks}=info.g;
      if(!fx[c.id].act&&c.cue===undefined)return {ctx:info.ctx,image:{ox:c.flip?w-ox:ox,oy}};
      const n=sourceFrame(c,t,30,ticks);
      if(!info.poses.has(n)){
        info.player??=fxPlayer(c);
        const {pose,ox,oy,shift,aim,base,cue}=info.player.read(n);
        info.poses.set(n,{ctx:info.ctx,shift,image:{pose,ox,oy,aim,base,cue}});
      }
      return info.poses.get(n);
    }
    const anchors=new Map();
    function fixed(c,f){
      if(!anchors.has(c))anchors.set(c,new Map());
      const values=anchors.get(c);
      if(!values.has(f))values.set(f,where(c,f));
      return values.get(f);
    }
    // Geometry-only history never seeks the visible effect or caches its
    // rendered pixels. A tracked target is sampled at each historical tick.
    const pivots=new Map();
    function pivotAt(c,f){
      if(!pivots.has(c))pivots.set(c,new Map());
      const cache=pivots.get(c);
      if(!cache.has(f)){
        if(cache.size>=256)cache.delete(cache.keys().next().value);
        const pos=placements(d,f,geometry,c,api,true).get(c);
        cache.set(f,pos&&{x:pos.x,y:pos.y,p:1,t:f*1000/d.fps});
      }
      return cache.get(f);
    }
    function orient(pos,frame){
      const {c,time,route}=pos,{flow}=c;
      if(!moving(c))return;
      const span=(c.length-1)*1000/d.fps,elapsed=(frame-c.start)*1000/d.fps;
      let pts=[],angle=0;
      if(c.path&&c.parent===undefined&&['Still','Zoom','Fade','Pop'].includes(c.motion)){
        const table=prepared.get(c.path);
        const clock=paths.live.get(c.path)===frame?table.ms:elapsed;
        pts=paths.recorded(c.path,table,clock,span);
        angle=pathAt(c,d,frame).direction*Math.PI/180;
      }else if(route&&!c.flight.track&&['Still','Zoom','Fade','Pop'].includes(c.motion)){
        const at=t=>route(span?t/span:0);
        const a=at(elapsed),b=at(elapsed+1);
        angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
        // Substeps keep a low-FPS parabola smooth, including the first turn.
        const start=Math.max(0,elapsed-flow.life);
        const steps=Math.ceil((elapsed-start)*.12);
        for(let i=0;i<=steps;i++){
          const t=i===steps?elapsed:start+i*(elapsed-start)/steps,[x,y]=at(t);
          pts.push({x,y,p:1,t});
        }
      }else{
        const first=Math.max(c.start,frame-Math.ceil(flow.life*d.fps/1000)-1);
        for(let f=first;f<frame;f++){
          const p=pivotAt(c,f);
          if(p)pts.push(p);else pts.length=0;
        }
        pts.push({x:pos.x,y:pos.y,p:1,t:frame*1000/d.fps});
        if(pts.length===1){
          const next=frame+1<c.start+c.length&&pivotAt(c,frame+1);
          if(next)angle=Math.atan2(next.y-pos.y,next.x-pos.x);
        }
      }
      const r=paths.spine(pts,flow,time.scale,angle);
      pos.angle=r.angle+c.rotation*Math.PI/180+(c.flip?Math.PI:0);
      if(flow.mode==='Bend trail')pos.spine=r;
    }
    const where=(c,f)=>placements(d,f,geometry,c,api).get(c);
    function trace(c,frame,point,ms){
      const out=[];
      if(c.path&&point==='Pivot'&&paths.live.get(c.path)===frame){
        const pos=where(c,frame);
        if(!pos)return out;
        const table=prepared.get(c.path),end=table.pts.at(-1);
        const samples=paths.recorded(c.path,table,table.ms,table.ms);
        const now=frame*1000/d.fps;
        return samples.map(v=>({x:v.x+pos.x-end.x,y:v.y+pos.y-end.y,p:v.p,t:v.t+now-table.ms}));
      }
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
      const now=where(c,frame),angle=now.angle??c.rotation*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle);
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
        const a=pos.angle??angle;
        return [pos.x+Math.cos(a)*u-Math.sin(a)*v,pos.y+Math.sin(a)*u+Math.cos(a)*v];
      }
      return {frame,offset(age,x,y){
        const start=Math.max(0,tick/fps-age)*100/c.speed*d.fps+c.start;
        const f=Math.floor(start),u=start-f;
        const a=anchor(at(f),x,y),b=anchor(at(Math.min(frame,f+1)),x,y),here=anchor(now,x,y);
        const dx=a[0]+(b[0]-a[0])*u-here[0],dy=a[1]+(b[1]-a[1])*u-here[1];
        return [factor*(co*dx+si*dy)/now.time.scale,(-si*dx+co*dy)/now.time.scale];
      }};
    }
    const api={where,trace,births,fixed,orient};
    return api;
  }
  function vtt(d){
    const time=f=>new Date(Math.round(f*1000/d.fps)).toISOString().slice(11,23);
    return 'WEBVTT\n\n'+d.tracks.filter(c=>c.kind==='caption'&&!c.hidden&&c.start<d.frames&&c.text.trim()).sort((a,b)=>a.start-b.start)
      .map(c=>time(c.start)+' --> '+time(Math.min(d.frames,c.start+c.length))+'\n'+
        c.text.trim().replace(/\r/g,'').replace(/\n\s*\n/g,'\n').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'\n\n').join('');
  }
  return {cuePlan,moving,canFlow,setFlow,flightPoint,bodyPlanes,layersFor,template,spec,zAt,keyDepth,limbs,history,paths,pathAt,pointNames,point,world,placements,moveLayer,canAttach,ready,format,show,caption,graph,rig,effect,validate,numbers,fxPlayer,layout,timing,sourceFrame,vtt,poses,poseRanges,blends,fonts,motions,shaders,maxFrames};
})();
if(typeof module!=='undefined')module.exports=Stage;
