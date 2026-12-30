'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),a=require('node:assert/strict');
const {createCanvas,ImageData}=require('@napi-rs/canvas');
const lib=path.resolve(process.argv[2]||path.join(__dirname,'../assets'));
const asset=name=>require(lib+'/'+name);
const S=asset('stage'),E=asset('engine');
const context={Stage:S,Engine:E,Effects:asset('effects'),Execution:asset('execution'),ImageData,document:{createElement:()=>createCanvas(1,1)},Vault:{binary:doc=>E.split(E.validate(doc),E.bytes)}};
const C=vm.runInNewContext(fs.readFileSync(lib+'/compositor.js','utf8')+'\nCompositor',context);
(async()=>{
 const {core,fx}=await S.ready();
 const g=E.validate(JSON.parse(fs.readFileSync(path.join(__dirname,'../examples/Laser-Bolt.pcm.json'))));
 let checks=0,max=0,pixels=0;
 const refs=[];
 const w=320,h=224,source=core.createFx(fx['projectiles/laser-bolt'],{x:108,y:16}),f=core.createFrame(128,32);
 for(let i=0;i<15;i++){
   core.clearFrame(f);source.draw(f);
   refs.push(core.composite(f,new Uint8ClampedArray(128*32*4),0xff211411));
   source.update(1/30);
 }
 const d=Object.assign(S.show(),{width:w,height:h,fps:30,bg:'#111421',frames:15});
 const c=S.graph(d,g,0);d.tracks=[c];c.pivot='Origin';c.path=Object.assign(S.paths.stroke(),{samples:[[0,160,118,1],[200,164,95,.4],[500,145,118,.8]]});
 for(const flip of [false,true])for(const rotation of [0,90,180,270])for(const scale of [100,200]){
   Object.assign(c,{flip,rotation,scale});
   const comp=C.create(d,core),a0=-rotation*Math.PI/180,co=Math.cos(a0),si=Math.sin(a0),m=100/scale;
   for(const i of [0,7,14,1]){
     const data=comp.draw(i).getContext('2d').getImageData(0,0,w,h).data,t=S.pathAt(c,d,i);
     for(let y=0;y<h;y++)for(let x=0;x<w;x++){
       const u=x+.5-Math.round(t.x),v=y+.5-Math.round(t.y);
       const q=Math.floor(108+(flip?-1:1)*m*(u*co-v*si)),r=Math.floor(16+m*(u*si+v*co));
       const inside=q>=0&&q<128&&r>=0&&r<32;
       for(let k=0;k<4;k++){
         const expected=inside?refs[i][4*(r*128+q)+k]:[17,20,33,255][k];
         max=Math.max(max,Math.abs(data[(y*w+x)*4+k]-expected));
       }
       pixels++;
     }
     checks++;
   }
   comp.clear();
 }
 console.log({checks,max,pixels});a.equal(max,0);
})().catch(e=>{console.error(e.stack.slice(0,250));process.exitCode=1});
