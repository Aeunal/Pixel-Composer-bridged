'use strict';
// Desktop-only settings travel with an imported node, including into worker snapshots.
// No project names, preview images or executable desktop expressions are used.
const Fidelity=(()=>{
  const tau=2*Math.PI,fract=t=>t-Math.floor(t),clamp=t=>Math.max(0,Math.min(1,t));
  const rgb=v=>[v&255,(v>>>8)&255,(v>>>16)&255,v>>>24];
  const hex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)).concat(255);
  function gradient(s){
    try{
      const keys=JSON.parse(s).keys;
      if(Array.isArray(keys)&&keys.length<=128&&keys.every(k=>Number.isFinite(k.time)&&Number.isFinite(k.value)))
        return keys.map(k=>[k.time,k.value]).sort((a,b)=>a[0]-b[0]);
    }catch{}
    return [];
  }
  function lut(keys,a,b){
    if(!Array.isArray(keys))return;
    const stops=keys.slice(0,128).filter(k=>Number.isFinite(k?.[0])&&Number.isFinite(k[1])).map(([t,v])=>[t,rgb(v)]);
    if(!stops.length)return;
    if(a)stops[0][1].splice(0,3,...a.slice(0,3));
    if(b&&stops.length>1)stops.at(-1)[1].splice(0,3,...b.slice(0,3));
    let j=0;
    return Array.from({length:256},(_,i)=>{
      while(j+1<stops.length&&stops[j][0]<i/255)j++;
      const [s,x]=stops[Math.max(j-1,0)],[t,y]=stops[j],m=clamp((i/255-s)/(t-s||1));
      return x.map((v,k)=>Math.round(v+(y[k]-v)*m));
    });
  }
  function configure(n,src,v,dims,local){
    const p=n.p,set=params=>n.renderParams=params;
    const point=i=>dims.map((d,k)=>v(i)?.[k]/(src.inputs[i]?.unit?1:d));
    const number=(i,def)=>Number.isFinite(v(i))?v(i):def;
    switch(n.type){
      case 'gradient_stops':set({shift:number(5,0),scale:number(9,1)});break;
      case 'threshold':if(!v(1)&&v(7))set({alpha:true});break;
      case 'adjust':if(v(14)===3&&v(7)>0)set({tint:v(6),amount:v(7)});break;
      case 'level':if(Array.isArray(v(12)))set({range:v(12)});break;
      case 'mirror':if(Array.isArray(v(1)))set({origin:point(1),rotation:number(2,0)+(v(5)?180:0),both:v(4)});break;
      case 'region_fill':if(Array.isArray(v(2)))set({palette:v(2).slice(0,256)});break;
      case 'sdf':if(v(2)===1)set({distance:number(3,1)});break;
      case 'gear':set({local});break;
      case 'shape_fast':
        if(src.type==='Node_Shape')set({bg:v(1)==1?v(11):null,height:!!v(12),levels:v(20),opacity:v(37),scale:number(28,1),corner:v(9),range:v(8),local});
        break;
      case 'ramp':if(typeof v(1)==='string')set({keys:gradient(v(1))});break;
      case 'poster':if(v(2)&&Array.isArray(v(1)))set({colors:v(1).filter(Number.isFinite).slice(0,256)});break;
      case 'color_remove':
        if(Array.isArray(v(1))){p.tolerance=Math.round(100*clamp(number(2,.1)));set({invert:!!v(6)});}break;
      case 'grid':if(Array.isArray(v(2))&&v(10)!==3)set({origin:point(1),cell:point(2),gap:number(3,.2),shift:number(8,0),
        axis:v(9),seed:v(11),keys:gradient(v(5)),size:p.size});break;
      case 'stripes':if(Number.isFinite(v(1)))set({period:v(1)/(src.inputs[1].unit?1:local[0]),size:p.size,
        origin:point(4),ratio:number(10,.5),progress:number(17,0),mode:v(3),coloring:v(6),keys:gradient(v(7))});break;
      case 'polar':set({tile:v(12),swap:v(10),invert:v(5),twist:number(14,0)});break;
      case 'transform':if(Array.isArray(v(6)))set({anchor:v(3),ratio:v(6)[1]/(v(6)[0]||1),tile:v(7)===1});break;
      case 'blend':if(Array.isArray(v(14))||p.mode==='Multiply')set({offset:point(14)});break;
      case 'smear':if(Number.isFinite(v(1))){
        p.size=Math.max(1,Math.min(128,Math.round(dims[0]*v(1))));set({invert:v(14),alpha:v(11),mode:v(16)});
      }break;
      case 'padding':if(Array.isArray(v(1)))set({pad:v(1).slice(0,4)});break;
      case 'outline':if(v(1)===0)set({auto:true});break;
      case 'pixel_cloud':set({keys:gradient(v(11))});break;
    }
  }
  function render(n,w,h,src,fg,extra,reuse,process){
    const {p,type,renderParams:r={}}=n;
    const native=(t=type,a=src,b=fg,params=p)=>process({...n,type:t,renderParams:null,p:params},w,h,a,b,reuse);
    const buf=()=>reuse?reuse.fill(0):new Uint8ClampedArray(w*h*4);
    const at=(u,v)=>u>=0&&u<1&&v>=0&&v<1?4*(Math.floor(v*h)*w+Math.floor(u*w)):-1;
    const copy=(out,i,s,j)=>{if(j>=0){out[i]=s[j];out[i+1]=s[j+1];out[i+2]=s[j+2];out[i+3]=s[j+3];}};
    const angle=p.angle*tau/360,co=Math.cos(angle),si=Math.sin(angle);
    const mean=(s,k)=>(s[k]+s[k+1]+s[k+2])/3;
    if(type==='radial_repeat'){
      const out=buf();
      // Transform the nonempty bounding box of each stamp, then sample back
      // into it. Transparent padding does not multiply the work per copy.
      let l=w,t=h,right=-1,bottom=-1;
      for(let y=0,i=3;y<h;y++)for(let x=0;x<w;x++,i+=4)if(src[i]){
        l=Math.min(l,x);t=Math.min(t,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
      }
      if(right<0)return out;
      for(let j=0;j<p.count;j++){
        const a=j*tau/p.count,theta=angle+(p.align==='Radial'?a:0),C=Math.cos(theta),S=Math.sin(theta);
        const cx=w*(p.x+p.rx*Math.cos(a))/100,cy=h*(p.y-p.ry*Math.sin(a))/100;
        const u=(l+right+1-w)/2,v=(t+bottom+1-h)/2;
        const mx=cx+u*C+v*S,my=cy-u*S+v*C;
        const bw=(right-l+1)/2,bh=(bottom-t+1)/2;
        const ex=Math.abs(C)*bw+Math.abs(S)*bh,ey=Math.abs(S)*bw+Math.abs(C)*bh;
        for(let y=Math.max(0,Math.floor(my-ey));y<Math.min(h,my+ey);y++)
          for(let x=Math.max(0,Math.floor(mx-ex));x<Math.min(w,mx+ex);x++){
            const dx=x+.5-cx,dy=y+.5-cy;
            const k=at(.5+(dx*C-dy*S)/w,.5+(dy*C+dx*S)/h);
            if(k<0||!src[k+3])continue;
            const i=4*(x+y*w),alpha=src[k+3]/255,rest=out[i+3]/255*(1-alpha);
            for(let c=0;c<3;c++)out[i+c]=(src[k+c]*alpha+out[i+c]*rest)/(alpha+rest);
            out[i+3]=255*(alpha+rest);
          }
      }
      return out;
    }
    if(type==='lookup'){
      const out=buf();
      for(let i=0;i<src.length;i+=4){
        const k=at(Math.min(1-.5/w,mean(src,i)/255),.5);
        for(let j=0;j<3;j++)out[i+j]=src[i+j]+(fg[k+j]-src[i+j])*p.mix/100;
        out[i+3]=src[i+3]*(1+(fg[k+3]/255-1)*p.mix/100);
      }
      return out;
    }
    if(type==='mirror'){
      const out=buf(),a=r.rotation*tau/360,nx=Math.sin(a),ny=Math.cos(a);
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const u=x+.5,v=y+.5,d=(u-w*r.origin?.[0])*nx+(v-h*r.origin?.[1])*ny;
        const k=d<0||r.both?at((u-2*d*nx)/w,(v-2*d*ny)/h):i;
        copy(out,i,src,k);
        if(r.both)for(let c=0;c<4;c++)out[i+c]+=src[i+c];
      }
      return out;
    }
    if(type==='level'&&r.range){
      const out=native(),[a,b]=Array.isArray(r.range)?r.range:[0,1];
      for(let i=0;i<out.length;i+=4)for(let k=0;k<3;k++)out[i+k]=255*a+(b-a)*out[i+k];
      return out;
    }
    if(type==='adjust'&&r.tint){
      const out=native(),color=rgb(r.tint);
      for(let i=0;i<out.length;i+=4)for(let k=0;k<3;k++)out[i+k]*=1-r.amount*(1-color[k]/255);
      return out;
    }
    if(type==='threshold'&&r.alpha){
      const out=buf();
      for(let i=0;i<src.length;i+=4)if(src[i+3]>=255*p.cut/100){
        copy(out,i,src,i);out[i+3]=255;
      }
      return out;
    }
    if(type==='region_fill'&&Array.isArray(r.palette)&&r.palette.length){
      const out=native(type,src,fg,{...p,a:'#000000',b:'#ffffff'}),colors=r.palette.slice(0,256).map(rgb);
      for(let i=0;i<out.length;i+=4)if(src[i+3])out.set(colors[Math.floor(out[i]*colors.length/256)],i);
      return out;
    }
    if(type==='sdf'&&r.distance){
      const out=native(type,src,fg,{...p,size:Math.max(1,r.distance*w)});
      for(let i=0;i<out.length;i+=4)out[i]=out[i+1]=out[i+2]=Math.min(255,out[i]*2);
      return out;
    }
    if(type==='iso_material'){
      // Trace down through the projected diamond. A texel is a roof only
      // when the next slice lies above its own height, including low roofs.
      const [height,wall]=extra,out=buf(),max=p.depth-1,ref=p.base||p.depth;
      if(!height||!wall)return out;
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const u=(x+.5)/w,dx=u-.5;
        for(let z=max;z>=0;z--){
          const dy=(2*y+1-h-ref+2*z)/w;
          const j=at(.5+dx+dy,.5-dx+dy);
          if(j<0||!src[j+3])continue;
          const elevation=mean(height,j)*height[j+3]*max/65025;
          if(z>elevation)continue;
          if(z+1>elevation)copy(out,i,fg,j);
          else{
            const k=at(fract(u-p.angle/360),Math.min(1-.5/h,1-z/max));
            copy(out,i,wall,k);out[i+3]=out[i+3]*src[j+3]/255;
          }
          if(out[i+3])break;
        }
      }
      return out;
    }
    if(type==='gear'){
      const out=buf(),fill=hex(p.color),root=1-p.height/100,step=tau/p.sides;
      const W=r.local?.[0]||w,H=r.local?.[1]||h;
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const a=((Math.floor((x+.5)*W/w)+.5)*100/W-p.x)/p.w;
        const b=((Math.floor((y+.5)*H/h)+.5)*100/H-p.y)/p.h;
        const radius=Math.hypot(a,b);
        if(radius<root*p.inner/100)continue;
        const t=(fract((Math.atan2(b,a)+angle)/step+.5)-.5)*step,along=radius*Math.cos(t);
        const width=p.tooth/100*(1-p.taper/100*clamp((along-root)/(1-root)));
        if(radius<=root||along<=1&&Math.abs(radius*Math.sin(t))<=width)out.set(fill,i);
      }
      return out;
    }
    if(type==='shape_fast'){
      const out=native(),bg=Number.isFinite(r.bg)?rgb(r.bg):null;
      if(bg||r.height||p.shape==='Pie'||r.corner)for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const u=((x+.5)*100/w-p.x)/p.w,v=((y+.5)*100/h-p.y)/p.h;
        if(p.shape==='Pie'&&Array.isArray(r.range)){
          const t=fract((-Math.atan2(v,u)-angle)/tau-r.range[0]/360);
          if(t<fract((r.range[1]-r.range[0])/360)&&u*u+v*v<=1)out.set(hex(p.color),i);
          else out.fill(0,i,i+4);
        }
        if(p.shape==='Rectangle'&&r.corner>0){
          const corner=Math.min(1,r.corner);
          if(Math.hypot(Math.max(0,Math.abs(u)-1+corner),Math.max(0,Math.abs(v)-1+corner))>corner)out[i+3]=0;
        }
        if(!out[i+3]){if(bg)out.set(bg,i);continue;}
        if(r.height){
          const a=((x+.5)*100/w-p.x)/p.w,b=((y+.5)*100/h-p.y)/p.h;
          const distance=p.shape==='Ellipse'?Math.hypot(a,b):Math.max(Math.abs(a),Math.abs(b));
          const lo=r.levels?.[0]??0,hi=r.levels?.[1]??1;
          const t=clamp(((1-distance)*(r.scale||1)-lo)/(hi-lo||1));
          if(r.opacity)out[i+3]*=t;
          else for(let k=0;k<3;k++)out[i+k]*=t;
        }
      }
      return out;
    }
    if(type==='blend'){
      const dx=Math.round(((r.offset?.[0]??.5)-.5)*w)||0,dy=Math.round(((r.offset?.[1]??.5)-.5)*h)||0;
      if(dx||dy)fg=process({type:'offset',p:{dx,dy,edge:'Clear'}},w,h,fg);
      if(p.mode!=='Multiply')return native(type,src,fg);
      const out=buf(),mix=p.opacity/100;
      for(let i=0;i<out.length;i+=4){
        for(let k=0;k<4;k++)out[i+k]=src[i+k]*(1-mix+mix*fg[i+k]/255);
        if(p.alpha==='Keep background')out[i+3]=src[i+3];
      }
      return out;
    }
    if(type==='poster'&&Array.isArray(r.colors)&&r.colors.length){
      const palette=r.colors.slice(0,256).map(rgb),out=buf(),cache=new Map();
      for(let i=0;i<src.length;i+=4){
        if(!src[i+3])continue;
        const code=src[i]*65536+src[i+1]*256+src[i+2];
        let hit=cache.get(code);
        if(!hit){
          let best=Infinity;
          for(const c of palette){
            const d=(src[i]-c[0])**2+(src[i+1]-c[1])**2+(src[i+2]-c[2])**2;
            if(d<best){hit=c;best=d;}
          }
          if(cache.size<8192)cache.set(code,hit);
        }
        for(let k=0;k<3;k++)out[i+k]=src[i+k]+(hit[k]-src[i+k])*p.mix/100;
        out[i+3]=src[i+3];
      }
      return out;
    }
    if(type==='color_remove'&&r.invert)return native('color_select');
    if(type==='ramp'){
      const colors=lut(r.keys,hex(p.a),hex(p.b));if(!colors)return native();
      const out=buf();
      for(let i=0;i<src.length;i+=4){
        const c=colors[Math.round(mean(src,i))];
        for(let k=0;k<3;k++)out[i+k]=src[i+k]+(c[k]-src[i+k])*p.mix/100;
        out[i+3]=src[i+3]*(1+(c[3]/255-1)*p.mix/100);
      }
      return out;
    }
    if(type==='grid'||type==='stripes'){
      const a=hex(p.a),b=hex(p.b),colors=lut(r.keys),out=buf();
      const width=p.size===r.size?(r.cell?.[0]||r.period):p.size/w;
      const ox=r.origin?.[0]||0,oy=r.origin?.[1]||0;
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        let u=(x+.5)/w-ox,v=(y+.5)/h-oy;
        if(type==='grid'){
          u/=width;v/=r.cell?.[1]||width;
          if(r.axis)v+=Math.floor(u)*r.shift;else u+=Math.floor(v)*r.shift;
          const t=fract(Math.sin(Math.floor(u)*43+Math.floor(v)*73+r.seed)*4596);
          const c=colors?.[Math.floor(256*t)]||a;
          const gap=r.gap*p.width*Math.min(width*w,r.cell?.[1]*h);
          out.set(fract(u)*width*w<gap||fract(v)*r.cell?.[1]*h<gap?b:c,i);
        }else{
          const z=(u*co-v*si*h/w)/width,t=fract(z+r.progress);
          if(r.mode===1){
            const m=.5+.5*Math.sin(t*tau);
            for(let k=0;k<4;k++)out[i+k]=a[k]+(b[k]-a[k])*m;
          }else if(colors&&(r.coloring===2||r.mode===2)){
            const shade=r.mode===2?t:fract(Math.sin(Math.floor(z)*46.2)*9853);
            out.set(colors[Math.floor(255*shade)]||a,i);
          }else out.set(t>=r.ratio+.001?a:b,i);
        }
      }
      return out;
    }
    if(type==='polar'||type==='transform'||type==='padding'){
      const out=buf();
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const u=(x+.5)/w,v=(y+.5)/h,dx=u-p.x/100,dy=v-p.y/100;
        let a,b;
        if(type==='polar'){
          const dist=r.invert?u:Math.hypot(dx,dy);
          const t=(r.invert?v*tau:Math.atan2(dy,-dx)+Math.PI)-angle+dist*r.twist;
          a=(r.invert?Math.cos(t)*dist:dist)*(r.tile?.[0]||1)+(r.invert?p.x/100:0);
          b=(r.invert?Math.sin(t)*dist:t/tau)*(r.tile?.[1]||1)+(r.invert?p.y/100:0);
          if(r.swap)[a,b]=[b,a];
          a=fract(a);b=fract(b);
        }else if(type==='padding'){
          const pad=r.pad||[];
          a=(u*(w+pad[0]+pad[2])-pad[0])/w;b=(v*(h+pad[1]+pad[3])-pad[1])/h;
        }else{
          a=(r.anchor?.[0]??.5)+(dx*co-dy*h/w*si)*100/p.scale;
          b=(r.anchor?.[1]??.5)+(dy*co+dx*w/h*si)*100/p.scale/(r.ratio||1);
          if(r.tile){a=fract(a);b=fract(b);}
        }
        copy(out,i,src,at(a,b));
      }
      return out;
    }
    if(type==='smear'&&r.invert){
      const out=buf();
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        for(let z=p.size;z>0;z--){
          const j=at((x+.5+z*co)/w,(y+.5-z*si)/h);
          if(j<0||mean(src,j)*src[j+3]+1<65025*z/p.size)continue;
          const intensity=255*(r.mode===1?z*65025/(p.size*mean(src,j)*src[j+3]):z/p.size);
          out[i]=out[i+1]=out[i+2]=r.alpha?255:intensity;out[i+3]=r.alpha?intensity:255;break;
        }
      }
      return out;
    }
    if(type==='pixel_cloud'){
      const colors=lut(r.keys),out=native();
      if(colors)for(let i=0;i<out.length;i+=4)if(out[i+3])out.set(colors[i*31%255],i);
      return out;
    }
    if(type==='outline'&&r.only){
      const out=buf(),c=hex(p.color),radius=p.width;
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const inside=!!src[i+3];
        if(inside?p.position==='Outside':p.position==='Inside')continue;
        scan:for(let v=-radius;v<=radius;v++)for(let u=-radius;u<=radius;u++){
          if(u*u+v*v>radius*radius)continue;
          const j=at((x+u+.5)/w,(y+v+.5)/h);
          if((j>=0&&!!src[j+3])!==inside){out.set(c,i);break scan;}
        }
      }
      return out;
    }
    return null;
  }
  return {configure,render};
})();
if(typeof module!=='undefined')module.exports=Fidelity;
