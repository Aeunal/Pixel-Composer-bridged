'use strict';
// Project a seeded cloud of rotating cuboids. Each face consists of two
// triangles. A depth buffer resolves overlaps across all particles.
function volume(out,w,h,p,ink,hash,settings){
  const palette=Array.isArray(settings?.colors)?settings.colors.slice(0,128).map(c=>[c?.[1]&255,c?.[1]>>>8&255,c?.[1]>>>16&255]):[];
  const depth=new Float32Array(w*h).fill(Infinity);
  const time=p.phase/100,span=Math.min(w,h),tau=2*Math.PI;
  function triangle(a,b,c,gain){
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
      depth[j]=z;
      for(let k=0;k<3;k++)out[4*j+k]=ink[k]*gain;
      out[4*j+3]=255;
    }
  }
  for(let j=0;j<p.count;j++){
    const rand=k=>hash(j,k,p.seed),angle=tau*rand(1),speed=(.15+.85*rand(2))*p.radius/100*time;
    const age=palette.length?(rand(9)+time)%1:time;
    if(palette.length)ink=palette[Math.floor(rand(10)*palette.length)];
    const radius=palette.length?p.radius/100*age*(.25+.55*rand(2)):speed;
    const x0=Math.cos(angle)*radius,y0=Math.sin(angle)*radius*.54+.5*p.gravity/100*age*age;
    const z0=(rand(3)-.5)*speed;
    const a=tau*(rand(4)+time*rand(5)),b=tau*(rand(6)+time*rand(7));
    const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
    const r=(.45+rand(8)*.55)*p.size/200*(palette.length ? .55*(1-age*.75):1);
    const verts=[];
    for(let i=0;i<8;i++){
      const x=i&1?r:-r,y=i&2?r:-r,z=(i&4?r:-r)*p.stretch/100;
      const u=ca*x-sa*z,v=sa*x+ca*z,d=z0+sb*y+cb*v;
      const scale=span/(1+d*.45);
      verts.push([w*p.x/100+(x0+u)*scale,h*p.y/100+(y0+cb*y-sb*v)*scale,d]);
    }
    for(const [i,k,l,m] of [[0,1,3,2],[4,5,7,6],[0,4,6,2],[1,5,7,3],[0,1,5,4],[2,3,7,6]]){
      const v=verts[i],s=verts[k],t=verts[l],f=verts[m];
      const gain=.32+.68*Math.min(1,Math.abs((s[0]-v[0])*(f[1]-v[1])-(s[1]-v[1])*(f[0]-v[0]))/(4*r*r*span*span));
      triangle(v,s,t,gain);triangle(v,t,f,gain);
    }
  }
  return out;
}
if(typeof module!=='undefined')module.exports=volume;
