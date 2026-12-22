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
if(typeof module!=='undefined')module.exports=fluid;
