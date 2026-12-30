'use strict';
// GIF yields a frame at a time. PNG feeds one row of sprite cells at a
// time into the platform's deflater. Both honor backpressure from Android.
const Streams=(()=>{
  const crcTable=Uint32Array.from({length:256},(_,i)=>{
    let c=i;
    for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;
    return c;
  });
  function chunk(type,data=new Uint8Array()){
    const bytes=new Uint8Array(data.length+12),view=new DataView(bytes.buffer);
    view.setUint32(0,data.length);
    bytes.set(new TextEncoder().encode(type),4);bytes.set(data,8);
    let crc=0xffffffff;
    for(let i=4;i<bytes.length-4;i++)crc=crcTable[(crc^bytes[i])&255]^(crc>>>8);
    view.setUint32(bytes.length-4,crc^0xffffffff);
    return bytes;
  }
  async function image(w,h,count,get,send){
    const cols=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/cols),width=w*cols;
    const stride=width*4+1;
    const header=new Uint8Array(13),view=new DataView(header.buffer);
    view.setUint32(0,width);view.setUint32(4,h*rows);header.set([8,6],8);
    await send(Uint8Array.of(137,80,78,71,13,10,26,10));
    await send(chunk('IHDR',header));
    // Yield scanlines with PNG filter 0. Unused cells stay transparent.
    async function* bands(){
      for(let row=0;row<rows;row++){
        const band=new Uint8Array(stride*h);
        for(let col=0;col<cols;col++){
          const f=row*cols+col;
          if(f>=count)break;
          const pixels=await get(f);
          for(let y=0;y<h;y++)band.set(pixels.subarray(y*w*4,(y+1)*w*4),y*stride+1+col*w*4);
        }
        yield band;
      }
    }
    const iterator=bands();
    const stream=new ReadableStream({
      async pull(controller){
        const next=await iterator.next();
        if(next.done)controller.close();else controller.enqueue(next.value);
      },cancel(){return iterator.return();}
    },{highWaterMark:0});
    const reader=stream.pipeThrough(new CompressionStream('deflate')).getReader();
    try{
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        await send(chunk('IDAT',value));
      }
      await send(chunk('IEND'));
    }finally{await reader.cancel().catch(()=>{});}
  }
  async function render({doc,kind,frame,profile,readPixels},progress,cancelled,send){
    const Runner=typeof module==='undefined'?Execution:require('./execution.js');
    const motion=typeof module==='undefined'?Motion:require('./motion.js');
    const w=doc.width,h=doc.height,count=kind==='still'?1:doc.frames||24;
    const limit=kind==='gif'?profile.gifPixels:profile.sheetPixels;
    if(w*h*count>limit)throw Error('Sequence exceeds the device budget');
    const runner=new Runner();
    async function get(i){
      if(cancelled())throw Error('Cancelled');
      progress(i+1,count);
      if(typeof document!=='undefined')await new Promise(resolve=>setTimeout(resolve,0));
      if(readPixels)return readPixels(kind==='still'?frame:i);
      let pixels;
      runner.visit(doc,kind==='still'?frame:i,[doc.output],profile,(_,version,read)=>{pixels=read();});
      return pixels;
    }
    try{
      if(kind==='gif'){
        const gif=motion.gif(w,h,doc.fps||12,doc.loop!==false);
        for(let i=0;i<count;i++){
          gif.add(await get(i));
          await send(gif.drain());
        }
        await send(gif.finish());
      }else if(typeof CompressionStream==='function'){
        await image(w,h,count,get,send);
      }else{
        // Legacy WebViews without compression streams retain a bounded canvas.
        const cols=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/cols);
        if(w*h*count>3000000)throw Error('Update WebView for larger PNG sheets');
        const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w*cols,h*rows):document.createElement('canvas');
        canvas.width=w*cols;canvas.height=h*rows;
        const context=canvas.getContext('2d');
        for(let i=0;i<count;i++){
          const data=new ImageData(await get(i),w,h);
          context.putImageData(data,(i%cols)*w,Math.floor(i/cols)*h);
        }
        const blob=canvas.convertToBlob?await canvas.convertToBlob():await new Promise(resolve=>canvas.toBlob(resolve));
        await send(new Uint8Array(await blob.arrayBuffer()));
      }
    }finally{runner.clear();}
  }
  return {render};
})();
if(typeof module!=='undefined')module.exports=Streams;
