'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),a=require('node:assert/strict');
const {createCanvas,ImageData}=require('@napi-rs/canvas');
const lib=path.resolve(process.argv[2]||path.join(__dirname,'../assets'));
const asset=name=>require(lib+'/'+name);
const S=asset('stage'),E=asset('engine');
const context={Stage:S,Engine:E,Effects:asset('effects'),Execution:asset('execution'),ImageData,document:{createElement:()=>createCanvas(1,1)},Vault:{binary:doc=>E.split(E.validate(doc),E.bytes)}};
const C=vm.runInNewContext(fs.readFileSync(lib+'/compositor.js','utf8')+'\nCompositor',context);
// Compare complete templates and transformed effect-only inserts. Keep the
// bundled player as an independent control even after a recipe is promoted.
const V=asset('fx-review'),Streams=asset('streams');
async function encode(scene,doc,kind){
  const parts=[];
  await Streams.render({doc,kind,profile:E.limits,readPixels:i=>
    scene.draw(i).getContext('2d').getImageData(0,0,doc.width,doc.height).data},
    ()=>{},()=>false,p=>parts.push(Buffer.from(p)));
  return Buffer.concat(parts);
}
(async()=>{
  const {core}=await S.ready();
  const selection=process.argv.slice(3);
  // --draft ID file compares an isolated front layer without registering it.
  const draft=selection[0]==='--draft';
  let graph;
  if(draft){
    a.equal(selection.length,3,'Expected --draft ID file');
    graph=E.validate(JSON.parse(fs.readFileSync(selection.pop(),'utf8')));
    selection.shift();
  }
  if(!draft)for(const id of selection)a.ok(Object.hasOwn(V.verified,id),'Unknown native graph '+id);
  for(const id of selection.length?new Set(selection):Object.keys(V.verified)){
    if(id==='holy/halo'){
      const posed=S.rig('holy/halo');
      const posedRaw=S.template('holy/halo',posed),posedNative=V.template('holy/halo',posed);
      const posedLeft=C.create(posedRaw,core),posedRight=C.create(posedNative,core);
      const posedPixels=(scene,n)=>scene.draw(n).getContext('2d').getImageData(0,0,posedRaw.width,posedRaw.height).data;
      for(let n=0;n<60;n++)a.ok(Buffer.from(posedPixels(posedLeft,n)).equals(Buffer.from(posedPixels(posedRight,n))),'posed halo frame '+n);
      posedLeft.clear();posedRight.clear();
    }
    const frames=graph?.frames??V.example(id).frames;
    for(const mode of ['default','mirror','rotate','transparent']){
      const src=S.rig(id);
      if(draft||id==='holy/halo')src.tracks[0].actor=false;
      if(!draft&&mode==='transparent')src.tracks[0].options={seed:19,palette:['#215489','#8eb8f3','#fbbeaf','#c1f258']};
      const raw=S.template(id,src);
      let native;
      if(draft){
        raw.tracks=raw.tracks.filter(c=>!['ground','backdrop'].includes(c.role));
        a.deepEqual(raw.tracks.map(c=>c.role),['front']);
        const {id:source,role,options,edits,actor,target,shake,light,backdrop,...clip}=raw.tracks[0];
        native=structuredClone(raw);
        native.tracks=[{...clip,kind:'graph',fxSource:id,fxRole:role,fxOptions:options,
          graph:S.graph(native,graph,clip.start).graph}];
        S.validate(native);
      }else native=V.template(id,src);
      a.ok(native.tracks.some(c=>c.kind==='graph'&&c.fxSource===id),id+' should be editable');
      a.ok(native.tracks.every(c=>c.kind==='graph'));
      for(const s of [raw,native]){
        if(mode==='default')continue;
        const flip=mode==='mirror';
        s.width+=42;s.height+=54;s.transparent=mode==='transparent';s.bg='#312c60';s.fps=flip?24:60;
        s.tracks=s.tracks.filter(c=>!['ground','backdrop'].includes(c.role||c.fxRole));
        for(const c of s.tracks)Object.assign(c,{flip,scale:125,rotation:flip?0:32,x:-2,y:4,speed:flip?80:200});
      }
      const left=C.create(raw,core),right=C.create(native,undefined);
      const pixels=(scene,n)=>scene.draw(n).getContext('2d').getImageData(0,0,raw.width,raw.height).data;
      // Save independent forward renders so a shared seek bug cannot pass.
      const seeks=[frames-1,2,frames>>1,0,7,1,frames-1,0].filter(n=>n<frames);
      const expected=new Map();
      for(let n=0;n<frames;n++){
        const frame=Buffer.from(pixels(left,n));
        if(seeks.includes(n))expected.set(n,frame);
        a.ok(frame.equals(Buffer.from(pixels(right,n))),id+' '+mode+' frame '+n);
      }
      for(const n of seeks){
        a.ok(expected.get(n).equals(Buffer.from(pixels(right,n))),id+' '+mode+' seek '+n);
      }
      if(mode==='transparent'){
        for(const kind of ['gif','sheet']){
          const baseline=await encode(left,raw,kind);
          a.ok(baseline.length&&baseline.equals(await encode(right,native,kind)),id+' '+kind);
        }
      }
      left.clear();right.clear();
    }
    console.log(id,frames*4,'exact stage frames, GIF and sheet');
  }
})().catch(e=>{console.error(e);process.exitCode=1});
