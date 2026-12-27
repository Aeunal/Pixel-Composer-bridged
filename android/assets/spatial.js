'use strict';
// Keep editable geometry in the document. At render time a camera consumes
// mesh descriptors and texture IDs, never the flattened thumbnail of a mesh.
const Spatial=(()=>{
  const meshes=new Set(['plane3d','cylinder3d','box3d']);
  const object=t=>meshes.has(t)||t==='scene3d';
  const isStage=t=>object(t)||t==='camera3d'||t==='material3d';
  function validate(doc){
    const by=new Map(doc.nodes.map(n=>[n.id,n.type]));
    for(const n of doc.nodes){
      const t=n.type,inputs=n.inputs.map(i=>by.get(i));
      if(t==='smoke_add'&&inputs[0]!=='smoke_domain')throw Error('Connect a Smoke Domain');
      if(t==='smoke_density'&&n.renderParams?.linkedDomain&&inputs[0]!=='smoke_add')throw Error('Connect an emitter');
      if(t==='scene3d'&&(!inputs.length||inputs.length>32||inputs.some(s=>!object(s))))throw Error('Scene inputs require meshes or scenes');
      if(t==='camera3d'&&!object(inputs[0])&&inputs[0]!=='3d_particle')throw Error('Connect a scene, particle emitter or mesh to the camera');
      if(t==='3d_particle'&&n.renderParams?.mesh&&inputs[0]!=='box3d')throw Error('Particle mesh must be a 3D Cube');
      if((t==='material3d'||t==='plane3d'||t==='cylinder3d')&&inputs.some(object))throw Error('Connect a material or a rendered surface');
    }
  }
  function view(n){
    if(n?.type!=='camera3d')return {pitch:30,yaw:45,zoom:.7,focus:[0,0,0],distance:4,pass:'Color',cull:0};
    const p=n.p,r=n.renderParams||{},v=r.view||{};
    const read=(k,x)=>p[k]===r.initial?.[k]&&Number.isFinite(v[k])?v[k]:x;
    const camera={pitch:read('pitch',p.pitch/100),yaw:read('yaw',p.yaw/100),roll:p.roll,
      focus:['fx','fy','fz'].map((k,i)=>p[k]===r.initial?.[k]&&v.focus?v.focus[i]:p[k]/100),
      zoom:read('zoom',p.zoom/100),distance:read('distance',p.distance/100),
      cull:['None','CW','CCW'].indexOf(p.cull),alphaCut:p.cut/100,
      pass:p.pass,perspective:p.projection==='Perspective',fov:p.fov,clip:r.clip,flipNormalX:r.flipNormalX};
    if(r.placement===1&&r.eye?.length===3){
      const [x,y,z]=r.eye.map((k,i)=>k-camera.focus[i]);
      const distance=Math.hypot(x,y,z);
      if(distance>1e-8){
        camera.distance=distance;
        camera.yaw=Math.atan2(x,y)*180/Math.PI;
        camera.pitch=Math.atan2(z,Math.hypot(x,y))*180/Math.PI;
      }
    }else if(r.placement===0&&r.eye?.length===3&&r.orientation?.length===4){
      // d3d_camera uses local +X for forward and -Z for up.
      const q=r.orientation,l=Math.hypot(...q)||1;
      const [x,y,z,w]=q.map(v=>v/l);
      const forward=[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)];
      const down=[-2*(x*z+w*y),-2*(y*z-w*x),2*(x*x+y*y)-1];
      const right=[2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)];
      camera.basis=[right,down,forward];
      camera.focus=r.eye;camera.distance=0;
    }
    return camera;
  }
  function compile(list,targets){
    if(!list.some(n=>isStage(n.type)))return list;
    const by=new Map(list.map(n=>[n.id,n])),wanted=new Set(targets||by.keys()),prepared=new Map();
    function emit(n){
      if(prepared.has(n.id))return;
      const camera=n.type==='camera3d',subject=camera?by.get(n.inputs[0]):n;
      let item=n;
      if(subject?.type==='3d_particle'&&(camera||subject.renderParams?.mesh)){
        const cube=by.get(subject.inputs[0]),r=subject.renderParams||{};
        const cp=cube?.p,initial=r.meshSize,p={...subject.p};
        const changed=cp&&(!initial||cp.sx!==initial[0]||cp.sy!==initial[1]||cp.sz!==initial[2]);
        if(changed){p.size=cp.sx;p.stretch=cp.sz*100/(cp.sx||1);}
        const v=camera?view(n):r.view;
        const settings={...r,view:v,meshParams:cp,aspect:cp?.sy/(cp?.sx||1)||1,
          normals:camera?v.pass==='Normals':!!r.normals,depthPass:v?.pass==='Depth',
          alternate:!!n.renderParams?.alternate,lights:n.renderParams?.lights||r.lights};
        if(camera&&r.emitter){
          const initial=n.renderParams?.initial;
          const edited=!initial||Object.keys(initial).some(k=>k!=='pass'&&n.p[k]!==initial[k]);
          const transform=cp&&['rx','ry','rz','px','py','pz'].some(k=>cp[k]!==0);
          if(edited||transform||cp&&cp.color!=='#ffffff')settings.simulate=true;
          if(!settings.alternate&&r.lights)settings.lights=r.lights;
        }
        if(changed&&r.emitter)settings.emitter={...r.emitter,aspect:settings.aspect};
        item={...subject,id:n.id,p,renderParams:settings,inputs:[],bypass:false};
      }else if(object(n.type)||camera){
        const commands=[],inputs=[],seen=new Set();
        function collect(m){
          if(!m||seen.has(m.id)||m.bypass)return;
          seen.add(m.id);
          if(m.type==='scene3d'){
            for(const [i,id] of m.inputs.entries())if(m.p.visible==='Both'||i===(m.p.visible==='A'?0:1))collect(by.get(id));
          }else if(meshes.has(m.type)){
            const source=by.get(m.inputs[0]),mat=source?.type==='material3d'?source:null;
            const tex=mat?mat.inputs[0]:source?.id;
            if(tex!=null&&!inputs.includes(tex))inputs.push(tex);
            commands.push({kind:m.type,p:m.p,attributes:m.renderParams,material:mat&&!mat.bypass?mat.p:null,texture:inputs.indexOf(tex)});
          }
        }
        collect(subject);
        item={...n,bypass:false,inputs,renderParams:{commands,view:view(n)}};
      }
      for(const id of item.inputs)emit(by.get(id));
      prepared.set(item.id,item);
    }
    for(const n of list)if(wanted.has(n.id))emit(n);
    return [...prepared.values()];
  }
  function draw(n,w,h,images,reuse){
    const out=reuse?reuse.fill(0):new Uint8ClampedArray(w*h*4);
    const R=typeof module==='undefined'?Raster:require('./raster.js');
    if(n.type==='material3d'){
      const p=n.p;
      if(!images[0])return out;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++)
        R.texel(out,(y*w+x)*4,images[0],w,h,((x+.5)*p.u/w+p.du)/100,((y+.5)*p.v/h+p.dv)/100,p);
      return out;
    }
    const v=n.renderParams?.view||view(n),depth=new Float32Array(w*h).fill(-Infinity);
    for(const cmd of n.renderParams?.commands||[]){
      const {kind,p,attributes:r={},texture,material:m}=cmd,tex=images[texture];
      if(!tex&&kind!=='box3d')continue;
      const rot=[p.rx,p.ry,p.rz],pos=[p.px/100,p.py/100,p.pz/100];
      const rotation=r.rotation&&rot.every((x,i)=>x===(r.initialRotation?.[i]??0))?r.rotation:rot;
      const props={pitch:v.pitch,yaw:v.yaw,zoom:v.zoom*100,sides:p.sides,scale:p.sx,height:p.sz,
        floorScale:kind==='plane3d'?p.sx:0};
      const settings={...v,kind,depth,material:m,rotation,floorRotation:rotation,pos,floor:pos,
        profile:r.profile,segments:p.segments,sy:p.sy,caps:p.caps==='On',color:p.color,
        tile:m?[m.u/100,m.v/100]:[1,1],shift:m?[m.du/100,m.dv/100]:[0,0],
        planeAxis:['X','Y','Z'].indexOf(p.axis),planeScale:[p.sx,p.sy,p.sz],floorBoth:p.both==='On'};
      R.wall(out,w,h,props,settings,tex,tex);
    }
    return out;
  }
  return {isStage,validate,compile,draw,view};
})();
if(typeof module!=='undefined')module.exports=Spatial;
