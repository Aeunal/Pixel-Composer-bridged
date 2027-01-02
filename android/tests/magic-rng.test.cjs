'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const F=require('../assets/fields');

test('bounded conditional trials preserve a shared Mulberry32 cursor',async()=>{
  const {Rng}=await import('../assets/pixelfx/src/core/math.js');
  const program=F.compile('charge = rngTrials(seed,0,24,.8,4,-1,0)\nindex = rngTrials(seed,charge,frame,.6,5,.25,7)');
  const output=new Map(program.signals).get('index');
  for(const seed of [0,1,6,19,42,999999]){
    const stream=new Rng(seed);
    let offset=0;
    function trial(chance,extra){
      offset++;
      if(stream.next()>=chance)return;
      for(let j=0;j<extra;j++)stream.next();
      offset+=extra;
    }
    for(let i=0;i<24;i++)trial(.8,4);
    for(let frame=0;frame<=74;frame++){
      const values=program.initial.slice();
      values[F.slots.indexOf('seed')]=seed;
      values[F.slots.indexOf('frame')]=frame;
      F.evaluate(program.steps,values,{},null,1,1);
      a.equal(values[output],offset,'seed '+seed+', flight step '+frame);
      trial(.6,5);
      trial(.25,7);
    }
  }
});

test('trial bounds, empty streams and legacy identifiers',()=>{
  for(const [formula,expected] of [
    ['rngTrials(3,9,0,1,4,1,5)',9],
    ['rngTrials(3,9,999,1,100,-1,0)',9+128*65],
    ['rngTrials(3,9,3,0,9,0,7)',15],
    ['rngTrials(3,9,3,1,2,1,5)',36]
  ]){
    const p=F.compile('index = '+formula),v=p.initial.slice();
    F.evaluate(p.steps,v,{},null,1,1);
    a.equal(v[p.index],expected);
  }
  a.doesNotThrow(()=>F.compile('rngTrials = 3\nindex = rngTrials'));
  a.throws(()=>F.compile('index = rngTrials(1,2,3)'));
});
