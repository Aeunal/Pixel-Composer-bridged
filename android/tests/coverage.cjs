// Generate reports from the exact library shipped in this build.
const fs=require('node:fs'),path=require('node:path');
const Registry=require('../assets/registry.js'),D=require('../assets/desktop.js'),V=require('../assets/values.js');
const root=path.resolve(__dirname,'..');
require(process.env.ARCHIVE_FILE||path.join(root,'assets/archive.js'));
const {nodes,examples}=globalThis.PCArchive;
const routing=new Set(['pin','export','group','group_input','group_output','tunnel_in','tunnel_out','canvas_group']);
function write(name,rows){
  const csv=rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\n')+'\n';
  fs.writeFileSync(path.join(root,name),csv);
}
function descriptor({key,category}){
  const id=key.toLowerCase(),name=id.slice(5);
  const [mobile,params]=Registry.mappings[id]||[];
  const support=mobile?'Approximation':V.types.includes(id)?'Static value':routing.has(name)?'Routing':
    ['image','canvas','revert','3d_camera_set','3d_camera','3d_scene','3d_material','3d_mesh_cube',
      '3d_mesh_cylinder','3d_mesh_plane','strand_render','strand_create','strand_force_apply','flood_fill',
      'de_corner','mk_fall','path','path_bridge','path_array','smoke_render','smoke_add','cache_array',
      'anim_loop','mk_delay_machine','feedback_inline_input'].includes(name)?'Limited cases':'Graph only';
  return [key,category,support,mobile||'',Object.keys(params||{}).join(' ')];
}
const inventory=nodes.map(descriptor);
write('desktop-coverage.csv',[['Desktop type','Category','Support','Mobile type','Static write-back candidates'],...inventory]);
for(const label of new Set(inventory.map(r=>r[2])))console.log(label,inventory.filter(r=>r[2]===label).length);
(async()=>{
  const rows=[],sockets=[];
  const specs=new Map(nodes.map(n=>[n.key.toLowerCase(),n]));
  const report=process.env.PXC_INPUT_REPORT;
  for(const item of examples){
    const data=await D.read(Buffer.from(item.body,'base64'));
    const queried=report?new WeakSet():undefined;
    const {count,folded,outputMapped,slots,doc,skipped}=D.convert(data,queried);
    if(report){
      const ids=new Map(data.nodes.map((n,i)=>[n.id,i+1]));
      data.nodes.forEach((node,index)=>{
        const spec=specs.get(node.type.toLowerCase());
        for(const [i,p] of (node.inputs||[]).entries()){
          if(!p)continue;
          const repeat=i>=spec?.repeatFrom?spec.repeat[(i-spec.repeatFrom)%Object.keys(spec.repeat).length]:null;
          const [label,kind]=spec?.ports[i]||repeat||['',''];
          sockets.push([item.section||'Collection',item.title,index+1,node.type,i,label,kind,
            p.from_node!=null?'Connected':p.anim?'Animated':p.global_use?'Global':'Literal',
            ids.get(p.from_node)||'',p.from_index??'',queried.has(p)?'Yes':'No']);
        }
      });
    }
    rows.push([item.collection?'Collection':item.section,item.title,data.nodes.length,count,folded,
      outputMapped?'Mapped':'Partial',slots.length,doc.nodes.filter(n=>n.keys?.length).length,
      [...new Set(skipped)].filter(k=>descriptor({key:k})[2]==='Graph only').sort().join(' ')]);
  }
  if(report)fs.writeFileSync(report,[['Section','Project','Node','Type','Input','Label','Kind','Binding','From node','Output','Queried during import'],...sockets]
    .map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\n')+'\n');
  write('example-coverage.csv',[['Library','Title','Desktop nodes','Approximated surface nodes','Values evaluated','Output','Demo inputs','Animated layers','Graph only types'],...rows]);
  for(const label of new Set(rows.map(r=>r[0]))){
    const section=rows.filter(r=>r[0]===label);
    console.log(label,section.length,'output',section.filter(r=>r[5]==='Mapped').length,'inputs',section.filter(r=>r[6]>0).length);
  }
})();
