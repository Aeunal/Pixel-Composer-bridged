'use strict';
// Straight RGBA, point sampled at pixel centers. Keep the descriptor and kernel
// together so worker, assistant and inspector expose exactly the same operations.
const Kernels=(()=>{
  const table={},pi=Math.PI,tau=2*pi,clamp=(v,max=1)=>Math.max(0,Math.min(max,v));
  const fract=x=>x-Math.floor(x),mix=(a,b,t)=>a+(b-a)*t;
  function hash(x,y,s){
    let v=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,1274126177);
    v=Math.imul(v^v>>>13,1274126177);return ((v^v>>>16)>>>0)/4294967296;
  }
  function grad(x,y,u,v,s){
    const a=hash(x,y,s)*tau;
    return u*Math.cos(a)+v*Math.sin(a);
  }
  function perlin(x,y,s){
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
    const fade=t=>t*t*t*(t*(t*6-15)+10);
    return mix(mix(grad(i,j,u,v,s),grad(i+1,j,u-1,v,s),fade(u)),
      mix(grad(i,j+1,u,v-1,s),grad(i+1,j+1,u-1,v-1,s),fade(u)),fade(v));
  }
  function simplex(x,y,s){
    const t=(x+y)*.3660254038,i=Math.floor(x+t),j=Math.floor(y+t),k=(i+j)*.2113248654;
    const u=x-i+k,v=y-j+k;
    function at(a,b){
      const p=u-a+(a+b)*.2113248654,q=v-b+(a+b)*.2113248654;
      return Math.max(0,.5-p*p-q*q)**4*grad(i+a,j+b,p,q,s);
    }
    return 60*(at(0,0)+(u>v?at(1,0):at(0,1))+at(1,1));
  }
  function cells(x,y,s,mode){
    let one=Infinity,two=Infinity,value=0;
    for(let i=Math.floor(x)-1;i<=Math.floor(x)+1;i++)for(let j=Math.floor(y)-1;j<=Math.floor(y)+1;j++){
      const u=x-i-hash(i,j,s),v=y-j-hash(i,j,s+1),d=u*u+v*v;
      if(d<one){two=one;one=d;value=hash(i,j,s+2);}else if(d<two)two=d;
    }
    return mode==='Regions'?value:mode==='Borders'?Math.sqrt(two)-Math.sqrt(one):Math.sqrt(one);
  }
  function register({types,categories,mappings,num,color,choice}){
    const seed=num('Seed',17,0,999999),scale=num('Scale',18,1,256),size=num('Size',8,1,128),
      width=num('Width',1,1,24),strength=num('Strength',50),radius=num('Radius',2,1,12),
      x=num('Center X',50),y=num('Center Y',50),angle=num('Angle',0,-180,180),
      ink=color('Color','#ffda87'),colors={a:color('Low','#20203e'),b:color('High','#ffbf78')},
      tone=color('Target','#ff9168'),shift={dx:num('Horizontal',2,-128,128),dy:num('Vertical',2,-128,128)},
      channel=choice('Channel',['Red','Green','Blue','Alpha']),cut=num('Threshold',50),
      edge=choice('Edges',['Clamp','Wrap','Clear']),sides=num('Sides',6,3,32);
    function add(category,name,params,op,inputs=['Surface'],fields={},title=name.replaceAll('_',' ')){
      const id=name==='Blur'?'gaussian':name.toLowerCase();
      if(types[id])throw Error('Duplicate '+id);
      types[id]={title:name==='Blur'?'Gaussian blur':title,params,inputs};
      (categories[category]??=[]).push(id);
      mappings['node_'+id]=[id,fields];table[id]=op;
    }
    const gen=(name,params,op,fields,title)=>add('Patterns',name,params,op,[],fields,title);
    for(const name of ['Perlin','Noise_Simplex','Ridge_Noise','Fold_Noise','Flow_Noise']){
      const f=name==='Noise_Simplex'?simplex:perlin;
      gen(name,{seed,scale,octaves:num('Octaves',3,1,6),...(name==='Flow_Noise'?{phase:num('Phase',25)}:{}),...colors},
        ({p,X,Y})=>{
          let u=X/p.scale,v=Y/p.scale,total=0,weight=1,sum=0;
          if(p.phase!==undefined){u+=Math.cos(p.phase*tau/100)*perlin(u,v,p.seed+9);v+=Math.sin(p.phase*tau/100)*perlin(u,v,p.seed+2);}
          for(let i=0;i<p.octaves;i++){
            const n=f(u,v,p.seed+i);
            total+=weight*(name==='Ridge_Noise'?1-2*Math.abs(n):name==='Fold_Noise'?Math.abs(n*3):.5+n);
            sum+=weight;weight*=.5;u*=2;v*=2;
          }
          return clamp(total/sum);
        },name==='Perlin'?{seed:[5],octaves:[3]}:name==='Noise_Simplex'?{seed:[14],octaves:[3]}:{});
    }
    gen('Cellular',{scale,seed,mode:choice('Pattern',['Distance','Regions','Borders']),...colors},
      ({X,Y,p})=>cells(X/p.scale,Y/p.scale,p.seed,p.mode),{seed:[3]});
    gen('Noise_Gaussian',{seed,strength,...colors},({X,Y,p})=>.5+Math.sqrt(-2*Math.log(1-hash(X,Y,p.seed)))*Math.cos(hash(X,Y,p.seed+1)*tau)*p.strength/240);
    gen('Noise_Aniso',{seed,scale,...colors},({X,Y,p})=>.5+perlin(X/p.scale,Y*1.3,p.seed));
    gen('Noise_Bubble',{seed,scale,...colors},({X,Y,p})=>Math.sqrt(clamp(1-(cells(X/p.scale,Y/p.scale,p.seed)*2)**2)));
    gen('Crack_Pattern',{scale,seed,width,...colors},({X,Y,p})=>+(cells(X/p.scale,Y/p.scale,p.seed,'Borders')*p.scale<p.width));
    gen('Grid',{size,width,...colors},({X,Y,p})=>+(X%p.size<p.width||Y%p.size<p.width));
    gen('Grid_Tri',{size,width,...colors},({X,Y,p})=>+[Y,.866*X+.5*Y,.866*X-.5*Y].some(a=>fract(a/p.size)*p.size<p.width));
    gen('Grid_Hex',{size,width,...colors},({X,Y,p})=>{
      const a=X/p.size,b=Y/p.size;
      const dist=(u,v)=>Math.max(Math.abs(u),.5*Math.abs(u)+.8660254*Math.abs(v));
      return +(Math.min(dist(fract(a)-.5,(fract(b/Math.sqrt(3))-.5)*Math.sqrt(3)),
        dist(a-Math.round(a),b-Math.round(b/Math.sqrt(3))*Math.sqrt(3)))>.5-.5*p.width/p.size);
    });
    gen('Dotted',{size,width,...colors},({X,Y,p})=>+(Math.hypot((X+.5)%p.size-p.size/2,(Y+.5)%p.size-p.size/2)<=p.width));
    gen('Weave',{size,...colors},({X,Y,p})=>1-Math.abs(fract(((Math.floor(X/p.size)+Math.floor(Y/p.size))%2?X:Y)/p.size)-.5)*1.8);
    gen('Zigzag',{size,width,...colors},({X,Y,p})=>+(fract(Y/p.size+Math.abs(fract(X/(2*p.size))-.5))<p.width/p.size));
    gen('Random_Tile',{size,seed,...colors},({X,Y,p})=>hash(Math.floor(X/p.size),Math.floor(Y/p.size),p.seed));
    gen('Quasicrystal',{scale,sides,angle,...colors},({U,V,p,rad})=>{
      let r=0;
      for(let j=0;j<p.sides;j++){const a=j*pi/p.sides+rad;r+=Math.cos((U*Math.cos(a)+V*Math.sin(a))*tau/p.scale);}
      return .5+.5*Math.cos(r);
    });
    gen('Wave_Interfere',{scale,angle,...colors},({U,V,p,rad})=>.5+.25*(Math.sin(Math.hypot(U-p.scale,V)*tau/p.scale+rad)+Math.sin(Math.hypot(U+p.scale,V)*tau/p.scale)));
    gen('Julia_Set',{real:num('Real ×100',-74,-200,200),imag:num('Imaginary ×100',12,-200,200),steps:num('Iterations',24,2,96),...colors},({u,v,p})=>{
      let a=(u-.5)*3,b=(v-.5)*3,k=0;
      while(a*a+b*b<4&&k<p.steps){const z=a*a-b*b+p.real/100;b=2*a*b+p.imag/100;a=z;k++;}
      return k/p.steps;
    });
    gen('Gradient_Cos',{angle,scale,...colors},({A,p})=>.5-.5*Math.cos(A*tau/p.scale));
    gen('UV_Cartesian',{},({u,v,out,i})=>{out[i]=255*u;out[i+1]=255*v;});
    gen('UV_Polar',{x,y,angle},({u,v,p,rad,out,i})=>{
      const a=u-p.x/100,b=v-p.y/100;out[i]=255*fract((Math.atan2(b,a)+rad)/tau+.5);out[i+1]=510*Math.hypot(a,b);
    });
    const geom={x,y,w:num('Half width %',35,1,200),h:num('Half height %',35,1,200),angle,color:ink};
    const shapes={
      Rectangle:(a,b)=>Math.max(Math.abs(a),Math.abs(b))<=1,
      Ellipse:(a,b)=>a*a+b*b<=1,
      Diamond:(a,b)=>Math.abs(a)+Math.abs(b)<=1,
      Triangle:(a,b)=>Math.abs(a)*2<=b+1&&b<=1,
      Trapezoid:(a,b)=>Math.abs(b)<=1&&Math.abs(a)<=.75+b*.25,
      'Round_Rectangle':(a,b)=>Math.hypot(Math.max(0,Math.abs(a)-.7),Math.max(0,Math.abs(b)-.7))<=.3,
      Pie:(a,b,p)=>a*a+b*b<=1&&fract(Math.atan2(b,a)/tau)<=p.arc/360,
      Polygon:(a,b,p)=>Math.hypot(a,b)*Math.cos((fract((Math.atan2(b,a)+pi/2)/tau*p.sides)-.5)*tau/p.sides)<=Math.cos(pi/p.sides),
      Star:(a,b,p)=>{
        const t=Math.abs(fract((Math.atan2(b,a)+pi/2)*p.sides/tau+.5)-.5)*tau/p.sides;
        return Math.hypot(a,b)*(Math.cos(t)+Math.sin(t)*(100/p.inner-Math.cos(pi/p.sides))/Math.sin(pi/p.sides))<=1;
      },
      Donut:(a,b,p)=>a*a+b*b<=1&&a*a+b*b>=(p.inner/100)**2,
      Cross:(a,b,p)=>Math.max(Math.abs(a),Math.abs(b))<=1&&Math.min(Math.abs(a),Math.abs(b))<=p.inner/100,
      Heart:(a,b)=>(a*a+b*b-1)**3+a*a*b**3<=0
    };
    const inner=num('Inner radius',42,1,99),arc=num('Arc',260,1,360);
    function drawShape(c){
      const {p,A,B,w,h,out,i}=c;
      if(shapes[p.shape](100*A/(w*p.w),100*B/(h*p.h),p))c.paint(c.color);
      else out[i+3]=0;
    }
    add('Geometry','Shape_Fast',{shape:choice('Shape',Object.keys(shapes)),...geom,sides,inner,arc},drawShape,[],{},'Custom shape');
    mappings.node_shape=['shape_fast',{color:[10,'color'],angle:[19],sides:[4]}];
    for(const name of Object.keys(shapes).slice(0,9)){
      const params={...geom};
      if(['Polygon','Star'].includes(name))params.sides=sides;
      if(name==='Star')params.inner=inner;
      if(name==='Pie')params.arc=arc;
      add('Geometry','PB_Draw_'+name,params,c=>{
        if(shapes[name](100*c.A/(c.w*c.p.w),100*c.B/(c.h*c.p.h),c.p))c.paint(c.color);
        else c.out[c.i+3]=0;
      },[],{},name.replaceAll('_',' '));
    }
    for(const name of ['rectangle','ellipse','polygon'])mappings['node_shape_'+name]=['pb_draw_'+name,{}];
    add('Geometry','Line_2Points',{x1:num('Start X',0),y1:num('Start Y',0),x2:num('End X',100),y2:num('End Y',100),width,color:ink},c=>{
      const {p,u,v,w,h}=c,dx=w*(p.x2-p.x1)/100,dy=h*(p.y2-p.y1)/100,a=w*(u-p.x1/100),b=h*(v-p.y1/100);
      const t=clamp((a*dx+b*dy)/(dx*dx+dy*dy||1));
      if(Math.hypot(a-dx*t,b-dy*t)<=p.width*.5)c.paint(c.color);else c.out[c.i+3]=0;
    },[],{},'Line between points');
    mappings.node_line=mappings.node_pb_draw_line=['line_2points',{}];
    const fx=(name,params,op,fields)=>add('Filters',name,params,op,['Surface'],fields);
    const toneOp=(name,params,op,fields)=>add('Channels',name,params,op,['Surface'],fields);
    const mapRGB=fn=>c=>{for(let k=0;k<3;k++)c.out[c.i+k]=255*fn(c.src[c.i+k]/255,c.p,k,c);};
    toneOp('Gamma_Map',{gamma:num('Gamma ×100',180,10,500)},mapRGB((v,p)=>v**(100/p.gamma)));
    toneOp('Level',{low:num('Black point',12,0,99),high:num('White point',90,1,100),strength:num('Mix',100)},
      mapRGB((v,p)=>mix(v,clamp((100*v-p.low)/Math.max(1,p.high-p.low)),p.strength/100)),{strength:[7,'unit']});
    toneOp('Curve',{amount:num('Bend',40,-100,100)},mapRGB((v,p)=>v+v*(1-v)*p.amount/100));
    toneOp('Linearize',{mode:choice('Direction',['To linear','To sRGB'])},mapRGB((v,p)=>p.mode==='To linear'?
      v<=.04045?v/12.92:((v+.055)/1.055)**2.4:v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055));
    toneOp('Tonemap_ACE',{exposure:num('Exposure',165,0,600)},mapRGB((v,p)=>{
      const a=v*p.exposure/100;return a*(2.51*a+.03)/(a*(2.43*a+.59)+.14);
    }));
    toneOp('White_Balance',{heat:num('Temperature',20,-100,100),tint:num('Tint',0,-100,100)},
      mapRGB((v,p,k)=>v*(1+(k===1?p.tint:k===0?p.heat:-p.heat)/100)));
    toneOp('Bit_Reduce',{bits:num('Bits',3,1,8)},mapRGB((v,p)=>Math.floor(v*255/2**(8-p.bits))/(2**p.bits-1)));
    toneOp('BW',{cut},c=>c.gray(c.luma(c.i)*100>=c.p.cut*255?255:0));
    toneOp('RGB_Channel',{channel},c=>c.gray(c.src[c.i+c.ch]));
    toneOp('HSV_Channel',{component:choice('Component',['Hue','Saturation','Value'])},c=>{
      const {src,i,p}=c,r=src[i],g=src[i+1],b=src[i+2],m=Math.max(r,g,b),d=m-Math.min(r,g,b);
      const hue=d?fract((m===r?(g-b)/d:m===g?(b-r)/d+2:(r-g)/d+4)/6):0;
      c.gray(p.component==='Value'?m:p.component==='Hue'?255*hue:m?255*d/m:0);
    });
    const chans=['Red','Green','Blue','Alpha','Zero','One'];
    toneOp('Channel_Swizzle',Object.fromEntries(chans.slice(0,4).map((k,i)=>[k,choice(k,[chans[2-i>=0?2-i:i],...chans.filter(v=>v!==chans[2-i>=0?2-i:i])])])),
      c=>{for(let k=0;k<4;k++){const a=chans.indexOf(c.p[chans[k]]);c.out[c.i+k]=a<4?c.src[c.i+a]:a===5?255:0;}});
    toneOp('Alpha_Grey',{},c=>{c.gray(c.src[c.i+3]);c.out[c.i+3]=255;});
    toneOp('Grey_Alpha',{color:ink},c=>{c.paint(c.color);c.out[c.i+3]=c.luma(c.i)*c.src[c.i+3]/255;},{color:[2,'color']});
    toneOp('Alpha_Cutoff',{cut},c=>{if(c.src[c.i+3]<c.p.cut*2.55)c.out[c.i+3]=0;},{cut:[1,'unit']});
    toneOp('Multiply_Alpha',{strength:num('Alpha %',50,0,200)},c=>{c.out[c.i+3]*=c.p.strength/100;});
    for(const name of ['Color_Select','Color_Remove','Color_replace']){
      toneOp(name,{target:tone,tolerance:num('Tolerance',18),...(name==='Color_replace'?{color:ink}:{})},c=>{
        const {src,i,target,p}=c;
        const hit=Math.hypot(src[i]-target[0],src[i+1]-target[1],src[i+2]-target[2])<=4.417*p.tolerance;
        if(name==='Color_replace'){if(hit)c.paint(c.color);}
        else if(hit===(name==='Color_Remove'))c.out[i+3]=0;
      });
    }
    toneOp('Grain',{seed,strength},c=>{
      const n=(hash(c.X,c.Y,c.p.seed)-.5)*c.p.strength*2.55;
      for(let k=0;k<3;k++)c.out[c.i+k]+=n;
    });
    toneOp('Normalize',{},mapRGB((v,p,k,c)=>(v*255-c.min[k])/(c.max[k]-c.min[k]||255)));
    toneOp('Average',{},c=>c.paint(c.avg));
    add('Channels','Override_Channel',{channel},c=>{c.out[c.i+c.ch]=c.luma(c.i,c.fg);},['Surface','Replacement']);
    add('Channels','Pixel_Math',{operation:choice('Operation',['Subtract','Divide','Min','Max','Overlay','Exclusion','Hard light'])},
      mapRGB((v,p,k,c)=>{
        const b=c.fg[c.i+k]/255;
        switch(p.operation){
          case 'Subtract':return v-b;
          case 'Divide':return v/(b||1/255);
          case 'Min':return Math.min(v,b);
          case 'Max':return Math.max(v,b);
          case 'Exclusion':return v+b-2*b*v;
          default:return (p.operation==='Overlay'?v:b)<.5?2*v*b:1-2*(1-v)*(1-b);
        }
      }),['Surface','Operand']);
    const warp=(name,params,op,fields)=>add('Warp',name,params,op,['Surface'],fields);
    warp('Flip',{axis:choice('Axis',['Horizontal','Vertical','Both'])},c=>c.sample(c.p.axis==='Vertical'?c.X:c.w-1-c.X,c.p.axis==='Horizontal'?c.Y:c.h-1-c.Y));
    warp('Skew',{sx:num('Skew X',30,-200,200),sy:num('Skew Y',0,-200,200),edge},c=>c.sample(c.X-c.V*c.p.sx/100,c.Y-c.U*c.p.sy/100));
    warp('Bend',{amount:num('Bend',35,-100,100),edge},c=>c.sample(c.X,c.Y-c.h*c.p.amount/100*(4*(c.u-.5)**2-.5)));
    warp('Scale',{sx:num('Scale X %',150,1,500),sy:num('Scale Y %',150,1,500),x,y,edge},c=>c.sample(c.X+c.U*(100/c.p.sx-1),c.Y+c.V*(100/c.p.sy-1)));
    warp('Polar',{x,y,angle,edge},c=>c.sample(fract((Math.atan2(c.V,c.U)+c.rad)/tau+.5)*c.w-.5,2*Math.hypot(c.U/c.w,c.V/c.h)*c.h-.5));
    warp('Twirl',{x,y,angle:num('Twist',135,-720,720),radius:num('Radius %',50,1,150),edge},c=>{
      const a=c.rad*clamp(1-Math.hypot(c.U,c.V)*100/(c.p.radius*Math.min(c.w,c.h)));
      c.rotate(a);
    });
    warp('Mirror_Polar',{x,y,sides,angle,edge},c=>{
      const a=Math.atan2(c.V,c.U),b=tau/c.p.sides;
      c.rotate(Math.abs(fract((a+c.rad)/b)-.5)*b-a);
    });
    warp('Barrel_Distort',{x,y,amount:num('Distortion',40,-100,100),edge},c=>{
      const d=4*((c.U/c.w)**2+(c.V/c.h)**2)*c.p.amount/100;c.sample(c.X+c.U*d,c.Y+c.V*d);
    });
    warp('Spherize',{x,y,strength,edge},c=>{
      const t=2*Math.hypot(c.U/c.w,c.V/c.h),r=t>0&&t<1?(Math.asin(t)*2/pi/t-1)*c.p.strength/100:0;
      c.sample(c.X+c.U*r,c.Y+c.V*r);
    });
    warp('Shuffle',{size,seed},c=>{
      const a=Math.floor(c.X/c.p.size),b=Math.floor(c.Y/c.p.size);
      c.sample(Math.floor(hash(a,b,c.p.seed)*Math.ceil(c.w/c.p.size))*c.p.size+c.X%c.p.size,
        Math.floor(hash(a,b,c.p.seed+1)*Math.ceil(c.h/c.p.size))*c.p.size+c.Y%c.p.size);
    });
    warp('Scatter',{seed,size,edge},c=>c.sample(c.X+(hash(c.X,c.Y,c.p.seed)-.5)*c.p.size,c.Y+(hash(c.X,c.Y,c.p.seed+1)-.5)*c.p.size));
    warp('Padding',{width,color:ink},c=>{if(Math.min(c.X,c.Y,c.w-1-c.X,c.h-1-c.Y)<c.p.width)c.paint(c.color);},{color:[3,'color']});
    warp('Crop',{x,y,w:num('Width %',70,1,100),h:num('Height %',70,1,100)},c=>{
      if(Math.abs(c.U)>c.w*c.p.w/200||Math.abs(c.V)>c.h*c.p.h/200)c.out[c.i+3]=0;
    });
    add('Warp','Displace',{...shift,edge},c=>c.sample(c.X+(c.fg[c.i]/127.5-1)*c.p.dx,c.Y+(c.fg[c.i+1]/127.5-1)*c.p.dy),['Surface','Displace map']);
    add('Warp','Texture_Remap',{edge},c=>c.sample(c.fg[c.i]*(c.w-1)/255,c.fg[c.i+1]*(c.h-1)/255),['Surface','UV map']);
    fx('Vignette',{strength,x,y},mapRGB((v,p,k,c)=>v*(1-clamp(2*((c.U/c.w)**2+(c.V/c.h)**2))*p.strength/100)));
    fx('Interlaced',{strength,width},mapRGB((v,p,k,c)=>v*(Math.floor(c.Y/p.width)%2?1-p.strength/100:1)));
    fx('Chromatic_Aberration',{...shift,edge},c=>{
      c.out[c.i]=c.src[c.at(c.X+c.p.dx,c.Y+c.p.dy)]||0;
      const j=c.at(c.X-c.p.dx,c.Y-c.p.dy);c.out[c.i+2]=j<0?0:c.src[j+2];
    });
    fx('Emboss',{width,strength},c=>c.gray(128+(c.luma(c.at(c.X+c.p.width,c.Y+c.p.width))-c.luma(c.at(c.X-c.p.width,c.Y-c.p.width)))*c.p.strength/50));
    fx('Edge_Detect',{strength},c=>{
      const f=(x,y)=>c.luma(c.at(c.X+x,c.Y+y)),a=f(-1,-1),b=f(1,-1),d=f(-1,1),e=f(1,1);
      c.gray(Math.hypot(b+e-a-d+2*(f(1,0)-f(-1,0)),d+e-a-b+2*(f(0,1)-f(0,-1)))*c.p.strength/100);
    });
    for(const name of ['Dilate','Erode']){
      fx(name,{radius,mode:choice('Metric',['Alpha','Luminance'])},c=>{
        let best=c.i,score=name==='Dilate'?-1:256;
        for(let k=-c.p.radius;k<=c.p.radius;k++){
          const j=c.vertical?c.at(c.X,c.Y+k):c.at(c.X+k,c.Y);
          const v=c.p.mode==='Alpha'?c.src[j+3]:c.luma(j);
          if((name==='Dilate'?v>score:v<score)||v===score&&j===c.i){score=v;best=j;}
        }
        c.copy(best);
      },{radius:[1]});
    }
    fx('De_Stray',{count:num('Minimum neighbors',2,1,8)},c=>{
      let count=0;
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if((a||b)&&c.src[c.at(c.X+a,c.Y+b)+3])count++;
      if(count<c.p.count)c.out[c.i+3]=0;
    });
    fx('Shadow',{...shift,color:color('Shadow','#181426'),strength:num('Opacity',80)},c=>{
      const j=c.at(c.X-c.p.dx,c.Y-c.p.dy,true);
      if(j<0)return;
      const a=c.src[c.i+3]/255,b=(1-a)*c.src[j+3]*c.p.strength/25500;
      if(a+b>0)for(let k=0;k<3;k++)c.out[c.i+k]=(a*c.src[c.i+k]+b*c.color[k])/(a+b);
      c.out[c.i+3]=(a+b)*255;
    });
    fx('2D_Extrude',{angle:num('Angle',45,-180,180),depth:num('Depth',6,1,64),strength},c=>{
      if(c.src[c.i+3])return;
      for(let t=1;t<=c.p.depth;t++){
        const j=c.at(c.X-t*c.co,c.Y-t*c.si,true);
        if(j>=0&&c.src[j+3]){c.copy(j);for(let k=0;k<3;k++)c.out[c.i+k]*=1-c.p.strength/100;break;}
      }
    });
    for(const name of ['Blur_Directional','Blur_Radial','Blur_Zoom','Blur','Blur_Simple']){
      const params=name==='Blur_Directional'?{radius,angle}:name==='Blur_Radial'||name==='Blur_Zoom'?{radius,x,y}:{radius};
      fx(name,params,c=>{
        let r=0,g=0,b=0,a=0,sum=0;
        for(let t=-c.p.radius;t<=c.p.radius;t++){
          let j,weight=1;
          if(name==='Blur_Directional')j=c.at(c.X+t*c.co,c.Y+t*c.si);
          else if(name==='Blur_Radial')j=c.rotated(t*.02);
          else if(name==='Blur_Zoom')j=c.at(c.X+t*.02*c.U,c.Y+t*.02*c.V);
          else{
            j=c.vertical?c.at(c.X,c.Y+t):c.at(c.X+t,c.Y);
            weight=name==='Blur'?Math.exp(-2*t*t/(c.p.radius*c.p.radius)):c.p.radius+1-Math.abs(t);
          }
          const alpha=c.src[j+3]*weight;sum+=weight;
          r+=c.src[j]*alpha;g+=c.src[j+1]*alpha;b+=c.src[j+2]*alpha;a+=alpha;
        }
        c.out[c.i]=r/(a||1);c.out[c.i+1]=g/(a||1);c.out[c.i+2]=b/(a||1);c.out[c.i+3]=a/sum;
      },name==='Blur'?{radius:[1]}:{});
    }
    for(const name of ['High_Pass','Deblur','Bloom','Glow','Blur_Contrast']){
      fx(name,{radius,strength,...(name==='Bloom'?{cut}:{})},mapRGB((v,p,k,c)=>{
        const b=c.blurred[c.i+k]/255,t=p.strength/100;
        if(name==='High_Pass')return .5+(v-b)*2*t;
        if(name==='Deblur')return v+(v-b)*t*3;
        if(name==='Blur_Contrast')return .5+(b-.5)*(1+t*4);
        if(name==='Glow'){c.out[c.i+3]=Math.max(c.src[c.i+3],c.blurred[c.i+3]*t);return 1-(1-v)*(1-b*t);}
        return v+b*t;
      }));
    }
    // The desktop Gaussian blur is distinct from the legacy mobile box blur.
    mappings.node_blur=['gaussian',{radius:[1]}];
    mappings.node_blur_box=['blur',{radius:[1]}];
    add('Channels','Blend_Height',{strength},c=>{
      const t=clamp(.5+(c.luma(c.i,c.fg)-c.luma(c.i))/Math.max(1,c.p.strength*2.55));
      for(let k=0;k<4;k++)c.out[c.i+k]=mix(c.src[c.i+k],c.fg[c.i+k],t);
    },['Background','Foreground']);
  }
  const rgb=hex=>hex&&[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  function render(n,w,h,src,fg,reuse,process){
    const {p,type}=n,op=table[type];
    const rad=(p.angle||0)*pi/180,co=Math.cos(rad),si=Math.sin(rad);
    const ox=w*(p.x??50)/100,oy=h*(p.y??50)/100,low=rgb(p.a),high=rgb(p.b);
    const out=reuse?reuse.fill(0):new Uint8ClampedArray(w*h*4);
    const c={p,w,h,src,fg,out,rad,co,si,color:rgb(p.color),target:rgb(p.target),
      ch:['Red','Green','Blue','Alpha'].indexOf(p.channel),
      copy(j){for(let k=0;k<4;k++)out[c.i+k]=j<0?0:c.src[j+k];},
      paint(a){for(let k=0;k<3;k++)out[c.i+k]=a[k];},
      gray(v){out[c.i]=out[c.i+1]=out[c.i+2]=v;},
      luma(j,a=c.src){return .2126*a[j]+.7152*a[j+1]+.0722*a[j+2];},
      at(x,y,clear=false){
        x=Math.round(x);y=Math.round(y);
        if(x<0||x>=w||y<0||y>=h){
          if(clear||p.edge==='Clear')return -1;
          if(p.edge==='Wrap'){x=(x%w+w)%w;y=(y%h+h)%h;}
          else{x=clamp(x,w-1);y=clamp(y,h-1);}
        }
        return 4*(y*w+x);
      },
      sample(x,y){c.copy(c.at(x,y));},
      rotated(a){return c.at(ox+c.U*Math.cos(a)-c.V*Math.sin(a)-.5,oy+c.U*Math.sin(a)+c.V*Math.cos(a)-.5);},
      rotate(a){c.copy(c.rotated(a));}
    };
    if(['high_pass','deblur','bloom','glow','blur_contrast'].includes(type)){
      let image=src;
      if(type==='bloom'){
        image=src.slice();
        for(let i=0;i<image.length;i+=4)if(c.luma(i)<p.cut*2.55)image[i]=image[i+1]=image[i+2]=0;
      }
      c.blurred=process({type:'blur',p:{radius:p.radius}},w,h,image);
    }
    if(type==='normalize'||type==='average'){
      c.max=[0,0,0];c.min=[255,255,255];c.avg=[0,0,0];
      for(let i=0;i<src.length;i+=4)for(let k=0;k<3;k++){
        c.max[k]=Math.max(c.max[k],src[i+k]);c.min[k]=Math.min(c.min[k],src[i+k]);c.avg[k]+=src[i+k]/(w*h);
      }
      for(let k=0;k<3;k++)if(c.max[k]===c.min[k])c.min[k]=0;
    }
    const twoPass=['gaussian','blur_simple','erode','dilate'].includes(type);
    for(let pass=0;pass<=(twoPass?1:0);pass++){
      c.vertical=!!pass;
      if(pass)c.src=out.slice();
      if(src)out.set(c.src);
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        c.i=i;c.X=x;c.Y=y;c.u=(x+.5)/w;c.v=(y+.5)/h;
        c.U=x+.5-ox;c.V=y+.5-oy;c.A=c.U*co+c.V*si;c.B=c.V*co-c.U*si;
        if(!src)out[i+3]=255;
        const t=op(c);
        if(low)for(let k=0;k<3;k++)out[i+k]=mix(low[k],high[k],clamp(t));
      }
    }
    return out;
  }
  return {register,render,has:id=>Object.hasOwn(table,id)};
})();
if(typeof module!=='undefined')module.exports=Kernels;
