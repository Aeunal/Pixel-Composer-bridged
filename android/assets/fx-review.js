'use strict';
// Compare reference pixels and native draft surfaces without sending images.
// A tested example is distinct from a match measured on the user's draft.
const FxReview=(()=>{
  const S=typeof module==='undefined'?Stage:require('./stage');
  const E=typeof module==='undefined'?Engine:require('./engine');
  const R=typeof module==='undefined'?Execution:require('./execution');
  const index=typeof module==='undefined'?FxIndex:require('./fx-index');
  const G=typeof module==='undefined'?FxGraphs:require('./fx-graphs');
  // Native editing must work before the optional reference player loads.
  const defaults={
    "holy/halo":{"palette":["#3b1d2a","#7a3a2c","#c4652e","#f0a040","#ffd25e","#fff0a0","#fffbe0","#ffffff"],"seed":5},
    "water/water-jet":{"palette":["#0a1630","#123063","#1b5596","#2a7fc4","#45a9e3","#86d3f5","#cdf1ff","#ffffff"],"length":118,"seed":3},
    "impacts/ricochet":{"palette":["#4a1712","#c9281f","#f2561d","#ff8a2a","#ffe26b","#fff3a6","#ffffff"],"stone":"#5b5079","seed":8},
    "water/bubbles":{"palette":["#0a1630","#123063","#1b5596","#2a7fc4","#45a9e3","#86d3f5","#cdf1ff","#ffffff"],"seed":4},
    "projectiles/rocket":{"palette":["#4a1712","#8a1f17","#c9281f","#f2561d","#ff8a2a","#ffc23d","#ffe26b","#fff3a6","#ffffff"],"metal":["#0f0d16","#25243a","#3e4058","#61667f","#8e97b0","#c4cce0","#f2f6ff"],"paint":["#3a0d14","#7c1a22","#bd2f2c","#ec5a45","#ff9b7e"],"smoke":["#26222e","#3d3846","#5a5463","#7e7887","#a7a1ad","#d0cad2","#f1ecee"],"speed":120,"seed":5},
    "projectiles/cannonball":{"palette":["#4a1712","#8a1f17","#c9281f","#f2561d","#ff8a2a","#ffc23d","#ffe26b","#fff3a6","#ffffff"],"smoke":["#3a3542","#55505e","#736d7c","#938d9b","#b3adba","#d2cdd6","#ece8ee"],"iron":["#141218","#2c2a34","#4c4a58","#8a8898"],"height":12,"seed":4},
    "projectiles/plasma-shot":{"palette":["#061a1c","#0b3b34","#0f6a4a","#18a05a","#3fd46a","#8cf57e","#d6ffc4","#ffffff"],"size":6,"speed":200,"seed":3},
    "projectiles/muzzle-smg":{"palette":["#4a1712","#8a1f17","#c9281f","#f2561d","#ff8a2a","#ffc23d","#ffe26b","#fff3a6","#ffffff"],"brass":["#4a2e10","#8c5c1c","#d9a441","#ffe39a"],"smoke":["#26222e","#3b3644","#544e5e","#6f6979","#8c8596","#aca5b5","#cbc4d2"],"height":26,"seed":6},
    "projectiles/muzzle-shotgun":{"palette":["#4a1712","#8a1f17","#c9281f","#f2561d","#ff8a2a","#ffc23d","#ffe26b","#fff3a6","#ffffff"],"smoke":["#221e2a","#36313f","#4e4858","#6a6474","#888192","#a8a1b1","#c8c1cf"],"shell":["#4a0f14","#9a1e22","#d8423a","#8c5c1c","#e9b54a"],"height":26,"seed":5},
    "projectiles/muzzle-pistol":{"palette":["#4a1712","#8a1f17","#c9281f","#f2561d","#ff8a2a","#ffc23d","#ffe26b","#fff3a6","#ffffff"],"brass":["#4a2e10","#8c5c1c","#d9a441","#ffe39a"],"smoke":["#26222e","#3b3644","#544e5e","#6f6979","#8c8596","#aca5b5","#cbc4d2"],"height":26,"seed":3},
    "impacts/parry":{"palette":["#2a1a08","#6a4410","#b07a1a","#e8b030","#ffe066","#fff6c4","#ffffff"],"height":30,"seed":11},
    "impacts/hit-spark":{"palette":["#4a1712","#c9281f","#f2561d","#ff8a2a","#ffe26b","#fff3a6","#ffffff"],"height":20,"aim":0.1,"seed":4},
    "water/drip":{"palette":["#0a1630","#123063","#1b5596","#2a7fc4","#45a9e3","#86d3f5","#cdf1ff","#ffffff"],"height":62,"source":true,"seed":1},
    "water/ripples":{"palette":["#0a1630","#123063","#1b5596","#2a7fc4","#45a9e3","#86d3f5","#cdf1ff","#ffffff"],"seed":2},
    "pickups/loot-beam":{"palette":["#140a24","#2c1250","#4b1d86","#7330c0","#a050f0","#c890ff","#ecd4ff","#ffffff"],"seed":4},
    "pickups/crystal-shard":{"palette":["#1a0a04","#3e1606","#702a08","#a8480c","#e07818","#ffa838","#ffd890","#ffffff"],"seed":8},
    "pickups/potion":{"palette":["#1a0516","#3d0a33","#701560","#b0228f","#f53cd1","#ff86e6","#ffd2f6","#ffffff"],"seed":5},
    "pickups/power-star":{"palette":["#2a1604","#5e3208","#a05c0c","#e09414","#ffc626","#ffe866","#fff8c4","#ffffff"],"seed":9},
    "shadow/eclipse":{"palette":["#06040b","#150c26","#2a1150","#461a84","#6f2cc0","#9d5cec","#cfa6ff","#f6eaff"],"pearl":["#5a4f8a","#a99be0","#e6defa","#fffaf2"],"seed":3},
    "pickups/key-glint":{"palette":["#0e1018","#222838","#3c4660","#5e6d8e","#8c9cbc","#bccae2","#e6eeff","#ffffff"],"seed":7},
    "holy/sunburst":{"palette":["#3b1d2a","#7a3a2c","#c4652e","#f0a040","#ffd25e","#fff0a0","#fffbe0","#ffffff"],"rays":8,"seed":3},
    "projectiles/bullet-tracer":{"palette":["#4a1712","#8a1f17","#c9281f","#f2561d","#ff8a2a","#ffc23d","#ffe26b","#fff3a6","#ffffff"],"smoke":["#2e2a36","#46404f","#625b6b","#817a8a","#a39caa"],"length":120,"speed":520,"seed":4},
    "projectiles/energy-disc":{"palette":["#0a0f2e","#172a78","#2550d0","#3f8cff","#7cc8ff","#c8f0ff","#ffffff"],"size":9,"teeth":8,"speed":220,"seed":5},
    "projectiles/arrow":{"palette":["#7a1f2c","#b8323c","#e8e2d6","#ffffff"],"wood":["#3a2414","#6e4422","#a8723c","#d8a868"],"steel":["#2e3648","#5a6680","#9aa6ba","#dfe7f2"],"wind":"#b8c8e8","seed":3},
    "impacts/impact-frame":{"palette":["#000000","#ffffff"],"lines":64,"seed":19},
    "pickups/collect-burst":{"palette":["#1a0516","#3d0a33","#701560","#b0228f","#f53cd1","#ff86e6","#ffd2f6","#ffffff"],"seed":3},
    "pickups/heart-pickup":{"palette":["#1a0408","#4a0a14","#8a1222","#d02436","#ff4a56","#ff8a8e","#ffd0cc","#ffffff"],"seed":4},
    "pickups/gem-spin":{"palette":["#16040e","#3e0a1e","#760e2e","#b8163c","#ec3250","#ff7482","#ffc4c8","#ffffff"],"seed":6},
    "pickups/xp-orb":{"palette":["#0c1806","#1e3a0a","#36620e","#5c9614","#8cd024","#c4f060","#effcc0","#ffffff"],"seed":2},
    "water/whirlpool":{"palette":["#0a1630","#123063","#1b5596","#2a7fc4","#45a9e3","#86d3f5","#cdf1ff","#ffffff"],"seed":5},
    "pickups/coin-spin":{"palette":["#1e1206","#4a2c08","#86520c","#c48412","#f0b424","#ffe066","#fff6c4","#ffffff"],"seed":3},
    "projectiles/laser-bolt":{"palette":["#2a0610","#5c0d1c","#9a1428","#d8243a","#ff4d5e","#ff8a94","#ffd0d4","#ffffff"],"length":40,"seed":2}
  };
  const factories={
    'holy/halo':(part,palette)=>G.halo(E,part,palette),
    'water/water-jet':(part,palette)=>G.waterJet(E,part,palette),
    'impacts/ricochet':(part,palette,tints)=>G.ricochet(E,part,palette,tints),
    'water/bubbles':(part,palette)=>G.bubbles(E,part,palette),
    'projectiles/rocket':(part,palette,tints)=>G.rocket(E,part,palette,tints),
    'projectiles/cannonball':(part,palette,tints)=>G.cannon(E,part,palette,tints),
    'projectiles/plasma-shot':(part,palette)=>G.plasma(E,part,palette),
    'projectiles/muzzle-smg':(part,palette,tints)=>G.smg(E,part,palette,tints),
    'projectiles/muzzle-shotgun':(part,palette,tints)=>G.shotgun(E,part,palette,tints),
    'projectiles/muzzle-pistol':(part,palette,tints)=>G.pistol(E,part,palette,tints),
    'impacts/parry':(part,palette)=>G.parry(E,part,palette),
    'impacts/hit-spark':(part,palette)=>G.hit(E,part,palette),
    'water/drip':(part,palette)=>G.drip(E,part,palette),
    'water/ripples':(part,palette)=>G.ripples(E,part,palette),
    'pickups/loot-beam':(part,palette)=>G.loot(E,part,palette),
    'pickups/crystal-shard':(part,palette)=>G.shard(E,part,palette),
    'pickups/potion':(part,palette)=>G.potion(E,part,palette),
    'pickups/power-star':(part,palette)=>G.powerStar(E,part,palette),
    'shadow/eclipse':(part,palette,tints)=>G.eclipse(E,part,palette,tints),
    'pickups/key-glint':(part,palette)=>G.keyGlint(E,part,palette),
    'holy/sunburst':(_,palette)=>G.sun(E,palette),
    'projectiles/bullet-tracer':(_,palette,tints)=>G.tracer(E,palette,tints),
    'projectiles/energy-disc':(part,palette)=>G.disc(E,part,palette),
    'projectiles/arrow':(_,palette,tints)=>G.arrow(E,palette,tints),
    'impacts/impact-frame':(part,palette)=>G.impact(E,part,palette),
    'pickups/collect-burst':(part,palette)=>G.burst(E,part,palette),
    'pickups/heart-pickup':(part,palette)=>G.heart(E,part,palette),
    'pickups/gem-spin':(part,palette)=>G.gem(E,part,palette),
    'pickups/xp-orb':(part,palette)=>G.orb(E,part,palette),
    'water/whirlpool':(_,palette)=>G.whirlpool(E,palette),
    'pickups/coin-spin':(part,palette)=>G.coin(E,part,palette),
    'projectiles/laser-bolt':(_,palette)=>G.bolt(E,palette)
  };
  const verified={
    'holy/halo':{example:'Halo · Orbiting glint',inputs:{seed:'haloSeed'},evidence:'60 frames at 30 fps. Orbiting ring, stars, falling dust and light on the stock head profile. Posed actors retain the original reaction.'},
    'water/water-jet':{example:'Water jet · Spray and mist',inputs:{seed:'jetSeed',length:'jetLength'},evidence:'30 frames at 30 fps. Banded flow with timed surges, ballistic spray, translucent mist and stream lighting.'},
    'impacts/ricochet':{example:'Ricochet · Glancing tracer',inputs:{seed:'ricochetSeed'},colors:{palette:7,stone:1},evidence:'33 frames at 30 fps. A glancing star and tracer, seeded sparks, floor skid, grit, dust and additive light.'},
    'water/bubbles':{example:'Bubbles · Vent and shafts',inputs:{seed:'bubbleSeed'},evidence:'120 frames at 30 fps. Separate water, shaft lighting, pebbles, particles, bubble rims and pops.'},
    'projectiles/rocket':{example:'Rocket · Jet and wake',inputs:{seed:'rocketSeed',speed:'airSpeed'},colors:{palette:9,metal:7,paint:5,smoke:7},evidence:'36 frames at 30 fps. Layered ship stamps, shock diamonds, burning gases, smoke and light.'},
    'projectiles/cannonball':{example:'Cannonball · Iron and smoke',inputs:{seed:'cannonSeed',height:'boreHeight'},colors:{palette:9,iron:4,smoke:7},evidence:'114 frames at 30 fps. Bore flash, sparks, wadding, iron, volumetric smoke and distance-based wisps.'},
    'projectiles/plasma-shot':{example:'Plasma shot · Churning core',inputs:{seed:'plasmaSeed',size:'plasmaRadius',speed:'plasmaSpeed'},evidence:'24 frames at 30 fps. Droplet field, pulsing heat, electric arcs and wakes.'},
    'projectiles/muzzle-smg':{example:'SMG burst · Repeating shots',inputs:{seed:'smgSeed',height:'muzzleHeight'},colors:{palette:9,brass:4,smoke:7},evidence:'30 frames at 30 fps. Repeating flashes, overlapping smoke, sparks, brass and light.'},
    'projectiles/muzzle-shotgun':{example:'Shotgun blast · Fan and pellets',inputs:{seed:'blastSeed',height:'muzzleHeight'},colors:{palette:9,shell:5,smoke:7},evidence:'96 frames at 30 fps. Three flash ramps, pellets, ejected hull, smoke, sparks and lights.'},
    'projectiles/muzzle-pistol':{example:'Pistol shot · Flash and casing',inputs:{seed:'pistolSeed',height:'muzzleHeight'},colors:{palette:9,brass:4,smoke:7},evidence:'54 frames at 30 fps. Smoke, brass, lobes, sparks, powder and flash lighting.'},
    'impacts/parry':{example:'Parry · Blade clash',inputs:{seed:'parrySeed',height:'clashHeight'},colors:{palette:7},evidence:'30 frames at 30 fps. Crossing blades, a three-pass star, broken arcs and bouncing sparks.'},
    'impacts/hit-spark':{example:'Hit Spark · Cross flare',inputs:{seed:'hitSeed',height:'strikeHeight',aim:'hitAim'},colors:{palette:7},precision:{aim:1000},evidence:'15 frames at 30 fps. Seeded cone, chips, drag, collisions, directional rays and light.'},
    'water/drip':{example:'Drip · Cave pool',inputs:{seed:'dripSeed',height:'dropHeight',source:'showStone'},evidence:'48 frames at 30 fps. Height, optional source, falling bead and two independent splashes.'},
    'water/ripples':{example:'Ripples · Still water',inputs:{seed:'rippleSeed'},evidence:'60 frames at 30 fps. Translucent surface with plotted wave crests, a falling bead and glints.'},
    'pickups/loot-beam':{example:'Loot Beam · Rarity light',inputs:{seed:'lootSeed'},evidence:'72 frames at 30 fps. Beam, floor waves, moving motes and editable sword stamps.'},
    'pickups/crystal-shard':{example:'Crystal Shard · Rising fracture',inputs:{seed:'shardSeed'},evidence:'96 frames at 30 fps. Convex cuts, projected cracks, two orbits and light.'},
    'pickups/potion':{example:'Potion · Sloshing brew',inputs:{seed:'potionSeed'},evidence:'72 frames at 30 fps. Flask, sloshing fluid, vapor, bubbles, shadow and glints.'},
    'pickups/power-star':{example:'Power Star · Twin beats',inputs:{seed:'starSeed'},evidence:'48 frames at 30 fps. Ridges, rotating rays, twinkles, sparks and shadow.'},
    'shadow/eclipse':{example:'Eclipse · Pearl corona',inputs:{seed:'moonSeed'},colors:{palette:8,pearl:4},evidence:'120 frames at 30 fps. Twinkles, polar strokes, diamond rays and masked illumination.'},
    'pickups/key-glint':{example:'Key Glint · Rocking silver',inputs:{seed:'keySeed'},evidence:'60 frames at 30 fps. Rocking key, shadow, traveling glint, spark trails and lights.'},
    'holy/sunburst':{example:'Sunburst · Breathing rays',inputs:{seed:'sunSeed',rays:'sunRays'},evidence:'120 frames at 30 fps. Threads, rotating strokes, moving stars and light.'},
    'projectiles/bullet-tracer':{example:'Bullet Tracer · Smoke and heat',inputs:{length:'traceLength',seed:'tracerSeed',speed:'traceSpeed'},
      colors:{palette:9,smoke:5},evidence:'18 frames at 30 fps. Smoke, heat, trace, streaks, sparks and lights.'},
    'projectiles/energy-disc':{example:'Energy Disc · Tangent sparks',inputs:{seed:'discSeed',size:'discRadius',teeth:'discTeeth',speed:'discSpeed'},
      colors:{palette:7},evidence:'15 frames at 30 fps. Wake, teeth, filament paths, sparks and illumination.'},
    'projectiles/arrow':{example:'Arrow · Feather poses',inputs:{seed:'arrowSeed'},
      colors:{palette:4,steel:4,wood:4,wind:1},
      evidence:'18 frames at 30 fps. Editable stamps, wood, steel, air streaks, eddies and glint.'},
    'impacts/impact-frame':{example:'Impact Frame · Ink rays',inputs:{seed:'impactSeed',lines:'rayCount'},
      evidence:'9 frames at 30 fps. Alternating ink, core jitter, expanding rays and transparent hold.'},
    'pickups/collect-burst':{example:'Collect Burst · Arc flight',inputs:{seed:'burstSeed'},
      evidence:'41 frames at 30 fps. Fixed-step flight, impacts, trail taps, light and delayed motes.'},
    'pickups/heart-pickup':{example:'Heart Pickup · Double beat',inputs:{seed:'heartSeed'},
      evidence:'36 frames at 30 fps. Miniature hearts, two beats, bevel, ring, glint and glow.'},
    'pickups/gem-spin':{example:'Gem Spin · Facets',inputs:{seed:'gemSeed'},
      evidence:'72 frames at 30 fps. Facet lighting, edge shading, refraction and glints.'},
    'pickups/xp-orb':{example:'XP Orb · Figure eight',inputs:{seed:'orbSeed'},
      evidence:'54 frames at 30 fps. Independent flecks, floor pool, taper, core, glint and pulsing light.'},
    'water/whirlpool':{example:'Whirlpool · Spiral field',inputs:{seed:'vortexSeed'},
      evidence:'90 frames at 30 fps. Transparent water, foam, additive light and composite.'},
    'pickups/coin-spin':{example:'Coin Spin · Relief',inputs:{seed:'coinSeed'},
      evidence:'48 frames at 30 fps. Shadow, relief, glints, additive light and composite.'},
    'projectiles/laser-bolt':{example:'Laser Bolt · Particle graph',inputs:{length:'beamLength',seed:'trailSeed'},
    evidence:'15 frames at 30 fps, lengths 20/40/56/80, seeds 2/7/42, transparent. Base, emission and composite.'}};
  const channels=['base','light','alpha','final'];
  const keyFor=doc=>Object.keys(verified).find(id=>Object.values(verified[id].inputs).every(k=>doc.variables?.[k]));
  const round=n=>Math.round(n*100000)/100000;
  function record(id){
    if(!Object.hasOwn(index.records,id))throw Error('Unknown effect. Use search_pixelfx for an effect_id.');
    return index.records[id];
  }
  function matches(id,m,query){
    const item=record(id);
    const hay=[id,m.meta.name,m.meta.desc,...(m.meta.tags||[]),...item.helpers,...item.children,...Object.keys(item.calls),
      ...Object.keys(m.meta.options||{}),verified[id]?'verified editable':'',m.act?'rig':''].join(' ').toLowerCase();
    return query.trim().toLowerCase().split(/\s+/).every(t=>hay.includes(t));
  }
  function detail(id,m){
    const row=record(id),q=m.meta;
    return {effect_id:id,name:q.name,description:q.desc,size:q.size,origin:q.origin,loop:!!q.loop,frames:row.frames,fps:index.hz,
      rig:!!m.act,factory:!!m.create,back:row.back,options:q.options||{},drawing_calls:row.calls,helpers:row.helpers,
      children:row.children,mapping:map(id),coverage:verified[id]||'Reference only',source:index.revision};
  }
  async function search({query='',effect_id,offset=0}={}){
    const {fx}=await S.ready();
    if(effect_id)return detail(effect_id,fx[effect_id]);
    if(!Number.isInteger(offset)||offset<0||typeof query!=='string')throw Error('Use a text query and nonnegative offset.');
    const ids=Object.keys(fx).filter(id=>matches(id,fx[id],query));
    return {total:ids.length,offset,results:ids.slice(offset,offset+8).map(id=>({effect_id:id,name:fx[id].meta.name,
      rig:!!fx[id].act,verified_example:!!verified[id],size:fx[id].meta.size}))};
  }
  // Raw channel errors include hidden RGB. The alpha pass isolates silhouette errors.
  function diff(a,b,w,pass){
    let left=w,right=-1,top=Infinity,bottom=-1,changed=0,sum=0,max=0,at=-1;
    const first=pass==='alpha'?3:0,last=pass==='light'?3:4;
    for(let j=0;j<a.length;j+=4){
      let delta=0;
      for(let k=first;k<last;k++){
        const v=Math.abs(a[j+k]-b[j+k]);sum+=v;delta=Math.max(delta,v);
      }
      if(!delta)continue;
      if(delta>max){max=delta;at=j;}
      changed++;
      const x=(j/4)%w,y=Math.floor(j/4/w);
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    const r={changed,mae:round(sum*4/(a.length*(last-first))),peak:max};
    if(changed)Object.assign(r,{bounds_xywh:[left,top,right-left+1,bottom-top+1],
      peak_xy:[at/4%w,Math.floor(at/4/w)],reference:[...a.slice(at+first,at+last)],draft:[...b.slice(at+first,at+last)]});
    return r;
  }
  function picture({reference,draft},pass){
    const a=reference[pass],b=draft[pass],left=a.slice(),right=b.slice(),heat=new Uint8ClampedArray(a.length);
    for(let i=0;i<a.length;i+=4){
      if(pass==='alpha'){
        left.fill(a[i+3],i,i+3);right.fill(b[i+3],i,i+3);
      }
      if(pass==='light'||pass==='alpha')left[i+3]=right[i+3]=255;
      let delta=0;
      for(let k=0;k<4;k++)delta=Math.max(delta,Math.abs(left[i+k]-right[i+k]));
      if(!delta)continue;
      const v=Math.max(80,delta);
      const missing=pass==='alpha'?a[i+3]>b[i+3]:left[i+3]>right[i+3];
      const extra=pass==='alpha'?a[i+3]<b[i+3]:left[i+3]<right[i+3];
      heat[i]=extra?29:v;heat[i+1]=missing?53:v;heat[i+2]=extra?v:61;heat[i+3]=255;
    }
    return [left,right,heat];
  }
  function place(data,w,h,W,H,dx,dy){
    if(!dx&&!dy&&w===W&&h===H)return data;
    const result=new Uint8ClampedArray(W*H*4),x=Math.max(0,-dx),end=Math.min(w,W-dx);
    if(x<end)for(let y=Math.max(0,-dy);y<Math.min(h,H-dy);y++)
      result.set(data.subarray((y*w+x)*4,(y*w+end)*4),((y+dy)*W+x+dx)*4);
    return result;
  }
  async function open(doc,{effect_id=keyFor(doc),node_id=doc.output,frame_offset=0,seed,length}={}){
    const row=record(effect_id),{fx,core}=await S.ready(),m=fx[effect_id],meta=m.meta;
    if(!Number.isInteger(frame_offset)||Math.abs(frame_offset)>360)throw Error('Use an integer frame offset from −360 to 360.');
    if(!doc.nodes.some(n=>n.id===node_id))throw Error('Unknown node. Read the project for node IDs.');
    const [W,H]=meta.size,[x,y]=meta.origin,w=doc.width,h=doc.height,frames=doc.frames||24,fps=doc.fps||12;
    const origin=doc.points?.find(p=>p.name==='Origin'),dx=origin?x-origin.x:0,dy=origin?y-origin.y:0;
    const options={},binding=verified[effect_id]?.inputs||{};
    for(const key of new Set(['length','seed',...Object.keys(binding)])){
      const value=key==='length'?length:key==='seed'?seed:undefined;
      const v=value??(binding[key]?doc.variables?.[binding[key]]?.[0]:undefined);
      if(v===undefined)continue;
      if(typeof meta.options?.[key]==='boolean'){
        if(v!==0&&v!==1)throw Error('Use 0 or 1 for '+key);
        options[key]=!!v;
        continue;
      }
      const scale=verified[effect_id]?.precision?.[key];
      if(scale){
        const [lo,hi]=S.numbers(meta.options)[key];
        if(!(v>=lo&&v<=hi&&Math.round(v*scale)/scale===v))throw Error('Unsupported reference '+key);
        options[key]=v;
        continue;
      }
      const max=key==='seed'?999999:key==='speed'?Math.max(512,Math.ceil(meta.options?.speed*1.75)):512;
      if(!Number.isSafeInteger(v)||typeof meta.options?.[key]!=='number'||v<(key==='seed'?0:1)||v>max)
        throw Error('Unsupported reference '+key+' or value outside '+(key==='seed'?'0–999999':'1–'+max)+'. Check search_pixelfx defaults.');
      options[key]=v;
    }
    if(effect_id===keyFor(doc)){
      if(validRamp(doc.fxPalette))options.palette=doc.fxPalette.slice();
      for(const [key,count] of Object.entries(verified[effect_id].colors||{})){
        const value=doc.fxTints?.[key];
        if(validTint(value,count))options[key]=structuredClone(value);
      }
    }
    const warnings=[];
    if(W!==w||H!==h)warnings.push('Canvas mismatch. Comparing only the reference viewport.');
    if(!origin)warnings.push('No Origin point. Using the top left.');
    else if(dx||dy)warnings.push('Origin differs. Aligned by the named Origin point.');
    if(frames!==row.frames||fps!==30||!!meta.loop!==(doc.loop!==false))warnings.push('Timeline differs. Sampling draft at reference times, wrapping loops or holding the last frame.');
    if(frame_offset)warnings.push('A draft time offset is active.');
    const info={effect_id,node_id,reference_size:[W,H],reference_origin:[x,y],draft_shift:[dx,dy],frame_offset,options,
      reference_frames:row.frames,loop:!!meta.loop,fps:30,warnings};
    const f=core.createFrame(W,H),empty=new Uint8ClampedArray(w*h*4);
    const run=new R();run.device=null;
    const budget={...E.limits,cache:Math.min(E.limits.cache,8*1024*1024)};
    let instance,last=-1;
    function read(frame){
      if(!Number.isInteger(frame)||frame<0||frame>=row.frames)throw Error('Use a PixelFX frame from 0 to '+(row.frames-1));
      if(last<0||frame<=last){instance=core.createFx(m,{...options,x,y});last=0;}
      while(last<frame){instance.update(1/30);last++;}
      core.clearFrame(f);instance.draw(f);
      const reference={base:new Uint8ClampedArray(f.color.buffer).slice(),light:new Uint8ClampedArray(f.light.buffer).slice(),
        final:core.composite(f,new Uint8ClampedArray(W*H*4))};
      reference.alpha=reference.final;
      const n=Math.floor(frame*fps/30)+frame_offset;
      const at=doc.loop===false?Math.max(0,Math.min(frames-1,n)):(n%frames+frames)%frames;
      let draft;
      run.visit(doc,at,[node_id],budget,(_,version,get)=>{
        const data=get(),pair=E.lighting.split(data);
        const aligned=a=>place(a,w,h,W,H,dx,dy).slice();
        draft={base:aligned(pair?.base||data),light:aligned(pair?.light||empty),final:aligned(data),separated:!!pair};
        draft.alpha=draft.final;
      });
      const errors=Object.fromEntries(channels.map(k=>[k,diff(reference[k],draft[k],W,k)]));
      return {frame,draft_frame:at,errors,reference,draft};
    }
    return {info,read,close:()=>run.clear()};
  }
  async function scan(doc,args={},onProgress=()=>{},cancelled=()=>false){
    const job=await open(doc,args);
    const {info}=job,one=args.frame!==undefined,from=one?args.frame:0,end=one?from+1:info.reference_frames;
    const stats=Object.fromEntries(channels.map(k=>[k,{changed_frames:0,changed_pixels:0,first:null,worst:null}]));
    const report={...info,scope:one?'single frame':'complete reference timeline',tested:0,matching:0,first_difference:null,passes:stats};
    let previous,initial,then=performance.now(),worstTime=0,work=0;
    const [W,H]=info.reference_size;
    const jump=(a,b)=>({reference:diff(a.a,b.a,W,'final').mae,draft:diff(a.b,b.b,W,'final').mae});
    if(one&&!Number.isInteger(from)){job.close();throw Error('Use an integer reference frame.');}
    try{
      for(let i=from;i<end;i++){
        if(cancelled())throw Error('Comparison cancelled');
        const start=performance.now(),{reference,draft,errors,draft_frame}=job.read(i);
        const passes=channels.filter(k=>errors[k].changed>0);
        report.tested++;
        if(!passes.length)report.matching++;
        else report.first_difference??={frame:i,draft_frame,passes};
        for(const k of passes){
          const r=stats[k],q=errors[k];
          r.changed_frames++;r.changed_pixels+=q.changed;r.first??=i;
          if(!r.worst||r.worst.mae<q.mae)r.worst={frame:i,draft_frame,...q};
        }
        if(!draft.separated&&info.warnings.every(s=>!s.startsWith('Flat output')))
          info.warnings.push('Flat output on one or more frames. Measuring as base with zero separate light.');
        if(!one){
          const cur={a:reference.final.slice(),b:draft.final.slice()};
          if(previous){
            const q=jump(previous,cur),gap=Math.abs(q.reference-q.draft);
            if(!report.motion||report.motion.gap<gap)report.motion={to_frame:i,...q,gap:round(gap)};
          }
          initial??=cur;previous=cur;
        }
        const ms=performance.now()-start;work+=ms;worstTime=Math.max(worstTime,ms);
        if(performance.now()-then>14||i===end-1){
          onProgress(report.tested,end-from);
          if(i!==end-1)await new Promise(resolve=>setTimeout(resolve,0));
          then=performance.now();
        }
      }
      if(!one&&info.loop&&previous)report.seam=jump(previous,initial);
      report.exact=!one&&!info.warnings.some(w=>!w.startsWith('Flat output'))&&report.matching===info.reference_frames;
      report.timing_ms={mean:round(work/report.tested),max:round(worstTime)};
      report.guidance=[];
      if(report.first_difference){
        const {frame,passes}=report.first_difference;
        report.guidance.push('First difference F'+frame+' · '+passes.join(', ')+'. '+(passes.includes('base')?
          'Inspect shape, palette, pivot and particle visibility.':passes.includes('light')?
          'Inspect light strength, falloff and subpixel placement with probe_light.':'Inspect opacity and compositing.'));
      }
      if(report.seam)report.guidance.push('Wrap MAE compares last to first. Compare to reference motion before treating a jump as a defect.');
      return report;
    }finally{job.close();}
  }
  // Mapping candidates are leads for reconstruction. Only fixtures can
  // promote a recipe to verified. An imported helper may cover multiple calls.
  const routes={
    line:'pixel_line',px:'pixel_shape',dot:'particle_paint',disc:'particle_paint',shade:'math_field',
    glow:'radial_light',glowLine:'segment_light',glowRing:'ring_light',light:'radial_light',
    add:'light_pass',each:'math_field',put:'math_field',circle:'pixel_shape',rect:'pixel_shape',
    ellipse:'math_field',ring:'math_field',polyline:'pixel_line',beam:'math_field',
    blend:'blend',blendPx:'blend',arc:'math_field',tri:'math_field',poly:'math_field'
  };
  function map(id){
    const r=record(id),ops=Object.keys(r.calls),out={};
    for(const name of ops)out[name]=routes[name]||null;
    // A passing graph only proves its recorded recipe and parameter sweep.
    // No general operator equivalence follows from that fixture.
    const blocked=r.helpers.filter(k=>['Particles','Blazes','Lights','Bits','chain'].includes(k));
    return {candidates:out,unmapped:ops.filter(k=>!out[k]),needs_runtime:blocked,
      helpers_to_review:r.helpers.filter(k=>k.includes('#')||['Particles','Blazes','Lights','Bits','chain'].includes(k))};
  }
  const validRamp=p=>Array.isArray(p)&&p.length>=2&&p.length<=24&&p.every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c));
  const validTint=(v,count)=>count===1?typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v):validRamp(v);
  function recipe(id,options={},part){
    if(!Object.hasOwn(factories,id))return null;
    const {inputs,colors={palette:8}}=verified[id],tints={};
    for(const [key,v] of Object.entries(options)){
      if(Object.hasOwn(inputs,key)){
        const scale=verified[id].precision?.[key];
        if(scale&&(!Number.isFinite(v)||Math.round(v*scale)/scale!==v))return null;
        if(typeof defaults[id][key]==='boolean'&&typeof v!=='boolean')return null;
        continue;
      }
      const count=colors[key];
      if(!Object.hasOwn(colors,key)||!validTint(v,count))return null;
      tints[key]=count===1?v:Array.from({length:count},(_,i)=>v[Math.round(i*(v.length-1)/(count-1))]);
    }
    const doc=factories[id](part,tints.palette,tints);
    for(const [k,v] of Object.entries(options)){
      if(k==='palette')doc.fxPalette=v.slice();
      else if(Object.hasOwn(colors,k))(doc.fxTints??={})[k]=structuredClone(v);
      else doc.variables[inputs[k]]=[typeof v==='boolean'?Number(v):v];
    }
    return doc;
  }
  // Convert only independent, supported passes. Preserve authored cues and
  // custom options in the reference player until their semantics are covered.
  function fits(doc){
    if(!doc||doc.nodes.length>E.limits.nodes||Math.max(doc.width,doc.height)>E.limits.edge)return false;
    try{E.validate(doc);return true;}
    catch(err){
      if(/exceeds device budget|simultaneous surfaces|Image budget exceeded/.test(err.message))return false;
      throw err;
    }
  }
  // Cache decisions for immutable bundled recipes only. A layer with
  // non-default options is always checked independently.
  const available=new Map();
  function canOpen(id){
    if(!Object.hasOwn(factories,id))return false;
    if(!available.has(id))available.set(id,fits(recipe(id)));
    return available.get(id);
  }
  function examples(){return Object.keys(verified).filter(canOpen).map(id=>recipe(id));}
  function nativeCue(d,c){
    const plan=S.cuePlan(c);
    if(!plan)return c;
    const {id,options,g,x,y,track,moves,duration,travel}=plan;
    const doc=recipe(id,options,c.role);
    if(!doc)return c;
    // Render on the parent canvas so sparks leaving the child's original
    // viewport and glows near its edge are preserved.
    const anchor=doc.points.find(p=>p.name==='Origin');
    const dx=g.ox+x-anchor.x,dy=g.oy+y-anchor.y;
    for(const n of doc.nodes){
      if(n.type==='particle_emit'||n.type==='pixel_stamp'){
        n.p.x+=dx;n.p.y+=dy;
        if(travel){
          const pos=n.expressions?.x;
          n.expressions={...n.expressions,x:pos?'('+pos+')+'+dx+'+cueX':'base+cueX'};
        }
      }
      if(travel&&n.type==='math_field'){
        n.expressions={...n.expressions,originX:'base+cueX'};
        if(id==='projectiles/bullet-tracer')n.continuousX=true;
      }
      if(n.type==='math_field'){n.p.originX+=dx;n.p.originY+=dy;}
    }
    Object.assign(doc,{width:g.w,height:g.h,frames:g.ticks,effectClock:{track:'cueTicks',fps:120,ticks:duration},
      points:[{name:'Origin',x:g.ox,y:g.oy},{name:'Cue',x:g.ox+x,y:g.oy+y}]});
    doc.variables.cueTicks=track;
    if(travel){
      doc.variables.cueX=travel;
      doc.effectClock.travel='cueX';
      doc.loop=false;
    }
    if(!fits(doc))return c;
    const {id:parent,cue,role,options:old,edits,actor,target,shake,light,backdrop,...clip}=c;
    return {...clip,kind:'graph',offset:c.offset-plan.first,graph:S.graph(d,doc,c.start).graph,fxSource:id,fxParent:parent,
      ...(travel?{travelMode:id==='projectiles/arrow'?'Face travel':'Bend trail'}:{}),
      fxOptions:structuredClone(options),fxRole:role,...(shake?{cameraMoves:moves}:{})};
  }
  function nativeLayer(d,c){
    if(c.kind!=='fx')return c;
    if(c.cue!==undefined)return nativeCue(d,c);
    if(!Object.hasOwn(factories,c.id))return c;
    const scene=['ground','backdrop'].includes(c.role);
    if(c.id==='holy/halo'&&c.reaction&&!scene)return c;
    if(!scene&&(!['front','back'].includes(c.role)||c.light!==100))return c;
    const kind=c.role==='ground'?'ground':c.backdrop;
    if(scene&&!['ground','sky','dark','black','light'].includes(kind))return c;
    const {w,h,ox,oy,ticks}=S.layout(c.id);
    const doc=scene?G.scenery(E,kind,w,h,ox,oy,ticks):recipe(c.id,c.options,c.role);
    if(!fits(doc))return c;
    const {id,role,options,edits,actor,target,shake,light,backdrop,...clip}=c;
    if(!scene&&record(id).back)doc.title+=role==='back'?' · Rear':' · Front';
    return {...clip,kind:'graph',graph:S.graph(d,doc,c.start).graph,fxSource:id,fxOptions:structuredClone(options),fxRole:role,...(scene?{fxBackground:kind}:{})};
  }
  function template(id,source){
    const d=S.template(id,source);
    d.tracks=d.tracks.map(c=>nativeLayer(d,c));
    return S.validate(d);
  }
  function sourceControls(doc,id,part){
    if(!Object.hasOwn(defaults,id)||!['front','back'].includes(part)||keyFor(doc)!==id)return null;
    const base=defaults[id],ranges={},switches={},swatches={},opts={},spec=verified[id];
    for(const [key,range] of Object.entries(S.numbers(base)))ranges[spec.inputs[key]]=range;
    for(const [key,value] of Object.entries(base)){
      if(typeof value==='number')continue;
      if(typeof value==='boolean'){switches[spec.inputs[key]]=key;continue;}
      const v=key==='palette'?doc.fxPalette:doc.fxTints?.[key];
      if(validTint(v,Array.isArray(value)?value.length:1))opts[key]=structuredClone(v);
      swatches[key]=structuredClone(opts[key]??value);
    }
    // Use a pair of unmodified recipes to identify affected color ports.
    // Never replace the edited graph, wiring, expressions or custom colors.
    let previous=recipe(id,opts,part);
    function tint(key,index,color){
      if(!Object.hasOwn(swatches,key)||!validTint(color,1))return false;
      const values=swatches[key];
      if(!Number.isInteger(index)||index<0||index>=(Array.isArray(values)?values.length:1))return false;
      if(Array.isArray(values)){values[index]=color;opts[key]=values.slice();}
      else opts[key]=swatches[key]=color;
      const next=recipe(id,opts,part);
      const live=new Map(doc.nodes.map(n=>[n.id,n]));
      for(let i=0;i<previous.nodes.length;i++){
        const old=previous.nodes[i],fresh=next.nodes[i],n=live.get(old.id);
        if(!n||n.type!==old.type||n.desktopIndex!==undefined||n.colorRamp)continue;
        for(const [port,v] of Object.entries(old.p)){
          if(!validTint(v,1)||v===fresh.p[port]||n.p[port]!==v||n.expressions?.[port]||n.keys?.some(k=>k.key===port))continue;
          n.p[port]=fresh.p[port];
        }
        // Faceted ramps derive their edge remap from duplicate stops.
        if(old.field!==fresh.field&&n.field===old.field)n.field=fresh.field;
      }
      if(key==='palette')doc.fxPalette=opts[key].slice();
      else (doc.fxTints??={})[key]=structuredClone(opts[key]);
      previous=next;
      return true;
    }
    return {ranges,switches,swatches,tint};
  }
  return {fits,canOpen,examples,sourceControls,nativeLayer,template,recipe,example:id=>recipe(id),search,open,scan,picture,diff,keyFor,verified,matches,map,channels,record,revision:index.revision};
})();
if(typeof module!=='undefined')module.exports=FxReview;
