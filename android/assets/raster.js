'use strict';
// Scalar ports for selected desktop passes. Render only graph data. Never
// consult an example's name or thumbnail, including when an input is missing.
const Raster=(()=>{
  const tau=2*Math.PI,clamp=t=>Math.max(0,Math.min(1,t)),fract=x=>x-Math.floor(x);
  // Use unsigned WELL512 shifts with GameMaker-style seeding. Its range
  // and integer helpers consume a second draw, unlike irandom_range.
  function artRandom(seed){
    const words=new Uint32Array(16);
    for(let i=0;i<16;i++)words[i]=seed=((Math.imul(seed,214013)+2531011)>>16)&0x7fffffff;
    let j=0;
    function next(){
      const first=words[j],tap=words[(j+13)&15],other=words[(j+9)&15];
      const u=first^(first<<16)^tap^(tap<<15),v=other^(other>>>11);
      const mix=words[j]=u^v;
      j=(j+15)&15;
      const back=words[j];
      words[j]=back^(back<<2)^u^(u<<18)^(v<<28)^mix^((mix<<5)&0xda442d24);
      return (words[j]&0x7fffffff)/2147483647;
    }
    function pair(){const x=next();next();return x;}
    return {next,integer:(a,b)=>Math.min(Math.max(a,b),Math.min(a,b)+Math.floor(next()*(Math.abs(b-a)+1))),
      range:(a,b)=>a===b?a:Math.min(a,b)+Math.abs(a-b)*pair(),
      index:n=>Math.min(n-1,Math.floor(pair()*n)),letter:s=>s[Math.min(s.length-1,Math.floor(next()*s.length))]};
  }
  // Pixel Composer random_function.gml reseeds on every random1D call.
  // Only four of the sixteen WELL512 words affect the first draw. Keep
  // these in registers so scatter can sample thousands of independent seeds.
  function firstDraw(seed){
    let a,b,c;
    for(let i=0;i<16;i++){
      seed=((Math.imul(seed,214013)+2531011)>>16)&0x7fffffff;
      if(i===0)a=seed;
      if(i===9)b=seed;
      if(i===13)c=seed;
    }
    const u=a^(a<<16)^c^(c<<15),v=b^(b>>>11),mix=u^v;
    const z=seed^(seed<<2)^u^(u<<18)^(v<<28)^mix^((mix<<5)&0xda442d24);
    return (z&0x7fffffff)/2147483647;
  }
  function random1D(seed){
    const i=Math.floor(seed),t=seed-i,a=firstDraw(i);
    return t===0?a:a+(firstDraw(i+1)-a)*t;
  }
  function silhouette(out,w,h,p,r,ink){
    const rng=artRandom(p.seed),limit=Math.min(w,h);
    const count=()=>{
      const weights=Array.isArray(r.amount)?r.amount.slice(0,128):[];
      const n=weights[rng.index(weights.length||1)];
      return Math.max(1,Math.min(40,n|0));
    };
    function make(scale,amount){
      const list=[];
      for(let i=0;i<amount;i++){
        const size=Math.ceil(rng.range(r.range?.[0]||0,r.range?.[1]||1)*scale);
        if(!size)continue;
        const kind=rng.letter(r.forms);
        const corner=kind==='r'?Math.min(size/2,rng.index(5)):0;
        const offset=()=>Math.round(size*rng.range(r.offset?.[0]||0,r.offset?.[1]??1));
        list.push({kind,size,corner,x:offset(),y:offset()});
      }
      const mirror=rng.letter(typeof r.mirror==='string'?r.mirror:'');
      function hit(u,v){
        for(const s of list){
          const a=u+s.x,b=v+s.y,d=s.size;
          if(a<0||b<0||a>=d||b>=d)continue;
          const x=Math.abs(a-d/2),y=Math.abs(b-d/2);
          if(s.kind==='t'?x<=b/2:s.kind==='e'?x*x+y*y<=d*d/4:
            Math.max(0,x-d/2+s.corner)**2+Math.max(0,y-d/2+s.corner)**2<=s.corner**2)return true;
        }
        return false;
      }
      const mx=mirror==='h'||mirror==='b',my=mirror==='v'||mirror==='b';
      return (u,v)=>hit(u,v)||mx&&hit(-u,v)||my&&hit(u,-v)||mx&&my&&hit(-u,-v);
    }
    const selected=count(),base=make(p.size/(r.range?.[1]||1),p.count===r.initialCount?selected:p.count);
    let erase,radial=false;
    if(rng.next()<r.cut){
      const scale=clamp(r.cutSize),negative=make(scale*limit,count()),side=rng.index(3);
      const shift=len=>Math.round(len/2-scale*len*rng.range(r.cutOffset?.[0]||0,r.cutOffset?.[1]??1));
      const cx=(side===0?shift(w):w/2)+w*(scale-1)/2,cy=(side===1?shift(h):h/2)+h*(scale-1)/2;
      radial=rng.next()<r.polar;
      const dir=rng.letter(typeof r.cutMirror==='string'?r.cutMirror:'');
      const mx=dir==='h'||dir==='b',my=dir==='v'||dir==='b';
      const cut=(x,y)=>Math.abs(x-cx)<=scale*w/2&&Math.abs(y-cy)<=scale*h/2&&negative(x-cx,y-cy);
      erase=(x,y)=>cut(x,y)||mx&&cut(-x,y)||my&&cut(x,-y)||mx&&my&&cut(-x,-y);
    }
    const corners=Array.isArray(r.corners)?r.corners.slice(0,128):[],style=corners[rng.index(corners.length||1)];
    const disk=new Map();
    function circular(x,y){
      // Keep at most four radial samples per pixel for large canvases.
      const q=x*x+y*y,square=limit<=128?q:(Math.round(Math.sqrt(q)*4)/4)**2;
      if(!disk.has(square)){
        const radius=1.5*Math.sqrt(square),steps=Math.ceil(tau*radius);
        let hit=false;
        if(radius<=limit*.71)for(let j=0;j<steps;j++){
          const angle=j/radius;
          if(base(Math.floor(Math.cos(angle)*radius)+.5,Math.floor(Math.sin(angle)*radius)+.5)){hit=true;break;}
        }
        disk.set(square,hit);
      }
      return disk.get(square);
    }
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
      const u=x+.5-w/2,v=y+.5-h/2;
      if((radial?circular(u,v):base(u,v))&&!erase?.(u,v))out.set(ink,i);
    }
    if(!style)return out;
    // sh_rsh_corner uses the eight neighbors of the unmodified mask.
    const pixels=out.slice();
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
      if(style===2&&x>=w/2||style===3&&y>=h/2)continue;
      let bits=0;
      for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){
        if(!u&&!v)continue;
        const inside=x+u>=0&&x+u<w&&y+v>=0&&y+v<h&&pixels[i+(u+v*w)*4+3];
        bits=bits*2+(inside?1:0);
      }
      if(pixels[i+3]){
        if(!(bits&0x18)||!(bits&0x42)||[0xd0,0x68,0x16,0x0b].includes(bits))out.fill(0,i,i+4);
      }else if((bits&0x18)===0x18||(bits&0x42)===0x42||[0xf4,0xe9,0x97,0x2f].includes(bits))out.set(ink,i);
    }
    return out;
  }

  // A rolling count rejects neighborhoods with no possible outline hit.
  // Extra storage is one counter per column even at the largest resolution.
  function outlineBand(src,w,h,radius,alpha,inside){
    const columns=new Uint16Array(w);
    const limit=255*(inside?1-alpha:alpha);
    let count=0;
    function row(y,delta){
      if(y<0||y>=h)return;
      for(let x=0,i=4*w*y+3;x<w;x++,i+=4){
        if(inside?src[i]<=limit:src[i]>=limit)columns[x]+=delta;
      }
    }
    for(let y=0;y<radius;y++)row(y,1);
    return (x,y)=>{
      if(x===0){
        row(y-radius-1,-1);row(y+radius,1);
        count=0;
        for(let j=0;j<Math.min(w,radius);j++)count+=columns[j];
      }
      if(x+radius<w)count+=columns[x+radius];
      if(x>radius)count-=columns[x-radius-1];
      return count||inside&&(x<radius||x>=w-radius||y<radius||y>=h-radius);
    };
  }
  // For an inner stroke starting at zero, any sampled transparent texel
  // gives the same paint. Group the actual shader taps into horizontal runs.
  // A rolling prefix sum answers each run in O(1), including gaps in a ring.
  function innerHits(samples,src,w,h,width,alpha){
    const stride=w+1,rows=2*width+1,limit=255*(1-alpha);
    const band=outlineBand(src,w,h,width,alpha,true);
    const prefix=new Uint16Array(rows*stride);
    const runs=[];
    for(const {x,y,dist} of samples.sort((a,b)=>a.y-b.y||a.x-b.x)){
      if(dist>width+.5)continue;
      const last=runs.at(-1);
      if(last&&last.y===y&&last.end===x)last.end++;
      else runs.push({y,start:x,end:x+1,row:0});
    }
    runs.sort((a,b)=>Math.abs(a.y)-Math.abs(b.y));
    function add(y){
      const i=y%rows*stride;
      for(let x=0,j=4*w*y+3;x<w;x++,j+=4)
        prefix[i+x+1]=prefix[i+x]+(src[j]<=limit);
    }
    for(let y=0;y<Math.min(width,h);y++)add(y);
    return (x,y)=>{
      if(x===0){
        if(y+width<h)add(y+width);
        for(const run of runs)run.row=(y+run.y)%rows*stride;
      }
      if(!band(x,y)||src[4*(w*y+x)+3]<=limit)return false;
      // Every profile includes the four cardinal directions.
      if(x<width||y<width||x>=w-width||y>=h-width)return true;
      for(const run of runs){
        const i=run.row+x;
        if(prefix[i+run.end]!==prefix[i+run.start])return true;
      }
      return false;
    };
  }
  function stroke(out,w,h,src,p,r,color){
    const start=Math.max(0,Math.min(32,r.start|0)),width=r.hairline&&p.width===1?0:p.width;
    const alpha=r.threshold??.5,mix=r.blend??1;
    // Preserve the shader's nearest-texel order on ties. Width zero uses
    // the four axis-aligned samples, positive widths use concentric rings.
    function taps(radius){
      const list=[],seen=new Set();
      function push(x,y,dist){
        const id=x*128+y;
        if(!seen.has(id)){seen.add(id);list.push({x,y,dist});}
      }
      if(!radius){
        for(const [x,y] of [[1,0],[0,1],[-1,0],[0,-1]])push(x,y,0);
      }else if(r.profile===1||r.profile===2){
        for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++){
          const d=r.profile===1?Math.max(Math.abs(x),Math.abs(y)):Math.abs(x)+Math.abs(y);
          if(d&&d<=radius)push(x,y,d);
        }
      }else for(let z=1;z<=radius;z++){
        const count=4+8*z;
        for(let j=0;j<count;j++){
          const a=j*tau/count;
          const x=Math.round(z*Math.cos(a)),y=Math.round(z*Math.sin(a));
          push(x,y,Math.hypot(x,y));
        }
      }
      return list.sort((a,b)=>a.dist-b.dist);
    }
    const samples=taps(width+start);
    const hits=width>8&&!start&&p.position==='Inside'&&innerHits(samples,src,w,h,width,alpha);
    const band=!hits&&width+start>=3&&p.position!=='Middle'&&outlineBand(src,w,h,width+start,alpha,p.position==='Inside');
    if(!r.only)out.set(src);
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
      if(hits){
        if(hits(x,y)){
          for(let c=0;c<3;c++)out[i+c]=src[i+c]*(1-mix)+color[c]*mix;
          out[i+3]=src[i+3];
        }
        continue;
      }
      if(band&&!band(x,y))continue;
      const inside=src[i+3]>255*(1-alpha);
      if(inside?p.position==='Outside':p.position==='Inside')continue;
      for(const q of samples){
        const u=x+q.x,v=y+q.y;
        const j=u<0||u>=w||v<0||v>=h?-1:4*(u+v*w);
        const a=j<0?0:src[j+3];
        if(inside?a>255*(1-alpha):a<255*alpha)continue;
        const extent=p.position==='Middle'?(inside?Math.floor(width/2):Math.ceil(width/2)):width;
        if(q.dist<start-.5||q.dist>start+extent+.5)break;
        const k=inside?i:j;
        for(let c=0;c<3;c++)out[i+c]=src[k+c]*(1-mix)+color[c]*mix;
        out[i+3]=inside?src[i+3]:255;
        break;
      }
    }
    return out;
  }
  // Preserve the source color while taking the minimum neighbor alpha.
  // Deduplicate nearest texels shared by the 65 radial samples per ring.
  function erode(out,w,h,src,radius,keep){
    const taps=[],seen=new Set();
    for(let d=1;d<=radius;d++)for(let n=0;n<=64;n++){
      const step=n?2**Math.floor(Math.log2(n)):1;
      const angle=n?Math.PI*(2*(n-step)+1)/step:0;
      const x=Math.round(Math.cos(angle)*d),y=Math.round(Math.sin(angle)*d),id=y*128+x;
      if(!seen.has(id)){seen.add(id);taps.push([x,y]);}
    }
    out.set(src);
    for(let y=0,i=3;y<h;y++)for(let x=0;x<w;x++,i+=4){
      let a=src[i];
      if(!a)continue;
      for(let j=0;j<taps.length&&a;j++){
        const u=x+taps[j][0],v=y+taps[j][1];
        if(u<0||v<0||u>=w||v>=h){if(!keep)a=0;continue;}
        a=Math.min(a,src[4*(v*w+u)+3]);
      }
      out[i]=a;
    }
    return out;
  }
  // Desktop curves store a header and six numbers per knot. Solve x(t)
  // before evaluating y(t), including when the two handles are asymmetric.
  function curve(values,argument){
    if(!Array.isArray(values)||values.length<18||values.length%6||values.length>390||!values[1])return argument;
    let x=argument/values[1]-values[0];
    x=values[1]<1?fract(x):clamp(x);
    const at=(a,b,c,d,t)=>a*(1-t)**3+3*b*t*(1-t)**2+3*c*t*t*(1-t)+d*t**3;
    let y=values[9];
    for(let i=8;i+6<values.length;i+=6){
      const x0=values[i],x1=values[i+6];
      if(x<=x0)break;
      y=values[i+7];
      if(x>=x1)continue;
      const k=Math.min(1,2*(x1-x0)/(Math.abs(values[i+2])+Math.abs(values[i+4])||1));
      if(values[2]===1){y=values[i+1];break;}
      const start=values[i+1],end=y,dx=x1-x0,xA=values[i+2]*k/dx,xB=1+values[i+4]*k/dx;
      const target=(x-x0)/dx;
      if(!values[i+2]&&!values[i+3]&&!values[i+4]&&!values[i+5]){
        y=start+(end-start)*target;break;
      }
      let t=target;
      for(let j=0;j<8;j++){
        const diff=at(0,xA,xB,1,t)-target;
        if(Math.abs(diff)<.0001)break;
        const slope=3*(1-t)**2*xA+6*t*(1-t)*(xB-xA)+3*t*t*(1-xB);
        if(Math.abs(slope)<1e-9)break;
        t-=diff/slope;
      }
      y=at(start,start+values[i+3],end+values[i+5],end,t);
      break;
    }
    const low=values[3],high=values[4]||(!low?1:0);
    return low+(high-low)*y;
  }
  function remap(out,src,p,r){
    const tables=r.curves.slice(0,5).map((knots,k)=>Float32Array.from({length:k===0?766:256},
      (_,i)=>255*curve(knots,i/(k===0?765:255))));
    for(let i=0;i<src.length;i+=4){
      const a=tables[1][src[i]],b=tables[2][src[i+1]],c=tables[3][src[i+2]];
      const t=(a+b+c)/3,target=tables[0][Math.round(clamp(t/255)*765)];
      for(let j=0;j<3;j++){
        const value=t?tables[j+1][src[i+j]]*target/t:target;
        out[i+j]=value+value*(1-value/255)*p.amount/100;
      }
      out[i+3]=tables[4][src[i+3]];
    }
    return out;
  }
  // Fixed binary32 sine for procedural texture hashes. Use the same
  // Cephes polynomials and quadrant reduction as Mesa's software GL.
  // Platform Math.sin rounding would be amplified by the large seeds.
  function textureSin(x){
    const f=Math.fround,a=Math.abs(x);
    // The full six-digit noise seed range produces arguments up to 41400.
    if(a>45000)return f(Math.sin(x));
    const q=(Math.floor(f(a*f(4/Math.PI)))+1)&~1;
    let t=f(a-q*.78515625);
    t=f(t-q*.00024187564849853515625);
    t=f(t-q*f(3.774894977445941e-8));
    const z=f(t*t);
    let y;
    if(q&2){
      const c=f(z*f(z*f(2.443315711809948e-5)+f(-.001388731625493765))+f(.04166664568298827));
      y=f(1+f(f(f(c*z)*z)-.5*z));
    }else{
      const s=f(z*f(z*f(-.00019515295891)+f(.0083321608736))+f(-.16666654611));
      y=f(t+t*f(s*z));
    }
    return Boolean(q&4)!==(x<0)?-y:y;
  }
  // iq_noise in sh_simplex uses three lattice corners per octave. In
  // particular, the sine hash is very sensitive to precision before sin().
  function simplex(out,w,h,p,r,a,b){
    const f=Math.fround,K1=f(.366025404),K2=f(.211324865);
    const seed=f(p.seed/100),cs=Math.cos(r.rotation),sn=Math.sin(r.rotation);
    const scale=p.scale===r.size?r.period:p.scale/w;
    const sx=.5/scale,sy=.5/(scale*r.aspect),cache=new Map();
    function corner(x,y,i,j){
      const k=Math.max(0,.5-x*x-y*y);
      if(!k)return 0;
      const key=i*65536+j;
      let v=Math.abs(j)<32768?cache.get(key):undefined;
      if(!v){
        const hash=(a,b)=>2*fract(f(textureSin(f(f(i*f(a))+f(j*f(b))))*seed))-1;
        v=[hash(127.1,311.7),hash(269.5,183.3)];
        if(cache.size<4096&&Math.abs(j)<32768)cache.set(key,v);
      }
      return k*k*k*k*(v[0]*x+v[1]*y);
    }
    const decay=r.decay,initial=decay===1?1/p.octaves:decay/(1-decay**p.octaves);
    function sample(u,v){
      let x=(u*cs-v*sn)*sx,y=(u*sn+v*cs)*sy;
      let value=r.mode>=2?1:0,gain=initial;
      for(let n=0;n<p.octaves;n++){
        const skew=(x+y)*K1,i=Math.floor(x+skew),j=Math.floor(y+skew);
        const d=(i+j)*K2,ax=x-i+d,ay=y-j+d,ox=+(ax>=ay),oy=1-ox;
        const t=corner(ax,ay,i,j)+corner(ax-ox+K2,ay-oy+K2,i+ox,j+oy)+corner(ax-1+2*K2,ay-1+2*K2,i+1,j+1);
        const q=(49*t+.6)*gain;
        value=r.mode===1?Math.max(value,q):r.mode===2?Math.min(value,q):r.mode===3?value*q:value+q;
        x*=r.frequency;y*=r.frequency;gain*=decay;
      }
      return value;
    }
    const [low,high]=r.input,[from,to]=r.output;
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
      const u=(x+.5)/w,v=(y+.5)/w,dx=u-r.origin[0],dy=v-r.origin[1];
      let q=sample(dx,dy);
      if(r.tile){
        const s=q*u+sample(dx+1,dy)*(1-u),t=sample(dx,dy+1)*u+sample(dx+1,dy+1)*(1-u);
        q=s*v+t*(1-v);
      }
      q=clamp(from+(to-from)*(q-low)/(high-low||1));
      for(let k=0;k<3;k++)out[i+k]=a[k]+(b[k]-a[k])*q;
      out[i+3]=255;
    }
    return out;
  }
  // sh_chromatic_aberration (scaling mode). The three taps are
  // premultiplied separately, including their contribution to coverage.
  function chroma(out,w,h,src,p,r){
    const steps=Math.min(16,Math.max(1,r.steps|0)),mix=r.intensity;
    const sx=p.dx===r.initial?r.strength:p.dx,sy=p.dy===r.initial?r.strength:p.dy;
    function index(x,y){
      if(p.edge==='Wrap'){x=fract(x/w)*w;y=fract(y/h)*h;}
      else if(p.edge==='Clamp'){x=Math.max(0,Math.min(w-1,x));y=Math.max(0,Math.min(h-1,y));}
      else if(x<0||x>=w||y<0||y>=h)return -1;
      return 4*(Math.floor(y)*w+Math.floor(x));
    }
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
      const dx=2*((x+.5)/w-r.center[0]),dy=2*((y+.5)/h-r.center[1]),d=(dx*dx+dy*dy)/steps;
      let red=0,blue=0,alpha=0;
      for(let t=1;t<=steps;t++){
        const u=dx*d*sx*t,v=dy*d*sy*t;
        const j=index(x+.5-u,y+.5-v),k=index(x+.5+u,y+.5+v);
        if(j>=0){red+=src[j]*src[j+3];alpha+=src[j+3];}
        if(k>=0){blue+=src[k+2]*src[k+3];alpha+=src[k+3];}
      }
      const a=src[i+3]/255;
      out[i]=src[i]*a*(1-mix)+mix*red/(steps*255);
      out[i+1]=src[i+1]*a;
      out[i+2]=src[i+2]*a*(1-mix)+mix*blue/(steps*255);
      out[i+3]=src[i+3]+mix*alpha/steps;
    }
    return out;
  }
  function grain(out,w,h,p,r){
    const f=Math.fround,offset=f(f(p.seed/5000)/10);
    const lo=r.input[0],gain=(r.output[1]-r.output[0])/(r.input[1]-lo||1);
    const column=Float32Array.from({length:w},(_,x)=>f(f(f((x+.5)/w)+offset)*f(1892.9898)));
    for(let y=0,i=0;y<h;y++){
      const row=f(f(f((y+.5)/h)+offset)*f(78.23453));
      for(let x=0;x<w;x++,i+=4){
        const value=fract(f(textureSin(f(column[x]+row))*f(437.54123)));
        out[i]=out[i+1]=out[i+2]=255*(r.output[0]+(value-lo)*gain);
        out[i+3]=255;
      }
    }
    return out;
  }
  function patternNoise(x,y,seed,grid){
    const f=Math.fround;
    if(grid){x=f(f(x)+f(85.456));y=f(f(y)+f(64.54));}
    const angle=f(f(x*f(grid?12.989:12.9898))+f(y*f(78.233)));
    const strength=f(f(grid?758.545:43758.5453123)+seed)%100000;
    return fract(f(f(textureSin(angle)*strength)/10));
  }
  function zigzag(out,w,h,p,r,a,b){
    // On a threshold crossing even sin(180 degrees) at shader precision
    // can select a different color. Round the intermediate coordinates.
    const f32=Math.fround,theta=f32(r.angle*f32(tau/360)),cs=f32(Math.cos(theta)),sn=f32(Math.sin(theta));
    const size=p.size===r.size?r.period*w:p.size,scale=f32(2*w/size);
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
      const u=(x/w-r.origin[0])*w/h,v=y/h-r.origin[1]+r.offset*size/w;
      const s=f32(f32(f32(f32(u*cs)-f32(v*sn))/r.sx)*scale);
      const t=f32(f32(f32(f32(v*cs)+f32(u*sn))/r.sy)*scale);
      const dx=Math.floor(s)&1?f32(1-f32(fract(s))):f32(fract(s)),dy=f32(fract(t));
      const flip=(Math.floor(t)+(dx>dy?1:0))&1;
      let f=dx>dy?f32(dy+f32(1-dx)):f32(dy-dx);
      if(r.mode===2)f=(f+flip)/2;
      else{
        if(flip)f=f32(1-f);
        const cut=p.width===r.width?r.cut:p.width/p.size;
        if(!r.mode)f=f<cut?0:1;
        if(r.mode===3){f=clamp(.5+(f-cut)*Math.max(w,h)/2);f=f*f*(3-2*f);}
      }
      for(let k=0;k<4;k++)out[i+k]=a[k]+(b[k]-a[k])*f;
    }
    return out;
  }

  // Orthographic, unlit cylinder side plus its floor. Interpolate the
  // material UVs on the very same pairs of triangles as d3d_cylinder.
  function lighting(lights,axis){
    if(!Array.isArray(lights?.ambient)||!Array.isArray(lights?.sources))return [1,1,1];
    const gain=lights.ambient.slice(0,3);
    for(const l of lights.sources.slice(0,2)){
      if(!Array.isArray(l))continue;
      const dot=Math.max(0,l[0]*axis[0]+l[1]*axis[1]+l[2]*axis[2]);
      for(let k=0;k<3;k++)gain[k]+=l[k+3]*dot;
    }
    return gain;
  }
  function wall(out,w,h,p,r,texture,floor){
    const depth=new Float32Array(w*h).fill(-Infinity);
    const pitch=(p.pitch+(r.fraction||0))*tau/360,yaw=p.yaw*tau/360;
    const sn=Math.sin(pitch),cs=Math.cos(pitch),right=Math.cos(yaw),toward=Math.sin(yaw);
    const scale=w*p.zoom/100;
    // Older files stored Euler degrees, newer files use [x,y,z,w].
    function rotation(a){
      if(!Array.isArray(a)||a.length<3||!a.every(Number.isFinite))return (x,y,z)=>[x,y,z];
      let [i,j,k,l]=a;
      if(a.length===3){
        const [x,y,z]=a.map(v=>v*tau/720);
        const sx=Math.sin(x),sy=Math.sin(y),sz=Math.sin(z),cx=Math.cos(x),cy=Math.cos(y),cz=Math.cos(z);
        i=sx*cy*cz-cx*sy*sz;j=cx*sy*cz+sx*cy*sz;k=cx*cy*sz-sx*sy*cz;l=cx*cy*cz+sx*sy*sz;
      }
      return (x,y,z)=>{
        const u=2*(j*z-k*y),v=2*(k*x-i*z),w=2*(i*y-j*x);
        return [x+l*u+j*w-k*v,y+l*v+k*u-i*w,z+l*w+i*v-j*u];
      };
    }
    const rotate=rotation(r.rotation),rotateFloor=rotation(r.floorRotation);
    function project(x,y,z,u,v){
      x-=r.focus[0];y-=r.focus[1];z-=r.focus[2];
      const d=x*toward+y*right;
      return [w/2+(y*toward-x*right)*scale,h/2+(sn*d-cs*z)*scale,cs*d+sn*z,u,v];
    }
    function triangle(a,b,c,tex,both=false){
      const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1],det=bx*cy-by*cx;
      if(Math.abs(det)<1e-7)return;
      if(!both&&(r.cull===1&&det>0||r.cull===2&&det<0))return;
      const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])));
      const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])));
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
        const dx=x+.5-a[0],dy=y+.5-a[1];
        const m=(dx*cy-dy*cx)/det,n=(dy*bx-dx*by)/det,l=1-m-n;
        if(m< -1e-7||n< -1e-7||l< -1e-7)continue;
        const z=a[2]*l+b[2]*m+c[2]*n,i=y*w+x;
        if(z<depth[i])continue;
        const u=fract(a[3]*l+b[3]*m+c[3]*n),v=fract(a[4]*l+b[4]*m+c[4]*n);
        const j=4*(Math.floor(v*h)*w+Math.floor(u*w));
        if(!tex[j+3])continue;
        depth[i]=z;
        for(let k=0;k<4;k++)out[4*i+k]=tex[j+k];
      }
    }
    if(p.floorScale){
      const base=(u,v)=>{
        const [x,y,z]=rotateFloor((u-.5)*p.floorScale/100,(v-.5)*p.floorScale/100,0);
        return project(r.floor[0]+x,r.floor[1]+y,r.floor[2]+z,v,u);
      };
      const a=base(0,0),b=base(1,0),c=base(1,1),d=base(0,1);
      triangle(a,b,c,floor,r.floorBoth);triangle(a,c,d,floor,r.floorBoth);
    }
    const segments=Math.min(32,Math.max(1,r.segments|0));
    let prev;
    for(let j=0;j<=segments;j++){
      const t=j/segments,radius=curve(r.profile,t)*p.scale/200;
      const row=[];
      for(let i=0;i<=p.sides;i++){
        const u=i/p.sides,angle=u*tau;
        const [x,y,z]=rotate(Math.cos(angle)*radius,-Math.sin(angle)*radius,(t-.5)*p.height/100);
        row.push(project(r.pos[0]+x,r.pos[1]+y,r.pos[2]+z,u*r.tile[0]+r.shift[0],t*r.tile[1]+r.shift[1]));
        if(!prev||!i)continue;
        triangle(row[i-1],prev[i-1],row[i],texture);
        triangle(prev[i-1],prev[i],row[i],texture);
      }
      prev=row;
    }
    return out;
  }
  // Circular Blobify weights repeated nearest texels, including the full
  // center ring. The threshold gates the original color, not a binary mask.
  function blobify(out,w,h,src,p,r){
    // The GLSL float angle accumulator lands just below TAU at step 64.
    // Include that last sample, which falls on the positive X axis.
    const counts=new Map();
    for(let z=0;z<p.radius;z++)for(let j=0;j<65;j++){
      const x=Math.round(z*Math.cos(j*tau/64)),y=Math.round(z*Math.sin(j*tau/64));
      const id=(x+16)*32+y+16;
      counts.set(id,(counts.get(id)||0)+1);
    }
    const taps=Array.from(counts,([id,n])=>({x:(id>>5)-16,y:(id&31)-16,n}));
    const limit=(255*65*p.radius)**2*3*p.cut/100;
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
      if(!src[i+3]&&!src[i]&&!src[i+1]&&!src[i+2])continue;
      let sum=0,alpha=0;
      for(const t of taps){
        const u=x+t.x,v=y+t.y;
        if(u<0||u>=w||v<0||v>=h)continue;
        const j=4*(v*w+u);
        sum+=(src[j]+src[j+1]+src[j+2])*t.n;alpha+=src[j+3]*t.n;
      }
      if(sum*alpha>=limit){
        out[i]=src[i];out[i+1]=src[i+1];out[i+2]=src[i+2];out[i+3]=src[i+3];
      }else if(r.keep)out[i+3]=src[i+3];
    }
    return out;
  }
  // For axis-aligned smears every ray traverses one row or column.
  // Store only non-black contributors on that line. The first visit to
  // each texel is the strongest, so repeated subpixel samples can be skipped.
  function axisSmear(out,w,h,src,p,r){
    const vertical=Math.abs(p.angle)===90,reverse=p.angle===0||p.angle===-90;
    const length=vertical?h:w,lines=vertical?w:h,step=(vertical?w:1)*4*(reverse?-1:1);
    const pos=new Uint16Array(length),light=new Float64Array(length);
    const reach=Math.min(length-1,p.size),fade=new Float64Array(reach+1);
    const samples=Math.max(w,h);
    fade[0]=1;
    for(let j=1;j<=reach;j++){
      const start=(j-.5)*samples/p.size;
      const first=reverse?Math.floor(start)+1:Math.ceil(start);
      fade[j]=r.modulate===2?1:1-first/samples;
    }
    for(let line=0;line<lines;line++){
      const base=4*(vertical?line:line*w)+(reverse?(1-length)*step:0);
      let count=0;
      for(let x=0,i=base;x<length;x++,i+=step){
        const a=src[i+3]/255,L=(src[i]+src[i+1]+src[i+2])*a*a;
        if(L){pos[count]=x;light[count++]=L;}
      }
      let first=0;
      for(let x=0,i=base;x<length;x++,i+=step){
        while(first<count&&pos[first]<x)first++;
        let best=0,hit=i,gain=1;
        for(let j=first;j<count;j++){
          const d=pos[j]-x;
          if(d>reach||765*fade[d]<=best)break;
          const value=light[j]*fade[d];
          if(value>best){best=value;hit=i+d*step;gain=fade[d];}
        }
        if(r.modulate===1){hit=i;gain=best/765;}
        const f=Math.fround,alpha=unit[src[hit+3]],factor=r.alpha?1:f(gain);
        for(let c=0;c<3;c++)out[i+c]=f(f(f(unit[src[hit+c]]*alpha)*factor)*255);
        out[i+3]=r.alpha?f(f(alpha*f(gain))*255):src[hit+3];
      }
    }
    return out;
  }
  // The blur kernel size includes the center. Normalize each pass in
  // premultiplied space so transparent pixels don't produce dark edges.
  function gaussian(out,w,h,src,size,bloom){
    const weights=[],sigma=.3*((size-1)*.5-1)+.8;
    let total=0;
    for(let j=0;j<size;j++){
      const q=Math.exp(-j*j/(8*sigma*sigma));
      weights.push(q);total+=j?2*q:q;
    }
    const temp=new Uint8ClampedArray(src.length);
    // Keep nonzero texels in scan order. Empty bloom regions then cost
    // one lookup per pixel without changing the separable kernel or rounding.
    const positions=new Uint16Array(Math.max(w,h));
    for(let pass=0;pass<2;pass++){
      const from=pass?temp:src,to=pass?out:temp,step=pass?4*w:4,edge=pass?h:w;
      for(let line=0;line<(pass?w:h);line++){
        const base=pass?line*4:line*w*4;
        let count=0,first=0;
        for(let pos=0,k=base;pos<edge;pos++,k+=step){
          if(from[k+3]&&(!bloom||from[k]||from[k+1]||from[k+2]))positions[count++]=pos;
        }
        for(let pos=0,i=base;pos<edge;pos++,i+=step){
          while(first<count&&positions[first]<=pos-size)first++;
          let R=0,G=0,B=0,A=0;
          for(let j=first;j<count&&positions[j]<pos+size;j++){
            const x=positions[j],k=base+x*step,wg=weights[Math.abs(x-pos)]*from[k+3];
            R+=wg*from[k];G+=wg*from[k+1];B+=wg*from[k+2];A+=wg;
          }
          const denom=bloom?total*255:A||1;
          to[i]=R/denom;to[i+1]=G/denom;to[i+2]=B/denom;to[i+3]=bloom?255:A/total;
        }
      }
    }
    return out;
  }
  function bloom(out,w,h,src,p,r){
    const threshold=p.cut*2.55;
    const luminance=(a,i)=>a[i]*.2126+a[i+1]*.7152+a[i+2]*.0722;
    for(let i=0;i<src.length;i+=4){
      if(luminance(src,i)>threshold){
        out[i]=src[i];out[i+1]=src[i+1];out[i+2]=src[i+2];out[i+3]=src[i+3];
      }else out[i+3]=255;
    }
    gaussian(out,w,h,out,p.radius,true);
    const tint=r.tint,sat=r.saturation??1,amount=p.strength/100;
    for(let i=0;i<src.length;i+=4){
      const top=Math.max(out[i],out[i+1],out[i+2]);
      for(let j=0;j<3;j++)out[i+j]=(top+(out[i+j]-top)*sat)*tint[j]/255;
      out[i+3]=src[i+3]+amount*luminance(out,i);
      for(let j=0;j<3;j++)out[i+j]=src[i+j]+amount*out[i+j];
    }
    return out;
  }
  // Separate source coverage from the requested composite alpha. The
  // original four sh_blend_* shaders have different normalization rules.
  const unit=Float32Array.from({length:256},(_,i)=>Math.fround(i*Math.fround(1/255)));
  function blend(out,src,fg,p,gain){
    const f=Math.fround,mode=p.mode,keep=p.alpha==='Keep background',opacity=f(p.opacity*gain/100);
    if(mode==='Minimum'||mode==='Maximum'){
      const select=mode==='Minimum'?Math.min:Math.max;
      for(let i=0;i<src.length;i++)out[i]=keep&&i%4===3?src[i]:select(src[i],fg[i]*opacity);
      return out;
    }
    for(let i=0;i<src.length;i+=4){
      const b=unit[src[i+3]],a0=unit[fg[i+3]],a=mode==='Multiply'||mode==='Screen'?a0:f(a0*opacity);
      const remain=f(1-a),alpha=f(a+f(b*remain));
      if(!alpha)continue;
      const amount=keep?a:opacity;
      for(let k=0;k<3;k++){
        const left=unit[src[i+k]],right=unit[fg[i+k]];
        let v;
        if(mode==='Normal')v=f(f(right*a)+f(f(left*b)*remain));
        else if(mode==='Screen')v=f(left+f(f(1-left)*f(right*a))*opacity);
        else if(mode==='Multiply')v=f(f(left*f(1-opacity))+f(f(left*right)*opacity));
        else if(mode==='Subtract'){
          const l=f(left*b);
          v=f(f(l*f(1-amount))+f(f(l-f(right*a))*amount));
        }else v=f(f(left*b)+f(right*a));
        out[i+k]=f(f(v/alpha)*255);
      }
      const coverage=keep?b:mode==='Add'?f(a+b):mode==='Subtract'?f(b-a*amount):
        mode==='Multiply'?f(b*(1-opacity)+b*a*opacity):mode==='Screen'?f(b+(1-b)*a*opacity):alpha;
      out[i+3]=f(coverage*255);
    }
    return out;
  }
  // Node_Shape evaluates the distance field at the source resolution. A tiny
  // sprite sampled by an emitter must still have its original pixel centres.
  function primitive(out,w,h,p,r,color,bg){
    const [W,H]=r.local,shape=p.shape;
    const exact=(i,v)=>v===r.initial[i]&&Number.isFinite(r.bounds[i])?r.bounds[i]:v/100;
    const cx=exact(0,p.x),cy=exact(1,p.y),sx=exact(2,p.w),sy=exact(3,p.h);
    const angle=p.angle*tau/360,co=Math.cos(angle),si=Math.sin(angle),ratio=W/H;
    const inner=p.inner===r.initial[4]?r.inner:p.inner/100,outer=r.outer;
    const end=inner/2,start=1-end,b=outer-inner,a=Math.sqrt(Math.max(0,1-b*b));
    const lo=r.levels?.[0]??0,hi=r.levels?.[1]??1,corner=r.corner||0;
    const scale=r.animatedScale?p.w/50:r.scale||1;
    // The GML adapter divides both dfLevel endpoints by shapeScale.
    const ramp=r.height&&Array.isArray(r.curve)?Float32Array.from({length:1025},(_,i)=>curve(r.curve,i/1024)):null;
    const l=r.range?.[0]??0,u=r.range?.[1]??180,mid=(l+u)*tau/720,span=Math.abs(l-u)*tau/720;
    const cm=Math.cos(mid),sm=Math.sin(mid),cs=Math.cos(span),ss=Math.sin(span);
    const sector=Math.PI/p.sides,edge=Math.PI/(2+(1-inner)*(p.sides-2)),turn=(r.rotation||0)*tau/360;
    const ax=(.9-corner)*Math.cos(sector),ay=(.9-corner)*Math.sin(sector);
    const ex=shape==='Star'?Math.cos(edge):0,ey=shape==='Star'?Math.sin(edge):1;
    const xs=new Float64Array(w);
    for(let x=0;x<w;x++)xs[x]=(Math.floor((x+.5)*W/w)+.5)/W-cx;
    for(let y=0,i=0;y<h;y++){
      const v=(Math.floor((y+.5)*H/h)+.5)/H-cy;
      for(let x=0;x<w;x++,i+=4){
        const dx=xs[x]*co-v*si,dy=xs[x]*si+v*co;
        const X=dx/sx,Y=dy/sy;
        let d;
        if(shape==='Rectangle'){
          const m=(Math.abs(dx)-sx)*ratio+corner,n=Math.abs(dy)-sy+corner;
          d=(m>0&&n>0?Math.sqrt(m*m+n*n):Math.max(m,n))-corner;
        }else if(shape==='Ellipse')d=Math.sqrt(X*X+Y*Y)-1;
        else if(shape==='Teardrop'){
          const m=Math.abs(X),n=Y+.5,k=-b*m+a*n;
          d=k<0?Math.sqrt(m*m+n*n)-outer:k>a?Math.sqrt(m*m+(n-1)*(n-1))-inner:a*m+b*n-outer;
        }else if(shape==='Leaf'){
          const m=Math.abs(X)+outer;
          d=Math.sqrt(m*m+Y*Y)-inner;
        }else if(shape==='Star'||shape==='Polygon'){
          const phase=fract((Math.atan2(X,Y)+Math.PI-turn)/(2*sector))*2*sector-sector;
          const radius=Math.sqrt(X*X+Y*Y);
          const a=radius*Math.cos(phase)-ax,b=radius*Math.abs(Math.sin(phase))-ay;
          const t=Math.max(0,Math.min(ay/ey,-a*ex-b*ey)),u=a+t*ex,v=b+t*ey;
          d=Math.sqrt(u*u+v*v)*Math.sign(u)-corner;
        }else{
          const m=Math.abs(-X*sm-Y*cm),n=X*cm-Y*sm,radius=Math.sqrt(X*X+Y*Y);
          if(shape==='Pie'){
            const t=clamp(m*ss+n*cs),ax=m-ss*t,ay=n-cs*t;
            d=Math.max(radius-1,Math.sqrt(ax*ax+ay*ay)*Math.sign(cs*m-ss*n));
          }else d=(cs*m>ss*n?(r.cap?Math.hypot(m-ss*start,n-cs*start):1):Math.abs(radius-start))-end;
        }
        if(!(d<0)){if(bg)out.set(bg,i);continue;}
        const depth=r.height?clamp((-d*scale-lo)/(hi-lo||1)):1;
        const t=ramp?ramp[Math.round(depth*1024)]:depth,shade=r.opacity?1:t;
        out[i]=color[0]*shade;out[i+1]=color[1]*shade;out[i+2]=color[2]*shade;
        out[i+3]=color[3]*(r.opacity?t:1);
      }
    }
    return out;
  }
  // The desktop region shader hashes the top-left of each connected
  // component's bounds. Labelling once avoids repeated full-surface passes.
  function regions(out,w,h,src,seed,palette,target,tolerance){
    const f=Math.fround,limit=(255*tolerance)**2,shift=f(seed%100000/10);
    const queue=new Int32Array(w*h),pending=new Uint8Array(w*h);
    for(let i=0;i<src.length;i+=4){
      const a=src[i+3]/255;
      const d=(src[i]*a-target[0])**2+(src[i+1]*a-target[1])**2+(src[i+2]*a-target[2])**2;
      if(target[3]?d<=limit:!a)pending[i>>2]=1;
    }
    let tail=0;
    function enqueue(j){
      if(pending[j]){pending[j]=0;queue[tail++]=j;}
    }
    for(let j=0;j<w*h;j++){
      if(!pending[j])continue;
      let left=j%w;
      tail=0;enqueue(j);
      for(let k=0;k<tail;k++){
        const n=queue[k],x=n%w;
        if(x<left)left=x;
        if(x)enqueue(n-1);if(x<w-1)enqueue(n+1);
        if(n>=w)enqueue(n-w);if(n<w*(h-1))enqueue(n+w);
      }
      const x=f(shift+f((left+.5)/w)),y=f(shift+f((Math.floor(j/w)+.5)/h));
      const angle=f(f(x*f(12.9898))+f(y*f(78.233)));
      const t=fract(f(textureSin(angle)*f(43758.5453123)));
      const color=palette[Math.floor(t*palette.length)];
      for(let k=0;k<tail;k++)out.set(color,queue[k]*4);
    }
    return out;
  }
  // Separable squared Euclidean transform. The column pass builds the
  // lower envelope of parabolas for the nearest occupied row. Its cost is
  // independent of the requested glow radius or SDF distance.
  function distances(w,h,seed,aspect){
    const field=new Float32Array(w*h);
    for(let y=0;y<h;y++){
      let last=-Infinity;
      for(let x=0,j=y*w;x<w;x++,j++){
        if(seed(j*4))last=x;
        field[j]=(x-last)**2;
      }
      last=Infinity;
      for(let x=w-1,j=y*w+x;x>=0;x--,j--){
        if(!field[j])last=x;
        else if((last-x)**2<field[j])field[j]=(last-x)**2;
      }
    }
    const rows=new Int32Array(h),cost=new Float64Array(h),start=new Float64Array(h);
    const ratio=aspect*aspect;
    for(let x=0;x<w;x++){
      let n=-1;
      for(let y=0;y<h;y++){
        const value=field[y*w+x];
        if(!Number.isFinite(value))continue;
        let cross=-Infinity;
        while(n>=0){
          const prev=rows[n];
          cross=((value-cost[n])/(ratio*(y-prev))+y+prev)/2;
          if(cross>start[n])break;
          n--;
        }
        n++;rows[n]=y;cost[n]=value;start[n]=n?cross:-Infinity;
      }
      if(n<0)continue;
      for(let y=0,k=0;y<h;y++){
        while(k<n&&start[k+1]<=y)k++;
        field[y*w+x]=cost[k]+ratio*(y-rows[k])**2;
      }
    }
    return field;
  }
  function sdf(out,w,h,src,p,r){
    const max=p.size===r.initial?r.distance*w:p.size,cut=p.cut*650.25;
    const field=distances(w,h,i=>{
      const value=p.mode==='Alpha'?src[i+3]*255:(src[i]+src[i+1]+src[i+2])*src[i+3];
      return (value>=cut)===(r.side===1);
    },w/h);
    for(let j=0,i=0;j<field.length;j++,i+=4){
      const t=field[j]===0?r.side:Math.abs(Number(!r.invert)-clamp(Math.sqrt(field[j])/max));
      out[i]=out[i+1]=out[i+2]=t*255;out[i+3]=r.alpha?src[i+3]:255;
    }
    return out;
  }
  function glow(out,w,h,src,p,r){
    const size=p.radius===r.initial?r.radius:p.radius;
    const field=distances(w,h,i=>src[i+3]>0,1),opacity=new Uint8ClampedArray(Math.min(256,size)+1);
    for(let k=1;k<opacity.length;k++){
      const t=1-k/size;
      opacity[k]=255*p.strength/100*(Array.isArray(r.curve)?curve(r.curve,t):t);
    }
    if(r.draw)out.set(src);
    for(let j=0,i=0;j<field.length;j++,i+=4){
      if(!field[j]||field[j]>=size*size)continue;
      const d=Math.round(Math.sqrt(field[j]));
      out[i]=r.glow[0];out[i+1]=r.glow[1];out[i+2]=r.glow[2];out[i+3]=opacity[d];
    }
    return out;
  }
  return {random1D,grain,chroma,blobify,axisSmear,simplex,patternNoise,blend,gaussian,bloom,artRandom,silhouette,stroke,erode,curve,remap,zigzag,wall,primitive,lighting,regions,sdf,glow};
})();
if(typeof module!=='undefined')module.exports=Raster;
