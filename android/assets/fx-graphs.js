'use strict';
// Editable graph recipes adapted from Patch PixelFX (MIT). Whirlpool's
// spiral and the pickup glints/shadow follow Sprite Fusion, © 2026 Hugo
// Duprez (MIT). See pixelfx/NOTICE.md and the bundled source attributions.
const FxGraphs=(()=>{
  // BEGIN compiled PixelFX fields
  const compiled={
    'sunburst':[
      "src_RING = size/10",
      "src_d = hypot(x,y)",
      "branch0 = -1",
      "src_T = (frames/fps)",
      "src_flick = (0.5+(0.5*sin(((atan2(y,x)*5)+(((stepTime/src_T)*tau)*3)))))",
      "src_CORE = width/10",
      "index = if((src_d>src_RING),branch0,if((src_d<src_CORE),7,if((src_d<(src_CORE+1.5)),if((src_flick>0.6),7,6),if((src_flick>0.5),5,4))))",
      "alpha = index>=0 && floor(x)>=floor(((-src_RING)-2)) && floor(x)<=ceil((src_RING+2)) && floor(y)>=floor(((-src_RING)-2)) && floor(y)<=ceil((src_RING+2))"
    ].join('\n'),
    'bullet-tracer':[
      "src_L = size",
      "src_HOT = (src_L*0.32)",
      "src_d = (-x)",
      "src_u = (src_d/src_HOT)",
      "branch0 = -1",
      "src_D = (frames/fps)",
      "src_ph = ((tau*stepTime)/src_D)",
      "src_w = (0.7+((2.3*pow((1-src_u),1.4))*(0.9+(0.1*sin(((src_d*0.8)-(src_ph*12)))))))",
      "src_v = (abs((y-((0.5+((sin(((src_d*0.09)+(src_ph*2)))*(src_d/src_L))*0.8)))))/src_w)",
      "branch1 = -1",
      "src_S = seed",
      "noise11X = ((src_d*0.12)-(stepTime*40))",
      "noise11I = floor(noise11X)",
      "noise11F = noise11X-noise11I",
      "src_h = ((((1-pow((src_d/src_L),0.8))+((mix(rand(noise11I,src_S),rand(noise11I+1,src_S),noise11F*noise11F*(3-2*noise11F))*2-1)*0.12))+(0.08*sin(((src_d*0.35)-(src_ph*9))))))",
      "branch2 = if((src_v<0.38),if((src_h>0.8),7,(7-1)),if((src_v<0.7),if((src_h>0.75),(7-1),if((src_h>0.6),(6-1),(5-1))),if((src_u<0.5),(5-1),(4-1))))",
      "index = if(((src_u<0)||(src_u>1)),branch0,if((src_v>1),branch1,branch2))",
      "alpha = index>=0 && floor(x)>=floor(((-src_HOT)-1)) && floor(x)<=ceil(1) && floor(y)>=floor((-4)) && floor(y)<=ceil(5)"
    ].join('\n'),
    'laser-bolt':[
      "src_L = size",
      "src_d = ((-x)+3)",
      "src_u = (src_d/(src_L+3))",
      "branch0 = -1",
      "src_head = if((src_d<3),sqrt(max(0,(1-pow(((3-src_d)/3),2)))),1)",
      "src_D = (frames/fps)",
      "src_ph = (stepTime/src_D)",
      "src_w = (((((width/10)*pow((1-src_u),0.9))+0.5)*src_head)*(1+((amount/100)*sin(((src_d*0.9)-((src_ph*tau)*4))))))",
      "src_v = (abs((y-0.5))/src_w)",
      "branch1 = -1",
      "src_fr = floor(((stepTime*30)+0.000001))",
      "branch2 = -1",
      "src_pulse = if(((((((src_d*0.05)-(src_ph*(rate)))%1)+1)%1)<0.12),1,0)",
      "src_lvl = if((src_v<0.22),if((src_u<0.6),7,6),if((src_v<0.45),(6-if((src_u>0.5),1,0)),if((src_v<0.72),4,if((src_v<=1),3,2))))",
      "branch3 = min(7,(src_lvl+if((src_v<0.72),src_pulse,0)))",
      "index = if(((src_u<0)||(src_u>1)),branch0,if((src_v>1.2),branch1,if(((src_v>1)&&((src_u>0.5)||(rand(floor(x),src_fr)>0.6))),branch2,branch3)))",
      "alpha = index>=0 && floor(x)>=floor(((-src_L)-1)) && floor(x)<=ceil(4) && floor(y)>=floor((-5)) && floor(y)<=ceil(6)"
    ].join('\n'),
    'energy-disc':[
      "src_R = size",
      "src_r = hypot(x,y)",
      "src_th = atan2(y,x)",
      "branch0 = -1",
      "branch1 = 7",
      "branch2 = 1",
      "branch3 = 5",
      "src_D = (frames/fps)",
      "src_rot = (((tau*3)*stepTime)/src_D)",
      "src_arm = sin(((3*(src_th-(src_rot*0.5)))-(src_r*0.85)))",
      "branch4 = if((src_arm>0.65),5,if((src_arm>0.2),4,if((src_arm>(-0.3)),3,2)))",
      "src_N = width",
      "src_seg = (tau/src_N)",
      "src_ph = ((((src_th-src_rot)/src_seg)-floor(((src_th-src_rot)/src_seg))))",
      "src_h = (4.2*pow(src_ph,1.4))",
      "branch5 = if((src_ph>0.86),7,if((src_ph>0.6),6,if((src_ph>0.35),5,4)))",
      "branch6 = 2",
      "index = if((src_r>(src_R+4.6)),branch0,if(((src_r<=src_R)&&(src_r<1.8)),branch1,if(((src_r<=src_R)&&(src_r<2.9)),branch2,if(((src_r<=src_R)&&(src_r>(src_R-1.1))),branch3,if((src_r<=src_R),branch4,if(((src_r-src_R)<src_h),branch5,if(((src_r-src_R)<1.6),branch6,-1)))))))",
      "alpha = index>=0 && floor(x)>=floor(((-src_R)-5)) && floor(x)<=ceil((src_R+5)) && floor(y)>=floor(((-src_R)-5)) && floor(y)<=ceil((src_R+5))"
    ].join('\n')
  };
  // END compiled PixelFX fields
  function build(E,title,w,h,x,y,frames,palette,variables){
    const doc={...E.blank(w,h),title,frames,fps:30,loop:true,nodes:[],variables,points:[{name:'Origin',x,y}]};
    const colors=Object.fromEntries(palette.map((c,i)=>['c'+i,c]));
    function add(type,label,inputs,p={},field,expressions){
      const n=E.node(doc.nodes.length+1,type,inputs,p);
      n.label=label;
      if(field)n.field=field.trim();
      if(expressions)n.expressions=expressions;
      doc.nodes.push(n);
      return n.id;
    }
    function surface(label,params,formula,bindings){
      return add('math_field',label,[],{originX:x,originY:y,...colors,...params},formula,bindings);
    }
    function particles(label,emit,seed,params,rule,bindings,paint){
      const src=add('particle_emit',label+' · spawn',[],{origin:'Top left',x,y,mode:'Array',count:1,...emit},null,{seed});
      const path=add('particle_rule',label+' · path',[src],params,rule,bindings);
      const id=add('particle_paint',label,[path],{radius:1,intensity:100,...paint});
      // Existing saved particle graphs retain their local dither grid.
      doc.nodes[id-1].screenDither=true;
      return id;
    }
    function stack(label,...ids){
      return ids.reduce((a,b)=>add('blend',label,[a,b]));
    }
    return {doc,stack,particles,surface,add};
  }
  function whirlpool(E,palette){
    const C=palette?[...palette.slice(0,7),"#ffffff"]:['#0a1630','#123063','#1b5596','#2a7fc4','#45a9e3','#86d3f5','#cdf1ff','#ffffff'];
    const {doc,surface,particles,stack}=build(E,'Whirlpool · Spiral field',128,84,64,42,90,C,
      {vortexSeed:[5],waterRadius:[60],squashPct:[60],twistTenths:[24],eyePct:[16]});
    const knobs={size:60,width:60,rate:24,amount:16};
    const bind={size:'waterRadius',width:'squashPct',rate:'twistTenths',amount:'eyePct'};
    const foam=`
s = log(max(rho,.02))
turn = phase*tau
wind = rate/10
a = th + wind*s + turn
b = th + wind*1.35*s + turn*2
one = pow(.5+.5*cos(7*a+.9*sin(3*a+s*4)),26)
two = pow(.5+.5*cos(11*b+1.3),34)*.7
three = pow(.5+.5*cos(17*(th+wind*.8*s+turn*3)),30)*.8*max(0,1-(rho-amount/100)*2.2)
foam = (one+two+three)*(.55+.45*sin(s*22-turn*4+a*2))`;
    const pool=surface('Funnel and foam',knobs,`
dx = x/size
dy = y/(size*width/100)
rho = hypot(dx,dy)
th = atan2(dy,dx)
${foam}
eye = amount/100
far = -dy/rho
wall = (rho/eye-.35)/.65
rim = if(wall>.8,if(far>.6,5,4),if(wall>.45,3,if(wall>.15,2,0)))
hole = if(far>0,rim,if(wall>.85 && far>-.5,2,0))
k = (rho-eye)/(1-eye)
coatIndex = k>=.25
coatAlpha = if(k>=0 && rho<=1,(.75-.25*k)*(1-smooth(.8,1,k)),0)
g = .5+.5*cos(th*9-turn*6)
ring = if(g>.7,7,if(g>.3,6,4))
strength = foam*(1-smooth(.62,1,k))*min(1,(k-.08)*4)*(.45+.55*sin(pi*min(1,k*1.25)))
crest = if(strength>.75,7,if(strength>.45,6,if(strength>.25,5,4)))
index = if(rho<eye,hole,if(k<.035,ring,if(strength>.12,crest,2)))
alpha = if(rho>1,0,if(k<.035 || strength>.12,1,if(k>.3 && k<.8,.18*sin(pi*(k-.3)/.5),0)))
emitIndex = 5
emitPower = if(strength>.25,.08+.14*min(1,strength),0)`,bind);
    const streaks=particles('Foam streaks',{mode:'Cycle',count:30,life:1200,variation:1000},'vortexSeed',knobs,`
rho = .8-.62*progress*progress
angle = r0*tau-rate/10*log(rho)-age*(1.5+2.2/rho)
tail = angle+.12/rho
dx = cos(tail)*rho*size
dy = sin(tail)*rho*size*width/100
endX = cos(angle)*rho*size-dx
endY = sin(angle)*rho*size*width/100-dy
visible = r1>=(progress-.85)*6
index = if(progress<.2,0,if(progress<.6,1,2))`,bind,{shape:'Line',intensity:0,c0:C[5],c1:C[7],c2:C[6]});
    const sparks=particles('Winking foam',{mode:'Cycle',count:8,life:250,variation:200},'vortexSeed+3',knobs,`
rho = .35+.45*r0
th = r1*tau-age*2.5
${foam}
dx = cos(th)*rho*size
dy = sin(th)*rho*size*width/100
k = sin(pi*age/life)
scale = k>.55
index = 0
glow = k*.4
visible = foam>=.35`,bind,{shape:'Spark',c0:C[6],lightColor:C[5],radiusLight:5});
    const light=particles('Water sheen',{count:3},'vortexSeed',knobs,`
dy = if(id==2,-size*width/100*amount/100*.8,0)
scale = if(id==0,size*.9,if(id==1,size*amount/100*1.6+6,14))/32
glow = if(id==0,.2,if(id==1,.28,.32))
index = id>0`,bind,{shape:'Light',radiusLight:32,c0:C[4],c1:C[5]});
    doc.output=stack('Swirl',pool,streaks,sparks,light);
    return doc;
  }
  function coin(E,part,palette){
    const C=palette||['#1e1206','#4a2c08','#86520c','#c48412','#f0b424','#ffe066','#fff6c4','#ffffff'];
    const {doc,surface,particles,stack,add}=build(E,'Coin Spin · Relief',56,56,28,48,48,C,
      {coinSeed:[3],coinRadius:[7],thickness:[3],hoverPx:[17],bobPx:[2]});
    const knobs={size:7,width:3,rate:2,amount:17};
    const bind={size:'coinRadius',width:'thickness',rate:'bobPx',amount:'hoverPx'};
    const pose=`
theta = stepTime/(frames/fps)*tau
ct = cos(theta)
st = sin(theta)
face = abs(ct)
lift = -amount-rate*st`;
    let back;
    if(part!=='front'){
      back=surface('Dithered shadow',{...knobs,c0:'#0b0814'},`${pose}
rx = 2.5+(size-2.5)*face+width/2*abs(st)
dist = abs(x)/rx
shade = (.85-(-lift-amount+2)*.06)*(1-dist*dist)
pixel = if(y==.5,1.1,if(y==1.5 && dist<.6,.6,0))
index = 0
alpha = rx>=.8 && dist<=1 && shade*pixel>bayer(screenX,py)`,bind);
      if(part==='back'){doc.output=back;return doc;}
    }
    const lighting=`${pose}
nx = st*if(ct<0,-1,1)
center = width/2*nx
norm = hypot(hypot(.55,.45),.7)
hx = -.55/norm
hz = .7/norm+1
hn = hypot(hx,hz)
shine(t) = pow(max(0,(t*hx+face*hz)/hn/hypot(t,face)),130)`;
    const face=surface('Embossed face and rim',{...knobs,c0:'#ffffff'},`${lighting}
sy = round(lift)-y
s = sqrt(1-pow(sy/size,2))
xr = -if(st<0,-1,1)*s*size*ct
rw = width/2*abs(st)
front = abs(x-center)<=size*s*face && face>.08
fx = (x-center)/face
dist = hypot(fx,sy)
lit = (-fx*.6+sy*.8)/max(.5,dist)
base = clamp(round(2+(nx*-.55+face*.7)/norm*3.2),2,5)
rim = if(lit>.75,2,if(lit>.3,1,if(lit<-.35,-1,0)))
q = (abs(fx)+abs(sy))/(size*.52)
relief = if(q>=1,-1,if(q<.45 || fx<=0 && sy>=0,1,if(fx>0 && sy<0,-2,0)))
tone = base+if(dist/size>.76,rim,relief)
sp = shine(nx+fx/size*.3*face)
gold = if(sp>.5,if(sp>.8,0,min(7,tone+2)),clamp(tone,2,6))
normal = if(xr<0,-s,s)
diffuse = (normal*ct*-.55+sy/size*.45-normal*st*.7)/norm
groove = floor((asin(sy/size)+pi)*9)%2
edge = abs(x-xr)>rw-.6 && sign(x-xr)==sign(center-xr)
index = if(front,gold,clamp(round(2.6+diffuse*2.6)-groove+edge,1,6))
alpha = abs(sy)<=size && (front || abs(x-xr)<=rw+.05)`,bind);
    const border=add('outline','Four-neighbor edge',[face],{color:C[1],position:'Outside · diamond'});
    // Specular power depends only on the column. Check the two pixel
    // centers bracketing the half-vector, clipped to the widest face row.
    const flash=`${lighting}
span = size*sqrt(1-pow(.5/size,2))*face
lo = ceil(center-span-.5)+.5
hi = floor(center+span-.5)+.5
peak = floor(center+(face*hx/hz-nx)*size/.3-.5)+.5
at(col) = shine(nx+(clamp(col,lo,hi)-center)/face/size*.3*face)
flash = if(face>.08 && lo<=hi,max(at(peak),at(peak+1)),0)`;
    const halo=particles('Reflected light',{count:2},'coinSeed',knobs,`${flash}
dx = -id
dy = lift-id
scale = if(id,.375,.625)
index = id
glow = if(id,.35*flash,.3+.12*face)`,bind,{shape:'Light',radiusLight:32,c0:C[4],c1:C[6]});
    const star=particles('Rim flash',{},'coinSeed',knobs,`${flash}
dx = -4
dy = lift-4
scale = 1+3.2*flash
glow = .5*flash
index = 0
visible = flash>.3`,bind,{shape:'Glint',c0:C[6]});
    const sparks=particles('Twinkles',{count:5},'coinSeed',knobs,`${pose}
period = frames/fps
elapsed = ((time-id/count*period-hash3(id,seed,3)*.08)%period+period)%period
angle = hash3(id,seed,1)*tau+id*2.1
dist = size+3+hash3(id,seed,2)*5
k = sin(elapsed/.35*pi)
visible = elapsed<=.35
dx = cos(angle)*dist
dy = lift+sin(angle)*dist*.85-elapsed*8
scale = round(2*k)
index = id%2
glow = .35*k`,bind,{shape:'Glint',c0:'#ffffff',c1:C[6]});
    const front=stack('Polished gold',border,halo,star,sparks);
    doc.output=back?stack('Coin over shadow',back,front):front;
    return doc;
  }
  function orb(E,part,palette){
    const C=palette||['#0c1806','#1e3a0a','#36620e','#5c9614','#8cd024','#c4f060','#effcc0','#ffffff'];
    const {doc,surface,particles,stack}=build(E,'XP Orb · Figure eight',72,56,36,48,54,C,
      {orbSeed:[2],orbitPx:[16],liftPx:[9],hoverPx:[20],tailCentisec:[48]});
    const knobs={size:16,width:9,amount:20,rate:48};
    const bind={size:'orbitPx',width:'liftPx',amount:'hoverPx',rate:'tailCentisec'};
    const path=delay=>`
theta = (stepTime-${delay})/(frames/fps)*tau
cx = size*sin(theta)
cy = -amount+width*sin(theta)*cos(theta)-1.2*cos(theta*2)`;
    const paint=(label,emit,rule,style)=>particles(label,emit,'orbSeed',knobs,rule,bind,style);
    let back;
    if(part!=='front'){
      const floor=surface('Floor shadow and pool',{...knobs,c0:'#0b0814'},`${path(0)}
u0 = abs(x-cx)/3.5
shade = .55*(1-u0*u0)
row = if(y==.5,1.1,if(y==1.5 && u0<.6,.6,0))
index = 0
alpha = u0<=1 && shade*row>bayer(screenX,py)
rad = hypot((x-cx)/14,(y-.5)/3)
emitIndex = 5
emitPower = pow(max(0,1-rad),2)*.3`,bind);
      // Recover the emission point at birth on every seek. The moving
      // emitter no longer influences a fleck once it leaves the path.
      const flecks=paint('Released flecks',{mode:'Cycle',count:16,life:350,variation:350},`${path('age')}
k = 1-progress
tw = sin(age*(20+10*r0)+r1*tau)
dx = cx+(-2+4*r2)+age*(-6+12*r3)
dy = cy+(-2+4*r4)+age*(4+6*r5)
index = if(k>.5,if(tw>.6,2,1),0)
alpha = tw*k>-.2
glow = .3*k`,{shape:'Pixel center',c0:C[5],c1:C[6],c2:'#ffffff',lightColor:C[5],radiusLight:3});
      back=stack('Drift over floor',floor,flecks);
      if(part==='back'){doc.output=back;return doc;}
    }
    const trail=`
lag = (count-id)/60
${path("lag*(rate/100)")}`;
    const ribbon=paint('Tapered ribbon',{count:60},`${trail}
scale = 3.1*pow(1-lag,1.1)
dx = if(scale>.6,cx,floor(cx))
dy = if(scale>.6,cy,floor(cy))
alpha = if(scale>.6,if(lag<.7,1,(1-lag)*3.3),(1-lag)*3)
index = if(lag<.25,2,if(lag<.55,1,0))`,{shape:'Disc',c0:C[3],c1:C[4],c2:C[5],intensity:0});
    const shine=paint('Ribbon light',{count:60},`${trail}
dx = cx
dy = cy
visible = id%6==0
scale = (7*(1-lag)+2)/4
index = 0
glow = .24*(1-lag)`,{shape:'Light',c0:C[5]});
    const core=paint('Core streak',{count:36},`${trail}
dx = floor(cx)
dy = floor(cy)
index = lag<.2
alpha = (.6-lag)*4`,{c0:C[6],c1:'#ffffff',intensity:0});
    const body=surface('Rim, body and highlight',{...knobs,c0:'#0a1406',c1:'#ffffff'},`${path(0)}
sx = x-round(cx)
sy = y-round(cy)
dist = hypot(sx,sy)
lit = cos(atan2(sy,sx)+2.4)
tone = if(dist>3.6,0,if(dist>3.6*.72,if(lit>.3,5,3),if(dist>3.6*.4,if(lit>-.2,6,5),1)))
index = if(sy==-1.5 && sx==-1.5,1,if(sy==-1.5 && sx==-.5,7,tone))
alpha = dist<=4.4`,bind);
    const halo=paint('Pulse',{},`${path(0)}
beat = .5+.5*sin(theta*3)
dx = cx
dy = cy
scale = (16+3*beat)/16
glow = .36+.14*beat
index = 0`,{shape:'Light',radiusLight:16,c0:C[5]});
    const flash=paint('Passing glint',{},`${path(0)}
cycle = (stepTime/(frames/fps)*3)%1
dx = round(cx)-2
dy = round(cy)-2
visible = cycle<.12
scale = 2.4*sin(cycle/.12*pi)
index = 0
glow = .4`,{shape:'Glint',c0:'#ffffff'});
    const front=stack('Orbit',ribbon,shine,core,body,halo,flash);
    doc.output=back?stack('Orb over floor',back,front):front;
    return doc;
  }
  function bolt(E,C){
    const doc=E.particles.example(E);
    doc.nodes.find(n=>n.id===1).field=compiled['laser-bolt'];
    if(C){
      const params=id=>doc.nodes.find(n=>n.id===id).p;
      C.forEach((color,i)=>params(1)['c'+i]=color);
      Object.assign(params(14),{c4:C[4],c6:C[6]});
      params(2).color=params(3).color=C[3];
      params(15).color=params(23).c1=C[6];
      Object.assign(params(20),{c0:C[5],c1:C[4],c2:C[3],lightColor:C[4]});
    }
    return doc;
  }
  function facetColors(add,shape,C){
    // Low to high colors. The white specular is independent of the ramp.
    const colors=Object.fromEntries(C.map((color,i)=>['c'+i,color]));
    // A pure specular is always white. Shared colors resolve to the
    // first matching stop when the edge pass moves along the ramp.
    const indices=C.map((color,i)=>C.findIndex(v=>v.toLowerCase()===(i===7?'#ffffff':color.toLowerCase())));
    const first=indices.reduceRight((rest,k,i)=>k===i?rest:'if(tone=='+i+','+k+','+rest+')','tone');
    return add('field_filter','Palette and facet edges',[shape],{...colors,c0:'#ffffff'},`
tone = round(red*255/32)
right = sample(px+1,py,1)
below = sample(px,py+1,1)
edge = (right>0 && right!=green) || (below>0 && below!=green)
base = ${first}
ridge = if(blue,max(1,base-1),min(7,base+1))
index = if(edge && base>0,ridge,if(tone==7,0,tone))
alpha = opacity`);
  }
  function gem(E,part,palette){
    const C=palette||['#16040e','#3e0a1e','#760e2e','#b8163c','#ec3250','#ff7482','#ffc4c8','#ffffff'];
    const {doc,surface,particles,stack,add}=build(E,'Gem Spin · Facets',64,64,32,56,72,C,
      {gemSeed:[6],hoverPx:[19],bobTenths:[18],spinDegrees:[180],cutTenths:[75]});
    const knobs={amount:19,width:18,size:180};
    const bind={amount:'hoverPx',width:'bobTenths',size:'spinDegrees'};
    const pose=`
period = frames/fps
t = stepTime/period
cy = -amount-width/10*sin(t*tau)
spin = t*pi*(size/180)`;
    const paint=(title,count,formula,params)=>particles(title,{count},'gemSeed',knobs,pose+formula,bind,params);
    let back;
    if(part!=='front'){
      const shadow=surface('Floating shadow',{...knobs,c0:'#0b0814'},`${pose}
lift = (-cy-amount+2)/4
u0 = abs(x)/(8-lift*1.5)
shade = (.75-lift*.2)*(1-u0*u0)
row = if(y==.5,1.1,if(y==1.5 && u0<.6,.6,0))
index = 0
alpha = u0<=1 && shade*row>bayer(screenX,py)`,bind);
      const refraction=`
angle = spin*4+floor(id/3)*tau/3
k = .5+.5*cos(angle)
visible = k>=.15`;
      const spots=paint('Refracted spots',9,`${refraction}
col = id%3
dx = floor(sin(angle)*9)+if(col==1,1,if(col==2,-1,0))
index = if(col,0,if(k>.7,2,1))
alpha = k*if(col==0,1.2,if(col==1,.8,.6))`,{c0:C[4],c1:C[5],c2:C[6],intensity:0});
      const pool=paint('Refracted light',9,`${refraction}
dx = sin(angle)*9+.5
index = 0
glow = if(id%3==0,.3*k,0)`,{shape:'Light',c0:C[5],radiusLight:6});
      back=stack('Floor',shadow,spots,pool);
      if(part==='back'){doc.output=back;return doc;}
    }
    const ring=surface('Crown light',knobs,`${pose}
d = abs(hypot(x,y-(cy-1))-5)/15
index = 0
alpha = 0
emitIndex = 4
emitPower = pow(max(0,1-d),2)*.34`,bind);
    const halo=paint('Wide glow',1,`
dy = cy
glow = .14
index = 0`,{shape:'Light',c0:C[3],radiusLight:26});
    const shape=add('facet_map','Cut, pose and illumination',[],{origin:'Top left',x:32,y:37,bob:18,spin:180},null,
      {y:'56-hoverPx',bob:'bobTenths',spin:'spinDegrees',radius:'cutTenths'});
    const body=facetColors(add,shape,C);
    const edge=add('outline','Silhouette',[body],{color:C[0],position:'Outside · diamond'});
    const flash=paint('Facet flash',1,`
k = max(0,1-abs((spin*4/tau)%1-.5)/.08)
visible = k>0
dx = -3
dy = floor(cy-3)
scale = 3.4*(1-(1-k)*(1-k))
index = 0
glow = .45*k`,{shape:'Glint',c0:C[6]});
    const stars=paint('Orbiting sparkles',8,`
elapsed = ((stepTime-id/8*period-hash3(id,seed,3)*.1)%period+period)%period
angle = hash3(id,seed,1)*tau+id*2.4
distance = 10+hash3(id,seed,2)*7
k = sin(elapsed/.4*pi)
visible = elapsed<=.4
dx = floor(cos(angle)*distance)
dy = floor(cy+sin(angle)*distance*.8-elapsed*6)
scale = round(2.4*k*(.6+.4*rand(id,9)))
index = id%3>0
glow = .4*k`,{shape:'Glint',c0:'#ffffff',c1:C[6]});
    const front=stack('Cut stone',ring,halo,edge,flash,stars);
    doc.output=back?stack('Stone above floor',back,front):front;
    return doc;
  }
  function heart(E,part,palette){
    const C=palette||['#1a0408','#4a0a14','#8a1222','#d02436','#ff4a56','#ff8a8e','#ffd0cc','#ffffff'];
    const {doc,surface,particles,stack,add}=build(E,'Heart Pickup · Double beat',56,60,28,52,36,C,
      {heartSeed:[4],hoverPx:[18],bobTenths:[12],heartTenths:[72],echoPct:[55]});
    const knobs={amount:18,width:12,size:72,rate:55};
    const bind={amount:'hoverPx',width:'bobTenths',size:'heartTenths',rate:'echoPct'};
    const pose=`
ph = stepTime/(frames/fps)
lift = -amount-width/10*sin(ph*tau)
cy = round(lift)`;
    const pulse=`${pose}
beatAt(q) = if(q>=0 && q<=.3,pow(2.718281828459045,-q*16)*cos(q*34),0)
beat = beatAt(ph-.04)+rate/100*beatAt(ph-.24)`;
    let back;
    if(part!=='front'){
      const shadow=surface('Pulsing shadow',{...knobs,c0:'#0b0814'},`${pulse}
u0 = abs(x)/(8+1.5*beat)
shade = .8*(1-u0*u0)
row = if(y==.5,1.1,if(y==1.5 && u0<.6,.6,0))
index = 0
alpha = u0<=1 && shade*row>bayer(screenX,py)`,bind);
      const src=add('particle_emit','Drifting hearts',[],{origin:'Top left',x:28,y:52,mode:'Cycle',count:4,life:950,variation:0},null,{seed:'heartSeed'});
      const drift=add('particle_rule','Rise and wobble',[src],knobs,`${pose}
dx = if(id%2,1,-1)*(2+3*r0+age*(9+6*r1))+sin(age*7+r2*tau)*1.5
dy = lift-5-age*(14+5*r3)
glow = .3*min(1,age/.12)*(1-progress*progress)
index = 0`,bind);
      const light=add('particle_paint','Floating lights',[drift],{shape:'Light',c0:C[4],radiusLight:5,intensity:100});
      const grid=add('particle_repeat','Five by four stamp',[drift],{repeats:20});
      const stamp=add('particle_rule','Heart pixels',[grid],{},`
col = copy%5
row = floor(copy/5)
dx = round(x-2.5)+col-x
dy = round(y-2)+row-y
edge = abs(col-2)
visible = if(row==0,edge==1,if(row==1,1,edge<=3-row))
center = (row==1 && edge<=1) || (row==2 && edge==0)
index = if(center,if(progress<.3,3,2),progress<.5)
alpha = min(1,age/.12)*(1-progress*progress)*1.3`);
      const hearts=add('particle_paint','Miniature hearts',[stamp],{c0:C[4],c1:C[5],c2:C[6],c3:'#ffffff'});
      doc.nodes[hearts-1].screenDither=true;
      back=stack('Rising hearts',shadow,hearts,light);
      if(part==='back'){doc.output=back;return doc;}
    }
    const halo=particles('Heartbeat',{},'heartSeed',knobs,`${pulse}
dy = cy
scale = (22+6*max(0,beat))/16
glow = .26+.3*max(0,beat)
index = 0`,bind,{shape:'Light',radiusLight:16,c0:C[4]});
    const body=surface('Squash and bevel',{...knobs,c7:'#ffffff'},`${pulse}
sx = size/10*(1+.16*beat)/1.14
sy = size/10*(1-.13*beat)/1.14
sdf(a,b) = heartSdf(a/sx,-(b-cy)/sy+.12)*sx
depth = -sdf(x,y)
gx = sdf(x+.5,y)-sdf(x-.5,y)
gy = sdf(x,y+.5)-sdf(x,y-.5)
norm = hypot(gx,gy)
angle = max(0,1-depth/3.6)*1.25
lit = gx/norm*sin(angle)*-.5+gy/norm*sin(angle)*-.6+cos(angle)*.62
index = if(lit>.92 && depth>1.2,7,if(lit>.8,6,if(lit>.6,5,if(lit>.38,4,if(lit>.12,3,2)))))
alpha = depth>=0`,bind);
    const border=add('outline','Heart silhouette',[body],{color:'#12060c',position:'Outside · diamond'});
    const wave=surface('Expanding ring',knobs,`${pose}
k = (((ph-.04)%1+1)%1)/.28
radius = 9+8*(1-pow(1-k,3))
distance = hypot(x,y-cy)
index = if(k<.2,6,5)
alpha = k<1 && distance<=radius && distance>=radius-1 && .85*(1-k)>bayer(screenX,py)
emitIndex = 4
emitPower = if(k<1,pow(max(0,1-abs(distance-radius)/4),2)*.25*(1-k),0)`,bind);
    const flash=particles('Shoulder glint',{},'heartSeed',knobs,`${pose}
g = ((ph-.04-.08)%.5+.5)%.5
dx = -4
dy = cy-4
scale = 2.6*sin(g/.12*pi)
visible = g<.12
index = 0
glow = .45`,bind,{shape:'Glint',c0:'#ffffff'});
    const front=stack('Heartbeat',halo,border,wave,flash);
    doc.output=back?stack('Beating heart',back,front):front;
    return doc;
  }
  function burst(E,part,palette){
    const C=palette||['#1a0516','#3d0a33','#701560','#b0228f','#f53cd1','#ff86e6','#ffd2f6','#ffffff'];
    const {doc,surface,particles,stack,add}=build(E,'Collect Burst · Arc flight',112,108,56,94,41,C,
      {burstSeed:[3],hoverPx:[30],burstDrag:[430],floorPx:[-2],starSpeed:[145]});
    doc.loop=false;
    const knobs={amount:30,size:145},bind={amount:'hoverPx',size:'starSpeed'};
    const paint=(name,count,formula,style)=>particles(name,{count},'burstSeed',knobs,formula,bind,style);
    const cross=surface('Flash and cross',{...knobs,c7:'#ffffff'},`
t = stepTime
sx = floor(x)
sy = floor(y+amount)
k = 1-t/.16
arm = 26*(1-pow(1-min(1,t/.03+.4),3))*k
reach = if(sx==0,arm*.6,arm)
coord = sx+sy
span = abs(floor(if(coord<0,-reach,reach)))
along = abs(coord)/max(1,span)
line = t<.16 && (sx==0 || sy==0) && along<=1 && if(along<.5,1,(1-along)*2)*(.5+k)>bayer(screenX,py)
disc = t<.07 && hypot(x,y+amount)<=5.5*(1-t/.07)+1
index = if(line && along>=.3,if(along<.65,6,5),7)
alpha = line || disc`,bind);
    const flash=paint('Flash glow',1,`
k = 1-stepTime/.16
dy = -amount
visible = k>0
glow = .6*k
scale = (20*k+4)/16
index = 0`,{shape:'Light',radiusLight:16,c0:C[5]});
    const rings=surface('Shock and echo',{...knobs,c7:'#ffffff'},`
d = hypot(x,y+amount)
a = stepTime/.32
b = (stepTime-.04)/.5
r = 3+23*(1-pow(2,-10*a))
s = 2+16*(1-pow(1-b,3))
threshold = bayer(screenX,py)
one = a<1 && d<=r && d>=r-1 && 1.3-a*1.2>threshold
two = b>0 && b<1 && d<=s && d>=s-max(1,2.6*(1-b)) && 1-b>threshold
index = if(two,5,if(a<.3,7,6))
alpha = one || two
emitIndex = 5
emitPower = if(a<1,pow(max(0,1-abs(d-r)/4),2)*.4*(1-a),0)`,bind);
    const src=add('particle_emit','Star volley',[],{origin:'Top left',x:56,y:94,mode:'Burst',count:14,life:1150,variation:0},null,{seed:'burstSeed'});
    const copies=add('particle_repeat','Head and three trail taps',[src],{repeats:4});
    const launch=add('particle_rule','Launch, fade and flicker',[copies],knobs,`
big = id%3==0
start = 6*id-ceil(id/3)
sampleAt(j) = rngAt(seed,start+j)
bearing = id/count*tau+(-.2+.4*sampleAt(0))
velocity = (size+80*sampleAt(1))*if(big,1.12,.85)
turnRate = if(id%2,1,-1)*(2.5+2.5*sampleAt(2))
dy = -amount
span = .75+.4*sampleAt(3)
k = 1-age/span
arm = if(big,2.6,1.2+.8*sampleAt(4))
angle = sampleAt(5-big)*tau
tw = .65+.35*sin(age*26+angle)
head = copy==3
lagTicks = if(head,0,copy+2)
visible = k>=0 && (head==0 || k>=.3 || sin(age*40+angle)>=0)
index = if(head,if(id%4==0,3,if(id%2,2,1)),copy==0)
scale = if(head,round(arm*tw*min(1,k*2.5)),1)
alpha = if(head,1,(1-(copy+1)/4)*k*1.4)
glow = if(head,.45*k,0)`,bind);
    const arc=add('particle_arc','Brake and rebound',[launch],{drag:430,gravity:6,floorY:-2},null,{drag:'burstDrag',floorY:'floorPx'});
    const stars=add('particle_paint','Fading star trails',[arc],{shape:'Glint or dot',radius:1,intensity:100,c0:C[4],c1:C[5],c2:C[6],c3:'#ffffff'});
    doc.nodes[stars-1].screenDither=true;
    const motes=paint('Delayed motes',7,`
sampleAt(j) = rngAt(seed,79+6*id+j)
t = stepTime-(.05+.2*sampleAt(4))
span = .5+.4*sampleAt(3)
k = 1-t/span
dx = -8+16*sampleAt(0)+sin(t*6+sampleAt(5)*tau)*1.5
dy = -amount+(-4+10*sampleAt(1))-(12+18*sampleAt(2))*t
index = k>.5
visible = t>=0 && t<=span
alpha = k*1.5
glow = .3*k`,{shape:'Pixel center',c0:C[5],c1:C[6],lightColor:C[5],radiusLight:3});
    const halo=paint('Decaying light',2,`
k = 1-stepTime/if(id,.08,.32)
dy = -amount
visible = k>0
scale = if(id,14,36)*(.55+.45*k)/16
glow = if(id,.75,.85)*k*k
index = id`,{shape:'Light',radiusLight:16,c0:C[5],c1:'#ffffff'});
    doc.output=stack('Pickup flash',cross,flash,rings,stars,motes,halo);
    return doc;
  }
  function impact(E,part,palette){
    const C=palette||['#000000','#ffffff'],ink=C[0],paper=C.at(-1);
    const {doc,surface,stack,add}=build(E,'Impact Frame · Ink rays',320,180,160,90,9,[ink,paper],
      {impactSeed:[19],rayCount:[64],stretchPct:[135]});
    doc.loop=false;
    const back=surface('Alternating paper',{},`
index = frame<2
alpha = frame<4`);
    const emit=add('particle_emit','Angular array',[],{mode:'Array',count:64,seed:19},null,{seed:'impactSeed',count:'rayCount'});
    const rule=add('particle_rule','Two sets of wedges',[emit],{},`
bank = frame%2
base = 4*(bank*count+id)
heavy = rngAt(seed,base)<.18
bearing = (id+(.1+.8*rngAt(seed,base+1)))/count*tau
inner = rngAt(seed,base+2)
wide = rngAt(seed,base+3)
pull = max(0,frame-3)
endX = if(heavy,30+18*inner,18+52*inner)+pow(pull/4.5,1.5)*150
scale = if(heavy,5+3*wide,1.2+2.4*wide)*(1-pull/5.5)
j = count*8+bank*2
dx = if(frame<4,round(-2+4*rngAt(seed,j)),0)
dy = if(frame<4,round(-1+2*rngAt(seed,j+1)),0)
index = frame>=2
visible = frame<8`);
    const rays=add('particle_fan','Speed lines',[rule],{stretch:135,inner:0,c0:ink,c1:paper},null,{stretch:'stretchPct'});
    const center=surface('Spiked core',{seed:19,size:64},`
j = size*8+frame%2*2
dx = x-round(-2+4*rngAt(seed,j))
dy = y-round(-1+2*rngAt(seed,j+1))
r = hypot(dx,dy*1.1)
a = atan2(dy*1.1,dx)
ph = rngAt(seed,size*8+4+frame)*tau
spikes = 10+6*abs(sin(a*5+ph))+4*abs(sin(a*11+ph*2.7))+2*sin(a*23+ph)
index = (r<4+frame)!=(frame>=2)
alpha = frame<4 && r<spikes*if(frame==0,.85,1+frame*.08)`,{size:'rayCount',seed:'impactSeed'});
    doc.output=stack('Ink on paper',back,rays,center);
    return doc;
  }
  // Native scene planes follow the Patch PixelFX scene palette (MIT).
  // Use screen coordinates because the original landscape stays fixed
  // when its actor is mirrored.
  function scenery(E,kind,w,h,ox,oy,frames){
    const {doc,surface,add}=build(E,'Scene · '+kind,w,h,ox,oy,frames,[],{});
    if(kind==='ground'){
      doc.output=surface('Stone courses',{size:12,width:5,c0:'#4a4263',c1:'#2b2639',c2:'#211d2d',c3:'#1a1724'},`
row = floor(y)
shift = if(floor((row-1)/width)%2,size/2,0)
joint = (row-1)%width==width-1 || (floor(screenX)+shift)%size==0
index = if(row==0,0,if(joint,3,if(row<3,1,2)))
alpha = row>=0`);
    }else if(kind==='sky'){
      doc.output=surface('Night sky',{c0:'#0d0b14',c1:'#120f1b',c2:'#171423',c3:'#1c182b',c4:'#221d33',c5:'#cfc8ff',seed:77},`
level = floor(floor(py)/max(1,h-1)*5+bayer(screenX,py)-.5/16)
coatIndex = min(4,level)
coatAlpha = 1
star = hash3(floor(screenX),floor(py),seed)
index = 5
alpha = if(star>.994,.35+(star-.994)*90,0)`);
    }else{
      const fill={light:'#ebe8f0',black:'#000000',dark:'#15131d'}[kind];
      if(!fill)throw Error('Unknown scene background');
      doc.output=add('flat','Backdrop',[],{color:fill});
    }
    return doc;
  }
  function arrow(E,palette,tints){
    const feathers=palette||['#7a1f2c','#b8323c','#e8e2d6','#ffffff'];
    const {wood=['#3a2414','#6e4422','#a8723c','#d8a868'],
      steel=['#2e3648','#5a6680','#9aa6ba','#dfe7f2'],wind='#b8c8e8'}=tints;
    const {doc,particles,surface,stack,add}=build(E,'Arrow · Feather poses',112,32,92,16,18,feathers,
      {arrowSeed:[3],shaftPx:[36],windSpeed:[160],eddySpeed:[100]});
    const air=add('particle_emit','Head and feather wake',[],{mode:'Beat',origin:'Top left',x:92,y:16,count:9,life:140,variation:120},null,{seed:'arrowSeed'});
    const points=add('particle_repeat','Streak samples',[air],{repeats:26});
    const streaks=add('particle_rule','Wind profile',[points],{size:36,rate:160},`
side = if(r0<.5,-1,1)
start = if(r1<.6,-3,6-size)-age*(rate+80*r2)
end = start-(8+8*r3)*(.5+progress)
span = floor(start)-floor(end)
along = copy/max(1,span)
visible = end>=-90 && copy<=span
dx = floor(start)-copy
dy = floor(.5+side*(3+2*r4+progress*(1+1.5*r5)))
shine = along<.25 && progress<.4
index = if(shine,2,0)
rampMix = if(shine,.5,max(0,(progress-.4)*1.2))
alpha = if(along<.65,1,(1-along)/.35)`,{size:'shaftPx',rate:'windSpeed'});
    const wake=add('particle_paint','Feathered air',[streaks],{shape:'Ramp pixel',c0:wind,c1:'#2a2540',c2:wind,c3:'#ffffff'});
    const stream=add('particle_emit','Eddies',[],{mode:'Beat',origin:'Top left',x:92,y:16,count:6,life:150,variation:100},null,{seed:'arrowSeed+3'});
    const dots=add('particle_repeat','Curl samples',[stream],{repeats:4});
    const curl=add('particle_rule','Swirl',[dots],{size:36,rate:100},`
cx = -size-2-age*(rate+50*r0)
cy = .5+if(r1<.5,-1,1)*(2+2*r2)
a = age*30+r3*tau+copy*.5
r = 1.2+progress*1.5
visible = cx>=-86
dx = floor(cx+cos(a)*r)
dy = floor(cy+sin(a)*r)
index = 0
alpha = (1-progress)*(1-copy*.2)`,{size:'shaftPx',rate:'eddySpeed'});
    const eddies=add('particle_paint','Curl pixels',[curl],{c0:wind});
    for(const i of [wake,eddies])doc.nodes[i-1].screenDither=true;
    const shaft=surface('Wood and highlights',{size:36,c0:wood[2],c1:wood[3]},`
col = floor(x)
index = col>=14-size && col<-8 && (col+size-14)%6==0
alpha = floor(y)==0 && col>=11-size && col<=-7`,{size:'shaftPx'});
    const pens=colors=>Object.fromEntries(colors.map((v,i)=>['c'+i,v]));
    const fletch=add('pixel_stamp','Fluttering feathers',[],{
      origin:'Top left',mode:'Seeded',x:56,y:13,...pens([...feathers,wood[1],wood[0]])},`
332.........
.2332.......
..22332.....
544444444444
..0110......
.0110.......
110.........

.332........
..2332......
..223332....
544444444444
..01110.....
..0110......
.110........

3332........
2332........
.22332......
544444444444
..0010......
0110........
110.........`,{seed:'arrowSeed',x:'92-shaftPx'});
    const head=add('pixel_stamp','Steel point and binding',[],{origin:'Top left',x:85,y:14,...pens([...steel,wood[0],'#ffffff'])},`
..33....
..2333..
44222225
..0111..
..11....`);
    const glint=particles('Blade sparkle',{},'arrowSeed',{},`
g = (stepTime/(frames/fps)*2)%1
visible = g<.25
dx = -5+g*16
dy = -1
scale = 1+round(2*sin(g/.25*pi))
index = 0
glow = .25`,null,{shape:'Star',c0:'#ffffff',c1:steel[3]});
    doc.output=stack('In flight',wake,eddies,shaft,fletch,head,glint);
    return doc;
  }
  const sparkSegments=`
v = hypot(vx,vy)
span = min(size,1+v*rate/1000)
a = if(copy,.45,1)
b = if(copy,0,.4)
dx = floor(x-vx/v*span*a)-x
dy = floor(y-vy/v*span*a)-y
endX = floor(x-vx/v*span*b)-floor(x-vx/v*span*a)
endY = floor(y-vy/v*span*b)-floor(y-vy/v*span*a)
index = if(copy==0 && progress>=.5,3,if(progress<.4,0,if(progress<.7,1,2)))`;
  function disc(E,part,palette){
    const C=palette||['#0a0f2e','#172a78','#2550d0','#3f8cff','#7cc8ff','#c8f0ff','#ffffff'];
    const {doc,surface,particles,stack,add}=build(E,'Energy Disc · Tangent sparks',120,52,92,26,15,[...C,'#ffffff'],
      {discSeed:[5],discRadius:[9],discTeeth:[8],discSpeed:[220]});
    const knobs={size:9,width:8,amount:220};
    const bind={size:'discRadius',width:'discTeeth',amount:'discSpeed'};
    const emitter=(label,count,life,variation,seed)=>add('particle_emit',label,[],{
      origin:'Top left',x:92,y:26,mode:'Beat',count,life,variation},null,{seed});
    const flow=emitter('Rim wake',8,120,100,'discSeed+4');
    const samples=add('particle_repeat','Wind samples',[flow],{repeats:26});
    const cool=add('particle_rule','Cooling speed lines',[samples],knobs,`
start = -2-age*(180+80*r1)
end = start-(8+8*r2)*(.5+progress)
span = floor(start)-floor(end)
along = copy/max(1,span)
visible = end>=2-ox && copy<=span
dx = floor(start)-copy
dy = floor(if(r0<.5,-1,1)*(size+.5+2.5*r3))
index = if(progress<.35,2,if(progress<.7,1,0))
alpha = if(along<.65,1,(1-along)/.35)`,bind);
    const wake=add('particle_paint','Rim streaks',[cool],{c0:C[3],c1:C[4],c2:C[5]});
    doc.nodes[wake-1].screenDither=true;
    const tail=add('segment_light','Air glow',[],{origin:'Top left',align:'Corner',x:90,y:26,x2:66,y2:26,color:C[3],intensity:35,radius:8});
    const pose='rot = tau*3*stepTime/(frames/fps)';
    const source=emitter('Tooth sparks',20,120,180,'discSeed');
    const flight=add('particle_rule','Tangential velocity and drag',[source],knobs,`${pose}
angle = rot+r1*tau
tip = size+3.5
v = 120+110*r2
air = amount*.6
fall = 60/2.4
decay = pow(2.718281828459045,-2.4*age)
travel = (1-decay)/2.4
dx = cos(angle)*tip-sin(angle)*v*travel-air*age
dy = sin(angle)*tip+fall*age+(cos(angle)*v-fall)*travel
speedX = -sin(angle)*v*decay-air
speedY = (cos(angle)*v-fall)*decay+fall
visible = dx>10-ox && abs(dy)<23
index = if(progress<.4,0,if(progress<.7,1,2))
glow = .45*(1-progress)`,bind);
    const tones={c0:'#ffffff',c1:C[5],c2:C[4],c3:C[3]};
    const glows=add('particle_paint','Spark light',[flight],{...tones,shape:'Light',radiusLight:3,intensity:100});
    const taps=add('particle_repeat','Head and tail',[flight],{repeats:2});
    const lines=add('particle_rule','Stretch along velocity',[taps],{size:7,rate:14},sparkSegments);
    const sparks=add('particle_paint','Tangent sparks',[lines],{...tones,shape:'Line'});
    const disc=surface('Hooked teeth and hub',knobs,compiled['energy-disc'],bind);
    const arcs=particles('Crackling filaments',{count:12},'discSeed',knobs,`
strand = floor(id/4)
j = id%4
s = hash3(frame,strand,seed)*4294967296
first = rngAt(s,0)*tau
angle(i) = first+i*.25+if(i,-.35+.7*rngAt(s,i),0)
rad(i) = 2.5+(size-3)*i/4
dx = floor(cos(angle(j))*rad(j))
dy = floor(sin(angle(j))*rad(j))
endX = floor(cos(angle(j+1))*rad(j+1))-dx
endY = floor(sin(angle(j+1))*rad(j+1))-dy
index = strand>0`,bind,{shape:'Line',intensity:0,c0:'#ffffff',c1:C[6]});
    const rim=surface('Bright edge',knobs,`
index = 6
alpha = abs(hypot(x,y)-size)<=.5`,bind);
    const halo=particles('Hub and moving glint',{count:3},'discSeed',knobs,`${pose}
dx = if(id==2,cos(rot)*size,0)
dy = if(id==2,sin(rot)*size,0)
scale = if(id==0,30,if(id==1,6,5))/16
glow = if(id==1,.35,.4)
index = id`,bind,{shape:'Light',radiusLight:16,c0:C[3],c1:C[5],c2:C[6]});
    doc.output=stack('Spinning disc',wake,tail,glows,sparks,disc,arcs,rim,halo);
    return doc;
  }
  // Sprite Fusion impact / Patch projectile recipes, MIT (see pixelfx/NOTICE.md).
  function tracer(E,palette,tints){
    const C=palette||['#4a1712','#8a1f17','#c9281f','#f2561d','#ff8a2a','#ffc23d','#ffe26b','#fff3a6','#ffffff'];
    const smoke=tints.smoke||['#2e2a36','#46404f','#625b6b','#817a8a','#a39caa'];
    const {doc,particles,surface,stack,add}=build(E,'Bullet Tracer · Smoke and heat',200,40,184,18,18,[...C.slice(1,8),'#ffffff'],
      {tracerSeed:[4],traceLength:[120],traceSpeed:[520]});
    const inks=colors=>Object.fromEntries(colors.map((c,i)=>['c'+i,c]));
    const spawn=(label,seed,mode,count,life,variation)=>add('particle_emit',label,[],{origin:'Top left',x:184,y:18,mode,count,life,variation},null,{seed});
    const bind={size:'traceLength'},knobs={size:120};
    const src=spawn('Plume births','tracerSeed+7','Beat',18,500,200);
    const puffs=add('particle_rule','Rising puffs',[src],knobs,`
dx = -size*(.45+.35*r0)-age*90
dy = .5+sin(age*6+r1*tau)*age*3-age*age*8
scale = 1.2+age*4
visible = dx>=-176
alpha = .55*(1-progress)*min(1,age*8)*smooth(-182,-152,dx)
brightness = .95-progress*.4`,bind);
    const vapor=add('particle_volume','Merge smoke and light crowns',[puffs],{...inks(smoke),density:120,opacity:60,radius:10,steps:5});
    const heat=`
ph = tau*stepTime/(frames/fps)
u0 = d/size
pos = d*.12-stepTime*40
i = floor(pos)
f = fract(pos)
h0 = mix(rand(i,seed),rand(i+1,seed),f*f*(3-2*f))*2-1
temp = 1-pow(max(0,u0),.8)+h0*.12+.08*sin(d*.35-ph*9)
level = .5+sin(d*.09+ph*2)*u0*.8`;
    const flame=surface('Banded heat field',knobs,compiled['bullet-tracer'],{...bind,seed:'tracerSeed'});
    const points=spawn('Half-pixel samples','tracerSeed','Array',288,1,0);
    const cooled=add('particle_rule','Cooling and sputter',[points],knobs,`d = size*.32+id*.5${heat}
dx = -d
dy = level
visible = d<=size && (u0<=.55 || hash3(floor(d/3),floor(stepTime*30+.000001),seed)>=(u0-.55)*1.6)
index = if(temp>.55,5,if(temp>.42,4,if(temp>.3,3,if(temp>.18,2,if(temp>.08,1,0)))))
alpha = if(u0<.85,1,(1-u0)/.15)`,bind);
    const dashes=add('particle_ink','Burning dashes',[cooled],inks(C.slice(1,7)));
    doc.nodes[dashes-1].screenDither=true;
    const streak=particles('Trace lights',{count:2},'tracerSeed',knobs,`
dx = -2
dy = 1
endX = 2-size*if(id,.2,.45)
index = id
glow = if(id,.3,.35)
scale = if(id,.5,1)`,bind,{shape:'Light segment',radiusLight:6,c0:C[4],c1:C[7]});
    const seeds=spawn('Spark births','tracerSeed+2','Beat',16,100,180);
    const flight=add('particle_rule','Drag, fall and drift',[seeds],{...knobs,amount:520},`
air = amount*.35
decay = pow(2.718281828459045,-3*age)
travel = (1-decay)/3
sx = -(10+70*r2)
sy = -60+110*r3
fall = 260/3
dx = -(4+(size*.5-4)*r0)+sx*travel-air*age
dy = .5+(-.5+1.5*r1)+fall*age+(sy-fall)*travel
speedX = sx*decay-air
speedY = fall+(sy-fall)*decay
visible = dx>-174
index = if(progress<.4,0,if(progress<.7,1,2))
glow = .45*(1-progress)`,{...bind,amount:'traceSpeed'});
    const tones={c0:C[7],c1:C[6],c2:C[4],c3:C[3]};
    const halo=add('particle_paint','Spark halos',[flight],{...tones,shape:'Light',radiusLight:3,intensity:100});
    const taps=add('particle_repeat','Two-tone samples',[flight],{repeats:2});
    const lines=add('particle_rule','Split velocity streaks',[taps],{size:6,rate:12},sparkSegments);
    const sparks=add('particle_paint','Sparks',[lines],{...tones,shape:'Line'});
    const tip=add('pixel_stamp','Hot slug',[],{origin:'Top left',x:183,y:17,...inks([C[5],C[6],C[7],'#ffffff'])},`
..0112..
.1233332
13333333
.1233332
..0112..`);
    const lamps=particles('Head glow',{count:2},'tracerSeed',{},`
dx = 2+id
dy = 1
index = id
scale = if(id,1,3)
glow = if(id,.55,.5)`,null,{shape:'Light',radiusLight:8,c0:C[4],c1:'#ffffff'});
    doc.output=stack('Burning tracer',vapor,flame,dashes,streak,halo,sparks,tip,lamps);
    return doc;
  }
  function sun(E,palette){
    const C=palette||['#3b1d2a','#7a3a2c','#c4652e','#f0a040','#ffd25e','#fff0a0','#fffbe0','#ffffff'];
    const {doc,surface,particles,stack,add}=build(E,'Sunburst · Breathing rays',128,128,64,64,120,[...C.slice(0,7),'#ffffff'],
      {sunSeed:[3],sunRays:[8],sunInner:[9],sunLong:[36],sunShort:[21]});
    const origin={origin:'Top left',x:64,y:64};
    const rays=add('particle_emit','Alternating rays',[],{...origin,mode:'Array',count:16},null,{count:'sunRays*2',seed:'sunSeed'});
    const clock=`t = stepTime/(frames/fps)
rotation = t*(2*tau/count)`;
    const pulse=particles('Solar glow',{},'sunSeed',{},`
scale = 2
glow = .3+.06*sin(stepTime/(frames/fps)*tau*2)
index = 0`,null,{shape:'Light',radiusLight:31,c0:C[4]});
    const weave=add('particle_repeat','Thread samples',[rays],{repeats:21});
    const thread=add('particle_rule','Threads between rays',[weave],{size:9},`${clock}
a = rotation+(id+.5)*tau/count
span = 14+6*sin(a*3+t*tau)
sx = floor(cos(a)*(size+1))
sy = floor(sin(a)*(size+1))
vx0 = floor(cos(a)*(size+span))-sx
vy0 = floor(sin(a)*(size+span))-sy
len = max(1,max(abs(vx0),abs(vy0)))
u0 = copy/len
dx = sx+sign(vx0)*round(abs(vx0)*u0)
dy = sy+sign(vy0)*round(abs(vy0)*u0)
index = u0>=.3
alpha = .7-u0*.8`,{size:'sunInner'});
    const silk=add('particle_ink','Fine threads',[thread],{c0:C[6],c1:C[5]});
    doc.nodes[silk-1].screenDither=true;
    const geometry=`${clock}
a = rotation+id*tau/count
breathe = .86+.14*sin(a*3-t*tau*2)
reach = if(id%2,width,amount)*breathe`;
    const dimensions={size:9,width:21,amount:36},bind={size:'sunInner',width:'sunShort',amount:'sunLong'};
    const rule=(label,text)=>add('particle_rule',label,[rays],dimensions,geometry+'\n'+text,bind);
    const lengths=rule('Rotation and breathing',`bearing = a
velocity = reach
scale = if(id%2,.65,1)`);
    const fan=add('particle_taper','Golden spines',[lengths],{inner:9,c0:'#ffffff',c1:C[6],c2:C[5],c3:C[4],c4:C[3]},null,{inner:'sunInner'});
    doc.nodes[fan-1].screenDither=true;
    const beams=rule('Light endpoints',`dx = cos(a)*size
dy = sin(a)*size
endX = cos(a)*(size+reach*.8)-dx
endY = sin(a)*(size+reach*.8)-dy
index = 0`);
    const lights=add('particle_paint','Light along spines',[beams],{shape:'Light segment',radiusLight:5,intensity:16,c0:C[5]});
    const travel=`g = fract(t*2+a*3/tau)
d = size+g*reach
dx = cos(a)*d
dy = sin(a)*d
visible = id%2==0 && g<.9
glow = .45*(1-g)
index = 0`;
    const moving=rule('Travel along long rays',travel);
    const gleam=add('particle_paint','Moving light',[moving],{shape:'Light',c0:C[6],intensity:100,radiusLight:5});
    const pixel=add('particle_rule','Snap in local space',[moving],{},'dx = floor(x)-x\ndy = floor(y)-y');
    const points=add('particle_paint','Moving highlights',[pixel],{shape:'Pixel',c0:'#ffffff'});
    const ends=rule('Wink at ray tips',`g = fract(t*2+a*3/tau)
dx = cos(a)*(size+reach)
dy = sin(a)*(size+reach)
visible = id%2==0 && g>=.9
scale = 1+3*sin((g-.9)/.1*pi)
index = 0`);
    const tips=add('particle_paint','Tip stars',[ends],{shape:'Star',radius:1,c0:'#ffffff',c1:C[6],intensity:50});
    const core=surface('Five-fold corona',{size:75,width:45},compiled.sunburst);
    const halo=add('radial_light','White core',[],{...origin,align:'Corner',radius:16,color:'#ffffff',intensity:28});
    const stars=particles('Orbit twinkles',{mode:'Cycle',count:10,life:350,variation:350},'sunSeed',{},`
a = r0*tau
d = 16+28*r1
k = sin(progress*pi)
dx = cos(a)*d
dy = sin(a)*d
index = 0
scale = 1+2.4*k*(.5+.5*r2)
glow = .4*k`,null,{shape:'Star',c0:'#ffffff',c1:C[5]});
    doc.output=stack('Corona',pulse,silk,fan,lights,gleam,points,tips,core,halo,stars);
    return doc;
  }
  // Key profile, bow highlights and spark motion follow the MIT pickup
  // recipe. See pixelfx/NOTICE.md for the Sprite Fusion credits.
  function keyGlint(E,part,palette){
    const C=palette||['#0e1018','#222838','#3c4660','#5e6d8e','#8c9cbc','#bccae2','#e6eeff','#ffffff'];
    const {doc,surface,add,particles,stack}=build(E,'Key Glint · Rocking silver',72,60,36,54,60,C,
      {keySeed:[7],hoverPx:[19],bobTenths:[16],rockPct:[11],tiltPct:[42]});
    const knobs={amount:19,width:16,size:11,rate:42};
    const bind={amount:'hoverPx',width:'bobTenths',size:'rockPct',rate:'tiltPct'};
    const pose=`
period = frames/fps
t = stepTime/period
cy = -amount-width/10*sin(t*tau)
a = rate/100+size/100*sin(t*tau+.9)
ca = cos(a)
sa = sin(a)
q = (t-.18)/(.5-.18)
band = if(q>0 && q<1,-5+24.5*(-(cos(pi*q)-1)/2),-100)
at = (t-.5+.02)*period`;
    let back;
    if(part!=='front'){
      back=surface('Rocking shadow',{...knobs,c0:'#0b0814'},`${pose}
u0 = abs(x)/10
shade = (.8-(-cy-amount+1.6)*.06)*(1-u0*u0)
row = if(y==.5,1.1,if(y==1.5 && u0<.6,.6,0))
index = 0
alpha = u0<=1 && shade*row>bayer(screenX,py)`,bind);
      if(part==='back'){doc.output=back;return doc;}
    }
    const paint=(label,count,formula,params)=>particles(label,{count},'keySeed',knobs,pose+formula,bind,params);
    const body=surface('Bow, collar, shaft and bit',{...knobs,c1:'#ffffff'},`${pose}
along = x*ca+(y-cy)*sa+8
cross = -x*sa+(y-cy)*ca
r = hypot(along,cross)
bow = r<=4.6 && r>=2.1
collar = along>=4.3 && along<=6 && abs(cross)<=1.9
shaft = along>=6 && along<=17.5 && abs(cross)<=1
bit = along>=12.6 && along<=17.2 && cross>1 && cross<=4.6 && (along<=14.3 || along>=15.4 || cross<=2.7)
side = if(r>3.4,1,-1)
wx = along/r*side
wy = cross/r*side
rim = -((wx*ca-wy*sa)*(-.6)+(wx*sa+wy*ca)*(-.8))
flat = if(cross<-.35,.8,if(bit,if(cross>3.6,-.5,.1),if(cross>.35,-.6,.2)))
ny = if(bow,rim,flat)
tone = if(ny>.55,6,if(ny>.15,4,if(ny>-.3,3,2)))+(collar && bow==0)
g = abs(along+cross*.45-band)
index = if(g<.8,1,if(g<2,min(7,tone+2),tone))
alpha = bow || collar || shaft || bit`,bind);
    const edge=add('outline','Silver outline',[body],{position:'Outside · diamond',color:C[0]});
    const aura=paint('Cool light',1,`
dy = cy
index = 0`,{shape:'Light',radiusLight:24,c0:C[4],intensity:30});
    const line=paint('Light along shaft',1,`
dx = -8*ca
dy = cy-8*sa
endX = 9.5*ca-dx
endY = cy+9.5*sa-dy
index = 0`,{shape:'Light segment',radiusLight:7,c0:C[5],intensity:16});
    const stars=paint('Idle twinkles',4,`
elapsed = ((stepTime-(id+.6)/4*period)%period+period)%period
angle = hash3(id,seed,8)*tau
d = 9+hash3(id,seed,9)*6
k = sin(elapsed/.4*pi)
visible = elapsed<=.4
dx = floor(cos(angle)*d)
dy = floor(cy+sin(angle)*d*.8-elapsed*6)
index = id%2
scale = round(1.8*k)
glow = .35*k`,{shape:'Glint',c0:'#ffffff',c1:C[6]});
    const glimmer=paint('Traveling light',1,`
d = clamp(band,0,17.5)-8
visible = band> -6
dx = d*ca
dy = cy+d*sa
index = 0
glow = .45*sin(q*pi)`,{shape:'Light',radiusLight:10,c0:C[6]});
    const star=paint('Tip flare',1,`
visible = at>0 && at<.3
dx = floor(9.5*ca)
dy = floor(cy+9.5*sa)
scale = 4.5*(1-at/.3)
index = 0
glow = .6*(1-at/.3)`,{shape:'Glint',c0:C[6]});
    const src=add('particle_emit','Delayed spark births',[],{origin:'Top left',x:36,y:54,count:9,mode:'Array'},null,{seed:'keySeed'});
    const paths=add('particle_rule','Fall and drag',[src],knobs,`${pose}
duration = .32+hash3(id,seed,4)*.3
elapsed = at-hash3(id,seed,5)*.05
sp = 25+hash3(id,seed,1)*45
angle = a+(hash3(id,seed,2)-.5)*2.2
sx = cos(angle)*sp
sy = sin(angle)*sp-25
fall = 380/2.5
decay = pow(2.718281828459045,-2.5*elapsed)
travel = (1-decay)/2.5
dx = 9.5*ca+sx*travel
dy = cy+9.5*sa+fall*elapsed+(sy-fall)*travel
speedX = sx*decay
speedY = fall+(sy-fall)*decay
visible = elapsed>=0 && elapsed<=duration && dy<=-.5
k = 1-elapsed/duration
alpha = k*1.6
glow = .4*k
index = 0`,bind);
    const light=add('particle_paint','Sparks light',[paths],{shape:'Light',radiusLight:3,c0:C[5],intensity:100});
    const repeat=add('particle_repeat','Trail samples',[paths],{repeats:5});
    const streak=add('particle_rule','White tipped streaks',[repeat],{size:4,rate:30},`
s = hypot(vx,vy)
len = min(size,1+s*rate/1000)
sx = floor(x-vx/s*len)
sy = floor(y-vy/s*len)
ax = floor(x)-sx
ay = floor(y)-sy
n = max(abs(ax),abs(ay))
u0 = copy/max(1,n)
visible = copy<=n
dx = sx+sign(ax)*round(abs(ax)*u0)-x
dy = sy+sign(ay)*round(abs(ay)*u0)-y
index = u0>.6`);
    const sparks=add('particle_ink','Silver spray',[streak],{c0:C[5],c1:'#ffffff'});
    doc.nodes[sparks-1].screenDither=true;
    const front=stack('Polished key',aura,line,edge,stars,glimmer,star,light,sparks);
    doc.output=back?stack('Key above floor',back,front):front;
    return doc;
  }
  function eclipse(E,part,palette,tints){
    const C=palette||['#06040b','#150c26','#2a1150','#461a84','#6f2cc0','#9d5cec','#cfa6ff','#f6eaff'];
    const Q=tints.pearl||['#5a4f8a','#a99be0','#e6defa','#fffaf2'];
    const {doc,surface,particles,stack,add}=build(E,'Eclipse · Pearl corona',160,144,80,72,120,C,
      {moonSeed:[3],moonPx:[19],beadAngle:[-72],streamCount:[30]});
    const knobs={size:19,rate:-72},bind={size:'moonPx',rate:'beadAngle'};
    const wave=`
period = frames/fps
turn = tau*stepTime/period
pulse = 1+.08*sin(turn)`;
    const bead=`${wave}
k = .75+.25*sin(tau*2*stepTime/period+1)
bx = cos(rate/100)*(size+.4)
by = sin(rate/100)*(size+.4)`;
    const origin={origin:'Top left',x:80,y:72};
    const polar=(label,src,colors,params,expr)=>{
      const node=add('particle_polar',label,[src],{...params,c0:colors[0],c1:colors[1],c2:colors[2]},null,expr);
      doc.nodes[node-1].screenDither=true;
      return node;
    };
    let back;
    if(part!=='front'){
      const sky=add('particle_emit','Sky points',[],{...origin,mode:'Cycle',count:26,life:1200,variation:1400},null,{seed:'moonSeed'});
      const copies=add('particle_repeat','Center and two wings',[sky],{repeats:3});
      const twinkle=add('particle_rule','Per-star twinkle',[copies],knobs,`
sx = -78+156*r0
sy = -70+140*r1
k = sin(pi*age/life)
visible = hypot(sx,sy)>=size+22 && (copy==0 || (k>.85 && r2<.4))
dx = floor(sx)+if(copy==0,0,if(copy==1,-1,1))
dy = floor(sy)
index = if(copy,2,k<=.7)
alpha = if(copy,.8,k*1.2)`,bind);
      const stars=add('particle_ink','Stars',[twinkle],{c0:'#ffffff',c1:Q[1],c2:Q[0]});
      doc.nodes[stars-1].screenDither=true;
      const bloom=particles('Pearl bloom',{count:2},'moonSeed',knobs,`${wave}
scale = if(id,46,72)*pulse/16
index = id
glow = if(id,.34,.38)`,bind,{shape:'Light',radiusLight:16,c0:C[4],c1:Q[1]});
      const rays=add('particle_emit','Equatorial streams',[],{...origin,mode:'Array',count:30},null,{count:'streamCount',seed:'moonSeed'});
      const orient=add('particle_rule','Length, curl and breathing',[rays],knobs,`${wave}
a = if(id%2,0,pi)+(rand(id,1)-.5)*if(rand(id,2)<.7,1.3,3.1)
len = (10+rand(id,3)*28)*(.45+.75*abs(cos(a)))
bearing = a
velocity = len*(1+.18*sin(tau*(1+id%3)*stepTime/period+rand(id,5)*tau))
turnRate = (rand(id,4)-.5)*.00018
index = 0
endX = velocity*.6-4`,bind);
      const streams=polar('Curved pearl streamers',orient,[Q[2],Q[1],C[5]],{start:4,inner:20},{inner:'moonPx+1'});
      const endpoints=add('particle_rule','Light along roots',[orient],knobs,`
a = if(id%2,0,pi)+(rand(id,1)-.5)*if(rand(id,2)<.7,1.3,3.1)
len = (10+rand(id,3)*28)*(.45+.75*abs(cos(a)))
reach = len*(1+.18*sin(tau*(1+id%3)*stepTime/(frames/fps)+rand(id,5)*tau))
dx = cos(a)*(size+4)
dy = sin(a)*(size+4)
endX = cos(a)*(size+reach*.6)-dx
endY = sin(a)*(size+reach*.6)-dy`,bind);
      const lights=add('particle_paint','Streamer lights',[endpoints],{shape:'Light segment',radiusLight:3,c0:Q[1],intensity:12});
      back=stack('Sky',stars,bloom,streams,lights);
      if(part==='back'){doc.output=back;return doc;}
    }
    const collar=surface('Streaked inner corona',{...knobs,c0:Q[3],c1:Q[2],c2:Q[1]},`${wave}
r = sqrt(x*x+y*y)
a = atan2(y,x)
e = (r-size)/(9*pulse)
streak = .55+.3*cos(a*23+sin(a*5)*2)+.15*cos(a*41-turn)
power = pow(max(0,1-e),2.2)*streak*(.75+.4*abs(cos(a)))
edge = r<size+.9
inside = r>=size-.5 && r<=size+9*pulse
index = if(edge,0,if(power>.72,1,if(power>.42,2,if(power>.22,5,4))))
alpha = inside && (edge || power>=.1)
emitIndex = index
emitPower = if(inside && edge==0 && power>.45 && (floor(x)+floor(y))%2==0,.2*power,0)`,bind);
    const moon=surface('Moon and earthshine',knobs,`
r = sqrt(x*x+y*y)
index = r>size-2.2 && x< -size*.45
alpha = r<size-.5`,bind);
    const src=add('particle_emit','Bead rays',[],{...origin,mode:'Array',count:8},null,{seed:'moonSeed'});
    const flare=add('particle_rule','Flare angles and lengths',[src],knobs,`${bead}
dx = bx
dy = by
bearing = id*pi/4+.12
velocity = if(id%2,7,22)*k*if(id==1 || id==5,1.6,1)`,bind);
    const spikes=polar('Diamond rays',flare,['#ffffff',Q[2],Q[1]],{start:1,near:35,far:70,fadeAt:50,tip:220,stop:185},{stop:'moonPx*10-5'});
    const gem=particles('Diamond bead',{count:3},'moonSeed',knobs,`${bead}
dx = bx
dy = by
scale = if(id==0,3*k,if(id==1,2.2*k,1.4))
index = id`,bind,{shape:'Disc',intensity:0,c0:Q[2],c1:Q[3],c2:'#ffffff'});
    const sparkle=particles('Bead radiance',{count:2},'moonSeed',knobs,`${bead}
dx = bx
dy = by
scale = if(id,14,46*k)/16
index = id
glow = if(id,.8,.8*k)`,bind,{shape:'Light',radiusLight:16,c0:Q[2],c1:'#ffffff'});
    const halo=surface('Outer ring',{...knobs,c0:Q[2]},`${wave}
r = sqrt(x*x+y*y)
f = 1-(r-(size-.5))/16.5
index = 0
alpha = 0
emitIndex = 0
emitPower = if(r>=size-.5 && r<size+16,f*f*(.35*pulse),0)`,bind);
    const disk=surface('Lunar occlusion',knobs,`index = 0
alpha = x*x+y*y<(size-.6)*(size-.6)`,bind);
    const front=stack('Sun and moon',collar,moon,spikes,gem,sparkle,halo);
    doc.output=add('light_mask','Darken lunar face',[back?stack('Full eclipse',back,front):front,disk]);
    return doc;
  }
  // Rocking pickup and white-hearted glints adapted from Patch and
  // Sprite Fusion (MIT, pixelfx/NOTICE.md).
  function powerStar(E,part,palette){
    const C=palette||['#2a1604','#5e3208','#a05c0c','#e09414','#ffc626','#ffe866','#fff8c4','#ffffff'];
    const {doc,surface,particles,stack,add}=build(E,'Power Star · Twin beats',88,84,44,76,48,C,
      {starSeed:[9],hoverPx:[25],bobTenths:[15],rockPct:[22],swellPct:[13]});
    const knobs={amount:25,width:15,rate:22,size:13};
    const bind={amount:'hoverPx',width:'bobTenths',rate:'rockPct',size:'swellPct'};
    const pose=`
period = frames/fps
t = stepTime/period
cy = -amount-width/10*sin(t*tau*2)
beat1 = ((t-.25)%1+1)%1
beat2 = ((t-.75)%1+1)%1
swell(b) = if(1-b*2.5>0,pow(2.718281828459045,-b*14),0)
sw = swell(beat1)+swell(beat2)
spin = t*(tau/10*2)
rot = rate/100*sin(t*tau)
sc = 1+size/100*sw`;
    const paint=(label,count,formula,p)=>particles(label,{count},'starSeed',knobs,pose+formula,bind,p);
    let back;
    if(part!=='front'){
      const shadow=surface('Pulse shadow',{...knobs,c0:'#0b0814'},`${pose}
u0 = abs(x)/(9+2*sw)
row = if(y==.5,1.1,if(y==1.5 && u0<.6,.6,0))
index = 0
alpha = u0<=1 && .7*(1-u0*u0)*row>bayer(screenX,py)`,bind);
      const rays=short=>surface(short?'Short rays':'Long rays',knobs,`${pose}
i = round((atan2(y-cy,x)-spin)*5/tau-${short?'.5':'0'})
a = spin+(((i%5)+5)%5*2+${short?1:0})*tau/10
len = ${short?22:34}*(1+.18*sw)
d = x*cos(a)+(y-cy)*sin(a)
q = abs(x*sin(a)-(y-cy)*cos(a))
hw = .5+d*${short?'.06':'.09'}
index = 0
alpha = 0
emitIndex = if(q<hw*.5,6,5)
emitPower = if(d>=8 && d<=len && q<=hw+1.5,(.32+.22*sw)*if(q<hw,1,1-(q-hw)/1.5)*pow(max(0,1-d/len),1.2)*min(1,(d-8)/4),0)`,bind);
      const seed=add('particle_emit','Long ray spokes',[],{origin:'Top left',x:44,y:76,mode:'Array',count:5},null,{seed:'starSeed'});
      const repeat=add('particle_repeat','Fine line samples',[seed],{repeats:24});
      const traces=add('particle_rule','Clip each line to the floor',[repeat],knobs,`${pose}
a = spin+id*2*tau/10
ca = cos(a)
sa = sin(a)
reach = min(34*(1+.18*sw)*.88,if(sa>.05,(-2-cy)/sa,100))
sx = floor(ca*14.5)
sy = floor(cy+sa*14.5)
ax = floor(ca*reach)-sx
ay = floor(cy+sa*reach)-sy
n = max(abs(ax),abs(ay))
u0 = copy/max(1,n)
visible = reach>14.5 && copy<=n
dx = sx+sign(ax)*round(abs(ax)*u0)
dy = sy+sign(ay)*round(abs(ay)*u0)
index = u0>=.35
alpha = if(u0<.5,1,1.6-u0*1.4)*(.75+.35*sw)`,bind);
      const lines=add('particle_ink','Dithered center lines',[traces],{c0:C[6],c1:C[5]});
      doc.nodes[lines-1].screenDither=true;
      back=stack('Rays and floor',shadow,rays(true),rays(false),lines);
      if(part==='back'){doc.output=back;return doc;}
    }
    const ring=surface('Pulsing ring',knobs,`${pose}
delta = abs(hypot(x,y-cy)-(11.5*sc+3))/13
index = 0
alpha = 0
emitIndex = 4
emitPower = pow(max(0,1-delta),2)*(.32+.25*sw)`,bind);
    const glow=paint('Heart glow',1,`
dy = cy
index = 0
glow = .12+.2*sw`,{shape:'Light',radiusLight:6,c0:C[6]});
    const bevel=surface('Star facets and ridges',{...knobs,c7:'#ffffff'},`${pose}
dx = x/sc
dy = (y-cy)/sc
r = hypot(dx,dy)
a = ((atan2(dy,dx)-rot+pi/2)%tau+tau)%tau
k = floor(a/(pi/5))
half = k%2
tip = (floor(k/2)+half)*(tau/5)
ta = tip-pi/2+rot
ia = ta+if(half,-1,1)*(pi/5)
tx = cos(ta)*11.5
ty = sin(ta)*11.5
ex = cos(ia)*5.2-tx
ey = sin(ia)*5.2-ty
side = (dx-tx)*ey-(dy-ty)*ex
center = -tx*ey+ty*ex
light = atan2(-.8,-.6)
slope = cos(ta+if(half,-1,1)*(pi/2)-light)
ridge = abs(sin(atan2(dy,dx)-ta))*r<.6
facing = cos(ta-light)
line = if(facing>.3,7,if(facing>-.4,6,5))
tone = if(slope>.6,6,if(slope>.15,5,if(slope>-.35,4,if(slope>-.75,3,2))))
index = if(r<1.2,7,if(ridge,line,tone))
alpha = r<=12 && side*center>=0`,bind);
    const edge=add('outline','Star outline',[bevel],{color:'#1a0e04',position:'Outside · diamond'});
    const sparks=paint('Spinning sparks',10,`
i = id%5
elapsed = if(id<5,beat1,beat2)*period
a = rot+i*tau/5-pi/2
sp = 70+hash3(i,if(id<5,2.5,7.5),3)*30
sx = cos(a)*sp-sin(a)*35
sy = sin(a)*sp+cos(a)*35
travel = (1-pow(2.718281828459045,-4*elapsed))/4
k = 1-elapsed/.45
visible = elapsed<=.45
dx = floor(cos(a)*11.5*sc+sx*travel)
dy = floor(cy+sin(a)*11.5*sc+15*elapsed+(sy-15)*travel)
scale = round(2*k)
index = k<=.5
glow = .45*k`,{shape:'Glint',c0:'#ffffff',c1:C[6]});
    const dust=paint('Flickering specks',18,`
f = floor(t*24)
a = hash3(id,1,seed)*tau
d = 13+hash3(id,2,seed)*20
sy = cy+sin(a)*d*.85
visible = hash3(f+id*3,id,seed)<=.32 && sy< -2
dx = floor(cos(a)*d)
dy = floor(sy)
index = hash3(f,id,5)>=.5`,{intensity:0,c0:'#ffffff',c1:C[6]});
    const glints=paint('Sequential glints',4,`
elapsed = ((stepTime-(id+.3)/4*period)%period+period)%period
a = hash3(id,7,seed)*tau
d = 15+hash3(id,8,seed)*12
k = sin(elapsed/.3*pi)
visible = elapsed<=.3
dx = floor(cos(a)*d)
dy = floor(cy+sin(a)*d*.85)
scale = round(2.5*k)
index = id%2
glow = .4*k`,{shape:'Glint',c0:'#ffffff',c1:C[6]});
    const top=paint('Top glint',1,`
g = ((t+.1)%.5)/.5
visible = g<.14
dx = floor(-2+rot*4)
dy = floor(cy-6)
scale = 3*sin(g/.14*pi)
index = 0
glow = .5`,{shape:'Glint',c0:'#ffffff'});
    const front=stack('Faceted star',ring,glow,edge,sparks,dust,glints,top);
    doc.output=back?stack('Star and rays',back,front):front;
    return doc;
  }
  const mixInk=(a,b,t)=>'#'+[1,3,5].map(i=>{
    const x=parseInt(a.slice(i,i+2),16),y=parseInt(b.slice(i,i+2),16);
    return Math.floor(x+(y-x)*t).toString(16).padStart(2,'0');
  }).join('');
  function potion(E,part,palette){
    const C=palette||['#1a0516','#3d0a33','#701560','#b0228f','#f53cd1','#ff86e6','#ffd2f6','#ffffff'];
    const {doc,surface,particles,stack,add}=build(E,'Potion · Sloshing brew',56,72,28,64,72,C,
      {potionSeed:[5],hoverPx:[17],bobTenths:[14],tiltPct:[13],sloshPct:[17]});
    const knobs={amount:17,width:14,rate:13,size:17};
    const bind={amount:'hoverPx',width:'bobTenths',rate:'tiltPct',size:'sloshPct'};
    const pose=`
period = frames/fps
t = stepTime/period
cy = -amount-width/10*sin(t*tau)
tilt = rate/100*sin(t*tau+.4)`;
    const waves=`
surfaceAt(pos,ph) = -.5+size/100*sin(ph*tau-.9)*pos+.45*sin(pos*.85+ph*tau*3)`;
    const origin={origin:'Top left',x:28,y:64};
    const paint=(label,count,rule,style)=>particles(label,{count},'potionSeed',knobs,pose+rule,bind,style);
    let back;
    if(part!=='front'){
      const shadow=surface('Flask shadow',{...knobs,c0:'#0b0814'},`${pose}
u0 = abs(x)/7.5
shade = (.8-(-cy-amount+1.4)*.06)*(1-u0*u0)
row = if(y==.5,1.1,if(y==1.5 && u0<.6,.6,0))
index = 0
alpha = u0<=1 && shade*row>bayer(screenX,py)
d = pow(x/18,2)+pow((y-.5)/3,2)
emitIndex = 5
emitPower = if(d<1,pow(1-sqrt(d),2)*.3,0)`,bind);
      const src=add('particle_emit','Cork vapor',[],{...origin,mode:'Cycle',count:7,life:1200,variation:600},null,{seed:'potionSeed+1'});
      const repeat=add('particle_repeat','Wisp history',[src],{repeats:9});
      const path=add('particle_rule','Curl and dissipate',[repeat],knobs,`${pose}
a = age-copy*.04
k = (1-a/life)*min(1,a/.15)*(1-copy/9)
visible = a>=0
dx = -1+2*r4+sin(a*(3+1.5*r1)+r2*tau)*(.8+a*3.2)*if(r0<.5,-1,1)
dy = cy-17-a*(11+5*r3)
index = if(copy==0,0,if(copy<3,1,2))
alpha = k*1.4
glow = if(copy==0,.3*k,0)`,bind);
      const trail=add('particle_paint','Vapor and glow',[path],{shape:'Pixel',c0:'#ffffff',c1:C[6],c2:C[5],intensity:100,radiusLight:4,lightColor:C[5]});
      doc.nodes[trail-1].screenDither=true;
      back=stack('Vapor and floor',shadow,trail);
      if(part==='back'){doc.output=back;return doc;}
    }
    const glass='#2a2236',white='#ffffff';
    const frame=`${pose}
wy = y-cy
fx = x*cos(tilt)+wy*sin(tilt)
fy = -x*sin(tilt)+wy*cos(tilt)`;
    const bulb=`${frame}${waves}
d = hypot(fx,fy)
neck = fy>=-11 && fy< -5 && abs(fx)<=2.6
wall = if(neck,abs(fx)>1.5,d>6)
depth = wy-surfaceAt(x,t)`;
    const cork=surface('Stopper and lip',{...knobs,c0:'#4e2c16',c1:'#7a4a26',c2:'#a8703a',c3:'#d09a5a',
      c4:mixInk(white,C[6],.4),c5:mixInk(glass,C[5],.45)},`${frame}
stopper = fy< -12.5 && fy>=-16 && abs(fx)<=2.2
lip = fy>=-12.5 && fy< -11 && abs(fx)<=3.4
index = if(lip,if(fx<0,4,5),if(fy< -15,3,if(fx<-.6,2,if(fx>1,0,1))))
alpha = stopper || lip`,bind);
    const shell=surface('Reflective glass',{...knobs,c0:glass,c1:mixInk(glass,C[6],.55),c2:mixInk(glass,C[5],.3),
      c4:mixInk(white,C[6],.3),c5:mixInk(glass,C[6],.5),c6:mixInk(glass,C[5],.28)},`${bulb}
lit = (-fx*.75-fy*.66)/max(1,d)
shade = if(lit>.82,4,if(lit>.3,5,if(depth>0,3,6)))
index = if(wall,if(neck,if(fx<0,1,2),shade),0)
alpha = d<=7 || neck`,bind);
    const brew=surface('Level and meniscus',{...knobs,c7:white},`${bulb}
core = 1-hypot(x*.85,wy-1.8)/7
tone = if(core>.62,5,if(core>.38,4,if(core>.18,3,2)))
k = tone+(depth<1.9 && tone<5)-(x>1.5 && wy>2)
index = if(depth<.9,if(x< -1.5 && x> -4.5,7,6),clamp(k,2,6))
alpha = d<=7 && wall==0 && neck==0 && depth>0`,bind);
    const flask=add('outline','Bottle outline',[stack('Fill flask',shell,brew,cork)],{position:'Outside · diamond',color:'#120d1a'});
    const highlight=paint('Reflected arc and pinpoint',24,`
a = 3.45+id*.04
dx = if(id==23,round(2*cos(tilt)+3*sin(tilt)),floor(cos(a+tilt)*4.8))
dy = if(id==23,round(cy-3),floor(cy+sin(a+tilt)*4.8))
index = id!=23 && (a<=3.7 || a>=4.1)`,{c0:white,c1:mixInk(white,C[6],.5),intensity:0});
    const src=add('particle_emit','Bubble births',[],{...origin,mode:'Cycle',count:10,life:700,variation:600},null,{seed:'potionSeed'});
    const rise=`${pose}${waves}
bx0 = -4+8*r0+sin(age*(5+4*r3)+r4*tau)*.7
by0 = cy+5.5-(7+6*r2)*age
top = cy+surfaceAt(bx0,(stepTime+age)/period)
live = by0>top+.8
inside = hypot(bx0,by0-cy)<=5.5
radius = (.6+1.1*r1)*(.7+.5*progress)`;
    const lit=add('particle_rule','Submerged bubbles',[src],knobs,`${rise}
visible = live && inside
dx = bx0+.5
dy = by0
glow = .15
index = 0`,bind);
    const lights=add('particle_paint','Underwater glow',[lit],{shape:'Light',radiusLight:3,c0:C[6],intensity:100});
    const repeat=add('particle_repeat','Bubble pixels',[src],{repeats:8});
    const fizz=add('particle_rule','Bubble size and pop arcs',[repeat],knobs,`${rise}
small = radius<.95
k = clamp((top+.8-by0)/3,0,1)
a = pi+copy*.6
bx = if(copy==1 || copy==3,1,if(copy==4,-1,0))
by = if(copy==2 || copy==3,-1,if(copy==5,1,0))
arcX = if(copy<6,cos(a)*(1+k*2),if(copy==6,-1,1.5))
arcY = if(copy<6,-.5+sin(a)*(1+k*2)*.5,if(copy==6,-1.5-k*3,-2-k*4))
visible = if(live,inside && copy<if(small,1,if(radius>1.4,6,4)),k<1)
dx = bx0+if(live,bx,arcX)
dy = if(live,by0+by,top+arcY)
bubble = if(small,0,if(copy==0,1,if(copy==2,2,if(copy==4,3,if(copy==5,4,0)))))
index = if(live,bubble,if(copy<6,if(k<.5,2,0),if(copy==6,0,2)))
alpha = if(live,1,if(copy<6,1.2-k,1-k))`,bind);
    const bubbles=add('particle_ink','Bubbles and flecks',[fizz],{c0:C[6],c1:C[3],c2:white,c3:C[5],c4:C[4]});
    doc.nodes[bubbles-1].screenDither=true;
    const glow=paint('Light through the flask',2,`
dy = cy+if(id,2,1.5)
scale = if(id,10,26)/16
index = id
glow = if(id,.38+.08*sin(t*tau*2),.22)`,{shape:'Light',radiusLight:16,c0:C[4],c1:C[5]});
    const glint=paint('Glass glint',1,`
g = ((t+.2)%.5)/.5
visible = g<.16
dx = -4
dy = floor(cy-4)
scale = 2.6*sin(g/.16*pi)
index = 0
glow = .4`,{shape:'Glint',c0:white});
    const front=stack('Bubbling flask',flask,highlight,lights,bubbles,glow,glint);
    doc.output=back?stack('Potion',back,front):front;
    return doc;
  }
  // Crystal geometry and orbiting slivers adapted from Patch and Sprite
  // Fusion (MIT, pixelfx/NOTICE.md). All planes and paths live in the nodes.
  function shard(E,part,palette){
    const C=palette||['#1a0a04','#3e1606','#702a08','#a8480c','#e07818','#ffa838','#ffd890','#ffffff'];
    const {doc,surface,particles,stack,add}=build(E,'Crystal Shard · Rising fracture',64,76,32,68,96,C,
      {shardSeed:[8],hoverPx:[27],bobTenths:[18],rockPct:[62],yawPct:[30]});
    const knobs={amount:27,width:18,rate:62,size:30},bind={amount:'hoverPx',width:'bobTenths',rate:'rockPct',size:'yawPct'};
    const pose=`
period = frames/fps
t = stepTime/period
cy = -amount-width/10*sin(t*tau)
turn = size/100+rate/100*sin(t*tau)
climb = (t*2)%1*1.7-.3`;
    const paint=(label,count,rule,style)=>particles(label,{count},'shardSeed',knobs,pose+rule,bind,style);
    const orbit=i=>`${pose}
a = t*tau+${i}*tau/3
s = sin(a)
near = (s+1)/2
cx = cos(a)*15
sy = cy+1+s*3.8-cos(a)*1.5`;
    function slivers(back){
      const list=[];
      for(let i=0;i<3;i++){
        const face=surface('Orbiting splinter '+(i+1),{...knobs,c7:'#ffffff'},`${orbit(i)}
rot = a*2+${i}*1.7
dx = x-round(cx)
dy = y-round(sy)
along = dx*cos(rot)+dy*sin(rot)
side = -dx*sin(rot)+dy*cos(rot)
len = 3+1.6*near
lit = -(cos(rot)*.6+sin(rot)*.8)*if(side==0,1,sign(side))
index = ${back?'if(side<0,4,3)':'if(abs(side)<.5 && along<0,7,if((side<0)==(lit>0),6,4))'}
alpha = ${back?'s<0':'s>=0'} && abs(along)/len+abs(side)/if(along>0,1.7,1.1)<=1`,bind);
        list.push(add('outline','Splinter rim',[face],{position:'Outside · diamond',color:C[back?1:0]}));
      }
      if(!back)list.push(paint('Splinter glints',3,orbit('id').slice(pose.length)+`
visible = s>.92
dx = floor(cx-1)
dy = floor(sy-1)
scale = 2.5*(s-.92)/.08
index = 0
glow = .4`,{shape:'Glint',c0:'#ffffff'}));
      list.push(paint('Light on splinters',3,orbit('id').slice(pose.length)+`
visible = ${back?'s<0':'s>=0'}
dx = cx
dy = sy
scale = (6+3*near)/4
index = 0
glow = ${back?'.18':'.32'}*(.6+.4*near)`,{shape:'Light',radiusLight:4,c0:C[5]}));
      return stack('Orbit',...list);
    }
    let back;
    if(part!=='front'){
      const shade=surface('Ground shadow and pool',{...knobs,c0:'#0b0814'},`
u0 = abs(x)/6
row = if(y==.5,1.1,if(y==1.5 && u0<.6,.6,0))
index = 0
alpha = u0<=1 && .75*(1-u0*u0)*row>bayer(screenX,py)
d = pow(x/20,2)+pow((y-.5)/3.5,2)
emitIndex = 4
emitPower = if(d<1,pow(1-sqrt(d),2)*.3,0)`,bind);
      const ring=surface('Warm ring',knobs,`${pose}
d = abs(hypot(x,y-cy)-7)/20
index = 0
alpha = 0
emitIndex = 4
emitPower = pow(max(0,1-d),2)*.22`,bind);
      back=stack('Rear orbit',shade,ring,slivers(true));
      if(part==='back'){doc.output=back;return doc;}
    }
    const planes=[],jitter=[0,8,-6,4,-9,5],radii=[1,.86,1.08,.94,.82,1.04],low=[6.5,5.5,7,6,5,6.8];
    for(let i=0;i<6;i++){
      const a=(i*60+jitter[i])*Math.PI/180,c=Math.cos(a),s=Math.sin(a),r=4.8*radii[i];
      planes.push([c,0,s,r,6],[c,r/13,s,r+6*r/13,7],[c,-r/low[i],s,r+6*r/low[i],8]);
    }
    planes.push([.7,.62,.34,.62*7.2-.7*.6,9]);
    for(const [x,y,z,d] of [[-.7,-.25,.65,4],[.75,.15,.6,3.9],[-.55,.5,.3,6.8]])planes.push([x,y,z,d*Math.hypot(x,y,z),10]);
    const rows=data=>data.map(line=>line.join(' ')).join('\n');
    const motion={origin:'Top left',x:32,y:41,bob:18,yaw:30,rock:62,tilt:18,roll:20};
    const drive={y:'68-hoverPx',bob:'bobTenths',yaw:'yawPct',rock:'rockPct'};
    const shape=add('cut_hull','Body, cap and chipped faces',[],{...motion,gain:60},rows(planes),drive);
    const body=facetColors(add,shape,C);
    const edge=add('outline','Outer rim',[body],{position:'Outside · diamond',color:C[0]});
    const cracks=[[[.5,-9,.3],[-.8,-5,.5],[.6,-1,.2],[-.4,3,.6],[1.4,6.5,.4],[2.2,8.5,.6]],
      [[.6,-1,.2],[2.4,1.5,1],[3.4,4.2,1.2]],[[-.4,3,.6],[-2,6.5,.4],[-2.6,10.5,.2],[-2.4,14.5,.1]],[[-.8,-5,.5],[-2.8,-3,.8]]];
    const paths=cracks.flatMap(path=>path.slice(1).map((p,i)=>[...path[i],...p]));
    const lines=add('path_light','Light climbing fractures',[body],{...motion,clip:'Exclude color',block:C[0],dim:C[5],mid:C[6]},rows(paths),drive);
    const core=paint('Internal pulse',1,`
dy = cy
index = 0
glow = .2*pow(2.718281828459045,-pow((climb-.45)/.45,2))`,{shape:'Light',c0:C[5],radiusLight:10});
    const tip=`
sx = 1.8*cos(.2)-8.4*sin(.2)
sy = 1.8*sin(.2)+8.4*cos(.2)
fx = sx*cos(turn)-.9*sin(turn)
fy = cy-(sy*cos(.18)-(sx*sin(turn)+.9*cos(turn))*sin(.18))
k = clamp(1-abs(climb-1.05)/.18,0,1)`;
    const flash=paint('Break flare',1,tip+`
visible = k>0
dx = floor(fx)
dy = floor(fy)
scale = 3.5*k
index = 0
glow = .55*k`,{shape:'Glint',c0:'#ffffff'});
    const lamp=paint('Break light',1,tip+`
dx = fx
dy = fy
glow = .4*k
index = 0`,{shape:'Light',c0:C[5],radiusLight:12});
    const embers=paint('Release embers',7,tip+`
span = period/2
born = (1.05+.3)/1.7*span+hash3(id,seed,1)*.12
elapsed = ((stepTime-born)%span+span)%span
duration = .6+hash3(id,seed,2)*.45
heat = 1-elapsed/duration
visible = elapsed<=duration
dx = fx+(hash3(id,seed,3)-.5)*4+sin(elapsed*5+id)*2*(elapsed/duration)
dy = fy-elapsed*(14+hash3(id,seed,4)*14)
index = if(heat>.6,0,if(heat>.3,1,2))
glow = .35*heat`,{shape:'Pixel center',radiusLight:3,c0:'#ffffff',c1:C[6],c2:C[5],lightColor:C[5]});
    const front=stack('Fractured crystal',edge,lines,core,slivers(false),flash,lamp,embers);
    doc.output=back?stack('Shard and orbit',back,front):front;
    return doc;
  }
  // Stamped equipment and layered beams based on the bundled MIT pickup.
  function loot(E,part,palette){
    const C=palette||['#140a24','#2c1250','#4b1d86','#7330c0','#a050f0','#c890ff','#ecd4ff','#ffffff'];
    const {doc,surface,particles,stack,add}=build(E,'Loot Beam · Rarity light',96,176,48,162,72,C,
      {lootSeed:[4],beamHeight:[150],floorWidth:[34],ringReach:[24]});
    const origin={origin:'Top left',x:48,y:162},white='#ffffff';
    const clock=`period = frames/fps
t = stepTime/period`;
    const beat=`${clock}
s0 = fract((t-.08)*2)*period*.5
beat = max(if(s0<.5,pow(2.718281828459045,-s0*7),0),pow(2.718281828459045,-((period*.5-s0)*30)))`;
    const glider=`
gq = (t-.22)/.42
gh = if(gq>0 && gq<1,4+(size-4)*gq*gq,-100)`;
    const height={size:150},bind={size:'beamHeight'};
    const paint=(name,count,text,params)=>particles(name,{count},'lootSeed',height,text,bind,params);
    const ringSrc=add('particle_emit','Two pulses',[],{...origin,mode:'Array',count:2},null,{seed:'lootSeed'});
    const ringPath=add('particle_rule','Wave propagation',[ringSrc],{size:24},`${clock}
k = (((t-if(id,.58,.08))%1+1)%1)*period/1.1
visible = k<1
dx = .5
scale = (3+size*(1-pow(1-k,3)))/4
velocity = max(1,3.2*(1-k))
alpha = 1.25*(1-k)
index = k<.12`,{size:'ringReach'});
    const ring=half=>{
      const out=add('particle_band',half+' floor waves',[ringPath],{half,radius:40,c0:C[2],c1:C[4],c2:C[5],c3:C[6]});
      doc.nodes[out-1].screenDither=true;
      return out;
    };
    let back;
    if(part!=='front'){
      const floor=surface('Wide floor pool',{width:34,c7:white},`
d = pow((x-.5)/width,2)+pow(y/5,2)
q = abs(floor(x))/16.5
a = 1.35-q*1.25
row = floor(y)
index = if(row==0,if(q<.3,7,if(q<.6,6,5)),if(row==1,if(q<.3,6,if(q<.55,5,4)),4))
alpha = if(row==0 && q<1,a,if(row==1 && q<.75,a*.8,if(row==2 && q<.4,a*.5,0)))>bayer(screenX,py)
emitIndex = 4
emitPower = .14*pow(max(0,1-sqrt(d)),2)`,{width:'floorWidth'});
      const pool=surface('Near floor pool',{},`
d = pow((x-.5)/30,2)+pow(y/6,2)
index = 0
alpha = 0
emitIndex = 5
emitPower = if(y>=-.5,.4*pow(max(0,1-sqrt(d)),2),0)`);
      const column=surface('Column, threads and shimmer',{...height,c7:white},`${beat}${glider}
h0 = -y
u0 = h0/size
fade = 1-smooth(.25,1,u0)
span = (4.2*(1-.45*u0)+3.2*pow(2.718281828459045,-h0/7))*(1+.2*beat)
seg = floor(h0/3+rand(floor(h0/9),5)*2)
flick = floor(t*12)
clear = u0>.66 && hash3(seg,flick,7)>1.75-u0*1.65
thread = u0>.58 && hash3(seg,flick,9)<(u0-.58)*3
climb = ((h0/30-t*3)%1+1)%1<.1
trail = gh-h0>0 && gh-h0<18 && 1-(gh-h0)/18>.3
dx = floor(x)
q = abs(dx)/span
cw = .2+.18*(1-smooth(0,.5,u0))
tone = if(q<cw,0,if(q<.47,1,if(q<.72,2,if(q<1,3,4))))
theta = h0*.09+t*tau
delta = t*tau+2
off = span*.55
hit = (abs(dx+off-sin(theta)*.9)<.5)+(abs(dx-sin(theta+delta)*.9)<.5)+(abs(dx-off-sin(theta+2*delta)*.9)<.5)
flash = hash3(floor(y),floor(t*24),3)<.05
lvl = max(0,tone-hit-flash-if(q<.72,climb+trail,0))
density = if(lvl<=2,1,(1.55-q)/.75*fade*1.2)
index = if(thread,if(u0>.85,6,7),if(lvl==0,if(u0>.8,6,7),7-lvl))
alpha = y<0 && h0<size && clear==0 && abs(dx)<=if(thread,0,ceil(span*1.6)) && density>bayer(screenX,py)`,bind);
      const lights=paint('Column lights',46,`${beat}
wide = id>=37
d = if(wide,(id-36)*16,(id+1)*4)
h0 = d-.5
u0 = h0/size
seg = floor(h0/3+rand(floor(h0/9),5)*2)
clear = u0>.66 && hash3(seg,floor(t*12),7)>1.75-u0*1.65
visible = d<=size && clear==0
dx = .5
dy = -d
fade = 1-smooth(.25,1,u0)
span = (4.2*(1-.45*u0)+3.2*pow(2.718281828459045,-h0/7))*(1+.2*beat)
scale = if(wide,34,span*2.6+6)/8
near = smooth(8,20,h0)
glow = if(wide,.2*near*(.25+.75*fade),.36*near*(.3+.7*fade)*(1+.4*beat))
index = wide`,{shape:'Light',radiusLight:8,c0:C[5],c1:C[4]});
      const rise=paint('Climbing glint',1,`${clock}${glider}
visible = gh>0
dy = floor(-gh)
scale = 3.5*(1-gq*.5)
glow = .6
index = 0`,{shape:'Glint',c0:C[6]});
      const lamp=paint('Traveling and root lights',2,`${beat}${glider}
visible = id==1 || gh>0
dx = .5
dy = if(id,-16,-gh)
scale = if(id,1,.875)
glow = if(id,.12+.25*beat,.45)
index = id`,{shape:'Light',radiusLight:16,c0:C[5],c1:C[4]});
      const rays=paint('Eight-way flare',184,`${beat}
i = floor(id/23)
a = i*pi/4
reach = (8+3*beat+sin(t*tau*4)*.8)*if(i%4==0,1,if(i%2==0,.6,.3))
d = id%23*.5
u0 = d/reach
visible = d<=reach
dx = floor(.5+cos(a)*d)
dy = floor(-5+sin(a)*d)
index = if(u0<.35,0,if(u0<.7,1,2))
alpha = if(u0<.6,1,(.6+.4*beat)*1.5*(1-u0)+.2)`,{intensity:0,c0:white,c1:C[6],c2:C[5]});
      back=stack('Rarity beam',floor,pool,ring('Far'),column,lights,rise,lamp,rays);
      if(part==='back'){doc.output=back;return doc;}
    }
    const shadow=surface('Sword shadow',{c0:'#0b0814'},`
u0 = abs(x-3.5)/12.5
row = if(y==.5,1.1,if(y==1.5 && u0<.6,.6,0))
index = 0
alpha = u0<=1 && .95*(1-u0*u0)*row>bayer(screenX,py)`);
    const stamp=(label,left,colors,rows)=>add('pixel_stamp',label,[],{origin:'Top left',x:48+left,y:155,
      ...Object.fromEntries(colors.map((c,i)=>['c'+i,c]))},rows.join('\n'));
    const handle=stamp('Pommel and grip',-7,[C[6],white,C[4],C[5],C[3],'#633620','#3e2016','#1e0f0e'],
      ['.......','.0.....','3146...','.2.7565','....676']);
    const guard=stamp('Gold crossguard',0,['#e8b432','#3a2008',mixInk('#ffe27a',C[6],.3),'#7a4a10',C[6],C[4]],
      ['01','23','23','45','23','23','01']);
    const blade=stamp('Steel blade',2,[C[6],mixInk('#d6dcef',C[6],.45),mixInk('#8a93b3',C[4],.2),'#151726','#4f5775'],
      ['.............','.............','00...........','220001111....','33222222211..','..3333333221.','.........3334']);
    const sword=add('outline','Sword edge',[stack('Sword',handle,guard,blade)],{position:'Outside · diamond',color:'#0d0b14'});
    const glint=paint('Edge glint',1,`${clock}
g = (t-.72)/.16
pos = -1+9*(-(cos(pi*g)-1)/2)
visible = g>0 && g<1
dx = floor(pos+4)
dy = floor(-4+(round(pos)+4)/7+.5)-1
scale = 2.6*sin(g*pi)
index = 0
glow = .5`,{shape:'Glint',c0:white});
    const ends=paint('Ring ends',4,`${clock}
k = (((t-if(id<2,.08,.58))%1+1)%1)*period/1.1
visible = k<1
dx = .5+if(id%2,1,-1)*(3+width*(1-pow(1-k,3)))
dy = -1
index = 0
glow = .35*(1-k)`,{shape:'Light',radiusLight:8,c0:C[5]});
    doc.nodes[ends-2].expressions.width='ringReach';
    const src=add('particle_emit','Mote births',[],{...origin,mode:'Cycle',count:30,life:1000,variation:1200},null,{seed:'lootSeed'});
    const flight=add('particle_rule','Inner and outer updraft',[src],height,`
inner = r0<.3
x0 = if(inner,-3+r2*6,if(r1<.5,-1,1)*(4+11*r2))
dy = -(1+r6*9)-(22+30*r3)*if(inner,1.5,1)*age
dx = x0+sin(age*(1.5+2*r4)+tau*r5)*1.6
visible = dy>=-size`,bind);
    const hist=add('particle_repeat','Three-pixel trails',[flight],{repeats:3});
    const flicker=add('particle_rule','Select stars or motes',[hist],{},`
k = min(1,min(age/.25,(life-age)/.5))
s = rand(seed,id)*4294967296
tw = .5+.5*sin(age*(9+5*rngAt(s,8))+tau*rngAt(s,9))
star = r7<.22
visible = k>0 && (star==0 || (copy==0 && tw*k>.3))
dy = copy
glow = if(star,.4*k,0)
scale = if(star && tw>.75,2,1)
index = if(star,1,if(copy==2,3,copy+(r0>=.3)))
alpha = if(star,1,k*if(copy==0,1.5,if(copy==1,1,.6)))`);
    const motes=add('particle_paint','Ascending motes',[flicker],{shape:'Glint or dot',radius:1,c0:white,c1:C[6],c2:C[4],c3:C[3],intensity:100});
    doc.nodes[motes-1].screenDither=true;
    const halos=add('particle_rule','Mote centers',[flight],{},`
visible = r7>=.22
dx = .5
dy = .5
index = 0
scale = .875
glow = .35*min(1,min(age/.25,(life-age)/.5))`);
    const emitted=add('particle_paint','Mote glow',[halos],{shape:'Light',c0:C[5],radiusLight:4,intensity:100});
    const front=stack('Glint and motes',shadow,sword,glint,ring('Near'),ends,motes,emitted);
    doc.output=back?stack('Rarity reward',back,front):front;
    return doc;
  }
  // Each copy traces a concentric crest. Copy two is a single bright glint.
  function wavePlot(strength,birth,wobble,hot){
    return `noise1(z,b) = mix(rand(floor(z),b),rand(floor(z)+1,b),smooth(0,1,fract(z)))*2-1
a = vy
k = ${strength}*(1-copy*.42)
need = 1.15-2.3*min(1,k*1.25)
${birth}
g = if(copy==2,2.05,progress*tau)
s = sin(g)
c = cos(g)
near = s>0
broken = noise1(g*4.7+b*13.1+copy*5.3,b)*.65+noise1(g*11.3+b*7.7,b+3)*.35
visible = copy==2 || (near==(amount>0) && broken>=need)
lit = k*if(near,1,.7)*(.88-.12*c)
ra = vx+if(copy==2,0,(${wobble})*noise1(g*2.6+b*1.9+copy,b+11))
dx = c*ra
dy = s*ra*(width/100)
index = if(copy==2 || (near && copy==0 && a<${hot}),3,if(lit>.7,2,lit>.38))
glow = if(copy==0,.3*lit,0)`;
  }
  // Water surface and crest sampling adapted from Patch PixelFX (MIT).
  function ripples(E,part,palette){
    const C=palette||['#0a1630','#123063','#1b5596','#2a7fc4','#45a9e3','#86d3f5','#cdf1ff','#ffffff'];
    const {doc,surface,particles,stack,add}=build(E,'Ripples · Still water',136,52,68,30,60,C,
      {rippleSeed:[2],spreadPx:[60],squashPct:[26],patchRadius:[64]});
    const origin={origin:'Top left',x:68,y:30},white='#ffffff';
    const clock=`period = frames/fps
since(n) = ((stepTime-n*period/4)%period+period)%period
power(a) = pow(1-a/period,1.5)*min(1,a/.08)
radius(a) = 2+(size-2)*(1-pow(1-a/period,3))`;
    const params={size:60,width:26},bind={size:'spreadPx',width:'squashPct'};
    function crests(near){
      const name=near?'Near':'Far';
      const source=add('particle_emit',name+' wave births',[],{...origin,mode:'Array',count:4},null,{seed:'rippleSeed'});
      const pair=add('particle_repeat',name+' echoes',[source],{repeats:near?3:2});
      const path=add('particle_rule',name+' wave speed and spacing',[pair],params,`
${clock}
a = since(id)
r = radius(a)
rr = r-if(copy==1,3+a*1.4,0)
k = .85*power(a)
visible = k>.02 && rr>=.6 && (copy<2 || a>.1)
speedX = rr
speedY = a
velocity = if(copy==2,1,max(6,ceil(rr*tau*1.3)))`,bind);
      const plot=add('particle_plot',name+' crests',[path],{...params,amount:near?1:-1,c0:C[4],c1:C[5],c2:C[6],c3:white,lightColor:C[4]},wavePlot(
        '.85*pow(1-a/(frames/fps),1.5)*min(1,a/.08)',
        'span = frames/fps\nb = round((((stepTime-a)%span+span)%span)/(span/4))+1','.4+a*1.1','.14'),{width:'squashPct'});
      return plot;
    }
    let back;
    if(part!=='front'){
      const pool=surface('Four swells · light and shade',{...params,amount:64},`
${clock}
z = y/(width/100)
r = hypot(x,z)
edge = 1-smooth(.6,1,r/amount)
coatIndex = 1
coatAlpha = .55*edge
swell(d,k,w0) = if(abs(d)>2.2*w0,0,k*exp(-pow(d/w0,2))*(-sin(d*1.15))*1.15)
wave(t) = swell(r-radius(t),power(t),3+t*2.2)
slope = wave(since(0))+wave(since(1))+wave(since(2))+wave(since(3))
face = slope*(-(x*(-.55)+z*(-.84))/max(1,r))
index = if(face>.18,if(face>.6,5,4),0)
alpha = if(face>.18,min(.9,(face-.18)*2.2),if(face<-.25,min(.8,(-face-.25)*2),0))*edge`,{...bind,amount:'patchRadius'});
      back=stack('Water and far arcs',pool,crests(false));
      if(part==='back'){doc.output=back;return doc;}
    }
    const ring=crests(true);
    const peaks=particles('Reflected light',{count:4},'rippleSeed',params,`
${clock}
a = since(id)
k = power(a)
visible = .85*k>.02 && a>.1
dx = cos(2.05)*radius(a)
dy = sin(2.05)*radius(a)*(width/100)
scale = 3+k*2
glow = .35*k
index = 0`,bind,{shape:'Light',radiusLight:1,c0:C[5]});
    const splash=particles('Impact and returning drop',{count:5},'rippleSeed',{},`
period = frames/fps
a = ((stepTime%period+period)%period)%(period/4)
b = a-.04
height = 90*b-.5*700*b*b
visible = if(id<3,a<.08,b>0 && height>0)
dx = if(id<3,id-1,0)
dy = if(id<3,0,-height+(id==4))
index = if(id==1 || id==3,0,if(id==4,2,1))
glow = if(id==1,.5*(1-a/.08),0)`,null,{shape:'Pixel',radiusLight:8,lightColor:C[5],c0:white,c1:C[6],c2:C[5]});
    const stars=add('particle_emit','Winking glints',[],{...origin,mode:'Cycle',count:10,life:250,variation:200},null,{seed:'rippleSeed+5'});
    const arms=add('particle_repeat','Cross arms',[stars],{repeats:5});
    const ride=add('particle_rule','Crest positions',[arms],params,`
${clock}
a = since(floor(r0*4))
g = .3+(pi-.6)*r1
r = radius(a)
k = sin(pi*age/life)*power(a)
visible = k>=.15 && r>=6 && (copy==0 || k>.5)
dx = cos(g)*r+(copy==1)-(copy==2)
dy = sin(g)*r*(width/100)+(copy==3)-(copy==4)
index = copy>0
glow = if(copy==0,.4*k,0)`,bind);
    const glints=add('particle_paint','White flecks',[ride],{shape:'Pixel',intensity:100,radiusLight:5,c0:white,c1:C[6],lightColor:C[5]});
    const lights=particles('Pool light',{count:2},'rippleSeed',{},`
index = id
scale = if(id,1.4,4)
glow = if(id,.12,.14)`,null,{shape:'Light',radiusLight:10,c0:C[4],c1:C[5]});
    const front=stack('Near arcs and spray',ring,peaks,splash,glints,lights);
    doc.output=back?stack('Still water',back,front):front;
    return doc;
  }
  // Stretched drop and tail adapted from Patch and Sprite Fusion (MIT).
  function drip(E,part,palette){
    const C=palette||['#0a1630','#123063','#1b5596','#2a7fc4','#45a9e3','#86d3f5','#cdf1ff','#ffffff'];
    const {doc,surface,particles,stack,add}=build(E,'Drip · Cave pool',72,88,36,78,48,C,
      {dripSeed:[1],dropHeight:[62],showStone:[1],gravityPx:[760]});
    const white='#ffffff',origin={origin:'Top left',x:36,y:78};
    const params={size:62,width:760},bind={size:'dropHeight',width:'gravityPx'};
    const clock=`t = stepTime
f = t-.78
land = .78+sqrt(2*size/width)
elapsed = t-land`;
    const paint=(label,count,rule,props)=>particles(label,{count},'dripSeed',params,clock+'\n'+rule,bind,props);
    function waves(near,echo){
      const label=(near?'Near':'Far')+(echo?' rebound':' impact');
      const source=add('particle_emit',label+' origin',[],{...origin,mode:'Array',count:1},null,{seed:'dripSeed'});
      const pair=echo?source:add('particle_repeat',label+' edges',[source],{repeats:near?3:2});
      const path=add('particle_rule',label+' expansion',[pair],params,`
${clock}
a = elapsed${echo?'-.06-.2':''}
k = ${echo?'.9*(1-a/.5)':'1.1*(1-a/.75)'}
r = ${echo?'1.5+9*(1-pow(1-a/.5,3))':'2+17*(1-pow(1-a/.75,3))'}
rr = r-if(copy==1,2.5,0)
visible = a>=0 && k>.02 && rr>=.6 && (copy<2 || a<.5)
speedX = rr
speedY = a
velocity = if(copy==2,1,max(6,ceil(rr*tau*1.3)))`,bind);
      return add('particle_plot',label+' crest',[path],{width:28,amount:near?1:-1,c0:C[4],c1:C[5],c2:C[6],c3:white,lightColor:C[4]},
        wavePlot(echo?'.9*(1-a/.5)':'1.1*(1-a/.75)',echo?'b = 2':'b = 1',echo?'0':'.4',echo?'.06':'.08'));
    }
    let back;
    if(part!=='front'){
      const puddle=surface('Puddle and far edge',{size:20,width:28},`
ry = size*(width/100)
d = pow(x/size,2)+pow(y/ry,2)
coatIndex = 1
coatAlpha = .72*clamp((1-d)*5,0,1)
rim = floor(-sqrt(1-pow(x/size,2))*ry+.5)
alpha = abs(x)<size-3 && floor(y)==rim && .95>bayer(screenX,py)
index = if(abs(x)<size*.5,4,3)`);
      back=stack('Pond surface',puddle,waves(false,false),waves(false,true));
      if(part==='back'){doc.output=back;return doc;}
    }
    const stone=surface('Dripstone and wet seam',{size:62,amount:1,c0:'#141219',c1:'#221f2b',c2:'#34303f',c3:'#4a4558',c4:'#655f74',c5:'#5d6a86',c6:'#9fb6d6',c7:white},`
z = y+size+14
under = 7+sin(x*.45)*1.2+sin(x*1.3+1)*.6-abs(x+4)*.12
base = max(under,14-abs(x)*1.25)
span = if(x<0,24,22)
rim = z>base-1 || abs(x)>span-1
v0 = z/14
lx = (x+24)/46
patch = abs(x-9-z*.4)<.5 && v0>.3 && v0<.7
wet = floor(x)==-1 && z>=7 && z<14
rock = if(rim || patch,0,if(v0<.25,1,if(z>under && abs(x)<6,if(x<0,4,2),if(lx<.3,4,if(lx<.62,3,2)))))
index = if(wet,if(floor(z)==12,7,if(floor(z)>11,6,5)),rock)
alpha = amount && (wet || (z>=0 && z<=base && abs(x)<=span-max(0,3-z)*4))`,{size:'dropHeight',amount:'showStone'});
    const tip=surface('Swelling bead and pinched neck',{size:62,c7:white},`
k = stepTime/.78
r = .7+2.3*k*k
wob = .15*sin(stepTime*26)*k
neck = smooth(.82,1,k)*2.5
z = y+size
cy = r+neck
s = (stepTime-.78)/.15
dx = x/if(k<1,r*(1-wob),1.2*(1-s*.6))
dy = (z-if(k<1,cy,.8))/if(k<1,r*(1+wob)+.3*k,1+sin(s*pi)*.8)
d = sqrt(dx*dx+dy*dy)
glint = k<1 && r>1 && floor(x)==floor(-r*.4) && floor(z)==floor(cy-r*.45)
stem = k<1 && neck>.2 && floor(x)==0 && z>=0 && floor(z)<=floor(neck)
alpha = s<1 && (stem || d<=1 || glint)
tone = if(d>.72,if(dx<0 && dy/d<.3,5,3),if(d<.35 && dx>0,6,4))
index = if(glint,7,if(d>1,5,if(k<1,tone,4)))`,{size:'dropHeight'});
    const fall=surface('Falling bead · velocity tail',{...params,c7:white},`
${clock}
cy = -size+3+.5*width*f*f
z = y-cy
tail = min(5,width*f*.011)
first = floor(cy-(tail+1))
last = floor(cy-1.2)
line = tail>=1 && floor(x)==0 && floor(y)>=first && floor(y)<=last
spot = floor(x)==-1 && floor(y)==floor(cy-.7)
shell = x*x+z*z<=1.75*1.75
core = pow(x+.25,2)+pow(z+.25,2)<=1.15*1.15
alpha = f>0 && elapsed<0 && (line || shell || core || spot)
index = if(spot,7,if(core,6,if(shell,4,if((floor(y)-first)/max(1,last-first)<.45,3,5))))`,bind);
    const splash=paint('Impact and crown',6,`
a = elapsed
j = id-3
height = if(j==0,70,if(j==1,64,90))*a-.5*width*a*a
visible = a>=0 && if(id<3,a<.06,height>0 && a<.3)
dx = if(id<3,id-1,if(j==0,-26,if(j==1,24,-6))*a)
dy = if(id<3,0,-height)
index = if(id<3,id!=1,a>=.1)`,{shape:'Pixel',c0:white,c1:C[6],intensity:0});
    const spring=surface('Rebound column',{...params,c7:white},`
${clock}
a = elapsed-.06
height = 52*a-.5*width*.5*a*a*2
column = floor(x)==0 && floor(y)>=min(-1,floor(-height+1)) && floor(y)<=max(-1,floor(-height+1))
cap = x*x+pow(y+height,2)<=1.1*1.1
spot = floor(x)==0 && floor(y)==floor(-height-1)
alpha = a>0 && height>0 && (column || cap || spot)
index = if(spot,7,if(cap,6,5))`,bind);
    const shine=paint('Reflections',2,`
sh = sin(t*20)<=0
visible = id==0 || (f>0 && elapsed<0)
dx = sh-1+id
dy = if(id,min(4,2+.5*width*f*f*.04),2)
index = id`,{shape:'Pixel',c0:C[4],c1:C[5],intensity:0});
    const lamps=paint('Drop and pool light',7,`
a = elapsed
r = .7+2.3*pow(t/.78,2)
g = 1-a*2
crest = 2+17*(1-pow(1-a/.75,3))
visible = if(id==0,f<0,if(id==1,f>0 && a<0,if(id==2,a>=0 && a<.06,if(id==3,a>=0,if(id==4,a>=0 && a<.5,1)))))
dx = if(id==4,cos(2.05)*crest,0)
dy = if(id==0,-size+r+smooth(.82,1,t/.78)*2.5,if(id==1,-size+3+.5*width*f*f,if(id==2,-1,if(id==4,sin(2.05)*crest*.28,if(id==5,-size+2,0)))))
scale = if(id==0,4+r*2,if(id==1,6,if(id==2,10,if(id==3,18,if(id==4,3+g*2,if(id==5,8,26))))))/4
index = if(id==6,2,id==3)
glow = if(id==0,.14+.14*t/.78,if(id==1,.2,if(id==2,.5*(1-a/.06),if(id==3,.22*(1-clamp(a/.6,0,1)),if(id==4,.35*g,if(id==5,.16,.14))))))`,{shape:'Light',radiusLight:4,c0:C[5],c1:C[4],c2:C[3]});
    const front=stack('Fall and splash',stone,tip,fall,waves(true,false),splash,spring,waves(true,true),shine,lamps);
    doc.output=back?stack('Cave pool',back,front):front;
    return doc;
  }
  function sparkStreaks(add,rule,spark,inks){
    const flying=add('particle_bounce','Spark drag and rebound',[spark],{ticks:120,gravityScale:45,dragX:220,dragY:220,threshold:0,chance:100,bounce:45,skid:70,scatter:0},null,{floorY:'floorPx'});
    const ends=add('particle_repeat','Head and tail',[flying],{repeats:2});
    const strokes=rule('Velocity streaks',ends,`
k = 1-progress
v = hypot(vx,vy)
len = min(9,1+v*.022)
d = if(copy,.45,1)
u0 = vx/v*len
u1 = vy/v*len
sx = floor(x-u0*d)
sy = floor(y-u1*d)
dx = sx+.5-x
dy = sy+.5-y
endX = floor(x-if(copy,0,u0*.4))-sx
endY = floor(y-if(copy,0,u1*.4))-sy
index = if(copy==0 && k<=.5,3,if(k>.6,0,if(k>.3,1,2)))`);
    const lines=add('particle_paint','Two-tone streaks',[strokes],{...inks,shape:'Line'});
    const heat=rule('Cooling sparks',flying,`
k = 1-progress
index = if(k>.6,0,if(k>.3,1,2))
glow = .45*k`);
    const halos=add('particle_paint','Spark light',[heat],{...inks,shape:'Light',intensity:100,radiusLight:3});
    return {lines,halos};
  }
  // Hit Spark (Patch and Sprite Fusion, MIT). The first six draws set
  // the tilt and ray lengths. Sparks consume draws 6–43, then debris 44–79.
  function hit(E,part,palette){
    const C=palette||['#4a1712','#c9281f','#f2561d','#ff8a2a','#ffe26b','#fff3a6','#ffffff'];
    const white='#ffffff',seed='hitSeed',origin={origin:'Top left',x:44,y:64,mode:'Array'};
    const {doc,particles,stack,add,surface}=build(E,'Hit Spark · Cross flare',136,80,44,64,15,C,
      {hitSeed:[4],strikeHeight:[20],hitAim:[.1],floorPx:[0]});
    doc.loop=false;
    const params={size:20,rate:100},bindings={size:'strikeHeight',rate:'hitAim*1000'};
    const emitter=(name,count,mode='Array')=>add('particle_emit',name,[],{...origin,count,mode,life:500,variation:0},null,{seed});
    const rule=(name,src,code)=>add('particle_rule',name,[src],params,code,bindings);
    const paint=(name,count,code,props)=>particles(name,{count},seed,params,code,bindings,props);
    const spark=rule('Launch cone',emitter('Spark births',9,'Burst'),`
j = 6+4*id+max(0,id-7)
a = rate/1000+(-.6+1.2*rngAt(seed,j))-.15
v = 170+190*rngAt(seed,j+1)
dx = 1
dy = -size
speedX = cos(a)*v
speedY = sin(a)*v-40
lifeSeconds = .25+(.45-.25)*rngAt(seed,j+2)
delaySeconds = if(id>6,.01+(.03-.01)*rngAt(seed,j+3),0)`);
    const inks={c0:C[6],c1:C[5],c2:C[4],c3:C[2]};
    const {lines,halos}=sparkStreaks(add,rule,spark,inks);
    const chips=rule('Hot fragments',emitter('Chip births',6,'Burst'),`
j = 44+6*id
a = rate/1000+(-1.1+1.6*rngAt(seed,j))-.3
v = 70+100*rngAt(seed,j+1)
dx = 1
dy = -size
speedX = cos(a)*v
speedY = sin(a)*v-(30+50*rngAt(seed,j+2))
lifeSeconds = .35+(.45-.35)*rngAt(seed,j+3)
index = floor(rngAt(seed,j+4)*4)`);
    const motion=add('particle_bounce','Chip collisions',[chips],{ticks:120,offset:80},null,{floorY:'floorPx'});
    const fade=rule('Fragment lifetime',motion,'visible = 1-progress>.125');
    const grit=add('particle_paint','Cooling grit',[fade],{c0:C[5],c1:C[4],c2:C[4],c3:C[3]});
    const rays=rule('Five unequal rays',emitter('Flare spokes',5),`
t = stepTime
tilt = -.08+.16*rngAt(seed,0)
speedY = rate/1000+if(id==0,0,if(id==1,pi,if(id==2,-pi/2,if(id==3,pi/2,-pi/4))))+tilt
v = rngAt(seed,id+1)
l0 = if(id==0,33+4*v,if(id==1,8+2*v,if(id==2,15+3*v,if(id==3,10+2*v,5+2*v))))
len = l0*if(t<.025,1,if(t<.058,1.2,1.3))
speedX = len
dy = -size
visible = t<.058 || (id==0 && t<.092)
start = if(t<.025,0,if(t<.058,.12,.4))
velocity = (floor((len-start*len)*2)+1)*11`);
    const cross=add('particle_plot','Taper and burn away',[rays],{c0:white,c1:C[5],c2:C[4],c3:C[3]},`
t = stepTime
n = round(progress*count)
d = if(t<.025,0,if(t<.058,.12,.4))*vx+floor(n/11)*.5
u = d/vx
j = n%11
off = ceil(j/2)*.5*if(j%2,-1,1)
w0 = if(id<2,2.2,if(id==2,2.6,if(id==3,2.3,1)))
half = if(t<.025,w0,if(t<.058,w0*.55,.6))*pow(1-u,1.6)
visible = abs(off)<=half
dx = cos(vy)*d-sin(vy)*off
dy = sin(vy)*d+cos(vy)*off
tone = if(j==0,if(u<.3,0,if(u<.62,1,if(u<.88,2,3))),if(u<.3 && abs(off)<1,1,2))
index = if(t<.058,tone,min(3,tone+1))`);
    const gem=surface('Diamond and rim',{size:20,c7:white},`
r = if(stepTime<.025,4,3)
m = abs(floor(x))+abs(floor(y)+size)
alpha = stepTime<.058 && m<=r+1
index = if(m<=r,7,3)`,{size:'strikeHeight'});
    const after=paint('Three fading pools',3,`
l0 = if(id==0,.18,if(id==1,.1,.22))
k = 1-stepTime/l0
visible = k>0
dx = if(id==1,cos(rate/1000)*10,0)
dy = if(id==2,-2,-size+if(id==1,sin(rate/1000)*10,0))
index = id
scale = if(id==0,38,if(id==1,22,26))*(.55+.45*k)/8
glow = if(id==0,.35,if(id==1,.45,.22))*k*k`,{shape:'Light',radiusLight:8,c0:C[4],c1:C[5],c2:C[3]});
    const pulse=emitter('Flash sources',2);
    const intensity=rule('Flash decay',pulse,`
k = exp(-stepTime/.045)
visible = k>.02
dy = -size
index = id
scale = if(id,7,22)/4
glow = if(id,.15,.3)*k`);
    const flash=add('particle_paint','Flash core',[intensity],{shape:'Light',radiusLight:4,c0:C[4],c1:white,intensity:100});
    const angle=rule('Flash direction',pulse,`
k = exp(-stepTime/.045)
visible = id==0 && k>.02
dy = -size
endX = cos(rate/1000)*26
endY = sin(rate/1000)*26
index = 0
glow = .25*k`);
    const shaft=add('particle_paint','Directional flash',[angle],{shape:'Light segment',radiusLight:4,c0:C[5],intensity:100});
    doc.output=stack('Sparks and impact',lines,halos,grit,cross,gem,flash,shaft,after);
    return doc;
  }
  // Parry (Patch and Sprite Fusion, MIT). Keep the three radial passes
  // separate in sample order so the white inner facets paint last.
  function parry(E,part,palette){
    const C=palette||['#2a1a08','#6a4410','#b07a1a','#e8b030','#ffe066','#fff6c4','#ffffff'];
    const white='#ffffff',seed='parrySeed',origin={origin:'Top left',x:100,y:96,life:1000,variation:0};
    const {doc,particles,stack,add,surface}=build(E,'Parry · Blade clash',200,112,100,96,30,C,
      {parrySeed:[11],clashHeight:[30],floorPx:[0]});
    doc.loop=false;
    const params={size:30},bindings={size:'clashHeight'};
    const emitter=(name,count,mode='Array')=>add('particle_emit',name,[],{...origin,count,mode},null,{seed});
    const rule=(name,src,code)=>add('particle_rule',name,[src],params,code,bindings);
    const paint=(name,count,code,props)=>particles(name,{count},seed,params,code,bindings,props);
    const plot=(name,path,colors,code)=>{
      const id=add('particle_plot',name,[path],{...colors,...params},code,bindings);
      doc.nodes[id-1].screenDither=true;
      return id;
    };
    const phase=`u0 = (stepTime-.03)/.36
r = 8+24*(1-pow(1-u0,3))
brk = smooth(.15,.6,u0)`;
    const arc=`${phase}
j = 16+id*3
span = tau/6*(1-(.55+.25*rngAt(seed,j+1))*brk)+.02
rr = r*(1+(.1+(.35-.1)*rngAt(seed,j+2))*brk)`;
    const radii=rule('Expanding arcs',emitter('Six fragments',6),`
${arc}
visible = u0>=0 && u0<1
dy = -size
velocity = (max(4,ceil(rr*span*1.8))+1)*6`);
    const arcs=plot('Broken edges',radii,{c0:C[2],c1:C[3],c2:C[4],c3:C[5],c4:C[6]},`
${arc}
n = round(progress*count)
u = floor(n/6)/(count/6-1)
a = id/6*tau+(-.1+.2*rngAt(seed,j))+(u-.5)*span
th = max(1,2.6*pow(1-u0,1.2))
w0 = max(.5,th*(1-brk*pow(abs(2*u-1),1.6)))
off = -w0/2+(n%6)*.5
dx = cos(a)*(rr+off)
dy = sin(a)*(rr+off)
visible = off<=w0/2+.01 && y+dy<0
i = if(u0<.15,4,if(u0<.35,3,if(u0<.6,2,1)))
index = if(off>-.26,i,max(0,i-2))
alpha = if(u0<.6,1,(1-u0)/.4)`);
    const ring=surface('Ring glow',params,`
${phase}
d = abs(hypot(x,y+size)-r)/5
index = 0
alpha = 0
emitIndex = 4
emitPower = if(u0>=0 && u0<.5 && d<1,(1-d)*(1-d)*(.3*(1-u0/.5)),0)`,bindings);
    const spark=rule('Twin spray',emitter('Fan births',24,'Burst'),`
j = 36+id*5+max(0,id-18)
side = if(id%2,1,-1)
a = -pi/2+side*(.3+rngAt(seed,j))
v = 130+160*rngAt(seed,j+1)
dx = side*(1+2*rngAt(seed,j+2))
dy = -size
speedX = cos(a)*v
speedY = sin(a)*v
lifeSeconds = .45+(.85-.45)*rngAt(seed,j+3)
delaySeconds = if(id>17,.02+(.07-.02)*rngAt(seed,j+4),0)`);
    const {lines,halos}=sparkStreaks(add,rule,spark,{c0:C[4],c1:C[4],c2:C[3],c3:C[2]});
    const launch=rule('Mote scatter',emitter('Mote births',8,'Burst'),`
j = 162+id*6
a = rngAt(seed,j)*tau
v = 40+70*rngAt(seed,j+1)
dy = -size
speedX = cos(a)*v
speedY = sin(a)*v-20
lifeSeconds = .3+(.55-.3)*rngAt(seed,j+2)
delaySeconds = .04*rngAt(seed,j+4)`);
    const flight=add('particle_bounce','Air resistance',[launch],{ticks:120,gravity:0,dragX:60,dragY:60,floorY:2048});
    const ends=add('particle_repeat','Mote tips',[flight],{repeats:2});
    const trail=rule('Fading streaks',ends,`
v = hypot(vx,vy)
len = min(16,.5+v*.026)*.6
d = len*if(copy,.4,1)
dx = -vx/v*d
dy = -vy/v*d
endX = vx/v*len*if(copy,.4,.65)
endY = vy/v*len*if(copy,.4,.65)
alpha = min(1,(1-progress)/.35)
index = copy*2+(rngAt(seed,165+6*id)>=.5)`);
    const dim=c=>'#'+[1,3,5].map(i=>Math.floor(parseInt(c.slice(i,i+2),16)*.55).toString(16).padStart(2,'0')).join('');
    const motes=add('particle_paint','Pale slivers',[trail],{shape:'Line',c0:dim(C[5]),c1:dim(C[6]),c2:C[5],c3:C[6]});
    doc.nodes[motes-1].screenDither=true;
    const warmth=rule('Mote heat',flight,`
index = rngAt(seed,165+id*6)>=.5
scale = 3.1
glow = .4*(1-progress)`);
    const hot=add('particle_paint','Mote glow',[warmth],{shape:'Light',radiusLight:1,intensity:100,c0:C[5],c1:C[6]});
    const stars=rule('Delayed stars',emitter('Star births',3,'Burst'),`
j = 210+id*6
a = rngAt(seed,j)*tau
d = 12+14*rngAt(seed,j+1)
dx = cos(a)*d
dy = -size+sin(a)*d
speedY = -3
accelY = -5
lifeSeconds = .22+(.34-.22)*rngAt(seed,j+2)
delaySeconds = .1+(.3-.1)*rngAt(seed,j+4)`);
    const rising=add('particle_bounce','Gentle lift',[stars],{ticks:120,gravity:0,dragX:160,dragY:160,floorY:2048});
    const blink=rule('Star twinkle',rising,`
j = 210+id*6
s = rngAt(seed,j+5)*100
tw = .6+.4*sin(stepTime*(8+s%5)+s)
k = 1-progress
scale = (1.6+rngAt(seed,j+3))*tw*min(1,k*3)
index = 0
glow = .5*k*tw`);
    const gleam=add('particle_paint','Falling stars',[blink],{shape:'Star',radius:1,intensity:100,c0:white,c1:'#bfbfbf'});
    const metal=rule('Blade angles',emitter('Opposing blades',2),`
visible = stepTime<.058
dy = -size
speedX = if(id,pi+.62,-.62)+(-.08+.16*rngAt(seed,34+id))
speedY = if(stepTime<.025,26,32)
velocity = 4*if(stepTime<.025,26,32)+1`);
    const blades=plot('Crossing blades',metal,{c0:white,c1:C[5],c2:C[4]},`
d = -vy+round(progress*count)*.5
q = abs(d)/vy
dx = cos(vx)*d
dy = sin(vx)*d
index = if(q<.4,0,if(q<.75,1,2))
alpha = if(q<.6,1,if(stepTime<.025,1,.6)*(1.3-q))`);
    const shafts=rule('Blade spans',metal,`
dx = -cos(vx)*vy
dy = -sin(vx)*vy
endX = -2*dx
endY = -2*dy
index = 0
glow = .35*if(stepTime<.025,1,.6)`);
    const edge=add('particle_paint','Edge shine',[shafts],{shape:'Light segment',radiusLight:4,intensity:100,c0:C[5]});
    const timing=`a0 = stepTime<.025
a1 = stepTime<.058
sc = if(a0,1,if(a1,1.25,1.4))
th = if(a0,1,if(a1,.65,.3))`;
    const spokes=rule('Rim, body and core',emitter('Star passes',24),`
${timing}
i = id%8
dy = -size
visible = stepTime<.092
speedY = i*pi/4+(-.04+.08*rngAt(seed,i*2))
l0 = if(i%2,6,if(i%4,14,19))+if(i%2,2,3)*rngAt(seed,i*2+1)
speedX = l0*sc
velocity = (floor(l0*sc*2)+1)*13`);
    const star=plot('Star facets',spokes,{c0:C[2],c1:C[4],c2:C[5],c3:C[6],c4:white},`
${timing}
n = round(progress*count)
pass = floor(id/8)
d = floor(n/13)*.5
w0 = if(id%2,1.2,2.2)*th*(1-d/vx)*min(1,.5+d/3)
half = if(pass==0,w0+.8,if(pass==1,w0,w0*.45))
off = -half+(n%13)*.5
visible = off<=half && (pass<2 || d<=vx*.55)
dx = cos(vy)*d-sin(vy)*off
dy = sin(vy)*d+cos(vy)*off
tone = if(pass==0,0,if(pass==1,if(d<vx*.35,2,1),3))
index = if(a0,if(tone,4,1),tone+(a1 && tone>0))`);
    const core=surface('Solid heart',{...params,c7:white},`
${timing}
r = if(a1,2.6,2)*sc*sqrt(th)
d = x*x+pow(y+size,2)
index = if(a0,7,if(a1,7,6)-(d>r*r))
alpha = stepTime<.092 && d<=pow(r+.8,2)`,bindings);
    const lights=paint('Clash and afterglow',4,`
dy = -size
k = 1-stepTime/if(id==2,.4,.08)
pop = exp(-stepTime/.05)
visible = if(id<2,pop>.02,k>0)
scale = if(id<2,if(id,10,30),if(id==2,60,22)*(.55+.45*k))/8
index = id%2
glow = if(id<2,if(id,.4,.5)*pop,if(id==2,.65,.8)*k*k)`,{shape:'Light',radiusLight:8,c0:C[4],c1:white});
    doc.output=stack('Blade clash',arcs,ring,lines,halos,motes,hot,gleam,blades,edge,star,core,lights);
    return doc;
  }
  // A repeating volley keys each shot by its beat ID. A single shot
  // obtains a fresh stream from the first draw of the shared seed.
  function jetGeometry(repeat){
    return `
air = ${repeat?'age':'stepTime'}
f = if(air<1/30,1,2)
ray = ${repeat?'copy':'id'}
s = ${repeat?'mixSeed(seedHash(seed),id)':'seedHash(floor(rngAt(seed,0)*1000001))'}
tilt = ${repeat?'-.06+.12*rngAt(s,0)':'-.05+.1*rngAt(seed,1)'}
mult = ${repeat?'.95+.25*rngAt(s,1)':'1.15'}
start = ${repeat?2:0}
a = 6+start
b = a+4+(rngAt(s,a+3)<.85)
c = b+4+(rngAt(s,b+3)<.6)
d = c+3+(rngAt(s,c+2)<.7 && f==1)
e = d+4+(rngAt(s,d+3)<.85)
g = e+4+(rngAt(s,e+3)<.6)
j = if(ray<2,3*ray+start,if(ray==2,a,if(ray==3,b,if(ray==4,c,if(ray==5,d,if(ray==6,e,g))))))
u0 = rngAt(s,j)
u1 = rngAt(s,j+1)
u2 = rngAt(s,j+2)
u3 = rngAt(s,j+3)
diag = ray==2 || ray==5
side = ray==3 || ray==6
on = if(diag,u3<.85,if(side,u3<.6,u2<.7 && f==1))
visible = air<2/30 && (ray<2 || ray==8 || on)
off = if(ray==0 || ray==8,.5,if(ray==1,2,.5+1.5*rngAt(s,j+if(diag||side,4,3))))
dx = cos(tilt)*off
dy = -size+sin(tilt)*off
bearing = tilt+if(ray==0,-.08+.16*u0,if(ray==1,-.07+.14*u0,if(ray<5,-1,1)*if(diag,.3+.5*u0,if(side,1.15+.55*u0,2+.7*u0))))
velocity = if(ray==8,0,if(ray==0,5.5+2.5*u1,if(ray==1,${repeat?'12+9':'15+7'}*u1,if(diag,${repeat?6:7}+5*u1,if(side,${repeat?4:4.5}+3.5*u1,${repeat?2.5:3}+2.5*u1)))))*mult*if(f==1,1,.6)
scale = if(ray==8,1.6,if(ray==0,2.1+.5*u2,if(ray==1||side,1+.3*u2,if(diag,1.1+.4*u2,1)))*mult*if(f==1,1,.72))
rampMix = if(ray==8,.625,if(ray==0,.35,if(ray==1,.245,.175)))
rimScale = min(1,(off+velocity+2)/14)
swayPhase = ${repeat?'id*7+f-seed':'f'}
index = (f-1)*4`;
  }
  function powderGlow(add,rule,inks,light,colors,grains,first){
    const rise=add('particle_drift','Grain turbulence',[grains],{wind:45,axis:'Cosine',rateX:23,lift:30,wave:20,drag:160});
    const cooling=rule('Grain flicker',rise,`
k = 1-progress
visible = k>=.25 || sin(stepTime*40+rngAt(seed,${first}+4*id)*100)>=0
index = if(k>.6,0,if(k>.3,1,2))
glow = .35*k`);
    const powder=add('particle_paint','Embers',[cooling],{...inks(colors),shape:'Pixel'});
    const heat=light('Powder glow',cooling,4,colors);
    return {powder,heat};
  }
  // Pistol shot, Patch PixelFX / Sprite Fusion (MIT). The shared stream
  // allocates draws 0–1 to the flash, 2–45 to debris, 46–145 to gas.
  function pistol(E,part,palette,tints={}){
    const C=palette||['#4a1712','#8a1f17','#c9281f','#f2561d','#ff8a2a','#ffc23d','#ffe26b','#fff3a6','#ffffff'];
    const B=tints.brass||['#4a2e10','#8c5c1c','#d9a441','#ffe39a'];
    const S=tints.smoke||['#26222e','#3b3644','#544e5e','#6f6979','#8c8596','#aca5b5','#cbc4d2'];
    const W='#ffffff',seed='pistolSeed',origin={clock:'120 Hz substeps',origin:'Top left',x:44,y:66,mode:'Burst',life:1800,variation:0};
    const {doc,add,stack}=build(E,'Pistol shot · Flash and casing',96,72,44,66,54,C,
      {pistolSeed:[3],muzzleHeight:[26],floorPx:[0]});
    doc.loop=false;
    const inks=(colors,key='c')=>Object.fromEntries(colors.map((c,i)=>[key+i,c]));
    const emit=(name,count)=>add('particle_emit',name,[],{...origin,count},null,{seed});
    const rule=(name,src,code)=>add('particle_rule',name,[src],{size:26},code,{size:'muzzleHeight'});
    const light=(name,src,radiusLight,colors)=>add('particle_paint',name,[src],{shape:'Light',intensity:100,radiusLight,...inks(colors)});
    const clock='pop = exp(-(stepTime+.008)/.035)';
    const gas=`
gas = id<3
port = id==17
k = (id-3)/13
j = if(gas,46+id*5,61+(id-3)*6)
rA = rngAt(seed,j)
rB = rngAt(seed,j+1)
rC = rngAt(seed,j+2)
rD = rngAt(seed,j+3)`;
    const start=rule('Puff and wisp launch',emit('Gas and port smoke',18),gas+`
dx = if(port,-7,if(gas,3,2))
dy = -size-if(port,2,0)
speedX = if(port,-6,if(gas,70+50*rA,115-75*k+(-12+24*rA)))
speedY = if(port,-18,if(gas,-12+18*rB,-6-10*k+(-5+10*rB)))
accelY = if(port,-8,if(gas,-10,-6))
dragRate = if(port,2.5,if(gas,3.5,2.2))
lifeSeconds = if(port,1.05,if(gas,.8+.25*rD,1.15+k*.3))
delaySeconds = if(port,.03,if(gas,id*.012,.02+(id-3)*.022))
turnRate = if(port||gas,0,-4.4+k*1.8+(-.5+rngAt(seed,j+4)))
swayPhase = rngAt(seed,j+if(port,0,if(gas,4,5)))*100`);
    const drift=add('particle_drift','Lift and curl',[start]);
    const swell=rule('Swell and cool',drift,gas+'\n'+clock+`
small = if(port,1.2,if(gas,1.6,1.4))
big = if(port,4,if(gas,4.5+1.5*rC,(3.6+k*2.6)*(.75+.5*rC)))
scale = small+(big-small)*(1-exp(-if(gas||port,2,1.6)*age))
alpha = if(port,.4,if(gas,.55,.62))*min(1,age*30)*pow(1-progress,1.3)
brightness = if(gas||port,.85,.85+.15*rD)*(1-progress*.5)
warmth = if(port,0,if(gas,.9,.7))*exp(-age*5)*(.4+pop)`);
    const warm=[S[0],mixInk(C[1],S[1],.5),mixInk(C[2],S[2],.4),C[3],C[4],C[5],C[7]];
    const smoke=add('particle_volume','Warm cloud surface',[swell],{radius:10,lit:140,opacity:80,steps:7,...inks(S),...inks(warm,'hot')});
    const toss=rule('Eject brass',emit('Spent casing',1),`
dx = -7
dy = -size-1
speedX = -(25+20*rngAt(seed,146))
speedY = -(95+35*rngAt(seed,147))
turnRate = if(rngAt(seed,148)<.5,-1,1)*(22+10*rngAt(seed,149))
bearing = rngAt(seed,150)*6.28`);
    const flight=add('particle_slide','Tumble and settle',[toss],{},null,{floorY:'floorPx'});
    const dots=add('particle_repeat','Three tones and a glint',[flight],{repeats:4});
    const facets=rule('Turn and fade',dots,`
dx = cos(rotation)*if(copy==3,.5,copy-1)
dy = floor((y-.5)+if(copy==3,-1,sin(rotation)*(copy-1)))-y
visible = copy<3 || (hitAge>=0 && hitAge<.07)
alpha = if(copy==3,1,(1.8-.05-stepTime)/.3)
index = copy`);
    const brass=add('particle_paint','Casing metal',[facets],{shape:'Pixel',...inks([...B.slice(1),W])});
    doc.nodes[brass-1].screenDither=true;
    const contact=rule('Floor strikes',flight,`
dy = -.5
visible = hitAge>=0 && hitAge<.07
glow = .55*(1-hitAge/.07)
index = 0`);
    const shine=light('Brass reflection',contact,5,[B[3]]);
    const flare=rule('Flash ray geometry',emit('Core, spike and side jets',9),jetGeometry(false));
    const flash=add('particle_lobes','Flame profile and rim',[flare],inks([W,C[7],C[6],C[3],C[7],C[6],C[4],C[2]]));
    const sparks=rule('Spark cone',emit('Hot sparks',6),`
j = 2+id*4
a = -.3+.6*rngAt(seed,j)
v = 180+220*rngAt(seed,j+1)
dx = 3
dy = -size
speedX = cos(a)*v
speedY = sin(a)*v
lifeSeconds = .06+.1*rngAt(seed,j+2)`);
    const colors=[C[7],C[6],C[4],C[3]];
    const {lines,halos}=sparkStreaks(add,rule,sparks,inks(colors));
    const grains=rule('Powder launch',emit('Powder grains',5),`
j = 26+id*4
a = -.35+.6*rngAt(seed,j)
v = 60+100*rngAt(seed,j+1)
dx = 3
dy = -size
speedX = cos(a)*v
speedY = sin(a)*v
lifeSeconds = .25+.25*rngAt(seed,j+2)
swayPhase = rngAt(seed,j+3)*100`);
    const {powder,heat}=powderGlow(add,rule,inks,light,colors,grains,29);
    const pool=rule('Pop, core and floor',emit('Light sources',3),clock+`
dx = if(id==1,2,4)
dy = if(id==2,0,-size)
scale = if(id==0,30,if(id==1,8,16))/4
glow = pop*if(id==0,.85,if(id==1,.5,.2))
index = id`);
    const lamps=light('Flash lighting',pool,4,[C[4],W,C[4]]);
    doc.output=stack('Shot passes',smoke,brass,shine,flash,lines,halos,powder,heat,lamps);
    return doc;
  }
  // Shotgun blast, Patch PixelFX / Sprite Fusion (MIT). Pellet draws
  // begin at 32, sparks at 62, grains at 126, smoke at 154 and hull at 554.
  function shotgun(E,part,palette,tints={}){
    const C=palette||['#4a1712','#8a1f17','#c9281f','#f2561d','#ff8a2a','#ffc23d','#ffe26b','#fff3a6','#ffffff'];
    const B=tints.shell||['#4a0f14','#9a1e22','#d8423a','#8c5c1c','#e9b54a'];
    const S=tints.smoke||['#221e2a','#36313f','#4e4858','#6a6474','#888192','#a8a1b1','#c8c1cf'];
    const W='#ffffff',seed='blastSeed',origin={clock:'120 Hz substeps',origin:'Top left',x:44,y:82,mode:'Burst',life:3200,variation:0};
    const {doc,add,stack}=build(E,'Shotgun blast · Fan and pellets',160,88,44,82,96,C,
      {blastSeed:[5],muzzleHeight:[26],floorPx:[0]});
    doc.loop=false;
    const inks=(colors,key='c')=>Object.fromEntries(colors.map((c,i)=>[key+i,c]));
    const emit=(name,count,extra)=>add('particle_emit',name,[],{...origin,count,...extra},null,{seed});
    const rule=(name,src,code)=>add('particle_rule',name,[src],{size:26},code,{size:'muzzleHeight'});
    const light=(name,src,radiusLight,colors)=>add('particle_paint',name,[src],{shape:'Light',intensity:100,radiusLight,...inks(colors)});
    const clock='pop = exp(-(stepTime+.008)/.05)';
    const gas=`
jet = id<26
j = if(jet,154+id*14,518+(id-26)*6)
rA = rngAt(seed,j)
rB = rngAt(seed,j+1)
rC = rngAt(seed,j+2)
rD = rngAt(seed,j+3)`;
    const start=rule('Blast and rising wisps',emit('Powder smoke',32),gas+`
a = -.45+.8*rA
v = (60+170*rB)*if(id<8,1.15,.8)
dx = if(jet,4+4*rC,2)
dy = -size+if(jet,-1.5+3*rD,0)
speedX = if(jet,cos(a)*v,15+35*rA)
speedY = if(jet,sin(a)*v,-(10+15*rB))
accelY = if(jet,-(9+6*rngAt(seed,j+10)),-10)
dragRate = if(jet,2.6+rngAt(seed,j+9),2)
lifeSeconds = if(jet,2.1+.8*rngAt(seed,j+6),1.8+.6*rD)
delaySeconds = if(jet,.04*rngAt(seed,j+12),.08+(id-26)*.05)
turnRate = if(jet,0,-(1.5+1.5*rngAt(seed,j+4)))
swayPhase = rngAt(seed,j+if(jet,13,5))*100`);
    const drift=add('particle_drift','Lift and curl',[start]);
    const swell=rule('Rolling smoke',drift,gas+'\n'+clock+`
small = if(jet,2.5+rngAt(seed,j+4),1.5)
big = if(jet,7+5.5*rngAt(seed,j+5),4+2*rC)
scale = (small+(big-small)*(1-exp(-if(jet,1.8+rngAt(seed,j+11),2)*age)))/2
alpha = if(jet,.55+(.72-.55)*rngAt(seed,j+7),.5)*min(1,age*30)*pow(1-progress,1.3)
brightness = if(jet,.9+.1*rngAt(seed,j+8),1)*(1-progress*.5)
warmth = if(jet,1,.6)*exp(-age*5)*(.25+pop*1.2)`);
    const warm=[S[0],mixInk(C[1],S[1],.5),mixInk(C[2],S[2],.4),C[3],C[4],C[5],C[7]];
    const smoke=add('particle_volume','Warm cloud surface',[swell],{radius:20,lit:140,density:140,steps:7,...inks(S),...inks(warm,'hot')});
    const toss=rule('Pump ejection',emit('Spent shell',1,{start:420}),`
dx = -9
dy = -size
speedX = -(30+25*rngAt(seed,554))
speedY = -(110+40*rngAt(seed,555))
turnRate = if(rngAt(seed,556)<.5,-1,1)*(16+8*rngAt(seed,557))
bearing = rngAt(seed,558)*6.28`);
    const flight=add('particle_slide','Hull tumble',[toss],{inset:100,bounce:35},null,{floorY:'floorPx'});
    const dots=add('particle_repeat','Two rows of metal and plastic',[flight],{repeats:12});
    const facets=rule('Spin casing and fade',dots,`
row = copy>=7
d = if(row,(copy-7)*.5-1,copy*.5-1.5)
ca = cos(rotation)
sa = sin(rotation)
dx = floor(x+ca*d-sa*row)+.5-x
dy = floor(y+sa*d+ca*row-.5)+.5-y
visible = stepTime<3.2-.05
alpha = (3.2-.05-stepTime)/.3
index = if(row,if(d>.6,3,0),if(d>.8,if(d>1.2,4,3),if(d>-.6,2,1)))`);
    const shell=add('particle_ink','Shell palette',[facets],inks(B));
    doc.nodes[shell-1].screenDither=true;
    const contact=rule('Floor strikes',flight,`
visible = hitAge>=0 && hitAge<.07
glow = .5*(1-hitAge/.07)
index = 0`);
    const shine=light('Hull reflection',contact,5,[B[4]]);
    const flare=rule('Nine tongues and two jets',emit('Flash fan',13),`
f = if(stepTime<1/30,1,if(stepTime<2/30,2,3))
k = if(f==1,1,if(f==2,.82,.55))
wide = if(f==1,1,1.25)
u0 = (id-1)/8-.5
j = 3*(id-1)
visible = stepTime<3/30 && (id<10 || id==12 || f==1)
dx = if(id==0||id==12,.5,if(id>=10,1,2))
dy = -size
bearing = if(id==0,0,if(id>=10,if(id==10,-1,1)*(1.6+rngAt(seed,27+(id>10))*.4),u0*1.15+rngAt(seed,j)*.12))
velocity = if(id==12,0,if(id==0,11*k,if(id>=10,5+rngAt(seed,29)*3,(17+11*(1-abs(u0)*1.4)+rngAt(seed,j+1)*7)*k)))
scale = if(id==12,1.6,if(id==0,3.6*wide,if(id>=10,1.2,(1.7+rngAt(seed,j+2))*wide)))
rampMix = if(id==12,.625,if(id==0,.5,if(id<10 && f==1,.32,0)))
swayPhase = f+9-seed
index = (f-1)*4`);
    const flash=add('particle_lobes','Three flash ramps',[flare],inks([W,C[7],C[6],C[3],C[7],C[6],C[4],C[2],C[5],C[4],C[3],C[1]]));
    const lead=emit('Ten pellets',10,{life:200});
    const paths=`
j = 32+id*3
a = -.13+.26*rngAt(seed,j)
head = 6+4*rngAt(seed,j+2)+(900+250*rngAt(seed,j+1))*stepTime`;
    const streaks=add('particle_repeat','Half pixel samples',[lead],{repeats:53});
    const tails=rule('Pellet heat falloff',streaks,paths+`
tail = max(4,head-26)
d = tail+copy*.5
u0 = (d-tail)/max(1,head-tail)
dx = cos(a)*d
dy = -size+sin(a)*d
visible = dx<=114 && d<=head
alpha = if(u0>.3,1,u0/.3)
index = if(u0>.85,0,if(u0>.5,1,2))`);
    const pellets=add('particle_paint','Hot trails',[tails],{shape:'Pixel',...inks([W,C[6],C[4]])});
    doc.nodes[pellets-1].screenDither=true;
    const heads=rule('Leading points',lead,paths+`
dx = cos(a)*head
dy = -size+sin(a)*head
visible = dx<114
glow = .5
index = 0`);
    const glints=light('Pellet highlights',heads,4,[C[6]]);
    const sparks=rule('Spark cone',emit('Hot sparks',16),`
j = 62+id*4
a = -.55+1.1*rngAt(seed,j)
v = 180+280*rngAt(seed,j+1)
dx = 4
dy = -size
speedX = cos(a)*v
speedY = sin(a)*v-20
lifeSeconds = .08+(.3-.08)*rngAt(seed,j+2)`);
    const grains=rule('Powder launch',emit('Powder grains',7),`
j = 126+id*4
a = -.5+.8*rngAt(seed,j)
v = 70+130*rngAt(seed,j+1)
dx = 4
dy = -size
speedX = cos(a)*v
speedY = sin(a)*v
lifeSeconds = .4+.5*rngAt(seed,j+2)
swayPhase = rngAt(seed,j+3)*100`);
    const colors=[C[7],C[6],C[4],C[3]];
    const {lines,halos}=sparkStreaks(add,rule,sparks,inks(colors));
    const {powder,heat}=powderGlow(add,rule,inks,light,colors,grains,129);
    const pool=rule('Blast and floor',emit('Light sources',3),clock+`
dx = if(id==0,8,if(id==1,4,10))
dy = if(id==2,0,-size)
scale = if(id==0,46,if(id==1,12,30))/8
glow = pop*if(id==0,.95,if(id==1,.6,.28))
index = id`);
    const lamps=light('Flash lighting',pool,8,[C[4],W,C[4]]);
    doc.output=stack('Blast passes',smoke,shell,shine,flash,pellets,glints,lines,halos,powder,heat,lamps);
    return doc;
  }
  // SMG burst (Patch PixelFX and Sprite Fusion, MIT). Twelve phase-shifted
  // Beat births share the cadence but keep separate smoke and spark streams.
  function smg(E,part,palette,tints={}){
    const C=palette||['#4a1712','#8a1f17','#c9281f','#f2561d','#ff8a2a','#ffc23d','#ffe26b','#fff3a6','#ffffff'];
    const B=tints.brass||['#4a2e10','#8c5c1c','#d9a441','#ffe39a'];
    const S=tints.smoke||['#26222e','#3b3644','#544e5e','#6f6979','#8c8596','#aca5b5','#cbc4d2'];
    const W='#ffffff',seed='smgSeed',origin={origin:'Top left',x:56,y:66,mode:'Beat',period:1000,variation:0};
    const {doc,add,stack}=build(E,'SMG burst · Repeating shots',112,72,56,66,30,C,
      {smgSeed:[6],muzzleHeight:[26],floorPx:[0],rounds:[12]});
    const inks=(colors,key='c')=>Object.fromEntries(colors.map((c,i)=>[key+i,c]));
    const emit=(name,life)=>add('particle_emit',name,[],{...origin,count:12,life},null,{seed,count:'rounds'});
    const repeat=(name,src,repeats)=>add('particle_repeat',name,[src],{repeats});
    const rule=(name,src,code)=>add('particle_rule',name,[src],{size:26},code,{size:'muzzleHeight'});
    const light=(name,src,radiusLight,colors)=>add('particle_paint',name,[src],{shape:'Light',intensity:100,radiusLight,...inks(colors)});
    const puffs=repeat('Two gas jets and one port',emit('Overlapping clouds',2200),3);
    const roll=rule('Haze drift and backlight',puffs,`
j = copy%3
s = mixSeed(mixSeed(mixSeed(seedHash(seed),id),j),3)
t = age-j*.03
k = t/(1.5+.7*rngAt(s,0))
port = j==2
a = rngAt(s,1)
b = rngAt(s,2)
sx = if(port,-12+18*a,(45+55*a)*(1-j*.4))
sy = if(port,-(14+12*b),-(4+12*b))
dx = if(port,-7,3)+sx*(1-exp(-3.2*t))/3.2-(3+4*rngAt(s,3))*t*t+sin(t*2.1+rngAt(s,4)*tau)*t*2.5
dy = -size-if(port,2,0)+sy*(1-exp(-2.4*t))/2.4-.5*(9+7*rngAt(s,5))*t*t
scale = if(port,1,1.2)+(2+2.5*rngAt(s,6))*(1-exp(-1.4*t))
edge = dy-scale+65
visible = t>=0 && k<1 && edge>=1
alpha = min(1,t*10)*pow(max(0,1-k),1.6)*if(port,.24,.34)*min(1,edge/12)
brightness = clamp(.92-k*.6,0,1)
pop = exp(-(fract((time+.0000001)*count)/count+.008)/.035)
warmth = pop*exp(-hypot(dx,dy+size)/9)`);
    const warm=[S[0],mixInk(C[1],S[1],.5),mixInk(C[2],S[2],.4),C[3],C[4],C[5],C[7]];
    const smoke=add('particle_volume','Overlapping haze',[roll],{radius:10,lit:130,density:140,opacity:70,steps:7,...inks(S),...inks(warm,'hot')});
    const toss=rule('Per-shot ejection',emit('Brass births',1000),`
s = mixSeed(mixSeed(seedHash(seed),id),7)
dx = -7
dy = -size-1
speedX = -(18+30*rngAt(s,0))
speedY = -(85+50*rngAt(s,1))
turnRate = if(rngAt(s,2)<.5,-1,1)*(20+12*rngAt(s,3))
bearing = rngAt(s,4)*tau`);
    const flight=add('particle_slide','Tumble and settle',[toss],{},null,{floorY:'floorPx'});
    const facets=rule('Turn and fade',repeat('Three tones and a glint',flight,4),`
dx = cos(rotation)*if(copy==3,.5,copy-1)
dy = floor((y-.5)+if(copy==3,-1,sin(rotation)*(copy-1)))-y
visible = copy<3 || (hitAge>=0 && hitAge<.07)
alpha = if(copy==3,1,(1-age)/.25)
index = copy`);
    const brass=add('particle_paint','Casing metal',[facets],{shape:'Pixel',...inks([...B.slice(1),W])});
    doc.nodes[brass-1].screenDither=true;
    const contact=rule('Floor strikes',flight,`
dy = -.5
visible = hitAge>=0 && hitAge<.07
glow = .55*(1-hitAge/.07)
index = 0`);
    const shine=light('Brass reflection',contact,5,[B[3]]);
    const rays=repeat('Core, spike and side jets',emit('Flashes',67),9);
    const flare=rule('Rotating flash lobes',rays,jetGeometry(true));
    const flash=add('particle_lobes','Flame profile and rim',[flare],inks([W,C[7],C[6],C[3],C[7],C[6],C[4],C[2]]));
    const grains=repeat('Three sparks and two grains',emit('Ignition',300),5);
    const stream=`
j = copy%5
s = mixSeed(mixSeed(mixSeed(seedHash(seed),id),j),11)
k = 1-age/((.05+.11*rngAt(s,0))*if(j>2,1.8,1))`;
    const flightRule=rule('Damped flight',grains,stream+`
a = -.3+.6*rngAt(s,1)
v = (170+210*rngAt(s,2))*if(j>2,.5,1)
sx = cos(a)*v
sy = sin(a)*v
e = exp(-2.2*age)
t = (1-e)/2.2
fall = 420/2.2
dx = 2+sx*t
dy = -size+fall*age+(sy-fall)*t
speedX = sx*e
speedY = fall+(sy-fall)*e
visible = k>0`);
    const segments=repeat('Back and front strokes',flightRule,2);
    const strokes=rule('Streak lengths and colors',segments,stream.replace('copy%5','floor(copy/2)')+`
v = hypot(vx,vy)
len = if(j>2,0,min(9,1+v*.011))
d = if(copy%2,.45,1)
ax = vx/v*len
ay = vy/v*len
sx = floor(x-ax*d)
sy = floor(y-ay*d)
dx = sx+.5-x
dy = sy+.5-y
endX = floor(x-if(copy%2,0,ax*.4))-sx
endY = floor(y-if(copy%2,0,ay*.4))-sy
index = if(j>2,if(k>.5,1,2),if(copy%2==0 && k<=.5,3,if(k>.6,0,if(k>.3,1,2))))`);
    const colors=[C[7],C[6],C[4],C[3]];
    const lines=add('particle_paint','Streaks and powder',[strokes],{shape:'Line',...inks(colors)});
    const heat=rule('Glowing spark heads',flightRule,stream+`
visible = j<3
index = if(k>.6,0,if(k>.3,1,2))
glow = .45*k`);
    const halos=light('Spark glow',heat,3,colors);
    const pool=rule('Pop, core and floor',repeat('Three light passes',emit('Pulses',150),3),`
dx = if(copy==0,4,2)
dy = if(copy==2,0,-size)
scale = if(copy==0,26,if(copy==1,7,12))/4
glow = exp(-(age+.008)/.03)*if(copy==0,.8,if(copy==1,.45,.16))
index = copy`);
    const lamps=light('Flash lighting',pool,4,[C[4],W,C[4]]);
    doc.output=stack('Stream passes',smoke,brass,shine,flash,lines,halos,lamps);
    return doc;
  }
  // Plasma shot, Patch PixelFX and Sprite Fusion (MIT). Reconstruct the
  // same eleven births for the density field, bright tips and point lights.
  function plasma(E,part,palette){
    const C=palette||['#061a1c','#0b3b34','#0f6a4a','#18a05a','#3fd46a','#8cf57e','#d6ffc4','#ffffff'];
    const {doc,add,stack,particles}=build(E,'Plasma shot · Churning core',144,60,108,30,24,C,
      {plasmaSeed:[3],plasmaRadius:[6],plasmaSpeed:[200]});
    const seed='plasmaSeed',knobs={size:6,amount:200},bind={size:'plasmaRadius',amount:'plasmaSpeed'};
    const emit=(name,count,mode='Array')=>add('particle_emit',name,[],{mode,count,origin:'Top left',x:108,y:30},null,{seed});
    const rule=(name,src,code)=>add('particle_rule',name,[src],knobs,code,bind);
    const phase='w0 = tau*stepTime/.8';
    const trail=particles('Cooling wave',{count:88},seed,knobs,phase+`
j = floor(id/2)
u0 = j/44
dx = -size*3.2-j
dy = sin(dx*.2+w0*2)*(.3+u0*1.8)+id%2
visible = id%2==0 || u0<.3
alpha = if(u0<.55,1,(1-u0)/.45)
index = if(id%2,if(u0<.15,1,2),if(u0<.2,0,if(u0<.45,1,2)))`,bind,
      {shape:'Pixel',intensity:0,c0:C[6],c1:C[5],c2:C[4]});
    const drops=`
s = mixSeed(seedHash(seed),j)
cycleSeed = mixSeed(s,911)
t = ((stepTime-rngAt(cycleSeed,0)*.8)%.8+.8)%.8
k = t/(.34+(.5-.34)*rngAt(cycleSeed,1))
pull = 450+350*rngAt(s,0)
tx = -size*2.9-.5*pull*t*t-16*rngAt(s,1)*t
ty = sin(w0*2-5.4+t*12)*2+(-30+60*rngAt(s,2))*t*(.4+t)
rad = size*(.3+.18*rngAt(s,3))*(1-k*.6)`;
    const cloud=rule('Body, knots, neck and falling beads',emit('Plasma centers',21,'Timed array'),phase+`
j = id-10`+drops+`
knot = id-1
a = w0*if(knot==0,2,if(knot==1,-3,5))+knot*tau/3
d = size*(.5+.1*sin(w0*3+knot*2))
i = id-3
r = size*(.62-i*.08)
visible = id<10 || k<1
worldAge = if(id<10,-1,t)
dx = if(id==0,0,if(id<4,cos(a)*d-.4,if(id<10,-size*(.5+i*.42),tx)))
dy = if(id==0,0,if(id<4,sin(a)*d*.8,if(id<10,sin(w0*2-i*.9)*(.3+i*.28),ty)))
scale = if(id==0,size,if(id<4,size*.32,if(id<10,r,rad)))/2
brightness = if(id<4,1,if(id<10,.96-i*.05,.97*(1-k*.75)))
coreStrength = if(id==0,.8,if(id<4,1,if(id<10,sqrt(max(0,(5.2-i*.65)*.3))/r,sqrt(max(0,1-k*1.3)*7*.3)/rad)))`);
    const skin=add('particle_metaballs','Skin, inner heat and white core',[cloud],{
      ...Object.fromEntries(C.map((c,i)=>['c'+i,c]))},null,{left:'floor(-plasmaRadius*2.6-60)',boost:'plasmaRadius*3'});
    doc.nodes[skin-1].screenDither=true;
    const loops=emit('Crackling arcs',3);
    const segments=add('particle_repeat','Six edges and a tip',[loops],{repeats:7});
    const arcs=`
s = mixSeed(mixSeed(seedHash(floor(stepTime*30+.000001)),id),seed)
a = -2.3+4.6*rngAt(s,0)
span = (.45+.45*rngAt(s,1))*if(rngAt(s,2)<.5,-1,1)
peak = 1.5+2*rngAt(s,3)
angle(u0) = a+span*u0/6
rad(u0) = size+.6+peak*sin(pi*u0/6)+if(u0%6,rngAt(s,u0+3)-.5,0)
ax(u0) = cos(angle(u0))*rad(u0)-.4
ay(u0) = sin(angle(u0))*rad(u0)*.92`;
    const arc=rule('Jitter along each arc',segments,arcs+`
i = if(copy==6,3,copy)
j = if(copy==6,3,copy+1)
dx = floor(ax(i))+.5
dy = floor(ay(i))+.5
endX = floor(ax(j))-floor(dx)
endY = floor(ay(j))-floor(dy)
index = if(copy==6,0,if(id,2,1))`);
    const corona=add('particle_paint','Corona',[arc],{shape:'Line',c0:'#ffffff',c1:C[6],c2:C[5]});
    const points=rule('Arc centers',loops,arcs+`
dx = ax(3)
dy = ay(3)
glow = .4
index = 0`);
    const glint=add('particle_paint','Arc light',[points],{shape:'Light',c0:C[5],radiusLight:6,intensity:100});
    const rays=particles('Rim rays',{count:4},seed,knobs,`
s = mixSeed(mixSeed(seedHash(floor(stepTime*30+.000001)),id+9),seed)
a = -2.2+4.4*rngAt(s,0)
len = 1.5+2.5*rngAt(s,1)
dx = cos(a)*(size+1)-.4
dy = sin(a)*(size+1)*.92
endX = cos(a)*len
endY = sin(a)*len
index = id%2`,bind,{shape:'Line',intensity:0,c0:C[5],c1:C[4]});
    const births=add('particle_emit','Eject sparks',[],{origin:'Top left',x:108,y:30,mode:'Beat',count:14,life:120,variation:180},null,{seed:'plasmaSeed+5'});
    const flight=rule('Drag through air',births,`
a = -2.4+4.8*r0
v = 60+70*r1
air = amount*.7
e = exp(-4*age)
d = (1-e)/4
dx = cos(a)*(size+1)+cos(a)*v*d-air*age
dy = sin(a)*(size+1)+sin(a)*v*d
speedX = cos(a)*v*e-air
speedY = sin(a)*v*e
visible = dx> -102 && abs(dy)<26
index = if(progress<.4,0,if(progress<.7,1,2))
glow = .4*(1-progress)`);
    const inks={c0:'#ffffff',c1:C[6],c2:C[5],c3:C[3]};
    const halos=add('particle_paint','Spark light',[flight],{...inks,shape:'Light',radiusLight:3,intensity:100});
    const taps=add('particle_repeat','Head and tail',[flight],{repeats:2});
    const lines=add('particle_rule','Velocity streaks',[taps],{size:6,rate:15},sparkSegments);
    const sparks=add('particle_paint','Motes',[lines],{...inks,shape:'Line'});
    const pool=particles('Pulsing heart',{count:3},seed,knobs,phase+`
dx = if(id==0,-2,if(id==1,0,1))
scale = if(id==0,34,if(id==1,16,7))/8
glow = (.85+.15*sin(w0*4))*if(id==0,.8,if(id==1,.35,.3))
index = id`,bind,{shape:'Light',radiusLight:8,c0:C[3],c1:C[4],c2:C[6]});
    const shaft=particles('Luminous tail',{},seed,knobs,`
dx = -size
endX = -size*3.6
index = 0
glow = .3`,bind,{shape:'Light segment',radiusLight:7,c0:C[3]});
    const beads=rule('Tearing droplets',emit('Drop highlights',11,'Timed array'),phase+'\nj = id'+drops+`
visible = k<1 && tx>=-102
worldAge = t
dx = tx
dy = ty
scale = (3+rad*2)/4
glow = .6*(1-k)
index = 0`);
    const highlights=rule('Glitter as drops break free',beads,phase+'\nj = id'+drops+`
visible = k<.6 && tx< -size*3.5
index = if(k<.3,0,1)`);
    const tips=add('particle_paint','Bright tips',[highlights],{shape:'Pixel',c0:C[7],c1:C[6]});
    const lights=add('particle_paint','Drop lights',[beads],{shape:'Light',radiusLight:4,intensity:100,c0:C[2]});
    doc.output=stack('Plasma passes',trail,skin,corona,glint,rays,sparks,halos,pool,shaft,tips,lights);
    return doc;
  }
  // Cannonball, adapted from Patch PixelFX / Sprite Fusion (MIT).
  // The first 34 puffs are followed by births sampled along the ball path.
  function cannon(E,part,palette,tints={}){
    const C=palette||['#4a1712','#8a1f17','#c9281f','#f2561d','#ff8a2a','#ffc23d','#ffe26b','#fff3a6','#ffffff'];
    const S=tints.smoke||['#3a3542','#55505e','#736d7c','#938d9b','#b3adba','#d2cdd6','#ece8ee'];
    const IR=tints.iron||['#141218','#2c2a34','#4c4a58','#8a8898'];
    const W='#ffffff',seed='cannonSeed',origin={origin:'Top left',x:48,y:102,mode:'Burst',clock:'120 Hz substeps',life:3800,variation:0};
    const {doc,add,stack,surface}=build(E,'Cannonball · Iron and smoke',208,116,48,102,114,C.slice(0,8),
      {cannonSeed:[4],boreHeight:[12],boreAngle:[-32],ballSpeed:[330],floorPx:[0]});
    doc.loop=false;
    const inks=(colors,key='c')=>Object.fromEntries(colors.map((c,i)=>[key+i,c]));
    const emit=(name,count)=>add('particle_emit',name,[],{...origin,count},null,{seed});
    const bind={size:'boreHeight',rate:'boreAngle',amount:'ballSpeed'};
    const rule=(name,src,code)=>add('particle_rule',name,[src],{size:12,rate:-32,amount:330},code,bind);
    const light=(name,src,radiusLight,colors)=>add('particle_paint',name,[src],{shape:'Light',intensity:100,radiusLight,...inks(colors)});
    const ballistics=`
dx = 4
dy = -size
speedX = cos(rate/100)*amount
speedY = sin(rate/100)*amount`;
    const sources=rule('Trail launch',emit('Smoke sources',35),ballistics);
    const path=add('particle_distance','Two-pixel spacing',[sources],{carrier:34,minX:24,maxX:149,offset:686});
    const random=`
jet = id<34
j = if(jet,176+id*15,randStart)
u0 = rngAt(seed,j)
u1 = rngAt(seed,j+1)
u2 = rngAt(seed,j+2)`;
    const launch=rule('Bore smoke and ball wisps',path,random+`
a = rate/100+(-.4+.75*u0)
v = (40+220*u1)*if(id<12,1.1,.75)
dx = if(jet,2+6*u2,-3)
dy = if(jet,-2+4*rngAt(seed,j+3),0)
speedX = if(jet,cos(a)*v,-vx*.04)
speedY = if(jet,sin(a)*v,-vy*.04)
lifeSeconds = if(jet,2.7+.8*rngAt(seed,j+6),.7+.4*u1)
dragRate = if(jet,2.2+rngAt(seed,j+9),2)
accelY = if(jet,-(7+6*rngAt(seed,j+10)),-5)
turnRate = if(jet,-1.2+1.6*rngAt(seed,j+12),0)
delaySeconds = if(jet,.05*rngAt(seed,j+13),0)
swayPhase = if(jet,rngAt(seed,j+14),u2)*100`);
    const rising=add('particle_drift','Turbulent lift',[launch]);
    const swell=rule('Expansion and warmth',rising,random+`
pop = exp(-(stepTime+.008)/.06)
small = if(jet,3+1.5*rngAt(seed,j+4),1)
big = if(jet,9+7*rngAt(seed,j+5),(2.5+1.1*u0)*(1-bornTime))
scale = (small+(big-small)*(1-exp(-if(jet,1.5+.9*rngAt(seed,j+11),2)*age)))/2
alpha = if(jet,.6+.15*rngAt(seed,j+7),.5*(1-bornTime))*min(1,age*30)*pow(1-progress,1.3)
brightness = if(jet,.9+.1*rngAt(seed,j+8),.95)*(1-progress*.5)
warmth = jet*exp(-age*5)*(.2+pop*1.3)`);
    const warm=[S[0],mixInk(C[1],S[1],.5),mixInk(C[2],S[2],.45),C[3],C[4],C[6],C[7]];
    const smoke=add('particle_volume','Gunsmoke',[swell],{density:135,lit:130,steps:7,...inks(S),...inks(warm,'hot')});
    const sparks=rule('Wide and narrow spark cones',emit('Spark births',32),`
j = 16+4*id
fast = id<22
a = rate/100+if(fast,-.45+.9*rngAt(seed,j),-.3+.6*rngAt(seed,j))
v = if(fast,140+240*rngAt(seed,j+1),70+100*rngAt(seed,j+1))
dx = 6
dy = -size
speedX = cos(a)*v
speedY = sin(a)*v
lifeSeconds = if(fast,.1+(.4-.1)*rngAt(seed,j+2),.5+.4*rngAt(seed,j+2))`);
    const colors=[C[7],C[6],C[4],C[3]];
    const {lines,halos}=sparkStreaks(add,rule,sparks,inks(colors));
    const grains=rule('Wadding launch',emit('Burning grains',8),`
j = 144+id*4
a = rate/100+(-.5+.8*rngAt(seed,j))
v = 40+70*rngAt(seed,j+1)
dx = 8
dy = -size
speedX = cos(a)*v
speedY = sin(a)*v
lifeSeconds = .7+.7*rngAt(seed,j+2)
swayPhase = rngAt(seed,j+3)*100`);
    const rise=add('particle_drift','Wadding turbulence',[grains],{wind:45,axis:'Cosine',rateX:23,lift:30,wave:20,drag:160});
    const cooling=rule('Grain flicker',rise,`
k = 1-progress
visible = k>=.25 || sin(stepTime*40+rngAt(seed,147+4*id)*100)>=0
index = if(k>.6,0,if(k>.3,1,2))
glow = .35*k`);
    const heat=light('Powder glow',cooling,5,colors);
    const pair=add('particle_repeat','Two cells per grain',[cooling],{repeats:2});
    const tails=rule('Dark trailing edge',pair,`
dy = copy
index = if(copy,3,if(progress<.4,0,if(progress<.7,1,2)))`);
    const grit=add('particle_paint','Grains',[tails],{...inks(colors),shape:'Pixel'});
    const shot=rule('Initial velocity',emit('Iron ball',1),ballistics);
    const fly=add('particle_bounce','Gravity',[shot],{ticks:120,gravity:260,dragX:0,floorY:2048});
    const visible=rule('Ball heat',fly,`
visible = x<=157 && y>=-99
glow = .45*(1-stepTime/.5)
index = 0`);
    const halo=light('Hot skin',visible,6,[C[4]]);
    const circles=add('particle_repeat','Three iron bands',[visible],{repeats:3});
    const discs=rule('Lit crescent',circles,`
dx = if(copy==2,-.7,0)
dy = dx
scale = if(copy==0,3.2,if(copy==1,2.6,1.8))
index = copy`);
    const iron=add('particle_paint','Iron',[discs],{shape:'Disc',radius:1,...inks(IR)});
    const shine=rule('Highlight positions',circles,`
dx = if(copy==0,-1,if(copy==1,-2,1.5))
dy = if(copy==0,-1.5,if(copy==1,-1,1))
index = if(copy<2,0,if(stepTime<.3,1,2))`);
    const highlights=add('particle_paint','Glints',[shine],{shape:'Pixel',...inks([IR[3],C[5],IR[2]])});
    const flare=rule('Ground clipped flare',emit('Spike and rays',9),`
f = if(stepTime<1/30,1,if(stepTime<2/30,2,3))
k = if(f==1,1,if(f==2,1.15,.8))*1.3
i = id-2
a = if(id<2,0,if(i<3,-1,1)*(.4+i%3*.45+rngAt(seed,i+1)*.2))
bearing = rate/100+a
down = sin(bearing)
len = (8+rngAt(seed,i+7)*7)*k*if(f==3,.7,1)
off = if(id==0,0,if(id==8,.5,2))
dx = 4+cos(rate/100)*off
dy = -size+sin(rate/100)*off
visible = stepTime<3/30
velocity = if(id==8,0,if(id==0,12*k,if(id==1,(24+rngAt(seed,0)*8)*k,if(down>.1,min(len,(size-3)/down),len))))
scale = if(id==8,1.6,if(id==0,5,if(id==1,2.2,1.6))*k)
rampMix = if(id==8,.625,if(id==0,.55,if(id==1,.4,.25)))
swayPhase = f-seed
index = (f-1)*4`);
    const flash=add('particle_lobes','Burning gas',[flare],inks([W,C[7],C[6],C[3],C[7],C[6],C[4],C[2],C[5],C[4],C[3],C[1]]));
    const ring=surface('Ignition ring',{c0:W,c1:C[7]},`
d = hypot(x-7,y+size+1)
index = if(d>=6.5,1,0)
alpha = stepTime<1/30 && d<=7.5`,{size:'boreHeight'});
    const lightRule=rule('Flash decay',emit('Flare and floor',3),`
k = 1-stepTime/if(id==0,.35,.08)
visible = id==2 || k>0
dx = if(id==0,12,if(id==1,6,14))
dy = if(id==0,-size-2,if(id==1,-size,0))
scale = if(id==2,22,if(id==0,44,18)*(.55+.45*k))/8
glow = if(id==2,.25*exp(-(stepTime+.008)/.06),if(id==0,1,.9)*k*k)
index = id`);
    const lamps=light('Ignition lights',lightRule,8,['#ffb060',W,C[4]]);
    doc.output=stack('Cannon passes',smoke,lines,halos,grit,heat,iron,highlights,halo,flash,ring,lamps);
    return doc;
  }
  // Rocket (Patch PixelFX and Sprite Fusion, MIT). The two color stamps
  // split the bundled pixelShape into independently editable materials.
  function rocket(E,part,palette,tints={}){
    const F=palette||['#4a1712','#8a1f17','#c9281f','#f2561d','#ff8a2a','#ffc23d','#ffe26b','#fff3a6','#ffffff'];
    const A=tints.paint||['#3a0d14','#7c1a22','#bd2f2c','#ec5a45','#ff9b7e'];
    const M=tints.metal||['#0f0d16','#25243a','#3e4058','#61667f','#8e97b0','#c4cce0','#f2f6ff'];
    const S=tints.smoke||['#26222e','#3d3846','#5a5463','#7e7887','#a7a1ad','#d0cad2','#f1ecee'];
    const {doc,add,stack,surface}=build(E,'Rocket · Jet and wake',288,76,252,42,36,F.slice(1),
      {rocketSeed:[5],airSpeed:[120]});
    const inks=(colors,key='c')=>Object.fromEntries(colors.map((c,i)=>[key+i,c]));
    const emit=(name,count,life,variation,seed)=>add('particle_emit',name,[],{
      origin:'Top left',x:252,y:42,mode:life?'Beat':'Array',period:1200,count,life:life||1200,variation},null,{seed});
    const rule=(name,src,code)=>add('particle_rule',name,[src],{amount:120},code,{amount:'airSpeed'});
    const light=(name,src,radiusLight,colors)=>add('particle_paint',name,[src],{shape:'Light',intensity:100,radiusLight,...inks(colors)});
    const bob='by = round(sin((stepTime-age)/1.2*tau)*.62)';
    const smoke=rule('Height, drift and cooling',emit('Puffs',66,1100,350,'rocketSeed+1'),bob+`
s = mixSeed(seedHash(seed),id)
travel = (1-exp(-3*age))/3
dx = -14-22*(.62+.18*r0)-(75+30*r2)*travel-amount*age
dy = by+(-1+2*r1)+(-20+40*r3)*travel-.5*(6+10*r4)*age*age+sin(age*2.3+r5*tau)*age*2
rad = 2.2+.8*r6+(if(r7<.25,14,8)+5*rngAt(s,8)-2.6)*(1-exp(-2.2*age))
visible = dx-rad>=-249
scale = rad/3
alpha = min(1,age*16)*pow(1-progress,1.25)*.68*smooth(-250,-210,dx-rad)
brightness = clamp(.95-progress*.75+(-.08+.16*rngAt(s,9)),0,1)
warmth = exp(-age*(3.5+2.5*rngAt(s,10)))`);
    const warm=[mixInk(F[0],S[0],.5),mixInk(F[1],S[1],.45),mixInk(F[2],S[2],.35),F[3],F[4],F[6],F[7]];
    const plume=add('particle_volume','Lit smoke',[smoke],{density:130,lit:150,steps:7,radius:30,...inks(S),...inks(warm,'hot')});
    const grain=rule('Cooling and flicker',emit('Embers',9,600,500,'rocketSeed+4'),bob+`
t = (1-exp(-2.5*age))/2.5
dx = -14-22*.6-(40+80*r0)*t-amount*age
dy = by-3.2*age+(-40+70*r1+3.2)*t
k = 1-progress
visible = dx>=-248 && (k>=.3 || rand(floor(stepTime*30+.000001),floor(r2*1000))>=.5)
index = if(k>.6,0,if(k>.3,1,2))
glow = .35*k`);
    const embers=[F[6],F[4],F[2]];
    const specks=add('particle_paint','Cinders',[grain],{...inks(embers),shape:'Pixel'});
    const sparkLight=light('Cinder glow',grain,3,embers);
    const fire=rule('Falling flames',emit('Detached gas',30,80,80,'rocketSeed+3'),bob+`
t = (1-exp(-4*age))/4
dx = -14-22*(.6+.3*r0)-(10+40*r2)*t-amount*age
dy = by+(-1.5+3*r1)-7.5*age+(-12+24*r3+7.5)*t`);
    const circles=add('particle_repeat','Rim and center',[fire],{repeats:2});
    const discs=rule('Concentric drops',circles,`
rad = (1.2+r4)*(1-progress*.6)
dx = copy*rad*.25
dy = -copy*rad*.1
scale = if(copy,rad*.65,rad)
index = 7-floor(pow(progress,.7)*4)-if(copy,0,2)`);
    const tongues=add('particle_ink','Hot gas',[discs],{...inks(F.slice(0,8)),shape:'Disc'});
    const decay=rule('Gas light falloff',fire,`
scale = ((1.2+r4)*(1-progress*.6)*2.4+2)/4
glow = .2*(1-progress)
index = 3-floor(pow(progress,.7)*4)`);
    const flameLight=light('Gas light',decay,4,F.slice(4,8));
    function wake(long){
      const src=long?emit('Long sparks',8,500,300,'rocketSeed+6'):emit('Short sparks',30,180,270,'rocketSeed+2');
      const flight=rule('Drag and gravity',src,bob+`
sx = -(${long?'10+70':'20+170'}*r2)
sy = ${long?'-60+70':'-80+130'}*r3
drag = ${long?1.8:2.6}
fall = ${long?170:160}/drag
e = exp(-drag*age)
t = (1-e)/drag
dx = -14-(${long?'4+13.6':'2+13.4'}*r0)+sx*t-amount*age
dy = by+(${long?'-1+2':'-1.5+3'}*r1)+fall*age+(sy-fall)*t
speedX = sx*e-amount
speedY = fall+(sy-fall)*e
visible = dx> -240
index = if(progress<.4,0,if(progress<.7,1,2))
glow = ${long?.5:.45}*(1-progress)`);
      const colors=[F[7],F[6],F[4],F[3]];
      const taps=add('particle_repeat','Head and tail',[flight],{repeats:2});
      const path=add('particle_rule','Velocity streaks',[taps],{size:9,rate:22},sparkSegments);
      return [add('particle_paint','Streaks',[path],{shape:'Line',...inks(colors)}),light('Hot tips',flight,3,colors)];
    }
    const short=wake(false),long=wake(true);
    const pulse=`
fr = floor(stepTime*30+.000001)
by = round(sin(stepTime/1.2*tau)*.62)
fl = .84+.32*hash3(fr,seed,1)`;
    const jet=surface('Exhaust cone and shock diamonds',{extentX:44,extentY:9},pulse+`
j = 22*fl
wob = .92+.16*hash3(fr,seed,2)
g = fr+seed*31
u0 = -14-x
q = u0/j
qq = clamp(q,0,1)
v0 = abs(y-by-.5)
half = (2.6+2.4*pow(qq,.7))*(1-qq*qq)*wob
m = half-v0+(rand(floor(x)*7+floor(y)*131,g)-.5)*.9*min(1,.25+q*2)
dist(i,d) = if(d>j*.72,2,abs(u0-d)/(1.9-i*.15)+v0/(1.7-i*.25))
diamond(i) = dist(i,3.6+i*4.3+(hash3(g,i,41)-.5)*.7)
d = min(diamond(0),min(diamond(1),diamond(2)))
lvl = (1-v0/max(.6,half))*(1-pow(qq,1.5))
heat = if(lvl>.62,if(u0<3,6,4),if(lvl>.38,4,if(lvl>.16,3,2)))
core = if(u0<1.6 && v0<1.6,7,heat)
index = if(m<.5,if(q<.45,2,1),if(d<.55,7,if(d<1 || diamond(3)<1,6,core)))
alpha = u0>=0 && q<=1.05 && m>=-.5`,{seed:'rocketSeed'});
    const stamp=(name,colors,rows)=>add('pixel_stamp',name,[],{origin:'Top left',x:237,y:33,...inks(colors)},rows,
      {y:'base+round(sin(frame/36*6.283185307179586)*0.62)'});
    const hull=stamp('Hull, seam and fins',['#100d17',...M.slice(1)],`
..............................
..000.........................
.04450........................
.044450.......................
.0333350......................
.0333335000000000000000.......
0.2044..4444344444444..00.....
0.2366..6666466666666....00...
0.1355..5555455555555......00.
0.1244..4444344444444........0
0.1233..3333233333333......00.
0.1222..2222122222222....00...
0.1011..1111111111111..00.....
.0222223000000000000000.......
.0222230......................
.011130.......................
.01130........................
..000.........................
..............................`);
    const trim=stamp('Paint, bell and highlights',[...A,'#ffffff',F[5],F[8]],`
..............................
..............................
..............................
..............................
..............................
..............................
.6....33.............33.......
.6....44.............4554.....
.7....44.............444444...
.7....33.............33333334.
.7....22.............222222...
.6....11.............1111.....
.6....00.............00.......
..............................
..............................
..............................
..............................
..............................
..............................`);
    const glow=rule('Jet pulse',emit('Body lights',4,0,0,'rocketSeed'),pulse+`
dx = if(id==0,-42,if(id==1,-24,if(id==2,-15,-11)))
dy = by+if(id<2,0,if(id==2,.5,5))
scale = if(id==0,26,if(id==1,60,if(id==2,8,12)))/8
glow = if(id==0,.24*fl,if(id==1,.28*fl,if(id==2,.45,.22*fl)))
index = id==2`);
    const lamps=light('Nozzle and pool',glow,8,[F[4],F[7]]);
    const shaft=rule('Jet reach',emit('Flame axis',1,0,0,'rocketSeed'),pulse+`
dx = -17
dy = by+.5
endX = 3-22*fl*.9
glow = .2
index = 0`);
    const shaftLight=add('particle_paint','Flame light',[shaft],{shape:'Light segment',intensity:100,radiusLight:11,c0:F[4]});
    doc.output=stack('Rocket passes',plume,specks,sparkLight,tongues,flameLight,...short,...long,jet,hull,trim,lamps,shaftLight);
    return doc;
  }
  // Bubble rims and surface adapted from Patch PixelFX and Sprite Fusion
  // (MIT, see pixelfx/NOTICE.md). Color, light and the vent are independent.
  function bubbles(E,part,palette){
    const C=palette||['#0a1630','#123063','#1b5596','#2a7fc4','#45a9e3','#86d3f5','#cdf1ff','#ffffff'];
    const white='#ffffff',inks={...Object.fromEntries(C.map((c,i)=>['c'+i,c])),c7:white};
    const {doc,surface,particles,stack,add}=build(E,'Bubbles · Vent and shafts',104,112,52,104,120,C,{bubbleSeed:[4]});
    const clock=`period = frames/fps
ph = stepTime%period/period
surf(u) = -92+sin(u*.13+ph*tau*2)*1.1+sin(u*.051-ph*tau)*1.3
ray(u,v) = max(0,sin((u+(v+92)*.32)*.16+ph*tau)*.6+sin((u+(v+92)*.32)*.07-ph*tau+1)*.4-.35)/.65`;
    const origin={origin:'Top left',x:52,y:104};
    let back;
    if(part!=='front'){
      const haze=surface('Water depth and refracted shafts',{extentX:48},`${clock}
edge = 1-smooth(34,48,abs(x))
depth = (y+92)/92
wet = y>=surf(x) && y<0
s = ray(x,y)*(1-depth*.7)*edge
coatIndex = 1
coatAlpha = if(wet,(.22+.22*depth)*edge,0)
index = 0
alpha = 0
emitIndex = 4
emitPower = if(wet && s>.05,.2*s,0)`);
      const caustic=surface('Floor caustics',{extentX:48},`${clock}
edge = 1-smooth(34,48,abs(x))
c = max(0,1-abs(sin(x*.42+sin(x*.11+ph*tau*2)*2.2))*2.4)
s = ray(x,-2)
row = floor(y)
index = 0
alpha = 0
emitIndex = if(row==-1,5,4)
emitPower = if(s*c*edge>.05 && row>=-2 && row<=0,if(row==-1,.5,if(row==-2,.25,.3))*s*c*edge,0)`);
      const rock=['#141219','#221f2b','#34303f','#4a4558','#655f74','#8a8498'];
      const stoneInk=Object.fromEntries(rock.map((c,i)=>['c'+i,c]));
      const pebbles=[[-9,-1.5,2.4],[-4,-1,1.8],[3.5,-1.2,2.2],[9,-1.4,2.6],[0,-.6,1.4],[-12.5,-.8,1.6]];
      const stones=pebbles.map(([x,y,r],i)=>surface('Vent pebble '+(i+1),{...stoneInk,extentX:17,extentY:6},`
dx = x-(${x})
dy = y-(${y})
d = hypot(dx*1.1,dy)
index = if(d>${r},0,if(dx+dy<-${r}*.6,5,if(dx+dy<${r}*.3,3,2)))
alpha = d<=${r}+.7 && y<=0`));
      const mouths=surface('Three vent openings',{c0:rock[0],extentX:7,extentY:2},`
col = floor(x)
index = 0
alpha = floor(y)==-1 && (col==-5 || col==1 || col==6)`);
      back=stack('Submerged vent',haze,caustic,...stones,mouths);
      if(part==='back'){doc.output=back;return doc;}
    }
    const specks=particles('Drifting specks',{mode:'Array',count:26},'bubbleSeed+7',{},`${clock}
born = rngAt(mixSeed(mixSeed(seedHash(seed),id),911),0)*period
elapsed = ((stepTime%period-born)%period+period)%period
dx = -42+84*r0+sin(elapsed/period*tau+tau*r1)*3
dy = -86+((86*r2+elapsed*4)%86)
s = ray(dx,dy)
tw = sin(elapsed/period*tau*3+tau*r3)
visible = tw>=-.3 || s>=.2
index = if(s>.4,0,if(tw>.6,1,2))
glow = if(s>.4,.25*s,0)`,null,{shape:'Pixel',c0:white,c1:C[5],c2:C[4],radiusLight:3,lightColor:C[5]});
    const births=add('particle_emit','Vent bubbles',[],{...origin,mode:'Array',count:46},null,{seed:'bubbleSeed'});
    const timing=`${clock}
schedule = mixSeed(mixSeed(seedHash(seed),id),911)
born = rngAt(schedule,0)*period
elapsed = ((stepTime%period-born)%period+period)%period
r = if(r0<.7,.5+(1.4-.5)*r1,1.6+(2.6-1.6)*r1)
ascent = 30+9*r+(-4+8*r2)
frequency = 3+3*r3
osc = elapsed*frequency+r4*tau
by = -2-ascent*elapsed
depth = clamp(-by/92,0,1)
bx = if(id%3==0,-5,if(id%3==1,1,6))+(-4+8*r5)*depth+sin(osc)*(.8+r*1.2)*depth
rr = r*(1+.45*depth)
squash = .12*sin(elapsed*frequency*2+r4*tau)*min(1,r/2)
sy = surf(bx)
lit = ray(bx,by)
live = by>sy+rr
since = (sy+rr-by)/ascent
big = rr>=1.4
dome = since<.12 && big
pop = clamp((since-if(big,.12,0))/.2,0,1)
spread = max(1,rr+1+pop*4)`;
    const motion=add('particle_rule','Rise, wobble and swell',[births],{},`${timing}
visible = elapsed<2.2+(3.4-2.2)*rngAt(schedule,1) && (live || since<if(big,.32,.2))
dx = bx
dy = by
speedX = rr
speedY = squash
endX = sy
endY = ascent
brightness = lit
velocity = if(live,if(rr<.9,1,if(rr<1.5,4,124)),if(dome,floor((pi+.01)/(.4/rr))+2,ceil(pi/(.5/spread))+2))`);
    const body=add('particle_plot','Bubble body, refracted flecks and pops',back?[motion,stack('Water and suspended particles',back,specks)]:[motion,specks],inks,`
r = vx
rx = r*(1+vy)
ry = r*(1-vy)
i = round(progress*count)
sy = endDx
rise = y>sy+r
small = r<1.5
lx = (floor(x)+i%11-5+.5-x)/rx
ly = (floor(y)+floor(i/11)-5+.5-y)/ry
d = hypot(lx,ly)*r
inside = d<=r-.6
s = (-lx-ly)/sqrt(2)/max(.01,d/r)
lit = energy
hx = round(x-rx*.45)
hy = round(y-ry*.45)
since = (sy+r-y)/endDy
big = r>=1.4
dome = since<.12 && big
k = clamp((since-if(big,.12,0))/.2,0,1)
spread = max(1,r+1+k*4)
a = if(dome,pi+i*(.4/r),i*(.5/spread))
arc = i<count-if(dome,1,2)
glint = if(dome,i==count-1,big && k<.6 && arc==0)
visible = if(rise,small || if(i<121,d<=r+.5,i==121 || r>=if(i==122,2.5,2)),arc && if(dome,a<=tau+.01,a<pi && sin(a)>.15) || glint)
px0 = if(small,floor(x)+i%2,if(i<121,floor(x)+i%11-5,if(i==123,round(x+rx*.5),hx+(i==122))))
py0 = if(small,floor(y)+floor(i/2),if(i<121,floor(y)+floor(i/11)-5,if(i==123,round(y+ry*.5),hy)))
popX = if(arc,x+cos(a)*if(dome,r,spread),if(dome,x-r*.4,x+if(i==count-2,-2,2)))
popY = if(arc,sy+sin(a)*if(dome,r*.9,spread*.3),if(dome,sy-r*.6,sy-if(i==count-2,2+k*4,3+k*5)))
dx = if(rise,px0+.5,popX)-x
dy = if(rise,py0+.5,popY)-y
blendAlpha = if(rise && small==0 && i<121 && inside,.16+.2*lit,0)
alpha = if(rise || dome || arc==0,1,1.2-k)
medium = 7-i
large = if(i>=121,6+(i==121),if(inside,5,4+2*(s>.45)-(s<-.55)))
index = if(rise,if(r<.9,if(lit>.3,7,5+(r>=.7)),if(small,medium,large)),6+if(dome,arc==0,if(arc,2*(k<.4)-1,0)))`);
    doc.nodes[body-1].screenDither=true;
    const lamps=add('particle_rule','Light through bubbles',[births],{},`${timing}
visible = elapsed<2.2+(3.4-2.2)*rngAt(schedule,1) && live && rr>=.9
dx = bx+if(rr<1.5,.5,0)
dy = by+if(rr<1.5,.5,0)
scale = if(rr<1.5,3,rr*2.4+2)/16
glow = .12+if(rr<1.5,.2,.3)*lit
index = 0`);
    const refraction=add('particle_paint','Bubble halos',[lamps],{shape:'Light',radiusLight:16,c0:C[5],intensity:100});
    const meniscus=particles('Surface line and running glints',{count:96},'bubbleSeed',{},`${clock}
col = id-48
sx = col+.5
dx = col
dy = surf(sx)
edge = 1-smooth(36,48,abs(sx))
tw = sin(sx*.37-ph*tau*3)*sin(sx*.13+ph*tau)>.55
alpha = edge*1.3
index = if(tw,0,1)`,null,{shape:'Pixel',intensity:0,c0:white,c1:C[5]});
    const band=particles('Shadow below the surface',{count:96},'bubbleSeed',{},`${clock}
dx = id-48
sx = dx+.5
dy = surf(sx)+1
alpha = (1-smooth(36,48,abs(sx)))*1.3
index = 0`,null,{shape:'Pixel',intensity:0,c0:C[3]});
    const edgeLight=particles('Surface glow',{count:24},'bubbleSeed',{},`${clock}
dx = id*4-48+.5
dy = surf(dx)+1
tw = sin(dx*.37-ph*tau*3)*sin(dx*.13+ph*tau)>.55
glow = if(tw,.22,.1)*(1-smooth(36,48,abs(dx)))
index = 0`,null,{shape:'Light',radiusLight:7,c0:C[5]});
    doc.output=stack('Water and vent bubbles',body,refraction,meniscus,band,edgeLight);
    return doc;
  }
  // Ricochet, adapted from Patch PixelFX and Sprite Fusion (MIT).
  function ricochet(E,part,palette,tints={}){
    const C=palette||['#4a1712','#c9281f','#f2561d','#ff8a2a','#ffe26b','#fff3a6','#ffffff'];
    const W='#ffffff',soot='#0d0a12',seed='ricochetSeed';
    const {doc,add,stack,surface}=build(E,'Ricochet · Glancing tracer',232,84,64,60,33,C,{ricochetSeed:[8],floorPx:[0]});
    doc.loop=false;
    const emitter=(label,count,start=0)=>add('particle_emit',label,[],{origin:'Top left',x:64,y:60,mode:'Array',clock:'120 Hz substeps',count,start},null,{seed});
    const rule=(label,input,field)=>add('particle_rule',label,[input],{},field);
    const paint=(label,input,params)=>add('particle_paint',label,[input],{radius:1,intensity:0,...params});
    function plot(label,input,params,field){
      const id=add('particle_plot',label,[input],params,field);
      doc.nodes[id-1].screenDither=true;
      return id;
    }
    const time='elapsed = stepTime-.05';
    const skid=`${time}
len = 12*min(1,elapsed/.03)
heat = pow(clamp(1-elapsed/.85,0,1),1.2)`;
    const back=part!=='front',front=part!=='back';
    const layers=[];
    const css=rgb=>'#'+rgb.map(x=>Math.floor(x).toString(16).padStart(2,'0')).join('');
    const stone=[1,3,5].map(i=>parseInt((tints.stone||'#5b5079').slice(i,i+2),16));
    const scale=(c,k)=>c.map(x=>Math.floor(Math.min(255,x*k)));
    const mix=(a,b,k)=>a.map((x,i)=>Math.floor(x+(b[i]-x)*k));
    const white=[255,255,255];
    // The .05-second threshold crosses on substep seven because the
    // accumulated clock is still below .05 at substep six. Births already
    // receive one physics update there, so the replay starts at substep six.
    if(back){
      const ground=rule('Expanding surface gouge',emitter('Gouge pixels',16),skid+`
visible = elapsed>=0
velocity = 2`);
      layers.push(plot('Cooling skid',ground,{c0:soot,c1:C[2],c2:C[3],c3:C[4],c4:C[5],c5:W},skid+`
j = round(progress*count)
i = id-3
temp = heat*(1.15-(id/15)*.6)
dx = i
dy = j
visible = i<=len && (j==0 || (i>-2 && i<len-2 && i%2==0))
alpha = (1-smooth(1.1-.4,1.1-.05,stepTime))*if(j,.7,1)
index = if(j,if(temp>.4,2,0),if(temp>.8,5,if(temp>.55,4,if(temp>.35,3,if(temp>.18,2,if(temp>.08,1,0))))))`));
      const heat=rule('Gouge afterlight',emitter('Skid light',1),skid+`
visible = elapsed>=0 && heat>0
dx = -3
endX = len+3
index = 0
glow = .45*heat`);
      layers.push(paint('Warm skid',heat,{shape:'Light segment',radiusLight:5,intensity:100,c0:C[3]}));
      const dust=rule('Dust launches',emitter('Rear grit cloud',4,42),`
j = 171+7*id
dx = 8*rngAt(seed,j)
dy = -1
speedX = 20+50*rngAt(seed,j+1)
speedY = -(4+12*rngAt(seed,j+2))
lifeSeconds = .25+(.45-.25)*rngAt(seed,j+3)
accelY = -5`);
      const drift=add('particle_bounce','Dust drag and lift',[dust],{ticks:120,gravity:0,dragX:400,dragY:400,floorY:2048});
      const puff=rule('Thinning dust',drift,`
j = 171+7*id
k = 1-progress
scale = (1.2+(2-1.2)*rngAt(seed,j+5))*(.6+(1-k)*.9)
alpha = pow(k,1.3)*.7
rampMix = .1+(.3-.1)*rngAt(seed,j+4)
index = 0`);
      const groundPass=stack('Gouge and afterlight',...layers);
      layers.splice(0,layers.length,add('particle_disc','Dust puffs',[puff,groundPass],{
        c0:css(mix(scale(stone,1.2),[150,140,150],.3)),c1:W
      }));
    }
    if(front){
      const spark=rule('Low and high spark launches',emitter('Spark births',18,42),`
low = id<12
j = 27+6*id-max(0,id-12)
a = -.21+if(low,-.22+(.12-(-.22))*rngAt(seed,j),-.7+(.25-(-.7))*rngAt(seed,j))
v = (260+260*rngAt(seed,j+1))*if(low,1,.7)
dx = -1+3*rngAt(seed,j+2)
dy = -1
speedX = cos(a)*v
speedY = sin(a)*v
lifeSeconds = (.15+(.42-.15)*rngAt(seed,j+3))*if(low,1.3,1)
delaySeconds = if(low,.05*rngAt(seed,j+4),0)`);
      const {lines,halos}=sparkStreaks(add,rule,spark,{c0:C[6],c1:C[5],c2:C[4],c3:C[2]});
      layers.push(lines,halos);
      const gravel=rule('Grit launches',emitter('Seven fragments',7,42),`
j = 129+6*id
a = -pi/2+(-.2+(.9-(-.2))*rngAt(seed,j))
v = 60+110*rngAt(seed,j+1)
dx = 4*rngAt(seed,j+2)
dy = -1
speedX = cos(a)*v
speedY = sin(a)*v
lifeSeconds = .6+(.95-.6)*rngAt(seed,j+3)`);
      const settle=add('particle_bounce','Tumbling grit',[gravel],{ticks:120,offset:199},null,{floorY:'floorPx'});
      const chips=rule('Fragment colors and lifetime',settle,`
visible = 1-progress>.125
velocity = if(id<2,4,1)`);
      const gritColors=[mix(scale(stone,1.35),white,.08),stone,mix(scale(stone,1.55),white,.12)];
      layers.push(plot('Grit facets',chips,Object.fromEntries(gritColors.map(css).map((v,i)=>['c'+i,v])),`
j = round(progress*count)
dx = j%2
dy = floor(j/2)
index = floor(rngAt(seed,133+6*id)*3)
brightness = if(j<2,1,if(j==2,.8,.7))`));
      const flight=`${time}
incoming = elapsed<0
angle = if(incoming,.32,-.21)
head = if(incoming,-(.05-stepTime)*760,4+elapsed*760)
length = if(incoming,22,min(head-2,18+elapsed*200))
k = if(incoming,1,1-elapsed/.2)`;
      const tail=rule('Approach and rebound',emitter('Tracer head',1),flight+`
visible = elapsed<.2
dx = cos(angle)*head
dy = sin(angle)*head-if(incoming,0,1)
velocity = floor(length*2)+1`);
      const starTime=`${time}
first = elapsed<.03
sc = if(first,1,1.25)
th = if(first,1,.55)`;
      const spokes=rule('Three star facet passes',emitter('Directional spokes',27),starTime+`
j = id%9
a = -.21+(j/9)*tau+(-.18+.36*rngAt(seed,j*3))
cb = cos(a-(-.21))
l0 = (6+3*rngAt(seed,j*3+1))*(1+2.6*pow(max(0,cb),3)+.6*pow(max(0,-cb),3))
len = l0*if(sin(a)>.2,.3,1)*if(abs(sin(a-(-.21)))>.6,.65,1)*sc
visible = elapsed>=0 && elapsed<.06
speedX = len
speedY = a
dy = -1
velocity = (floor(len*2)+1)*13`);
      layers.push(plot('Glancing star',spokes,{c0:C[2],c1:C[5],c2:C[4],c3:W,c4:C[1],c5:C[4],c6:C[3],c7:C[5]},starTime+`
j = round(progress*count)
d = floor(j/13)*.5
pass = floor(id/9)
hw0 = (1.4+(1.9-1.4)*rngAt(seed,(id%9)*3+2))*th*(1-d/vx)*min(1,.5+d/3)
hw = if(pass==0,hw0+.8,if(pass==1,hw0,hw0*.45))
off = -hw+(j%13)*.5
visible = off<=hw && (pass<2 || d<=vx*.55)
dx = cos(vy)*d-sin(vy)*off
dy = sin(vy)*d+cos(vy)*off
index = if(pass==0,0,if(pass==1,if(d<vx*.35,2,1),3))+if(first,0,4)`));
      const heartLight=surface('Star heart',{c0:C[4],c1:W,c2:C[3],c3:C[5]},starTime+`
r = 2*sc*sqrt(th)
d = x*x+(y+1)*(y+1)
alpha = elapsed>=0 && elapsed<.06 && d<=(r+.8)*(r+.8)
index = if(first,0,2)+(d<=r*r)`);
      layers.push(heartLight,plot('Hot tracer tail',tail,{c0:W,c1:C[5],c2:C[4],c3:C[2]},flight+`
d = round(progress*count)*.5
q = d/length
dx = -cos(angle)*d
dy = -sin(angle)*d
index = if(q<.12,0,if(q<.45,1,if(q<.75,2,3)))
alpha = if(q<.45,1,k*(1.25-q))`));
      const traceLight=rule('Tracer head decay',tail,flight+`
index = 0
glow = .6*k`);
      layers.push(paint('Tracer light',traceLight,{shape:'Light',radiusLight:9,intensity:100,c0:C[4]}));
      const ringTime=`${time}
g = (elapsed-.02)/.2
r = 5+12*(1-pow(1-g,3))
n = ceil(r*pi*1.3)`;
      const ring=rule('Floor shock radius',emitter('Shock front',1),ringTime+`
visible = g>=0 && g<1
velocity = n+1`);
      layers.push(plot('Half ring',ring,{c0:C[5],c1:C[4],c2:C[3]},ringTime+`
a = -pi+(round(progress*count)/n)*pi
dx = cos(a)*r
dy = -1+sin(a)*r
alpha = 1.15-g
index = if(g<.3,0,if(g<.6,1,2))`));
      const lamps=rule('Impact and fading contact light',emitter('Contact lamps',4),time+`
age0 = (floor(stepTime*120+.001)-6)/120
pop = exp(-elapsed/.045)
k = 1-age0/if(id==2,.25,.06)
visible = elapsed>=0 && if(id<2,pop>.02,k>0)
dy = if(id%2,-1,-2)
index = id
scale = if(id==0,22,if(id==1,8,if(id==2,44,14)*(.55+.45*k)))/8
glow = if(id<2,if(id,.5,.75)*pop,if(id==2,.65,.6)*k*k)`);
      layers.push(paint('Contact glow',lamps,{shape:'Light',radiusLight:8,intensity:100,c0:C[3],c1:W,c2:C[4],c3:W}));
    }
    doc.output=stack('Ricochet passes',...layers);
    return doc;
  }

  // The pressurized stream follows Patch PixelFX and the Sprite Fusion beam
  // (MIT, pixelfx/NOTICE.md). Separate the jet, spray, mist and light.
  function waterJet(E,part,palette){
    const C=palette||['#0a1630','#123063','#1b5596','#2a7fc4','#45a9e3','#86d3f5','#cdf1ff','#ffffff'];
    const white='#ffffff',inks={...Object.fromEntries(C.map((c,i)=>['c'+i,c])),c7:white};
    const {doc,surface,particles,stack,add}=build(E,'Water jet · Spray and mist',188,80,14,32,30,C,{jetSeed:[3],jetLength:[118]});
    const origin={origin:'Top left',x:14,y:32},knobs={size:118},bind={size:'jetLength'};
    const clock=`period = frames/fps
ph = stepTime%period/period
drop(u) = pow(u/size,2)*9
thick(u) = 2.6+5.4*pow(u/size,1.1)`;
    const stream=surface('Banded stream and travelling surges',{...knobs,...inks,extentY:24},`${clock}
u0 = x/size
cy = drop(x)
rough = smooth(.25,1,u0)
sd = ((x-ph*260*2)%130+130)%130-65
w0 = thick(x)+exp(-(sd*sd)/90)*1.4*(1-u0*.5)
wave = tileNoiseX(x*.18-ph*30,if(y<cy,9,3),30,seed+1)
q = (y-cy)/max(.8,w0+wave*2.2*rough)
a = abs(q)
tear = tileNoiseX(x*.12-ph*25,(y-cy)*.25,25,seed+2)<-.9+1.6*smooth(.55,1,u0)
streak = tileNoiseX(x*.06-ph*40,floor(y-cy+20)*1.7,40,seed)
lvl = if(a<.2,0,if(a<.48,1,if(a<.78,2,3)))
shade = clamp(lvl-(streak>.35),0,3)
index = 7-min(3,shade+(q>.4))
alpha = x>=0 && u0<=1 && a<=1 && (u0<=.55 || tear==0)
emitIndex = 5
emitPower = if(alpha && index==7,.12,0)`,{...bind,seed:'jetSeed'});
    const flare=surface('Nozzle flare',{...inks,extentX:6,extentY:6},`${clock}
f = .85+.15*sin(ph*tau*6)
d = x*x+y*y
alpha = d<=pow(4.4*f,2)
index = if(d<=pow(2.2*f,2),7,if(d<=pow(3.4*f,2),6,5))`);
    const nozzle=particles('Nozzle spray',{count:18},'jetSeed',{},`${clock}
f = .85+.15*sin(ph*tau*6)
a = id*.35+ph*tau*2
dx = cos(a)*5.2*f
dy = sin(a)*5.2*f
alpha = .6
index = 0`,null,{shape:'Pixel',intensity:0,c0:C[5]});
    const lamp=particles('Nozzle light',{count:2},'jetSeed',{},`${clock}
scale = if(id==0,3,1)
glow = if(id==0,.6,.4)*(.85+.15*sin(ph*tau*6))
index = id`,null,{shape:'Light',radiusLight:8,c0:C[5],c1:white});
    const beadRule=`
sp = hypot(bvx,bvy)
tail = min(5,sp*.011)
ax = floor(bx-bvx/sp*(tail+1))
ay = floor(by-bvy/sp*(tail+1))
ex = floor(bx-bvx/sp*1.2)
ey = floor(by-bvy/sp*1.2)
length = if(tail>=1,max(abs(ex-ax),abs(ey-ay))+1,0)
visible = shown
dx = bx
dy = by
speedX = bvx
speedY = bvy
endX = length
endY = form
velocity = length+if(form==3,26,if(form==2,4,1))`;
    const beadPlot=`
i = round(progress*count)
n = endDx
form = endDy
sp = hypot(vx,vy)
tail = min(5,sp*.011)
ax = floor(x-vx/sp*(tail+1))
ay = floor(y-vy/sp*(tail+1))
ex = floor(x-vx/sp*1.2)
ey = floor(y-vy/sp*1.2)
sx = ex-ax
sy = ey-ay
step = max(1,n-1)
lineX = ax+sign(sx)*floor(i*abs(sx)/step+.5)
lineY = ay+sign(sy)*floor(i*abs(sy)/step+.5)
j = i-n
cx = floor(x)+j%5-2+.5
cy = floor(y)+floor(j/5)-2+.5
big = if(j==25,floor(x-.7)+.5,cx)
high = if(j==25,floor(y-.7)+.5,cy)
shape = if(form==3,j==25 || pow(cx-x,2)+pow(cy-y,2)<=pow(1.75,2),1)
dx = if(i<n,lineX+.5,if(form==3,big,if(form==2,floor(x)+j%2+.5,x)))-x
dy = if(i<n,lineY+.5,if(form==3,high,if(form==2,floor(y)+floor(j/2)+.5,y)))-y
visible = i<n || shape
shell = if(j==25,7,if(pow(cx-x+.25,2)+pow(cy-y+.25,2)<=pow(1.15,2),6,4))
tone = if(form==3,shell,if(form==2,7-j,if(form<0,8+form,if(sp>160,6,5))))
index = if(i<n,if(i/step<.45,3,if(form>1,5,4)),tone)`;
    function beads(label,count,seed,rule,underlay){
      const emit=add('particle_emit',label+' · Births',[],{...origin,mode:'Array',count},null,{seed});
      const path=add('particle_rule',label+' · Ballistics',[emit],knobs,clock+'\n'+rule+beadRule,bind);
      const plot=add('particle_plot',label+' · Beads and trails',[path,underlay],{...inks,intensity:0},beadPlot);
      doc.nodes[plot-1].screenDither=true;
      return plot;
    }
    const ends=beads('Stream break-up',6,'jetSeed',`
bx = size*.82+((id*13+ph*260)%78)
by = drop(min(bx,size))+if(bx>size,pow((bx-size)/60,2)*10,0)+sin(id*2.1)*1.5
bvx = 260
bvy = 40
form = if(id%3==0,3,2)
shown = bx<size+34`,stack('Jet and nozzle',stream,flare,nozzle,lamp));
    const shower=beads('Airborne spray',70,'jetSeed+3',`
schedule = mixSeed(mixSeed(seedHash(seed),id),911)
born = rngAt(schedule,0)*period
a = ((stepTime%period-born)%period+period)%period
seconds = .2+(.42-.2)*rngAt(schedule,1)
k = a/seconds
f = sqrt(r0)
x0 = size*(.3+.7*f)
y0 = drop(x0)+(-1+2*r1)*thick(x0)
vx0 = (150+120*r2)*(.55+.45*f)
vy0 = (-1+2*r3)*110*f+(-10+30*r4)
bx = x0+vx0*a
by = y0+vy0*a+.5*520*a*a
thin = k>.75
coin = if(thin,r6,r5)
form = if(coin<.45,if(k<.5,-1,-2),if(if(thin,r7,r6)<.2,2,1))
bvx = if(form<0,0,vx0)
bvy = if(form<0,0,vy0+520*a)
shown = a<seconds && bx<=size+50 && by<=40 && by>=-28 && (thin==0 || r5>=(k-.75)*4)`,ends);
    const mistBirths=add('particle_emit','Mist births',[],{...origin,mode:'Array',count:12},null,{seed:'jetSeed+4'});
    const puffs=add('particle_rule','Drifting translucent mist',[mistBirths],knobs,`${clock}
schedule = mixSeed(mixSeed(seedHash(seed),id),911)
born = rngAt(schedule,0)*period
a = ((stepTime%period-born)%period+period)%period
seconds = .7+(1-.7)*rngAt(schedule,1)
k = a/seconds
dx = size*(.7+(1-.7)*r0)+a*(20+25*r1)
dy = drop(min(dx,size))+(-5+10*r2)+a*(4+10*r3)
radius = (3+2*r4)+k*(5+4*r5)
speedX = radius
speedY = (.1+(.18-.1)*r6)*min(1,k/.15)*pow(1-k,1.5)
endX = 2*ceil(radius)+1
velocity = endX*endX
visible = a<seconds`,bind);
    const mist=add('particle_plot','Layered mist',[puffs,shower],{c0:C[6],intensity:0},`
i = round(progress*count)
spread = ceil(vx)
dx = floor(x)+i%endDx-spread+.5-x
dy = floor(y)+floor(i/endDx)-spread+.5-y
d2 = dx*dx+dy*dy
d = sqrt(d2)/vx
visible = d2<=vx*vx
blendAlpha = vy*(1-d*d)
alpha = 0
index = 0`);
    const lights=particles('Light along the stream',{count:52},'jetSeed',knobs,`${clock}
dx = if(id==51,size*.9,id*10)
dy = drop(dx)
visible = id==51 || dx<size
scale = if(id==51,26,14+dx*.1)/16
glow = if(id==51,.22,.26*(1-dx/size*.5))
index = id==51`,bind,{shape:'Light',radiusLight:16,c0:C[4],c1:C[5]});
    doc.output=stack('Pressurized water jet',mist,lights);
    return doc;
  }

  // Halo, Patch PixelFX (MIT). Isolated halo over the stock head profile.
  function halo(E,part,palette){
    const C=palette||['#3b1d2a','#7a3a2c','#c4652e','#f0a040','#ffd25e','#fff0a0','#fffbe0','#ffffff'];
    const white='#ffffff',seed='haloSeed';
    const {doc,add,stack,particles}=build(E,'Halo · Orbiting glint',56,80,28,70,60,C,{haloSeed:[5]});
    const period=`
t = stepTime%2
ph = t/2*tau
y0 = -46-(sin(ph)>.55)
gl = pi/2+ph`;
    const source=(name,count,offset=0)=>add('particle_emit',name,[],{origin:'Top left',x:28,y:70,mode:'Array',count},null,
      {seed:offset?seed+'+'+offset:seed});
    const rule=(name,src,formula)=>add('particle_rule',name,[src],{},formula);
    // The static stock actor supplies the unposed head profile in isolated playback.
    const fringe=['#e4e6ec','#b6b9c3','#2a2b33','#5c5e6a'];
    const profile=[[-5,-30,0,0],[-4,-30,0,1],[-3,-30,1,1],[-2,-36,0,0],[-1,-37,0,0],
      [0,-37,0,0],[1,-37,1,1],[2,-36,2,2],[3,-34,3,3],[5,-30,3,-1]];
    const profileField=column=>profile.reduceRight((expr,entry,i)=>'if(id=='+i+','+entry[column]+','+expr+')','0');
    const hair=add('particle_plot','Stock hair highlights',[source('Hair profile',profile.length)],{
      samples:5,lightColor:C[4],
      ...Object.fromEntries(fringe.flatMap((c,i)=>[['c'+i,mixInk(c,C[6],.45)],['c'+(i+4),mixInk(c,C[5],.18)]]))},`
j = round(progress*count)
dx = ${profileField(0)}
dy = ${profileField(1)}+j
second = ${profileField(3)}
index = if(j==0,${profileField(2)},second+4)
alpha = j==0 || j==1 && second>=0
glow = .3*(1-j/5)`);
    const rim=add('particle_plot','Near and far rim',[source('Halo ellipse',1)],{samples:184,c0:C[4],c1:C[5],c2:C[6],c3:white},period+`
j = round(progress*count)
a = floor(j/2)/92*tau
near = sin(a)>=0
edge = j%2
hot = abs(((a-gl+pi)%tau+tau)%tau-pi)<.3
shimmer = sin(a*3-ph*2)>.7
dx = cos(a)*9.5
dy = y0+sin(a)*2.6+edge
visible = near || edge==0
alpha = if(near,1,.9)
index = if(near,if(edge,if(hot,2,0),if(hot || shimmer,3,2)),if(hot,3,if(shimmer,2,1)))`);
    const annulus=particles('Halo and hidden glint lights',{count:3},seed,{},period+`
dx = if(id==2,cos(gl)*9.5,0)
dy = y0+if(id==2,sin(gl)*2.6,id)
scale = if(id==0,20,if(id==1,9,5))/5
visible = id<2 || sin(gl)<=-.2
glow = if(id==0,.4,if(id==1,.16,.3))
index = id`,{}, {shape:'Light',radiusLight:5,c0:C[4],c1:white,c2:C[6]});
    const glint=particles('Traveling glint',{count:1},seed,{},period+`
dx = cos(gl)*9.5
dy = y0+sin(gl)*2.6+.5
scale = 1.5+2.5*max(0,sin(gl))
visible = sin(gl)>-.2
index = 0
glow = .45`,{}, {shape:'Star',radius:1,c0:white,c1:C[6]});
    const beam=particles('Falling light',{count:1},seed,{},period+`
dy = y0+2
endY = 7
glow = .16
index = 0`,{}, {shape:'Light segment',radiusLight:9,c0:C[4]});
    const cycle=period+`
s = mixSeed(seedHash(seed),id)
cs = mixSeed(s,911)
age0 = ((t-rngAt(cs,0)*2)%2+2)%2
a = rngAt(s,0)*tau`;
    const stars=rule('Stars and lifetimes',source('Star births',6,3),cycle+`
life0 = .3+(.5-.3)*rngAt(cs,1)
k = sin(age0/life0*pi)
d = 1.1+(1.5-1.1)*rngAt(s,1)
dx = cos(a)*9.5*d
dy = y0+sin(a)*2.6*d-(1+3*rngAt(s,2))
visible = age0<life0
scale = 1+2*k
glow = .4*k
index = 0`);
    const twinkles=add('particle_paint','Little stars',[stars],{shape:'Star',radius:1,c0:white,c1:C[6],intensity:100});
    const dust=add('particle_plot','Sifting dust and light',[source('Dust births',16)],{samples:1,c0:C[6],c1:white,lightColor:C[5]},cycle+`
life0 = .8+(1.5-.8)*rngAt(cs,1)
u0 = age0/life0
tw = .6+.4*sin(age0*18+a*7)
k = sin(u0*pi)*tw
dx = cos(a)*9.5*(.8+(1-.8)*rngAt(s,1))+sin(u0*5+a)*1.2
dy = y0+sin(a)*2.6+1+u0*(7+7*rngAt(s,2))
visible = age0<life0
alpha = min(1,k*1.5)
index = tw>.85
glow = .5*k`);
    for(const id of [rim,dust])doc.nodes[id-1].screenDither=true;
    doc.output=stack('Halo, glints and dust',hair,rim,annulus,glint,beam,twinkles,dust);
    return doc;
  }
  return {whirlpool,coin,orb,bolt,gem,heart,burst,impact,scenery,arrow,disc,tracer,sun,keyGlint,eclipse,powerStar,potion,shard,loot,ripples,drip,hit,parry,pistol,shotgun,smg,plasma,cannon,rocket,bubbles,ricochet,waterJet,halo};
})();
if(typeof module!=='undefined')module.exports=FxGraphs;
