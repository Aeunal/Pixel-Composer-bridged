// Usage: node android/tests/render-samples.cjs OUTPUT_FOLDER [EXTRACTED_APK_ASSETS]
// Use the real worker's CPU path. The reference PNG is only decoded by the
// separate comparison step, never supplied to the importer or renderer.
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const dir=process.argv[2];
if(!dir)throw Error('Choose an output directory');
fs.mkdirSync(dir,{recursive:true});
global.AndroidFiles={memoryClass:()=>320};
const assets=path.resolve(process.argv[3]||__dirname+'/../assets');
require(path.join(assets,'archive.js'));
const D=require(path.join(assets,'desktop.js')),E=require(path.join(assets,'engine.js'));
const Execution=require(path.join(assets,'execution.js'));
// Sample after the intro for animated paths and the opening cylinder.
// Smoke's cover is a sheet and has no direct single-frame equivalent.
const frames={'Magic Circle':52,'Sci-fi Hex Hole':24,'Smoke Explosion':10,'Wavy Spiral':12};
const rows=[];
for(const e of PCArchive.examples.filter(e=>e.section==='Sample Projects')){
  const data=JSON.parse(z.inflateSync(Buffer.from(e.body,'base64')));
  const {doc,outputMapped}=D.convert(data),frame=frames[e.title]||0;
  const id=rows.length,run=new Execution();
  run.visit(doc,frame,[doc.output],E.limits,(_,version,read)=>{
    const pixels=read();
    if(pixels.length!==doc.width*doc.height*4)throw Error(e.title);
    fs.writeFileSync(path.join(dir,id+'.rgba'),pixels);
  });
  fs.writeFileSync(path.join(dir,id+'-desktop.png'),Buffer.from(e.image.split(',')[1],'base64'));
  rows.push({id,title:e.title,frame,width:doc.width,height:doc.height,outputMapped});
}
fs.writeFileSync(path.join(dir,'samples.json'),JSON.stringify(rows,null,2));
