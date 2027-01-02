'use strict';
const assert=require('node:assert/strict'),translate=require('./shade.cjs');
const E=require('../../assets/engine'),V=require('../../assets/fx-review'),M=require('../../assets/motion');
const manual=require('./manual.json');
const source=body=>'export function draw(p,t,o){p.shade(-4,-4,4,4,(x,y,out)=>{'+body+'});}';
for(const unsupported of [
  'out.c=C[2]; out.a=.3;', 'out.c=C[3]; out.c=C[4];',
  'return unknown(x);','for(let i=0;i<2;i++)out.c=C[i];','return arbitraryColor;'
])assert.throws(()=>translate(source(unsupported)));
assert.throws(()=>translate(source('return C[2];'),{controls:{'missing:2':'rate'}}));
assert.throws(()=>translate(source('return C[2];').replace('p.shade','p.shade();p.shade')));
assert.notEqual(translate(source('return C[2];')),translate(source('return C[3];')));
// Verify controls that are available only on the mobile editing surface.
for(const [id,index,params] of [
  ['projectiles/laser-bolt',1,{width:23,rate:5,amount:14}],
  ['holy/sunburst',18,{width:32,size:86}]
]){
  const doc=V.example(id),node=doc.nodes.find(n=>n.id===index);
  Object.assign(node.p,params);
  const old=structuredClone(doc);
  old.nodes.find(n=>n.id===index).field=manual[id.split('/')[1]].join('\n');
  const sample=(d,i)=>{
    const f=M.sample(d,i);
    f.nodes=f.nodes.filter(n=>n.id===index);f.output=index;
    return Buffer.from(E.render(f).get(index));
  };
  for(const i of [0,3,7,doc.frames-1])assert(sample(doc,i).equals(sample(old,i)),id+' control regression at '+i);
}
console.log('Unsupported shader guards and mobile-only controls passed');
