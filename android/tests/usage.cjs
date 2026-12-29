// Rebuild with node android/tests/usage.cjs after packing the desktop archive.
// Only mapped, directed surface edges from bundled examples are counted.
const fs=require('node:fs'),z=require('node:zlib'),D=require('../assets/desktop');
require('../assets/archive');
const usage={};
for(const e of PCArchive.examples){
  const {doc}=D.convert(JSON.parse(z.inflateSync(Buffer.from(e.body,'base64'))));
  const types=new Map(doc.nodes.map(n=>[n.id,n.type]));
  for(const type of new Set(types.values())){
    const row=usage[type]??={projects:0,examples:[],next:{}};
    row.projects++;if(row.examples.length<3)row.examples.push(e.title);
  }
  for(const n of doc.nodes)for(const id of n.inputs){
    const row=usage[types.get(id)];
    if(row)row.next[n.type]=(row.next[n.type]||0)+1;
  }
}
for(const row of Object.values(usage))row.next=Object.fromEntries(Object.entries(row.next).sort((a,b)=>b[1]-a[1]).slice(0,4));
const file=__dirname+'/../assets/advice.js';
const s=fs.readFileSync(file,'utf8');
const updated=s.replace(/^  const usage=.*;$/m,'  const usage='+JSON.stringify(usage)+';');
if(process.argv.includes('--check'))require('node:assert/strict').equal(updated,s);
else fs.writeFileSync(file,updated);
console.log(Object.keys(usage).length,'mapped types across',PCArchive.examples.length,'examples');
