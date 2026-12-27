'use strict';
// Scalar ports for selected desktop passes. Render only graph data. Never
// consult an example's name or thumbnail, including when an input is missing.
const Raster=(()=>{
  const tau=2*Math.PI,clamp=t=>Math.max(0,Math.min(1,t)),fract=x=>x-Math.floor(x);
  // Saved mobile projects omit the mode or carry a boolean HTML5 flag.
  // The desktop stream uses unsigned state, full words and different call
  // counts. See random_function.gml and the RERand / gamemaker-rand notes.
  const DESKTOP=2;
  function initWord(seed,desktop){
    const v=Math.imul(seed,214013)+2531011;
    return desktop?v>>>16:(v>>16)&0x7fffffff;
  }
  function artRandom(seed,mode=0){
    const desktop=mode===DESKTOP,signed=mode===true||mode===1;
    const words=new Uint32Array(16);
    for(let i=0;i<16;i++)words[i]=seed=initWord(seed,desktop);
    let j=0;
    function word(){
      const first=words[j],tap=words[(j+13)&15],other=words[(j+9)&15];
      const u=first^(first<<16)^tap^(tap<<15),v=other^(signed?other>>11:other>>>11);
      const mix=words[j]=u^v;
      j=(j+15)&15;
      const back=words[j];
      words[j]=back^(back<<2)^u^(u<<18)^(v<<28)^mix^((mix<<5)&0xda442d24);
      return words[j];
    }
    if(desktop){
      const next=()=>word()/4294967296;
      // irandom and irandom_range concatenate two draws, least significant
      // first. Reduce before multiplying so all 63 bits survive JS doubles.
      function index(n){
        const lo=word(),hi=word()&0x7fffffff;
        if(n<=1)return 0;
        if(n<=67108864)return ((hi%n)*(4294967296%n)+lo)%n;
        return Number(((BigInt(hi)<<32n)|BigInt(lo))%BigInt(n));
      }
      return {next,index,choose:n=>word()%n,letter:s=>s[index(s.length)],
        range:(a,b)=>Math.min(a,b)+Math.abs(a-b)*next(),
        integer:(a,b)=>Math.min(Math.trunc(a),Math.trunc(b))+index(Math.abs(Math.trunc(b)-Math.trunc(a))+1)};
    }
    function next(){return (word()&0x7fffffff)/2147483647;}
    function pair(){const x=next();next();return x;}
    return {next,integer:(a,b)=>Math.min(Math.max(a,b),Math.min(a,b)+Math.floor(next()*(Math.abs(b-a)+1))),
      range:(a,b)=>a===b?a:Math.min(a,b)+Math.abs(a-b)*pair(),
      index:n=>Math.min(n-1,Math.floor(pair()*n)),letter:s=>s[Math.min(s.length-1,Math.floor(next()*s.length))]};
  }
  // Pixel Composer random_function.gml reseeds on every random1D call.
  // Only four of the sixteen WELL512 words affect the first draw. Keep
  // these in registers so scatter can sample thousands of independent seeds.
  function firstDraw(seed,desktop){
    let a,b,c;
    for(let i=0;i<16;i++){
      seed=initWord(seed,desktop);
      if(i===0)a=seed;
      if(i===9)b=seed;
      if(i===13)c=seed;
    }
    const u=a^(a<<16)^c^(c<<15),v=b^(b>>>11),mix=u^v;
    const z=seed^(seed<<2)^u^(u<<18)^(v<<28)^mix^((mix<<5)&0xda442d24);
    return desktop?(z>>>0)/4294967296:(z&0x7fffffff)/2147483647;
  }
  function random1D(seed,mode=0){
    const desktop=mode===DESKTOP,i=Math.floor(seed),t=seed-i,a=firstDraw(i,desktop);
    return t===0?a:a+(firstDraw(i+1,desktop)-a)*t;
  }
  function silhouette(out,w,h,p,r,ink,uv){
    if(uv){
      const pixels=silhouette(new Uint8ClampedArray(out.length),w,h,p,r,ink),mix=r.uvMix??1;
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const X=Math.min(w-1,Math.floor((x+.5)*(1-mix)+mix*w*uv[i]/255));
        const Y=Math.min(h-1,Math.floor((y+.5)*(1-mix)+mix*h*(1-uv[i+1]/255)));
        const a=pixels[(Y*w+X)*4+3]*uv[i+3]/255;
        if(a){out.set(ink,i);out[i+3]=a;}
      }
      return out;
    }
    // Oversampling operates on a temporary mask. Cap it independently of
    // the requested factor so a large project cannot allocate a 4K tile.
    let aa=1<<Math.min(3,Math.max(0,r.aa|0));
    while(aa>1&&w*h*aa*aa>1048576)aa>>=1;
    if(aa>1){
      const big=silhouette(new Uint8ClampedArray(out.length*aa*aa),w*aa,h*aa,
        {...p,size:p.size*aa},{...r,aa:0,samples:aa},ink);
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        let a=0;
        for(let v=0;v<aa;v++)for(let u=0;u<aa;u++)a+=big[4*((y*aa+v)*w*aa+x*aa+u)+3];
        if(a){out.set(ink,i);out[i+3]=a/(aa*aa);}
      }
      return out;
    }
    const rng=artRandom(p.seed,r.sequence??r.signed),limit=Math.min(w,h),samples=r.samples||1;
    const count=()=>{
      const weights=Array.isArray(r.amount)?r.amount.slice(0,128):[];
      const n=weights[rng.index(weights.length||1)];
      return Math.max(1,Math.min(40,n|0));
    };
    function make(scale,amount){
      const list=[];
      for(let i=0;i<amount;i++){
        const size=samples*Math.ceil(rng.range(r.range?.[0]??0,r.range?.[1]??1)*scale/samples);
        if(!size)continue;
        const kind=rng.letter(r.forms);
        const corner=kind==='r'?Math.min(size/2,rng.index(5)*samples):0;
        const offset=()=>Math.round(size*rng.range(r.offset?.[0]||0,r.offset?.[1]??1));
        list.push({kind,size,corner,x:offset(),y:offset()});
      }
      const mirror=rng.letter(typeof r.mirror==='string'?r.mirror:'');
      function hit(u,v){
        for(const s of list){
          const a=u+s.x,b=v+s.y,d=s.size;
          if(a<0||b<0||a>=d||b>=d)continue;
          const x=Math.abs(a-d/2),y=Math.abs(b-d/2);
          if(!'ret'.includes(s.kind))continue;
          if(s.kind==='t'?x<=b/2:s.kind==='e'?x*x+y*y<=d*d/4:
            Math.max(0,x-d/2+s.corner)**2+Math.max(0,y-d/2+s.corner)**2<=s.corner**2)return true;
        }
        return false;
      }
      const mx=mirror==='h'||mirror==='b',my=mirror==='v'||mirror==='b';
      const mask=(u,v)=>hit(u,v)||mx&&hit(-u,v)||my&&hit(u,-v)||mx&&my&&hit(-u,-v);
      // Reflection preserves distance from the origin. Beyond the farthest
      // bounding corner even snapping to a texel center cannot yield ink.
      mask.bound=0;
      for(const {x,y,size} of list)mask.bound=Math.max(mask.bound,1+Math.hypot(
        Math.max(Math.abs(x),Math.abs(size-x)),Math.max(Math.abs(y),Math.abs(size-y))));
      mask.mx=mx;mask.my=my;
      return mask;
    }
    const selected=count(),base=make(r.initialSize&&p.size===r.initialSize*samples?limit:p.size/(r.range?.[1]||1),
      p.count===r.initialCount&&r.weighted!==false?selected:p.count);
    let erase,radial=false,reflectX=base.mx,reflectY=base.my;
    if(rng.next()<r.cut){
      const scale=clamp(r.cutSize),negative=make(scale*limit,count()),side=rng.index(3);
      const shift=len=>Math.round(len/2-scale*len*rng.range(r.cutOffset?.[0]||0,r.cutOffset?.[1]??1));
      const cx=(side===0?shift(w):w/2)+w*(scale-1)/2,cy=(side===1?shift(h):h/2)+h*(scale-1)/2;
      radial=rng.next()<r.polar;
      const dir=rng.letter(typeof r.cutMirror==='string'?r.cutMirror:'');
      const mx=dir==='h'||dir==='b',my=dir==='v'||dir==='b';
      reflectX=mx&&(radial||reflectX);reflectY=my&&(radial||reflectY);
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
        if(radius<=limit*.71&&radius<=base.bound)for(let j=0;j<steps;j++){
          const angle=j/radius;
          if(base(Math.floor(Math.cos(angle)*radius)+.5,Math.floor(Math.sin(angle)*radius)+.5)){hit=true;break;}
        }
        disk.set(square,hit);
      }
      return disk.get(square);
    }
    const nx=reflectX?Math.ceil(w/2):w,ny=reflectY?Math.ceil(h/2):h;
    for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
      const u=x+.5-w/2,v=y+.5-h/2;
      if(!(radial?circular(u,v):base(u,v))||erase?.(u,v))continue;
      out.set(ink,4*(y*w+x));
      if(reflectX)out.set(ink,4*(y*w+w-1-x));
      if(reflectY){
        out.set(ink,4*((h-1-y)*w+x));
        if(reflectX)out.set(ink,4*((h-y)*w-1-x));
      }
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
    // sh_outline applies the direction mask to the angle before rounding
    // the sample to a texel. Inner borders reverse the ray by 180 degrees.
    function taps(radius,inner){
      const mask=Array.isArray(r.filter)&&r.filter.length===9?r.filter:null;
      function allowed(turn){
        if(!mask)return true;
        const q=((turn+(inner?.5:0))%1)*4;
        return mask[Number.isInteger(q)?[3,1,5,7][q]:[0,2,8,6][Math.floor(q)]];
      }
      const list=[],seen=new Set();
      function push(x,y,dist){
        const id=x*128+y;
        if(!seen.has(id)){seen.add(id);list.push({x,y,dist});}
      }
      if(!radius){
        for(const [j,[x,y]] of [[1,0],[0,1],[-1,0],[0,-1]].entries())if(allowed(j/4))push(x,y,0);
      }else if(r.profile===1||r.profile===2){
        for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++){
          const d=r.profile===1?Math.max(Math.abs(x),Math.abs(y)):Math.abs(x)+Math.abs(y);
          if(d&&d<=radius&&allowed((Math.atan2(y,x)/tau+1)%1))push(x,y,d);
        }
      }else for(let z=1;z<=radius;z++){
        const count=4+(r.highRes?16:8)*z;
        for(let j=0;j<count;j++){
          const base=2**Math.floor(Math.log2(j||1));
          const turn=r.highRes?(j?(2*(j-base)+1)/(base*2):0):j/count;
          if(!allowed(turn))continue;
          const a=turn*tau;
          const x=Math.round(z*Math.cos(a)),y=Math.round(z*Math.sin(a));
          push(x,y,Math.hypot(x,y));
        }
      }
      return list.sort((a,b)=>a.dist-b.dist);
    }
    const aa=r.antialias&&width?1:0;
    const samples=taps(width+start+aa,p.position!=='Outside');
    const outer=p.position==='Middle'?taps(width+start+aa,false):samples;
    const hits=!aa&&!r.border&&width>8&&!r.crop&&!start&&p.position==='Inside'&&innerHits(samples,src,w,h,width,alpha);
    const band=!hits&&!r.border&&!aa&&width+start>=3&&p.position!=='Middle'&&outlineBand(src,w,h,width+start,alpha,p.position==='Inside');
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
      for(const q of inside?samples:outer){
        let u=x+q.x,v=y+q.y;
        if(r.border===1){u=Math.max(0,Math.min(w-1,u));v=Math.max(0,Math.min(h-1,v));}
        if(r.border===2){u=((u%w)+w)%w;v=((v%h)+h)%h;}
        const j=u<0||u>=w||v<0||v>=h?-1:4*(u+v*w);
        if(j<0&&inside&&r.crop)continue;
        const a=j<0?0:src[j+3];
        if(inside?a>255*(1-alpha):a<255*alpha)continue;
        const extent=p.position==='Middle'?(inside?Math.floor(width/2):Math.ceil(width/2)):width;
        if(q.dist<start-.5||q.dist>start+extent+.5)break;
        const t=aa?clamp(1+2*Math.min(q.dist-start,start+extent-q.dist)):1;
        const coverage=t*t*(3-2*t);
        const k=inside?i:j;
        for(let c=0;c<3;c++){
          const value=src[k+c]*(1-mix)+color[c]*mix;
          out[i+c]=inside&&!r.only?src[i+c]+(value-src[i+c])*coverage:value;
        }
        out[i+3]=inside&&!r.only?src[i+3]:coverage*(inside?src[i+3]:255);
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
  // shader_set_m uses the RGB mean for scalar maps. UV coordinates are
  // red and inverted green. Alpha masks output only for getUVA shaders.
  function mapped(range,surface,i){
    if(!Array.isArray(range))return range;
    return surface?range[0]+(range[1]-range[0])*(surface[i]+surface[i+1]+surface[i+2])/765:range[0];
  }
  // sh_perlin_tiled hashes integer lattice coordinates once per render.
  // Rotating the gradients animates the field without sliding the grid.
  function perlin(out,w,h,p,r,a,b,maps={}){
    const f=Math.fround,cache=new Map(),phase=f(p.phase/360),seed=f(f(43758.545)+p.seed%100000);
    const ratio=r.directScale?p.scale/r.initialScale:r.initialScale/p.scale;
    const cells=r.lattice.map(x=>r.tile?Math.max(1,Math.floor(x*ratio)):x*ratio);
    const rot=r.tile?0:r.rotation*tau/360,c=Math.cos(rot),s=Math.sin(rot);
    function dot(i,j,x,y){
      const key=i*65536+j;
      const small=Math.abs(i)<32768&&Math.abs(j)<32768&&Number.isInteger(i)&&Number.isInteger(j);
      let g=small&&cache.get(key);
      if(!g){
        const t=f(f(f(i+f(21.456))*f(12.989))+f(f(j+f(46.856))*f(78.233)));
        const z=Math.abs(fract(f(textureSin(t)*seed))*2-1);
        const angle=f(fract(f(f(f(z*z)*f(3-2*z))+phase))*f(6.28319));
        g=[Math.cos(angle),Math.sin(angle)];
        if(small&&cache.size<4096)cache.set(key,g);
      }
      return g[0]*x+g[1]*y;
    }
    const wrap=(x,n)=>x-n*Math.floor(x/n);
    function sample(x,y,sx,sy,frequency,decay){
      let u=sx,v=sy,amp=1,weight=0,val=r.mode>=2?1:0;
      for(let j=0;j<p.octaves;j++){
        let x0=Math.floor(x),y0=Math.floor(y),x1=x0+1,y1=y0+1;
        const dx=x-x0,dy=y-y0,tx=dx*dx*(3-2*dx),ty=dy*dy*(3-2*dy);
        if(r.tile){x0=wrap(x0,u);y0=wrap(y0,v);x1=wrap(x1,u);y1=wrap(y1,v);}
        const l0=dot(x0,y0,dx,dy)*(1-tx)+dot(x1,y0,dx-1,dy)*tx;
        const l1=dot(x0,y1,dx,dy-1)*(1-tx)+dot(x1,y1,dx-1,dy-1)*tx;
        const n=(.5+l0*(1-ty)+l1*ty)*amp;
        val=r.mode===1?Math.max(val,n):r.mode===2?Math.min(val,n):r.mode===3?val*n:val+n;
        weight+=amp;amp*=decay;u*=frequency;v*=frequency;x*=frequency;y*=frequency;
      }
      if(!r.mode)val/=weight||1;
      return r.output[0]+(val-r.input[0])/(r.input[1]-r.input[0]||1)*(r.output[1]-r.output[0]);
    }
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
      let u=(x+.5)/w,v=(y+.5)/h,sx=cells[0],sy=cells[1];
      if(maps.uv){
        u+=(maps.uv[i]/255-u)*r.uvMix;v+=(1-maps.uv[i+1]/255-v)*r.uvMix;
      }
      if(maps.scale){
        const scale=mapped(r.lattice,maps.scale,i)*ratio;
        sx=sy=r.tile?Math.max(1,Math.floor(scale)):scale;
      }
      u-=r.origin[0];v-=r.origin[1];
      const X=(r.tile?fract(u):u*c-v*s)*sx,Y=(r.tile?fract(v):v*c+u*s)*sy;
      const frequency=mapped(r.frequency,maps.frequency,i),decay=mapped(r.decay,maps.decay,i);
      const t=sample(X,Y,sx,sy,frequency,decay);
      if(!r.colored)for(let k=0;k<3;k++)out[i+k]=a[k]+(b[k]-a[k])*t;
      else{
        const channels=[t,sample(X+1.7227,Y+4.55529,sx,sy,frequency,decay),sample(X+6.995,Y+6.82063,sx,sy,frequency,decay)].map((t,j)=>{
          const [min,max]=r.ranges[j]||[0,1];return min+(max-min)*t;
        });
        const [hue,sat,val]=channels;
        for(let k=0;k<3;k++)out[i+k]=255*(r.colored===1?channels[k]:
          val*(1-sat+sat*clamp(Math.abs(fract(hue-k/3)*6-3)-1)));
      }
      out[i+3]=(maps.uv?maps.uv[i+3]:255)*(maps.mask?maps.mask[i+3]/255:1);
    }
    return out;
  }
  // Nonlinear maps work in normalized texture coordinates, including
  // subpixel strength. Apply the boundary policy only to the final lookup.
  function displace(out,w,h,src,map,p,r,maps={}){
    const iterations=r.iterate?Math.max(1,Math.min(64,r.iterations|0)):1;
    const repeat=Math.max(1,Math.min(8,r.repeat|0));
    if(w*h*iterations*repeat>32000000)throw Error('Reduce displacement iterations or canvas size');
    // Single unmodulated linear passes need one nearest lookup. Skip
    // the nested iteration, curve, mask and blend work in that case.
    if(r.mapMode===0&&!r.iterate&&repeat===1&&!r.blendMode&&!r.curved&&
      (r.channels??15)===15&&(r.maskMix??1)===1&&!Object.keys(maps).length&&
      Number.isFinite(r.strength)&&Number.isFinite(r.middle)&&!(out.byteOffset%4||src.byteOffset%4)){
      const dst=new Uint32Array(out.buffer,out.byteOffset,w*h),pixels=new Uint32Array(src.buffer,src.byteOffset,w*h);
      const [dx,dy]=r.position,wrap=p.edge==='Wrap',clear=p.edge==='Clear';
      const xoff=p.dx/w,yoff=p.dy/h;
      for(let y=0,j=0;y<h;y++)for(let x=0;x<w;x++,j++){
        const i=j*4;
        const d=((map[i]*.2126+map[i+1]*.7152+map[i+2]*.0722)*map[i+3]/65025-r.middle)*r.strength;
        let u=(x+.5)/w+dx*d/w+xoff,v=(y+.5)/h+dy*d/h+yoff;
        if(clear&&(u<0||v<0||u>1||v>1)){dst[j]=0;continue;}
        if(wrap){u=fract(u);v=fract(v);}
        dst[j]=pixels[Math.max(0,Math.min(w-1,Math.floor(u*w)))+w*Math.max(0,Math.min(h-1,Math.floor(v*h)))];
      }
      return out;
    }
    const cos=Math.cos(r.angle*tau/360),sin=Math.sin(r.angle*tau/360);
    const index=(x,y)=>4*(Math.max(0,Math.min(w-1,x))+w*Math.max(0,Math.min(h-1,y)));
    const gray=i=>(map[i]+map[i+1]+map[i+2])/765;
    const brightness=(a,i)=>(a[i]*.2126+a[i+1]*.7152+a[i+2]*.0722)*a[i+3]/65025;
    const second=r.separate&&maps.axis,original=src;
    const transfer=x=>r.curved?curve(r.strengthCurve,x):x;
    const temp=repeat>1?new Uint8ClampedArray(out.length):null;
    for(let pass=0;pass<repeat;pass++){
      const dst=(repeat-pass)%2?out:temp;
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const u=(x+.5)/w,v=(y+.5)/h;
        const strength=mapped(r.strength,maps.strength,i),mid=mapped(r.middle,maps.middle,i);
        let X=u,Y=v;
        for(let k=0;k<4;k++)dst[i+k]=src[i+k];
        if(r.iterate&&r.stopEmpty&&!src[i+3])continue;
        for(let n=1;n<=iterations;n++){
          if(!r.reposition){X=u;Y=v;}
          if(maps.uv){
            const q=index(Math.floor(X*w),Math.floor(Y*h));
            X+=(maps.uv[q]/255-X)*r.uvMix;Y+=(1-maps.uv[q+1]/255-Y)*r.uvMix;
          }
          const x0=Math.floor(X*w),y0=Math.floor(Y*h),j=index(x0,y0),t=strength*n/iterations;
          if(r.mapMode===0){
            const d=transfer(brightness(map,j)-mid)*t;
            X+=r.position[0]*d/w;Y+=r.position[1]*d/h;
          }else if(r.mapMode===1){
            X+=(second?transfer(brightness(map,j)-mid):map[j]/255-mid)*t;
            Y+=(second?transfer(brightness(second,j)-mid):map[j+1]/255-mid)*t;
          }else if(r.mapMode===2){
            const angle=(second?brightness(map,j):map[j]/255)*tau;
            const d=transfer((second?brightness(second,j):map[j+1]/255)-mid)*t;
            X+=Math.cos(angle)*d;Y+=Math.sin(angle)*d;
          }else if(r.mapMode===3){
            const dx=gray(index(x0+1,y0))-gray(index(x0-1,y0)),dy=gray(index(x0,y0+1))-gray(index(x0,y0-1));
            X+=(dx*cos-dy*sin-mid)*t;Y+=(dx*sin+dy*cos-mid)*t;
          }else{
            const d=transfer(brightness(map,j)-mid)*t,cx=r.center[0],cy=r.center[1],dx=X-cx,dy=Y-cy;
            const a=r.mapMode===5?Math.cos(Math.PI*d):d,b=r.mapMode===5?Math.sin(Math.PI*d):0;
            X=cx+dx*a-dy*b;Y=cy+dy*a+dx*b;
          }
          let U=X+p.dx/w,V=Y+p.dy/h;
          if(p.edge==='Wrap'){U=fract(U);V=fract(V);}
          const pos=p.edge==='Clear'&&(U<0||V<0||U>1||V>1)?-1:index(Math.floor(U*w),Math.floor(V*h));
          if(r.iterate&&r.stopEmpty&&(pos<0||!src[pos+3]))break;
          const fade=r.iterate&&r.fade?1-(n-1)/iterations:1;
          const t0=brightness(dst,i),t1=pos<0?0:brightness(src,pos)*fade;
          if(r.blendMode===1&&t0<t1||r.blendMode===2&&t0>t1)continue;
          for(let k=0;k<4;k++){
            const value=pos<0?0:src[pos+k]*(k===3?1:fade);
            dst[i+k]=r.blendMode===3?dst[i+k]+(value-dst[i+k])*r.mix:value;
          }
        }
      }
      src=dst;
    }
    if(maps.mask||r.channels!==undefined&&r.channels!==15||r.maskMix<1){
      const mask=maps.mask;
      for(let i=0;i<out.length;i+=4)for(let k=0;k<4;k++){
        const alpha=mask?mask[i+3]/255*(r.alphaOnly?1:mask[i+k%3]/255):1;
        const factor=((r.channels??15)&(1<<k))?(r.maskMix??1)*(mask&&r.invertMask?1-alpha:alpha):0;
        out[i+k]=original[i+k]+(out[i+k]-original[i+k])*factor;
      }
    }
    return out;
  }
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
    const sx=(p.dx===r.initial?r.strength:p.dx)*(r.previewScale?.[0]??1);
    const sy=(p.dy===r.initial?r.strength:p.dy)*(r.previewScale?.[1]??1);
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
  function texel(out,i,src,w,h,u,v,m){
    const x=fract(u)*w,y=fract(v)*h,gain=(m?.diffuse??100)/100;
    if(m?.sampling!=='Bilinear'){
      const j=(Math.floor(y)*w+Math.floor(x))*4;
      for(let k=0;k<3;k++)out[i+k]=src[j+k]*gain;
      out[i+3]=src[j+3];return;
    }
    const left=Math.floor(x-.5),top=Math.floor(y-.5),dx=x-.5-left,dy=y-.5-top;
    const a=(left+w)%w,b=(a+1)%w,c=((top+h)%h)*w,d=(c+w)%(w*h);
    for(let k=0;k<4;k++)out[i+k]=(k===3?1:gain)*(
      (src[4*(a+c)+k]*(1-dx)+src[4*(b+c)+k]*dx)*(1-dy)+
      (src[4*(a+d)+k]*(1-dx)+src[4*(b+d)+k]*dx)*dy);
  }
  function wall(out,w,h,p,r,texture,floor){
    const depth=r.depth||new Float32Array(w*h).fill(-Infinity);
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
    const roll=(r.roll||0)*tau/360,cr=Math.cos(roll),sr=Math.sin(roll);
    const tint=r.color?[1,3,5].map(i=>parseInt(r.color.slice(i,i+2),16)):null;
    const sample=new Uint8ClampedArray(4);
    function project(x,y,z,u,v){
      x-=r.focus[0];y-=r.focus[1];z-=r.focus[2];
      const d=x*toward+y*right;
      let X=y*toward-x*right,Y=sn*d-cs*z,Z=cs*d+sn*z;
      if(r.basis){
        const dot=v=>v[0]*x+v[1]*y+v[2]*z;
        X=dot(r.basis[0]);Y=dot(r.basis[1]);Z=-dot(r.basis[2]);
      }
      const dist=(r.distance??4)-Z;
      const S=r.perspective?h/(2*Math.tan(r.fov*tau/720)*Math.max(.0001,dist)):scale;
      return [w/2+(X*cr-Y*sr)*S,h/2+(Y*cr+X*sr)*S,Z,u,v,x,y,z,dist];
    }
    function triangle(a,b,c,tex,both=false){
      const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1],det=bx*cy-by*cx;
      if(Math.abs(det)<1e-7)return;
      if(!both&&(r.cull===1&&det>0||r.cull===2&&det<0))return;
      let normal;
      if(r.pass==='Normals'){
        const [x,y,z]=[5,6,7].map(k=>b[k]-a[k]),[u,v,w]=[5,6,7].map(k=>c[k]-a[k]);
        const N=[y*w-z*v,z*u-x*w,x*v-y*u],len=Math.hypot(...N)||1;
        // The plane mesh has authored normals opposite its triangle cross product.
        const sign=tex===floor&&(r.kind==='plane3d'||p.floorScale&&floor!==texture)?(both&&det>0?1:-1):1;
        normal=N.map((k,j)=>(1+sign*k/len*(j===0&&r.flipNormalX?-1:1))*127.5);
      }
      if(r.perspective&&Math.min(a[8],b[8],c[8])<=0)return;
      const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])));
      const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])));
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
        const dx=x+.5-a[0],dy=y+.5-a[1];
        let m=(dx*cy-dy*cx)/det,n=(dy*bx-dx*by)/det,l=1-m-n;
        if(m< -1e-7||n< -1e-7||l< -1e-7)continue;
        if(r.perspective){
          l/=a[8];m/=b[8];n/=c[8];const total=l+m+n;
          l/=total;m/=total;n/=total;
        }
        const z=a[2]*l+b[2]*m+c[2]*n,i=y*w+x;
        if(z<depth[i])continue;
        const u=fract(a[3]*l+b[3]*m+c[3]*n),v=fract(a[4]*l+b[4]*m+c[4]*n);
        const dist=(r.distance??4)-z;
        if(r.clip&&(dist<r.clip[0]||dist>r.clip[1]))continue;
        if(tex)texel(sample,0,tex,w,h,u,v,r.material);
        else {sample.set(tint);sample[3]=255;}
        if(sample[3]<=(r.alphaCut||0)*255)continue;
        depth[i]=z;
        if(normal)sample.set(normal);
        if(r.pass==='Depth')sample.fill(255*clamp(1-(dist-(r.clip?.[0]||0))/((r.clip?.[1]||10)-(r.clip?.[0]||0))),0,3);
        out.set(sample,4*i);
      }
    }
    if(p.floorScale||r.kind==='plane3d'){
      // Match d3d_plane_mesh. The vertex order is independent of the
      // rotation encoding. Winding is tested after projection, including
      // negative scale and rotation, never inferred from the file version.
      const [sx,sy,sz]=r.planeScale||[p.floorScale,p.floorScale,p.floorScale];
      const base=(u,v)=>{
        const ax=u-.5,ay=v-.5;
        const [x,y,z]=r.planeAxis===0?rotateFloor(0,ax*sy/100,ay*sz/100):
          r.planeAxis===1?rotateFloor(ay*sx/100,0,ax*sz/100):rotateFloor(ax*sx/100,ay*sy/100,0);
        const U=r.planeAxis===0?u:r.planeAxis===1?1-v:v,V=r.planeAxis===0?1-v:r.planeAxis===1?1-u:u;
        return project(r.floor[0]+x,r.floor[1]+y,r.floor[2]+z,U*r.tile[0]+r.shift[0],V*r.tile[1]+r.shift[1]);
      };
      const a=base(0,0),b=base(1,0),c=base(1,1),d=base(0,1);
      triangle(a,c,b,floor,r.floorBoth);triangle(a,d,c,floor,r.floorBoth);
    }
    if(r.kind==='plane3d')return out;
    if(r.kind==='box3d'){
      const points=Array.from({length:8},(_,i)=>{
        const [x,y,z]=rotate((i&1?1:-1)*p.scale/200,(i&2?1:-1)*r.sy/200,(i&4?1:-1)*p.height/200);
        return project(x+r.pos[0],y+r.pos[1],z+r.pos[2],0,0);
      });
      for(const face of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]]){
        const [a,b,c,d]=face.map(i=>points[i]);
        triangle(a,b,c);triangle(a,c,d);
      }
      return out;
    }
    const segments=Math.min(64,Math.max(1,r.segments|0));
    let prev;
    for(let j=0;j<=segments;j++){
      const t=j/segments,profile=r.profile?.length?curve(r.profile,t):1,radius=profile*p.scale/200;
      const row=[];
      for(let i=0;i<=p.sides;i++){
        const u=i/p.sides,angle=u*tau;
        const [x,y,z]=rotate(Math.cos(angle)*radius,-Math.sin(angle)*(r.sy===undefined?radius:profile*r.sy/200),(t-.5)*p.height/100);
        row.push(project(r.pos[0]+x,r.pos[1]+y,r.pos[2]+z,u*r.tile[0]+r.shift[0],t*r.tile[1]+r.shift[1]));
        if(!prev||!i)continue;
        triangle(row[i-1],prev[i-1],row[i],texture);
        triangle(prev[i-1],prev[i],row[i],texture);
      }
      if(r.caps&&(j===0||j===segments)){
        const [x,y,z]=rotate(0,0,(t-.5)*p.height/100);
        const center=project(r.pos[0]+x,r.pos[1]+y,r.pos[2]+z,.5,.5);
        const circle=row.map((point,i)=>{
          const copy=point.slice();copy[3]=.5+.5*Math.cos(tau*i/p.sides);copy[4]=.5-.5*Math.sin(tau*i/p.sides);return copy;
        });
        for(let i=1;i<circle.length;i++)triangle(center,circle[j?i:i-1],circle[j?i-1:i],texture);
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
  // sh_FXAA samples at fractional texel positions with linear filtering.
  // Compute both candidate colors before the luma range test, including alpha.
  function fxaa(out,w,h,src,p,r,maps){
    const A=new Float64Array(4),B=new Float64Array(4);
    const light=i=>.299*src[i]+.587*src[i+1]+.114*src[i+2];
    const limit=(v,n)=>Math.min(n-1,Math.max(0,v));
    // RGBA8 linear sampling rounds at each interpolation stage.
    function sample(x,y,k){
      x=limit(x,w);y=limit(y,h);
      const ix=Math.floor(x),iy=Math.floor(y),u=Math.round((x-ix)*256),v=Math.round((y-iy)*256);
      const a=4*(iy*w+ix)+k,b=ix+1<w?a+4:a,d=iy+1<h?w*4:0;
      const top=(src[a]*(256-u)+src[b]*u+128)>>8;
      const bottom=(src[a+d]*(256-u)+src[b+d]*u+128)>>8;
      return (top*(256-v)+bottom*v+128)>>8;
    }
    function luma(x,y){
      return .299*sample(x,y,0)+.587*sample(x,y,1)+.114*sample(x,y,2);
    }
    // Reuse half-texel taps between rows and columns without a second image.
    const corners=r.corner===.5?new Float64Array(w+1):null;
    if(corners)for(let x=0;x<=w;x++)corners[x]=luma(x-.5,0);
    let left;
    const range=Array.isArray(r.corner)?r.corner:[r.corner,r.corner],map=maps.corner,mask=maps.mask;
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
      const d=map?range[0]+(range[1]-range[0])*(map[i]+map[i+1]+map[i+2])/765:range[0];
      const center=light(i);
      let a,b,c,e;
      if(corners){
        a=corners[x];b=corners[x+1];
        c=x?left:luma(0,y+.5);e=luma(x+.5,y+.5);
        corners[x]=c;left=e;
        if(x===w-1)corners[w]=e;
      }else{
        a=luma(x-d,y-d);b=luma(x+d,y-d);c=luma(x-d,y+d);e=luma(x+d,y+d);
      }
      let dx=c+e-a-b,dy=a+c-b-e;
      const reduce=Math.min(Math.abs(dx),Math.abs(dy))+Math.max((a+b+c+e)/32,255/128);
      dx=Math.max(-8,Math.min(8,dx/reduce));dy=Math.max(-8,Math.min(8,dy/reduce));
      if(dx===0&&dy===0){
        if(r.difference)out[i+3]=255;
        else for(let k=0;k<4;k++)out[i+k]=src[i+k];
        continue;
      }
      for(let k=0;k<4;k++){
        A[k]=(sample(x-dx/6,y-dy/6,k)+sample(x+dx/6,y+dy/6,k))*.5;
        B[k]=A[k]*.5+(sample(x-dx*.5,y-dy*.5,k)+sample(x+dx*.5,y+dy*.5,k))*.25;
      }
      const t=.299*B[0]+.587*B[1]+.114*B[2];
      const result=t<Math.min(center,a,b,c,e)||t>Math.max(center,a,b,c,e)?A:B;
      const m=mask?mask[i+3]/255*(r.alphaMask?1:(mask[i]+mask[i+1]+mask[i+2])/765):1;
      const amount=r.maskMix*(mask&&r.invertMask?1-m:m);
      for(let k=0;k<4;k++){
        const delta=(result[k]-src[i+k])*p.strength/100;
        out[i+k]=r.difference?(k===3?255:Math.abs(delta)):src[i+k]+((r.channels&(1<<k))?delta*amount:0);
      }
    }
    return out;
  }
  function regions(out,w,h,src,seed,palette,target,tolerance,legacy=false,options={}){
    const f=Math.fround,limit=(255*tolerance)**2,shift=f(legacy?seed/100:seed%100000/10);
    const queue=new Int32Array(w*h),pending=new Uint8Array(w*h);
    for(let i=0;i<src.length;i+=4){
      const a=src[i+3]/255;
      const d=(src[i]*a-target[0]*target[3]/255)**2+(src[i+1]*a-target[1]*target[3]/255)**2+(src[i+2]*a-target[2]*target[3]/255)**2;
      if(target[3]?d<=limit:!a)pending[i>>2]=1;
    }
    let tail=0;
    function enqueue(j){
      if(pending[j]===1){pending[j]=0;queue[tail++]=j;}
    }
    for(let j=0;j<w*h;j++){
      if(pending[j]!==1)continue;
      let left=j%w,border=false;
      tail=0;enqueue(j);
      for(let k=0;k<tail;k++){
        const n=queue[k],x=n%w;
        if(x<left)left=x;
        if(!x||x===w-1||n<w||n>=w*(h-1))border=true;
        if(x)enqueue(n-1);if(x<w-1)enqueue(n+1);
        if(n>=w)enqueue(n-w);if(n<w*(h-1))enqueue(n+w);
      }
      if(options.inner&&border)continue;
      // The coordinate pass writes to RGBA8 before either hash runs.
      // Switching seed formulas must not change the region coordinates.
      const X=(left+.5)/w,Y=(Math.floor(j/w)+.5)/h;
      const x=f(shift+unit[Math.round(X*255)]);
      const y=f(shift+unit[Math.round(Y*255)]);
      const angle=f(f(x*f(12.9898))+f(y*f(78.233)));
      const t=fract(f(textureSin(angle)*f(43758.5453123)));
      const color=palette[Math.floor(t*palette.length)];
      for(let k=0;k<tail;k++){out.set(color,queue[k]*4);pending[queue[k]]=2;}
    }
    // sh_region_fill_border reads the previous pass. Queue destinations
    // separately so a newly filled pixel cannot propagate twice in one step.
    const passes=Math.min(32,options.expand|0);
    for(let step=0;step<passes;step++){
      tail=0;
      for(let j=0;j<w*h;j++){
        if(pending[j])continue;
        const x=j%w;
        const from=x+1<w&&pending[j+1]?j+1:x&&pending[j-1]?j-1:
          pending[j+w]?j+w:pending[j-w]?j-w:-1;
        if(from<0)continue;
        queue[tail++]=j;
        for(let k=0;k<4;k++)out[4*j+k]=out[4*from+k];
      }
      if(!tail)break;
      for(let j=0;j<tail;j++)pending[queue[j]]=2;
    }
    if(options.original===1||options.original===2){
      const top=options.original===1?src:out,base=top===src?out:src;
      for(let i=0;i<out.length;i+=4){
        const a=top[i+3]/255,b=base[i+3]/255*(1-a);
        for(let k=0;k<3;k++)out[i+k]=(a*top[i+k]+b*base[i+k])/(a+b||1);
        out[i+3]=255*(a+b);
      }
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
  return {DESKTOP,fxaa,perlin,displace,random1D,grain,chroma,blobify,axisSmear,simplex,patternNoise,blend,gaussian,bloom,artRandom,silhouette,stroke,erode,curve,remap,zigzag,wall,texel,primitive,lighting,regions,sdf,glow};
})();
if(typeof module!=='undefined')module.exports=Raster;
