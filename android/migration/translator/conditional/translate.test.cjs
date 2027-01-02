'use strict';

const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {analyze}=require('./translate.cjs'),generate=require('./generate.cjs');
const read=name=>fs.readFileSync(path.resolve(__dirname,'../../../assets/pixelfx/src',name),'utf8');
const source=read('fx/projectiles/magic-missile.js'),simulation=read('core/sim.js');

test('Acorn counts charge, flight, implicit spawn and burst RNG draws',()=>{
  a.deepEqual(analyze(source,{simulation}),{
    phases:[{steps:24,trials:[{chance:.8,skip:4}]},{steps:74,trials:[{chance:.6,skip:5},{chance:.25,skip:7}]}],
    impact:[{particles:26,stride:6,offset:0},{particles:18,stride:4,offset:156},{particles:14,stride:8,offset:228}],
    implicit:1
  });
});

test('changing the source changes generated field expressions',()=>{
  const modified=source.replace('R.chance(0.6)','R.chance(0.45)')
    .replace('R.range(-50, 50), R.range(-50, 50)','R.range(-50, 50) + R.range(-1, 1), R.range(-50, 50)');
  const graph=generate(modified,simulation);
  const fields=graph.nodes.map(node=>node.field).filter(Boolean).join('\n');
  a.match(fields,/rngTrials\(seed,chargeEnd,74,\.45,6,\.25,7\)/);
  a.match(fields,/if\(flying,rngAt\(seed,vx\)<\.45,/);
  a.match(fields,/mote\+1\+6\*\(rngAt\(seed,mote\)<\.45\)/);
});

test('unknown random control flow fails closed',()=>{
  const changed=source.replace('if (R.chance(0.6)) ps.spawn','if (R.chance(0.6)) if(t<.4) ps.spawn');
  a.throws(()=>analyze(changed,{simulation}),/Nested stochastic control flow/);
  const altered=simulation.replace('this.R.next() * 100','(life > 1 ? this.R.next() : 0) * 100');
  a.throws(()=>analyze(source,{simulation:altered}),/conditional draws inside particle spawn/);
});

test('generated reference graph matches the checked-in editable fixture',()=>{
  const expected=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../../Magic-Missile-Trials.pcm.json'),'utf8'));
  a.deepEqual(generate(),expected);
  const checked=JSON.parse(fs.readFileSync(path.join(__dirname,'Magic-Missile-AST.pcm.json'),'utf8'));
  a.deepEqual(checked,expected);
});
