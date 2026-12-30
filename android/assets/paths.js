'use strict';
// Stage-space samples use relative milliseconds, pixel coordinates and 0..1 pressure.
const Paths=(()=>{
  const modes=['Recorded','Fit clip','Even speed'],limit=4096;
  const clamp=(n,l,h)=>Math.min(h,Math.max(l,n));
  const stroke=()=>({samples:[],mode:'Recorded',smooth:0});
  const orientations=['Fixed','Face travel','Bend trail'];
  const flow=(mode='Bend trail',head=7)=>({mode,head,life:550,pressure:true});
  const brush=()=>({point:'Pivot',life:320,spacing:1,size:3,pressure:true,glow:25,spread:0,
    start:'#fffad9',end:'#f0529c',shape:'Disc'});
  function validate(c,names){
    const check=b=>{if(!b)throw Error('Invalid motion path or trail');};
    const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
    if(c.flow!==undefined){
      const f=c.flow;
      check(f&&orientations.includes(f.mode)&&int(f.life,16,2000)&&int(f.head,1,256)&&typeof f.pressure==='boolean');
      check(c.kind==='graph'||c.kind==='fx'&&!c.actor&&!c.target&&c.backdrop==='none'&&c.role!=='ground'&&c.role!=='backdrop');
      check(f.mode!=='Bend trail'||!c.world);
    }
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
  // Re-use the actual event times, including turns that fell entirely
  // between display frames. While recording, the last pen event is "now".
  function recorded(path,table,elapsed,span){
    const even=path.mode==='Even speed'&&table.length>0;
    const end=sample(path,elapsed,span,table),out=[];
    for(const v of table.pts){
      const t=path.mode==='Recorded'?v.t:span*(even?v.s/table.length:v.t/(table.ms||1));
      if(t>=elapsed)break;
      out.push({x:v.x,y:v.y,t,p:v.p});
    }
    out.push({x:end.x,y:end.y,t:elapsed,p:end.pressure});
    return out;
  }
  // Distances behind the moving pivot, in stage pixels. Keep the head
  // straight, then sample a common spine for paint, light and child points.
  function spine(points,flow,scale,fallback=0){
    const head=points.at(-1),path=[{x:0,y:0,s:0,p:1}],lock=flow.head*scale;
    let length=0,angle=fallback,turned=false,aimed=false;
    for(let i=points.length-2;i>=0;i--){
      const a=points[i+1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy);
      if(!L)continue;
      if(!turned){angle=Math.atan2(-dy,-dx);turned=true;}
      if(!aimed&&Math.hypot(b.x-head.x,b.y-head.y)>=Math.min(6,2*scale)){
        angle=Math.atan2(head.y-b.y,head.x-b.x);aimed=true;
      }
      const u=b.t>=head.t-flow.life?1:clamp((a.t-head.t+flow.life)/(a.t-b.t||1),0,1);
      if(!u)break;
      length+=L*u;
      path.push({x:a.x+dx*u-head.x,y:a.y+dy*u-head.y,s:length,p:a.p+u*(b.p-a.p)});
      if(u<1||length>4096)break;
    }
    const co=Math.cos(angle),si=Math.sin(angle),end=Math.max(lock,length);
    function at(s){
      if(s<=lock||path.length===1)return {s,x:-s*co,y:-s*si,w:1};
      let l=0,r=path.length-1;
      while(l+1<r){const m=(l+r)>>1;if(path[m].s<=s)l=m;else r=m;}
      const a=path[l],b=path[r],u=clamp((s-a.s)/(b.s-a.s),0,1);
      const k=clamp((s-lock)/Math.max(2,lock),0,1);
      const w=flow.pressure?1-.82*k*(1-(a.p+(b.p-a.p)*u)):1;
      return {s,x:(a.x+(b.x-a.x)*u)*k-s*co*(1-k),y:(a.y+(b.y-a.y)*u)*k-s*si*(1-k),w};
    }
    function section(s){
      const p=at(s);
      const delta=Math.max(2,scale*2),a=at(s-delta),b=at(Math.min(end,s+delta));
      const dx=a.x-b.x,dy=a.y-b.y,L=Math.hypot(dx,dy);
      if(s<=lock||L<.001)return {...p,nx:-si,ny:co};
      return {...p,nx:-dy/L*p.w,ny:dx/L*p.w};
    }
    return {angle,lock,end,section};
  }
  function axis(pos){
    const {c,time,px,py,state}=pos,[dx,dy]=state.shift||[0,0];
    const a=c.rotation*Math.PI/180+(c.flip?Math.PI:0);
    const co=Math.cos(a),si=Math.sin(a),scale=time.scale;
    const mirror=c.kind==='graph'&&c.flip;
    return {
      local(x,y){
        const u=(x-px+dx)*scale,v=(y-py+dy)*scale;
        return [-u*co+v*si,u*si+v*co];
      },
      source(s,v){
        const x=px-dx+(-s*co+v*si)/scale,y=py-dy+(s*si+v*co)/scale;
        return [mirror?state.ctx.canvas.width-x:x,y];
      }
    };
  }
  function warpedPoint(pos,x,y){
    const [s,v]=axis(pos).local(x,y),p=pos.spine.section(Math.min(s,pos.spine.end));
    return [pos.x+p.x+v*p.nx,pos.y+p.y+v*p.ny];
  }
  // Rasterize a strip of adjacent textured quads. Inverse sampling at
  // destination pixel centres avoids gaps when turning or magnifying.
  // Draw from tail to nose so older turns never cover the projectile.
  function warp(pos,base,light,width,height){
    const {spine:r,state,x,y,time}=pos,{width:w,height:h}=state.ctx.canvas;
    const src=new Uint32Array(base.buffer,base.byteOffset,w*h);
    const glow=light&&new Uint32Array(light.buffer,light.byteOffset,w*h);
    const {local,source}=axis(pos);
    let left=w,top=h,right=0,bottom=0;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const k=j*w+i;
      if(!(src[k]>>>24)&&!(glow&&glow[k]&0xffffff))continue;
      left=Math.min(i,left);right=Math.max(i+1,right);top=Math.min(j,top);bottom=Math.max(j+1,bottom);
    }
    if(!right)return null;
    let front=0,back=0,lo=Infinity,hi=-Infinity;
    for(const i of [left,right])for(const j of [top,bottom]){
      const [s,v]=local(pos.c.kind==='graph'&&pos.c.flip?w-i:i,j);
      front=Math.min(front,s);back=Math.max(back,s);lo=Math.min(lo,v);hi=Math.max(hi,v);
    }
    // Give the head's halo room to fall off even with no travelled tail.
    // Paint still stops at the release point.
    const halo=Math.min(24*time.scale,Math.max(0,r.lock+24*time.scale-r.end));
    const sections=[],last=Math.min(back,r.end+(glow?halo:0));
    let x0=width,y0=height,x1=0,y1=0;
    function add(s){
      const p=r.section(Math.min(s,r.end));
      if(s>r.end){
        p.x-=(s-r.end)*p.ny/p.w;p.y+=(s-r.end)*p.nx/p.w;
      }
      const edge=v=>{
        const u=x+p.x+p.nx*v,b=y+p.y+p.ny*v;
        x0=Math.min(x0,Math.floor(u));y0=Math.min(y0,Math.floor(b));
        x1=Math.max(x1,Math.ceil(u));y1=Math.max(y1,Math.ceil(b));
        return {x:u,y:b,s,v};
      };
      sections.push([edge(lo),edge(hi)]);
    }
    add(front);
    if(last>r.lock)add(r.lock);
    const step=Math.max(2,time.scale*2,last/192);
    for(let s=r.lock+step;s<last;s+=step)add(s);
    add(last);
    x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(width,x1);y1=Math.min(height,y1);
    const W=x1-x0,H=y1-y0;
    if(W<=0||H<=0)return null;
    const out=new Uint32Array(W*H),emit=glow&&new Uint32Array(W*H);
    const [ax,ay]=source(0,0),[bx,by]=source(1,0),[cx,cy]=source(0,1);
    const fade=Math.min(8*time.scale,r.end*.45),round=clamp(1-(r.end-r.lock)/(12*time.scale),0,1);
    function triangle(a,b,c){
      const ux=b.x-a.x,uy=b.y-a.y,vx=c.x-a.x,vy=c.y-a.y,det=ux*vy-uy*vx;
      if(Math.abs(det)<1e-8)return;
      const l=Math.max(x0,Math.floor(Math.min(a.x,b.x,c.x))),t=Math.max(y0,Math.floor(Math.min(a.y,b.y,c.y)));
      const right=Math.min(x1,Math.ceil(Math.max(a.x,b.x,c.x))),bottom=Math.min(y1,Math.ceil(Math.max(a.y,b.y,c.y)));
      for(let j=t;j<bottom;j++)for(let i=l;i<right;i++){
        const dx=i+.5-a.x,dy=j+.5-a.y;
        const m=(dx*vy-dy*vx)/det,n=(ux*dy-uy*dx)/det;
        if(m< -1e-7||n< -1e-7||m+n>1.0000001)continue;
        const s=a.s+m*(b.s-a.s)+n*(c.s-a.s),v=a.v+m*(b.v-a.v)+n*(c.v-a.v);
        const X=Math.floor(ax+(bx-ax)*s+(cx-ax)*v+1e-7),Y=Math.floor(ay+(by-ay)*s+(cy-ay)*v+1e-7);
        if(X<0||Y<0||X>=w||Y>=h)continue;
        const q=Y*w+X,k=(j-y0)*W+i-x0;
        const cap=round&&s>0?s+round*(Math.hypot(s,v)-s):s;
        const f=clamp((r.end-cap)/fade,0,1);
        const rgba=src[q],alpha=rgba>>>24;
        if(alpha&&f>0)out[k]=(rgba&0xffffff)|(Math.round(alpha*f)<<24);
        if(emit){
          const z=glow[q];
          if(z&0xffffff){
            // Some source sheets crop a soft halo at their outer edge.
            // Feather the clipped light only, leaving opaque pixels crisp.
            const edge=Math.min(X+.5,Y+.5,w-X-.5,h-Y-.5);
            const weight=alpha||w<20||h<20?1:Math.min(1,edge/12);
            const g=clamp((r.end+halo-s)/(fade+halo),0,1)*weight*weight*(3-2*weight);
            emit[k]=g===1?z:0xff000000|((z&255)*g)|((((z>>>8)&255)*g)<<8)|((((z>>>16)&255)*g)<<16);
          }
          else if(alpha===255)emit[k]=0;
        }
      }
    }
    for(let i=sections.length-1;i>0;i--){
      const [a,b]=sections[i],[c,d]=sections[i-1];
      triangle(a,b,c);triangle(c,b,d);
    }
    return {x:x0,y:y0,width:W,height:H,base:new Uint8ClampedArray(out.buffer),light:emit&&new Uint8ClampedArray(emit.buffer)};
  }
  return {orientations,flow,recorded,spine,warp,warpedPoint,live:new WeakMap(),modes,limit,validate,stroke,brush,append,prepare,sample,project,stamps};
})();
if(typeof module!=='undefined')module.exports=Paths;
