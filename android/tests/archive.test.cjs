const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const D=require('../assets/desktop.js'),E=require('../assets/engine.js');
const path=process.env.ARCHIVE_FILE||__dirname+'/../assets/archive.js';
test('bundled desktop library, offline conversions and unmodified round trips',async t=>{
  if(!fs.existsSync(path))return t.skip('Run pack.py to check the desktop library');
  require(path);
  const {nodes,examples}=globalThis.PCArchive;
  let mapped=0,outputs=0,total=0,graphs=0;
  for(const item of examples){
    const data=await D.read(Buffer.from(item.body,'base64'));
    const result=D.convert(data);
    assert.deepEqual(D.patch(result.doc).data,data,item.title);
    mapped+=result.count;total+=data.nodes.length;outputs+=Number(result.outputMapped);graphs+=Number(!!result.count);
    // Keep the same topology but bound the smoke render on CI.
    const hasImage=result.doc.nodes.some(n=>n.type==='image');
    const pixels=E.render(hasImage?result.doc:{...result.doc,width:15,height:13});
    assert.ok(pixels.has(result.doc.output));
    if(result.slots.length&&result.count)E.validate(D.apply(result,E.example(),3));
  }
  console.log('Archive:',examples.length,'projects,',graphs,'with mobile branches,',outputs,'output adapters,',mapped,'of',total,'nodes mapped,',nodes.length,'definitions');
  if(!process.env.ARCHIVE_FILE){
    assert.equal(graphs,examples.length);
    assert.ok(outputs>=76);
    assert.ok(nodes.length>=982);
    assert.ok(examples.filter(e=>!e.collection).length>=33);
    assert.ok(examples.filter(e=>e.collection).length>=82);
    assert.ok(nodes.find(n=>n.key==='Node_Shape').ports[16]);
  }
});
