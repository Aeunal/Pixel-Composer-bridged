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
    // Keep large immutable payloads out of the serialized edit history.
    // Imported desktop data is read-only. Desktop.patch works on a copy.
    snapshot(){
      const {desktop,nodes,...meta}=this.doc,images=new Map();
      const stripped=nodes.map(n=>{
        if(n.type!=='image')return n;
        const {rgba,...light}=n;
        images.set(n.id,rgba);
        return light;
      });
      return {data:JSON.stringify({...meta,nodes:stripped}),images,desktop,selected:this.selected};
    }
    remember(stack,item) {
      stack.push(item);
      const unique=new Set();
      let chars=0;
      for(let i=stack.length-1;i>=0;i--){
        chars+=stack[i].data.length;
        for(const image of stack[i].images.values()){
          if(!unique.has(image)){unique.add(image);chars+=image.length;}
        }
        if(chars>6000000||stack.length-i>40){stack.splice(0,i+1);break;}
      }
    }
    restore(item) {
      this.doc=JSON.parse(item.data);
      if(item.desktop!==undefined)this.doc.desktop=item.desktop;
      for(const n of this.doc.nodes)if(n.type==='image')n.rgba=item.images.get(n.id);
      this.selected=item.selected;this.solo=false;
    }
    commit(before) {
      try{ E.validate(this.doc); }
      catch(err){this.restore(before);throw err;}
      const after=this.snapshot();
      if(before.data===after.data&&before.images.size===after.images.size&&
        [...before.images].every(([id,image])=>after.images.get(id)===image))return false;
      this.remember(this.past,before);this.future.length=0;return true;
    }
    travel(redo) {
      const [from,to]=redo?[this.future,this.past]:[this.past,this.future];
      if(!from.length)return false;
      this.remember(to,this.snapshot());this.restore(from.pop());return true;
    }
    // An effect added to an intermediate result previews a new branch. An
    // insertion into a wire affects only that consumer, even on a fan-out.
    add(type,options={}) {
      const d=this.doc, spec=E.types[type];
      if(d.nodes.length>=E.maxNodes)throw Error('Maximum 32 nodes per project');
      let id=1;while(d.nodes.some(v=>v.id===id))id++;
      const {target,port,rgba,point}=options;
      const source=options.source??this.selected;
      const inputs=spec.inputs.length===2?[d.output,source]:spec.inputs.length?[source]:[];
      const node=E.node(id,type,inputs);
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
