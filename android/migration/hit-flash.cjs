const assert=require('node:assert/strict');
const E=require('../assets/engine');
const S=require('../assets/stage');
const V=require('../assets/fx-review');
const Execution=require('../assets/execution');
const C=['#14040a','#3a0a14','#6a101c','#a01824','#d42a30','#ff5a50','#ff9a8a','#ffffff'];
function graph(actor,{palette=C.slice(0,7),side=1,seed=17,lines=7}={}){
 palette=[...Array.from({length:7},(_,i)=>palette[Math.round(i*(palette.length-1)/6)]),'#ffffff'];
 const [ox,oy]=[40,54],doc={...E.blank(80,64),title:'Hit Flash · Editable actor mask',fps:30,frames:15,loop:false,nodes:[],points:[{name:'Origin',x:ox,y:oy}],variables:{hitSide:[side],hitSeed:[seed],hitLines:[lines]}};
 function add(type,label,inputs,p,field,expressions){
   const n=E.node(doc.nodes.length+1,type,inputs,p);
   n.label=label;
   if(field)n.field=field.trim();
   if(expressions)n.expressions=expressions;
   doc.nodes.push(n);return n.id;
 }
 const colors=Object.fromEntries(palette.map((c,i)=>['c'+i,c]));
 const unique=[...new Set(actor.pixels)].filter(Boolean);
 const css=c=>'#'+[0,8,16].map(s=>(c>>>s&255).toString(16).padStart(2,'0')).join('');
 let actorSurface;
 for(let start=0;start<unique.length;start+=8){
   const bank=unique.slice(start,start+8),rows=[];
   for(let y=0;y<actor.h;y++){
     let row='';
     for(let x=0;x<actor.w;x++){const n=bank.indexOf(actor.pixels[y*actor.w+x]);row+=n<0?'.':n;}
     rows.push(row);
   }
   const stamp=add('pixel_stamp','Editable actor swatches '+(start/8+1),[],{
     origin:'Top left',x:ox+actor.x,y:oy+actor.y,...Object.fromEntries(bank.map((c,i)=>['c'+i,css(c)]))
   },rows.join('\n'));
   actorSurface=actorSurface?add('blend','Actor swatch layers',[actorSurface,stamp]):stamp;
 }
 const timeline=`
t = stepTime
whiteFlash = t<.058
redFlash = t>=.058 && t<.125
rimFlash = t>=.125 && t<.158
cooling = t>=.158 && t<.36
k = 1-(t-.158)/(.36-.158)`;
 const body=add('field_filter','White, red and recovery mask',[actorSurface],colors,timeline+`
s = .299*red+.587*green+.114*blue
alpha = opacity*(whiteFlash || redFlash || cooling)
shade = if(whiteFlash,7,clamp(round(2+s*5),2,6))
recover(a,b) = floor(a+(floor(a+(b-a)*.55)-a)*k)
`+[1,3,5].map((i,j)=>{
   const name=['Red','Green','Blue'][j],slot=name.toLowerCase();
   const channel=palette.map(c=>parseInt(c.slice(i,i+2),16));
   let tint='255';
   for(let k=6;k>=2;k--)tint=`if(shade==${k},${channel[k]},${tint})`;
   return `out${name} = if(cooling,recover(round(${slot}*255),${channel[4]}),${tint})`;
 }).join('\n'));
 const edge=add('field_filter','Four-neighbor dithered outline',[actorSurface],colors,timeline+`
near = max(max(sample(px-1,py,3),sample(px+1,py,3)),max(sample(px,py-1,3),sample(px,py+1,3)))
a = if(cooling,max(0,(k-.5)*2),whiteFlash || redFlash || rimFlash)
alpha = opacity==0 && near>0 && a>bayer(screenX,py)
index = if(t<.025,6,if(rimFlash,7,if(cooling,4,5)))`);
 const glow=add('particle_emit','Impact and chest positions',[],{mode:'Array',count:4,clock:'120 Hz substeps',origin:'Top left',x:ox+actor.chest[0],y:oy+actor.chest[1]});
 const rule=add('particle_rule','Flash and fading pools',[glow],{size:side},`
t = stepTime
pop = exp(-t/.08)
k = 1-t/if(id==2,.1,.35)
dx = if(id%2,0,size*12)
dy = if(id%2,0,-5)
visible = if(id==0,t<.07,if(id==1,pop>.02,k>0))
scale = if(id==0,14,if(id==1,26,if(id==2,34,30)*(.55+.45*k)))/8
glow = if(id==0,.5*(1-t/.07),if(id==1,.35*pop,if(id==2,.6,.5)*k*k))
index = if(id==1 && t<.058,2,id)`,{size:'hitSide'});
 const light=add('particle_paint','Additive impact light',[rule],{shape:'Light',radiusLight:8,intensity:100,c0:palette[6],c1:palette[5],c2:'#ffffff',c3:palette[4]});
 const pos={mode:'Array',clock:'120 Hz substeps',origin:'Top left',x:ox+actor.chest[0],y:oy+actor.chest[1]};
 const raySource=add('particle_emit','Eight burst strokes',[],{...pos,count:8});
 const ray=add('particle_rule','Strike burst endpoints',[raySource],{size:side},`
k = stepTime>=.035
a = id/8*tau+.2
len = if(id%2,4,9)*if(k,1.3,1)
sx = cos(a)*len
sy = sin(a)*len
dx = floor(size*12+sx*.45*k)
dy = floor(-5+sy*.45*k)
speedX = floor(size*12+sx)-dx
speedY = floor(-5+sy)-dy
velocity = max(abs(speedX),abs(speedY))+1
visible = stepTime<.07`,{size:'hitSide'});
 const rays=add('particle_plot','Strike burst raster',[ray],{c0:'#ffffff',c1:palette[6],c2:palette[4]},`
n = max(1,count-1)
j = round(progress*count)
u0 = j/n
dx = sign(vx)*floor(abs(vx)*u0+.5)
dy = sign(vy)*floor(abs(vy)*u0+.5)
index = if(u0<.45 && stepTime<.035,0,if(u0<.75,1,2))`);
 const center=add('math_field','Five-pixel strike centre',[],{originX:pos.x,originY:pos.y,c0:'#ffffff'},`
alpha = stepTime<.035 && abs(floor(x)-rate*12)+abs(floor(y)+5)<=1
index = 0`,{rate:'hitSide'});
 const wedges=add('particle_emit','Seeded comic wedges',[],{...pos,count:7},null,{count:'hitLines',seed:'hitSeed'});
 const geometry=`
j = 4*id
a0 = -pi-.3+((id+(.25+.5*rngAt(seed,j)))/count)*(pi+.6)
u0 = (stepTime-.04*rngAt(seed,j+3))/.16
d = 15+4*rngAt(seed,j+1)-6*(1-pow(1-u0,3))
len = (6+3*rngAt(seed,j+2))*(1-u0)
ca = cos(a0)
sa = sin(a0)*1.15`;
 const motion=add('particle_rule','Wedge timing and placement',[wedges],{},geometry+`
visible = u0>=0 && u0<1 && len>=1
dx = floor(ca*d)-13
dy = floor(sa*d)-13
speedX = count
velocity = 729`);
 const fill=add('particle_plot','Ink and highlight wedges',[motion],{c0:palette[3],c1:'#ffffff',c2:palette[6]},geometry.replace('/count','/vx')+`
s = round(progress*count)
dx = s%27
dy = floor(s/27)
wx = x+dx+.5
wy = y+dy+.5
inside(ax,ay,bx,by) = (ay>wy)!=(by>wy) && wx<(bx-ax)*(wy-ay)/(by-ay)+ax
px0 = ca*d
py0 = sa*d
ex = ca*(d+len)
ey = sa*(d+len)
nx = -sa*(2.8-1.6*u0)/2
ny = ca*(2.8-1.6*u0)/2
ink = (inside(px0-ca,py0-sa,ex+nx*1.5+ca,ey+ny*1.5+sa)+inside(ex+nx*1.5+ca,ey+ny*1.5+sa,ex-nx*1.5+ca,ey-ny*1.5+sa)+inside(ex-nx*1.5+ca,ey-ny*1.5+sa,px0-ca,py0-sa))%2
hi = (inside(px0,py0,ex+nx,ey+ny)+inside(ex+nx,ey+ny,ex-nx,ey-ny)+inside(ex-nx,ey-ny,px0,py0))%2
visible = ink || hi
index = if(hi,if(u0<.5,1,2),0)`);
 doc.nodes[fill-1].screenDither=true;
 doc.output=[body,edge,rays,center,fill,light].reduce((a,b)=>add('blend','Hit Flash passes',[a,b]));
 return E.validate(doc);
}
(async()=>{
 const {fx,core}=await S.ready(),id='impacts/hit-flash';
 const actor=core.stockActor(2),doc=graph(actor);
 if(process.argv.includes('--write-draft'))require('node:fs').writeFileSync(require('node:path').join(__dirname,'Hit-Flash-mask.pcm.json'),JSON.stringify(doc,null,2)+'\n');
 assert.deepEqual(doc,require('./Hit-Flash-mask.pcm.json'));
 // Compare the complete draft through FxReview, and match the mask passes
 // independently against the source painter's documented body/outline beats.
 const job=await V.open(doc,{effect_id:id});
 for(let t=0;t<15;t++){
   const f=job.read(t);
   for(const pass of V.channels)assert.equal(f.errors[pass].changed,0,`default frame ${t} ${pass}`);
 }
 job.close();
 console.log('All 15 FxReview frames match on all four passes');
 const {lines:[minLines,maxLines],side:[minSide,maxSide],seed:[minSeed,maxSeed]}=S.numbers(fx[id].meta.options);
 const custom=['#173125','#b71ba9','#ffde73'];
 const tests=[
   {seed:0,lines:minLines,side:-1,palette:custom},
   {seed:91,lines:maxLines,side:minSide}
 ];
 for(let lines=minLines;lines<=maxLines;lines++){
   for(const side of [minSide,maxSide]){
     const edge=lines===minLines||lines===maxLines;
     tests.push({seed:edge?side===minSide?minSeed:maxSeed:lines*17,lines,side,
       palette:lines%2?custom:C.slice(0,7)});
   }
 }
 const seekOrder=[14,2,8,1,7,0,11,5,13,4,9,3,12,6,10];
 for(const opts of tests){
   const draft=E.validate(JSON.parse(JSON.stringify(graph(actor,opts))));
   const run=new Execution();run.device=null;
   const ref=core.createFx(fx[id],{...opts,x:40,y:54});
   const expected=[];
   const assertFrame=(i,expected)=>{
     run.visit(draft,i,[draft.output],E.limits,(_,version,get)=>{
       const rgba=get(),pair=E.lighting.split(rgba);
       const context=JSON.stringify(opts)+' frame '+i;
       assert.deepEqual(pair.base,expected.base,context+' base');
       assert.deepEqual(pair.light,expected.light,context+' light');
       assert.deepEqual(rgba,expected.final,context+' final and alpha');
     });
   };
   for(let i=0;i<15;i++){
     const f=core.createFrame(80,64);ref.draw(f);
     expected.push({
       base:new Uint8ClampedArray(f.color.buffer),
       light:new Uint8ClampedArray(f.light.buffer),
       final:core.composite(f,new Uint8ClampedArray(80*64*4))
     });
     assertFrame(i,expected[i]);
     ref.update(1/30);
   }
   for(const i of seekOrder)assertFrame(i,expected[i]);
   run.clear();
 }
 console.log(`${tests.length*15} exact forward frames and ${tests.length*seekOrder.length} shuffled seeks`);
})().catch(e=>{console.error(e);process.exitCode=1;});
