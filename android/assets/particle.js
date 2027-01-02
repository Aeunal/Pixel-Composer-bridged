'use strict';
// Deterministic, age-based particle graph. Schedulers, hash, RNG, flight and
// dither conventions follow Patch PixelFX (MIT, see pixelfx/LICENSE).
const Particle=(()=>{
  const F=typeof module==='undefined'?Fields:require('./fields');
  const L=typeof module==='undefined'?Lighting:require('./lighting');
  const active=t=>['particle_emit','particle_motion','particle_bounce','particle_drift','particle_distance','particle_slide','particle_arc','particle_repeat','particle_rule','particle_fan','particle_band','particle_plot','particle_polar','particle_taper','particle_lobes','particle_metaballs','particle_ink','particle_volume','particle_paint','particle_disc'].includes(t);
  const domain={
    expandedLimit:256,
    slots:'id copy count seed x y vx vy age life progress frame frames fps time phase w h ox oy size rate width amount pi tau r0 r1 r2 r3 r4 r5 r6 r7 stepTime rotation hitAge bornTime randStart endDx endDy energy'.split(' '),
    outputs:'dx dy speedX speedY endX endY visible alpha index scale glow bearing velocity turnRate lagTicks rampMix brightness lifeSeconds delaySeconds accelY dragRate swayPhase warmth rimScale coreStrength worldAge'.split(' ')
  };
  const help='One assignment per line. Positions are local to the emitter. For Timed array, worldAge sets seconds since detachment in World particles. Negative or omitted stays attached. age and life in seconds. progress = age/life. r0..r7 are stable per seed, particle and stream. Outputs dx,dy add displacement. speedX,speedY replace velocity. endX,endY are offsets from the new point for Line. visible, alpha, scale and glow multiply. index selects paint colors 0..3 or indexed ink 0..7. Volume uses scale for radius, alpha for density and brightness for tone and warmth for a second palette. Drift accepts dragRate, turnRate, swayPhase, accelY and delaySeconds. Sliding exposes rotation and hitAge (seconds, negative before landing). Integer knobs size, rate, width, amount are formula inputs. Light draws only a halo with radiusLight × scale in the selected palette color. Glint has a white core, dim tips and a centered halo. Spark uses the light controls independently. Pixel center moves the halo by half a pixel on both axes. Floor collision uses lifeSeconds and delaySeconds from the preceding rule, then updates progress from remaining life. accelY adds acceleration alongside drag, after gravity. Arc flight accepts bearing in radians, velocity in px/s, turnRate in rad/s and lagTicks in 120 Hz steps. Parametric plot uses count samples per particle (velocity overrides Samples), progress = sample/count. Its dx, dy locate each pixel. endDx, endDy and energy read the preceding endX, endY and brightness. Particle formulas allow 256 expanded operations. glow adds light to that pixel. A positive blendAlpha writes translucent ink instead of a dithered dot. No image sampling.';
  const presets={
    'Sway':'dy = sin(phase*tau*rate + id)*amount*progress\nscale = 1-progress*0.6',
    'Orbit':'angle = tau*(id/count+phase*rate)\ndx = cos(angle)*size\ndy = sin(angle)*width\nglow = 0.5+0.5*r0',
    'Fountain':'dx = (r0-0.5)*width*age\ndy = age*(age*amount-size)\nscale = 1-progress\nalpha = 1-progress',
    'Flicker':'visible = rand(frame, floor(r0*1000)) >= progress*0.5\nglow = 1-progress'
  };
  const code=n=>n.field??(n.type==='particle_plot'?'dx = cos(progress*tau)*size\ndy = sin(progress*tau)*width':presets.Sway);
  const compile=text=>F.compile(text,domain);
  const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
  function hash(...ns){
    let h=0x9e3779b9;
    for(const n of ns){
      h=Math.imul(h^(n|0),0x85ebca6b);
      h=Math.imul(h^(h>>>13),0xc2b2ae35);
      h^=h>>>16;
    }
    return h>>>0;
  }
  function rng(...ns){
    return streamAt(hash(...ns),0);
  }
  function streamAt(seed,offset){
    let s=(((seed>>>0)||1)+Math.imul(offset,0x6d2b79f5))>>>0;
    return ()=>{
      let t=s=(s+0x6d2b79f5)>>>0;
      t=Math.imul(t^(t>>>15),t|1);
      t^=t+Math.imul(t^(t>>>7),t|61);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  function register({types,num,color,choice}){
    function node(title,params,source=false){return {title,params,inputs:source?[]:['Particles']};}
    const stream=num('Random stream',0,0,999999);
    types.particle_emit=node('Particle emitter',{
      mode:choice('Schedule',['Beat','Cycle','Stream','Burst','Array','Timed array']),
      clock:choice('Step clock',['Timeline','120 Hz substeps']),
      count:num('Particles',24,1,512),seed:num('Seed',17,0,999999),
      origin:choice('Origin',['Canvas center','Top left']),x:num('X px',0,-2048,2048),y:num('Y px',0,-2048,2048),
      start:num('Start ms',0,0,120000),period:num('Period ms · 0 = timeline',0,0,120000),
      rate:num('Stream / second',30,1,1000),life:num('Life ms',600,1,30000),variation:num('Extra life ms',200,0,30000)
    },true);
    types.particle_bounce=node('Floor collision',{
      ticks:num('Steps / second',30,1,240),gravity:num('Gravity px/s²',950,-4000,4000),gravityScale:num('Gravity %',100,0,400),
      dragX:num('Drag X × 100',80,0,2000),dragY:num('Drag Y × 100',0,0,2000),
      floorY:num('Floor Y px',0,-2048,2048),inset:num('Contact offset × 100',25,0,1000),
      threshold:num('Min impact px/s',130,0,4000),chance:num('Bounce chance %',40),bounce:num('Rebound %',25),
      skid:num('Horizontal retention %',50),scatter:num('Scatter px/s',10,0,500),
      rest:num('Max rest ms',500,1,30000),offset:num('Random draws skipped',0,0,1000000)
    });
    types.particle_distance=node('Distance emission',{
      carrier:num('Source particle ID',0,0,511),spacing:num('Travel × 100',200,1,3200),
      gravity:num('Gravity px/s²',260,-4000,4000),untilMs:num('Emit for ms',600,1,30000),
      minX:num('From X px',-2048,-2048,2048),maxX:num('To X px',2048,-2048,2048),
      offset:num('Random draws skipped',0,0,1000000),stride:num('Draws per birth',3,0,64)
    });
    types.particle_drift=node('Particle drift',{
      drag:num('Drag × 100',250,0,2000),lift:num('Lift px/s²',12,-2000,2000),
      turn:num('Turn rad/s × 100',0,-4000,4000),wind:num('Sway X px/s²',8,-2000,2000),
      wave:num('Sway Y px/s²',0,-2000,2000),rateX:num('X rad/s × 10',13,0,1000),
      rateY:num('Y rad/s × 10',30,0,1000),axis:choice('X wave',['Sine','Cosine'])
    });
    types.particle_slide=node('Bounce and slide',{
      gravity:num('Gravity px/s²',850,1,4000),floorY:num('Floor Y px',0,-2048,2048),
      inset:num('Contact offset × 100',50,0,1000),bounce:num('Rebound %',42),
      threshold:num('Min rebound px/s',45,1,4000),skid:num('Horizontal retention %',55),
      spin:num('Spin retention %',60),slide:num('Sliding speed %',60),brake:num('Friction × 100',700,1,4000)
    });
    types.particle_arc=node('Arc flight',{
      angle:num('Launch °',-90,-360,360),speed:num('Speed px/s',90,0,2000),turn:num('Turn rad/s × 100',200,-4000,4000),
      falloff:num('Turn decay × 100',150,0,4000),drag:num('Drag × 100',180,0,4000),
      gravity:num('Gravity px/s²',20,-4000,4000),floorY:num('Floor Y px',2048,-2048,2048),bounce:num('Rebound %',50)
    });
    types.particle_repeat=node('Repeat particles',{repeats:num('Copies',2,1,64)});
    types.particle_motion=node('Particle motion',{
      angle:num('Direction °',-90,-360,360),spread:num('Spread °',60,0,360),
      speed:num('Speed px/s',45,0,2000),variation:num('Extra speed px/s',30,0,2000),
      gravity:num('Gravity px/s²',80,-4000,4000),drag:num('Drag × 100',0,0,4000),
      wind:num('Drift X px/s',0,-2000,2000),sway:num('Sway px',0,0,512),cycles:num('Cycles / life',2,0,100),stream
    });
    types.particle_rule=node('Particle rule',{size:num('Size',24,-4096,4096),rate:num('Rate',1,-4096,4096),
      width:num('Width',12,-4096,4096),amount:num('Amount',6,-4096,4096),stream});
    const inks=Object.fromEntries(F.colors.map((c,i)=>['c'+i,color('Color '+i,c)]));
    types.particle_ink=node('Indexed particles',{shape:choice('Shape',['Pixel','Disc']),...inks});
    types.particle_metaballs=node('Particle metaballs',{
      radius:num('Radius × 10',20,1,320),edge:num('Edge density × 100',100,1,1000),
      body:num('Body density × 100',140,1,1000),inner:num('Inner × 100',220,0,4000),
      pale:num('Pale × 100',460,0,4000),hot:num('Hot × 100',1000,0,4000),
      boost:num('Rim boost X × 10',20480,-20480,20480),left:num('Clip from X',-2048,-2048,2048),...inks
    });
    types.particle_lobes=node('Merge lobes',{
      length:num('Length px',8,0,256),radius:num('Radius × 10',10,1,80),power:num('Taper %',80,1,400),
      rim:num('Outline × 100',85,0,400),noise:num('Edge noise %',50,0,400),...inks,
      ...Object.fromEntries(F.colors.slice(0,4).map((c,i)=>['c'+(i+8),color('Color '+(i+8),c)]))
    });
    types.particle_volume=node('Particle volume',{
      radius:num('Radius × 10',20,1,320),density:num('Density %',150,1,500),opacity:num('Opacity %',86),
      lit:num('Surface light %',100,0,400),blur:num('Blur px',2,0,8),steps:num('Palette steps',5,2,8),...inks,
      ...Object.fromEntries(F.colors.map((c,i)=>['hot'+i,color('Warm '+i,c)]))
    });
    types.particle_plot=node('Parametric plot',{
      samples:num('Samples',96,1,4096),size:num('Size',2,-4096,4096),rate:num('Rate',1,-4096,4096),
      width:num('Width',1,-4096,4096),amount:num('Amount',6,-4096,4096),
      intensity:num('Light %',100,0,400),lightColor:color('Light color','#fdaf54'),...inks
    });
    types.particle_band=node('Elliptical bands',{
      half:choice('Visible arc',['Both','Near','Far']),radius:num('Radius × 10',30,1,2560),
      width:num('Thickness × 10',30,1,160),squash:num('Vertical scale %',20,1,300),
      c0:inks.c0,c1:inks.c1,c2:inks.c2,c3:inks.c3,hot:color('Hot edge','#ffffff')
    });
    types.particle_polar=node('Polar strokes',{
      inner:num('Inner radius px',0,0,256),start:num('Start px',0,0,128),span:num('Length px',24,1,128),
      stop:num('Stop inside × 10',0,0,4096),near:num('First change %',30),far:num('Second change %',65),
      fadeAt:num('Fade from %',75),tip:num('Fade slope %',400,0,1000),c0:inks.c0,c1:inks.c1,c2:inks.c2
    });
    types.particle_taper=node('Tapered strokes',{
      inner:num('Inner radius px',0,0,256),span:num('Length px',36,1,128),
      thickness:num('Width × 10',40,1,320),minimum:num('Extra width × 100',25,0,200),
      spine:num('Spine × 100',50,0,400),rim:num('Rim × 100',60,0,400),
      taper:num('Taper %',85),fadeAt:num('Fade from %',72,0,99),tip:num('Tip gain %',120,0,200),
      c0:inks.c0,c1:inks.c1,c2:inks.c2,c3:inks.c3,c4:inks.c4
    });
    types.particle_fan=node('Radial fan',{
      inner:num('Inner radius px',0,0,2048),taper:num('Taper px',40,1,2048),stretch:num('Stretch Y %',100,1,500),
      thickness:num('Half width × 10',10,1,320),minimum:num('Minimum × 10',5,0,320),
      c0:color('First','#ffffff'),c1:color('Second','#ffe467'),c2:color('Third','#ed6652'),c3:color('Fourth','#ef34c2')
    });
    types.particle_disc={title:'Translucent particle discs',inputs:['Particles','Surface'],params:{
      c0:color('Base','#74727c'),c1:color('Tint','#ffffff')
    }};
    types.particle_paint=node('Particle paint',{
      shape:choice('Shape',['Pixel','Line','Streak','Disc','Cross','Spark','Glint','Light','Pixel center','Glint or dot','Ramp pixel','Star','Light segment']),
      radius:num('Size px',2,1,32),shrink:num('Shrink %',0),fade:num('Fade %',0),
      c0:color('Start','#fffde9'),c1:color('Early','#ffe185'),c2:color('Late','#ff8850'),c3:color('End','#d8243a'),
      radiusLight:num('Light reach px',4,1,32),intensity:num('Light %',0,0,400),lightColor:color('Light color','#ff9551')
    });
  }
  function checkBudget(doc,motion){
    // Validate animated schedules before admitting a project to playback.
    // Count the maximum number of overlapping periods per particle.
    const byId=new Map(doc.nodes.map(n=>[n.id,n]));
    for(const repeat of doc.nodes){
      if(repeat.type!=='particle_repeat'||repeat.bypass)continue;
      const chain=[];
      for(let n=repeat;n&&active(n.type);n=byId.get(n.inputs[0])){
        if(chain.includes(n))throw Error('Cyclic particle chain');
        chain.push(n);
      }
      const frames=chain.some(n=>n.keys?.length||n.expressions)?doc.frames||24:1;
      for(let i=0;i<frames;i++){
        const sampled=motion.sample({...doc,nodes:chain},i).nodes;
        const src=sampled.at(-1).p;
        const k=sampled.reduce((v,n)=>n.type==='particle_repeat'&&!n.bypass?v*n.p.repeats:v,1);
        const period=src.period||1000*(doc.frames||24)/(doc.fps||12);
        const overlap=['Beat','Cycle'].includes(src.mode)?Math.ceil((src.life+src.variation)/period):1;
        if(k*src.count*overlap>1024)throw Error('Over 1024 possible repeated particles at frame '+i);
      }
    }
    for(const emitter of doc.nodes){
      if(emitter.type!=='particle_emit'||!['Beat','Cycle'].includes(emitter.p.mode))continue;
      const count=emitter.keys?.length||emitter.expressions?(doc.frames||24):1;
      for(let i=0;i<count;i++){
        const p=count>1||emitter.expressions||emitter.keys?.length?motion.sample({...doc,nodes:[emitter]},i).nodes[0].p:emitter.p;
        const period=p.period||1000*(doc.frames||24)/(doc.fps||12);
        if(p.count*Math.ceil((p.life+p.variation)/period)>1024)
          throw Error('Over 1024 possible particles at frame '+i+'. Shorten life, increase the period or reduce count.');
      }
    }
  }
  function validate(nodes){
    const byId=new Map(nodes.map(n=>[n.id,n]));
    for(const n of nodes){
      if(!active(n.type))continue;
      if(n.type==='particle_rule'||n.type==='particle_plot')compile(code(n));
      if(n.type==='particle_emit')continue;
      const parent=byId.get(n.inputs[0]);
      if(!active(parent?.type)||['particle_paint','particle_disc'].includes(parent.type)||['particle_fan','particle_band','particle_plot','particle_polar','particle_taper','particle_lobes','particle_metaballs','particle_volume','particle_ink'].includes(parent.type))throw Error('Connect an emitter, motion or particle rule before '+n.type);
    }
  }
  // Compile the small upstream chain as data. No particle list or mutable
  // simulation is retained in a surface, cache entry or saved document.
  function plan(nodes){
    const chains=new Map();
    return nodes.map(n=>{
      if(!active(n.type))return n;
      const prior=chains.get(n.inputs[0])||[];
      const chain=n.bypass&&prior.length?prior:[...prior,n];
      chains.set(n.id,chain);
      return {...n,particleChain:chain};
    });
  }
  function spawn(p,time,period){
    const out=[],t=time-p.start/1000,loop=p.mode==='Beat'||p.mode==='Cycle';
    if(t<0&&(!loop||p.start))return out;
    const push=(id,copy,age,life,generation)=>{
      if(out.length>=1024)throw Error('Over 1024 live particles. Shorten life, increase the period or reduce count.');
      out.push({id,copy,generation,age,life,progress:age/life,x:0,y:0,vx:0,vy:0,endX:0,endY:0,visible:true,alpha:1,scale:1,glow:1,index:null});
    };
    for(let i=0;i<p.count;i++){
      const r=rng(p.seed,i,911);
      const born=p.mode==='Cycle'?r()*period:p.mode==='Beat'?i*period/p.count:p.mode==='Stream'?i/p.rate:0;
      const life=p.life/1000+p.variation/1000*r();
      if(p.mode==='Array'||p.mode==='Timed array'){push(i,0,t,period,0);continue;}
      if(!loop){if(t>=born&&t-born<life)push(i,0,t-born,life,0);continue;}
      const elapsed=t-born+(p.mode==='Beat'?1e-7:0);
      let age=((elapsed%period)+period)%period;
      for(let copy=0;age<life;copy++,age+=period)push(i,copy,age,life,Math.floor(elapsed/period)-copy);
    }
    return out;
  }
  function motion(q,p,seed){
    const r=rng(seed,q.id,1201,p.stream),t=q.age;
    const angle=(p.angle+(r()-.5)*p.spread)*Math.PI/180,s=p.speed+r()*p.variation;
    const vx=q.vx+s*Math.cos(angle),vy=q.vy+s*Math.sin(angle),k=p.drag/100;
    if(k){
      const e=Math.exp(-k*t),f=(1-e)/k,terminal=p.gravity/k;
      q.x+=vx*f;q.y+=terminal*t+(vy-terminal)*f;
      q.vx=vx*e;q.vy=terminal+(vy-terminal)*e;
    }else{
      q.x+=vx*t;q.y+=vy*t+0.5*p.gravity*t*t;q.vx=vx;q.vy=vy+p.gravity*t;
    }
    const a=p.cycles*Math.PI*2*q.progress;
    q.x+=p.wind*t+p.sway*Math.sin(a);
    q.vx+=p.wind+p.sway*Math.cos(a)*p.cycles*Math.PI*2/q.life;
  }
  // Reintegrate from the sampled birth point, never from a previous
  // preview. A lagged copy stops at an earlier tick on the same trajectory.
  function arc(q,p,budget){
    const dt=1/120,steps=Math.floor(q.age*120+1e-7)-(q.lagTicks||0);
    if(steps<0){q.visible=false;return;}
    if((budget.remaining-=steps)<0)throw Error('Arc flight exceeds 240,000 steps. Reduce lifetime or particles.');
    let angle=q.bearing??p.angle*Math.PI/180,speed=q.velocity??p.speed;
    const turn=q.turnRate??p.turn/100;
    let elapsed=0;
    for(let i=0;i<steps;i++){
      elapsed+=dt;
      angle+=turn*dt*Math.max(0,1-elapsed*p.falloff/100);
      speed-=speed*(p.drag/100)*dt;
      q.x+=Math.cos(angle)*speed*dt;
      q.y+=Math.sin(angle)*speed*dt+p.gravity*elapsed*dt;
      if(q.y>p.floorY){
        q.y=p.floorY;angle=-Math.abs(angle);speed*=p.bounce/100;
      }
    }
    q.vx=Math.cos(angle)*speed;q.vy=Math.sin(angle)*speed+p.gravity*elapsed;
  }
  // A shared stream advances in tick order, then reverse birth order, as
  // in the PixelFX simulator (MIT). Always reconstruct from initial values.
  function bounce(items,p,seed,budget){
    const dt=1/p.ticks,gravity=p.gravity*(p.gravityScale/100);
    const dragX=p.dragX/100,dragY=p.dragY/100;
    let steps=0;
    for(const q of items){
      q.stepsLeft=q.visible?Math.max(0,Math.floor(q.age*p.ticks+1e-7)):0;
      steps=Math.max(steps,q.stepsLeft);
      q.life=q.lifeSeconds??q.life;
      q.remaining=q.life;
      q.wait=q.delaySeconds??0;
    }
    if((budget.remaining-=steps*items.length)<0)throw Error('Bounce exceeds 240,000 steps. Reduce duration, tick rate or particles.');
    const random=streamAt(seed,p.offset);
    for(let i=steps;i>0;i--)for(let j=items.length-1;j>=0;j--){
      const q=items[j];
      if(i>q.stepsLeft||q.remaining<=0)continue;
      if(q.wait>0){q.wait-=dt;continue;}
      if((q.remaining-=dt)<=0)continue;
      q.vy+=gravity*dt;
      q.vx-=q.vx*dragX*dt;
      q.vy-=q.vy*dragY*dt-(q.accelY??0)*dt;
      const y=q.y+q.vy*dt;
      q.x+=q.vx*dt;
      if(q.vy>0&&q.y<=p.floorY&&y>=p.floorY){
        q.y=p.floorY-p.inset/100;
        if(q.vy>p.threshold&&(p.chance===100||random()<p.chance/100)){
          q.vy=-q.vy*(p.bounce/100);
          q.vx=q.vx*(p.skid/100)+(p.scatter?-p.scatter+random()*2*p.scatter:0);
        }else{
          q.vx=q.vy=0;
          q.remaining=Math.min(q.remaining,p.rest/1000);
        }
      }else q.y=y;
    }
    for(const q of items){
      q.visible=q.visible&&q.remaining>0&&q.wait<=0;
      q.progress=clamp(1-q.remaining/q.life);
      q.age=q.life-q.remaining;
    }
  }
  // Emit along a ballistic path at equal travel intervals. Draw the
  // substep position first, then reserve the child's random parameters.
  function distance(items,p,seed,budget){
    const out=[],dt=1/120;
    for(const q of items){
      if(q.id!==p.carrier){out.push(q);continue;}
      const steps=Math.floor(q.age*120+1e-7),random=streamAt(seed,p.offset);
      let x=q.x,y=q.y,vy=q.vy,time=0,carry=0,copy=0,next=p.offset;
      for(let i=0;i<steps;i++){
        if(--budget.remaining<0)throw Error('Distance emission exceeds 240,000 steps.');
        const prev=time;
        if((time+=dt)>=p.untilMs/1000)break;
        const x0=x,y0=y;
        vy+=p.gravity*dt;x+=q.vx*dt;y+=vy*dt;
        carry+=Math.hypot(x-x0,y-y0)/(p.spacing/100);
        while(carry>1){
          if(--budget.remaining<0)throw Error('Increase particle spacing or reduce speed.');
          carry--;
          const f=random(),px=x0+(x-x0)*f;next++;
          if(px<=p.minX||px>=p.maxX)continue;
          if(out.length>=1024)throw Error('Over 1024 distance particles. Increase spacing.');
          const age=(steps-i)*dt;
          out.push({...q,copy:copy++,x:px,y:y0+(y-y0)*f,vy,age,progress:age/q.life,
            bornTime:time,windStart:prev,randStart:next});
          next+=p.stride;
          for(let n=0;n<p.stride;n++)random();
        }
      }
    }
    if(out.length>1024)throw Error('Over 1024 distance particles. Increase spacing.');
    return out;
  }
  // Integrate from birth so scrubbing never depends on the preview cache.
  // The wind clock advances even while the particle waits to be released.
  function drift(q,p,budget){
    const steps=Math.floor(q.age*120+1e-7),dt=1/120;
    if((budget.remaining-=steps)<0)throw Error('Drift exceeds 240,000 steps. Reduce lifetime or particles.');
    const turn=(q.turnRate??p.turn/100)*dt,c=Math.cos(turn),s=Math.sin(turn);
    const drag=q.dragRate??p.drag/100,phase=q.swayPhase??0,wind=p.axis==='Cosine'?Math.cos:Math.sin;
    let t=q.windStart??0,wait=q.delaySeconds??0;
    q.age=0;q.life=q.lifeSeconds??q.life;
    for(let i=0;i<steps;i++){
      t+=dt;
      if(wait>0){wait-=dt;continue;}
      if((q.age+=dt)>=q.life)break;
      const vx=q.vx;
      q.vx=vx*c-q.vy*s;
      q.vy=vx*s+q.vy*c;
      q.vy+=((q.accelY??-p.lift)+Math.sin(t*(p.rateY/10)+phase)*p.wave)*dt;
      q.vx+=wind(t*(p.rateX/10)+phase)*p.wind*dt;
      q.vx-=q.vx*drag*dt;q.vy-=q.vy*drag*dt;
      q.x+=q.vx*dt;q.y+=q.vy*dt;
    }
    q.progress=clamp(q.age/q.life);
    q.visible=q.visible&&wait<=0&&q.age<q.life;
  }
  // Solve each ballistic contact analytically, then decay the slide.
  // Adapted from Sprite Fusion (MIT) via Patch PixelFX projectiles/_lib.js.
  function slide(q,p,age){
    const floor=p.floorY-p.inset/100,g=p.gravity;
    let start=0,spin=q.turnRate??0;
    q.rotation=q.bearing??0;q.hitAge=-1;
    for(let i=0;i<6;i++){
      const t=(-q.vy+Math.sqrt(Math.max(0,q.vy*q.vy+2*g*(floor-q.y))))/g;
      const u=age-start;
      if(u<t){
        q.x+=q.vx*u;q.y+=q.vy*u+.5*g*u*u;q.rotation+=spin*u;
        q.vy+=g*u;return;
      }
      q.x+=q.vx*t;q.y=floor;q.rotation+=spin*t;start+=t;q.hitAge=age-start;
      q.vy=-(q.vy+g*t)*(p.bounce/100);
      if(-q.vy<p.threshold){
        const k=p.brake/100,e=Math.exp(-k*q.hitAge);
        q.x+=q.vx*(p.slide/100)*((1-e)/k);q.vx*=p.slide/100*e;q.vy=0;
        q.rotation=Math.round(q.rotation/Math.PI)*Math.PI;return;
      }
      q.vx*=p.skid/100;spin*=p.spin/100;
    }
    q.vx=q.vy=0;q.rotation=Math.round(q.rotation/Math.PI)*Math.PI;
  }
  // Keep the emitter's birth schedule on the timeline, but expose the
  // accumulated simulation clock to formulas and contact calculations.
  function stepClock(p,frame,fps){
    if(p.clock!=='120 Hz substeps'||frame<0||frame>3600)return F.stepTime(frame,fps);
    const count=Math.max(1,Math.ceil(120/fps-1e-9)),dt=(1/fps)/count;
    let time=0;
    for(let i=0;i<frame*count;i++)time+=dt;
    return time;
  }
  function calculate(chain,w,h,detail=false){
    const source=chain[0],p=source.p,[frame,frames,fps]=source.fieldClock||[0,24,12];
    const ticks=stepClock(p,frame,fps),time=frame/fps,period=p.period/1000||frames/fps;
    const ox=p.x+(p.origin==='Canvas center'?Math.floor(w/2):0),oy=p.y+(p.origin==='Canvas center'?Math.floor(h/2):0);
    let items=spawn(p,time,period);
    const budget={remaining:240000,trials:240000};
    for(const n of chain){
      if(n.type==='particle_repeat'){
        const k=n.p.repeats;
        if(items.length*k>1024)throw Error('Over 1024 repeated particles. Reduce copies or count.');
        items=items.flatMap(q=>Array.from({length:k},(_,i)=>({...q,copy:q.copy*k+i,...(detail?{rules:{...q.rules}}:{})})));
      }
      if(n.type==='particle_bounce')bounce(items,n.p,p.seed,budget);
      if(n.type==='particle_distance')items=distance(items,n.p,p.seed,budget);
      if(n.type==='particle_drift')for(const q of items)drift(q,n.p,budget);
      if(n.type==='particle_slide')for(const q of items)slide(q,n.p,q.age===time-p.start/1000?Math.max(0,ticks-p.start/1000):q.age);
      if(n.type==='particle_arc')for(const q of items)arc(q,n.p,budget);
      if(n.type==='particle_motion')for(const q of items)motion(q,n.p,p.seed);
      if(n.type!=='particle_rule')continue;
      const pr=compile(code(n)),v=pr.initial.slice(),params=n.p;
      if((budget.trials-=pr.trialWork*items.length)<0)throw Error('Reduce conditional trials or particle count.');
      for(const q of items){
        const r=params.stream?rng(p.seed,q.id,2317,params.stream):rng(p.seed,q.id);
        v.set([q.id,q.copy,p.count,p.seed,q.x,q.y,q.vx,q.vy,q.age,q.life,q.progress,frame,frames,fps,time,frame/frames,w,h,ox,oy,
          params.size,params.rate,params.width,params.amount,Math.PI,Math.PI*2,r(),r(),r(),r(),r(),r(),r(),r(),ticks,q.rotation??0,q.hitAge??-1,q.bornTime??0,q.randStart??0,q.endX,q.endY,q.brightness??1]);
        F.evaluate(pr.steps,v,p,null,w,h);
        const a=Object.fromEntries(pr.signals.map(([key,i])=>[key,v[i]]));
        q.x=clamp(q.x+(a.dx??0),-1e6,1e6);q.y=clamp(q.y+(a.dy??0),-1e6,1e6);
        q.endX=clamp(a.endX??q.endX,-256,256);q.endY=clamp(a.endY??q.endY,-256,256);
        q.vx=clamp(a.speedX??q.vx,-1e5,1e5);q.vy=clamp(a.speedY??q.vy,-1e5,1e5);
        q.visible=q.visible&&!!(a.visible??1);q.alpha=clamp(q.alpha*(a.alpha??1));
        q.scale=clamp(q.scale*(a.scale??1),0,8);q.glow=clamp(q.glow*(a.glow??1),0,8);
        if(a.worldAge!==undefined)q.worldAge=clamp(a.worldAge,-1,3600);
        if(a.coreStrength!==undefined)q.coreStrength=clamp(a.coreStrength,0,100);
        if(a.rimScale!==undefined)q.rimScale=clamp(a.rimScale);
        if(a.swayPhase!==undefined)q.swayPhase=a.swayPhase;
        if(a.dragRate!==undefined)q.dragRate=clamp(a.dragRate,0,100);
        if(a.warmth!==undefined)q.warmth=clamp(a.warmth,0,4);
        if(a.accelY!==undefined)q.accelY=clamp(a.accelY,-4000,4000);
        if(a.lifeSeconds!==undefined)q.lifeSeconds=clamp(a.lifeSeconds,.000001,3600);
        if(a.delaySeconds!==undefined)q.delaySeconds=clamp(a.delaySeconds,0,3600);
        if(a.rampMix!==undefined)q.rampMix=clamp(a.rampMix);
        if(a.bearing!==undefined)q.bearing=a.bearing;
        if(a.velocity!==undefined)q.velocity=clamp(a.velocity,-4000,4000);
        if(a.turnRate!==undefined)q.turnRate=clamp(a.turnRate,-100,100);
        if(a.lagTicks!==undefined)q.lagTicks=clamp(Math.floor(a.lagTicks),0,3600);
        if(a.brightness!==undefined)q.brightness=clamp(a.brightness,0,4);
        if(a.index!==undefined){
          q.lobeIndex=clamp(Math.floor(a.index),0,8);q.ink=Math.min(7,q.lobeIndex);q.index=Math.min(3,q.ink);
        }
        if(detail)(q.rules??={})[n.id]=a;
      }
    }
    return {ox,oy,items};
  }
  const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  function appearance(q,paint){
    const k=clamp(q.progress),size=paint?clamp(paint.radius*q.scale*(1-k*paint.shrink/100),0,32):1;
    const alpha=q.alpha*(1-k*(paint?.fade||0)/100),shape=paint?.shape||'Pixel';
    const color=paint?paint['c'+(q.index??Math.min(3,Math.floor(k*4))) ]:'#ffffff';
    let dx=0,dy=0;
    if(shape==='Line'){dx=q.endX;dy=q.endY;}
    if(shape==='Streak'){
      const speed=Math.hypot(q.vx,q.vy)||1;
      dx=-size*q.vx/speed;dy=-size*q.vy/speed;
    }
    const glyph=shape==='Glint or dot'?(q.glow>0?'Glint':'Pixel'):shape;
    return {size,shape:glyph,alpha,color,dx,dy,power:q.visible?(paint?.intensity||0)*q.glow/100:0};
  }
  // Sum bounded spherical kernels and shade their combined surface. Adapted
  // from Patch's cloud helper and Sprite Fusion (MIT, pixelfx/NOTICE.md).
  // Compact density and a longer-range inverse-square core. Adapted
  // from the Sprite Fusion energy materials via Patch PixelFX (MIT).
  function metaballs(items,p,w,h,ox,oy,reuse,mirror){
    const out=reuse?reuse.fill(0):new Uint8ClampedArray(w*h*4);
    const balls=[];
    let x0=w,y0=h,x1=0,y1=0;
    for(const q of items){
      if(!q.visible||!q.scale)continue;
      const radius=q.scale*(p.radius/10),r=2*radius,c=q.coreStrength??.8;
      x0=Math.min(x0,Math.floor(ox+q.x-r));x1=Math.max(x1,Math.ceil(ox+q.x+r));
      y0=Math.min(y0,Math.floor(oy+q.y-r));y1=Math.max(y1,Math.ceil(oy+q.y+r));
      balls.push({x:q.x,y:q.y,r2:r*r,heat:q.brightness??1,core:c*c*radius*radius});
    }
    x0=Math.max(x0,0,ox+p.left-(mirror?1:0));x1=Math.min(x1,w);
    y0=Math.max(y0,0);y1=Math.min(y1,h);
    if(x1<=x0||y1<=y0)return out;
    if((x1-x0)*(y1-y0)*balls.length>4000000)throw Error('Reduce metaball span or particle count.');
    const palette=F.colors.map((_,i)=>rgb(p['c'+i]));
    for(let v=y0;v<y1;v++)for(let u=x0;u<x1;u++){
      const x=u+.5-ox,y=v+.5-oy;
      let density=0,heat=0,core=0;
      for(const b of balls){
        const dx=x-b.x,dy=y-b.y,d=dx*dx+dy*dy,t=d/b.r2;
        if(t<1){
          const k=(1-t)*(1-t)/.5625;
          density+=k;heat+=k*b.heat;
        }
        core+=b.core/(d+.3);
      }
      if(density<p.edge/100)continue;
      let band=core>p.hot/100?7:core>p.pale/100?6:core>p.inner/100?5:density>p.body/100?4:3;
      if(x>p.boost/10&&band<5)band++;
      const cap=Math.round(2+heat/density*5.4),i=(v*w+u)*4;
      out.set(palette[clamp(Math.min(band,cap),2,7)],i);out[i+3]=255;
    }
    return out;
  }
  // Distance union of directed petals or discs. Adapted from the Sprite
  // Fusion flash profile (MIT). All geometry is supplied by particle rules.
  function lobes(items,p,w,h,ox,oy,reuse,seed){
    const out=reuse?reuse.fill(0):new Uint8ClampedArray(w*h*4);
    const shapes=[];
    let jitterScale=0,x0=w,y0=h,x1=0,y1=0;
    for(const q of items){
      if(!q.visible||q.scale<=0)continue;
      const length=clamp(q.velocity??p.length,0,256),r=q.scale*p.radius/10;
      jitterScale=Math.max(jitterScale,q.rimScale??1);
      const pad=length+r+p.rim/100+3;
      const x=ox+q.x,y=oy+q.y;
      x0=Math.min(x0,Math.floor(x-pad));x1=Math.max(x1,Math.ceil(x+pad));
      y0=Math.min(y0,Math.floor(y-pad));y1=Math.max(y1,Math.ceil(y+pad));
      shapes.push({x,y,r,length,core:q.rampMix??.35,c:Math.cos(q.bearing??0),s:Math.sin(q.bearing??0),ink:q.lobeIndex??0,phase:q.swayPhase??0});
    }
    if(!shapes.length)return out;
    x0=Math.max(x0,0);x1=Math.min(w,x1);y0=Math.max(y0,0);y1=Math.min(h,y1);
    if((x1-x0)*(y1-y0)*shapes.length>2000000)throw Error('Reduce lobe length or particle count.');
    const colors=Array.from({length:12},(_,i)=>rgb(p['c'+i]));
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      let d=-Infinity,hot=false,warm=false;
      for(const l of shapes){
        const a=x+.5-l.x,b=y+.5-l.y;
        if(!l.length){
          const distance=Math.hypot(a,b);
          d=Math.max(d,l.r-distance);hot||=distance<l.core*l.r;continue;
        }
        const u=a*l.c+b*l.s,v=Math.abs(-a*l.s+b*l.c);
        if(u< -1.5||u>l.length+1)continue;
        const t=Math.max(0,u)/l.length;
        const r=l.r*Math.pow(Math.max(0,1-t),p.power/100)*Math.min(1,.45+t*3);
        d=Math.max(d,r-v);hot||=t<l.core&&v<=r*.5;warm||=r-v>r*.4;
      }
      const jitter=hash((x-ox)*73+(y-oy)*151,seed+shapes[0].phase)/4294967296;
      d+=(jitter-.5)*(p.noise/100)*jitterScale;
      if(d< -p.rim/100)continue;
      const i=(y*w+x)*4;
      out.set(colors[shapes[0].ink+(d<0?3:hot?0:warm?1:2)],i);out[i+3]=255;
    }
    return out;
  }
  function volume(items,p,w,h,ox,oy,reuse){
    const out=reuse?reuse.fill(0):new Uint8ClampedArray(w*h*4);
    const radius=p.blur,pad=radius+2;
    let x0=w+pad,y0=h+pad,x1=-pad,y1=-pad;
    const balls=[];
    for(const q of items){
      const x=ox+q.x,y=oy+q.y,r=Math.min(32,q.scale*p.radius/10);
      if(!q.visible||!q.alpha||r<.01||x+r<-pad||x-r>w+pad||y+r<-pad||y-r>h+pad)continue;
      const l=Math.floor(x-r)-1,t=Math.floor(y-r)-1,b=Math.ceil(y+r)+1,a=Math.ceil(x+r)+1;
      x0=Math.min(x0,l);x1=Math.max(x1,a);y0=Math.min(y0,t);y1=Math.max(y1,b);
      balls.push({q,x,y,r,l,t,b,a});
    }
    if(!balls.length)return out;
    x0=Math.max(-pad,x0);x1=Math.min(w+pad,x1);y0=Math.max(-pad,y0);y1=Math.min(h+pad,y1);
    const W=x1-x0+1,H=y1-y0+1,D=new Float32Array(W*H),tone=new Float32Array(W*H);
    const heat=balls.some(b=>b.q.warmth)?new Float32Array(W*H):null;
    for(const {q,x,y,r,l,t,b,a} of balls){
      for(let v=Math.max(y0,t+1);v<=Math.min(y1,b-1);v++){
        const dy=v+.5-y;
        for(let u=Math.max(x0,l+1);u<=Math.min(x1,a-1);u++){
          const dx=u+.5-x,s=(dx*dx+dy*dy)/(r*r);
          if(s>=1)continue;
          const i=(v-y0)*W+u-x0,k=Math.sqrt(1-s)*q.alpha;
          D[i]+=k;tone[i]+=k*(q.brightness??1);
          if(heat&&q.warmth)heat[i]+=k*q.warmth*(.5+.5*clamp(.5+dx/r));
        }
      }
    }
    function blur(src,step,lines,n){
      const dst=new Float32Array(src.length),k=1/(2*radius+1);
      for(let line=0;line<lines;line++){
        const start=step===1?line*W:line;
        let sum=0;
        for(let j=0;j<=radius&&j<n;j++)sum+=src[start+j*step];
        for(let j=0;j<n;j++){
          dst[start+j*step]=sum*k;
          if(j>=radius)sum-=src[start+(j-radius)*step];
          if(j+radius+1<n)sum+=src[start+(j+radius+1)*step];
        }
      }
      return dst;
    }
    const B=blur(blur(D,1,H,W),W,W,H);
    const colors=Array.from({length:p.steps},(_,i)=>rgb(p['c'+i]));
    for(let y=Math.max(0,y0+1);y<Math.min(h,y1);y++)for(let x=Math.max(0,x0+1);x<Math.min(w,x1);x++){
      const i=(y-y0)*W+x-x0,d=D[i];
      if(d<.05)continue;
      const alpha=Math.min(p.opacity/100,Math.ceil((1-Math.exp(-d*(p.density/100)))*6)/6);
      if(alpha<.15)continue;
      const slope=(B[i+W]-B[i-W])*.9+(B[i+1]-B[i-1])*.35;
      const light=clamp(.5+Math.atan(slope/(B[i]*.16+.03))*.42*(p.lit/100));
      const heatWeight=heat?heat[i]/d:0;
      const j=clamp(Math.round(tone[i]/d*(.3+.7*light)*(p.steps-1)+.25+heatWeight*1.5),0,p.steps-1);
      const at=(y*w+x)*4;
      out.set(colors[j],at);out[at+3]=Math.floor(alpha*255);
      if(heatWeight>.03){
        const hot=rgb(p['hot'+j]),t=Math.min(.9,Math.ceil(heatWeight*10)/10);
        for(let c=0;c<3;c++)out[at+c]=Math.floor(out[at+c]+(hot[c]-out[at+c])*t);
      }
    }
    return out;
  }
  // Evaluate a bounded parametric curve per input, retaining sample order
  // for overdraw. No list of expanded particles or per-point allocations.
  function plot(n,source,items,w,h,ox,oy,reuse,mirror,underlay){
    const pr=compile(code(n)),v=pr.initial.slice(),ports=Object.fromEntries(pr.signals);
    const p=n.p,seed=source.p.seed,[frame,frames,fps]=source.fieldClock||[0,24,12];
    const pair=L.split(underlay);
    const base=(pair?.base||underlay)?.slice()||new Uint8ClampedArray(w*h*4);
    const light=pair?.light.slice()||new Uint8ClampedArray(base.length);
    const colors=F.colors.map((_,i)=>rgb(p['c'+i])),tint=rgb(p.lightColor);
    const ticks=stepClock(source.p,frame,fps);
    let work=2000000;
    for(const q of items){
      if(!q.visible)continue;
      const count=clamp(Math.ceil(q.velocity??p.samples),0,4096);
      if((work-=pr.work*count)<0)throw Error('Reduce plot samples or simplify the curve.');
      const r=rng(seed,q.id);
      v.set([q.id,q.copy,count,seed,q.x,q.y,q.vx,q.vy,q.age,q.life,0,frame,frames,fps,frame/fps,frame/frames,w,h,ox,oy,
        p.size,p.rate,p.width,p.amount,Math.PI,Math.PI*2,r(),r(),r(),r(),r(),r(),r(),r(),ticks,q.rotation??0,q.hitAge??-1,q.bornTime??0,q.randStart??0,q.endX,q.endY,q.brightness??1]);
      for(let i=0;i<count;i++){
        v[10]=i/count;
        F.evaluate(pr.steps,v,p,null,w,h);
        if(!(v[ports.visible]??1))continue;
        const x=ox+Math.floor(q.x+(v[ports.dx]??0)),y=oy+Math.floor(q.y+(v[ports.dy]??0));
        if(x<0||y<0||x>=w||y>=h)continue;
        const at=4*(y*w+x),a=q.alpha*(v[ports.alpha]??1);
        const opacity=clamp(q.alpha*(v[ports.blendAlpha]??0));
        if(opacity>.004){
          const ink=colors[clamp(Math.floor(v[ports.index]??q.ink??0),0,7)];
          const da=base[at+3]/255, coverage=opacity+da*(1-opacity), t=opacity/coverage;
          for(let j=0;j<3;j++)base[at+j]=Math.floor(ink[j]*t+base[at+j]*(1-t));
          base[at+3]=Math.floor(coverage*255);
        }else if(a>(bayer[(y&3)*4+((mirror?w-1-x:x)&3)]+.5)/16){
          const ink=colors[clamp(Math.floor(v[ports.index]??q.ink??0),0,7)];
          const brightness=v[ports.brightness]??1;
          for(let ch=0;ch<3;ch++)base[at+ch]=Math.floor(clamp(ink[ch]*brightness,0,255));
          base[at+3]=255;
        }
        const k=q.glow*(v[ports.glow]??0)*(p.intensity/100);
        if(k>.004){
          for(let j=0;j<3;j++)light[at+j]=Math.min(255,Math.floor(light[at+j]+tint[j]*k));
          light[at+3]=255;
        }
      }
    }
    return L.pack(base,light,reuse);
  }
  // Elliptical bands sampled in angle order (Patch PixelFX, MIT).
  function bands(items,p,w,h,ox,oy,reuse,mirror){
    const out=reuse?reuse.fill(0):new Uint8ClampedArray(w*h*4);
    const colors=[p.c0,p.c1,p.c2,p.c3,p.hot].map(rgb);
    let budget=2000000;
    for(const q of items){
      if(!q.visible||!q.alpha)continue;
      const r=Math.min(256,p.radius*q.scale/10),width=clamp(q.velocity??p.width/10,0,16);
      if(!width||!r)continue;
      const count=Math.ceil(r*Math.PI*2*1.2);
      budget-=count*(Math.floor(width*2)+1);
      if(budget<0)throw Error('Reduce the band count, radius or thickness.');
      for(let j=0;j<count;j++){
        const a=j/count*(Math.PI*2),s=Math.sin(a),c=Math.cos(a);
        if((s<0&&p.half==='Near')||(s>=0&&p.half==='Far'))continue;
        for(let d=width;d>=0;d-=.5){
          const u=d/width,x=ox+Math.floor(q.x+c*(r-d)),y=oy+Math.floor(q.y+s*(r-d)*(p.squash/100));
          if(x<0||y<0||x>=w||y>=h)continue;
          const alpha=q.alpha*(u<.4?1.2:1.15-u);
          if(alpha<=(bayer[(y&3)*4+((mirror?w-1-x:x)&3)]+.5)/16)continue;
          const at=4*(y*w+x);
          out.set(colors[u<.15?(q.index===1?4:3):u<.4?2:u<.7?1:0],at);out[at+3]=255;
        }
      }
    }
    return out;
  }
  // Plot short polar curves with bounded, evenly spaced radial samples.
  function polar(items,p,w,h,ox,oy,reuse,mirror){
    const out=reuse?reuse.fill(0):new Uint8ClampedArray(w*h*4);
    const colors=[p.c0,p.c1,p.c2].map(rgb),near=p.near/100,far=p.far/100,fade=p.fadeAt/100;
    for(const q of items){
      if(!q.visible)continue;
      const max=clamp(q.velocity??p.span,0,128);
      if(!max)continue;
      const angle=q.bearing??0,curl=q.turnRate??0;
      for(let d=p.start;d<=max;d+=.5){
        const u=d/max,a=angle+curl*d*d,r=p.inner+d;
        const x=q.x+Math.cos(a)*r,y=q.y+Math.sin(a)*r;
        if(x*x+y*y<(p.stop/10)**2)break;
        const col=ox+Math.floor(x),row=oy+Math.floor(y);
        if(col<0||row<0||col>=w||row>=h)continue;
        const alpha=q.alpha*(u<fade?1:(1-u)*p.tip/100);
        if(alpha<=(bayer[(row&3)*4+((mirror?w-1-col:col)&3)]+.5)/16)continue;
        const i=4*(row*w+col);
        out.set(colors[u<near?0:u<far?1:2],i);out[i+3]=255;
      }
    }
    return out;
  }
  // Rasterize strips along the orientation set by a particle rule. Keep
  // coverage on the stage's Bayer lattice, including flipped instances.
  function taper(items,p,w,h,ox,oy,reuse,mirror){
    const out=reuse?reuse.fill(0):new Uint8ClampedArray(w*h*4);
    const colors=Array.from({length:5},(_,i)=>rgb(p['c'+i]));
    for(const q of items){
      if(!q.visible)continue;
      const length=clamp(q.velocity??p.span,0,128),half=Math.min(16,p.thickness*q.scale/20);
      if(!length||!half)continue;
      const x=ox+q.x,y=oy+q.y,a=q.bearing??0,c=Math.cos(a),s=Math.sin(a);
      const ux=c*p.inner,uy=s*p.inner,vx=c*(p.inner+length),vy=s*(p.inner+length),pad=half+p.minimum/100+1;
      const l=Math.max(0,Math.floor(x+Math.min(ux,vx)-pad)),t=Math.max(0,Math.floor(y+Math.min(uy,vy)-pad));
      const r=Math.min(w,Math.ceil(x+Math.max(ux,vx)+pad)),b=Math.min(h,Math.ceil(y+Math.max(uy,vy)+pad));
      for(let row=t;row<b;row++)for(let col=l;col<r;col++){
        const dx=col+.5-x,dy=row+.5-y,u=(dx*c+dy*s-p.inner)/length;
        if(u<0||u>1)continue;
        const d=Math.abs(dy*c-dx*s),width=half*(1-u*(p.taper/100))+p.minimum/100;
        if(d>width)continue;
        const k=p.fadeAt/100,alpha=u<k?q.alpha:q.alpha*(1-(u-k)/(1-k))*(p.tip/100);
        if(alpha<=(bayer[(row&3)*4+((mirror?w-1-col:col)&3)]+.5)/16)continue;
        const shade=d<p.spine/100?(u<.4?0:u<.75?1:2):
          d>width-p.rim/100&&width>.9&&u>.15?4:u<.3?1:u<.62?2:3;
        const at=4*(row*w+col);out.set(colors[shade],at);out[at+3]=255;
      }
    }
    return out;
  }
  // A radial array. Each item owns one angular sector and can reach into
  // its two neighbors. This bounds the raster work to three tests per pixel.
  function fan(items,p,w,h,ox,oy,reuse){
    const out=reuse?reuse.fill(0):new Uint8ClampedArray(w*h*4);
    if(!items.length)return out;
    const cx=ox+items[0].x,cy=oy+items[0].y,n=items.length,tau=Math.PI*2;
    const sectors=items.map((q,i)=>({
      angle:q.bearing??tau*(i+.5)/n,
      inner:p.inner+q.endX,width:p.thickness*q.scale/10,visible:q.visible,
      color:rgb(p['c'+(q.index??0)]),alpha:q.alpha
    }));
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const dx=x+.5-cx,dy=(y+.5-cy)*(p.stretch/100);
      const radius=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
      const slot=Math.floor(((angle+tau)%tau)/(tau/n));
      for(let k=-1;k<=1;k++){
        const ray=sectors[(slot+k+n)%n];
        if(!ray.visible||radius<=ray.inner)continue;
        const d=((angle-ray.angle)%tau+tau)%tau;
        const width=Math.max(p.minimum/10,ray.width*clamp((radius-ray.inner)/p.taper));
        if(Math.min(d,tau-d)*radius>=width)continue;
        const j=(y*w+x)*4;
        out.set(ray.color,j);out[j+3]=255*ray.alpha;
        break;
      }
    }
    return out;
  }
  function render(n,w,h,reuse,underlay){
    const chain=n.particleChain||[n],{items,ox,oy}=calculate(chain,w,h);
    const source=chain[0];
    // Domain rules stay local. Only the completed flight is moved back to
    // the source transform at birth. Indexed arrays have no birth event.
    if(typeof source.atBirth==='function'&&source.p.mode!=='Array'){
      for(const q of items){
        const age=source.p.mode==='Timed array'?(q.worldAge??-1):q.age;
        if(age<0||!q.visible)continue;
        const [dx,dy]=source.atBirth(age,ox,oy);
        q.x+=dx;q.y+=dy;
      }
    }
    if(n.type==='particle_disc')return discs(items,n.p,w,h,ox,oy,underlay,reuse);
    if(n.type==='particle_metaballs')return metaballs(items,n.p,w,h,ox,oy,reuse,n.stageMirror);
    if(n.type==='particle_lobes')return lobes(items,n.p,w,h,ox,oy,reuse,source.p.seed);
    if(n.type==='particle_volume')return volume(items,n.p,w,h,ox,oy,reuse);
    if(n.type==='particle_ink'){
      const paint={...n.p,shape:n.p.shape||'Pixel',radius:1,fade:0,shrink:0,intensity:0};
      for(const q of items)q.index=q.ink??0;
      return paintItems(w,h,paint,items,ox,oy,reuse,n.stageMirror);
    }
    if(n.type==='particle_plot')return plot(n,source,items,w,h,ox,oy,reuse,n.stageMirror,n.inputs.length===2?underlay:undefined);
    if(n.type==='particle_band')return bands(items,n.p,w,h,ox,oy,reuse,n.stageMirror);
    if(n.type==='particle_polar')return polar(items,n.p,w,h,ox,oy,reuse,n.stageMirror);
    if(n.type==='particle_taper')return taper(items,n.p,w,h,ox,oy,reuse,n.stageMirror);
    if(n.type==='particle_fan')return fan(items,n.p,w,h,ox,oy,reuse);
    return paintItems(w,h,n.type==='particle_paint'?n.p:null,items,ox,oy,reuse,n.stageMirror,source.lampOffset);
  }
  // Blend in birth order and round each write like the PixelFX painter (MIT).
  function discs(items,p,w,h,ox,oy,surface,reuse){
    const pair=L.split(surface),src=pair?.base||surface;
    const base=src?src.slice():new Uint8ClampedArray(w*h*4);
    const ink=rgb(p.c0),tint=rgb(p.c1);
    for(const q of items){
      if(!q.visible||q.alpha<=.004)continue;
      const x=ox+q.x,y=oy+q.y,r=q.scale,alpha=q.alpha,t=q.rampMix??0;
      const c=ink.map((value,i)=>Math.floor(value+(tint[i]-value)*t));
      function put(i,j){
        if(i<0||j<0||i>=w||j>=h)return;
        const at=4*(j*w+i),old=base[at+3]/255;
        const out=alpha+old*(1-alpha),k=alpha/out;
        for(let ch=0;ch<3;ch++)base[at+ch]=Math.floor(c[ch]*k+base[at+ch]*(1-k));
        base[at+3]=Math.floor(out*255);
      }
      if(r<.5){put(Math.floor(x),Math.floor(y));continue;}
      for(let j=Math.max(0,Math.floor(y-r));j<Math.min(h,y+r);j++)for(let i=Math.max(0,Math.floor(x-r));i<Math.min(w,x+r);i++){
        const dx=i+.5-x,dy=j+.5-y;
        if(dx*dx+dy*dy<=r*r)put(i,j);
      }
    }
    return pair?L.pack(base,pair.light.slice(),reuse):base;
  }
  function paintItems(w,h,paint,items,ox=0,oy=0,reuse,mirror=false,lampOffset=0){
    const lit=paint?.intensity>0,light=lit?new Uint8ClampedArray(w*h*4):null;
    const base=lit||!reuse?new Uint8ClampedArray(w*h*4):reuse.fill(0);
    const tint=lit?rgb(paint.lightColor):null;
    for(const q of items){
      if(!q.visible)continue;
      const {size,shape,alpha,color,dx,dy,power}=appearance(q,paint);
      const c=rgb(color),x=ox+q.x,y=oy+q.y;
      if(shape==='Ramp pixel'&&q.rampMix){
        const to=rgb(paint['c'+Math.min(3,(q.index??0)+1)]);
        for(let i=0;i<3;i++)c[i]=Math.floor(c[i]+(to[i]-c[i])*q.rampMix);
      }
      const put=(u,v,ink=c)=>{
        if(u<0||v<0||u>=w||v>=h||alpha<=(bayer[(v&3)*4+((mirror?w-1-u:u)&3)]+.5)/16)return;
        const j=4*(v*w+u);base[j]=ink[0];base[j+1]=ink[1];base[j+2]=ink[2];base[j+3]=255;
      };
      let u=Math.floor(x),v=Math.floor(y);
      if(shape==='Light segment'){
        if(lit&&power>0)L.emit(light,w,h,'segment_light',x+lampOffset,y,paint.radiusLight*q.scale,c,power,ox+(q.x+q.endX)+lampOffset,oy+(q.y+q.endY));
        continue;
      }
      if(shape==='Light'){
        const reach=paint.radiusLight*q.scale;
        if(lit&&power>0&&reach>=1)L.emit(light,w,h,'radial_light',x+lampOffset,y,reach,c,power);
        continue;
      }
      if(shape==='Star'){
        u=ox+Math.floor(q.x);v=oy+Math.floor(q.y);
        const arm=Math.round(size);
        if(!arm)continue;
        const tip=rgb(paint.c1);
        for(let d=1;d<=arm;d++){
          const ink=d>.6*arm?tip:c;
          put(u+d,v,ink);put(u-d,v,ink);put(u,v+d,ink);put(u,v-d,ink);
        }
        for(let d=1;d<=2&&arm>=3*d;d++)for(const sx of [-d,d])for(const sy of [-d,d])put(u+sx,v+sy,d===1?c:tip);
        put(u,v,[255,255,255]);
        if(lit&&power>0)L.emit(light,w,h,'radial_light',x+lampOffset,y,4+arm*2,c,power);
        continue;
      }
      if(shape==='Spark'||shape==='Glint'){
        const n=Math.round(size),glint=shape==='Glint';
        for(let d=1;d<=n;d++){
          const ink=glint&&n>1&&d===n?c.map(k=>Math.floor(k*.8)):c;
          put(u+d,v,ink);put(u-d,v,ink);put(u,v+d,ink);put(u,v-d,ink);
        }
        put(u,v,glint&&!n?c:[255,255,255]);
        if(glint){
          if(lit&&power>0)L.emit(light,w,h,'radial_light',u+.5,v+.5,3+n*2.5,c,power);
          continue;
        }
      }else if(shape==='Line'||shape==='Streak'){
        const ex=Math.floor(x+dx),ey=Math.floor(y+dy);
        const ax=Math.abs(ex-u),ay=-Math.abs(ey-v),sx=u<ex?1:-1,sy=v<ey?1:-1;
        let e=ax+ay;
        for(let step=0;step<=Math.max(ax,-ay);step++){
          put(u,v);if(u===ex&&v===ey)break;
          const t=e*2;if(t>=ay){e+=ay;u+=sx;}if(t<=ax){e+=ax;v+=sy;}
        }
      }else if(shape==='Disc'&&size>=.6){
        for(let j=Math.floor(y-size);j<y+size;j++)for(let i=Math.floor(x-size);i<x+size;i++)
          if((i+.5-x)**2+(j+.5-y)**2<=size*size)put(i,j);
      }else if(shape==='Cross'){
        for(let r=-Math.round(size);r<=Math.round(size);r++){put(u+r,v);put(u,v+r);}
      }else if(size>0)put(u,v);
      const offset=shape==='Pixel center' ? .5 : 0;
      if(lit&&power>0)L.emit(light,w,h,'radial_light',x+dx/2+offset,y+dy/2+offset,paint.radiusLight,tint,power);
    }
    return lit?L.pack(base,light,reuse):base;
  }
  function inspect(E,doc,nodeId,id,copy=0){
    const n=doc.nodes.find(n=>n.id===nodeId);
    if(!n||!active(n.type))throw Error('Choose a particle node ID');
    const chain=plan(E.order(doc,[nodeId])).at(-1).particleChain;
    const source=chain[0].p;
    if(!Number.isInteger(id)||id<0||id>=source.count||!Number.isInteger(copy)||copy<0)throw Error('Choose a particle ID from 0 to '+(source.count-1)+' and nonnegative copy');
    const {items,ox,oy}=calculate(chain,doc.width,doc.height,true);
    const q=items.find(v=>v.id===id&&v.copy===copy),last=chain.at(-1);
    const info={node_id:nodeId,id,copy,alive:!!q,count:source.count,live:items.length,
      visible:items.filter(v=>v.visible).length,first:items.slice(0,12).map(v=>[v.id,v.copy])};
    if(q)info.particle={...q,canvasX:ox+q.x,canvasY:oy+q.y,appearance:appearance(q,last.type==='particle_paint'?last.p:null)};
    return info;
  }
  // An ordinary editable graph. The renderer never dispatches on a project
  // title or PixelFX ID. See pixelfx/NOTICE.md for energy beam attribution.
  function example(E){
    const d=L.example(E),node=E.node,get=id=>d.nodes.find(n=>n.id===id);
    d.title='Laser Bolt · Particle graph';
    d.variables={beamLength:[40],trailSeed:[2]};
    get(1).expressions={size:'beamLength'};
    get(2).expressions={x2:'108-beamLength'};
    const tail=node(18,'particle_emit',[],{origin:'Top left',x:108,y:16,mode:'Beat',count:14,life:180,variation:120,seed:2});
    tail.label='Steady trail';tail.expressions={seed:'trailSeed'};
    const dash=node(19,'particle_rule',[18],{size:40,rate:150,width:80,amount:60});
    dash.label='Waver and cool';dash.expressions={size:'beamLength'};
    dash.field=[
      'dx = -size*0.8 - age*(rate + width*r0)',
      'endX = -(3 + 4*r1)*(1-progress*0.5)',
      'dy = 0.5 + sin(dx*0.25 + phase*tau*2)*(0.5 + progress*1.5) + (2*r2-1)*amount/100*progress',
      'visible = dx+endX >= 2-ox && rand(frame,floor(1000*r3)) >= progress*0.5',
      'index = if(progress < 0.3,0,if(progress < 0.6,1,2))',
      'glow = if(progress < 0.4,1-progress,0)'
    ].join('\n');
    const trail=node(20,'particle_paint',[19],{shape:'Line',c0:'#ff8a94',c1:'#ff4d5e',c2:'#d8243a',lightColor:'#ff4d5e',intensity:30,radiusLight:4});
    trail.label='Cooling dashes';
    const strand=node(21,'particle_emit',[],{origin:'Top left',x:108,y:16,mode:'Array',count:52});
    strand.label='Two strands';strand.expressions={count:'2*(-floor(-beamLength*0.7)-2)'};
    const spiral=node(22,'particle_rule',[21],{size:40,rate:3,width:220,amount:45});
    spiral.expressions={size:'beamLength'};spiral.label='Spiral depth';
    spiral.field=[
      'dist = 2 + id%(count/2)',
      'a = dist*amount/100 - phase*tau*rate + if(id>=count/2,pi,0)',
      'dx = -dist',
      'dy = 0.5 + sin(a)*(width/100*(1-dist/size)+0.6)',
      'visible = cos(a)>0.3',
      'index = if(cos(a)>0.8,0,1)'
    ].join('\n');
    const sparks=node(23,'particle_paint',[22],{c0:'#ffffff',c1:'#ffd0d4'});
    sparks.label='Spiral sparks';
    get(16).inputs[0]=25;
    d.nodes.push(tail,dash,trail,strand,spiral,sparks,node(24,'blend',[20,1]),node(25,'blend',[24,23]));
    d.nodes=E.order(d);
    return d;
  }
  return {paintItems,checkBudget,active,domain,help,presets,code,compile,register,validate,plan,spawn,motion,render,inspect,example};
})();
if(typeof module!=='undefined')module.exports=Particle;
