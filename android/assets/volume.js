'use strict';
// Project a seeded cloud of rotating cuboids. Each face consists of two
// triangles. A depth buffer resolves overlaps across all particles.
// The particle simulation reads its initial path deviation from the spawn
// point. Sample the cubic in arc length so segment count cannot change speed.
function motionPath(points,closed){
  if(!Array.isArray(points))return;
  const a=points.slice(0,256).filter(v=>Array.isArray(v)&&v.length>=3&&v.every(Number.isFinite));
  if(a.length<2)return;
  let length=0;
  const table=[[...a[0].slice(0,3),0]];
  for(let j=0;j<a.length-(closed?0:1);j++){
    const u=a[j],v=a[(j+1)%a.length];
    for(let k=1;k<=32;k++){
      const t=k/32,s=1-t;
      const p=[0,1,2].map(i=>s*s*s*u[i]+3*s*s*t*(u[i]+(u[i+6]||0))+3*s*t*t*(v[i]+(v[i+3]||0))+t*t*t*v[i]);
      const q=table[table.length-1];
      length+=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
      table.push([...p,length]);
    }
  }
  return t=>{
    const d=length*Math.max(0,Math.min(.999,t));
    let lo=0,hi=table.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(table[m][3]<d)lo=m;else hi=m;}
    const u=table[lo],v=table[hi],q=(d-u[3])/(v[3]-u[3]||1);
    return [0,1,2].map(i=>u[i]+q*(v[i]-u[i]));
  };
}
function volume(out,w,h,p,ink,hash,settings){
  const palette=Array.isArray(settings?.colors)?settings.colors.slice(0,128).map(c=>[c?.[1]&255,c?.[1]>>>8&255,c?.[1]>>>16&255]):[];
  const depth=new Float32Array(w*h).fill(Infinity);
  const time=p.phase/100,span=Math.min(w,h),tau=2*Math.PI;
  function triangle(a,b,c,gain,face,alpha=255){
    const ax=b[0]-a[0],ay=b[1]-a[1],bx=c[0]-a[0],by=c[1]-a[1];
    const det=ax*by-ay*bx;
    if(Math.abs(det)<1e-6)return;
    const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])));
    const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])));
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1];
      const u=(dx*by-dy*bx)/det,v=(dy*ax-dx*ay)/det;
      if(u<0||v<0||u+v>1)continue;
      const j=y*w+x,z=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);
      if(z>=depth[j])continue;
      const view=settings?.view,distance=(view?.distance||4)+z;
      if(settings?.simulate&&view?.clip&&(distance<view.clip[0]||distance>view.clip[1]))continue;
      if(settings?.simulate&&alpha<=(view.alphaCut||0)*255)continue;
      depth[j]=z;
      if(settings?.depthPass){
        const near=view.clip?.[0]||0,far=view.clip?.[1]||10;
        out.fill(255*(1-(distance-near)/(far-near)),4*j,4*j+3);out[4*j+3]=alpha;continue;
      }
      const mode=face&&!settings.normals?settings.emitter?.blend:0,t=alpha/255;
      for(let k=0;k<3;k++){
        const v=face?face[k]:ink[k]*gain,prev=out[4*j+k];
        out[4*j+k]=mode===1?prev+(v-prev)*t:mode===2?prev+v*t:mode===3?Math.max(prev,v*t):v;
      }
      out[4*j+3]=mode?alpha+out[4*j+3]*(1-t):alpha;
    }
  }
  // Orthographic particle cameras use a reproducible frame-local replay.
  // Nothing is retained between seeks, including the preroll RNG state.
  if(settings?.simulate&&settings.emitter&&settings.view){
    const R=typeof module==='undefined'?Raster:require('./raster.js');
    const r=settings.emitter,view=settings.view;

    const rad=tau/360,yaw=view.yaw*rad,pitch=view.pitch*rad;
    const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
    const scale=w*view.zoom,focus=view.focus;
    const roll=(view.roll||0)*rad,cr=Math.cos(roll),sr=Math.sin(roll);
    for(const particle of world(p,settings,ink)){
        const {age,pos,velocity,axesScale,objectScale,alpha}=particle;
        const sizes=particle.sizes.slice(),mesh=settings.meshParams;
        const rotation=particle.rotation.map((v,k)=>v+(mesh?.[['rx','ry','rz'][k]]||0));
        const color=particle.color.map((v,k)=>v*(mesh?parseInt(mesh.color.slice(1+k*2,3+k*2),16)/255:1));
        const [vx,vy,vz]=velocity,align=r.align&&age>0;
        const angle=align?Math.atan2(vy,vx):0,tilt=align?Math.atan2(Math.hypot(vx,vy),vz):0;
        const a=Math.cos(angle),b=Math.sin(angle),c=Math.cos(tilt),s=Math.sin(tilt);
        let axes=r.billboard?[[-cy,sy,0],[-sp*sy,-sp*cy,cp],[cp*sy,cp*cy,sp]]:
          [[a*c,b*c,-s],[-b,a,0],[a*s,b*s,c]];
        for(let k=0;k<3;k++){
          if(!rotation[k])continue;
          const u=(k+1)%3,v=(k+2)%3,co=Math.cos(rotation[k]*rad),si=Math.sin(rotation[k]*rad);
          const U=axes[u],V=axes[v];
          axes[u]=U.map((x,i)=>x*co+V[i]*si);axes[v]=V.map((x,i)=>x*co-U[i]*si);
        }
        let normals=axes;
        if(settings.vertexTransform){
          // CommonInstanceVS and 3dParticleVS use column vectors. Follow
          // velocity rotates the positions only. Billboard affects both.
          const identity=[[1,0,0],[0,1,0],[0,0,1]];
          const look=([x,y,z])=>{
            const length=Math.hypot(x,y,z),flat=Math.hypot(x,y);
            if(!length||flat<.0001*length)return identity;
            const X=x/flat,Y=y/flat,Z=z/length;
            return [[-Y,X,0],[-X*Z,-Y*Z,flat/length],[x/length,y/length,Z]];
          };
          const apply=(m,v)=>[0,1,2].map(k=>m[0][k]*v[0]+m[1][k]*v[1]+m[2][k]*v[2]);
          const [x,y,z]=rotation.map(v=>v*rad);
          const cx=Math.cos(x),sx=Math.sin(x),cy=Math.cos(y),sy=Math.sin(y),cz=Math.cos(z),sz=Math.sin(z);
          const euler=[[cy*cz,cy*sz,-sy],
            [-cx*sz+sx*sy*cz,cx*cz+sx*sy*sz,sx*cy],
            [sx*sz+cx*sy*cz,-sx*cz+cx*sy*sz,cx*cy]];
          const camera=r.billboard?look([cp*Math.sin(yaw),cp*Math.cos(yaw),sp].map((v,k)=>focus[k]+v*(view.distance??4))):identity;
          normals=camera.map(axis=>apply(euler,axis));
          const follow=align?look(velocity):identity;

          axes=camera.map(axis=>apply(follow,apply(euler,axis.map((v,k)=>v*objectScale[k]))).map((v,k)=>v*axesScale[k]));
          sizes.fill(1);
        }
        const verts=[];
        for(let i=0;i<8;i++){
          const [X,Y,Z]=pos.map((v,k)=>v-focus[k]+(mesh?.[['px','py','pz'][k]]||0)/100+axes.reduce((sum,axis,j)=>sum+(i&(1<<j)?1:-1)*axis[k]*sizes[j],0));
          const d=X*sy+Y*cy,horizontal=Y*sy-X*cy,vertical=sp*d-cp*Z,depth=-cp*d-sp*Z;
          const distance=view.distance+depth;
          const zoom=view.perspective?h/(2*Math.tan(view.fov*rad/2)*Math.max(.001,distance)):scale;
          verts.push([w*.5+(horizontal*cr-vertical*sr)*zoom,h*.5+(vertical*cr+horizontal*sr)*zoom,depth]);

        }
        for(const [i,k,l,m,axis,sign] of [[0,1,3,2,2,-1],[4,5,7,6,2,1],[0,4,6,2,0,-1],[1,5,7,3,0,1],[0,1,5,4,1,-1],[2,3,7,6,1,1]]){
          const normal=normals[axis].map(v=>v*sign);
          const light=R.lighting(settings.lights,normal);
          const rgb=settings.normals?normal.map(v=>(v+1)*127.5):color.map((v,c)=>v*light[c]);
          triangle(verts[i],verts[k],verts[l],1,rgb,alpha);triangle(verts[i],verts[l],verts[m],1,rgb,alpha);
        }
    }
    return out;
  }
  // The fast cloud still projects each mesh at the imported orthographic scale.
  const raster=typeof module==='undefined'?Raster:require('./raster.js');
  const zoom=settings?.projectScale?settings.view?.zoom:0;
  const elevation=settings?.alternate?Math.sin(settings.view.pitch*tau/360):0;
  for(let j=0;j<p.count;j++){
    const rand=k=>hash(j,k,p.seed),angle=tau*rand(1),speed=(.15+.85*rand(2))*p.radius/100*time;
    const age=palette.length?(rand(9)+time)%1:time;
    if(palette.length)ink=palette[Math.floor(rand(10)*palette.length)];
    const radius=palette.length?p.radius/100*age*(.25+.55*rand(2)):speed;
    const e=settings?.emitter;
    let lift=0;
    if(e?.previewPhysics&&e.physics&&!settings.alternate){
      const sample=(a,k,id)=>a[k]+(a[k+1]-a[k])*rand(id);
      let z=e.origin[2],vz=sample(e.speed,4,11);
      const floor=sample(e.ground,0,12)+(e.groundMode===0?z:0);
      const g=sample(e.gravity,0,13),life=Math.min(240,sample(e.life,0,14));
      for(let s=0;s<=age*life;s++){
        vz-=g;
        if(e.floor&&z+vz<floor){z=floor;vz=-vz*e.bounce;}
        z+=vz;
      }
      lift=(z-settings.view.focus[2])*(zoom||.55)*Math.cos(settings.view.pitch*tau/360);
    }
    const x0=Math.cos(angle)*radius,y0=settings?.alternate?
      Math.sin(angle)*radius*elevation:Math.sin(angle)*radius*.54+(e?.previewPhysics&&e.physics?-lift:.5*p.gravity/100*age*age);
    const z0=(rand(3)-.5)*speed;
    const a=tau*(rand(4)+time*rand(5)),b=tau*(rand(6)+time*rand(7));
    const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
    const r=(.45+rand(8)*.55)*p.size/200*(palette.length ? (zoom||.55)*(settings.emitter?.previewPhysics?raster.curve(settings.emitter.curve,age):1-age*.75):1);
    const verts=[];
    for(let i=0;i<8;i++){
      const x=i&1?r:-r,y=i&2?r:-r,z=(i&4?r:-r)*p.stretch/100;
      const u=ca*x-sa*z,v=sa*x+ca*z,d=z0+sb*y+cb*v;
      const scale=span/(1+d*.45);
      verts.push([w*p.x/100+(x0+u)*scale,h*p.y/100+(y0+cb*y-sb*v)*scale,d]);
    }
    // Use the same local basis, triangles and depth test for fast preview
    // normals. The perspective divide is only for the projected positions.
    const axes=settings?.normals?[[ca,-sb*sa,cb*sa],[0,cb,sb],[-sa,-sb*ca,cb*ca]]:null;
    for(const [i,k,l,m,axis,sign] of [[0,1,3,2,2,-1],[4,5,7,6,2,1],[0,4,6,2,0,-1],[1,5,7,3,0,1],[0,1,5,4,1,-1],[2,3,7,6,1,1]]){
      const v=verts[i],s=verts[k],t=verts[l],f=verts[m];
      const gain=.32+.68*Math.min(1,Math.abs((s[0]-v[0])*(f[1]-v[1])-(s[1]-v[1])*(f[0]-v[0]))/(4*r*r*span*span));
      const normal=axes&&axes[axis].map(n=>(n*sign+1)*127.5);
      triangle(v,s,t,gain,normal);triangle(v,t,f,gain,normal);
    }
  }
  return out;
}
// Build world-space instances independently of the viewing camera.
// The only retained entry contains at most 100 particles, never images.
let lastWorld;
function simulate(p,settings,ink){
    const R=typeof module==='undefined'?Raster:require('./raster.js');
    const F=typeof module==='undefined'?Fidelity:require('./fidelity.js');
    const r=settings.emitter,time=p.phase/100,tau=Math.PI*2;
    const path=r.follow&&motionPath(r.followPoints,r.pathLoop);
    const frames=Math.max(1,Math.min(240,r.frames|0)),frame=Math.round(time*(frames-1));
    const delay=Math.max(0,r.delay|0),warm=r.loop?Math.max(0,Math.min(240,r.warm===-1?frames:r.warm|0)):0;
    const colors=F.lut(settings.colors,null,null,r.gradient),tint=F.lut(r.tint);
    const ramp=(curve,t)=>curve?.length>=18?R.curve(curve,t):1;
    const vector=(rng,v)=>[rng.range(v[0],v[1]),rng.range(v[2],v[3]),rng.range(v[4],v[5])];
    const rotate=(v,[a,b,c,d])=>{
      const [x,y,z]=v,i=2*(b*z-c*y),j=2*(c*x-a*z),k=2*(a*y-b*x);
      return [x+d*i+b*k-c*j,y+d*j+c*i-a*k,z+d*k+a*j-b*i];
    };
    const slots=[];
    const capacity=Math.max(1,Math.min(100,p.count|0));
    const discrete=(track,t,initial)=>{
      if(!Array.isArray(track))return initial;
      for(const key of track){if(key[0]>t)break;initial=key[1];}
      return initial;
    };
    // The desktop emitter fills the first free buffer slots before stepping
    // existing particles. A slot expiring on this tick is free next tick.
    let index=0;
    for(let t=-warm;t<=frame;t++){
      const f=t<0?t+frames:t;
      if(!t)index=0;
      if(!discrete(r.enableKeys,f,r.enabled))continue;
      if(r.mode===1?f<delay||f>=delay+r.duration:r.mode===2?!discrete(r.triggerKeys,f,r.trigger):f%Math.max(1,delay))continue;
      const amount=Math.max(0,Math.min(100,R.artRandom(p.seed+f,settings.sequence).integer(...r.amount)));
      let free=0;
      for(let j=0;j<amount;j++){
        while(free<slots.length&&slots[free].until>=t)free++;
        if(free===capacity)break;
        const id=index++,seed=p.seed+id*78,rng=R.artRandom(seed,settings.sequence);
        const velocity=vector(rng,r.speed),radial=rng.range(...r.radialSpeed);
        let delta;
        if(r.shape===0)delta=r.span.map(v=>v*rng.range(-1,1));
        else{
          const a=tau*rng.next(),b=r.shape===1?Math.PI*rng.next():Math.PI/2,l=r.shape===1?rng.next():1;
          delta=[Math.cos(a)*Math.sin(b),Math.sin(a)*Math.sin(b),Math.cos(b)].map((v,i)=>v*r.span[i]*l);
        }
        delta=rotate(delta,r.quaternion);
        const pos=delta.map((v,i)=>v+r.origin[i]),dir=r.shape===2?rotate(delta,r.quaternion):delta;
        const len=Math.hypot(...dir)||1;
        for(let i=0;i<3;i++)velocity[i]+=radial*dir[i]/len;
        const rotation=vector(rng,r.rotation),life=rng.range(...r.life);
        slots[free++]={id,seed,rotation,pos,velocity,life,birth:t,until:t+Math.floor(life)};
      }
    }
    const states=[];
    for(const slot of slots){
        const {id,seed,rotation,pos,velocity,life,birth}=slot,age=frame-birth;
        if(age+1>life)continue;
        const physics=R.artRandom(seed,settings.sequence);
        // The original step reseeds for every active slot each frame.
        // Sample its time-invariant ranges once, in the original order.
        const accel=vector(physics,r.accel);
        const spawn=path&&pos.slice(),range=r.pathRange||[0,0,1,1];
        const from=path&&physics.range(range[0],range[1]),to=path&&physics.range(range[2],range[3]);
        const gravity=r.physics?physics.range(...r.gravity):0;
        const ground=r.floor?physics.range(...r.ground)+(r.groundMode===0?r.origin[2]:0):null,spin=vector(physics,r.spin);
        const ratio=age/life,factor=physics.range(...r.scale)*ramp(r.curve,ratio);
        const axesScale=vector(physics,r.axes).map(v=>v*factor);
        const objectScale=[1,r.aspect,p.stretch/100].map(v=>v*p.size/200);
        const sizes=axesScale.map((v,i)=>v*objectScale[i]);
        for(let s=0;s<=age;s++){
          const speed=ramp(r.speedCurve,s/life),turn=ramp(r.spinCurve,s/life);
          for(let i=0;i<3;i++){
            velocity[i]+=accel[i]*s*speed;rotation[i]+=spin[i]*turn;
          }
          if(path){
            const t=from+(to-from)*s/life,target=path(t),deviation=ramp(r.pathCurve,t);
            for(let i=0;i<3;i++)velocity[i]=target[i]+spawn[i]*deviation-pos[i];
          }
          velocity[2]-=gravity;
          if(ground!=null&&pos[2]+velocity[2]<ground){
            pos[2]=ground;velocity[2]*=-r.bounce;
            if(Math.abs(velocity[2])<.1){velocity[0]*=r.friction;velocity[1]*=r.friction;}
          }
          for(let i=0;i<3;i++){
            pos[i]=Math.fround(pos[i]+velocity[i]*speed);
            velocity[i]=Math.fround(velocity[i]);rotation[i]=Math.fround(rotation[i]);
          }
        }
        const random=physics.next(),swatch=colors?.[Math.round(random*255)]||ink;
        const n=r.index.length,period=Math.max(1,2*n-2);
        const ix=r.selection===2?physics.index(n):r.selection===1?Math.min(id%period,period-id%period):id%n;
        const mask=r.index[ix]??0xffffffff,over=tint?.[Math.round(255*ratio)];
        const color=swatch.slice(0,3).map((v,i)=>v*(over?.[i]??255)*(mask>>>(8*i)&255)/65025);
        const alpha=(swatch[3]??255)*(over?.[3]??255)*(mask>>>24)/65025*physics.range(...r.alpha)*ramp(r.alphaCurve,ratio);
        if(alpha<=0)continue;
        states.push({id,birth,age,pos,rotation,velocity,objectScale,axesScale,sizes,color,alpha});
    }
    return states;
}
function world(p,settings,ink){
  const key=JSON.stringify([p,settings.emitter,settings.sequence,settings.colors,ink]);
  if(lastWorld?.key!==key)lastWorld={key,instances:simulate(p,settings,ink)};
  return lastWorld.instances;
}
volume.simulate=simulate;
if(typeof module!=='undefined')module.exports=volume;
