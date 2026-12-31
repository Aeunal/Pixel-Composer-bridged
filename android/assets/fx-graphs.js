'use strict';
// Editable graph recipes adapted from Patch PixelFX (MIT). Whirlpool's
// spiral and the pickup glints/shadow follow Sprite Fusion, © 2026 Hugo
// Duprez (MIT). See pixelfx/NOTICE.md and the bundled source attributions.
const FxGraphs=(()=>{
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
    // Low to high colors. The white specular is independent of the ramp.
    const colors=Object.fromEntries(C.map((color,i)=>['c'+i,color]));
    // A pure specular is always white. Shared colors resolve to the
    // first matching stop when the edge pass moves along the ramp.
    const indices=C.map((color,i)=>C.findIndex(v=>v.toLowerCase()===(i===7?'#ffffff':color.toLowerCase())));
    const first=indices.reduceRight((rest,k,i)=>k===i?rest:'if(tone=='+i+','+k+','+rest+')','tone');
    const body=add('field_filter','Palette and facet edges',[shape],{...colors,c0:'#ffffff'},`
tone = round(red*255/32)
right = sample(px+1,py,1)
below = sample(px,py+1,1)
edge = (right>0 && right!=green) || (below>0 && below!=green)
base = ${first}
ridge = if(blue,max(1,base-1),min(7,base+1))
index = if(edge && base>0,ridge,if(tone==7,0,tone))
alpha = opacity`);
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
  return {whirlpool,coin,orb,bolt,gem,heart};
})();
if(typeof module!=='undefined')module.exports=FxGraphs;
