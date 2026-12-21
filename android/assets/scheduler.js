'use strict';
const pipelineApi=typeof module==='undefined'?Pipeline:require('./pipeline.js');
// There is one in-flight render and at most one pending request. Late deltas
// update the transport cache, but only the newest complete frame is presented.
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
    this.serial++;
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
    this.active=null;
    if(this.pending){
      const next=this.pending;this.pending=null;this.skipped++;
      this.start(next);return;
    }
    const elapsed=performance.now()-this.started;
    if(data.updates.length&&!data.metrics?.reduced){
      this.samples.push(elapsed);
      if(this.samples.length>30)this.samples.shift();
    }
    const times=[...this.samples].sort((a,b)=>a-b);
    this.stats={...data.metrics,elapsed,median:times[Math.floor(times.length/2)]||0,
      p95:times[Math.floor(times.length*.95)]||0,samples:times.length,ms:data.ms,bytes:data.bytes,backend:data.backend,updates:data.updates.length,
      transferred:data.updates.reduce((sum,t)=>sum+t.pixels.byteLength,0),skipped:this.skipped};
    this.present(new Map(this.tiles),this.stats);
  }
}
// Exports use a separate worker and a fixed snapshot. Closing the sheet
// terminates the entire job, including a running encoder.
function exportJob(request,progress,done,fail){
  let cancelled=false,worker;
  const cancel=()=>{cancelled=true;worker?.terminate();};
  function finish(result){
    if(cancelled)return;
    cancel();
    if(result)done(result);else fail('Unable to encode export');
  }
  function error(message){if(!cancelled){cancel();fail(message);}}
  async function local(){
    worker?.terminate();worker=null;
    try{finish(await pipelineApi.output(request,progress,()=>cancelled));}
    catch(err){error(err.message);}
  }
  try{
    const current=worker=new Worker('worker.js');
    worker.onmessage=({data})=>{
      if(cancelled||worker!==current)return;
      if(data.fallback)local();
      else if(data.error)error(data.error);
      else if(data.frame)progress(data.frame,data.total);
      else finish(data.encoded);
    };
    worker.onerror=e=>{e.preventDefault();if(!cancelled&&worker===current)local();};
    worker.onmessageerror=()=>error('Could not read export result');
    worker.postMessage(request);
  }catch{local();}
  return cancel;
}
if(typeof module!=='undefined')module.exports=PreviewQueue;
