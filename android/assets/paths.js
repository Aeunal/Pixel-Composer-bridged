'use strict';
// Stage-space samples use relative milliseconds, pixel coordinates and 0..1 pressure.
const Paths=(()=>{
  const modes=['Recorded','Fit clip','Even speed'],limit=4096;
  const clamp=(n,l,h)=>Math.min(h,Math.max(l,n));
  const stroke=()=>({samples:[],mode:'Recorded',smooth:0});
  const brush=()=>({point:'Pivot',life:320,spacing:1,size:3,pressure:true,glow:25,spread:0,
    start:'#fffad9',end:'#f0529c',shape:'Disc'});
  function validate(c,names){
    const check=b=>{if(!b)throw Error('Invalid motion path or trail');};
    const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
    if(c.path!==undefined){
      const p=c.path;
      check(p&&modes.includes(p.mode)&&int(p.smooth,0,8)&&Array.isArray(p.samples)&&int(p.samples.length,1,limit));
      let last=-1;
      for(const row of p.samples){
        check(Array.isArray(row)&&row.length===4&&row.every(Number.isFinite));
        const [t,x,y,f]=row;
        check(int(t,0,3600000)&&t>last&&(last!==-1||t===0)&&Math.abs(x)<=8192&&Math.abs(y)<=8192&&f>=0&&f<=1);
        last=t;
      }
    }
    if(c.trail!==undefined){
      const b=c.trail;
      check(b&&(b.point==='Pivot'||names.includes(b.point))&&int(b.life,16,1500)&&int(b.spacing,1,48)&&int(b.size,1,24)&&
        int(b.glow,0,100)&&int(b.spread,0,160)&&typeof b.pressure==='boolean'&&['Disc','Cross','Pixel'].includes(b.shape));
      for(const color of [b.start,b.end])check(typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color));
    }
    if(c.world!==undefined)check(c.kind==='graph'&&typeof c.world==='boolean');
  }
  function append(p,ms,x,y,pressure){
    const a=p.samples,last=a.at(-1),t=last?clamp(Math.round(ms),last[0],3600000):0;
    const q=[t,Math.round(x*100)/100,Math.round(y*100)/100,Math.round(clamp(pressure,0,1)*1000)/1000];
    if(last&&last[0]===t)a[a.length-1]=q;
    else{
      // Decimate the previous take in place rather than cutting off a long stroke.
      if(a.length===limit)p.samples=a.filter((_,i)=>i%2===0);
      p.samples.push(q);
    }
  }
  function prepare(path){
    const a=path.samples,r=path.smooth;
    let length=0;
    const pts=a.map(([t,x,y,p],i)=>{
      if(r&&i&&i<a.length-1){
        let w=0;x=y=0;
        for(let j=Math.max(0,i-r);j<=Math.min(i+r,a.length-1);j++){
          const k=r+1-Math.abs(i-j);x+=a[j][1]*k;y+=a[j][2]*k;w+=k;
        }
        x/=w;y/=w;
      }
      return {t,x,y,p};
    });
    for(let i=0;i<pts.length;i++){
      if(i)length+=Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y);
      pts[i].s=length;
    }
    return {pts,length,ms:pts.at(-1).t};
  }
  function sample(path,elapsed,duration,table=prepare(path)){
    const {pts,length,ms}=table;
    const even=path.mode==='Even speed'&&length>0,key=even?'s':'t',total=even?length:ms;
    const fit=path.mode!=='Recorded',span=fit?duration:ms;
    const t=span>0?clamp(elapsed/span,0,1)*total:0;
    let l=0,h=pts.length-1;
    while(h-l>1){const m=(l+h)>>1;if(pts[m][key]<t)l=m;else h=m;}
    const a=pts[l],b=pts[h],v=b[key]-a[key],u=v?(t-a[key])/v:0;
    const mix=k=>a[k]+(b[k]-a[k])*u;
    const dx=b.x-a.x,dy=b.y-a.y;
    return {x:mix('x'),y:mix('y'),pressure:mix('p'),distance:mix('s'),
      speed:v&&elapsed>=0&&elapsed<=span&&span>0?Math.hypot(dx,dy)*1000*total/(v*span):0,
      direction:Math.atan2(dy,dx)*180/Math.PI};
  }
  function project(rect,w,h,x,y){
    const scale=Math.min(rect.width/w,rect.height/h);
    return [clamp((x-rect.left-rect.width/2)/scale+w/2,0,w),clamp((y-rect.top-rect.height/2)/scale+h/2,0,h)];
  }
  // Walk the polyline backwards in equal pixel steps. Age comes from stage
  // time, so stationary tails die out and a fast move cannot leave holes.
  function stamps(points,b,now){
    const out=[];
    let step=0;
    for(let i=points.length-1;i>0&&out.length<1024;i--){
      const a=points[i],z=points[i-1],dx=z.x-a.x,dy=z.y-a.y,L=Math.hypot(dx,dy);
      if(!L)continue;
      for(;step<L&&out.length<1024;step+=b.spacing){
        const u=step/L,t=a.t+(z.t-a.t)*u,k=(now-t)/b.life;
        if(k>=1)return out;
        const p=b.pressure?a.p+(z.p-a.p)*u:1;
        const offset=b.spread*k*b.life/1000*Math.sin(t*12.971);
        out.push({x:a.x+u*dx+offset*dy/L,y:a.y+u*dy-offset*dx/L,
          scale:(.15+.85*p)*(1-k*.9),progress:k,glow:(1-k)*p,alpha:1,visible:true});
      }
      step-=L;
    }
    return out;
  }
  return {live:new WeakMap(),modes,limit,validate,stroke,brush,append,prepare,sample,project,stamps};
})();
if(typeof module!=='undefined')module.exports=Paths;
