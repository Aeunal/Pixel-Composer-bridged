// Usage: node android/tests/render-samples.cjs OUTPUT_FOLDER [EXTRACTED_APK_ASSETS] [TITLE FRAME [NODE_ID]]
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
const [title,index,target]=process.argv.slice(4);
for(const e of PCArchive.examples.filter(e=>e.section==='Sample Projects')){
  if(title&&title!==e.title)continue;
  const data=JSON.parse(z.inflateSync(Buffer.from(e.body,'base64')));
  // Independent regression fixture. The previous renderer used correct
  // winding only when rotation was encoded as a quaternion. Encode the
  // same 180-degree Y rotation without altering any other project input.
  const quaternion=target==='quaternion';
  if(quaternion){
    const plane=data.nodes.find(n=>n.type==='Node_3D_Mesh_Plane');
    const rotation=plane.inputs[1].r;
    require('node:assert/strict').deepEqual(rotation.d,[0,180,0]);
    rotation.d=[0,1,0,0];
  }
  const {doc,outputMapped}=D.convert(data),frame=title?Number(index):frames[e.title]||0;
  if(!Number.isInteger(frame)||frame<0||frame>=(doc.frames??24))throw Error('Frame outside project timeline');
  if(process.env.PARTICLE_CAMERA==='1'){
    for(const n of doc.nodes)if(n.renderParams?.emitter&&!n.renderParams.normals)D.particleCamera(doc,n,true);
  }
  const layers=target==='layers';
  const output=target===undefined||layers||quaternion?doc.output:Number(target);
  if(!doc.nodes.some(n=>n.id===output))throw Error('No such mobile node');
  if(title&&!target&&!outputMapped)throw Error('No mapped output. Specify a mobile node ID.');
  const id=rows.length,run=new Execution();
  if(layers){
    // Stream intermediates in dependency order. Never use the final cover
    // as a reference for a node or load reference data in the renderer.
    const trace=[];
    for(const n of E.order(doc,[output])){
      const file='layer-'+n.id+'.rgba';
      run.visit(doc,frame,[n.id],E.limits,(_,version,read)=>fs.writeFileSync(path.join(dir,file),read()));
      trace.push({file,node:n.id,type:n.type,desktopNode:n.desktopIndex==null?null:n.desktopIndex+1,
        inputs:n.inputs,label:n.label,seed:n.p.seed,bypass:!!n.bypass});
    }
    fs.writeFileSync(path.join(dir,'layers.json'),JSON.stringify({title,frame,width:doc.width,height:doc.height,trace},null,2));
  }
  run.visit(doc,frame,[output],E.limits,(_,version,read)=>{
    const pixels=read();
    if(pixels.length!==doc.width*doc.height*4)throw Error(e.title);
    fs.writeFileSync(path.join(dir,id+'.rgba'),pixels);
  });
  fs.writeFileSync(path.join(dir,id+'-desktop.png'),Buffer.from(e.image.split(',')[1],'base64'));
  rows.push({id,title:e.title,frame,output,width:doc.width,height:doc.height,outputMapped});
}
if(!rows.length)throw Error('Sample not found');
fs.writeFileSync(path.join(dir,'samples.json'),JSON.stringify(rows,null,2));
