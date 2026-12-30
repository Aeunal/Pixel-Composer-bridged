'use strict';
// Model state and undo history. This layer never accesses a view or the filesystem.
const Session = (() => {
  const E=typeof module==='undefined'?Engine:require('./engine.js');
  class Model {
    constructor(document,selection) {
      this.past=[]; this.future=[];
      this.open(document,selection);
    }
    open(document,selection) {
      this.doc=E.validate(document);
      this.selected=document.nodes.some(n=>n.id===selection)?selection:document.output;
      this.solo=false;this.frame=0;
      this.past.length=this.future.length=0;
    }
    // Temporary checkpoints are taken once at the start of a gesture.
    // Only changed records survive commit. Immutable images are shared.
    snapshot(){
      const {desktop,nodes,...meta}=this.doc;
      const records=new Map(nodes.map(({rgba,...node})=>[node.id,{data:JSON.stringify(node),rgba}]));
      return {desktop,records,meta:JSON.stringify(meta),order:[...records.keys()],selected:this.selected,solo:this.solo};
    }
    difference(before,after){
      const records=new Map();
      for(const id of new Set([...before.order,...after.order])){
        const a=before.records.get(id),b=after.records.get(id);
        if(a?.data!==b?.data||a?.rgba!==b?.rgba)records.set(id,a);
      }
      const order=before.order.join()===after.order.join()?null:before.order;
      const meta=before.meta===after.meta?null:before.meta;
      const sourceChanged=before.desktop!==after.desktop;
      return records.size||meta||order||sourceChanged?{records,order,meta,...(sourceChanged?{desktop:before.desktop}:{}),selected:before.selected,solo:before.solo}:null;
    }
    remember(stack,patch) {
      stack.push(patch);
      const unique=new Set();
      let bytes=0;
      for(let i=stack.length-1;i>=0;i--){
        const item=stack[i];
        if(item.desktop)bytes+=2*JSON.stringify(item.desktop).length;
        bytes+=(item.meta?.length||0)*2+(item.order?.length||0)*8;
        for(const record of item.records.values()){
          if(!record)continue;
          bytes+=record.data.length*2;
          if(record.rgba&&!unique.has(record.rgba)){
            unique.add(record.rgba);bytes+=record.rgba.length;
          }
        }
        if(bytes>E.limits.history||stack.length-i>40){stack.splice(0,i+1);break;}
      }
    }
    restore(patch) {
      const {nodes,desktop,...meta}=this.doc;
      const byId=new Map(nodes.map(n=>[n.id,n]));
      for(const [id,record] of patch.records){
        if(!record){byId.delete(id);continue;}
        const node=JSON.parse(record.data);
        if(record.rgba!==undefined)node.rgba=record.rgba;
        byId.set(id,node);
      }
      const ids=patch.order||nodes.map(n=>n.id);
      this.doc={...(patch.meta?JSON.parse(patch.meta):meta),nodes:ids.map(id=>byId.get(id))};
      const original=Object.hasOwn(patch,'desktop')?patch.desktop:desktop;
      if(original!==undefined)this.doc.desktop=original;
      this.selected=patch.selected;this.solo=!!patch.solo;
    }
    commit(before) {
      try{ E.validate(this.doc); }
      catch(err){this.restore(before);throw err;}
      const patch=this.difference(before,this.snapshot());
      if(!patch)return false;
      this.remember(this.past,patch);this.future.length=0;return true;
    }
    get undoable(){return this.past.at(-1)?.transaction;}
    commitAssistant(draft,transaction) {
      if(!transaction)throw Error('Missing transaction');
      const before=this.snapshot(),doc=this.doc;
      try{
        this.doc=E.validate(draft);
        const patch=this.difference(before,this.snapshot());
        if(!patch){this.doc=doc;return false;}
        const probe=[];
        this.remember(probe,patch);
        if(!probe.length)throw Error('Edit would exceed undo storage. Try a smaller change.');
        patch.transaction=transaction;
        this.remember(this.past,patch);this.future.length=0;
        if(!draft.nodes.some(n=>n.id===this.selected))this.selected=draft.output;
        this.solo=false;
        return true;
      }catch(err){this.doc=doc;throw err;}
    }
    undoAssistant(id){
      if(!id||id!==this.undoable)throw Error('A newer edit or project reload prevents this undo');
      return this.travel(false);
    }
    travel(redo) {
      const [from,to]=redo?[this.future,this.past]:[this.past,this.future];
      if(!from.length)return false;
      const before=this.snapshot();
      this.restore(from.pop());
      this.remember(to,this.difference(before,this.snapshot()));return true;
    }
    // An effect added to an intermediate result previews a new branch. An
    // insertion into a wire affects only that consumer, even on a fan-out.
    add(type,options={}) {
      const d=this.doc, spec=E.types[type];
      if(d.nodes.length>=E.maxNodes)throw Error('Maximum '+E.maxNodes+' nodes per project');
      let id=1;while(d.nodes.some(v=>v.id===id))id++;
      const {target,port,rgba,point}=options;
      const source=options.source??this.selected;
      const inputs=spec.inputs.length===2?[d.output,source]:spec.inputs.length?[source]:[];
      if(spec.inputs[0]==='Particles'&&!d.nodes.some(n=>n.id===source&&E.particles.active(n.type)&&n.type!=='particle_paint'))
        throw Error('Select a particle emitter, motion or rule first');
      const node=E.node(id,type,inputs);
      if(type==='scene3d'){
        const objects=d.nodes.filter(n=>['scene3d','box3d','cylinder3d','plane3d'].includes(n.type));
        if(!objects.length)throw Error('Add a 3D mesh first');
        const first=objects.find(n=>n.id===source)||objects.at(-1);
        node.inputs=[first.id,(objects.filter(n=>n!==first).at(-1)||first).id];
      }
      if(type==='3d_particle'&&d.nodes.some(n=>n.id===source&&n.type==='box3d')){
        node.inputs=[source];node.renderParams={mesh:true};
      }
      if(type==='smoke_add'||type==='smoke_density'&&d.nodes.find(n=>n.id===source)?.type==='smoke_add'){
        node.keys=[{frame:0,key:'phase',value:0},{frame:(d.frames||24)-1,key:'phase',value:100}];
        if(type==='smoke_density'){
          node.renderParams={linkedDomain:true,legacyMask:true,steps:1,frames:d.frames||24};
          node.inputs=[source];node.label='Smoke Render';
        }
      }
      if(type==='perlin'){
        Object.assign(node.p,{a:'#000000',b:'#ffffff',octaves:4,scale:4});
        node.renderParams={lattice:[4,4],origin:[0,0],initialScale:4,directScale:true,tile:true,rotation:0,
          uvMix:1,frequency:2,decay:.5,mode:0,input:[0,1],output:[0,1],colored:0,ranges:[[0,1],[0,1],[0,1]]};
      }
      if(point)node.position=point;
      if(rgba)node.rgba=rgba;
      if(type==='particles')node.keys=[{frame:0,key:'phase',value:0},{frame:Math.max(1,(d.frames||24)-1),key:'phase',value:100}];
      if(type==='sheet')node.keys=[{frame:0,key:'frame',value:0},{frame:15,key:'frame',value:15}];
      d.nodes.push(node);
      if(target!==undefined) E.connect(d,target,port,id);
      else if(inputs.length===2||inputs.length===1&&source===d.output)d.output=id;
      this.selected=id;
      this.solo=target===undefined && d.output!==id;
      return node;
    }
  }
  return {Model};
})();
if(typeof module!=='undefined')module.exports=Session;
