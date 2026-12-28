// Generate the mobile side independently. Only the test runner sees GLSL.
'use strict';
const E=require('../assets/engine'),F=require('../assets/fidelity');
const width=64,height=64,bytes=width*height*4;
const source=Uint8ClampedArray.from({length:bytes},(_,i)=>(i*37+(i>>6)*17+19)%256);
const second=Uint8ClampedArray.from({length:bytes},(_,i)=>(i*47+(i>>8)*7+113)%256);
const encode=rgba=>Buffer.from(rgba).toString('base64');
const cases=[];
function add(shader,uniforms,node,sourceImage=source,other=second){
  cases.push({shader,uniforms,images:[sourceImage,other].map(encode),
    output:encode(E.process(node,width,height,sourceImage,other))});
}
function imported(type,p,renderParams={}){
  return {...E.node(1,type,[],p),renderParams};
}
for(const mode of ['Normal','Subtract','Add','Multiply','Minimum','Maximum','Screen']){
  for(const [opacity,keep] of [[100,false],[40,true]]){
    const n=imported('blend',{mode,alpha:keep?'Keep background':'Composite',opacity},{gain:1});
    add('sh_blend_'+({Minimum:'min',Maximum:'max'}[mode]||mode.toLowerCase()),{fore:1,preserveAlpha:+keep,opacity:opacity/100},n);
  }
}
for(const radius of [2,4,7]){
  add('sh_blobify',{dimension:[width,height],radius:[radius,0],threshold:.18,smoothness:0,shape:0},
    imported('blobify',{radius,cut:18},{rings:true}));
}
for(const angle of [0,90,-90,180]){
  add('sh_smear',{size:width,resolution:1,direction:[angle,0],strength:[.375,0],blendSide:[1,1,1,1]},
    imported('smear',{angle,size:24}));
}
for(const alpha of [0,1]){
  add('sh_invert',{alpha},imported('invert',{mix:100},{includeAlpha:!!alpha}));
}
for(const [shader,type] of [['sh_greyscale','gray'],['sh_bw','bw']]){
  add(shader,{brightness:[.125,0],contrast:[.75,0]},
    imported(type,{},{brightness:.125,contrast:.75}));
}
const full=[0,1];
add('sh_level',{lwi:[.82,1],lwo:[0,.31],lri:full,lgi:full,lbi:full,lai:full,
  lro:full,lgo:full,lbo:full,lao:full},imported('level',{low:82,high:100,strength:100},
  {range:[0,.31],channels:Array(4).fill([full,full])}));
add('sh_vignette',{color:[1,1,1,1],dimension:[width,height],center:[width/2,height/2],
  exposure:[95.98,0],strength:[1,0],smoothness:[0,0]},imported('vignette',
  {strength:100,x:50,y:50},{exposure:95.98,smooth:0,light:false,tint:[255,255,255,255]}));
for(const [ch,channel] of ['Red','Green','Blue','Alpha'].entries()){
  for(const mode of [0,1]){
    const c='RGBA'[ch];
    add('sh_override_channel',{mode,['use'+c]:1,['sampler'+c]:1},imported('override_channel',{channel},{sameChannel:!!mode}));
  }
}
for(const [dx,dy] of [[5,-3],[0,13]]){
  add('sh_offset',{offset:[-dx/width,-dy/height]},E.node(1,'offset',[],{dx,dy,edge:'Wrap'}));
}
for(const [angle,size,blend] of [[0,32,0],[1,16,0],[17,20,1],[43,11,2]]){
  const node=E.node(1,'zigzag');
  const args=[[1,1],size/width,[0,0],0xffffffff,0xff727272,blend,null,null,angle,null,.5,null,null,[1,1],0];
  F.configure(node,{type:'Node_Zigzag',inputs:[{}, {unit:true}, {unit:true}]},i=>args[i],[width,height],[width,height]);
  add('sh_zigzag',{dimension:[width,height],position:[0,0],scale:[1,1],amount:[size,0],angle:[angle,0],threshold:.5,
    blend,col1:[1,1,1,1],col2:[114/255,114/255,114/255,1]},node);
}
const linear=[0,1,0,0,1,0,0,0,0,0,1/3,1/3,-1/3,-1/3,1,1,0,0];
for(const knots of [linear,[0,1,0,0,1,0,0,0,0,0,.305,.23,-.343,.004,1,1,0,0]]){
  const curves=[knots,linear,linear,linear,linear];
  const u={bIn:[0,1],bOut:[0,1],curve_offset:6};
  Array.from('wrgba').forEach((key,i)=>{u[key+'_amount']=curves[i].length;u[key+'_curve']=curves[i];});
  add('sh_curve',u,imported('curve',{amount:0},{curves}));
}

// Actual imported graph and the raw desktop parameters at frame 24. Each
// shader takes the previous reference pass when available. The remaining
// inputs are identical textures so this isolates just the listed operators.
require('../assets/archive');
const D=require('../assets/desktop'),M=require('../assets/motion');
const sample=PCArchive.examples.find(e=>e.title==='Sci-fi Hex Hole');
const desktop=JSON.parse(require('node:zlib').inflateSync(Buffer.from(sample.body,'base64')));
const graph=M.sample(D.convert(desktop).doc,24);
if(graph.width!==width||graph.height!==height)throw Error('Sample dimensions changed');
const ids=[6,23,7,24,9,25,26,27,11];
const passes=graph.nodes.filter(n=>ids.includes(n.id));
const pixels=E.render(graph,new Map(),[...new Set(passes.flatMap(n=>[n.id,...n.inputs]))]);
function graphCase(node,shader,uniforms){
  const {inputs}=graph.nodes.find(n=>n.id===node);
  cases.push({node,shader,uniforms,inputs,images:inputs.map(i=>encode(pixels.get(i))),output:encode(pixels.get(node))});
}
for(const id of [6,23]){
  const value=i=>desktop.nodes[id-1].inputs[i].r.d;
  const color=c=>[0,8,16,24].map(k=>((c>>>k)&255)/255);
  graphCase(id,'sh_zigzag',{dimension:[width,height],position:[0,0],scale:value(13),amount:[value(1)*width,0],
    angle:[value(8),0],threshold:value(10),blend:value(5),col1:color(value(3)),col2:color(value(4))});
}
for(const [id,loops] of [[7,2],[24,1]])graphCase(id,'sh_offset',{offset:[0,-loops*24/69]});
for(const id of [9,25])graphCase(id,'sh_blend_multiply',{fore:1,preserveAlpha:0,opacity:1});
graphCase(26,'sh_override_channel',{mode:0,useA:1,samplerA:1});
graphCase(27,'sh_blend_normal',{fore:1,preserveAlpha:0,opacity:1});
graphCase(11,'sh_override_channel',{mode:0,useA:1,samplerA:1});
const wood=PCArchive.examples.find(e=>e.title==='Wood Floor');
const wdoc=D.convert(JSON.parse(require('node:zlib').inflateSync(Buffer.from(wood.body,'base64')))).doc;
for(const n of wdoc.nodes){
  if(n.id===4) add('sh_simplex',{dimension:[width,height],position:[0,0],seed:441230,scale:[.37*64,.37*64],iteration:[1,0],itrScaling:2,itrAmplitude:.5,tiled:1,levelIn:[0,1],levelOut:[0,1]},n);
  if(n.id===6||n.id===15) add('sh_stripe',{dimension:[64,64],position:[.5,.5],amount:[n.id===6?.32*64:.25*64,0],angle:[0,0],ratio:[n.id===6?.53:.33,0],progress:n.id===6?.5:.19,color0:[1,1,1,1],color1:[...Array(3).fill(n.id===6?0:209/255),1]},n);
}
add('sh_noise',{seed:664072,levelIn:full,levelOut:full,colored:0},
  imported('noise',{seed:664072},{grayNoise:true,input:full,output:full}));
add('sh_chromatic_aberration',{dimension:[width,height],center:[32,32],strength:[8,0],
  intensity:[1,0],iteration:1,sampleMode:3},imported('chromatic_aberration',{dx:8,dy:8,edge:'Clamp'},
  {radial:true,center:[.5,.5],strength:8,initial:8,intensity:1,steps:1}));
// Exercise each possible 8-bit lookup index on neutral inputs.
const gray=source.map((v,i)=>i%4===3?255:(i>>2)&255);
for(const mode of [1,3]){
  add('sh_colorize',{gradient_keys:3,gradient_time:[0,.375,1],
    gradient_color:[0,0,0,1,1,0,0,1,1,1,1,1],gradient_blend:mode,
    dynamic_range:full,keep_alpha:1},imported('ramp',{a:'#000000',b:'#ffffff',mix:100},
    {keys:[[0,0xff000000],[.375,0xff0000ff],[1,0xffffffff]],mode,keepAlpha:true}),gray);
}
console.log(JSON.stringify({width,height,cases}));
