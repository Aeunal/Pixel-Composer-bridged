'use strict';
// Usage: node android/tests/fx-coverage.cjs > PixelFX-Coverage.csv
// Derive from the same audited index and mapping as the phone and assistant.
const V=require('../assets/fx-review'),S=require('../assets/stage');
const csv=v=>'"'+String(v).replaceAll('"','""')+'"';
const row=values=>process.stdout.write(values.map(csv).join(',')+'\r\n');
(async()=>{
  const {fx}=await S.ready();
  row(['Effect','ID','Graph status','Evidence','Rig','Factory','Back layer','Loop','Frames at 30 fps','Width','Height',
    'Origin X','Origin Y','Drawing calls at defaults','Unmapped calls','Candidate nodes (unverified)','Runtime review',
    'Imported helpers and constants','Child effects','Default options','Revision']);
  for(const [effect_id,mod] of Object.entries(fx)){
    const r=await V.search({effect_id}),m=r.mapping,proof=V.verified[effect_id];
    row([mod.meta.name,effect_id,proof?'Verified example':'Reference only',proof?.evidence||'',r.rig,r.factory,r.back,r.loop,r.frames,
      ...r.size,...r.origin,Object.entries(r.drawing_calls).map(([k,v])=>k+' '+v).join(' | ')||'Direct row helper',
      m.unmapped.join(' | '),Object.entries(m.candidates).filter(([,v])=>v).map(([k,v])=>k+' → '+v).join(' | '),
      m.needs_runtime.join(' | '),r.helpers.join(' | '),r.children.join(' | '),JSON.stringify(r.options),r.source]);
  }
})().catch(e=>{console.error(e);process.exitCode=1});
