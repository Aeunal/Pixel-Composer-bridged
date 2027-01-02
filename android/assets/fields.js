'use strict';
// The field language is data. No scripts, property access, loops or recursion.
// Named scalar subgraphs compile to a bounded sequence of register operations.
const Fields=(()=>{
  const presets={
    'Ripple':'wave(r,t) = 0.5 + 0.5*cos(r - t)\nindex = 7*wave(hypot(x,y)/max(1,width), phase*tau*rate)',
    'Clouds':'cloud(a,b) = noise(a,b)*0.7 + noise(a*2,b*2)*0.3\nindex = 7*cloud(x/max(1,size), y/max(1,size))',
    'Surface bands':'luma(r,g,b) = r*0.21 + g*0.72 + b*0.07\nindex = floor(7*luma(red,green,blue) + 0.5)\nalpha = opacity',
    // Banded energy body adapted from Patch PixelFX, projectiles/laser-bolt.js.
    // See pixelfx/LICENSE and pixelfx/NOTICE.md for MIT credits.
    'Laser body':[
      'cap(d) = if(d < 3, sqrt(max(0,1-pow((3-d)/3,2))), 1)',
      'taper(q) = width/10*pow(max(0,1-q),0.9) + 0.5',
      'wave(d,t) = 1 + amount/100*sin(d*0.9 - t*tau*4)',
      'dist = 3 - x',
      'along = dist / (size + 3)',
      'radius = taper(along)*cap(dist)*wave(dist,phase)',
      'side = abs(y-0.5) / max(radius,0.000001)',
      'edge = side <= 1 || (along <= 0.5 && rand(floor(x),frame) <= 0.6)',
      'alpha = along >= 0 && along <= 1 && side <= 1.2 && edge',
      'pulse = fract(dist*0.05 - phase*rate) < 0.12',
      'band = if(side < 0.22, if(along < 0.6,7,6), if(side < 0.45,6-(along > 0.5), if(side < 0.72,4,if(side <= 1,3,2))))',
      'index = band + if(side < 0.72,pulse,0)'
    ].join('\n')
  };
  const colors=['#2a0610','#5c0d1c','#9a1428','#d8243a','#ff4d5e','#ff8a94','#ffd0d4','#ffffff'];
  const active=t=>t==='math_field'||t==='field_filter';
  const code=n=>n.field===undefined?presets[n.type==='field_filter'?'Surface bands':'Ripple']:n.field;
  const slots=['x','y','px','py','u','v','red','green','blue','opacity','frame','frames','fps','time','phase','w','h','size','width','rate','amount','seed','pi','tau','stepTime','screenX'];
  const ops=['+','-','*','/','%','<','<=','>','>=','==','!=','&&','||','neg','sin','cos','abs','floor','ceil','round','sqrt','fract','min','max','pow','hypot','atan2','rand','noise','if','mix','clamp','sample','log','asin','sign','smooth','hash3','bayer','heartSdf','rngAt','exp','seedHash','mixSeed','tileNoiseX','rngTrials'];
  const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  const precedence={'||':1,'&&':2,'==':3,'!=':3,'<':4,'<=':4,'>':4,'>=':4,'+':5,'-':5,'*':6,'/':6,'%':6};
  const cache=new Map();
  const help='One assignment per line. Output index = 0..7 (fractional palette positions interpolate), optional alpha = 0..1. Omit index and set outRed, outGreen and outBlue (0..255) for direct RGB. Use coatIndex + coatAlpha for a translucent undercoat, emitIndex + emitPower for additive light. rngAt(seed,index), rngTrials(seed,start,rounds,chance,skip,chance2,skip2), seedHash(seed), mixSeed(hash,salt), heartSdf(x,y), tileNoiseX(x,y,period,seed), exp, log, asin, sign, smooth(low,high,value), bayer(px,py) and hash3(a,b,c) are available. Define scalar groups like ring(a,b) = hypot(a,b), then call ring(x,y). Use earlier names only. x,y are local pixel centers, px,py absolute centers, screenX the mirrored pixel center on a flipped layer, u,v normalized. time in seconds, stepTime accumulates 1/fps ticks, phase = frame/frames. Comparisons yield 0 or 1. Surface channels and sample(px,py,channel 0..3) are normalized. noise uses seed, rand uses its two integer arguments. Max 4096 characters, 48 lines, 192 expanded operations, four nested group calls.';
  function compile(source,domain){
    if(typeof source!=='string'||source.length>4096)throw Error('Expected a field up to 4096 characters');
    const key=domain?'particle:'+source:'field:'+source;
    if(cache.has(key))return cache.get(key);
    const inputs=domain?.slots||slots, limit=domain?.expandedLimit||192;
    const lines=source.split(/\r?\n/);
    if(lines.length>48)throw Error('Use at most 48 field lines');
    const names=new Map(inputs.map((s,i)=>[s,i])),groups=new Map(),values=new Array(inputs.length).fill(0),steps=[];
    // A pre-existing formula may declare these newer particle inputs as
    // locals (for example Sunburst's rotation). Keep its slot layout intact.
    if(domain)for(const line of lines){
      const local=line.match(/^\s*(rotation|hitAge|bornTime|randStart|endDx|endDy|energy)\s*[=(]/);
      if(local)names.delete(local[1]);
    }
    const inputCount=names.size;
    let work=0,visits=0;
    function emit(ast,env,nesting=0){
      if(++visits>1200)throw Error('Group expansion too large');
      if(typeof ast==='number')return values.push(ast)-1;
      if(typeof ast==='string')return env.get(ast);
      const [op,...args]=ast,ids=args.map(v=>emit(v,env,nesting));
      if(groups.has(op)){
        if(nesting>=4)throw Error('Nest at most four groups');
        const g=groups.get(op),scope=new Map(g.env);
        g.ports.forEach((key,i)=>scope.set(key,ids[i]));
        return emit(g.body,scope,nesting+1);
      }
      if(steps.length>=limit)throw Error('Use at most '+limit+' expanded operations');
      const dest=values.push(0)-1;
      steps.push([ops.indexOf(op),dest,ids[0],ids[1]??0,ids[2]??0,ids[3]??0,...ids.slice(4)]);
      work+=op==='rngTrials'?2048:op==='rngAt'?8:op==='heartSdf'?30:op==='tileNoiseX'?35:op==='noise'?10:op==='sample'?4:1;
      return dest;
    }
    for(const [lineNo,raw] of lines.entries()){
      const line=raw.trim();if(!line)continue;
      try{
        const parts=line.match(/[A-Za-z_]\w*|(?:\d+\.?\d*|\.\d+)|<=|>=|==|!=|&&|\|\||\S/g);
        if(parts.length>180)throw Error('Split this expression into shorter lines');
        let pos=0;
        const take=t=>{if(parts[pos]!==t)throw Error('Expected '+t);pos++;};
        function identifier(){
          const id=parts[pos++];
          if(!id||!/^[a-zA-Z_]\w{0,30}$/.test(id)||(ops.includes(id)&&id!=='exp'&&id!=='seedHash'&&id!=='mixSeed'&&id!=='tileNoiseX'&&id!=='rngTrials')||groups.has(id)||Object.hasOwn(Object.prototype,id))
            throw Error('Invalid or reserved name '+id);
          return id;
        }
        const name=identifier();
        if(names.has(name))throw Error('Name already defined '+name);
        const ports=[],scope=new Map(names),isGroup=parts[pos]==='(';
        if(isGroup){
          if(['index','alpha'].includes(name))throw Error('Output must be a value');
          take('(');
          do{
            const port=identifier();
            if(ports.includes(port)||ports.length===8)throw Error('Use 1–8 unique ports');
            ports.push(port);scope.set(port,-1);
            if(parts[pos]!==',')break;
            pos++;
          }while(true);
          take(')');
        }
        take('=');
        function expr(min=1,depth=0){
          if(depth>20)throw Error('Expression too deep');
          const t=parts[pos++];let a;
          if(!t)throw Error('Expected a number or name');
          if(t==='-')a=['neg',expr(7,depth+1)];
          else if(t==='('){a=expr(1,depth+1);take(')');}
          else if(Number.isFinite(Number(t)))a=Number(t);
          else if(parts[pos]==='('){
            if(domain&&t==='sample')throw Error('A particle rule has no image input');
            const k=ops.indexOf(t);
            const count=groups.get(t)?.ports.length??(k===45?7:k===44?4:k<14?0:k<22?1:k<29?2:k<33?3:k<36||k===41||k===42?1:k>=38?2:3);
            if(!count)throw Error('Unknown group or function '+t);
            pos++;a=[t];
            for(let i=0;i<count;i++){if(i)take(',');a.push(expr(1,depth+1));}
            take(')');
          }else if(scope.has(t))a=t;
          else throw Error('Unknown input '+t);
          while(Object.hasOwn(precedence,parts[pos])&&precedence[parts[pos]]>=min){
            const op=parts[pos++];a=[op,a,expr(precedence[op]+1,depth+1)];
          }
          return a;
        }
        const body=expr();
        if(pos!==parts.length)throw Error('Unexpected token '+parts[pos]);
        if(isGroup)groups.set(name,{ports,body,env:new Map(names)});
        else names.set(name,emit(body,names));
      }catch(e){throw Error('Field line '+(lineNo+1)+' · '+e.message);}
    }
    if(domain&&!domain.outputs.some(k=>names.has(k)))throw Error('Set a particle output such as dx, dy or visible');
    // Older scripts may use these names as intermediates. An explicit
    // palette index always wins, even when all three names occur.
    if(!domain&&!names.has('index')){
      if(!['outRed','outGreen','outBlue'].every(k=>names.has(k)))
        throw Error('Field needs an output line for index = 0..7 or all three RGB outputs');
      if(names.has('coatIndex')&&names.has('coatAlpha'))throw Error('An undercoat requires a palette index');
    }
    const program={trialWork:steps.filter(row=>row[0]===45).length*256,initial:Float64Array.from(values),steps,index:names.get('index'),alpha:names.get('alpha'),
      signals:[...names].slice(inputCount),work:work+4,groups:[...groups].map(([name,g])=>({name,inputs:g.ports,output:'number'}))};
    if(cache.size>=32)cache.delete(cache.keys().next().value);
    cache.set(key,program);return program;
  }
  function validate(doc,tier){
    let units=0;
    for(const n of doc.nodes){
      if(n.fieldClock!==undefined&&(!Array.isArray(n.fieldClock)||n.fieldClock.length!==3||
        !n.fieldClock.every(Number.isInteger)||n.fieldClock[1]<1||n.fieldClock[2]<1))throw Error('Invalid field clock');
      if(n.type==='cut_hull'||n.type==='path_light')continue; // Spatial validates the bounded geometry rows.
      if(n.type==='pixel_stamp'){stamps(n.field);continue;}
      if(n.type==='particle_rule'||n.type==='particle_plot')continue;
      if(!active(n.type)){if(n.field!==undefined)throw Error('Formula needs a field node');continue;}
      // Animated extents may expand to the full dimension at any time.
      const span=(key,max)=>n.type==='math_field'&&n.p[key]&&!n.expressions?.[key]&&!n.keys?.some(k=>k.key===key)
        ?Math.min(2*n.p[key],max):max;
      units+=compile(code(n)).work*span('extentX',doc.width)*span('extentY',doc.height);
    }
    if(units>([6000000,12000000,22000000][tier]||6000000))throw Error('Field work exceeds device budget. Reduce canvas dimensions or simplify the formulas.');
  }
  // Integer hash compatible with vendored PixelFX core/math.js (MIT).
  function hash(h,n){
    h=Math.imul(h^(n|0),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);
    return (h^(h>>>16))>>>0;
  }
  const rand=(x,y,s=0x9e3779b9)=>hash(hash(s,x),y)/4294967296;
  function noise(x,y,seed){
    const i=Math.floor(x),j=Math.floor(y),s=hash(0x9e3779b9,seed);
    let a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b);
    return (1-b)*((1-a)*rand(i,j,s)+a*rand(i+1,j,s))+b*((1-a)*rand(i,j+1,s)+a*rand(i+1,j+1,s));
  }
  function rngAt(seed,index){
    let t=((seed>>>0)||1)+Math.imul((index|0)+1,0x6d2b79f5);
    t=Math.imul(t^(t>>>15),t|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  }
  function rngTrials(seed,start,rounds,chance,skip,chance2,skip2){
    let cursor=Math.max(0,Math.floor(start));
    const count=Math.max(0,Math.min(128,Math.floor(rounds)));
    const extra=Math.max(0,Math.min(64,Math.floor(skip)));
    const extra2=Math.max(0,Math.min(64,Math.floor(skip2)));
    for(let i=0;i<count;i++){
      cursor+=1+(rngAt(seed,cursor)<chance?extra:0);
      // A negative chance disables the second trial.
      if(chance2>=0)cursor+=1+(rngAt(seed,cursor)<chance2?extra2:0);
    }
    return cursor;
  }
  // Smooth lattice noise with a repeating horizontal period.
  function tileNoiseX(x,y,period,seed){
    const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
    const ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy);
    const p=Math.max(1,Math.floor(period)),u=(ix%p+p)%p,v=(u+1)%p;
    const s=hash(0x9e3779b9,u),t=hash(0x9e3779b9,v);
    const a=hash(hash(s,iy),seed)/4294967296,b=hash(hash(t,iy),seed)/4294967296;
    const c=hash(hash(s,iy+1),seed)/4294967296,d=hash(hash(t,iy+1),seed)/4294967296;
    const top=a+(b-a)*ux, bottom=c+(d-c)*ux;
    return (top+(bottom-top)*uy)*2-1;
  }
  function evaluate(steps,v,p,src,w,h){
      for(let j=0;j<steps.length;j++){
        const row=steps[j],a=v[row[2]],b=v[row[3]],c=v[row[4]];let r;
        switch(row[0]){
          case 0:r=a+b;break;case 1:r=a-b;break;case 2:r=a*b;break;
          case 3:r=b?a/b:0;break;case 4:r=b?a%b:0;break;
          case 5:r=+(a<b);break;case 6:r=+(a<=b);break;case 7:r=+(a>b);break;
          case 8:r=+(a>=b);break;case 9:r=+(a===b);break;case 10:r=+(a!==b);break;
          case 11:r=+(a&&b?1:0);break;case 12:r=+(a||b?1:0);break;
          case 13:r=-a;break;case 14:r=Math.sin(a);break;case 15:r=Math.cos(a);break;
          case 16:r=Math.abs(a);break;case 17:r=Math.floor(a);break;case 18:r=Math.ceil(a);break;
          case 19:r=Math.round(a);break;case 20:r=Math.sqrt(a);break;case 21:r=a-Math.floor(a);break;
          case 22:r=Math.min(a,b);break;case 23:r=Math.max(a,b);break;case 24:r=Math.pow(a,b);break;
          case 25:r=Math.hypot(a,b);break;case 26:r=Math.atan2(a,b);break;
          case 27:r=rand(a,b);break;case 28:r=noise(a,b,p.seed);break;
          case 29:r=a?b:c;break;case 30:r=a+(b-a)*c;break;case 31:r=Math.max(b,Math.min(c,a));break;
          case 44:r=tileNoiseX(a,b,c,v[row[5]]);break;
          case 43:r=hash(a,b);break;case 42:r=hash(0x9e3779b9,a);break;case 41:r=Math.exp(a);break;case 33:r=Math.log(a);break;case 34:r=Math.asin(a);break;case 35:r=Math.sign(a);break;
          case 36:{const t=Math.max(0,Math.min(1,(c-a)/(b-a)));r=t*t*(3-2*t);break;}
          case 37:r=rand(b,c,hash(0x9e3779b9,a));break;
          case 38:r=(bayer[(Math.floor(b)&3)*4+(Math.floor(a)&3)]+.5)/16;break;
          // Normalized sextic distance, following Patch PixelFX pickups/_lib.js (MIT).
          case 39:{
            const q=a*a+b*b-1,gx=6*a*q*q-2*a*b*b*b,gy=6*b*q*q-3*a*a*b*b;
            r=(q*q*q-a*a*b*b*b)/Math.max(.6,Math.hypot(gx,gy));break;
          }
          // Random access to a zero-based Mulberry32 stream. The same
          // sample is available without consuming preceding draws.
          case 40:r=rngAt(a,b);break;
          case 45:r=rngTrials(a,b,c,v[row[5]],v[row[6]],v[row[7]],v[row[8]]);break;
          case 32:r=src&&a>=0&&b>=0&&a<w&&b<h&&c>=0&&c<4?src[(Math.floor(b)*w+Math.floor(a))*4+Math.floor(c)]/255:0;break;
        }
        v[row[1]]=Number.isFinite(r)?r:0;
      }
  }
  // Match a fixed-step simulation at rounding boundaries without changing
  // time or phase in existing projects. Bound work for external callers.
  function stepTime(frame,fps){
    if(frame<0||frame>3600)return frame/fps;
    let t=0;
    for(let i=0;i<frame;i++)t+=1/fps;
    return t;
  }
  function render(n,w,h,src,reuse,probe){
    const pr=compile(code(n)),v=pr.initial.slice(),steps=pr.steps,p=n.p;
    const [frame,frames,fps]=n.fieldClock||[0,24,12];
    v.set([frame,frames,fps,frame/fps,frame/frames,w,h,p.size,p.width,p.rate,p.amount,p.seed,Math.PI,Math.PI*2,stepTime(frame,fps)],10);
    const pal=colors.map((_,i)=>[1,3,5].map(j=>parseInt(p['c'+i].slice(j,j+2),16)));
    const ports=Object.fromEntries(pr.signals);
    const coat=ports.coatIndex!==undefined&&ports.coatAlpha!==undefined;
    const light=!probe&&ports.emitIndex!==undefined&&ports.emitPower!==undefined?new Uint8ClampedArray(w*h*4):null;
    const colorAt=t=>pal[Math.min(7,Math.max(0,Math.floor(t)))];
    const out=probe?null:reuse&&!light?reuse.fill(0):new Uint8ClampedArray(w*h*4);
    let x0=0,y0=0,x1=w,y1=h;
    if(n.type==='math_field'){
      if(p.extentX){x0=Math.max(0,p.originX-p.extentX);x1=Math.min(w,p.originX+p.extentX);}
      if(p.extentY){y0=Math.max(0,p.originY-p.extentY);y1=Math.min(h,p.originY+p.extentY);}
    }
    if(probe){
      const {x,y}=probe;
      if(x<x0||y<y0||x>=x1||y>=y1)return {x,y,frame,alpha:0,signals:{}};
      x0=x;y0=y;x1=x+1;y1=y+1;
    }
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const i=(y*w+x)*4;
      v[0]=x+.5-p.originX-(n.lampOffset||0);v[1]=y+.5-p.originY;v[2]=x+.5;v[3]=y+.5;v[4]=v[2]/w;v[5]=v[3]/h;v[25]=n.stageMirror?w-v[2]:v[2];
      if(src){v[6]=src[i]/255;v[7]=src[i+1]/255;v[8]=src[i+2]/255;v[9]=src[i+3]/255;}
      evaluate(steps,v,p,src,w,h);
      const alpha=pr.alpha===undefined?1:v[pr.alpha];
      if(probe)return {x,y,frame,alpha:Math.max(0,Math.min(1,alpha)),signals:Object.fromEntries(pr.signals.map(([k,i])=>[k,v[i]]))};
      if(light&&v[ports.emitPower]>.004){
        const tint=colorAt(v[ports.emitIndex]);
        for(let j=0;j<3;j++)light[i+j]=Math.floor(tint[j]*v[ports.emitPower]);
        light[i+3]=255;
      }
      if(coat){
        // Two straight-alpha writes with byte truncation between coats.
        const a=Math.min(1,v[ports.coatAlpha]),b=alpha>.004?Math.min(1,alpha):0;
        const back=a>.004?Math.floor(a*255)/255:0,coverage=b+back*(1-b);
        if(!coverage)continue;
        const f=b/coverage,fg=colorAt(v[pr.index]),bg=colorAt(v[ports.coatIndex]);
        for(let j=0;j<3;j++)out[i+j]=Math.floor(fg[j]*f+bg[j]*(1-f));
        out[i+3]=Math.floor(coverage*255);
        continue;
      }
      if(alpha<=0)continue;
      if(pr.index===undefined){
        out[i]=v[ports.outRed];out[i+1]=v[ports.outGreen];out[i+2]=v[ports.outBlue];out[i+3]=alpha*255;
        continue;
      }
      const t=Math.max(0,Math.min(7,v[pr.index])),k=Math.floor(t),a=pal[k],b=pal[Math.min(7,k+1)];
      for(let ch=0;ch<3;ch++)out[i+ch]=a[ch]+(b[ch]-a[ch])*(t-k);
      out[i+3]=alpha*255;
    }
    return light?(typeof module==='undefined'?Lighting:require('./lighting')).pack(out,light,reuse):out;
  }
  function probe(E,doc,id,x,y){
    const n=doc.nodes.find(t=>t.id===id);
    if(!n||!active(n.type)||n.bypass)throw Error('Select an enabled Math field or Field filter');
    if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=doc.width||y>=doc.height)throw Error('Use a pixel inside the canvas');
    const src=n.inputs.length?E.render(doc,new Map(),[n.inputs[0]]).get(n.inputs[0]):null;
    return render(n,doc.width,doc.height,src,null,{x,y});
  }
  function example(E){
    const d=E.blank(128,32);
    const body=E.node(1,'math_field',[],{originX:108,originY:16});
    body.field=presets['Laser body'];body.label='Tapered plasma';
    return {...d,title:'Laser Bolt · Body study',nodes:[body],frames:15,fps:30,loop:true,points:[{name:'Origin',x:108,y:16}]};
  }
  // One indexed sprite per block. The text is part of the graph and its
  // cache key, so a pose can be repainted without changing any other pose.
  const sampleStamp='..0..\n..0..\n00100\n..0..\n..0..';
  function stamps(source=sampleStamp){
    if(typeof source!=='string'||source.length>16384)throw Error('Stamp data exceeds 16,384 characters');
    const poses=source.trim().split(/\r?\n\r?\n/).map(s=>s.split(/\r?\n/));
    if(poses.length>32)throw Error('Use at most 32 poses');
    for(const rows of poses)if(rows.length>64||rows[0].length>64||rows.some(r=>r.length!==rows[0].length||!/^[.0-7]+$/.test(r)))
      throw Error('Use equal rows up to 64 × 64 with dots and digits 0 through 7');
    return poses;
  }
  function stamp(n,w,h,reuse){
    const p=n.p,poses=stamps(n.field),frame=n.fieldClock?.[0]||0;
    const pose=p.mode==='Seeded'?Math.floor(rand(frame,p.seed)*poses.length):
      (p.pose+(p.mode==='Cycle'?Math.floor(frame/p.hold):0))%poses.length;
    const rows=poses[pose],center=p.origin==='Canvas center';
    const x0=p.x+(center?Math.floor((w-rows[0].length)/2):0);
    const y0=p.y+(center?Math.floor((h-rows.length)/2):0);
    const out=reuse?reuse.fill(0):new Uint8ClampedArray(w*h*4);
    const pal=colors.map((_,i)=>[1,3,5].map(j=>parseInt(p['c'+i].slice(j,j+2),16)));
    rows.forEach((row,y)=>{
      if(y+y0<0||y+y0>=h)return;
      for(let x=0;x<row.length;x++){
        if(row[x]==='.'||x+x0<0||x+x0>=w)continue;
        const k=((y+y0)*w+x+x0)*4;
        out.set(pal[+row[x]],k);out[k+3]=255;
      }
    });
    return out;
  }
  return {stamps,stamp,stepTime,evaluate,example,probe,active,code,compile,render,validate,presets,colors,help,slots,ops};
})();
if(typeof module!=='undefined')module.exports=Fields;
