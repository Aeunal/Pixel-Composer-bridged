'use strict';
const pipelineApi=typeof module==='undefined'?Pipeline:require('./pipeline.js');
// There is one in-flight render and at most one pending request. Late deltas
// update the transport cache. During a continuous drag, present each completed
// draft until the user releases the control and requests full resolution.
class PreviewQueue {
  constructor(present,fail,create=()=>new Worker('worker.js')){
    this.present=present;this.fail=fail;this.create=create;
    this.serial=0;this.skipped=0;this.fallback=false;
    this.clear();
  }
  clear(){
    this.worker?.terminate();clearTimeout(this.timer);
    this.worker=null;this.local=null;this.active=null;this.pending=null;
    this.samples=[];this.tiles=new Map();this.images=new Map();this.stats=null;
    this.serial++;this.releaseFrames();
  }
  releaseFrames(){
    this.loop=null;
  }
  // Retain the displayed preview and requested visible cards, never the source graph,
  // desktop file, full set of worker surfaces or an export. Keep the delta
  // transport cache at the last worker frame, even during a cached loop.
  playback(request){
    const {doc,profile,playing,frame,selected,solo}=request;
    if(!playing||!profile||!(profile.cache>0)){
      this.releaseFrames();return false;
    }
    const id=solo?selected:doc.output;
    const cap=Math.min(8*1048576,Math.floor(profile.cache/4));
    const images=[],nodes=doc.nodes.map(({rgba,...node})=>{
      if(rgba!=null)images.push(rgba);
      return node;
    });
    // Embedded images are replaced on edit. Other node fields can mutate
    // in place, so identity alone cannot establish a cache hit.
    const signature=JSON.stringify([id,doc.width,doc.height,doc.frames,doc.fps,doc.variables,nodes,request.edge,cap]);
    if(signature.length>262144){this.releaseFrames();return false;}
    let loop=this.loop;
    if(!loop||signature!==loop.signature||images.length!==loop.images.length||
       images.some((image,i)=>image!==loop.images[i])){
      loop=this.loop={signature,images,id,cap,bytes:0,hits:0,frames:new Map()};
    }
    const stored=loop.frames.get(frame);
    // A cached output alone cannot populate newly mounted layer cards.
    if(!stored||request.visible?.some(key=>!stored.has(key))){
      // Take the playback allowance out of the normal surface budget.
      request.profile={...profile,cache:profile.cache-cap};
      return false;
    }
    this.active=null;
    loop.hits++;
    this.stats={...this.stats,width:stored.get(id).width,height:stored.get(id).height,ms:0,elapsed:performance.now()-this.started,
      bytes:this.stats?.bytes||0,cpu:0,gpu:0,reads:0,transferred:0,updates:0,playbackHit:true};
    const shown=new Map(this.tiles);
    for(const [key,tile] of stored)shown.set(key,tile);
    this.present(shown,this.stats);
    return true;
  }
  submit(doc,frame,selected,playing,options={}){
    const request={doc,frame,selected,playing,...options,serial:++this.serial};
    if(this.active){
      if(this.pending)this.skipped++;
      this.pending=request;
    }else this.start(request);
  }
  start(request){
    this.active=request;this.started=performance.now();
    if(this.playback(request))return;
    if(this.fallback){
      this.timer=setTimeout(()=>{
        if(request!==this.active)return;
        try{
          this.local??=new pipelineApi.Frames();
          this.receive(this.local.render({...request,doc:pipelineApi.pack(request.doc).doc}));
        }catch(error){this.failed(error.message);}
      },0);
      return;
    }
    try{
      if(!this.worker){
        const worker=this.worker=this.create();
        worker.onmessage=e=>{if(worker===this.worker)this.receive(e.data);};
        worker.onerror=e=>{e.preventDefault();if(worker===this.worker)this.useLocal();};
        worker.onmessageerror=()=>{if(worker===this.worker)this.useLocal();};
      }
      const packed=pipelineApi.pack(request.doc,this.images);
      this.images=packed.images;
      this.worker.postMessage({...request,doc:packed.doc});
      this.timer=setTimeout(()=>this.useLocal(),20000);
    }catch{this.useLocal();}
  }
  useLocal(){
    const latest=this.pending||this.active;
    this.clear();this.fallback=true;
    if(latest)this.start({...latest,serial:this.serial});
  }
  failed(reason){
    this.clear();this.fail(reason);
  }
  receive(data){
    if(this.active?.serial!==data.serial)return;
    clearTimeout(this.timer);
    if(data.error)return this.failed(data.error);
    for(const id of this.tiles.keys())if(!data.ids.includes(id))this.tiles.delete(id);
    for(const tile of data.updates)this.tiles.set(tile.id,tile);
    const current=this.active,next=this.pending;
    this.active=this.pending=null;
    if(next){
      const continuing=!current.playing&&!next.playing&&current.edge&&next.edge&&current.doc===next.doc&&current.selected===next.selected;
      if(!continuing){this.skipped++;this.start(next);return;}
    }
    const elapsed=performance.now()-this.started;
    if(current.playing&&this.loop){
      // The transport cache may contain cards from other frames. Only
      // cache tiles the worker just evaluated for this specific frame.
      const loop=this.loop;
      let stored=loop.frames.get(current.frame);
      if(stored||loop.frames.size<120){
        stored??=new Map();
        for(const id of [loop.id,...current.visible||[]]){
          const tile=this.tiles.get(id);
          if(stored.has(id))continue;
          if(!tile||loop.bytes+tile.pixels.byteLength>loop.cap)break;
          stored.set(id,tile);
          loop.bytes+=tile.pixels.byteLength;
        }
        if(stored.size)loop.frames.set(current.frame,stored);
      }
    }
    if(!current.playing&&data.updates.length&&!data.metrics?.reduced){
      this.samples.push(elapsed);
      if(this.samples.length>30)this.samples.shift();
    }
    const times=[...this.samples].sort((a,b)=>a-b);
    this.stats={...data.metrics,elapsed,median:times[Math.floor(times.length/2)]||0,
      p95:times[Math.floor(times.length*.95)]||0,samples:times.length,ms:data.ms,bytes:data.bytes,backend:data.backend,updates:data.updates.length,
      transferred:data.updates.reduce((sum,t)=>sum+t.pixels.byteLength,0),skipped:this.skipped};
    if(next)this.start(next);
    this.present(new Map(this.tiles),this.stats);
  }
}
// Exports use a separate worker and a fixed snapshot. Closing the sheet
// terminates the entire job, including a running encoder.
function exportJob(request,progress,sink,done,fail){
  let cancelled=false,worker,written=false;
  function cancel(){
    if(cancelled)return;
    cancelled=true;worker?.terminate();sink.abort();
  }
  function finish(){
    if(cancelled)return;
    worker?.terminate();cancelled=true;done(sink);
  }
  function error(message){if(!cancelled){cancel();fail(message);}}
  function write(bytes){
    if(cancelled)return;
    sink.write(bytes);written=true;
  }
  async function local(){
    worker?.terminate();worker=null;
    if(written)return error('Export interrupted. Try again.');
    try{await Streams.render(request,progress,()=>cancelled,write);finish();}
    catch(err){error(err.message);}
  }
  try{
    const current=worker=new Worker('worker.js');
    worker.onmessage=({data})=>{
      if(cancelled||worker!==current)return;
      if(data.fallback)local();
      else if(data.error)error(data.error);
      else if(data.frame)progress(data.frame,data.total);
      else if(data.chunk){
        try{write(data.chunk);worker.postMessage({ack:true});}
        catch(err){error(err.message);}
      }else if(data.complete)finish();
    };
    worker.onerror=e=>{e.preventDefault();if(!cancelled&&worker===current)local();};
    worker.onmessageerror=()=>error('Could not read export result');
    worker.postMessage(request);
  }catch{local();}
  return cancel;
}
if(typeof module!=='undefined')module.exports=PreviewQueue;
