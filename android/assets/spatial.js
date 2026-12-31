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
      if(t==='cut_hull'||t==='path_light')rows(t,n.field);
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
  // Orthographic convex cuts. Adapted from Patch PixelFX pickups/_lib.js
  // (MIT, see pixelfx/NOTICE.md). A facet map is a surface, independent
  // of the project palette, outline, material edges and surrounding light.
  // A hull stores oriented half spaces (nx, ny, nz, offset, finish).
  // Projected paths store independent pairs of 3D endpoints. Both use
  // the same object-space convention so paths can follow rocking solids.
  const geometryDefaults={
    cut_hull:'1 0 0 4 6\n-1 0 0 4 6\n0 1 0 5 7\n0 -1 0 5 8\n0 0 1 3 6\n0 0 -1 3 6',
    path_light:'-2 -2 0 0 0 0\n0 0 0 2 2 0'
  };
  function rows(type,data=geometryDefaults[type]){
    const planes=type==='cut_hull';
    if(typeof data!=='string'||data.length>16384)throw Error('Use at most 16,384 characters');
    const lines=data.trim().split(/\r?\n/);
    if(lines.length>(planes?48:96))throw Error('Too many geometry rows');
    return lines.map((s,i)=>{
      const row=s.trim().split(/\s+/).map(Number);
      if(row.length!==(planes?5:6)||!row.every(x=>Number.isFinite(x)&&Math.abs(x)<=256))
        throw Error('Expected '+(planes?5:6)+' numbers from −256 to 256 on row '+(i+1));
      if(planes&&(!Math.hypot(...row.slice(0,3))||!Number.isInteger(row[4])||row[4]<0||row[4]>10))
        throw Error('Use a nonzero normal and finish 0 to 10 on row '+(i+1));
      return row;
    });
  }
  function pose(p,w,h,time){
    const t=time*Math.PI*2;
    const turn=p.yaw/100+p.rock/100*Math.sin(t)+time*p.spin*Math.PI/180;
    const center=p.origin==='Canvas center';
    return {turn,X:p.x+(center?Math.floor(w/2):0),
      Y:p.y-p.bob/10*Math.sin(t)+(center?Math.floor(h/2):0),
      ca:Math.cos(p.roll/100),sa:Math.sin(p.roll/100)};
  }
  function pathLight(n,w,h,time,src,reuse){
    const p=n.p,{turn,X,Y,ca,sa}=pose(p,w,h,time);
    const cs=Math.cos(turn),sn=Math.sin(turn),ct=Math.cos(p.tilt/100),st=Math.sin(p.tilt/100);
    const L=typeof module==='undefined'?Lighting:require('./lighting');
    const base=new Uint8ClampedArray(w*h*4),light=new Uint8ClampedArray(base.length);
    const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
    const colors=[p.dim,p.mid,p.hot,p.block].map(rgb);
    const pos=(time*p.cycles%1)*p.travel/100+p.start/100;
    function project(u,v,z){
      const x=u*ca-v*sa,y=u*sa+v*ca;
      return [X+x*cs-z*sn,Y-(y*ct-(x*sn+z*cs)*st)];
    }
    for(const [ax,ay,az,bx,by,bz] of rows(n.type,n.field)){
      const [x0,y0]=project(ax,ay,az),[x1,y1]=project(bx,by,bz);
      const count=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)*2));
      for(let j=0;j<=count;j++){
        const u=j/count,x=x0+(x1-x0)*u,y=y0+(y1-y0)*u,height=ay+(by-ay)*u;
        const col=Math.floor(x),row=Math.floor(y),i=(row*w+col)*4;
        if(col<0||col>=w||row<0||row>=h||!src[i+3])continue;
        if(p.clip==='Exclude color'&&colors[3].every((c,k)=>src[i+k]===c))continue;
        const delta=((height-p.lower)/p.span-pos)/(p.width/100);
        const power=p.ambient/100+Math.exp(-delta*delta);
        base.set(colors[power>.9?2:power>.55?1:0],i);base[i+3]=255;
        if(j%4===0&&power>.5)L.emit(light,w,h,'radial_light',x+.5,y+.5,2+3*power,colors[0],p.gain/100*power);
      }
    }
    return L.pack(base,light,reuse);
  }
  function grain(x,y){
    let h=0x9e3779b9;
    for(const k of [x,y,43]){
      h=Math.imul(h^k,0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);h^=h>>>16;
    }
    return (h>>>0)/4294967296;
  }
  function facets(n,w,h,time,out){
    const p=n.p;
    const hull=n.type==='cut_hull'?pose(p,w,h,time):null;
    const turn=hull?hull.turn:p.yaw*Math.PI/180+time*Math.PI/180*p.spin;
    const lean=p.tilt/100,ct=Math.cos(lean),st=Math.sin(lean);
    const cs=Math.cos(turn),sn=Math.sin(turn);
    const r=p.radius/10,top=p.crown/10,belt=p.band/20,base=p.depth/10;
    const centered=p.origin==='Canvas center';
    const X=p.x+(centered?Math.floor(w/2):0);
    const Y=Math.round(p.y-p.bob/10*Math.sin(time*2*Math.PI))+(centered?Math.floor(h/2):0);
    const lx=p.lightX/100,ly=p.lightY/100,lz=p.lightZ/100;
    const norm=Math.hypot(lx,ly+st,lz+ct)||1;
    const hx=lx/norm,hy=(ly+st)/norm,hz=(lz+ct)/norm;
    const planes=[];
    // Precompute the material response and ray coefficients once per plane.
    function plane(nx,ny,nz,d,kind){
      const x=nx*cs-nz*sn,z=nx*sn+nz*cs;
      const lower=kind===4||kind===5||kind===8,y=lower?-ny*p.reflection/100:ny;
      const length=Math.hypot(x,y,z)||1;
      const diffuse=Math.max(0,(x*lx+y*ly+z*lz)/length);
      const gloss=Math.pow(Math.max(0,(x*hx+y*hy+z*hz)/length),p.sharpness);
      let light=lower ? .02+.72*Math.pow(diffuse,2.4):kind===3 ? .12+.4*diffuse:.04+.66*Math.pow(diffuse,1.8);
      if(kind===6)light=.16+.66*Math.pow(Math.max(0,(x*lx+z*lz)/(Math.hypot(lx,lz)||1)),1.3);
      if(kind===7)light=.22+.62*Math.pow(diffuse,1.2);
      if(kind===9)light=.62+.25*diffuse;
      if(kind===10)light=.3+.5*diffuse;
      const tone=light*(kind===9?1:p.gain/100)-(kind===0 ? .04:0)+gloss*p.specular/100;
      const level=gloss>.8?(lower?6:7):Math.max(1,Math.min(6,Math.round(1+tone*5.6)));
      planes.push({x,ny,z,d,nd:ny*-st+z*-ct,level,kind,lower,tone,gloss,id:planes.length+1});
    }
    if(hull){
      for(const [nx,ny,nz,d,kind] of rows(n.type,n.field)){
        const length=Math.hypot(nx,ny,nz);
        plane((nx*hull.ca-ny*hull.sa)/length,(nx*hull.sa+ny*hull.ca)/length,nz/length,d/length,kind);
      }
    }else{
      plane(0,1,0,top+belt,0);
      const crown=Math.atan2(top,r*(1-p.table/100)),tip=Math.atan2(base,r);
      for(let i=0;i<2*p.sides;i++){
        const a=i*Math.PI/p.sides,u=Math.cos(a),v=Math.sin(a),half=i%2;
        const c=half?Math.min(1.45,crown+p.bevel/100):crown,b=half?tip-.1:tip;
        plane(Math.sin(c)*u,Math.cos(c),Math.sin(c)*v,r*Math.sin(c)*(half?1.012:1)+belt*Math.cos(c),1);
        plane(u,0,v,r,3);
        plane(Math.sin(b)*u,-Math.cos(b),Math.sin(b)*v,r*Math.sin(b)*(half?1.03:1)+belt*Math.cos(b),4);
      }
    }
    const result=out?out.fill(0):new Uint8ClampedArray(w*h*4);
    const extent=hull?p.extent:Math.ceil(r*1.25+top+base+belt)+1;
    for(let row=Math.max(0,Y-extent);row<Math.min(h,Y+extent);row++){
      const sy=Y-row-.5,oy=sy*ct,oz=-sy*st;
      pixel:for(let col=Math.max(0,X-extent);col<Math.min(w,X+extent);col++){
        const ox=col+.5-X;
        let near=-Infinity,far=Infinity,hit;
        for(const face of planes){
          const remaining=face.d-(face.x*ox+face.ny*oy+face.z*oz);
          if(Math.abs(face.nd)<1e-6){
            if(remaining<0)continue pixel;
            continue;
          }
          const t=remaining/face.nd;
          if(face.nd<0){
            if(t>near){near=t;hit=face;}
          }else if(t<far)far=t;
          if(near>far)continue pixel;
        }
        if(!hit)continue;
        const i=(row*w+col)*4;
        const rough=hit.kind===10&&hit.gloss<=.8;
        const value=rough?hit.tone+(grain(col-X,row-Y)-.5)*.08*p.gain/100:0;
        result[i]=(rough?Math.max(1,Math.min(6,Math.round(1+value*5.6))):hit.level)*32;
        result[i+1]=hit.id;
        result[i+2]=hit.lower?255:0;
        result[i+3]=255;
      }
    }
    return result;
  }
  return {rows,pathLight,facets,isStage,validate,compile,draw,view};
})();
if(typeof module!=='undefined')module.exports=Spatial;
