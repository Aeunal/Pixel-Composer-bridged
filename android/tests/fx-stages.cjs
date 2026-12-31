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
const V=asset('fx-review');
(async()=>{
  const {core}=await S.ready();
  for(const id of Object.keys(V.verified)){
    const frames=V.example(id).frames;
    for(const mode of ['default','mirror','rotate']){
      const raw=S.template(id),native=V.template(id);
      for(const s of [raw,native]){
        if(mode==='default')continue;
        const flip=mode==='mirror';
        s.width+=42;s.height+=54;s.transparent=false;s.bg='#312c60';s.fps=flip?24:60;
        s.tracks=s.tracks.filter(c=>!['ground','backdrop'].includes(c.role));
        for(const c of s.tracks)Object.assign(c,{flip,scale:125,rotation:flip?0:32,x:-2,y:4,speed:flip?80:200});
      }
      const left=C.create(raw,core),right=C.create(native,core);
      const pixels=(scene,n)=>scene.draw(n).getContext('2d').getImageData(0,0,raw.width,raw.height).data;
      for(let n=0;n<frames;n++)a.ok(Buffer.from(pixels(left,n)).equals(Buffer.from(pixels(right,n))),id+' '+mode+' frame '+n);
      left.clear();right.clear();
    }
    console.log(id,frames*3,'exact stage frames');
  }
})().catch(e=>{console.error(e);process.exitCode=1});
