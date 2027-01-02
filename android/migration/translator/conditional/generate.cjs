'use strict';

const fs=require('node:fs'),path=require('node:path');
const {analyze,cursor}=require('./translate.cjs');
const core=path.resolve(__dirname,'../../../assets/pixelfx/src');
const read=name=>fs.readFileSync(path.join(core,name),'utf8');
function generate(source=read('fx/projectiles/magic-missile.js'),simulation=read('core/sim.js')){
  const fixture=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../../Magic-Missile-Trials.pcm.json'),'utf8'));
  const {phases:[charge,flight],impact}=analyze(source,{simulation});
  if(charge.trials.length!==1||flight.trials.length!==2||impact.length!==3)
    throw Error('The draft requires one charge trial, two flight trials and three burst loops');
  const chargeEnd=cursor(charge,'0'),flightEnd=cursor(flight,'chargeEnd');
  const [mote,star]=flight.trials, [ejected,sparks,delayed]=impact;
  const lastFlight=charge.steps+flight.steps;
  const fmt=p=>String(p).replace(/^0\./,'.');
  const replace=(label,replacements)=>{
    const n=fixture.nodes.find(n=>n.label===label);
    if(!n?.field)throw Error('Draft rule missing: '+label);
    for(const [prefix,value] of replacements){
      const matches=n.field.split('\n').filter(line=>line.startsWith(prefix));
      if(matches.length!==1)throw Error('Expected one '+prefix+' assignment in '+label);
      n.field=n.field.replace(matches[0],prefix+value);
    }
  };
  replace('Shared RNG cursor',[
    ['chargeEnd = ',chargeEnd],
    ['flightCursor = ',cursor(flight,'chargeEnd','id-'+charge.steps)],
    ['speedX = ',`if(id<${charge.steps},${cursor(charge,'0','id')},if(id<${lastFlight},flightCursor,${flightEnd}+(id-${lastFlight})*${ejected.stride}))`]
  ]);
  replace('Mote births and drag',[
    ['visible = ',`age0>=1/120-.00000001 && k>0 && if(charging,rngAt(seed,vx)<${fmt(charge.trials[0].chance)},if(flying,rngAt(seed,vx)<${fmt(mote.chance)},(id-${lastFlight})%3!=0))`]
  ]);
  replace('Drifting stars',[
    ['chargeEnd = ',chargeEnd],
    ['flightEnd = ',flightEnd],
    ['mote = ',cursor(flight,'chargeEnd','id')],
    ['star = ',`mote+1+${mote.skip}*(rngAt(seed,mote)<${fmt(mote.chance)})`],
    ['visible = ',`age0>=1/120-.00000001 && k>0 && if(flying,rngAt(seed,j)<${fmt(star.chance)},if(burst,i%3==0,1))`],
    ['j = ',`if(flying,star,if(burst,flightEnd+i*${ejected.stride},flightEnd+${delayed.offset}+(id-${flight.steps+ejected.particles})*${delayed.stride}))`]
  ]);
  replace('Spark speed and scatter',[
    ['chargeEnd = ',chargeEnd],
    ['flightEnd = ',flightEnd],
    ['j = ',`flightEnd+${sparks.offset}+id*${sparks.stride}`]
  ]);
  return fixture;
}
if(require.main===module)process.stdout.write(JSON.stringify(generate(),null,2)+'\n');
module.exports=generate;
