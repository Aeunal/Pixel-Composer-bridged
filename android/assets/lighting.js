'use strict';
// Additive RGB is not another alpha layer. Keep the two planes private while
// exposing straight RGBA to existing consumers, image tools and file encoders.
// Falloff and resolve conventions match Patch PixelFX (MIT, see pixelfx/LICENSE).
const Lighting=(()=>{
  const planes=new WeakMap();
  const generators=['radial_light','segment_light','ring_light'];
  const maps=['transform','tile','wave','sheet','offset','mosaic','mirror'];
  const active=t=>generators.includes(t)||t==='light_pass'||t==='light_mask';
  const split=surface=>planes.get(surface);
  const has=surface=>planes.has(surface);
  const bytes=surface=>surface.byteLength*(has(surface)?3:1);
  function clone(src){
    const out=src.slice();
    if(has(src))planes.set(out,split(src));
    return out;
  }
  // A transparent export uses the strongest light channel to raise coverage,
  // then unpremultiplies the combined energy. Never darken an opaque receiver.
  function resolve(base,light,out){
    out??=new Uint8ClampedArray(base.length);
    for(let i=0;i<base.length;i+=4){
      const a=base[i+3],peak=Math.max(light[i],light[i+1],light[i+2]);
      if(!peak){
        out[i]=base[i];out[i+1]=base[i+1];out[i+2]=base[i+2];out[i+3]=a;
        continue;
      }
      const coverage=Math.max(peak,a);
      for(let j=i;j<i+3;j++)out[j]=a===255?base[j]+light[j]:(base[j]*(a/255)+light[j])/(coverage/255);
      out[i+3]=coverage;
    }
    return out;
  }
  function pack(base,light,reuse){
    const out=resolve(base,light,reuse);
    planes.set(out,{base,light});
    return out;
  }
  // Coordinates are continuous and sampled at pixel centers. Clip the loop,
  // not the projected endpoints. Truncate each contribution before stacking.
  function emit(light,w,h,kind,x,y,radius,rgb,power,x2=x,y2=y,ring=0){
    if(radius<1||power<=0.004)return;
    const segment=kind==='segment_light',circle=kind==='ring_light';
    const reach=radius+(circle?ring:0),dx=x2-x,dy=y2-y,len=dx*dx+dy*dy||1e-9;
    const left=Math.max(0,Math.floor(Math.min(x,x2)-reach)),right=Math.min(w-1,Math.ceil(Math.max(x,x2)+reach));
    const top=Math.max(0,Math.floor(Math.min(y,y2)-reach)),bottom=Math.min(h-1,Math.ceil(Math.max(y,y2)+reach));
    for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++){
      const u=col+0.5-x,v=row+0.5-y;
      let d;
      if(segment){
        const t=Math.max(0,Math.min(1,(u*dx+v*dy)/len));
        const a=x+dx*t-(col+0.5),b=y+dy*t-(row+0.5);
        d=Math.sqrt(a*a+b*b)/radius;
      }else if(circle)d=Math.abs(Math.hypot(u,v)-ring)/radius;
      else{
        const a=u/radius,b=v/radius;
        d=Math.sqrt(a*a+b*b);
      }
      if(d>=1)continue;
      const k=(1-d)*(1-d)*power;
      if(k<=0.004)continue;
      const i=(row*w+col)*4;
      for(let c=0;c<3;c++)light[i+c]=Math.floor(Math.min(255,light[i+c]+rgb[c]*k));
      light[i+3]=255;
    }
  }
  function source(n,w,h,reuse){
    const p=n.p,[f,total]=n.fieldClock||[0,1];
    const sx=(p.origin==='Canvas center'?Math.floor(w/2):0)+(['Pixel center','Column center'].includes(p.align)?0.5:0);
    const sy=(p.origin==='Canvas center'?Math.floor(h/2):0)+(['Pixel center','Row center'].includes(p.align)?0.5:0);
    const wave=Math.sin(f/total*Math.PI*2*p.cycles+p.phase*Math.PI/180);
    const power=p.intensity/100*(1-p.pulse/200+p.pulse/200*wave);
    const light=new Uint8ClampedArray(w*h*4);
    const rgb=[1,3,5].map(i=>parseInt(p.color.slice(i,i+2),16));
    emit(light,w,h,n.type,p.x+sx,p.y+sy,p.radius,rgb,power,(p.x2??p.x)+sx,(p.y2??p.y)+sy,p.ring);
    return pack(new Uint8ClampedArray(light.length),light,reuse);
  }
  function process(n,w,h,src,fg,reuse,plain){
    const p=n.p,a=split(src),b=split(fg);
    if(generators.includes(n.type))return source(n,w,h,reuse);
    if(n.type==='light_mask'){
      if(!a)return src.slice();
      const light=a.light.slice(),mask=split(fg)?.base||fg;
      for(let i=0;i<light.length;i+=4){
        const opacity=mask[i+3]/255;
        const k=1-(p.channel==='Alpha'?opacity:1-opacity)*p.strength/100;
        if(k<=0){light.fill(0,i,i+4);continue;}
        for(let j=i;j<i+3;j++)light[j]=Math.floor(light[j]*k);
      }
      return pack(a.base.slice(),light,reuse);
    }
    if(n.type==='light_pass'){
      const base=a?.base||src;
      if(p.view==='Base')return base.slice();
      const light=a?a.light.slice():new Uint8ClampedArray(src.length);
      for(let i=0;i<light.length;i+=4){
        for(let k=i;k<i+3;k++)light[k]=light[k]*p.gain/100;
        if(p.view==='Light')light[i+3]=255;
      }
      if(p.view==='Light')return light;
      return p.view==='Flatten'?resolve(base,light,reuse):pack(base.slice(),light,reuse);
    }
    if(n.type==='blend'&&(a||b)&&!n.renderParams){
      const base=plain(n,w,h,a?.base||src,b?.base||fg);
      const light=new Uint8ClampedArray(base.length),k=p.opacity/100;
      for(let i=0;i<light.length;i+=4){
        for(let j=i;j<i+3;j++)light[j]=(a?a.light[j]:0)+(b?b.light[j]*k:0);
        if(a?.light[i+3]||k&&b?.light[i+3])light[i+3]=255;
      }
      return pack(base,light,reuse);
    }
    if(a&&maps.includes(n.type)&&!n.renderParams)
      return pack(plain(n,w,h,a.base),plain(n,w,h,a.light),reuse);
    if(a&&n.type==='mask'&&!n.renderParams){
      const base=plain(n,w,h,a.base,fg),light=plain(n,w,h,a.light,fg);
      for(let i=0;i<light.length;i+=4){
        for(let j=i;j<i+3;j++)light[j]*=light[i+3]/255;
        if(light[i+3])light[i+3]=255;
      }
      return pack(base,light,reuse);
    }
    // Color-processing and imported desktop filters consume the resolved RGBA.
    return null;
  }
  function probe(E,d,id,x,y){
    if(!d.nodes.some(n=>n.id===id))throw Error('Unknown light probe node');
    if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=d.width||y>=d.height)throw Error('Choose a pixel inside the canvas');
    const out=E.render(d,new Map(),[id]).get(id),pair=split(out),i=4*(y*d.width+x);
    const pixel=v=>Array.from(v.subarray(i,i+4));
    return {node_id:id,x,y,separate:!!pair,base:pixel(pair?.base||out),light:pair?pixel(pair.light).slice(0,3):[0,0,0],rgba:pixel(out)};
  }
  function example(E){
    const d=E.fields.example(E),node=E.node;
    d.title='Laser Bolt · Light study';
    // An editable field and two expressions follow the PixelFX sparkle
    // helper. Include its own changing glow as well as the three main lights.
    const arms='3+round(1.5+0.5*sin(frame/15*4*pi))';
    const star=node(14,'math_field',[],{originX:109,originY:16,size:5});
    star.label='Head glint';
    star.field=['ax = abs(floor(x))','ay = abs(floor(y))','reach = max(ax,ay)',
      'alpha = (reach <= size && min(ax,ay) == 0) || (ax == 1 && ay == 1 && size >= 3)',
      'index = if(reach == 0,7,if(reach > 0.6*size,4,6))'].join('\n');
    star.expressions={size:arms};
    const halo=node(15,'radial_light',[],{x:109,y:16,origin:'Top left',align:'Row center',radius:14,color:'#ffd0d4',intensity:50});
    halo.expressions={radius:'4+2*('+arms+')'};
    d.nodes.push(
      node(2,'segment_light',[],{x:109,y:16,x2:68,y2:16,origin:'Top left',align:'Row center',radius:9,color:'#d8243a',intensity:40}),
      node(3,'radial_light',[],{x:106,y:16,origin:'Top left',align:'Row center',radius:20,color:'#d8243a',intensity:50,pulse:50,cycles:2}),
      node(4,'radial_light',[],{x:109,y:16,origin:'Top left',align:'Row center',radius:6,color:'#ffffff',intensity:25}),
      node(5,'blend',[17,2]),node(6,'blend',[5,3]),node(7,'blend',[6,4]),node(8,'light_pass',[7]),
      star,halo,node(16,'blend',[1,14]),node(17,'blend',[16,15]));
    d.output=8;d.nodes=E.order(d);
    return d;
  }
  return {pack,split,has,bytes,clone,active,resolve,process,emit,example,probe};
})();
if(typeof module!=='undefined')module.exports=Lighting;
