'use strict';
// Pure data attached to a local chat. None of the project snapshots go to a model.
const Work=(()=>{
  const E=typeof module==='undefined'?Engine:require('./engine');
  const short=(s,max=140)=>{
    if(typeof s!=='string'||!s.trim()||s.length>max)throw Error('Use a brief, nonempty label (up to '+max+' characters)');
    return s.trim();
  };
  const unique=list=>{if(new Set(list).size!==list.length)throw Error('Use distinct options');return list;};
  function proposal({steps,summary},goal){
    if(!Array.isArray(steps)||!steps.length||steps.length>12)throw Error('Propose 1–12 steps');
    const rows=steps.map(s=>({title:short(typeof s==='string'?s:s?.title),status:'pending'}));
    return {goal,summary:summary?short(summary,350):'',rows,index:0,approved:false,open:true};
  }
  function choice({question,options,recommended=0}){
    if(!Array.isArray(options)||options.length<2||options.length>3)throw Error('Give 2 or 3 options');
    if(!Number.isInteger(recommended)||!options[recommended])throw Error('Recommended must be a zero-based option index');
    return {question:short(question,220),options:unique(options.map(s=>short(s,120))),recommended};
  }
  function palettes({node_id,question,options,recommended=0},d){
    const n=d.nodes.find(n=>n.id===node_id);
    if(!n||!E.rampKeys(n)||n.outputOf)throw Error('Use a Low/High generator or gradient node');
    const result=choice({question,options:options?.map(o=>o.name),recommended});
    const sets=options.map(o=>{if(!E.validRamp(o.colors))throw Error('Use 2–12 #RRGGBB colors');return o.colors;});
    return {...result,node_id,sets};
  }
  // Reuse unchanged records and immutable image buffers across checkpoints in
  // one IndexedDB value. Never share an editable node with the live graph.
  function snapshot(doc,last){
    const {nodes,desktop,...rest}=doc;
    const prev=new Map(last?.nodes.map(n=>[n.id,n]));
    const data=structuredClone(rest);
    if(desktop)data.desktop=desktop;
    data.nodes=nodes.map(n=>{
      const old=prev.get(n.id);
      if(old&&n.rgba===old.rgba&&JSON.stringify({...n,rgba:null})===JSON.stringify({...old,rgba:null}))return old;
      return E.copyNode(n);
    });
    return data;
  }
  function restore(d){return E.validate(snapshot(d));}
  function begin(plan,doc,offset){
    const i=plan.index,row=plan.rows[i];
    if(!plan.approved||!row||plan.rows.slice(0,i).some(r=>r.status!=='done'))throw Error('Review the preceding steps first');
    row.before??=snapshot(doc,plan.rows[i-1]?.before);
    row.offset??=offset;
    row.status='working';
    return row;
  }
  function finish(plan,verified){
    const row=plan.rows[plan.index];
    if(row?.status!=='working')throw Error('No active step');
    row.status=verified?'done':'failed';
    if(verified)plan.index++;
    return verified&&plan.index<plan.rows.length;
  }
  function rewind(plan,index){
    if(!plan.rows[index]?.before)throw Error('No saved step');
    for(const row of plan.rows.slice(index)){
      delete row.before;delete row.offset;delete row.answer;delete row.note;
      row.status='pending';
    }
    plan.index=index;plan.open=true;
    plan.rows[index].status='paused';
  }
  function brief(p){
    return {goal:p.goal,steps:p.rows.map(s=>s.title),current:p.index+1,task:p.rows[p.index]?.title,inspectOnly:p.rows[p.index]?.inspectOnly,decision:p.rows[p.index]?.answer};
  }
  return {proposal,choice,palettes,begin,finish,brief,rewind,restore,snapshot};
})();
if(typeof module!=='undefined')module.exports=Work;
