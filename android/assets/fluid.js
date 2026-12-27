'use strict';
// A small staggered-grid FLIP / PIC solver. Replay from a seed so seeking,
// worker retries and frame-by-frame export have identical initial conditions.
function fluid(out,w,h,p,ink,hash){
  const nx=Math.max(5,Math.round(30*w/Math.max(w,h))),ny=Math.max(5,Math.round(30*h/Math.max(w,h)));
  const stride=nx+3,length=stride*(ny+3),array=()=>new Float32Array(length);
  const U=array(),V=array(),oldU=array(),oldV=array(),wu=array(),wv=array(),mass=array();
  const points=[],clip=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
  function transfer(grid,weights,x,y,value){
    const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,j=b*stride+a;
    const A=(1-u)*(1-v),B=u*(1-v),C=(1-u)*v,D=u*v;
    if(!weights)return A*grid[j]+B*grid[j+1]+C*grid[j+stride]+D*grid[j+stride+1];
    grid[j]+=A*value;grid[j+1]+=B*value;grid[j+stride]+=C*value;grid[j+stride+1]+=D*value;
    weights[j]+=A;weights[j+1]+=B;weights[j+stride]+=C;weights[j+stride+1]+=D;
  }
  const ratio=p.flip/100,r=p.spread*Math.min(nx,ny)/100;
  for(let step=0;step<=p.steps;step++){
    for(let i=0;i<p.rate&&points.length<750;i++){
      const t=hash(step,i,p.seed)*2*Math.PI,d=r*Math.sqrt(hash(step,i,p.seed+1));
      points.push({x:clip(1+nx*p.x/100+Math.cos(t)*d,1.1,nx+.9),
        y:clip(1+ny*p.y/100+Math.sin(t)*d,1.1,ny+.9),u:p.vx/100,v:p.vy/100});
    }
    for(const grid of [mass,U,V,wu,wv])grid.fill(0);
    for(const a of points){
      transfer(U,wu,a.x,a.y-.5,a.u);transfer(V,wv,a.x-.5,a.y,a.v);
      mass[Math.floor(a.y)*stride+Math.floor(a.x)]++;
    }
    for(let j=0;j<length;j++){
      oldU[j]=U[j]/(wu[j]||1);oldV[j]=V[j]/(wv[j]||1);
      U[j]=oldU[j];V[j]=oldV[j]+p.gravity*.001;
    }
    // Relax divergence on occupied cells. Close wall faces and let pressure
    // push out into empty cells at the free surface.
    for(let x=1;x<=nx;x++)V[stride+x]=V[(ny+1)*stride+x]=0;
    for(let y=1;y<=ny;y++)U[y*stride+1]=U[y*stride+nx+1]=0;
    for(let pass=0;pass<6;pass++)for(let y=1;y<=ny;y++)for(let x=1;x<=nx;x++){
      const j=y*stride+x;if(!mass[j])continue;
      const free=(x>1)+(x<nx)+(y>1)+(y<ny);
      const delta=(U[j+1]-U[j]+V[j+stride]-V[j]-.18*Math.max(0,mass[j]-3))/free;
      if(x>1)U[j]+=delta;if(x<nx)U[j+1]-=delta;
      if(y>1)V[j]+=delta;if(y<ny)V[j+stride]-=delta;
    }
    for(const a of points){
      const u=transfer(U,null,a.x,a.y-.5),v=transfer(V,null,a.x-.5,a.y);
      a.u=clip(u+ratio*(a.u-transfer(oldU,null,a.x,a.y-.5)),-1.5,1.5);
      a.v=clip(v+ratio*(a.v-transfer(oldV,null,a.x-.5,a.y)),-1.5,1.5);
      a.x+=a.u;a.y+=a.v;
      if(a.x<1.05||a.x>nx+.95){a.u*=-.2;a.x=clip(a.x,1.05,nx+.95);}
      if(a.y<1.05||a.y>ny+.95){a.v*=-.2;a.y=clip(a.y,1.05,ny+.95);}
    }
  }
  mass.fill(0);
  for(const a of points)transfer(mass,wu,a.x-.5,a.y-.5,1);
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
    const density=transfer(mass,null,.5+(x+.5)*nx/w,.5+(y+.5)*ny/h);
    if(density<p.cut/100)continue;
    const light=.65+.35/(1+density);
    for(let k=0;k<3;k++)out[i+k]=ink[k]*light;
    out[i+3]=255;
  }
  return out;
}

// Replay a shape source on the desktop smoke grid. Keep one bounded set of
// density snapshots per worker. The key excludes the requested frame only.
fluid.smoke=function(out,w,h,p,r,ramp,curve){
  const count=Math.min(120,Math.max(1,r.frames|0)),frame=Math.round(p.phase*(count-1)/100);
  const steps=Math.min(4,Math.max(0,r.steps|0));
  const W=Math.max(1,Math.min(w,r.grid[0]|0)),H=Math.max(1,Math.min(h,r.grid[1]|0));
  const scale=Math.min(1,Math.sqrt(262144/(W*H*count*Math.max(1,steps))));
  const nx=Math.max(1,Math.floor(W*scale)),ny=Math.max(1,Math.floor(H*scale)),len=nx*ny;
  const key=JSON.stringify([w,h,{...p,phase:0},r]);
  let state=fluid.smoke.cache;
  if(state?.key!==key){
    const field=()=>new Float32Array(len);
    state=fluid.smoke.cache={key,frames:[],x:field(),y:field(),d:field(),u:field(),v:field(),tmp:field(),
      pressure:field(),next:field(),div:field()};
  }
  const {x,y,d,u,v,tmp,div,frames}=state;
  const unit=a=>Math.max(0,Math.min(1,a)),force=a=>Math.max(-10,Math.min(10,a));
  const ix=(a,n)=>r.boundary===2?(a%n+n)%n:Math.max(0,Math.min(n-1,a));
  const at=(i,j)=>ix(i,nx)+nx*ix(j,ny),dt=r.dt??1;
  const mat=r.material,vel=r.velocity;
  function sample(a,i,j){
    const l=Math.floor(i),t=Math.floor(j),s=i-l,b=j-t;
    return (a[at(l,t)]*(1-s)+a[at(l+1,t)]*s)*(1-b)+(a[at(l,t+1)]*(1-s)+a[at(l+1,t+1)]*s)*b;
  }
  function limit(a,i,j,value){
    const l=Math.floor(i),t=Math.floor(j);
    const A=a[at(l,t)],B=a[at(l+1,t)],C=a[at(l,t+1)],D=a[at(l+1,t+1)];
    return Math.max(Math.min(A,B,C,D),Math.min(Math.max(A,B,C,D),value));
  }
  function damp(a){
    return vel[0]?Math.sign(a)*Math.max(0,Math.abs(a)-vel[1]):a*vel[1];
  }
  function advance(){
    for(let j=0,k=0;j<ny;j++)for(let i=0;i<nx;i++,k++){
      const a=i-force(x[k])*dt,b=j-force(y[k])*dt;
      let X=sample(x,a,b),Y=sample(y,a,b);
      if(vel[2]){
        const m=i+X*dt,n=j+Y*dt;
        X=limit(x,a,b,X+(X-sample(x,m,n))*vel[2]*.5);
        Y=limit(y,a,b,Y+(Y-sample(y,m,n))*vel[2]*.5);
      }
      const [A,B]=r.inertia,weight=A||B?d[k]*(A*d[k]+B):1;
      const wall=r.boundary===1&&(!i||!j||i===nx-1||j===ny-1);
      u[k]=wall?0:force(damp(X)+r.accel[0]*weight);
      v[k]=wall?0:force(damp(Y)+r.accel[1]*weight);
    }
    let {pressure,next}=state;
    pressure.fill(r.pressure);
    for(let j=0,k=0;j<ny;j++)for(let i=0;i<nx;i++,k++)
      div[k]=(u[at(i+1,j)]-u[at(i-1,j)]+v[at(i,j+1)]-v[at(i,j-1)])/10;
    // Scheduled relaxation setPressure(-3) and sh_fd_subtract_pressure_gradient.
    for(let pass=0;pass<64;pass++){
      const t=pass ? .9532 : 190.2;
      for(let j=0,k=0;j<ny;j++){
        const above=nx*ix(j-1,ny),below=nx*ix(j+1,ny);
        for(let i=0;i<nx;i++,k++){
          const l=i?k-1:at(-1,j),b=i<nx-1?k+1:at(nx,j);
          next[k]=pressure[k]*(1-t)+(pressure[l]+pressure[b]+pressure[above+i]+pressure[below+i]-div[k])*t*.25;
        }
      }
      const swap=next;next=pressure;pressure=swap;
    }
    for(let j=0,k=0;j<ny;j++)for(let i=0;i<nx;i++,k++){
      x[k]=force(u[k]-.5*(pressure[at(i+1,j)]-pressure[at(i-1,j)]));
      y[k]=force(v[k]-.5*(pressure[at(i,j+1)]-pressure[at(i,j-1)]));
    }
    for(let j=0,k=0;j<ny;j++)for(let i=0;i<nx;i++,k++){
      const a=i-x[k]*dt,b=j-y[k]*dt;
      let z=sample(d,a,b);
      if(mat[2])z+=(d[k]-sample(d,i+dt*sample(x,a,b),j+dt*sample(y,a,b)))*mat[2]*.5;
      z=unit(limit(d,a,b,z));
      tmp[k]=mat[0]?z-mat[1]:z*mat[1];
    }
    d.set(tmp);
  }
  // node_smoke_add draws an ellipse on a separate pixel surface with
  // inclusive endpoints (0 to size - 1), then stamps it on the domain.
  // Approximate the observed whole-pixel placement before advection.
  function brushAxis(n,key,j){
    const center=r.pixelBrush&&r.initial?.[key]===p[key]&&r.point?r.point[j]:p[key]/100;
    const radius=r.pixelBrush&&r.initial?.radius===p.radius&&r.spread?r.spread[j]:p.radius*(j?r.aspect:1)/100;
    return r.pixelBrush?[Math.floor(n*center)+1,Math.max(.75,Math.floor(n*radius))]:[n*center,n*radius];
  }
  const [cx,rx]=brushAxis(nx,'x',0),[cy,ry]=brushAxis(ny,'y',1);
  while(frames.length<=frame){
    const f=frames.length,keys=r.density;
    let amount=keys[0]?.[1]??0;
    for(let j=1;j<keys.length;j++){
      const [t,z]=keys[j];
      if(f<t){amount+=(z-amount)*unit((f-keys[j-1][0])/(t-keys[j-1][0]));break;}
      amount=z;
    }
    if(r.enabled){
      // Density is animated independently of the expanded velocity brush.
      const m=r.mask*scale;
      // sh_mask_expand checks the original alpha and axial samples at
      // integer distances strictly less than amount. A value of 1 binarizes.
      const reach=Math.max(0,Math.ceil(Math.abs(m))-1);
      function brush(a,b){
        const dist=Math.hypot(a/rx,b/ry);
        if(dist>1)return 0;
        const s=unit(((r.ring?dist:1)-r.level[0])/(r.level[1]-r.level[0]||1e-6));
        return s*s*(3-2*s);
      }
      for(let j=0,k=0;j<ny;j++)for(let i=0;i<nx;i++,k++){
        const a=i+.5-cx,b=j+.5-cy;
        const alpha=brush(a,b);
        d[k]+=alpha*amount;
        let hit=alpha>0;
        if(!r.axialMask)hit=Math.hypot(a/(rx+m),b/(ry+m))<=1;
        else if(m>0&&!hit){
          hit=brush(Math.max(0,Math.abs(a)-reach),b)>0||brush(a,Math.max(0,Math.abs(b)-reach))>0;
        }else if(m<0&&hit){
          hit=brush(Math.abs(a)+reach,b)>0&&brush(a,Math.abs(b)+reach)>0;
        }
        if(hit){x[k]+=scale*r.vx;y[k]-=scale*p.rise/100;}
      }
    }
    // Smoke Render binds fSurf before updateMaterial swaps the two
    // targets. With an odd number of updates it reads the penultimate state.
    const oldTarget=r.sourceBuffer&&(steps&1);
    for(let j=0;j<steps-oldTarget;j++)advance();
    frames.push(d.slice());
    if(oldTarget)advance();
  }
  const field=frames[frame];
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
    const a=unit(field[Math.floor((j+.5)*ny/h)*nx+Math.floor((i+.5)*nx/w)]);
    if(r.legacyMask){
      out[k]=out[k+1]=out[k+2]=255;out[k+3]=a*255;continue;
    }
    const t=curve(r.remap,a),c=t+r.shift;
    out.set(ramp[Math.round((c-Math.floor(c))*255)],k);
    if(r.transparent)out[k+3]*=t;
  }
  return out;
};
if(typeof module!=='undefined')module.exports=fluid;

// Descriptors can be inspected individually. Only the requested surface
// crosses the solver boundary. Reuse one simulation for all matching seeks.
fluid.compile=function(list,targets,frames=24){
  const by=new Map(list.map(n=>[n.id,n])),wanted=new Set(targets||by.keys());
  const result=[];
  for(const n of list){
    if(n.type!=='smoke_domain'&&n.type!=='smoke_add'&&!n.renderParams?.linkedDomain){
      result.push(n);for(const id of n.inputs)wanted.add(id);
    }else{
      const add=n.type==='smoke_add'?n:by.get(n.inputs[0]),domain=add?by.get(add.inputs[0]):n;
      if(!domain||domain.type!=='smoke_domain')throw Error('Missing smoke domain');
      const grid=domain.p,em=add?.p,s=add?.renderParams||{},r=n.renderParams||{};
      const params={colors:[[0,4278190080],[1,4294967295]],legacyMask:true,frames,
        sourceBuffer:true,axialMask:true,steps:1,mask:1,aspect:1,level:[0,1],shift:0,
        material:[1,.05,1],velocity:[1,0,0],accel:[0,0],inertia:[1,-.2],
        ...domain.renderParams,...s,...r,grid:[grid.width,grid.height],dt:grid.step/100,
        pressure:grid.pressure/100,boundary:['Free','Wall','Wrap'].indexOf(grid.boundary),
        enabled:!!em&&!add.bypass&&s.enabled!==false,vx:(em?.drift||0)/100,
        density:(s.density||[[0,1]]).map(([t,d])=>[t,d*(em?.amount??100)/100])};
      const p={x:50,y:50,radius:20,rise:50,...em,phase:n.p.phase||0};
      result.push({...n,type:'smoke_density',p,inputs:[],renderParams:params});
    }
  }
  return result.filter(n=>wanted.has(n.id));
};
