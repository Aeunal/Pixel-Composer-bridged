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
function read(scene,doc,n){
  if(doc.frames>120&&n%12===0)global.gc?.();
  return scene.draw(n).getContext('2d').getImageData(0,0,doc.width,doc.height).data;
}
async function encode(scene,doc,kind,start,count){
  const parts=[];
  await Streams.render({doc:{...doc,frames:count},kind,profile:E.limits,readPixels:i=>read(scene,doc,i+start)},
    ()=>{},()=>false,p=>parts.push(Buffer.from(p)));
  return Buffer.concat(parts);
}
(async()=>{
  const {core}=await S.ready();
  for(const id of ['moves/arrow-shot','moves/pistol-shots','moves/rocket-launcher']){
    for(const mode of ['default','mirror','rotate','transparent']){
      if(process.argv[3]&&id!==process.argv[3]||process.argv[4]&&mode!==process.argv[4])continue;
      // Isolate the long move so Node releases all native canvas buffers.
      if(id==='moves/rocket-launcher'&&!process.argv[4]){
        require('node:child_process').execFileSync(process.execPath,
          ['--expose-gc',__filename,lib,id,mode],{stdio:'inherit'});
        continue;
      }
      const src=S.rig(id);
      if(mode!=='default'){
        src.tracks[0].options={seed:91};src.tracks[0].speed=85;
        src.tracks[0].flip=mode==='mirror';src.tracks[0].rotation=mode==='rotate'?32:0;
        src.tracks[0].scale=125;
      }
      const raw=S.template(id,src),native=V.template(id,src);
      const inserts=native.tracks.filter(c=>c.kind==='graph'&&c.fxParent===id);
      a.equal(inserts.length,id==='moves/arrow-shot'?2:id==='moves/pistol-shots'?9:1);
      const isolated=mode==='transparent';
      if(isolated){
        const indices=native.tracks.flatMap((c,i)=>inserts.includes(c)?[i]:[]);
        for(const scene of [raw,native]){
          scene.tracks=indices.map(i=>scene.tracks[i]);scene.transparent=true;
          for(const c of scene.tracks)c.pivot='Cue';
        }
      }
      const left=C.create(raw,core),right=C.create(S.validate(JSON.parse(JSON.stringify(native))),isolated?undefined:core);
      const pixels=(scene,n)=>Buffer.from(read(scene,raw,n));
      for(let n=0;n<raw.frames;n++)a.ok(pixels(left,n).equals(pixels(right,n)),id+' '+mode+' frame '+n);
      for(const n of [raw.frames-1,Math.floor(raw.frames*.6),34,41,38,19,39,0])a.ok(pixels(left,n).equals(pixels(right,n)),id+' seek '+n);
      if(isolated)for(const kind of ['gif','sheet']){
        // Keep sheets within the actual profile's pixel budget. Exercise
        // every frame, including the boundaries between pages.
        const limit=kind==='sheet'?E.limits.sheetPixels:E.limits.gifPixels;
        const page=Math.floor(limit/(raw.width*raw.height));
        a.ok(page>0);
        for(let start=0;start<raw.frames;start+=page){
          const count=Math.min(page,raw.frames-start);
          const baseline=await encode(left,raw,kind,start,count);
          a.ok(baseline.length&&baseline.equals(await encode(right,native,kind,start,count)),id+' '+kind+' '+start);
        }
      }
      left.clear();right.clear();
      console.log(id,mode,raw.frames,'exact frames and eight seeks',isolated?'plus both exports':'');
    }
  }
})().catch(e=>{console.error(e);process.exitCode=1});
