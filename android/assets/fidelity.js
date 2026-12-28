'use strict';
// Desktop-only settings travel with an imported node, including into worker snapshots.
// No project names, preview images or executable desktop expressions are used.
const Fidelity=(()=>{
  const raster=typeof module==='undefined'?Raster:require('./raster.js');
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
  function gradientMode(value){
    try{return JSON.parse(value).type|0;}catch{return 0;}
  }
  // sh_colorize evaluates the selected color space between adjacent stops.
  // Keep the nonlinear transforms in the 256-entry table, outside the pixel loop.
  function cone(color){
    const [r,g,b]=color.slice(0,3).map(x=>(x/255)**2.2);
    return [Math.cbrt(.412165612*r+.536275208*g+.0514575653*b),
      Math.cbrt(.211859107*r+.6807189584*g+.107406579*b),
      Math.cbrt(.0883097947*r+.2818474174*g+.6302613616*b)];
  }
  function hsv([r,g,b]){
    const max=Math.max(r,g,b),delta=max-Math.min(r,g,b);
    const hue=!delta?0:max===r?(g-b)/delta:max===g?2+(b-r)/delta:4+(r-g)/delta;
    return [fract(hue/6),max?delta/max:0,max];
  }
  function lut(keys,a,b,mode=0){
    if(!Array.isArray(keys))return;
    const stops=keys.slice(0,128).filter(k=>Number.isFinite(k?.[0])&&Number.isFinite(k[1])).map(([t,v])=>[t,rgb(v)]);
    if(!stops.length)return;
    if(a)stops[0][1].splice(0,3,...a.slice(0,3));
    if(b&&stops.length>1)stops.at(-1)[1].splice(0,3,...b.slice(0,3));
    const cones=mode===3?stops.map(s=>cone(s[1])):null;
    const hues=mode===2||mode===5?stops.map(k=>hsv(k[1])):null;
    let j=0;
    return Array.from({length:256},(_,i)=>{
      while(j+1<stops.length&&stops[j][0]<i/255)j++;
      const [s,x]=stops[Math.max(j-1,0)],[t,y]=stops[j],m=clamp((i/255-s)/(t-s||1));
      if(mode===1)return m===1?y:x;
      if(hues&&j>0){
        const [h,sat,v]=hues[j-1],[h1,s1,v1]=hues[j];
        let delta=fract(h1-h+.5)-.5;
        if(mode===5)delta-=Math.sign(delta);
        return [0,2/3,1/3].map(offset=>{
          const wave=clamp(Math.abs(fract(h+delta*m+offset)*6-3)-1);
          return Math.round((v+(v1-v)*m)*(1+(wave-1)*(sat+(s1-sat)*m)));
        }).concat(Math.round(x[3]+(y[3]-x[3])*m));
      }
      if(mode===4||mode===6){
        const l=Math.max(...x.slice(0,3)),r=Math.max(...y.slice(0,3));
        return x.map((a,k)=>{
          const b=y[k];
          if(k===3)return Math.round(a+(b-a)*m);
          if(mode===4)return Math.round((a**2.2*(1-m)+b**2.2*m)**(1/2.2));
          return Math.round((a/(l||1)*(1-m)+b/(r||1)*m)*(l+(r-l)*m));
        });
      }
      if(cones&&j>0&&m>0&&m<1){
        const [l,u,v]=cones[j-1].map((a,k)=>(a+(cones[j][k]-a)*m)**3);
        return [4.0767245293*l-3.3072168827*u+.2307590544*v,
          -1.2681437731*l+2.6093323231*u-.341134429*v,
          -.0041119885*l-.7034763098*u+1.7068625689*v].map(c=>Math.round(255*clamp(c)**(1/2.2)))
          .concat(Math.round(x[3]+(y[3]-x[3])*m));
      }
      return x.map((v,k)=>Math.round(v+(y[k]-v)*m));
    });
  }
  function configure(n,src,v,dims,local){
    const p=n.p,set=params=>n.renderParams=params;
    const point=i=>dims.map((d,k)=>v(i)?.[k]/(src.inputs[i]?.unit?1:d));
    const number=(i,def)=>Number.isFinite(v(i))?v(i):def;
    const mapped=(i,def)=>Array.isArray(v(i))&&v(i).length===2&&v(i).every(Number.isFinite)?v(i):number(i,def);
    switch(n.type){
      case 'recursive_subdiv':
        if([0,1].includes(v(4))&&Array.isArray(v(13))&&v(13).length===2&&v(13).every(Number.isFinite)){
          const swatch=c=>'#'+rgb(c).slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('');
          const palette=Array.isArray(v(5))&&v(5).length?v(5).slice(0,256):[0xff000000];
          p.a=swatch(palette[0]);p.b=swatch(v(11));p.width=v(10)?integer(v(12),0,8):0;
          set({sequence:raster.DESKTOP,palette,colorSeed:number(9,0),phase:number(2,0),splits:v(13),source:v(4),
            hue:v(6)||[0,255],saturation:v(7)||[0,255],value:v(8)||[0,255],
            curved:!!src.inputs[12]?.attri?.curved,gapCurve:v(14)});
        }
        break;
      case 'chromatic_aberration':
        if(v(5)===0&&Array.isArray(v(1))&&Number.isFinite(v(2))&&src.inputs[4]?.from_node==null&&src.inputs[7]?.from_node==null){
          const strength=number(2,0);
          p.dx=p.dy=integer(strength,-128,128);
          set({radial:true,center:point(1),strength,initial:p.dx,intensity:number(6,1),steps:integer(v(20),1,16)});
        }
        break;
      case 'noise':
        if(v(2)===0&&Array.isArray(v(9))&&Array.isArray(v(10)))set({grayNoise:true,input:v(9),output:v(10)});
        break;
      case 'perlin':
        if(Array.isArray(v(1))&&v(2)?.[0]>0&&v(2)?.[1]>0){
          p.phase=integer(number(13,0),-3600,3600);
          set({lattice:v(2).slice(0,2),origin:point(1),initialScale:p.scale,tile:!!v(4),rotation:number(11,0),
            uvMix:number(17,1),frequency:mapped(14,2),decay:mapped(15,.5),mode:number(20,0),input:v(21)||[0,1],output:v(22)||[0,1],
            colored:number(6,0),ranges:[v(7),v(8),v(9)]});
        }
        break;
      case 'noise_simplex':
        if(!v(4)&&v(2)?.[0]>0&&v(2)?.[1]>0&&Array.isArray(v(1))){
          const [sx,sy]=point(2);
          set({period:sx,size:p.scale,aspect:sy/sx,origin:point(1),rotation:number(10,0)*tau/360,
            frequency:number(11,2),decay:number(12,.5),tile:!!v(17),mode:number(20,0),
            input:v(18)||[0,1],output:v(19)||[0,1]});
        }
        break;
      case 'curve':
        if(Array.isArray(v(1))){p.amount=0;set({curves:[1,2,3,4,11].map(i=>v(i))});}
        break;
      case 'zigzag':
        if(Number.isFinite(v(1))&&v(1)>0&&Array.isArray(v(2))){
          const period=v(1)/(src.inputs[1].unit?1:local[0]);
          p.size=integer(period*dims[0],1,128);p.width=integer(v(10)*p.size,1,24);
          const color=c=>'#'+rgb(c).slice(0,3).map(x=>x.toString(16).padStart(2,'0')).join('');
          p.a=color(v(3));p.b=color(v(4));
          set({period,size:p.size,width:p.width,origin:point(2),angle:number(8,0),offset:number(14,0),mode:v(5),
            cut:number(10,.5),sx:v(13)?.[0]||1,sy:v(13)?.[1]||1});
        }
        break;
      case 'override_channel':set({sameChannel:v(5)===1});break;
      case 'gradient_stops':set({gradientMode:gradientMode(v(1)),desktopStops:gradient(v(1)),ratio:v(17),radius:number(4,.5),loop:v(7),aspect:v(14),shift:src.inputs[5]?.anim?0:number(5,0),scale:number(9,1)});break;
      case 'fxaa':
        p.strength=integer(100*number(3,1),0,100);
        set({corner:mapped(2,.5),channels:number(4,15),maskMix:number(6,1),invertMask:!!v(7),
          alphaMask:!!src.inputs[5]?.attri?.mask_alpha_only});
        break;
      case 'threshold':
        if(src.inputs.length>=10){
          p.a='#000000';p.b='#ffffff';
          set({brightOn:!!v(1),bright:mapped(2,.5),brightSoft:number(3,0),brightCurve:v(21),useBright:!!src.inputs[3]?.attri?.curved,
            alphaOn:!!v(7),alpha:mapped(8,.5),alphaSoft:number(9,0),alphaCurve:v(22),useAlpha:!!src.inputs[9]?.attri?.curved,
            initial:p.cut,channels:number(10,15),maskMix:number(5,1),invertMask:!!v(11),alphaMask:!!src.inputs[4]?.attri?.mask_alpha_only,
            adaptive:number(15,0),radius:number(16,4),brightInvert:!!v(17),alphaInvert:!!v(18),applyAlpha:Number(v(19)||0),multiply:!!v(20)});
        }break;
      case 'adjust':if([0,3,11].includes(v(14))&&v(7)>0)set({tint:v(6),amount:v(7),replace:v(14)!==3});break;
      case 'vignette':set({exposure:number(2,16),smooth:number(5,0),light:!!v(6),tint:rgb(number(16,0xffffffff))});break;
      case '3d_transform_image':if(v(5)===1)set({orthographic:true});break;
      case 'edge_detect':if(v(1)===3&&Array.isArray(src.attri?.filter))
        set({sides:src.attri.filter.slice(0,9),edge:v(12)!==false,colorMode:v(9)});break;
      case 'displace':if([0,1,2,3,5,6].includes(v(5))&&Array.isArray(v(2))){
        const position=v(2).slice(0,2).map((x,i)=>x*(src.inputs[2].unit&&Math.abs(x)<=1?dims[i]:1));
        p.dx=p.dy=0;p.edge=['Clear','Clamp','Wrap'][v(7)]||'Clear';
        set({mapMode:v(5),strength:mapped(3,1),middle:mapped(4,.5),angle:number(28,0),
          position,separate:!!v(16),maskMix:number(9,1),uvMix:number(23,1),channels:number(12,15),
          alphaOnly:!!src.inputs[8]?.attri?.mask_alpha_only,invertMask:!!v(13),
          curved:!!src.inputs[3]?.attri?.curved,strengthCurve:v(25),
          center:Array.isArray(v(26))?point(26):[.5,.5],iterate:!!v(6),iterations:integer(v(18),1,64),
          blendMode:v(11),mix:number(27,.5),reposition:!!v(20),fade:!!v(19),stopEmpty:!!v(29),repeat:integer(v(21),1,8)});
      }break;
      case 'invert':if(v(7))set({includeAlpha:true});break;
      case 'gray':case 'bw':{
        const scalar=(i,fallback)=>Array.isArray(v(i))?v(i)[0]:number(i,fallback);
        set({brightness:scalar(1,0),contrast:scalar(2,1)});
        break;
      }
      case 'grey_alpha':{
        const curve=v(4);
        set({replace:v(1)!==false&&v(1)!==0,invert:!!v(5),opacity:(number(2,0xffffffff)>>>24)/255,
          modulation:Array.isArray(curve)&&curve.length<=390?curve:null});
        break;
      }
      case 'level':if(Array.isArray(v(12)))set({range:v(12),channels:[2,3,4,5].map(k=>[v(k),v(k+11)])});break;
      case 'mirror':if(Array.isArray(v(1)))set({origin:point(1),rotation:number(2,0)+(v(5)?180:0),both:v(4)});break;
      case 'region_fill':if(Array.isArray(v(2)))set({palette:v(2).slice(0,256),
        // The old Expand toggle predates numeric expansion and uses seed / 100.
        legacySeed:typeof v(14)==='boolean',legacyExpand:typeof v(14)==='boolean'&&v(14),expand:number(14,0),
        inner:!!v(6),original:number(7,0),match:v(11)&&v(8)===0?number(5,0xffffffff):null,tolerance:number(13,.1)});break;
      case 'sdf':if((v(2)===0||v(2)===1)&&v(3)>0&&!v(6)&&!v(13)){
        p.size=integer(v(3)*dims[0],1,128);p.mode='Brightness';p.cut=integer(100*number(15,.5),0,100);
        set({distance:v(3),side:v(2),alpha:!!v(4),invert:!!v(5),initial:p.size});
      }break;
      case 'glow':if(v(10)===1&&!v(12)&&!v(1)&&v(2)>0&&!v(19)){
        p.radius=integer(v(2),1,128);
        set({glow:rgb(v(4)),radius:integer(v(2),1,256),initial:p.radius,draw:v(11),
          curve:src.inputs[3].attri?.curved?v(15):null});
      }break;
      case 'random_shape':
        if(Array.isArray(v(5))&&Array.isArray(v(6))){
          const amount=v(5).slice(0,128);
          p.count=integer(amount[raster.artRandom(p.seed,raster.DESKTOP).index(amount.length)],1,40);
          p.size=integer(Math.min(...dims)*v(6)[1],1,128);p.color='#ffffff';
          set({sequence:raster.DESKTOP,uvMix:number(4,1),amount,initialCount:p.count,initialSize:p.size,weighted:true,aa:integer(v(2),0,3),corners:v(10),polar:v(14),forms:String(v(7)),mirror:String(v(9)),range:v(6),offset:v(8),cut:number(11,0),
            cutSize:number(12,.6),cutOffset:v(13),cutMirror:String(v(15))});
        }
        break;
      case 'erode':if(v(1)>0&&v(11)===0&&v(3))set({radial:true,keepBorder:!!v(2)});break;
      case '2d_extrude':
        if(src.type==='Node_2D_Extrude'&&typeof v(3)==='string'){
          p.strength=100;
          set({keys:gradient(v(3)),highlight:v(5)?v(6):null,amount:v(19),clone:v(4),wrap:v(7)});
        }
        break;
      case '9slice':if(Array.isArray(v(1))&&Array.isArray(v(2)))set({target:v(1),margins:v(2)});break;
      case 'iso_material':set({wallTint:gradient(v(2))});break;
      case 'gear':set({local});break;
      case 'shape_fast':
        if(src.type==='Node_Shape'){
          const scale=number(28,1);
          const box=v(15)===2?[.5,.5,.5,.5]:v(15)===0&&Array.isArray(v(3))?
            v(3).slice(0,4).map((a,i)=>a/(src.inputs[3].unit?1:local[i%2])):[...point(16),...point(17)];
          set({bg:v(1)==1?v(11):null,height:!!v(12),levels:v(20),opacity:v(37),scale,corner:v(9),range:v(8),local,
            bounds:[box[0],box[1],box[2]*scale,box[3]*scale],initial:[p.x,p.y,p.w,p.h,p.inner],
            animatedScale:!!src.inputs[28]?.anim,curve:v(12)?v(29):null,
            inner:number(5,.5),outer:number(13,0),cap:v(30)===1,rotation:number(7,0),line:v(2)==='Line'?[...point(32),...point(33)]:null});
        }
        break;
      case 'ramp':if(typeof v(1)==='string')set({keys:gradient(v(1)),mode:gradientMode(v(1)),multiplyAlpha:!!v(6),
        keepAlpha:v(13)!==false,shift:number(2,0),range:v(14),repeat:v(15)===1});break;
      case 'poster':if(v(2)&&Array.isArray(v(1)))set({colors:v(1).filter(Number.isFinite).slice(0,256),alpha:!!v(6)});break;
      case 'color_replace':if(v(13)===0&&v(4)&&Array.isArray(v(1)))set({others:v(1).slice(1,128),background:number(15,0xff000000)});break;
      case 'color_remove':
        if(Array.isArray(v(1))){p.tolerance=Math.round(100*clamp(number(2,.1)));set({invert:!!v(6)});}break;
      case 'grid':if(Array.isArray(v(2))&&v(10)!==3)set({origin:point(1),cell:point(2),gap:number(3,.2),shift:number(8,0),
        axis:v(9),seed:number(11,0),gradientSeed:number(43,0),gradientShift:number(42,0),keys:gradient(v(5)),size:p.size,uniform:!!v(28),invert:!!v(36),cells:v(2)});
        if(n.renderParams&&v(36)&&v(2)?.[0]>0){p.size=integer(dims[0]/v(2)[0],1,128);n.renderParams.size=p.size;}
        break;
      case 'stripes':if(Number.isFinite(v(1))&&v(1)>0)set({period:v(1)/(src.inputs[1].unit?1:local[0]),size:p.size,
        origin:src.inputs[4]?.anim?[0,0]:point(4),ratio:number(10,.5),progress:number(17,0),mode:v(3),coloring:v(6),seed:number(19,0),gradientShift:number(25,0),keys:gradient(v(7))});break;
      case 'polar':set({tile:v(12),swap:v(10),invert:v(5),twist:number(14,0)});break;
      case 'transform':if(Array.isArray(v(6)))set({anchor:v(3),ratio:v(6)[1]/(v(6)[0]||1),tile:v(7)===1});break;
      case 'blend':if(Array.isArray(v(14))||p.mode==='Multiply')set({offset:point(14),gain:Math.max(1,number(3,1))});break;
      case 'smear':if(Number.isFinite(v(1))){
        p.size=integer(dims[0]*v(1),1,512);
        set({invert:v(14),alpha:v(11),mode:v(16),modulate:number(12,0)});
      }break;
      case 'blobify':
        if(v(2)>0&&v(2)<=12&&v(11)===0&&!v(10)&&!v(12)&&!v(14)){
          p.radius=integer(v(2),1,12);set({rings:true,keep:!!v(13)});
        }
        break;
      case 'padding':if(Array.isArray(v(1))){
        const [right,top,left,bottom]=v(1);
        set({pad:[left,top,right,bottom],fill:v(2)===1?rgb(number(3,0xff000000)):null});
      }break;
      case 'outline':if(src.type==='Node_Outline'&&Number.isFinite(v(1)))set({stroke:true,filter:src.attri?.filter?.length===9?src.attri.filter.map(Boolean):undefined,
        border:number(7,0),crop:!!v(12),highRes:!!v(20),antialias:!!v(6),profile:v(18),threshold:number(19,.5),
        hairline:v(1)===0,start:number(8,0),blend:v(3)?number(4,1):1});break;
      case 'bloom':set({tint:rgb(number(15,0xffffffff)),saturation:number(16,1)});break;
      case 'gaussian':if(src.type==='Node_Blur'&&!v(2)&&!v(3)&&!v(11)&&!v(13))set({gaussian:true});break;
      case 'colors_replace':if(Array.isArray(v(2)))set({alphas:v(2).slice(0,8).map(v=>v>>>24)});break;
      case 'pixel_cloud':p.seed=integer(v(10),0,999999);set({keys:gradient(v(11)),diameter:v(3),
        mode:v(18),mapSeeded:v(6)===2&&uniformCircle(v)});break;
    }
  }
  // Replay the anchored Strand Force and Strand Render chain in source
  // pixels. Hold one set of points per worker. A seek backwards resets it.
  function strandPoints(blades,r,p,w,h){
    const f=r.force,steps=integer(f.quality,0,8),count=integer(r.segments,1,32),stride=count+1;
    const [W,H]=f.canvas,scaleX=w/W,scaleY=h/H;
    const frame=integer(Math.round(p.phase*(f.frames-1)/100),0,119);
    const key=JSON.stringify([w,h,{...p,phase:0},f,count,r.meshAngle,r.sequence,r.length]);
    let state=strandPoints.cache;
    if(state?.key!==key||frame<state.frame){
      const points=new Float64Array(blades.length*stride*4);
      const theta=f.rotation*tau/360,co=Math.cos(theta),si=Math.sin(theta);
      for(const [i,b] of blades.entries()){
        const dx=b.x/scaleX-W*p.x/100,dy=b.y/scaleY-H*p.y/100;
        let x=W*p.x/100+dx*co+dy*si+f.offset[0]*(f.relativeOffset?W:1);
        let y=H*p.y/100+dy*co-dx*si+f.offset[1]*(f.relativeOffset?H:1);
        for(let j=0;j<=count;j++){
          const k=4*(i*stride+j);
          points[k]=points[k+2]=x;points[k+1]=points[k+3]=y;
          x+=b.wind*b.length/count;y-=b.rise*b.length/count;
        }
      }
      state=strandPoints.cache={key,points,frame:-1};
    }
    const delta=new Float64Array(2*count);
    const pt=state.points,theta=f.angle*tau/360,ux=Math.cos(theta),uy=-Math.sin(theta);
    const diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
    const soft=f.range*f.falloff,elastic=(1-f.spring)**2;
    if((frame-state.frame)*count*blades.length*Math.max(1,steps)*4>12000000)
      throw Error('Reduce strand simulation workload');
    while(state.frame<frame){
      const t=++state.frame;
      let j=1;
      while(j<f.path.length&&f.path[j][0]<t)j++;
      const A=f.path[j-1],B=f.path[j]||A,q=clamp((t-A[0])/(B[0]-A[0]||1));
      const x0=(A[1]+(B[1]-A[1])*q)*(f.relative?W:1),y0=(A[2]+(B[2]-A[2])*q)*(f.relative?H:1);
      let force=f.strength;
      if(f.noise){
        let a=1,total=0,s=0;
        for(let l=0;l<Math.min(12,f.detail);l++){
          const x=f.seed+t*f.frequency*2**l,rng=raster.artRandom(Math.floor(x),r.sequence),z=fract(x);
          const lo=rng.next(),hi=rng.next();
          s+=a*(lo+(hi-lo)*z*z*(3-2*z));total+=a;a*=.5;
        }
        force+=f.noise*(2*s/(total||1)-1);
      }
      for(let i=0;i<blades.length;i++){
        const b=blades[i],root=4*i*stride,end=root+4*count,len=b.length/count;
        for(let k=root+4;k<=end;k+=4){
          const dx=pt[k]-x0,dy=pt[k+1]-y0;
          const d=f.shape?Math.abs(dx*uy-dy*ux):Math.hypot(dx,dy);
          if(d>f.range+soft)continue;
          // The desktop macro ramps up within the feather interval.
          const a=force*(d<f.range-soft||!soft?1:(d-f.range+soft)/(2*soft));
          pt[k]+=ux*a;pt[k+1]+=uy*a;
        }
        if(!steps)continue;
        delta.fill(0);
        for(let k=root+4;k<=end;k+=4){
          const x=pt[k]-pt[k+2],y=pt[k+1]-pt[k+3],m=(k-root)/2-2;
          if(Math.min(Math.abs(x),Math.abs(y))>=f.rest/steps){delta[m]=x/steps;delta[m+1]=y/steps;}
          pt[k+2]=pt[k];pt[k+3]=pt[k+1];
        }
        for(let step=0;step<steps;step++){
          for(let k=root+4;k<=end;k+=4){
            const m=(k-root)/2-2;pt[k]+=delta[m];pt[k+1]+=delta[m+1];
          }
          for(let iteration=0;iteration<4;iteration++){
            for(let k=root+4;k<=end;k+=4){
              const dx=pt[k]-pt[k-4],dy=pt[k+1]-pt[k-3],d=Math.hypot(dx,dy);
              if(d<1)continue;
              const a=(1-f.stretch)*(len/d-1);
              pt[k]+=dx*a;pt[k+1]+=dy*a;
            }
            let target=Math.atan2(-b.rise,b.wind);
            for(let k=root+4;k<=end;k+=4){
              const dx=pt[k]-pt[k-4],dy=pt[k+1]-pt[k-3],d=Math.hypot(dx,dy);
              if(d<1)continue;
              const prior=Math.atan2(pt[k+3]-pt[k-1],pt[k+2]-pt[k-2]);
              let angle=Math.atan2(dy,dx);
              angle+=diff(target,angle)*(f.structure*(1-(k-root)/(4*stride)))**2;
              angle+=diff(prior,angle)*elastic;
              pt[k]=pt[k-4]+Math.cos(angle)*d;pt[k+1]=pt[k-3]+Math.sin(angle)*d;
              target=angle;
            }
          }
        }
      }
    }
    return {pt,stride,scaleX,scaleY};
  }
  function adaptiveMean(src,w,h,radius,luma){
    // The desktop shader's 2D Gaussian separates into two 1D passes.
    const sigma=.3*((radius-1)*.5-1)+.8,weights=[];
    let scale=0;
    for(let j=0;j<=radius;j++){
      const a=Math.exp(-j*j/(8*sigma*sigma));weights.push(a);scale+=j?2*a:a;
    }
    const row=new Float32Array(w*h),out=new Float32Array(w*h);
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
      let sum=0;
      for(let j=Math.max(-x,-radius);j<=Math.min(radius,w-1-x);j++)
        sum+=weights[Math.abs(j)]*luma(src,4*(i+j));
      row[i]=sum/(255*scale);
    }
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
      let sum=0;
      for(let j=Math.max(-y,-radius);j<=Math.min(radius,h-1-y);j++)
        sum+=weights[Math.abs(j)]*row[i+j*w];
      out[i]=sum/scale;
    }
    return out;
  }
  function render(n,w,h,src,fg,extra,reuse,process){
    const {p,type,renderParams:r={}}=n;
    if(src&&(r.effect||r.maps?.includes('effectMask'))){
      const {effect={},maps,...rest}=r;
      // Run the filter at full strength when its Mix port also drives the
      // mask stage. Never pass a mask to the filter as an image operand.
      const field=effect.field,linked=(field==='strength'||field==='mix')&&Number.isFinite(p[field]);
      const ratio=linked?p[field]/100:effect.ratio??1;
      const params=linked?{...p,[field]:100}:p;
      const out=process({...n,p:params,renderParams:Object.keys(rest).length?rest:undefined},w,h,src,null,reuse);
      let mask=maps?.includes('effectMask')?fg:null;
      if(mask&&effect.feather>0){
        const radius=Math.min(32,Math.ceil(effect.feather));
        mask=raster.gaussian(new Uint8ClampedArray(mask.length),w,h,mask,radius,false);
      }
      // sh_mask uses mean RGB times alpha and preserves straight colors
      // at transparent edges. channel_apply restores untouched components.
      const bits=effect.channels??15;
      for(let i=0;i<out.length;i+=4){
        let amount=1;
        if(mask){
          amount=mask[i+3]/255;
          if(!effect.alpha)amount*=(mask[i]+mask[i+1]+mask[i+2])/765;
          if(effect.invert)amount=1-amount;
        }
        const t=clamp(ratio*amount);
        for(let c=0;c<4;c++){
          if(!(bits&(1<<c)))out[i+c]=src[i+c];
          else if(mask||ratio!==1){
            if(c<3&&!out[i+3])out[i+c]=src[i+c];
            else if(c===3||src[i+3])out[i+c]=src[i+c]+t*(out[i+c]-src[i+c]);
          }
        }
      }
      return out;
    }
    const native=(t=type,a=src,b=fg,params=p)=>process({...n,type:t,renderParams:null,p:params},w,h,a,b,reuse);
    const buf=()=>reuse?reuse.fill(0):new Uint8ClampedArray(w*h*4);
    const at=(u,v)=>u>=0&&u<1&&v>=0&&v<1?4*(Math.floor(v*h)*w+Math.floor(u*w)):-1;
    const copy=(out,i,s,j)=>{if(j>=0){out[i]=s[j];out[i+1]=s[j+1];out[i+2]=s[j+2];out[i+3]=s[j+3];}};
    const angle=p.angle*tau/360,co=Math.cos(angle),si=Math.sin(angle);
    const mean=(s,k)=>(s[k]+s[k+1]+s[k+2])/3;
    const luma=(s,k)=>s[k]*.2126+s[k+1]*.7152+s[k+2]*.0722;
    if(type==='chromatic_aberration'&&r.radial&&Array.isArray(r.center)){
      return raster.chroma(buf(),w,h,src,p,r);
    }
    if(type==='edge_detect'&&Array.isArray(r.sides)){
      const offsets=[];
      for(let j=0;j<9;j++)if(j!==4&&r.sides[j])offsets.push([j%3-1,Math.floor(j/3)-1]);
      const out=buf();
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        for(const [dx,dy] of offsets){
          const j=4*(Math.min(w-1,Math.max(0,x+dx))+Math.min(h-1,Math.max(0,y+dy))*w);
          for(let k=0;k<3;k++)out[i+k]=Math.max(out[i+k],Math.abs((r.edge||src[i+3]?src[i+k]:0)-(r.edge||src[j+3]?src[j+k]:0)));
        }
        if(p.strength!==50)for(let k=0;k<3;k++)out[i+k]*=p.strength/50;
        out[i+3]=src[i+3];
        if(r.colorMode){
          const value=luma(out,i)*src[i+3]/255;
          out[i]=out[i+1]=out[i+2]=r.colorMode===2?(value>=127.5?255:0):value;
        }
      }
      return out;
    }
    function maps(){
      if(!r.maps)return {};
      const list=[src,fg,...extra].slice(type==='displace'?2:type==='fxaa'||type==='threshold'?1:0);
      return Object.fromEntries(r.maps.map((key,i)=>[key,list[i]]));
    }
    if(type==='fxaa'&&r.corner!=null&&(!r.fast||r.maps?.length||r.corner!==.5||r.maskMix!==1||r.channels!==15||p.strength!==100))return raster.fxaa(buf(),w,h,src,p,r,maps());
    if(type==='perlin'&&Array.isArray(r.lattice))return raster.perlin(buf(),w,h,p,r,hex(p.a),hex(p.b),maps());
    if(type==='displace'&&r.mapMode!=null)return raster.displace(buf(),w,h,src,fg,p,r,maps());
    if(type==='displace'&&Array.isArray(r.pos)&&Array.isArray(r.initial)){
      const out=buf(),dx=p.dx===r.initial[0]?r.pos[0]:2*p.dx,dy=p.dy===r.initial[1]?r.pos[1]:2*p.dy;
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const value=luma(fg,i)*fg[i+3]/65025-r.middle;
        let u=(x+.5+value*dx)/w,v=(y+.5+value*dy)/h;
        if(p.edge==='Clamp'){u=Math.min(1-.5/w,clamp(u));v=Math.min(1-.5/h,clamp(v));}
        if(p.edge==='Wrap'){u=fract(u);v=fract(v);}
        copy(out,i,src,at(u,v));
      }
      return out;
    }
    if(type==='mask_mix'){
      const mask=extra[0],out=buf(),amount=p.mix/100;
      for(let i=0;i<out.length;i+=4){
        const alpha=mask[i+3]/255;
        for(let k=0;k<4;k++){
          const weight=alpha*(r.alpha?1:mask[i+k%3]/255);
          out[i+k]=src[i+k]+(fg[i+k]-src[i+k])*(r.invert?1-weight:weight)*amount;
        }
      }
      return out;
    }
    if(type==='vignette'&&Array.isArray(r.tint)){
      const out=buf(),s=r.smooth/2,tint=r.tint.map(c=>r.light?1-c/255:c/255);
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        let u=(x+.5)/w,v=(y+.5)/h;
        if(s){
          const a=u-.5,b=v-.5,d=Math.sqrt(a*a+b*b);
          u+=s*(p.x/100+a*d-u);v+=s*(p.y/100+b*d-v);
        }
        const vig=clamp(Math.pow(Math.max(0,u*v*(1-u)*(1-v)*r.exposure),.25+s));
        let t=1-(1-vig)*p.strength/100;
        if(r.light)t=t<.001?10000:1/t;
        for(let k=0;k<3;k++)out[i+k]=src[i+k]*t*(t+(1-t)*tint[k]);
        out[i+3]=src[i+3];
      }
      return out;
    }
    if(type==='3d_transform_image'&&r.orthographic&&p.distance===200){
      const out=buf(),sx=w*Math.cos(p.yaw*tau/360),sy=h*Math.cos(p.pitch*tau/360);
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const a=x+.5-w/2,b=y+.5-h/2;
        copy(out,i,src,at(.5+(a*co-b*si)/sx,.5+(b*co+a*si)/sy));
      }
      return out;
    }
    if(type==='noise'&&r.grayNoise&&p.mode==='Gray'&&Array.isArray(r.input)&&Array.isArray(r.output))return raster.grain(buf(),w,h,p,r);
    if(type==='noise_simplex'&&r.period&&Array.isArray(r.origin)&&Array.isArray(r.input)&&Array.isArray(r.output))
      return raster.simplex(buf(),w,h,p,r,hex(p.a),hex(p.b));
    if(type==='curve'&&Array.isArray(r.curves)&&r.curves.length===5)return raster.remap(buf(),src,p,r);
    if(type==='zigzag'&&r.period)return raster.zigzag(buf(),w,h,p,r,hex(p.a),hex(p.b));
    if(type==='polygon_wall'&&Array.isArray(r.profile)&&[r.pos,r.floor,r.focus,r.tile,r.shift].every(Array.isArray))return raster.wall(buf(),w,h,p,r,src,fg);
    if(type==='override_channel'){
      const out=buf(),ch=['Red','Green','Blue','Alpha'].indexOf(p.channel);
      out.set(src);
      for(let i=0;i<src.length;i+=4)out[i+ch]=r.sameChannel?fg[i+ch]:mean(fg,i)*fg[i+3]/255;
      return out;
    }
    if(type==='erode'&&r.radial&&p.mode==='Alpha')return raster.erode(buf(),w,h,src,p.radius,r.keepBorder);
    if(type==='2d_extrude'&&Array.isArray(r.keys)){
      const colors=lut(r.keys),shine=r.highlight!=null?rgb(r.highlight):null,amount=r.amount??1;
      const out=buf();
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const sample=t=>{
          const u=(x+.5-t*co)/w,v=(y+.5+t*si)/h;
          return r.wrap?at(fract(u),fract(v)):at(u,v);
        };
        if(src[i+3]){
          copy(out,i,src,i);
          if(shine&&(sample(-1)<0||!src[sample(-1)+3]))for(let k=0;k<3;k++)out[i+k]+=amount*(shine[k]-out[i+k]);
          continue;
        }
        for(let step=1;step<=p.depth;step+=.5){
          const j=sample(step);
          if(j<0||!src[j+3])continue;
          const c=colors?.[Math.round(255*step/p.depth)]||[255,255,255,255];
          for(let k=0;k<3;k++){
            const tinted=r.clone===1?c[k]*src[j+k]/255:r.clone===2?c[k]+src[j+k]:c[k];
            out[i+k]=src[j+k]+(tinted-src[j+k])*p.strength/100;
          }
          out[i+3]=src[j+3];break;
        }
      }
      return out;
    }
    if(type==='9slice'&&Array.isArray(r.target)&&Array.isArray(r.margins)){
      const out=buf();
      function sample(t,length,j){
        const a=r.margins[j],b=r.margins[j+2],target=r.target[j];
        const x=t*target;
        if(x<a)return x/length;
        if(x>=target-b)return 1-(target-x)/length;
        return Math.min(1-.5/length,(a+(length-b-a)*(x-a)/(target-b-a||1))/length);
      }
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4)
        copy(out,i,src,at(sample((x+.5)/w,w,0),sample((y+.5)/h,h,1)));
      return out;
    }
    if(type==='outline'&&r.stroke)return raster.stroke(buf(),w,h,src,p,r,hex(p.color));
    if(type==='recursive_subdiv'&&Array.isArray(r.palette)&&r.palette.length&&Array.isArray(r.splits)&&
      r.splits.length===2&&r.splits.every(Number.isFinite)&&Number.isFinite(r.phase)){
      const out=buf(),colors=r.palette.slice(0,256).map(rgb),lines=[],rng=raster.artRandom(p.seed,r.sequence??r.signed);
      colors[0]=hex(p.a);
      const split=()=>clamp(r.splits[0]+(r.splits[1]-r.splits[0])*(.5+.5*Math.sin(r.phase*tau/360+rng.next()*tau)));
      // node_recursive_subdiv draws three split ratios per box in breadth-first
      // order. The palette restarts on a separate stream after the final split.
      let boxes=[[0,0,w,h]];
      for(let i=0;i<Math.min(5,Math.max(1,p.depth));i++){
        const next=[];
        for(const box of boxes){
          const a=split(),b=split(),c=split(),flip=rng.choose?rng.choose(2):rng.next()>=.5;
          const [x,y,W,H]=flip?[box[1],box[0],box[3],box[2]]:box;
          const add=(x,y,u,v)=>next.push(flip?[y,x,v,u]:[x,y,u,v]);
          const line=(x,y,u,v)=>lines.push(flip?[y,x,v,u,i]:[x,y,u,v,i]);
          const A=Math.round(W*a),B=Math.round(H*b),C=Math.round(H*c);
          add(x,y,A,B);add(x,y+B,A,H*(1-b));
          add(x+A,y,W*(1-a),C);add(x+A,y+C,W*(1-a),H*(1-c));
          line(x+A,y-1,x+A,y+H);line(x-1,y+B,x+A,y+B);line(x+A,y+C,x+W,y+C);
        }
        boxes=next;
      }
      const palette=raster.artRandom(p.seed+r.colorSeed,r.sequence??r.signed);
      function hsv(){
        const [H,S,V]=[r.hue,r.saturation,r.value].map(v=>palette.integer(v[0],v[1])/255);
        return [0,1,2].map(k=>255*V*(1-S+S*clamp(Math.abs(fract(H-k/3)*6-3)-1))).concat(255);
      }
      for(const [x,y,W,H] of boxes){
        const color=r.source===1?hsv():colors[palette.index(colors.length)];
        for(let v=y;v<Math.min(h,y+H);v++)for(let u=x;u<Math.min(w,x+W);u++)out.set(color,(v*w+u)*4);
      }
      if(p.width){
        const color=hex(p.b);
        for(const [x,y,X,Y,level] of lines){
          const t=level/Math.max(1,Math.min(5,p.depth)-1);
          const width=r.curved&&r.gapCurve?Math.round(p.width*clamp(raster.curve(r.gapCurve,t))):p.width;
          if(!width)continue;
          const half=Math.floor(width/2);
          const x0=x===X?x-half:x,y0=y===Y?y-half:y;
          for(let j=Math.max(0,y0);j<Math.min(h,y===Y?y0+width:Y);j++)
            for(let i=Math.max(0,x0);i<Math.min(w,x===X?x0+width:X);i++)out.set(color,(j*w+i)*4);
        }
      }
      return out;
    }
    if(type==='random_shape'&&typeof r.forms==='string'&&Array.isArray(r.amount))
      return raster.silhouette(buf(),w,h,p,r,hex(p.color),maps().uv);
    if(type==='random_shape'&&typeof r.forms==='string'){
      const out=buf(),rand=random(p.seed),ink=hex(p.color);
      const choose=s=>typeof s==='string'?s[Math.floor(rand()*s.length)]:'';
      const between=pair=>(pair?.[0]??0)+rand()*((pair?.[1]??1)-(pair?.[0]??0));
      rand(); // Amount was selected at import and remains editable.
      function generate(scale){
        const shapes=[];
        for(let i=0;i<p.count;i++){
          const m=r.range?.[0]/r.range?.[1]||.5,d=p.size*(m+rand()*(1-m))*scale;
          const kind=choose(r.forms),corner=kind==='r'?Math.floor(rand()*5)*2:0;
          shapes.push([Math.ceil(d),kind,Math.ceil(d)*between(r.offset),Math.ceil(d)*between(r.offset),corner]);
        }
        return shapes;
      }
      const shapes=generate(1),mirror=choose(r.mirror),cuts=rand()<r.cut?generate(r.cutSize):[];
      function inside(list,u,v){
        for(const [d,kind,x,y,corner] of list){
          const a=(u+x)/d,b=(v+y)/d;
          if(a<0||b<0||a>1||b>1)continue;
          const rad=Math.min(.5,corner/d);
          if(kind==='e'?(a-.5)**2+(b-.5)**2<=.25:kind==='t'?Math.abs(a-.5)<=b/2:
            Math.hypot(Math.max(0,Math.abs(a-.5)-.5+rad),Math.max(0,Math.abs(b-.5)-.5+rad))<=rad)return true;
        }
        return false;
      }
      const side=Math.floor(rand()*3),mx=w*r.cutSize*(.5-(side===0?between(r.cutOffset):0));
      const my=h*r.cutSize*(.5-(side===1?between(r.cutOffset):0)),cutMirror=choose(r.cutMirror);
      function reflected(list,u,v,mode,x=0,y=0){
        const a=mode==='b'||mode==='h',b=mode==='b'||mode==='v';
        return inside(list,u-x,v-y)||a&&inside(list,-u-x,v-y)||
          b&&inside(list,u-x,-v-y)||a&&b&&inside(list,-u-x,-v-y);
      }
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const u=x+.5-w/2,v=y+.5-h/2;
        if(reflected(shapes,u,v,mirror)&&!(cuts.length&&reflected(cuts,u,v,cutMirror,mx,my)))out.set(ink,i);
      }
      return out;
    }
    if(type==='textured_cube'||type==='polygon_wall'){
      const out=buf(),sin=Math.sin(p.pitch*tau/360),cos=Math.cos(p.pitch*tau/360);
      const cube=type==='textured_cube',size=p.zoom/100*(cube?Math.SQRT2:p.scale/100);
      const depth=cos*(cube?size/Math.SQRT2:(p.height??30)*size/100);
      const cy=.5+(cube?p.offset*p.zoom/10000*cos:0);
      const faces=[[1,0,0],[0,1,0],[0,0,1]].map(axis=>
        r.normals?axis.map(c=>c?255:128):raster.lighting(r.lights,axis));
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const dx=((x+.5)/w-.5)*2/size,dy=((y+.5)/h-cy)*2;
        if(Math.abs(dx)>1)continue;
        if(cube){
          const v=(dy+depth)/(size*sin);
          const j=at(.5*(1+dx+v),.5*(1-dx+v));
          let face=faces[2];
          if(j>=0)copy(out,i,src,j);
          else{
            const z=(dy+depth-(1-Math.abs(dx))*size*sin)/(2*depth);
            if(z<0||z>=1)continue;
            const k=at(fract(dx),z);
            copy(out,i,fg,k);
            face=faces[dx<0?0:1];
          }
          for(let c=0;c<3;c++)out[i+c]=r.normals?face[c]:out[i+c]*face[c];
        }else{
          // Polygon on an inclined plane with vertical UV-mapped walls.
          const step=tau/p.sides;
          for(let layer=0;layer<=Math.ceil(h*depth);layer++){
            const v=(dy-depth+2*layer/h)/(size*sin);
            const a=Math.atan2(v,dx)-(p.yaw||0)*tau/360,t=(fract(a/step)-.5)*step;
            const d=Math.hypot(dx,v)*Math.cos(t)/Math.cos(step/2);
            if(d>1||d<.93)continue;
            const k=at(fract(a/step),1-(layer+.5)/(Math.ceil(h*depth)+1));
            copy(out,i,src,k);
            if(out[i+3])break;
          }
          const floor=(p.floorScale??100)/100;
          if(floor&&!out[i+3])copy(out,i,fg,at(.5+dx*.5/floor,.5+dy/(size*sin)*.5/floor));
        }
      }
      return out;
    }
    if(type==='smoke_density'){
      if(Array.isArray(r.grid)&&r.grid.length===2&&Array.isArray(r.density)){
        const smoke=(typeof module==='undefined'?fluid:require('./fluid.js')).smoke;
        const ramp=lut(r.colors);
        if(ramp)return smoke(buf(),w,h,p,r,ramp,raster.curve);
      }
      // Expanding density packets advected by the emitter velocity. This does
      // not simulate the desktop pressure solve or its frame array.
      const out=buf(),t=p.phase/100;
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const dx=(x+.5)/w-p.x/100,dy=(y+.5)/h-p.y/100+p.rise/100*t;
        const d=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
        const radius=p.radius/100*(.55+.62*t+.16*Math.sin(a*5+7*t)+.09*Math.sin(a*7-8*t));
        const density=clamp((radius-d)*32)*clamp((d-radius*(t*1.9-.55))*50);
        out[i]=out[i+1]=out[i+2]=255;out[i+3]=255*density;
      }
      return out;
    }
    if(type==='strands'){
      const out=buf(),rand=random(p.seed),colors=lut(r.colors),tints=lut(r.tints),blades=[];
      const min=r.length?.[1]?clamp(r.length[0]/r.length[1]):.4;
      const mesh=Array.isArray(r.meshAngle)&&r.meshAngle.length===2;
      const dx=[1,0,-1,0,1],dy=[0,-1,0,1,0];
      const varying=r.width?.[0]!==r.width?.[1],stepsPerBlade=1+(varying?r.segments+1:0);
      const children=r.scatter?integer(r.children,0,16):0;
      if(children*p.count*r.segments>65536)throw Error('Reduce strand count or scatter');
      for(let j=0;j<p.count;j++){
        if(mesh){
          // __mesh selects a triangle, then reseeds for each barycentric
          // coordinate. Strand Create reserves five seeds before rotation.
          const seed=p.seed+j*6,t=raster.random1D(seed,r.sequence);
          const i=r.sequence===raster.DESKTOP?raster.artRandom(seed,r.sequence).index(4):
            Math.min(3,Math.floor(raster.random1D(seed+2)*4));
          const u=Math.sqrt(t),v=raster.random1D(seed+1,r.sequence),rng=raster.artRandom(seed+5,r.sequence);
          const coord=a=>u*((1-v)*a[i]+v*a[i+1]);
          const angle=rng.range(r.meshAngle[0],r.meshAngle[1])*tau/360;
          blades.push({x:w*(p.x+p.rx*coord(dx))/100,y:h*(p.y+p.ry*coord(dy))/100,
            length:p.length*rng.range(min,1),wind:Math.cos(angle)+(r.force?0:Math.sin(p.phase*tau/100)*.22),
            rise:Math.sin(angle),paintSeed:r.paintSeed+j*stepsPerBlade,
            color:fract(raster.random1D(r.paintSeed+j*stepsPerBlade,r.sequence)+(r.tintShift||0))});
          continue;
        }
        const a=2*rand()-1,b=2*rand()-1;
        blades.push({x:w*(p.x+(a-b)*p.rx/2)/100,y:h*(p.y+(a+b)*p.ry/2)/100,
          length:p.length*(min+(1-min)*rand()),wind:Math.sin(p.phase*tau/100+rand()*tau)*.22,color:rand()});
      }
      const sim=mesh&&r.force?strandPoints(blades,r,p,w,h):null;
      let base=0;
      if(!mesh)blades.sort((a,b)=>a.y-b.y);
      for(const b of blades){
        const tint=tints?.[Math.round(255*b.color)],steps=Math.ceil(b.length);
        if(mesh&&r.segments&&colors){
          // node_strand_render submits two tinted vertex colors per segment.
          // Interpolate in the rasterizer. Sampling the gradient at each
          // texel instead introduces stops that are absent in the mesh.
          const count=Math.max(1,Math.min(32,r.segments|0));
          const paint=t=>colors[Math.round((r.endpoint&&t===1&&!r.lengthShift?1:fract(t+(r.lengthShift||0)))*255)].map((v,k)=>v*(tint?.[k]??255)/255);
          const widthAt=j=>{
            const base=varying?r.width[0]+raster.random1D(b.paintSeed+j+1,r.sequence)*(r.width[1]-r.width[0]):r.width?.[0]??1;
            return Math.min(4,base*(r.thickness?raster.curve(r.thickness,j/count):1)/2);
          };
          let start=paint(0),startWidth=widthAt(0);
          const scatter=seed=>{const rng=raster.artRandom(seed,r.sequence);rng.next();return rng;};
          let offset=children&&scatter(b.paintSeed);
          for(let j=0;j<count;j++){
            const a=j/count,c=(j+1)/count,end=paint(c),z=b.length*a,Z=b.length*c;
            const width=widthAt(j+1);
            const k=base+4*j;
            const draw=(x,y)=>sim?segment(out,w,h,
              x-b.x+sim.pt[k]*sim.scaleX,y-b.y+sim.pt[k+1]*sim.scaleY,
              x-b.x+sim.pt[k+4]*sim.scaleX,y-b.y+sim.pt[k+5]*sim.scaleY,startWidth,start,end,width):
              segment(out,w,h,x+b.wind*z,y-z*b.rise,x+b.wind*Z,y-Z*b.rise,startWidth,start,end,width);
            draw(b.x,b.y);
            if(children&&varying)offset=scatter(b.paintSeed+j+2);
            for(let k=0;k<children;k++)draw(b.x+offset.range(-r.spread,r.spread),b.y+offset.range(-r.spread,r.spread));
            start=end;startWidth=width;
          }
          base+=4*(count+1);
          continue;
        }
        for(let j=1;j<=steps;j++){
          const t=j/steps,z=t*b.length;
          const shade=colors?.[Math.round(255*fract(t))]||[85,184,93,255];
          const ink=tint?shade.map((v,k)=>v*tint[k]/255):shade;
          const radius=Array.isArray(r.thickness)?raster.curve(r.thickness,t):1;
          const prev=(j-1)*b.length/steps;
          segment(out,w,h,b.x+b.wind*prev,b.y-prev*(b.rise??1),b.x+b.wind*z,b.y-z*(b.rise??1),Math.min(4,(r.width?.[0]||1)*radius/2),ink);
        }
      }
      return out;
    }
    if(type==='flood_region'){
      const out=buf(),queue=new Int32Array(w*h),start=at(Math.min(.99999,p.x/100),Math.min(.99999,p.y/100));
      let tail=0;
      function push(j){
        if(out[j+3]||!src[j+3]||Math.abs(mean(src,j)-mean(src,start))>p.tolerance*2.55)return;
        out.fill(255,j,j+4);queue[tail++]=j;
      }
      push(start);
      for(let a=0;a<tail;a++){
        const j=queue[a];
        if(j%(4*w))push(j-4);if((j+4)%(4*w))push(j+4);
        if(j>=4*w)push(j-w*4);if(j+4*w<src.length)push(j+w*4);
      }
      if(Number.isFinite(r.fill)){
        out.set(src);
        const color=rgb(r.fill);
        for(let i=0;i<tail;i++)out.set(color,queue[i]);
      }
      return out;
    }
    if(type==='de_corner'){
      const out=buf();out.set(src);
      for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
        const i=(y*w+x)*4;
        if(src[i+3]&&(!src[i-1]+!src[i+7]+!src[i+3-4*w]+!src[i+3+4*w])>=3)out[i+3]=0;
      }
      return out;
    }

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
    if(type==='invert'&&r.includeAlpha){
      const out=native();
      for(let i=3;i<out.length;i+=4)out[i]=src[i]+(255-2*src[i])*p.mix/100;
      return out;
    }
    if((type==='gray'||type==='bw')&&Number.isFinite(r.contrast)){
      const out=buf(),mix=(p.mix??100)/100;
      for(let i=0;i<out.length;i+=4){
        const light=(luma(src,i)/255+r.brightness)*r.contrast;
        const value=type==='gray'?light*src[i+3]:light>.5?255:0;
        for(let c=0;c<3;c++)out[i+c]=src[i+c]+mix*(value-src[i+c]);
        out[i+3]=src[i+3];
      }
      return out;
    }
    if(type==='grey_alpha'&&r.replace!=null){
      const out=buf(),color=hex(p.color);
      for(let i=0;i<out.length;i+=4){
        let value=luma(src,i)*src[i+3]/65025;
        if(r.modulation)value=raster.curve(r.modulation,value);
        if(r.invert)value=1-value;
        for(let c=0;c<3;c++)out[i+c]=r.replace?color[c]:src[i+c];
        out[i+3]=value*255*(r.replace?r.opacity:1);
      }
      return out;
    }
    if(type==='level'&&r.range){
      if(Array.isArray(r.channels)&&r.channels.length===4){
        const out=buf();
        for(let c=0;c<4;c++){
          const input=r.channels[c]?.[0],output=r.channels[c]?.[1];
          const a=input?.[0]??0,b=output?.[0]??0;
          const scale=((output?.[1]??1)-b)/(((input?.[1]??1)-a)||1);
          const t=c===3?1:(r.range[1]-r.range[0])*100/(p.high-p.low||1);
          const slope=scale*t,intercept=((b-a*scale)*t+(c===3?0:r.range[0]-t*p.low/100))*255;
          for(let i=c;i<out.length;i+=4)out[i]=src[i]+(clamp((src[i]*slope+intercept)/255)*255-src[i])*p.strength/100;
        }
        return out;
      }
      const out=native(),[a,b]=Array.isArray(r.range)?r.range:[0,1];
      for(let i=0;i<out.length;i+=4)for(let k=0;k<3;k++)out[i+k]=255*a+(b-a)*out[i+k];
      return out;
    }
    if(type==='adjust'&&r.exposure){
      const out=native();
      for(let i=0;i<out.length;i+=4)for(let k=0;k<3;k++)out[i+k]*=r.exposure;
      return out;
    }
    if(type==='adjust'&&Number.isFinite(r.tint)){
      const out=native(),color=rgb(r.tint);
      for(let i=0;i<out.length;i+=4)for(let k=0;k<3;k++){
        const value=out[i+k];
        out[i+k]=value*(1-r.amount)+r.amount*color[k]*(r.replace?1:value/255);
      }
      return out;
    }
    if(type==='threshold'&&r.brightOn!=null){
      const out=buf(),fields=maps(),mask=fields.mask;
      const {brightOn,alphaOn}=r,lo=hex(p.a),hi=hex(p.b);
      const level=(v,active)=>active&&(n.keys?.some(k=>k.key==='cut')||p.cut!==r.initial)?p.cut/100:v;
      const bright=level(r.bright,brightOn),alpha=level(r.alpha,!brightOn);
      const cutoff=(v,map,i)=>Array.isArray(v)?v[0]+(v[1]-v[0])*(map?mean(map,i)/255:0):v;
      function test(v,t,smooth,curve,invert){
        let y=v>=t?1:0;
        if(smooth>0){
          const x=clamp(.5+(v-t)/(2*smooth));y=x*x*(3-2*x);
        }
        if(curve&&!r.adaptive)y=raster.curve(curve,y);
        return invert?1-y:y;
      }
      const local=brightOn&&r.adaptive?adaptiveMean(src,w,h,integer(r.radius,0,32),luma):null;
      for(let i=0;i<out.length;i+=4){
        let a=src[i+3]/255,white=null;
        if(brightOn){
          const t=cutoff(bright,fields.bright,i);
          const b=test(luma(src,i)/255,local?local[i>>2]-t:t,r.brightSoft,r.useBright&&r.brightCurve,r.brightInvert);
          if(r.applyAlpha!==1)white=b;
          if(r.applyAlpha)a=b;
          if(r.multiply)a*=src[i+3]/255;
        }
        if(alphaOn)a=test(a,cutoff(alpha,fields.alpha,i),r.alphaSoft,r.useAlpha&&r.alphaCurve,r.alphaInvert);
        const m=mask?mask[i+3]/255*(r.alphaMask?1:mean(mask,i)/255):1;
        const mix=r.maskMix*(mask&&r.invertMask?1-m:m);
        for(let c=0;c<4;c++){
          const source=src[i+c];
          let value=c===3?a*255:white==null?source:lo[c]+white*(hi[c]-lo[c]);
          if(c!==3&&brightOn&&r.multiply)value*=source/255;
          out[i+c]=source+((r.channels>>c)&1?mix*(value-source):0);
        }
      }
      return out;
    }
    if(type==='threshold'&&r.clip){
      const out=buf();
      for(let i=0;i<out.length;i+=4)if(mean(src,i)>=255*p.cut/100)copy(out,i,src,i);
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
      if(Number.isFinite(r.match))return raster.regions(buf(),w,h,src,p.seed,r.palette.slice(0,256).map(rgb),rgb(r.match),r.tolerance,r.legacySeed,r);
      const out=native(type,src,fg,{...p,a:'#000000',b:'#ffffff'}),colors=r.palette.slice(0,256).map(rgb);
      for(let i=0;i<out.length;i+=4)if(src[i+3])out.set(colors[Math.floor(out[i]*colors.length/256)],i);
      return out;
    }
    if(type==='glow'&&Array.isArray(r.glow))return raster.glow(buf(),w,h,src,p,r);
    if(type==='sdf'&&r.distance&&Number.isFinite(r.side))return raster.sdf(buf(),w,h,src,p,r);
    if(type==='sdf'&&r.distance){
      const out=native(type,src,fg,{...p,size:Math.max(1,r.distance*w)});
      for(let i=0;i<out.length;i+=4)out[i]=out[i+1]=out[i+2]=Math.min(255,out[i]*2);
      return out;
    }
    if(type==='iso_material'){
      // Trace down through the projected diamond. A texel is a roof only
      // when the next slice lies above its own height, including low roofs.
      const [height,wall]=extra,out=buf(),max=p.depth-1,ref=p.base||p.depth,tints=lut(r.wallTint);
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
            if(tints){
              const tint=tints[Math.round(z*255/max)];
              for(let c=0;c<4;c++)out[i+c]*=tint[c]/255;
            }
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
    if(type==='path_cloud'||type==='path_stroke')return drawPaths(n,w,h,buf());
    if(type==='sprite_emitter'||type==='particles'&&(r.emitter||r.fall))return particles(n,w,h,src,buf());
    if(type==='shape_fast'&&p.shape==='Line'&&Array.isArray(r.line)){
      const out=buf(),color=hex(p.color);
      segment(out,w,h,p.x*w/100,p.y*h/100,r.line[2]*w,r.line[3]*h,p.inner*h/100,color);
      return out;
    }
    if(type==='shape_fast'&&Array.isArray(r.bounds)&&Array.isArray(r.initial)&&Array.isArray(r.local)&&
      ['Ellipse','Rectangle','Arc','Pie','Teardrop','Leaf','Polygon','Star'].includes(p.shape))
      return raster.primitive(buf(),w,h,p,r,hex(p.color),Number.isFinite(r.bg)?rgb(r.bg):null);
    if(type==='shape_fast'){
      const out=native(),bg=Number.isFinite(r.bg)?rgb(r.bg):null;
      const shapeColor=hex(p.color);
      if(bg||r.height||p.shape==='Pie'||r.corner)for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const u=((x+.5)*100/w-p.x)/p.w,v=((y+.5)*100/h-p.y)/p.h;
        if(p.shape==='Pie'&&Array.isArray(r.range)){
          const t=fract((-Math.atan2(v,u)-angle)/tau-r.range[0]/360);
          if(t<fract((r.range[1]-r.range[0])/360)&&u*u+v*v<=1)out.set(shapeColor,i);
          else out.fill(0,i,i+4);
        }
        if(p.shape==='Rectangle'&&r.corner>0){
          const corner=Math.min(1,r.corner);
          if(Math.hypot(Math.max(0,Math.abs(u)-1+corner),Math.max(0,Math.abs(v)-1+corner))>corner)out[i+3]=0;
        }
        if(!out[i+3]){if(bg)out.set(bg,i);continue;}
        if(r.height){
          const a=u,b=v;
          const distance=p.shape==='Ellipse'?Math.hypot(a,b):Math.max(Math.abs(a),Math.abs(b));
          const lo=r.levels?.[0]??0,hi=r.levels?.[1]??1;
          let depth=1-distance;
          if(p.shape==='Star'){
            const step=tau/p.sides,xi=u*co+v*si,yi=v*co-u*si;
            const polar=Math.abs(fract((Math.atan2(yi,xi)+Math.PI/2)/step+.5)-.5)*step;
            depth=(1-Math.hypot(u,v)*(Math.cos(polar)+Math.sin(polar)*(100/p.inner-Math.cos(step/2))/Math.sin(step/2)))*p.inner/100;
          }
          const t=clamp((depth*(p.shape==='Star'?p.w/50:r.scale||1)-lo)/(hi-lo||1));
          if(r.opacity)out[i+3]*=t;
          else for(let k=0;k<3;k++)out[i+k]*=t;
        }
      }
      return out;
    }
    if(type==='blend'){
      const dx=Math.round(((r.offset?.[0]??.5)-.5)*w)||0,dy=Math.round(((r.offset?.[1]??.5)-.5)*h)||0;
      if(dx||dy)fg=process({type:'offset',p:{dx,dy,edge:'Clear'}},w,h,fg);
      if(['Normal','Multiply','Add','Subtract','Screen','Minimum','Maximum'].includes(p.mode))return raster.blend(buf(),src,fg,p,r.gain||1);
      return native(type,src,fg);
    }
    if(type==='gaussian'&&r.gaussian)return raster.gaussian(buf(),w,h,src,p.radius,false);
    if(type==='colors_replace'&&Array.isArray(r.alphas)){
      const out=native();
      const list=Array.from({length:p.count},(_,j)=>hex(p['from'+j]));
      for(let i=0;i<src.length;i+=4){
        let best=p.tolerance*4.417;
        for(let j=0;j<list.length;j++){
          const c=list[j],d=Math.hypot(src[i]-c[0],src[i+1]-c[1],src[i+2]-c[2]);
          if(d<=best){out[i+3]=src[i+3]*(r.alphas[j]??255)/255;best=d;}
        }
      }
      return out;
    }
    if(type==='bloom'&&Array.isArray(r.tint))return raster.bloom(buf(),w,h,src,p,r);
    if(type==='bloom'){
      const out=buf(),threshold=p.cut*2.55;
      for(let i=0;i<src.length;i+=4){
        const gain=clamp((Math.max(src[i],src[i+1],src[i+2])-threshold)/(255-threshold||1))*src[i+3]/255;
        for(let c=0;c<3;c++)out[i+c]=src[i+c]*gain;
        out[i+3]=255;
      }
      const blur=process({type:'blur',p:{radius:p.radius}},w,h,out);
      for(let i=0;i<src.length;i+=4){
        for(let c=0;c<3;c++)out[i+c]=src[i+c]+blur[i+c]*p.strength/100;
        out[i+3]=src[i+3];
      }
      return out;
    }
    if(type==='color_replace'&&Array.isArray(r.others)){
      const out=buf(),target=hex(p.color),bg=rgb(r.background),limit=(p.tolerance*2.55)**2;
      const palette=[hex(p.target),...r.others.slice(0,128).map(rgb)];
      for(let i=0;i<src.length;i+=4){
        const match=palette.some(c=>(c[0]-src[i])**2+(c[1]-src[i+1])**2+(c[2]-src[i+2])**2<=limit);
        out.set(match?target:bg,i);
      }
      return out;
    }
    if(type==='poster'&&Array.isArray(r.colors)&&r.colors.length){
      const palette=r.colors.slice(0,256).map(rgb),out=buf(),cache=new Map();
      for(let i=0;i<src.length;i+=4){
        if(!src[i+3]&&!r.alpha)continue;
        const alpha=r.alpha?src[i+3]/255:1,R=src[i]*alpha,G=src[i+1]*alpha,B=src[i+2]*alpha;
        const code=r.alpha&&alpha!==1?-(1+src[i+3]+256*(src[i]+256*src[i+1]+65536*src[i+2])):R*65536+G*256+B;
        let hit=cache.get(code);
        if(!hit){
          let best=Infinity;
          for(const c of palette){
            const d=(R-c[0])**2+(G-c[1])**2+(B-c[2])**2;
            if(d<best){hit=c;best=d;}
          }
          if(cache.size<8192)cache.set(code,hit);
        }
        for(let k=0;k<3;k++)out[i+k]=src[i+k]+(hit[k]-src[i+k])*p.mix/100;
        out[i+3]=r.alpha?src[i+3]+(hit[3]-src[i+3])*p.mix/100:src[i+3];
      }
      return out;
    }
    if(type==='color_remove'&&r.invert)return native('color_select');
    if(type==='ramp'){
      const colors=lut(r.keys,hex(p.a),hex(p.b),r.mode);if(!colors)return native();
      const out=buf(),lo=r.range?.[0]??0,span=((r.range?.[1]??1)-lo)||1;
      for(let i=0;i<src.length;i+=4){
        let t=(luma(src,i)/255+(r.shift||0)-lo)/span;
        t=r.repeat?fract(t):clamp(t);
        const c=colors[Math.round(t*(r.multiplyAlpha?src[i+3]:255))];
        for(let k=0;k<3;k++)out[i+k]=src[i+k]+(c[k]-src[i+k])*p.mix/100;
        out[i+3]=r.keepAlpha?src[i+3]:src[i+3]*(1+(c[3]/255-1)*p.mix/100);
      }
      return out;
    }
    if(type==='grid'||type==='stripes'){
      const a=hex(p.a),b=hex(p.b),colors=lut(r.keys),out=buf();
      const width=p.size===r.size?(r.invert?1/r.cells[0]:(r.cell?.[0]||r.period)):p.size/w;
      const ox=(r.origin?.[0]||0)+(p.dx||0)/w,oy=(r.origin?.[1]||0)+(p.dy||0)/h;
      // Axis-aligned stripes repeat the same row, including all seeded colors.
      const rows=type==='stripes'&&si===0?1:h;
      for(let y=0,i=0;y<rows;y++)for(let x=0;x<w;x++,i+=4){
        let u=(x+.5)/w-ox,v=(y+.5)/h-oy;
        if(type==='grid'){
          const height=(r.invert?1/r.cells[1]:r.cell?.[1])||width;
          u/=width;v/=height;
          if(r.axis)v+=Math.floor(u)*r.shift;else u+=Math.floor(v)*r.shift;
          const shift=(r.gradientSeed||0)/1000;
          const t=colors?raster.patternNoise(Math.floor(u)*width+shift,Math.floor(v)*height+shift,r.seed||0,true):0;
          const c=colors?.[Math.round(255*fract(t+(r.gradientShift||0)))]||a;
          const gap=r.gap*p.width,fx=1-Math.abs(fract(u)*2-1),fy=1-Math.abs(fract(v)*2-1);
          const ratio=r.uniform?width*w/(height*h):1;
          out.set((r.axis?Math.min(fx,fy/ratio):Math.min(fx*ratio,fy))<gap?b:c,i);
        }else{
          const z=(u*co-v*si*h/w)/width,t=fract(z+r.progress);
          if(r.mode===1){
            const m=.5+.5*Math.sin(t*tau);
            for(let k=0;k<4;k++)out[i+k]=a[k]+(b[k]-a[k])*m;
          }else if(colors&&(r.coloring===2||r.mode===2)){
            const shade=r.mode===2?t:raster.patternNoise(Math.floor(z),Math.floor(z),r.seed||0,false);
            out.set(colors[Math.round(255*fract(shade+(r.gradientShift||0)))]||a,i);
          }else out.set(t>=r.ratio+.001?a:b,i);
        }
      }
      for(let end=4*w*rows;end<out.length;end*=2)out.copyWithin(end,0,end);
      return out;
    }
    if(type==='blobify'&&r.rings)return raster.blobify(buf(),w,h,src,p,r);
    if(type==='padding'&&Array.isArray(r.fill)){
      const out=buf(),[left,top,right,bottom]=r.pad,fill=hex(p.color);
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const j=at(((x+.5)*(w+left+right)/w-left)/w,((y+.5)*(h+top+bottom)/h-top)/h);
        const a=j<0?0:src[j+3]/255,b=(1-a)*r.fill[3]/255;
        if(a+b===0)continue;
        for(let k=0;k<3;k++)out[i+k]=((a?src[j+k]*a:0)+fill[k]*b)/(a+b);
        out[i+3]=255*(a+b);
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
    if(type==='smear'&&!r.invert){
      if(p.angle%90===0)return raster.axisSmear(buf(),w,h,src,p,r);
      const out=buf();
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        let max=0;out[i+3]=255;
        for(let z=0;z<p.size;z++){
          const j=at((x+.5-z*co)/w,(y+.5+z*si)/h);
          if(j<0)continue;
          const gain=1-z/p.size,light=mean(src,j)*src[j+3]*gain;
          if(light>max){
            max=light;
            for(let k=0;k<3;k++)out[i+k]=src[j+k]*gain;
            out[i+3]=src[j+3];
          }
          if(max>=65025*(1-(z+1)/p.size))break;
        }
      }
      return out;
    }
    if(type==='smear'&&r.invert){
      const out=buf();
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        for(let z=p.size;z>0;z--){
          const j=at((x+.5+z*co)/w,(y+.5-z*si)/h);
          if(j<0||mean(src,j)*src[j+3]+1<65025*z/p.size)continue;
          const intensity=255*(Number(r.mode)===1?Math.min(1,(z+.5)*65025/(p.size*mean(src,j)*src[j+3])):z/p.size);
          out[i]=out[i+1]=out[i+2]=r.alpha?255:intensity;out[i+3]=r.alpha?intensity:255;break;
        }
      }
      return out;
    }
    if(type==='pixel_cloud'){
      const colors=lut(r.keys),out=buf(),rand=random(p.seed),weights=new Float32Array(w*h);
      let sum=0;
      for(let i=0;i<weights.length;i++)weights[i]=sum+=mean(src,4*i)*src[4*i+3]/65025;
      if(!sum)return out;
      const fill=hex(p.color);
      for(let i=0;i<p.count;i++){
        let lo=0,hi=weights.length-1;
        const t=(r.mapSeeded?raster.random1D(p.seed+i,r.sequence):rand())*sum;
        while(lo<hi){const mid=(lo+hi)>>1;if(weights[mid]<=t)lo=mid+1;else hi=mid;}
        if(r.mapSeeded&&Array.isArray(r.diameter)){
          const seed=p.seed+i+i*100*Math.PI,[a,b]=r.diameter;
          const radius=Math.min(8,scatterScale(a,b,seed,r.sequence)/2);
          const colorSeed=seed+(a===b?0:2)+6;
          const ink=colors?.[Math.round(255*raster.random1D(colorSeed,r.sequence))]||fill;
          stampCircle(out,w,h,lo%w+.5,Math.floor(lo/w)+.5,radius,ink,r.mode,true);
          continue;
        }
        const ink=colors?.[Math.floor(rand()*256)]||fill;
        if(Array.isArray(r.diameter)){
          const [a,b]=r.diameter,x=lo%w+.5,y=Math.floor(lo/w)+.5;
          segment(out,w,h,x,y,x,y,Math.min(8,(a+(b-a)*rand())/2),ink);
        }else out.set(ink,4*lo);
      }
      return out;
    }
    if(type==='outline'&&!r.only&&Number.isFinite(r.blend)){
      const out=native();
      for(let i=0;i<out.length;i+=4){
        if(!out[i+3]||p.position==='Outside'&&src[i+3])continue;
        let j=i;
        if(!src[i+3]){
          const x=(i/4)%w,y=Math.floor(i/4/w);
          let best=Infinity;
          for(let a=-p.width;a<=p.width;a++)for(let b=-p.width;b<=p.width;b++){
            const k=at((x+a+.5)/w,(y+b+.5)/h);
            if(k>=0&&src[k+3]&&a*a+b*b<best){j=k;best=a*a+b*b;}
          }
        }
        for(let c=0;c<3;c++)out[i+c]=src[j+c]+(out[i+c]-src[j+c])*r.blend;
      }
      return out;
    }
    if(type==='outline'&&r.only){
      const out=buf(),c=hex(p.color),start=integer(r.start,0,8),radius=p.width+start;
      const blend=Number.isFinite(r.blend)?r.blend:1;
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const inside=!!src[i+3];
        if(inside?p.position==='Outside':p.position==='Inside')continue;
        let best=Infinity,nearest=-1;
        scan:for(let v=-radius;v<=radius;v++)for(let u=-radius;u<=radius;u++){
          const dist=u*u+v*v;
          if(dist>radius*radius||dist>=best)continue;
          const j=at((x+u+.5)/w,(y+v+.5)/h);
          if((j>=0&&!!src[j+3])===inside)continue;
          best=dist;nearest=inside?i:j;
          if(!start&&blend===1)break scan;
        }
        if(nearest>=0&&best>start*start){
          out.set(c,i);
          for(let j=0;j<3;j++)out[i+j]=src[nearest+j]*(1-blend)+c[j]*blend;
        }
      }
      return out;
    }
    return null;
  }
  const integer=(x,min,max)=>Math.min(max,Math.max(min,Number.isFinite(x)?Math.round(x):min));
  function random(seed){
    let state=seed|0;
    return ()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296;
  }
  function segment(out,w,h,x,y,X,Y,radius,color,end,finish=radius){
    const dx=X-x,dy=Y-y,len=dx*dx+dy*dy||1,R=Math.max(.5,radius,finish);
    for(let v=Math.max(0,Math.floor(Math.min(y,Y)-R));v<Math.min(h,Math.max(y,Y)+R);v++)
      for(let u=Math.max(0,Math.floor(Math.min(x,X)-R));u<Math.min(w,Math.max(x,X)+R);u++){
        const s=clamp(((u+.5-x)*dx+(v+.5-y)*dy)/len);
        const width=finish===radius?R:Math.max(.5,radius+(finish-radius)*s);
        if((u+.5-x-s*dx)**2+(v+.5-y-s*dy)**2<=width*width){
          const i=(v*w+u)*4;
          if(end)for(let k=0;k<4;k++)out[i+k]=color[k]+(end[k]-color[k])*s;
          else out.set(color,i);
        }
      }
  }
  function uniformCircle(v){
    const scale=v(3);
    return v(0)?.type==='dynaDraw_circle_fill'&&v(8)&&Array.isArray(scale)&&scale.length===4&&
      scale.every(Number.isFinite)&&scale[0]===scale[2]&&scale[1]===scale[3];
  }
  function scatterScale(a,b,seed,sequence){
    if(a===b)return a;
    const x=a+(b-a)*raster.random1D(seed,sequence),y=a+(b-a)*raster.random1D(seed+1,sequence);
    return Math.max(x,y);
  }
  // dynaDraw_circle_fill uses point stamps below four pixels. In
  // particular a 2x2 stamp starts at the selected pixel, a 3x3 is a cross.
  function stampCircle(out,w,h,x,y,radius,ink,mode,pixel){
    const size=Math.round(radius*2),small=pixel&&size<=3?Math.max(1,size):0;
    const left=small?Math.floor(x)-(small===3?1:0):Math.floor(x-radius);
    const top=small?Math.floor(y)-(small===3?1:0):Math.floor(y-radius);
    for(let v=Math.max(0,top);v<Math.min(h,small?top+small:y+radius);v++)
      for(let u=Math.max(0,left);u<Math.min(w,small?left+small:x+radius);u++){
        if(small?small===3&&u!==left+1&&v!==top+1:(u+.5-x)**2+(v+.5-y)**2>radius*radius)continue;
        const k=4*(u+w*v);
        for(let c=0;c<4;c++)out[k+c]=mode===2?Math.max(out[k+c],ink[c]):mode===1?out[k+c]+ink[c]:ink[c];
      }
  }
  function pathOptions(n,v){
    const p=n.p,r=n.renderParams;
    p.seed=integer(v(10),0,999999);p.count=integer(v(2),1,256);p.size=integer(v(3)?.[1],1,64);
    r.mode=v(18);r.wiggle=v(33);r.scatter=v(9)===1;
    if(v(6)===4&&r.scatter&&uniformCircle(v)){
      Object.assign(r,{pathSeeded:true,sequence:raster.DESKTOP,window:v(45),alpha:v(12),offset:v(50),
        radial:v(39),snap:!!v(37),step:v(36),scaleOffset:v(54),scaleRange:v(57),anchor:v(40),area:v(5)});
      r.distance=Number(v(22))||0;r.shift=Number(v(21))||0;r.hueShift=Number(v(58))||0;
    }
    r.min=integer(v(3)?.[0],1,64);r.keys=gradient(v(11));
    if(r.keys.length)p.color='#'+rgb(r.keys[0][1]).slice(0,3).map(x=>x.toString(16).padStart(2,'0')).join('');
  }
  function flattenPaths(paths,w,h){
    // Flatten cubic handles in pixel space. Equal-length sampling keeps dense
    // control points from attracting more stamps than long smooth arcs.
    return paths.map(path=>{
      if(!Array.isArray(path?.points))return;
      const points=path.points.slice(0,256).filter(q=>Array.isArray(q)&&q.length>=6&&q.slice(0,6).every(x=>Number.isFinite(x)&&Math.abs(x)<=16));
      if(points.length<2)return;
      let x=points[0][0]*w,y=points[0][1]*h,length=0;
      const samples=[[x,y,0]];
      for(let j=0;j<points.length-(path.loop?0:1);j++){
        const a=points[j],b=points[(j+1)%points.length];
        for(let k=1;k<=32;k++){
          const t=k/32,s=1-t;
          const axis=i=>s*s*s*a[i]+3*s*s*t*(a[i]+a[i+4])+3*s*t*t*(b[i]+b[i+2])+t*t*t*b[i];
          const X=w*axis(0),Y=h*axis(1);
          length+=Math.hypot(X-x,Y-y);samples.push([X,Y,length]);x=X;y=Y;
        }
      }
      return {samples,length};
    }).filter(Boolean);
  }
  function point({samples,length},t){
    let a=0,b=samples.length-1;
    while(b-a>1){let m=(a+b)>>1;if(samples[m][2]<t*length)a=m;else b=m;}
    const l=samples[a],u=samples[b],f=(t*length-l[2])/(u[2]-l[2]||1);
    return [l[0]+(u[0]-l[0])*f,l[1]+(u[1]-l[1])*f];
  }
  function drawPaths(n,w,h,out){
    const {p,renderParams:r={}}=n,rand=random(p.seed),color=hex(p.color),colors=lut(r.keys,color);
    const paths=Array.isArray(r.paths)?r.paths.slice(0,16):[{points:[[.2,.5,0,0,.15,-.5],[.8,.5,-.15,.5,0,0]]}];
    const curves=flattenPaths(paths,w,h);
    if(!curves.length)return out;
    if(n.type==='path_stroke'){
      const {samples,length}=curves[0];
      const pattern=r.dash&&Array.isArray(r.pattern)?r.pattern.slice(0,16).map(Math.abs):[];
      const period=pattern.reduce((a,b)=>a+b,0);
      for(let k=1;k<samples.length;k++){
        const t=(samples[k-1][2]+samples[k][2])/(2*length||1);
        const pos=r.shift?(r.limit?clamp(t-r.shift):fract(t-r.shift)):samples[k][2]/(length||1);
        if((pos>p.end/100||pos<(r.start||0))!==!!r.invert)continue;
        if(period){
          let d=fract((t*length+(r.dashShift||0))/period)*period,j=0;
          while(j<pattern.length&&d>=pattern[j])d-=pattern[j++];
          if(j%2)continue;
        }
        const scale=r.variable!==false&&Array.isArray(r.widthCurve)?clamp(raster.curve(r.widthCurve,t)):1;
        segment(out,w,h,samples[k-1][0],samples[k-1][1],samples[k][0],samples[k][1],scale*p.width/2,colors?.[Math.round(t*255)]||color);
      }
      return out;
    }
    const steps=curves.length>1?integer(r.steps,2,64):1;
    if(r.bridge&&curves.length>1){
      // Path Bridge links equal positions across the contours. Scatter
      // operates along each resulting path, including curved handles.
      const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
      for(let j=0;j<steps;j++){
        const pts=curves.map(c=>point(c,Math.min(.999,j/(steps-1||1))));
        const chords=pts.slice(1).map((b,i)=>distance(pts[i],b));
        const tangents=pts.map((a,i)=>{
          if(!r.smooth||!i||i===pts.length-1)return [0,0];
          const l=pts[i-1],u=pts[i+1],d=2*(distance(l,u)||1);
          return [(u[0]-l[0])/d,(u[1]-l[1])/d];
        });
        function axis(i,t,k){
          const a=pts[i][k],b=pts[i+1][k],s=1-t;
          if(!r.smooth)return a*s+b*t;
          return a*s*s*(1+2*t)+b*t*t*(1+2*s)+3*t*s*chords[i]*(s*tangents[i][k]-t*tangents[i+1][k]);
        }
        // Node_Path_Bridge estimates each cubic with 32 samples on [0, 1).
        // Its local parameter is linear within that span.
        const spans=r.pathSeeded&&r.smooth?chords.map((_,i)=>{
          let x=pts[i][0],y=pts[i][1],length=0;
          for(let k=1;k<32;k++){
            const u=axis(i,k/32,0),v=axis(i,k/32,1);
            length+=Math.hypot(u-x,v-y);x=u;y=v;
          }
          return length;
        }):chords;
        const length=spans.reduce((s,a)=>s+a,0),min=Math.min(p.size,r.min||1);
        // Scatter advances the line index at the end of the copy.
        const end=Math.min(steps*p.count,(j+1)*p.count+(r.pathSeeded?1:0));
        for(let m=j*p.count+(r.pathSeeded&&j?1:0);m<end;m++){
          const seed=p.seed+2*m;
          let local=seed+m*100*Math.PI;
          const progress=r.pathSeeded?fract(raster.random1D(seed,r.sequence)+r.shift):r.scatter?rand():(m-j*p.count)/p.count;
          if(r.window&&(progress<r.window[0]||progress>r.window[1]))continue;
          let pos=length*progress,i=0;
          while(i<spans.length-1&&pos>spans[i])pos-=spans[i++];
          const t=pos/(spans[i]||1);
          let radius,x=axis(i,t,0),y=axis(i,t,1),sample;
          const wig=r.wiggle||[];
          if(r.pathSeeded){
            // Only variable axes consume scale seeds. Uniform scale uses
            // the larger draw. Distance always reserves two seed slots.
            radius=scatterScale(min,p.size,local,r.sequence)*.5;
            if(min!==p.size)local+=2;
            if(r.distance){
              x+=(2*raster.random1D(local,r.sequence)-1)*r.distance;
              y+=(2*raster.random1D(local+1,r.sequence)-1)*r.distance;
            }
            local+=2;
            if(wig[0]||wig[1])x+=wig[0]+raster.random1D(local++,r.sequence)*(wig[1]-wig[0]);
            if(wig[2]||wig[3])y+=wig[2]+raster.random1D(local++,r.sequence)*(wig[3]-wig[2]);
            // Position, rotation and scale offsets each reserve two slots.
            // Circular stamps are rotation-invariant. Still reserve both
            // rotation seeds before sampling scale and gradient.
            x+=m*(r.step?.[0]||0);y+=m*(r.step?.[1]||0);
            if(r.offset?.some(Boolean)){
              const t=raster.random1D(local,r.sequence);
              x+=r.offset[0]+t*(r.offset[1]-r.offset[0]);y+=r.offset[2]+t*(r.offset[3]-r.offset[2]);
            }
            if(r.radial?.some(Boolean)){
              const shift=r.radial[0]+(r.radial[1]-r.radial[0])*raster.random1D(local+1,r.sequence);
              const dx=x-w*(r.area?.[0]??.5),dy=y-h*(r.area?.[1]??.5),d=Math.hypot(dx,dy)||1;
              x+=shift*dx/d;y+=shift*dy/d;
            }
            if(r.scaleOffset?.some(Boolean)){
              const t=raster.random1D(local+4,r.sequence),a=r.scaleOffset;
              radius+=Math.max(a[0]+t*(a[1]-a[0]),a[2]+t*(a[3]-a[2]))/2;
            }
            if(r.scaleRange){
              const [a,b]=r.scaleRange;
              radius*=a===b?a:a+(b-a)*raster.random1D(local+5,r.sequence);
            }
            radius=Math.min(128,Math.max(0,radius));
            if(!radius)continue;
            x+=radius*(1-2*(r.anchor?.[0]??.5));y+=radius*(1-2*(r.anchor?.[1]??.5));
            if(r.snap){x=Math.round(x);y=Math.round(y);}
            sample=colors?fract(raster.random1D(local+6,r.sequence)+r.hueShift):0;
          }else{
            radius=(min+rand()*(p.size-min))*.5;
            if(r.wiggle){
              x+=(wig[0]||0)+rand()*((wig[1]||0)-(wig[0]||0));
              y+=(wig[2]||0)+rand()*((wig[3]||0)-(wig[2]||0));
            }
            sample=colors?rand():0;
          }
          let ink=colors?.[Math.round(sample*255)]||color;
          if(r.alpha&&(r.alpha[0]!==1||r.alpha[1]!==1)){
            const [a,b]=r.alpha;
            const opacity=a===b?a:a+(b-a)*raster.random1D(local+6+Number(r.keys?.length!==1),r.sequence);
            ink=ink.slice();ink[3]*=clamp(opacity);
            if(!ink[3])continue;
          }
          stampCircle(out,w,h,x,y,radius,ink,r.mode,r.pathSeeded);
        }
      }
      return out;
    }
    for(let j=steps-1;j>=0;j--){
      const q=j*(curves.length-1)/(steps-1||1),a=Math.floor(q),b=Math.ceil(q);
      for(let i=0;i<p.count;i++){
        const t=fract(i/p.count+rand()*.9/p.count),[u,v]=point(curves[a],t),[U,V]=point(curves[b],t);
        const x=u+(U-u)*(q-a),y=v+(V-v)*(q-a),size=p.size*rand();
        const radius=Math.max(Math.min(p.size,r.min||1),size)*.64;
        segment(out,w,h,x,y,x,y,radius,colors?.[integer(255*(.72*(1-j/(steps||1))+.5*rand()),0,255)]||color);
      }
    }
    return out;
  }
  function falling(n,v,dims){
    const area=v(3),p=n.p;
    p.x=integer(100*area[0]/dims[0],0,100);p.y=integer(100*area[1]/dims[1],0,100);
    p.radius=integer(100*area[2]/dims[0],1,100);p.count=integer(v(4),1,500);p.seed=integer(v(2),0,999999);
    n.renderParams={fall:true,keys:gradient(v(13)),floor:v(16)};
  }
  function emitter(n,v,dims,frames,sprite,active){
    const area=v(3),p=n.p,stamp=n.type==='sprite_emitter';
    if(!Array.isArray(area))return;
    p.x=integer(area[0]*100,stamp?-200:0,stamp?300:100);
    p.y=integer(area[1]*100,stamp?-200:0,stamp?300:100);
    p.count=integer(v(2)?.[0]??v(2),1,stamp?256:500);p.radius=integer(area[2]*100,1,200);
    p.seed=integer(v(32),0,999999);
    if(!stamp)p.size=integer(v(17)?.[0],1,10);
    // Spawn switches are discrete. Existing particles live until their own expiry.
    const switches=active?.anim&&Array.isArray(active.r)?active.r.slice(0,256)
      .filter(k=>Number.isFinite(k?.[0]?.[1])&&typeof k[1]==='boolean')
      .map(k=>[k[0][1],k[1]]).sort((a,b)=>a[0]-b[0]):[];
    if(!switches.length&&v(27)===false)switches.push([0,false]);
    const preroll=v(65)===-1||!Number.isFinite(v(65))?frames:integer(v(65),0,frames);
    n.renderParams={emitter:true,frames,sprite,dims,switches,preroll,delay:v(1),area,burst:v(16)===1,loop:v(21),source:v(4),
      tickOnSpawn:stamp,fullSeed:true,seed:v(32),
      borderStream:stamp&&v(16)===0&&v(24)===1&&v(4)===1&&area[4]===1&&v(6)?.[0]===0&&v(8)?.[0]===0,
      animSpeed:v(23),rotationSpeed:v(9),pathIndex:v(84),scaleCurve:v(11),initialArea:stamp?[p.x,p.y,p.radius]:undefined,alphaCurve:v(14),snap:!!v(72),snapOrigin:stamp&&!!v(72),
      speed:v(18),life:Number.isFinite(v(5))?[v(5),v(5)]:v(5),direction:v(6),radial:v(29),rotation:v(8),align:v(15),scale:v(10),size:v(17),turn:v(34),
      keys:gradient(v(12)),spawn:gradient(v(28)),alpha:v(13),gravity:v(19),accel:v(7),physics:v(57),
      mode:v(73)};
  }
  // Random ellipse borders reseed for the angle. random_seed leaves the
  // first draw of the next seed consumed, which is also the next angle.
  // Advance this stream even for particles that have expired when seeking.
  function borderStream(r,seed,period=0){
    let theta=0,rng,index=0;
    if(period){
      // Uniform borders take one sequential stream starting with the
      // spawn amount. They never reseed for the point on the ellipse.
      rng=raster.artRandom(seed,r.sequence);
      rng.index(1);
    }else theta=raster.random1D(seed,r.sequence)*tau;
    function range(a,def=0,k=0){
      const x=Number(a?.[k]??def);
      return rng.range(x,Number(a?.[k+1]??x));
    }
    return ()=>{
      if(period)theta=tau*(index++%period)/period;
      const x=Math.cos(theta),y=-Math.sin(theta);
      if(!period){
        rng=raster.artRandom(++seed,r.sequence);
        theta=rng.next()*tau;
      }
      const life=rng.integer(r.life?.[0]??20,r.life?.[1]??20);
      if(period)rng.index(900000);else rng.next(); // per-particle seed
      const playback=range(r.animSpeed,1);
      const rotation=range(r.rotation,0,1);
      range(r.rotationSpeed,0,1);
      const size=range(r.size,1),scaleX=range(r.scale,1),scaleY=range(r.scale,1,2);
      const alpha=range(r.alpha,1),tint=rng.next();
      if(period){rng.next();rng.next();rng.next();} // path shift and both endpoints
      if(r.pathIndex===0)rng.index(1);
      const direction=range(r.direction,0,1),speed=range(r.speed),acc=range(r.accel);
      if(period)rng.next(); // friction
      const gravity=range(r.gravity),turn=range(r.turn);
      if(period)rng.next(); // ground offset
      return {x,y,life,rotation,size,scaleX,scaleY,alpha,tint,direction,speed,acc,gravity,turn,playback};
    };
  }
  function particles(n,w,h,src,out){
    const {p,renderParams:r={}}=n,rand=random(p.seed),colors=lut(r.keys),spawns=lut(r.spawn);
    const range=(a,b,i=0)=>{const l=Number(a?.[i]??b);return l+(Number(a?.[i+1]??l)-l)*rand();};
    // Preserve sub-percent positions until the corresponding editor control changes.
    const center=(k,value)=>r.initialArea?.[k]===value&&Number.isFinite(r.area?.[k])?r.area[k]:value/100;
    const cx=center(0,p.x)*w,cy=center(1,p.y)*h,rx=center(2,p.radius)*w,ry=h*(r.area?.[3]??p.radius/100);
    if(r.fall){
      for(let j=0;j<p.count;j++){
        const t=fract(rand()+p.phase/100),x=cx+rx*(2*rand()-1)+w*.04*Math.sin(t*tau+j);
        const y=cy+(range(r.floor,h)-cy)*t;
        segment(out,w,h,x,y,x,y,1,colors?.[integer(rand()*255,0,255)]||hex(p.color));
      }
      return out;
    }
    const delay=integer(r.delay,r.burst&&r.animation?0:1,512),time=Math.round(p.phase/100*(integer(r.frames,1,120)-1));
    const lifeMax=integer(Math.max(r.life?.[0]||1,r.life?.[1]||1),1,240);
    const frames=integer(r.frames,1,120);
    const periodic=!r.burst&&Number.isFinite(r.preroll);
    const warm=r.loop&&periodic?integer(r.preroll,0,frames):0;
    const sx=w/(r.dims?.[0]||w),sy=h/(r.dims?.[1]||h);
    // Replay only eligible births. Restart the schedule at frame zero even
    // when the timeline length isn't divisible by the emission interval.
    const births=[];
    const switches=Array.isArray(r.switches)?r.switches.slice(0,256).filter(Array.isArray):[];
    if(periodic){
      for(const cycle of warm?[-frames,0]:[0]){
        let ordinal=0,enabled=switches[0]?.[1]!==false,k=0;
        for(let f=0;f<frames&&cycle+f<=time;f+=delay){
          if(cycle+f< -warm)continue;
          while(k<switches.length&&switches[k][0]<=f)enabled=switches[k++][1];
          if(!enabled)continue;
          // Each enabled border spawn advances the emitter seed by 1000.
          // Keep the original replay stream for older saved sprite graphs.
          const offset=src&&!r.borderStream?Math.imul(f+512,131071):ordinal*1000;
          ordinal++;
          if(cycle+f>=time-lifeMax)births.push([cycle+f,offset]);
        }
      }
    }else{
      // Keep older saved graphs and single bursts on their original stream.
      const start=r.burst?delay:Math.floor(time/delay)*delay;
      for(let born=start;born>=time-lifeMax&&born<=time&&(born>=0||r.loop);born-=delay){
        births.unshift([born,Math.imul(born+512,131071)]);
        if(r.burst)break;
      }
    }
    const anim=n.sample&&r.animation;
    if(anim&&r.burst){
      births.length=0;
      let ordinal=0;
      for(let j=0;j<integer(anim.duration,1,120)&&delay+j<=time;j++){
        const enabled=switches.filter(k=>k[0]<=delay+j).at(-1)?.[1]??true;
        if(enabled)births.push([delay+j,ordinal++*1000]);
      }
    }
    const path=r.source===3&&r.spawnPath?flattenPaths([r.spawnPath],w,h)[0]:null;
    const lifeRange=periodic&&(!src||r.tickOnSpawn)&&Number.isFinite(r.life?.[1])?[r.life[0],r.life[1]+1]:null;
    let remaining=2048,budget=16000000;
    for(let index=births.length-1;index>=0&&remaining>0;index--){
      const [born,offset]=births[index];
      const streamSeed=(!r.fullSeed&&p.seed===r.seed%1000?r.seed:p.seed)+offset;
      const uniform=anim?.uniform&&r.source===1&&r.area?.[4]===1;
      const spawn=uniform?borderStream(r,streamSeed,anim.period>0?anim.period:p.count):
        r.borderStream?borderStream(r,streamSeed):null;
      const randomAtBirth=spawn?null:random(streamSeed);
      for(let m=0;m<p.count&&remaining-->0;m++){
        // Re-seed at birth so seeking and playing use identical trajectories.
        const bornAt=spawn?.(),randomValue=spawn?null:random(randomAtBirth()*4294967296);
        const pick=(a,d,j=0)=>{const l=Number(a?.[j]??d);return l+(Number(a?.[j+1]??l)-l)*randomValue();};
        // Desktop runs a simulation step between spawning a sprite and
        // drawing it. Include the final pose even for a one-frame sprite.
        const age=time-born+(r.tickOnSpawn?1:0),life=bornAt?.life??(lifeRange?Math.floor(pick(lifeRange,20)):pick(r.life,20));
        const t=age/Math.max(1,life);
        if(t>1||t===1&&!r.tickOnSpawn)continue;
        let sprite=src;
        if(anim){
          const len=integer(anim.length,1,120),speed=bornAt?.playback??pick(r.animSpeed,1);
          let frame=Math.abs(Math.round((anim.stretch?t*(len-1):age)*speed));
          if(anim.end===2&&frame>=len)continue;
          if(anim.end===1){
            frame%=2*len-1;
            if(frame>=len)frame=2*len-2-frame;
          }else frame%=len;
          sprite=n.sample(anim.start+frame*anim.step);
          if(!sprite)continue;
        }
        let x,y,a;
        if(bornAt){
          x=cx+rx*bornAt.x;y=cy+ry*bornAt.y;
          a=Math.atan2(cy-y,x-cx);
        }else{
          a=randomValue()*tau;
          const dist=r.source===1?1:Math.sqrt(randomValue());
          x=cx+rx*(r.area?.[4]?Math.cos(a)*dist:2*randomValue()-1);
          y=cy+ry*(r.area?.[4]?-Math.sin(a)*dist:2*randomValue()-1);
          if(path)[x,y]=point(path,a/tau);
        }
        const dir=(bornAt?.direction??pick(r.direction,0,1))*tau/360+(r.radial?a:0);
        const turn=(bornAt?.turn??pick(r.turn,0))*tau/360;
        const speed=bornAt?.speed??pick(r.speed,0),acc=bornAt?.acc??pick(r.accel,0),gravity=bornAt?.gravity??pick(r.gravity,0);
        // __VFX.step ignores gravity and acceleration when physics is off.
        // Keep draws for inactive ranges so the size and tint stream is stable.
        // Turning still uses the legacy angular approximation.
        if(r.physics===false&&!turn){
          x+=sx*speed*age*Math.cos(dir);
          y-=sy*speed*age*Math.sin(dir);
        }else for(let j=0;j<age;j++){
          const v=r.physics===false?speed:r.physics===true?Math.max(0,speed+acc*j):speed+acc*j;
          x+=sx*v*Math.cos(dir+turn*j);
          y+=sy*((r.physics===false?0:gravity*j)-v*Math.sin(dir+turn*j));
        }
        const heading=dir+turn*age;
        const angle=(bornAt?.rotation??pick(r.rotation,0,1))*tau/360+(r.align?heading:0),co=Math.cos(angle),si=Math.sin(angle);
        const base=spawns?.[integer((bornAt?.tint??randomValue())*255,0,255)]||[255,255,255,255];
        const color=colors?.[integer(t*255,0,255)]||[255,255,255,255];
        const tint=color.map((c,i)=>c*base[i]/65025);
        if(r.snap&&!r.snapOrigin){x=Math.round(x);y=Math.round(y);}
        const opacity=clamp((bornAt?.alpha??pick(r.alpha,1))*(Array.isArray(r.alphaCurve)?raster.curve(r.alphaCurve,t):1))*tint[3];
        const scale=Array.isArray(r.scaleCurve)?raster.curve(r.scaleCurve,t):1;
        const size=(src?(bornAt?.size??pick(r.size,1))*p.size/100:p.size)*scale;
        if(!(size>0&&opacity>0))continue;
        const W=src?(r.sprite?.[0]||1)*sx*(bornAt?.scaleX??pick(r.scale,1))*size:size;
        const H=src?(r.sprite?.[1]||1)*sy*(bornAt?.scaleY??pick(r.scale,1,2))*size:size;
        if(r.snap&&r.snapOrigin){
          // VFX snaps the transformed sprite origin, after rotating its pivot.
          const px=(W*co+H*si)*.5,py=(H*co-W*si)*.5;
          x=Math.round(x-px)+px;y=Math.round(y-py)+py;
        }
        const bw=(Math.abs(co*W)+Math.abs(si*H))/2,bh=(Math.abs(si*W)+Math.abs(co*H))/2;
        for(let v=Math.max(0,Math.floor(y-bh));v<Math.min(h,y+bh);v++)
          for(let u=Math.max(0,Math.floor(x-bw));u<Math.min(w,x+bw);u++){
            if(--budget<0)return out;
            const U=.5+((u+.5-x)*co-(v+.5-y)*si)/W,V=.5+((u+.5-x)*si+(v+.5-y)*co)/H;
            if(!(U>=0&&U<1&&V>=0&&V<1))continue;
            const i=4*(v*w+u),k=4*(Math.floor(V*h)*w+Math.floor(U*w));
            const alpha=opacity*(sprite?sprite[k+3]/255:1),rest=(1-alpha)*out[i+3]/255;
            if(!alpha)continue;
            for(let c=0;c<3;c++){
              const value=(sprite?sprite[k+c]:255)*tint[c];
              out[i+c]=r.mode===2?out[i+c]+value*alpha:
                r.mode===3?Math.max(out[i+c],value*alpha):
                r.mode===4&&out[i+3]?Math.min(out[i+c],value):(value*alpha+out[i+c]*rest)/(alpha+rest);
            }
            out[i+3]=255*(alpha+rest);
          }
      }
    }
    return out;
  }

  return {lut,gradientMode,configure,render,pathOptions,emitter,falling,gradient};
})();
if(typeof module!=='undefined')module.exports=Fidelity;
