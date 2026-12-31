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
  return {whirlpool,coin,orb,bolt};
})();
if(typeof module!=='undefined')module.exports=FxGraphs;
