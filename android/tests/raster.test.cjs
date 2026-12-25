const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../assets/engine'),R=require('../assets/raster'),M=require('../assets/motion');
test('seeded shape draws are reproducible across buffers and do not share state',()=>{
  const rng=R.artRandom(755153);
  assert.deepEqual(Array.from({length:6},()=>Math.round(2147483647*rng.next())),
    [944821375,2073356885,576464955,570813712,1910094698,590167040]);
  const n=E.node(1,'random_shape',[],{size:15,count:2,seed:13});
  n.renderParams={amount:[2],forms:'ret',mirror:'b',offset:[0,1],range:[.25,.5],cut:0};
  const x=E.process(n,32,32);
  n.p.seed=14;assert.notDeepEqual(x,E.process(n,32,32));
  n.p.seed=13;assert.deepEqual(E.process(n,32,32,null,null,x.slice().fill(255)),x);
});
test('legacy adjustments preserve alpha and exposure is applied once',()=>{
  const d=E.blank(1,1),n=E.node(2,'adjust',[1]);
  delete n.p.exposure;
  d.nodes.push(n);d.output=2;
  const m=E.validate(d).nodes[1];
  assert.equal(m.p.exposure,100);
  const src=new Uint8ClampedArray([200,90,6,37]);
  assert.deepEqual(E.process(m,1,1,src),src);
  m.p.exposure=150;
  assert.deepEqual(Array.from(E.process(m,1,1,src)),[255,135,9,37]);
});
test('outline window rejects empty neighborhoods without changing interior or edge pixels',()=>{
  const w=33,h=27,src=new Uint8ClampedArray(w*h*4);
  for(let y=1;y<22;y++)for(let x=2;x<15;x++)src[(y*w+x)*4+3]=255;
  for(const position of ['Inside','Outside']){
    const n=E.node(2,'outline',[1],{width:4,position});
    n.renderParams={only:true,stroke:true,profile:1,threshold:.5};
    const out=E.process(n,w,h,src);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const inside=x>=2&&x<15&&y>=1&&y<22;
      const expected=position==='Inside'?inside&&(x<6||x>=11||y<5||y>=18):!inside&&x<19&&y<26;
      assert.equal(out[(y*w+x)*4+3],expected?255:0);
    }
  }
});
test('animated camera import retains separate floor and wall tracks, profile, offsets and exposure',t=>{
  const file=process.env.ARCHIVE_FILE||__dirname+'/../assets/archive.js';
  if(!require('node:fs').existsSync(file))return t.skip('Requires packed examples');
  require(file);
  const e=PCArchive.examples.find(e=>e.title==='Sci-fi Hex Hole');
  const data=JSON.parse(require('node:zlib').inflateSync(Buffer.from(e.body,'base64')));
  const {doc}=require('../assets/desktop').convert(data);
  const at=(id,frame)=>M.sample(doc,frame).nodes.find(n=>n.id===id);
  assert.equal(at(2,0).p.height,0);assert.equal(at(2,9).p.height,30);
  assert.equal(at(2,48).p.floorScale,52);assert.equal(at(2,49).p.floorScale,0);
  assert.equal(at(2,9).renderParams.segments,6);
  assert.equal(at(10,67).p.y,-50);assert.equal(at(10,57).p.y,18);
  assert.equal(at(7,69).p.dy,128);
  assert.equal(at(41,48).p.exposure,125);
  assert.equal(at(19,48).p.strength,200);
  const wall=at(2,24),tex=new Uint8ClampedArray(64*64*4).fill(255);
  const before=E.process(wall,64,64,tex,tex);
  wall.p.yaw+=20;
  assert.notDeepEqual(before,E.process(wall,64,64,tex,tex));
});
test('distance field matches brute force on rectangular masks, both sides and empty masks',()=>{
  const w=13,h=7,src=new Uint8ClampedArray(4*w*h);
  for(const j of [2,23,24,25,36,49,62,80])src[j*4+3]=255;
  for(const side of [0,1])for(const invert of [true,false]){
    const field=R.sdf(new Uint8ClampedArray(src.length),w,h,src,
      {mode:'Alpha',size:4,cut:50},{side,invert,alpha:true});
    for(let i=0;i<w*h;i++){
      let best=Infinity;
      for(let j=0;j<w*h;j++)if(src[j*4+3]===255*side)
        best=Math.min(best,Math.hypot(i%w-j%w,(Math.floor(i/w)-Math.floor(j/w))*w/h));
      const expected=best?Math.abs(Number(!invert)-Math.min(best/4,1)):side;
      assert.equal(field[4*i],Math.round(255*expected));
      assert.equal(field[4*i+3],src[4*i+3]);
    }
  }
  src.fill(0);
  const glow=R.glow(src.slice(),w,h,src,{radius:32,strength:100},{glow:[255,127,63]});
  assert.deepEqual(glow,src);
  src[3]=255;
  const out=R.glow(new Uint8ClampedArray(src.length),w,h,src,
    {radius:10,strength:100},{draw:true,glow:[255,127,63]});
  assert.equal(out[3],255);
  assert.deepEqual([...out.slice((3*w+4)*4,(3*w+5)*4)],[255,127,63,128]);
});
test('masked adjustment uses coverage and color channels and supports alpha-only inversion',()=>{
  const n=E.node(4,'mask_mix',[1,2,3]),src=Uint8ClampedArray.of(0,0,0,255);
  const fg=Uint8ClampedArray.of(200,100,50,255),mask=Uint8ClampedArray.of(255,0,255,128);
  assert.deepEqual([...E.process(n,1,1,src,fg,null,[mask])],[100,0,25,255]);
  n.renderParams={alpha:true,invert:true};mask[3]=255;
  assert.deepEqual(E.process(n,1,1,src,fg,null,[mask]),src);
});
test('region labels stay independent of almost transparent palette colors',()=>{
  const src=new Uint8ClampedArray(24).fill(255),rgba=[12,34,56,1];
  src.fill(0,4,8);
  const out=R.regions(new Uint8ClampedArray(src.length),3,2,src,31,[rgba],[255,255,255,255],0);
  for(let j=0;j<6;j++)assert.deepEqual([...out.slice(4*j,4*j+4)],j===1?[0,0,0,0]:rgba);
});
test('disabled desktop processors retain editable controls and bypass their effect',()=>{
  const {doc}=require('../assets/desktop').convert({attributes:{surface_dimension:[3,2]},previewNode:'inv',nodes:[
    {type:'Node_Solid',id:'src',inputs:[{},{r:{d:0xffaabbcc}}]},
    {type:'Node_Invert',id:'inv',inputs:[{from_node:'src'},null,{r:{d:1}},{r:{d:false}}]}
  ]});
  const fx=doc.nodes.find(n=>n.type==='invert');
  assert.equal(fx.bypass,true);
  const render=()=>E.render(doc,new Map(),[doc.output]).get(doc.output);
  const before=render();fx.bypass=false;
  assert.notDeepEqual(before,render());
});
test('solid padding composites transparency and respects asymmetric left and right margins',()=>{
  const n=E.node(2,'padding',[1],{color:'#0000ff'});
  const args=[null,[2,0,1,0],1,0xffff0000];
  require('../assets/fidelity').configure(n,{inputs:[]},i=>args[i],[3,1],[3,1]);
  assert.deepEqual(n.renderParams.pad,[1,0,2,0]);
  const src=Uint8ClampedArray.of(255,0,0,128,0,0,0,0,0,255,0,255);
  assert.deepEqual([...E.process(n,3,1,src)],[128,0,127,255,0,255,0,255,0,0,255,255]);
});
test('animated imported shape turns and smear lengths retain full desktop range',()=>{
  const doc=E.blank(512,512),shape=E.node(1,'shape_fast'),light=E.node(2,'smear',[1]);
  doc.frames=3;doc.nodes=[shape,light];doc.output=2;
  shape.keys=[{key:'angle',frame:0,value:0},{key:'angle',frame:2,value:360}];
  light.keys=[{key:'size',frame:0,value:128},{key:'size',frame:2,value:256}];
  const sampled=M.sample(E.validate(doc),1);
  assert.equal(sampled.nodes[0].p.angle,180);
  assert.equal(sampled.nodes[1].p.size,192);
});
test('sparse blur matches a direct separable convolution including edges and transparent color',()=>{
  const w=31,h=9,src=new Uint8ClampedArray(w*h*4);
  for(let i=0;i<w*h;i+=7)src.set([i%256,20,200,i%4*85],4*i);
  for(const size of [1,4,16])for(const bloom of [true,false]){
    const sigma=.3*((size-1)*.5-1)+.8;
    const g=Array.from({length:size},(_,i)=>Math.exp(-i*i/(8*sigma*sigma)));
    const sum=g.reduce((s,v,i)=>s+(i?2*v:v),0);
    let a=src;
    for(const vertical of [false,true]){
      const b=new Uint8ClampedArray(a.length);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=(y*w+x)*4,c=[0,0,0,0];
        for(let d=1-size;d<size;d++){
          const u=vertical?x:x+d,v=vertical?y+d:y;
          if(u<0||u>=w||v<0||v>=h)continue;
          const k=(v*w+u)*4,q=g[Math.abs(d)]*a[k+3];
          for(let j=0;j<3;j++)c[j]+=q*a[k+j];
          c[3]+=q;
        }
        for(let j=0;j<3;j++)b[i+j]=c[j]/(bloom?sum*255:c[3]||1);
        b[i+3]=bloom?255:c[3]/sum;
      }
      a=b;
    }
    const copy=src.slice();
    assert.deepEqual(R.gaussian(copy,w,h,copy,size,bloom),a);
  }
});
test('particle switches gate births, retain live particles and sample the path on backward seeks',()=>{
  const n=E.node(1,'particles',[],{phase:0,seed:17,count:2,x:50,y:50,radius:1,size:1});
  n.renderParams={emitter:true,frames:5,delay:1,life:[2,2],preroll:0,loop:false,source:3,
    switches:[[0,false],[1,true],[2,false]],spawnPath:{points:[[0,.25,0,0,0,0],[1,.25,0,0,0,0]]}};
  const draw=frame=>{n.p.phase=frame*25;return E.process(n,32,32);};
  assert.ok(!draw(0).some(Boolean));
  const born=draw(1);
  assert.ok(born.some(Boolean));
  for(let i=3;i<born.length;i+=4)if(born[i])assert.ok([7,8].includes(Math.floor(i/128)));
  assert.deepEqual(draw(2),born);
  assert.ok(!draw(3).some(Boolean));
  assert.deepEqual(draw(1),born);
});
test('loop preroll uses the end of the timeline and observes its spawn interval',()=>{
  const n=E.node(1,'particles',[],{phase:0,count:4,size:2});
  n.renderParams={emitter:true,frames:5,delay:2,life:[3,3],loop:true,preroll:0,
    switches:[[0,false],[4,true]],area:[.5,.5,.25,.25]};
  const draw=()=>E.process(n,32,32);
  assert.ok(!draw().some(Boolean));
  n.renderParams.preroll=1;
  assert.ok(draw().some(Boolean));
  n.renderParams.loop=false;
  assert.ok(!draw().some(Boolean));
});
test('import preserves six-digit seeds and source pixel sizes across uneven canvas scales',()=>{
  const input=d=>({r:{d}});
  const inputs=Array.from({length:11},()=>input(0));
  for(const [i,v] of [[0,[5,3]],[1,664072],[9,[0,1]],[10,[0,1]]])inputs[i]=input(v);
  const data={attributes:{surface_dimension:[8,7]},previewNode:2,nodes:[
    {id:1,type:'Node_Noise',inputs},
    {id:2,type:'Node_Outline',inputs:[{from_node:1,from_index:0},input(17),input(0xffffffff)]}
  ]};
  const {doc}=require('../assets/desktop').convert(data);
  const [n,outline]=E.validate(JSON.parse(JSON.stringify(doc))).nodes;
  assert.equal(n.p.seed,664072);
  assert.equal(outline.p.width,17);
  assert.deepEqual(n.renderParams.textureSize,[5,3]);
  assert.deepEqual(outline.renderParams.textureSize,[5,3]);
  const small=E.process(n,5,3),reuse=new Uint8ClampedArray(8*7*4).fill(3);
  assert.equal(E.process(n,8,7,null,null,reuse),reuse);
  for(let y=0;y<7;y++)for(let x=0;x<8;x++){
    const j=4*(Math.floor((x+.5)*5/8)+5*Math.floor((y+.5)*3/7));
    assert.deepEqual(reuse.slice((8*y+x)*4,(8*y+x+1)*4),small.slice(j,j+4));
  }
  n.p.seed=857352;
  assert.notDeepEqual(small,E.process(n,5,3));
});
test('wide inside strokes retain gaps, boundaries and partial source alpha',()=>{
  const w=85,h=79,src=new Uint8ClampedArray(w*h*4).fill(155);
  for(const [x,y] of [[15,7],[42,42],[73,23]])src[(x+y*w)*4+3]=32;
  for(const [width,profile] of [[17,0],[9,1],[10,2]]){
    const n=E.node(2,'outline',[1],{position:'Inside',width});
    n.renderParams={stroke:true,profile,only:true,threshold:.5};
    const out=E.process(n,w,h,src),taps=[];
    if(!profile)for(let r=1;r<=width;r++)for(let i=0;i<4+8*r;i++){
      const a=2*Math.PI*i/(4+8*r),x=Math.round(r*Math.cos(a)),y=Math.round(r*Math.sin(a));
      if(Math.hypot(x,y)<=width+.5)taps.push([x,y]);
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const j=(x+y*w)*4+3;
      const edge=Math.min(x,w-1-x,y,h-1-y)<width;
      const hit=profile?[[15,7],[42,42],[73,23]].some(([u,v])=>{
        const a=Math.abs(u-x),b=Math.abs(v-y);
        return (profile===1?Math.max(a,b):a+b)<=width;
      }):taps.some(([u,v])=>src[j+4*(u+v*w)]<128);
      assert.equal(out[j],src[j]>127&&(edge||hit)?155:0);
    }
  }
});
test('sprite birth advances before drawing, honors disabled acceleration and preserves edited coordinates',()=>{
  const n=E.node(1,'sprite_emitter',[],{phase:0,count:1,x:25,y:50,radius:1,size:100});
  n.renderParams={emitter:true,frames:3,delay:3,life:[2,2],preroll:0,sprite:[2,2],dims:[100,12],
    area:[.245,.5,0,0],initialArea:[25,50,1],tickOnSpawn:true,physics:false,speed:[2,2],
    accel:[-20,-20],gravity:[5,5],direction:[0,0,0]};
  const src=new Uint8ClampedArray(100*12*4).fill(255);
  const draw=()=>E.process(n,100,12,src);
  const x=()=>draw().findIndex(v=>v>0)/4%100;
  assert.equal(x(),25);
  n.p.phase=50;assert.equal(x(),27);
  n.p.x=50;assert.equal(x(),53);
  n.p.phase=100;assert.ok(!draw().some(Boolean));
});
test('a curved line width tapers with arc length',()=>{
  const n=E.node(1,'path_stroke',[],{width:10,end:100});
  n.renderParams={paths:[{points:[[0,.5,0,0,0,0],[1,.5,0,0,0,0]]}],
    widthCurve:[0,1,0,0,1,0,0,0,0,1,0,0,0,0,1,0,0,0]};
  const out=E.process(n,64,20);
  const width=x=>out.filter((a,i)=>a&&i%(4*64)===4*x+3).length;
  assert.ok(width(8)>width(32)&&width(32)>width(56));
});
test('independent seed draws match WELL512 restart vectors and interpolate fractional seeds',()=>{
  for(const [seed,word] of [[0,1304452559],[1,392972662],[17,130890976],[755153,944821375],[999999,1256822036]]){
    assert.equal(R.random1D(seed),word/2147483647);
    assert.equal(R.random1D(seed),R.artRandom(seed).next());
  }
  const a=R.artRandom(17),b=R.artRandom(17);
  assert.equal(a.integer(3,3),3);
  b.next();
  assert.equal(a.integer(20,30),20+Math.floor(b.next()*11));
  assert.equal(a.next(),b.next());
  const left=R.artRandom(667682).next(),right=R.artRandom(667683).next();
  assert.equal(R.random1D(667682.25),left+(right-left)*.25);
});
test('an imported emitter preserves all seed digits and a deliberate short seed edit',()=>{
  const F=require('../assets/fidelity');
  const n=E.node(1,'sprite_emitter');
  const data={1:1,2:[1,1],3:[.5,.5,.25,.25,1,0],4:1,5:[1,1],6:[0,0,0],8:[0,0,0],
    16:0,24:1,32:776578,72:true};
  F.emitter(n,i=>data[i],[32,32],3,[1,1]);
  assert.equal(n.p.seed,776578);
  const sprite=new Uint8ClampedArray(32*32*4).fill(255);
  const draw=frame=>{n.p.phase=50*frame;return E.process(n,32,32,sprite);};
  const before=draw(0);
  for(const frame of [2,1,0]){
    const a=2*Math.PI*R.artRandom(776578+1000*frame).next();
    const x=Math.round(16+8*Math.cos(a)-.5),y=Math.round(16-8*Math.sin(a)-.5);
    const pixels=draw(frame);
    assert.equal(pixels[(32*y+x)*4+3],255);
    assert.equal(pixels.filter(v=>v!==0).length,4);
  }
  n.p.seed=578;
  assert.notDeepEqual(draw(0),before);
  n.p.seed=776578;
  assert.deepEqual(draw(0),before);
  const legacy=E.copyNode(n);
  legacy.p.seed=578;
  delete legacy.renderParams.fullSeed;
  assert.deepEqual(E.process(legacy,32,32,sprite),before);
});
test('recursive subdivisions keep split geometry independent from the palette stream',()=>{
  const n=E.node(1,'recursive_subdiv',[],{seed:701129,depth:2,width:1,a:'#ffffff',b:'#000000'});
  n.renderParams={palette:[0xffffffff,0xff00ff00],splits:[.25,.75],phase:0,colorSeed:0};
  const mask=buf=>buf.filter((_,i)=>i%4===1);
  const image=E.process(n,48,32);
  n.renderParams.colorSeed=1;
  const recolored=E.process(n,48,32);
  assert.notDeepEqual(image,recolored);
  assert.deepEqual(mask(image),mask(recolored));
  n.p.seed++;
  assert.notDeepEqual(mask(image),mask(E.process(n,48,32)));
  n.p.seed--;n.renderParams.colorSeed=0;
  assert.deepEqual(E.process(n,48,32,null,null,recolored),image);
});
test('small scatter stamps use an anchored square or centered cross without wrapping',()=>{
  const n=E.node(1,'pixel_cloud',[],{seed:927347,count:1,color:'#ffffff'});
  const src=new Uint8ClampedArray(64);
  const draw=(pos,d)=>{
    src.fill(0);src.fill(255,4*pos,4*pos+4);
    n.renderParams={mapSeeded:true,diameter:[d,d,d,d]};
    const out=E.process(n,4,4,src);
    return Array.from({length:16},(_,i)=>i).filter(i=>out[i*4+3]);
  };
  assert.deepEqual(draw(5,2),[5,6,9,10]);
  assert.deepEqual(draw(5,3),[1,4,5,6,9]);
  assert.deepEqual(draw(15,2),[15]);
});
test('seeded bridge scatter is repeatable after edits and buffer reuse',()=>{
  const n=E.node(1,'path_cloud',[],{count:5,size:5,seed:667682});
  const paths=[.25,.5,.75].map(y=>({points:[[.1,y,0,0,0,0],[.9,y,0,0,0,0]]}));
  n.renderParams={paths,steps:6,smooth:true,bridge:true,scatter:true,pathSeeded:true,
    wiggle:[-1,1,0,0],min:2,distance:1,shift:.25,hueShift:0};
  const initial=E.process(n,32,32);
  assert.ok(initial.some(Boolean));
  n.p.seed++;
  const changed=E.process(n,32,32);
  assert.notDeepEqual(changed,initial);
  n.p.seed--;
  assert.deepEqual(E.process(E.copyNode(n),32,32,null,null,changed),initial);
});

test('desktop WELL512 agrees with an independent unsigned BigInt model over 1024 seeds',()=>{
  // Use a rotating array rather than the renderer's circular indices.
  function reference(seed){
    const u=x=>BigInt.asUintN(32,x);
    let x=BigInt(seed);
    const words=Array.from({length:16},()=>x=u(214013n*x+2531011n)>>16n);
    return ()=>{
      const b=u(words[0]^(words[0]<<16n)^words[13]^(words[13]<<15n));
      const c=words[9]^(words[9]>>11n);
      const a=words[0]=b^c,d=a^((a<<5n)&0xda442d24n);
      const last=words.pop();
      words.unshift(u(last^(last<<2n)^b^(b<<18n)^(c<<28n)^d));
      return words[0];
    };
  }
  for(let k=0;k<1024;k++){
    const seed=[0,1,-1,755153,156600,667682,157890,4294967295][k]??Math.imul(k,2654435761);
    const next=reference(seed),r=R.artRandom(seed,R.DESKTOP);
    const index=n=>Number((next()|((next()&0x7fffffffn)<<32n))%BigInt(n));
    assert.equal(R.random1D(seed,2),r.next());next();
    for(let j=0;j<32;j++)assert.equal(r.next()*2**32,Number(next()));
    assert.equal(r.range(-2,-2),-2);next();
    assert.equal(r.choose(3),Number(next()%3n));
    for(const n of [1,5,7,256,999999,67108864,4294967295])assert.equal(r.index(n),index(n));
    assert.equal(r.integer(19,-11),index(31)-11);
    assert.equal(r.next()*2**32,Number(next()));
  }
});
test('desktop mixed draw sequence and optional runner capture',()=>{
  // Regression vectors. A native capture is checked separately when present.
  const rows=[[0,3473694700,-2,1,6,2,0,3360220770],[1,2919988226,-2,5,-1,1,0,2169849609],
    [755153,1112911994,-2,2,-9,1,0,2278426897],[156600,3823522122,-2,4,2,0,0,383956941],
    [667682,427334992,-2,2,17,0,0,2621320244],[157890,2777397487,-2,1,16,2,0,2103145546]];
  const capture=process.env.GML_RANDOM_TRACE;
  if(capture){
    const native=JSON.parse(require('node:fs').readFileSync(capture,'utf8'));
    assert.deepEqual(native.map(a=>a[0]),rows.map(a=>a[0]));
    rows.push(...native);
  }
  for(const [seed,...expected] of rows){
    const r=R.artRandom(seed,2);
    const values=[r.next()*2**32,r.range(-2,-2),r.index(7),r.integer(-11,19),r.choose(3),r.index(1),r.next()*2**32];
    assert.equal(expected.length,values.length);
    values.forEach((v,i)=>assert.equal(v,expected[i],'seed '+seed+' operation '+(i+1)));
  }
});

test('linear fast path agrees with the general sampler including border and transparent texels',()=>{
  for(const [w,h] of [[1,1],[19,13],[8,24]])for(const edge of ['Clear','Clamp','Wrap']){
    const buffer=()=>new Uint8ClampedArray(w*h*4);
    const src=buffer().map((v,i)=>i*37%256),map=buffer().map((v,i)=>i*17%256);
    const p={edge,dx:-2,dy:1},r={mapMode:0,position:[5.74,-1.22],strength:1.02,middle:.34,angle:0};
    const fast=R.displace(buffer().fill(255),w,h,src,map,p,r);
    assert.deepEqual(fast,R.displace(buffer(),w,h,src,map,p,{...r,iterate:true,iterations:1}));
  }
});
test('mirrored radial masks stay symmetric across odd and even canvas dimensions',()=>{
  for(const w of [31,32,35]){
    const h=29,out=new Uint8ClampedArray(w*h*4);
    const r={forms:'ret',amount:[3],range:[.25,.5],offset:[0,1],mirror:'b',cut:1,cutSize:.6,
      cutOffset:[0,1],polar:1,sequence:2,cutMirror:'b',corners:[0]};
    R.silhouette(out,w,h,{size:16,count:3,seed:755153},r,[255,128,0,255]);
    assert.ok(out.some(Boolean));
    for(let i=0;i<w*h;i++)assert.equal(out[4*i+3],out[out.length-1-4*i]);
  }
});
