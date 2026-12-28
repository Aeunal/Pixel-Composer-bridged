const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const D=require('../assets/desktop.js'),E=require('../assets/engine.js');
const path=process.env.ARCHIVE_FILE||__dirname+'/../assets/archive.js';
test('bundled desktop library, offline conversions and unmodified round trips',async t=>{
  if(!fs.existsSync(path))return t.skip('Run pack.py to check the desktop library');
  require(path);
  const {nodes,examples}=globalThis.PCArchive;
  const motion=require("../assets/motion.js");
  const specs=new Map(nodes.map(n=>[n.key.toLowerCase(),n]));
  let fields=0;
  let frames=0,mapped=0,outputs=0,total=0,graphs=0;
  for(const item of examples){
    const data=await D.read(Buffer.from(item.body,'base64'));
    if(!process.env.ARCHIVE_FILE){
      const ids=new Map(data.nodes.map(n=>[n.id,n]));
      for(const n of data.nodes)for(const [i,port] of (n.inputs||[]).entries()){
        if(!port)continue;
        const field=D.inputDescriptor(specs.get(n.type.toLowerCase()),n,i,id=>ids.get(id));
        assert.ok(field?.[0]&&field[1],item.title+' '+n.type+' '+i);
        fields++;
      }
    }
    const result=D.convert(data);
    assert.deepEqual(D.patch(result.doc).data,data,item.title);
    mapped+=result.count;total+=data.nodes.length;outputs+=Number(result.outputMapped);graphs+=Number(!!result.count);
    // Keep the same topology but bound the smoke render on CI.
    const hasImage=result.doc.nodes.some(n=>n.type==='image');
    const pixels=E.render(hasImage?result.doc:{...result.doc,width:15,height:13});
    assert.ok(pixels.has(result.doc.output));
    if(result.outputMapped){
      const d=result.doc;
      let varied=false;
      for(const frame of [0,Math.floor(d.frames/2),d.frames-1]){
        const out=E.render(motion.sample(d,frame),new Map(),[d.output]).get(d.output);
        assert.equal(out.length,4*d.width*d.height,item.title);
        const packed=new Uint32Array(out.buffer,out.byteOffset,out.length/4);
        if(packed.some(x=>x!==packed[0]))varied=true;
        frames++;
      }
      if(item.section!=='Templates')assert.ok(varied,'Unexpected uniform output for '+item.title);
    }
    if(result.slots.length&&result.count)E.validate(D.apply(result,E.example(),3));
  }
  console.log('Sampled',frames,'frames at device-limited resolution');
  console.log('Archive:',examples.length,'projects,',graphs,'with mobile branches,',outputs,'output adapters,',mapped,'of',total,'nodes mapped,',nodes.length,'definitions');
  if(!process.env.ARCHIVE_FILE){
    assert.equal(graphs,examples.length);
    console.log('Typed inputs',fields);assert.ok(fields>=35704);
    assert.ok(outputs>=78);
    assert.ok(nodes.length>=982);
    assert.ok(examples.filter(e=>!e.collection).length>=33);
    assert.ok(examples.filter(e=>e.collection).length>=82);
    assert.ok(nodes.find(n=>n.key==='Node_Shape').ports[16]);
  }
});
