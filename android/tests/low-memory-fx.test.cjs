'use strict';
// Simulate Android's low-RAM signal before requiring the engine in this test process.
global.AndroidFiles={memoryClass:()=>-128};
const test=require('node:test'),a=require('node:assert/strict');
const E=require('../assets/engine'),V=require('../assets/fx-review'),S=require('../assets/stage');
test('low RAM keeps small layers editable without opening oversized combined graphs',async()=>{
  await S.ready();
  a.equal(E.limits.nodes,32);
  a.ok(V.canOpen('projectiles/arrow'));
  a.ok(V.canOpen('impacts/hit-spark'));
  a.ok(!V.canOpen('pickups/crystal-shard'));
  a.ok(!V.canOpen('pickups/loot-beam'));
  a.ok(!V.canOpen('unknown'));
  const examples=V.examples();
  for(const doc of examples)E.validate(doc);
  for(const id of Object.keys(V.verified)){
    const doc=V.template(id);
    S.validate(JSON.parse(JSON.stringify(doc)));
    for(const layer of doc.tracks)if(layer.kind==='graph')a.ok(V.fits(JSON.parse(layer.graph)));
    if(id==='pickups/crystal-shard'){
      a.equal(doc.tracks.find(c=>c.role==='front').kind,'fx');
      a.ok(doc.tracks.some(c=>c.kind==='graph'&&c.fxRole==='back'));
    }
    if(id==='pickups/potion'||id==='pickups/loot-beam'||id==='water/drip')a.ok(doc.tracks.every(c=>c.kind==='graph'));
  }
});
test('Pistol Shots falls back only for the three oversized flashes on low RAM',async()=>{
  await S.ready();
  const stage=V.template('moves/pistol-shots');
  S.validate(JSON.parse(JSON.stringify(stage)));
  a.deepEqual(stage.tracks.filter(c=>c.cue!==undefined).map(c=>c.cue),[0,3,6]);
  for(const id of ['impacts/hit-spark','projectiles/bullet-tracer'])
    a.equal(stage.tracks.filter(c=>c.fxSource===id&&c.kind==='graph').length,3);
});
