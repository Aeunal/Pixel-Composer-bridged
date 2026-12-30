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
      mappings['node_'+name.toLowerCase()]=[id,fields];table[id]=op;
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
    gen('Gradient_Stops',{shift:num('Shift %',0,-200,200),direction:choice('Type',['Linear','Circular','Angular','Diamond']),angle,
      x:num('Center X',50,-200,300),y:num('Center Y',50,-200,300),
      count:num('Stops',2,1,6),...Object.fromEntries(Array.from({length:6},(_,i)=>[
        ['at'+i,num('Position '+(i+1),i?100:0)],['stop'+i,color('Color '+(i+1),i?'#ffbf78':'#20203e')],
        ['opacity'+i,num('Alpha '+(i+1),100)]
      ]).flat())},c=>{
      const {U,V,w,h,p,rad,stops,out,i}=c,u=U/w,v=V/h;
      let t=100*(p.direction==='Linear'?clamp(.5+c.A/w):p.direction==='Circular'?clamp(Math.hypot(u,v)*2):
        p.direction==='Diamond'?clamp((Math.abs(u)+Math.abs(v))*2):fract((Math.atan2(v,u)+rad)/tau+.5));
      if(c.desktopGradient){
        const r=c.desktopGradient;
        const x=u*(r.aspect?w/h:1)/(r.ratio?.[0]||1),y=v/(r.ratio?.[1]||1);
        let value=p.direction==='Linear'?.5+u*c.co-v*c.si:p.direction==='Angular'?fract((Math.atan2(v,u)+rad)/tau):
          (p.direction==='Circular'?Math.hypot(x,y):Math.abs(x*c.co-y*c.si)+Math.abs(y*c.co+x*c.si))/((r.radius||.5)*Math.SQRT2);
        value=(value+p.shift/100+r.shift-.5)/(r.scale||1)+.5;
        t=100*(r.loop===1?fract(value):r.loop===2?1-Math.abs(2*fract(value/2)-1):clamp(value));
      }else if(p.shift)t=clamp((t+p.shift)/100)*100;
      if(c.ramp){out.set(c.ramp[Math.round(clamp(t/100)*255)],i);return;}
      let j=0;
      while(j<stops.length-1&&stops[j].at<t)j++;
      const a=stops[Math.max(0,j-1)],b=stops[j],m=clamp((t-a.at)/(b.at-a.at||1));
      for(let k=0;k<4;k++)out[i+k]=mix(a.rgba[k],b.rgba[k],m);
    },{},'Gradient stops');
    delete mappings.node_gradient_stops;
    gen('Gradient_Cos',{angle,scale,...colors},({A,p})=>.5-.5*Math.cos(A*tau/p.scale));
    gen('UV_Cartesian',{},({u,v,out,i})=>{out[i]=255*u;out[i+1]=255*v;});
    gen('UV_Polar',{x,y,angle},({u,v,p,rad,out,i})=>{
      const a=u-p.x/100,b=v-p.y/100;out[i]=255*fract((Math.atan2(b,a)+rad)/tau+.5);out[i+1]=510*Math.hypot(a,b);
    });
    const geom={x,y,w:num('Half width %',35,1,200),h:num('Half height %',35,1,200),angle,color:ink};
    const shapes={
      Line:(a,b,p)=>Math.abs(a)<=1&&Math.abs(b)<=p.inner/100,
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
      Half:(a,b)=>b>=0,
      Arc:(a,b,p)=>Math.abs(Math.hypot(a,b)-.9)<p.inner/100,
      Teardrop:(a,b,p)=>Math.abs(b)<1&&Math.abs(a)<(b>0?Math.sqrt(1-b*b):1+b)*p.inner/100,
      Leaf:(a,b)=>Math.abs(b)<1&&Math.abs(a)<.45*(1-b*b),
      Heart:(a,b)=>(a*a+b*b-1)**3+a*a*b**3<=0
    };
    const inner=num('Inner radius',42,1,99),arc=num('Arc',260,1,360);
    function drawShape(c){
      const {p,A,B,w,h,out,i}=c;
      if(shapes[p.shape](100*A/(w*p.w),100*B/(h*p.h),p))c.paint(c.color);
      else out[i+3]=0;
    }
    add('Geometry','Shape_Fast',{shape:choice('Shape',[...Object.keys(shapes).slice(1),'Line']),...geom,sides,inner,arc},drawShape,[],{},'Custom shape');
    mappings.node_shape=['shape_fast',{color:[10,'color'],angle:[19],sides:[4]}];
    for(const name of Object.keys(shapes).slice(1,10)){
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
    // Integer pixel indices. Walk only the segment, including both endpoints.
    const px=(label,v)=>num(label+' px',v,-2048,2048);
    add('Geometry','Pixel_Line',{x1:px('Start X',0),y1:px('Start Y',0),x2:px('End X',15),y2:px('End Y',15),color:ink},
      (out,w,h,p,rgba)=>{
        let x=p.x1,y=p.y1;
        const dx=Math.abs(p.x2-x),dy=-Math.abs(p.y2-y),sx=x<p.x2?1:-1,sy=y<p.y2?1:-1;
        let error=dx+dy;
        // Also bound malformed calls that bypass project validation.
        for(let i=0;i<=4096;i++){
          if(x>=0&&x<w&&y>=0&&y<h)out.set(rgba,4*(y*w+x));
          if(x===p.x2&&y===p.y2)break;
          const e=2*error;
          if(e>=dy){error+=dy;x+=sx;}
          if(e<=dx){error+=dx;y+=sy;}
        }
        return out;
      },[],{},'Pixel line');
    add('Geometry','Pixel_Shape',{x:px('Left',0),y:px('Top',0),w:num('Width px',8,1,2048),h:num('Height px',8,1,2048),
      shape:choice('Shape',['Rectangle','Ellipse','Diamond']),color:ink},c=>{
      const p=c.p,a=Math.abs(2*(c.X-p.x)+1-p.w)/p.w,b=Math.abs(2*(c.Y-p.y)+1-p.h)/p.h;
      if(p.shape==='Rectangle'?Math.max(a,b)<=1:p.shape==='Ellipse'?a*a+b*b<=1:a+b<=1)c.paint(c.color);
      else c.out[c.i+3]=0;
    },[],{},'Pixel shape');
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
      fx(name,{radius:num('Radius',2,1,32),mode:choice('Metric',['Alpha','Luminance'])},c=>{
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
    add('Composite','Composite',{x,y,angle,sx:num('Scale X %',100,1,500),sy:num('Scale Y %',100,1,500),opacity:num('Opacity',100)},c=>{
      const {i,p,w,h,src,fg}=c;
      const j=c.at(c.A*100/p.sx+w/2-.5,c.B*100/p.sy+h/2-.5,true);
      if(j<0)return;
      const f=fg[j+3]*p.opacity/25500,b=src[i+3]*(1-f)/255;
      if(f+b)for(let k=0;k<3;k++)c.out[i+k]=(f*fg[j+k]+b*src[i+k])/(f+b);
      c.out[i+3]=(f+b)*255;
    },['Background','Layer']);
    add('3D & light','3D_Particle',{x,y,seed,phase:num('Time',52),count:num('Count',20,1,100),
      radius:num('Spread',65,1,100),size:num('Size %',13,1,40),stretch:num('Depth %',130,10,250),
      gravity:num('Gravity',36,-100,100),color:ink},
      typeof module==='undefined'?volume:require('./volume.js'),[],{seed:[1]},'3D cube particles');
    add('Simulation','FLIP_Group_Inline',{x,y:num('Spawn Y',22),seed,steps:num('Time',20,0,60),
      rate:num('Particles per step',12,1,32),spread:num('Emitter radius',10,1,40),gravity:num('Gravity',64,-100,100),
      vx:num('Velocity X',10,-100,100),vy:num('Velocity Y',0,-100,100),flip:num('FLIP %',80),
      cut:num('Density threshold',15,1,100),color:color('Fluid','#64dbee')},
      typeof module==='undefined'?fluid:require('./fluid.js'),[],{},'FLIP fluid');
    warp('Warp',Object.fromEntries(['TL','TR','BL','BR'].flatMap((name,i)=>[
      [name+'x',num(name+' X',i%2*100,-100,200)],[name+'y',num(name+' Y',(i>>1)*100,-100,200)]
    ])),c=>{
      // Invert a bilinear quad using a bounded Newton iteration.
      const p=c.p,ax=p.TRx-p.TLx,ay=p.TRy-p.TLy,bx=p.BLx-p.TLx,by=p.BLy-p.TLy;
      const cx=p.BRx-p.BLx-ax,cy=p.BRy-p.BLy-ay;
      let u=c.u,v=c.v;
      for(let t=0;t<5;t++){
        const x=p.TLx+ax*u+bx*v+cx*u*v-100*c.u,y=p.TLy+ay*u+by*v+cy*u*v-100*c.v;
        const a=ax+cx*v,b=bx+cx*u,d=ay+cy*v,e=by+cy*u,det=a*e-b*d;
        if(Math.abs(det)<1e-6){c.out[c.i+3]=0;return;}
        u-=(x*e-b*y)/det;v-=(a*y-x*d)/det;
      }
      c.copy(c.at(u*c.w-.5,v*c.h-.5,true));
    });
    fx('Bevel',{size,cut,mode:choice('Mask',['Brightness','Alpha'])},c=>{
      c.gray(clamp(-c.field[c.i/4]/c.p.size)*255);
    });
    Object.assign(mappings,{
      node_grid_noise:['random_tile',{seed:[3]}],
      node_normal:['normal',{depth:[1]}],node_normal_light:['relight',{}],
      node_3d_mesh_extrude:['2d_extrude',{}]
    });
    fx('Pixel_Cloud',{seed,count:num('Count',800,1,10000),color:ink},c=>{
      const weight=c.luma(c.i)*c.src[c.i+3]/65025;
      if(hash(c.X,c.Y,c.p.seed)<weight*c.p.count/(c.w*c.h))c.paint(c.color);
      else c.out[c.i+3]=0;
    });
    fx('Colors_Replace',{count:num('Palette size',2,1,8),tolerance:num('Tolerance',10),
      ...Object.fromEntries(Array.from({length:8},(_,k)=>[
        ['from'+k,color('From '+(k+1),k?'#ffffff':'#000000')],
        ['to'+k,color('To '+(k+1),k?'#ffd885':'#242144')]
      ]).flat())},c=>{
      let dist=c.p.tolerance*4.417;
      for(const [a,b] of c.palette){
        const d=Math.hypot(c.src[c.i]-a[0],c.src[c.i+1]-a[1],c.src[c.i+2]-a[2]);
        if(d<=dist){c.paint(b);dist=d;}
      }
    },{tolerance:[3,'unit']});
    fx('Smear',{angle:num('Direction',45,-180,180),size},c=>{
      let best=c.i,light=c.luma(c.i)*c.src[c.i+3];
      for(let j=1;j<=c.p.size;j++){
        const k=c.at(c.X-j*c.co,c.Y-j*c.si),v=c.luma(k)*c.src[k+3];
        if(v>light){best=k;light=v;}
      }
      c.copy(best);
    },{angle:[2]});
    fx('Blobify',{radius,cut},c=>{
      const on=c.luma(c.i,c.blurred)*c.blurred[c.i+3]>=c.p.cut*650.25;
      c.gray(on?255:0);
    },{cut:[3,'unit']});
    fx('SDF',{size,cut,mode:choice('Mask',['Alpha','Brightness'])},c=>{
      const j=c.i/4,inside=c.field[j]<0;
      c.gray(127.5+(inside?1:-1)*127.5*(Math.abs(c.field[j])-.5)/c.p.size);c.out[c.i+3]=255;
    });
    fx('Region_Fill',{cut,seed,mode:choice('Mask',['Alpha','Brightness']),...colors},c=>hash(c.labels[c.i/4],0,c.p.seed),{seed:[4]});
    warp('9Slice',{width,scale:num('Center scale %',150,10,400)},c=>{
      function piece(a,len){
        const margin=Math.min(Math.floor((len-1)/2),c.p.width);
        if(a<margin||len-a<=margin)return a;
        return margin+fract((a-margin)*100/((len-2*margin)*c.p.scale))*(len-2*margin);
      }
      c.sample(piece(c.X,c.w),piece(c.Y,c.h));
    });
    warp('3D_Transform_Image',{pitch:num('Pitch',30,-89,89),yaw:num('Yaw',15,-89,89),angle,
        distance:num('Distance',200,101,500)},c=>{
      const x=c.A/c.w,y=c.B/c.h,dist=c.p.distance/100;
      const scale=1+(x*Math.tan(c.p.yaw*pi/180)-y*Math.tan(c.p.pitch*pi/180))/dist;
      if(scale<=0){c.out[c.i+3]=0;return;}
      c.copy(c.at(c.w*(.5+x/(scale*Math.cos(c.p.yaw*pi/180)))-.5,c.h*(.5+y/(scale*Math.cos(c.p.pitch*pi/180)))-.5,true));
    });
    gen('Recursive_Subdiv',{seed,depth:num('Depth',6,1,12),width:num('Gap',1,0,8),...colors},c=>{
      let x=c.u,y=c.v,w=c.w,h=c.h,k=1;
      for(let j=0;j<c.p.depth;j++){
        const t=.2+hash(k,0,c.p.seed)*.6;
        const side=w>=h,a=side?x:y;
        if(Math.abs(a-t)*(side?w:h)<c.p.width*.5)return 0;
        const next=a<t?a/t:(a-t)/(1-t),s=a<t?t:1-t;
        k=2*k+Number(a>=t);
        if(side){x=next;w*=s;}else{y=next;h*=s;}
      }
      return hash(k,1,c.p.seed);
    },{seed:[0],depth:[3]});
    gen('Random_Shape',{seed,count:num('Shapes',8,1,40),size,color:ink},c=>{
      for(const a of c.shapes){
        const dx=Math.abs(c.X-a.x),dy=Math.abs(c.Y-a.y);
        if((a.square?Math.max(dx,dy):Math.hypot(dx,dy))<a.r){c.paint(c.color);return;}
      }
      c.out[c.i+3]=0;
    },{seed:[1]});
    fx('FXAA',{strength:num('Mix',100)},c=>{
      // Estimate the local edge direction, then filter along its tangent.
      const {X,Y,i}=c,l=(x,y)=>c.luma(c.at(X+x,Y+y));
      const a=l(-1,-1),b=l(1,-1),d=l(-1,1),e=l(1,1),m=l(0,0);
      const hi=Math.max(a,b,d,e,m),lo=Math.min(a,b,d,e,m);
      if(hi-lo<Math.max(8,hi/8))return;
      const dx=d+e-a-b,dy=a+d-b-e;
      const len=Math.max(Math.abs(dx),Math.abs(dy),1);
      const j=c.at(X+dx/len,Y+dy/len),k=c.at(X-dx/len,Y-dy/len);
      for(let v=0;v<4;v++)c.out[i+v]=mix(c.src[i+v],(c.src[j+v]+c.src[k+v])*.5,c.p.strength/200);
    });
    fx('MK_Isoextrude',{depth:num('Depth %',16,0,100),strength:num('Side shade',45)},c=>{
      const h=c.h,d=Math.round(h*c.p.depth/100),mx=(c.u-.5),my=(c.v-.5+d/h/2)*2;
      c.out[c.i+3]=0;
      for(let z=0;z<=d;z++){
        const t=my-z*2/h,j=c.at((mx+t+.5)*c.w-.5,(t-mx+.5)*h-.5,true);
        if(j<0||!c.src[j+3])continue;
        c.copy(j);
        if(z)for(let k=0;k<3;k++)c.out[c.i+k]*=1-c.p.strength*(mx>0?.01:.005);
        break;
      }
    },{depth:[1,'unit']});
    fx('Color_Blind',{mode:choice('Vision',['Protanopia','Deuteranopia','Tritanopia'])},c=>{
      const {src,i,p}=c,r=src[i],g=src[i+1],b=src[i+2];
      if(p.mode==='Protanopia')c.paint([.567*r+.433*g,.558*r+.442*g,.242*g+.758*b]);
      else if(p.mode==='Deuteranopia')c.paint([.625*r+.375*g,.7*r+.3*g,.3*g+.7*b]);
      else c.paint([.95*r+.05*g,.433*g+.567*b,.475*g+.525*b]);
    });
    fx('Convolution',Object.fromEntries(['NW','N','NE','W','Center','E','SW','S','SE'].map((k,i)=>[k,num(k,[0,-1,0,-1,5,-1,0,-1,0][i],-16,16)])),c=>{
      for(let k=0;k<3;k++){
        let v=0;
        for(let j=0;j<9;j++)v+=c.weights[j]*c.src[c.at(c.X+j%3-1,c.Y+Math.floor(j/3)-1)+k];
        c.out[c.i+k]=v/(c.divisor||1);
      }
    });
    fx('Dither_Diffuse',{levels:num('Levels',3,2,16)},c=>{
      const {X,Y,w,src,out,i,errors}=c;
      for(let k=0;k<3;k++){
        const j=X*3+k,v=clamp(src[i+k]+errors[0][j],255),scale=255/(c.p.levels-1);
        out[i+k]=Math.round(v/scale)*scale;
        const diff=(v-out[i+k])/16;
        if(X<w-1){errors[0][j+3]+=diff*7;errors[1][j+3]+=diff;}
        if(X)errors[1][j-3]+=diff*3;
        errors[1][j]+=diff*5;
      }
      if(X===w-1){errors.reverse();errors[1].fill(0);}
    });
    fx('Kuwahara',{radius:num('Radius',2,1,4)},c=>{
      let best=Infinity;
      for(let side=0;side<4;side++){
        let r=0,g=0,b=0,t=0,sq=0,count=0;
        for(let x=0;x<=c.p.radius;x++)for(let y=0;y<=c.p.radius;y++){
          const j=c.at(c.X+(side&1?-x:x),c.Y+(side&2?-y:y)),v=c.luma(j);
          r+=c.src[j];g+=c.src[j+1];b+=c.src[j+2];t+=v;sq+=v*v;count++;
        }
        const variance=sq*count-t*t;
        if(variance<best){best=variance;c.paint([r/count,g/count,b/count]);}
      }
    });
    warp('Tile_Random',{size,seed},c=>{
      const u=c.X/c.p.size,v=c.Y/c.p.size,s=Math.floor(hash(Math.floor(u),Math.floor(v),c.p.seed)*4);
      c.sample((s&1?1-fract(u):fract(u))*c.w-.5,(s&2?1-fract(v):fract(v))*c.h-.5);
    });
    add('Warp','Blend_Depth',{strength},c=>{
      const i=c.i,j=c.fg[i+3]/255,t=j>c.src[i+3]/255-c.p.strength/100?j:0;
      for(let k=0;k<4;k++)c.out[i+k]=mix(c.src[i+k],c.fg[i+k],t);
    },['Background','Foreground']);
    // Keep the source names separate from mobile IDs and only write back
    // static ports for which we have an inverse conversion.
    Object.assign(mappings,{
      node_gradient:['gradient_stops',{}],node_colorize:['ramp',{mix:[4,'unit']}],
      node_stripe:['stripes',{angle:[2],a:[8,'color'],b:[9,'color']}],
      node_particle:['particles',{seed:[32]}],node_threshold:['threshold',{cut:[2,'unit']}],
      node_transform:['transform',{angle:[5]}],node_tile:['tile',{}],node_offset:['offset',{}],
      node_color_adjust:['adjust',{brightness:[1,'unit'],contrast:[2,'unit']}],
      node_shape_fast:['shape_fast',{color:[10,'color'],angle:[7],sides:[4]}],
      node_shape_polygon:['pb_draw_polygon',{color:[3,'color'],angle:[6],sides:[8]}],
      node_grain:['grain',{strength:[2,'unit'],seed:[9]}],node_bloom:['bloom',{cut:[2,'unit'],strength:[3,'unit']}],
      node_shadow:['shadow',{color:[1,'color'],strength:[2,'unit']}],
      node_glow:['glow',{strength:[3,'unit']}],node_vignette:['vignette',{strength:[3,'unit']}],
      node_color_replace:['color_replace',{tolerance:[3,'unit']}],
      node_2d_extrude:['2d_extrude',{angle:[1]}],node_blur_directional:['blur_directional',{angle:[2]}]
    });
    // The desktop Gaussian blur is distinct from the legacy mobile box blur.
    mappings.node_blur=['gaussian',{radius:[1]}];
    mappings.node_blur_box=['blur',{radius:[1]}];
    add('Channels','Blend_Height',{strength},c=>{
      const t=clamp(.5+(c.luma(c.i,c.fg)-c.luma(c.i))/Math.max(1,c.p.strength*2.55));
      for(let k=0;k<4;k++)c.out[c.i+k]=mix(c.src[c.i+k],c.fg[c.i+k],t);
    },['Background','Foreground']);
  }
  // Two-pass chamfer distance and four-connected component labeling.
  function fields(c){
    const {w,h,src,p}=c,N=w*h;
    const inside=j=>(p.mode==='Alpha'?src[j*4+3]:c.luma(j*4))>=p.cut*2.55;
    if(c.labels){
      const queue=new Int32Array(N),labels=c.labels;
      for(let j=0;j<N;j++){
        if(labels[j])continue;
        const mask=inside(j);
        let head=0,tail=1;queue[0]=j;labels[j]=j+1;
        function visit(i){
          if(!labels[i]&&inside(i)===mask){queue[tail++]=i;labels[i]=j+1;}
        }
        while(head<tail){
          const i=queue[head++];
          if(i%w)visit(i-1);if(i%w<w-1)visit(i+1);
          if(i>=w)visit(i-w);if(i<N-w)visit(i+w);
        }
      }
      return;
    }
    const a=c.field;
    for(let j=0;j<N;j++)a[j]=inside(j)?-1e5:1e5;
    function relax(i,j,step){
      const sign=Math.sign(a[i]);
      a[i]=sign*Math.min(Math.abs(a[i]),step+Math.max(0,sign*a[j]));
    }
    for(let pass=0;pass<2;pass++){
      const step=pass?-1:1;
      for(let j=0;j<N;j++){
        const i=pass?N-j-1:j,x=i%w;
        if(pass?x<w-1:x>0)relax(i,i-step,1);
        if(pass?i<N-w:i>=w){
          const k=i-step*w;relax(i,k,1);
          if(x)relax(i,k-1,Math.SQRT2);
          if(x<w-1)relax(i,k+1,Math.SQRT2);
        }
      }
    }
  }
  const rgb=hex=>hex&&[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  function render(n,w,h,src,fg,reuse,process){
    const {p,type}=n,op=table[type];
    const rad=(p.angle||0)*pi/180,co=Math.cos(rad),si=Math.sin(rad);
    const center=type==='gradient_stops'?n.renderParams:null;
    const ox=w*(center?.centerX??p.x??50)/100,oy=h*(center?.centerY??p.y??50)/100,low=rgb(p.a),high=rgb(p.b);
    const out=reuse?reuse.fill(0):new Uint8ClampedArray(w*h*4);
    if(type==='pixel_line')return op(out,w,h,p,[...rgb(p.color),255]);
    if(type==='flip_group_inline'||type==='3d_particle')return op(out,w,h,p,rgb(p.color),hash,n.renderParams);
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
    if(type==='gradient_stops')c.stops=Array.from({length:p.count},(_,i)=>({
      at:p['at'+i],rgba:[...rgb(p['stop'+i]),p['opacity'+i]*2.55]
    })).sort((a,b)=>a.at-b.at);
    if(type==='random_shape')c.shapes=Array.from({length:p.count},(_,k)=>({
      x:hash(k,1,p.seed)*w,y:hash(k,2,p.seed)*h,r:p.size*(.5+hash(k,3,p.seed)),square:hash(k,4,p.seed)<.5
    }));
    if(type==='colors_replace')c.palette=Array.from({length:p.count},(_,k)=>[rgb(p['from'+k]),rgb(p['to'+k])]);
    if(type==='gradient_stops'){
      const r=c.desktopGradient=n.renderParams;
      const keys=r?.desktopStops;
      // The compact inspector exposes six handles. Preserve the intervening
      // desktop stops and let those six handles edit their sampled entries.
      if(p.count===6&&Array.isArray(keys)&&keys.length>6&&keys.length<=128&&
         keys.every(k=>Number.isFinite(k?.[0])&&Number.isFinite(k?.[1]))){
        const stops=keys.map(([t,v])=>({at:t*100,rgba:[0,8,16,24].map(n=>v>>>n&255)}));
        for(let i=0;i<6;i++){
          const j=Math.round(i*(keys.length-1)/5);
          const stop=stops[j],alpha=p['opacity'+i],at=p['at'+i];
          if(at!==Math.round(stop.at))stop.at=at;
          if(alpha!==Math.round(stop.rgba[3]*100/255))stop.rgba[3]=alpha*2.55;
          stop.rgba.splice(0,3,...rgb(p['stop'+i]));
        }
        c.stops=stops.sort((a,b)=>a.at-b.at);
      }
      if(r?.gradientMode){
        const api=typeof module==='undefined'?Fidelity:require('./fidelity.js');
        c.ramp=api.lut(c.stops.map(({at,rgba:[a,b,c,d]})=>[at/100,a|b<<8|c<<16|Math.round(d)<<24]),null,null,r.gradientMode);
      }
    }
    if(type==='sdf'||type==='bevel'){c.field=new Float32Array(w*h);fields(c);}
    if(type==='region_fill'){c.labels=new Int32Array(w*h);fields(c);}
    if(type==='convolution'){
      c.weights=['NW','N','NE','W','Center','E','SW','S','SE'].map(k=>p[k]);c.divisor=c.weights.reduce((a,b)=>a+b,0);
    }
    if(type==='dither_diffuse')c.errors=[new Float32Array(w*3),new Float32Array(w*3)];
    if(['blobify','high_pass','deblur','bloom','glow','blur_contrast'].includes(type)){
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
