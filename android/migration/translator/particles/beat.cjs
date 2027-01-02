'use strict';
// Offline lowering for fixed-phase PixelFX beat batches. No original code is
// executed to generate a graph.
const acorn=require('internal/deps/acorn/acorn/dist/acorn');
const Engine=require('../../../assets/engine');
const within=(test,node)=>{if(!test)throw Error('Unsupported beat syntax: '+(node?.type||'missing node'));};
const identifier=(node,name)=>node?.type==='Identifier'&&(!name||node.name===name);
const property=(node,obj,key)=>node?.type==='MemberExpression'&&!node.computed&&identifier(node.object,obj)&&identifier(node.property,key);
function literal(node){
  within(node?.type==='Literal'&&typeof node.value==='number',node);
  return node.value;
}
function number(n){
  const text=String(n);
  within(Number.isFinite(n)&&!/[eE]/.test(text));
  return text;
}
function renderExpression(node,env,state){
  const expr=n=>renderExpression(n,env,state);
  switch(node?.type){
    case 'Literal':return number(literal(node));
    case 'Identifier':within(env.has(node.name),node);return env.get(node.name);
    case 'UnaryExpression':within(node.operator==='-',node);return '(-'+expr(node.argument)+')';
    case 'BinaryExpression':
    case 'LogicalExpression':{
      within(['+','-','*','/','%','<','>','<=','>=','===','!==','&&','||'].includes(node.operator),node);
      return '('+expr(node.left)+node.operator.replace(/===/,'==').replace(/!==/,'!=')+expr(node.right)+')';
    }
    case 'ConditionalExpression':{
      const condition=expr(node.test),count=state.next,a=expr(node.consequent),b=expr(node.alternate);
      within(state.next===count,node);
      return 'if('+[condition,a,b].join(',')+')';
    }
    case 'MemberExpression':{
      if(property(node,'Math','PI'))return 'pi';
      if(property(node,'meta','duration'))return 'period';
      if(node.computed&&property(node.object,'meta','origin')){
        const i=literal(node.property);within(i===0||i===1,node);return number(state.origin[i]);
      }
      if(property(node,'o','length'))return 'size';
      throw Error('Unsupported beat member expression');
    }
    case 'CallExpression':{
      const {callee,arguments:args}=node;
      if(property(callee,state.rng,'range')||property(callee,state.rng,'int')){
        within(args.length===2&&state.next<8,node);
        const lo=expr(args[0]),hi=expr(args[1]),integer=callee.property.name==='int';
        const draw=state.next++;
        const term='('+lo+'+('+hi+(integer?'+1':'')+'-'+lo+')*r'+draw+')';
        return integer?'floor('+term+')':term;
      }
      const math=['floor','sin','cos','sqrt','abs','pow','min','max'].find(op=>property(callee,'Math',op));
      const fn=math||(identifier(callee,'rand')?'rand':null);
      within(fn&&args.length===(['rand','pow','min','max'].includes(fn)?2:1),node);
      return fn+'('+args.map(expr).join(',')+')';
    }
    default:throw Error('Unsupported beat expression '+node?.type);
  }
}
function colors(node,env,palette,used,state){
  if(node?.type==='ConditionalExpression'){
    const before=state.next;
    const test=renderExpression(node.test,env,state);
    within(state.next===before,node);
    return 'if('+test+','+colors(node.consequent,env,palette,used,state)+','+colors(node.alternate,env,palette,used,state)+')';
  }
  within(node?.type==='MemberExpression'&&node.computed&&identifier(node.object,'C'),node);
  const ink=palette[literal(node.property)];
  within(typeof ink==='string',node);
  if(!used.includes(ink))used.push(ink);
  return used.indexOf(ink);
}
function statements(block,env,state){
  const declarations=[],commands=[],gates=[];
  let gated=false;
  function walk(node,guard){
    if(node.type==='VariableDeclaration'){
      within(node.kind==='const'&&guard===null&&!gated,node);
      for(const {id,init} of node.declarations){
        within(identifier(id)&&!env.has(id.name),id);
        const expr=renderExpression(init,env,state),local='local_'+id.name;
        declarations.push(local+' = '+expr);env.set(id.name,local);
      }
    }else if(node.type==='IfStatement'){
      within(!node.alternate&&guard===null,node);
      const before=state.next,test=renderExpression(node.test,env,state);
      if(node.consequent.type==='ReturnStatement'){
        within(!node.consequent.argument&&!commands.length&&!gated,node);
        gated=true;
        gates.push('('+test+'==0)');
      }else{
        within(before===state.next,node);
        walk(node.consequent,test);
      }
    }else if(node.type==='ExpressionStatement'){
      const call=node.expression,name=call.callee?.property?.name;
      within(call.type==='CallExpression'&&['line','glow'].includes(name)&&property(call.callee,state.painter,name),node);
      const args=call.arguments;
      within(args.length===5,node);
      if(name==='glow')within(literal(args[2])>=1&&literal(args[2])<=64,args[2]);
      const color=name==='line'?4:3,before=state.next;
      const values=args.map((n,i)=>i===color?null:renderExpression(n,env,state));
      within(before===state.next,node);
      const used=[];
      const index=colors(args[color],env,state.palette,used,state);
      within(used.length<=4,node);
      commands.push({name,values,index,used,gate:[...gates,...(guard?[guard]:[])]});
    }else throw Error('Unsupported beat statement '+node.type);
  }
  for(const node of block.body)walk(node,null);
  return {declarations,commands};
}
function legalLife(node,period){
  within(node?.type==='ArrowFunctionExpression'&&identifier(node.params[0])&&node.params.length===1,node);
  const range=node.body;
  within(range.type==='CallExpression'&&property(range.callee,node.params[0].name,'range')&&range.arguments.length===2,range);
  const [lo,hi]=range.arguments.map(literal);
  within(lo>0&&hi>=lo&&hi<=period,range);
  return [lo,hi];
}
function translate(source,meta,options={}){
  const ast=acorn.parse(source,{ecmaVersion:'latest',sourceType:'module'});
  const draw=ast.body.map(n=>n.declaration).find(n=>n?.type==='FunctionDeclaration'&&identifier(n.id,'draw'));
  within(draw?.params.length===3&&draw.params.every(n=>identifier(n)),draw);
  const [painter,clock,opt]=draw.params.map(n=>n.name);
  within(opt==='o'&&meta.loop===true&&meta.fps===30,draw);
  const list=draw.body.body;
  const i=list.findIndex(n=>n.type==='ExpressionStatement'&&identifier(n.expression.callee,'beat'));
  within(i>=0,list[0]);
  const beat=list[i].expression,args=beat.arguments;
  within(args.length===6&&identifier(args[0],clock)&&identifier(args[1],'D')&&identifier(args[3],'S'),beat);
  const count=literal(args[2]),initial={...meta.options,...options};
  const [width,height]=meta.size,[x,y]=meta.origin;
  const period=meta.duration,frames=Math.round(period*meta.fps);
  within(frames/meta.fps===period&&Number.isInteger(count)&&count>0&&count<=512,beat);
  const [lo,hi]=legalLife(args[4],period),body=args[5];
  within(body.type==='ArrowFunctionExpression'&&body.params.length===3&&body.params.every(n=>identifier(n))&&body.body.type==='BlockStatement',body);
  within(Number.isInteger(initial.length)&&initial.length>=1&&initial.length<=512,beat);
  within(Number.isInteger(initial.seed)&&initial.seed>=0&&initial.seed<=999999,beat);
  within(Array.isArray(initial.palette)&&initial.palette.length>=2&&initial.palette.every(c=>/^#[0-9a-f]{6}$/i.test(c)),beat);
  const palette=Array.from({length:8},(_,i)=>initial.palette[Math.round(i*(initial.palette.length-1)/7)]);
  const state={next:0,rng:body.params[2].name,painter,origin:meta.origin,palette};
  const env=new Map([[clock,'t'],['TAU','tau']]);
  const globals=[];
  for(const statement of list.slice(0,i)){
    within(statement.type==='VariableDeclaration'&&statement.kind==='const',statement);
    for(const {id,init} of statement.declarations){
      within(identifier(id),id);
      if(id.name==='C'){
        within(init.type==='CallExpression'&&identifier(init.callee,'fit')&&property(init.arguments[0],'o','palette')&&literal(init.arguments[1])===8,init);
        continue;
      }
      if(id.name==='S'){within(property(init,'o','seed'),init);env.set('S','seed');continue;}
      const expr=renderExpression(init,env,state),local='outer_'+id.name;
      globals.push(local+' = '+expr);env.set(id.name,local);
    }
  }
  within(env.has('D')&&state.next===0,beat);
  env.set(body.params[0].name,'beatAge');env.set(body.params[1].name,'beatLife');
  const {declarations,commands}=statements(body.body,env,state);
  within(commands.filter(c=>c.name==='line').length<=1&&commands.filter(c=>c.name==='glow').length<=1&&commands.length>0,body);
  const rule=[
    'period = frames/fps','t = stepTime%period',
    'beatAge = ((t-id*period/count+.0000001)%period+period)%period',
    'strand = mixSeed(mixSeed(seedHash(seed),id),911)',
    'beatLife = '+number(lo)+'+'+number(hi-lo)+'*rngAt(strand,0)',
    ...globals,...declarations
  ];
  const doc={...Engine.blank(width,height),title:meta.name+' · Translated beat',nodes:[],frames,fps:meta.fps,loop:true,
    variables:{beatSeed:[initial.seed],beamLength:[initial.length]},points:[{name:'Origin',x,y}]};
  const add=(kind,label,inputs,p,field,expressions)=>{
    const n=Engine.node(doc.nodes.length+1,kind,inputs,p);n.label=label;
    if(field)n.field=field;
    if(expressions)n.expressions=expressions;
    if(kind==='particle_paint')n.screenDither=true;
    doc.nodes.push(n);return n.id;
  };
  const birth=add('particle_emit','Beat birth phases',[],{origin:'Top left',x,y,count,mode:'Array'},null,{seed:'beatSeed'});
  const outputs=commands.map(({name,values,index,used,gate})=>{
    const line=name==='line';
    const [px,py,tx,ty,power]=values;
    const formulas=[...rule,'visible = '+['beatAge<beatLife',...gate].join(' && '),'dx = '+px,'dy = '+py,'index = '+index];
    const paint={...Object.fromEntries(used.map((c,i)=>['c'+i,c]))};
    if(line){
      formulas.push('endX = '+tx+'-dx','endY = '+ty+'-dy');
      Object.assign(paint,{shape:'Line',intensity:0});
    }else{
      formulas.push('scale = '+tx+'/8','glow = '+power);
      Object.assign(paint,{shape:'Light',intensity:100,radiusLight:8});
    }
    const evolve=add('particle_rule',line?'Dash kinematics':'Glow timing and positions',[birth],{size:initial.length},formulas.join('\n'),{size:'beamLength'});
    return add('particle_paint',line?'Draw moving dashes':'Draw moving glows',[evolve],paint);
  });
  doc.output=outputs.reduce((a,b)=>add('blend','Combine dash ink and light',[a,b]));
  return Engine.validate(doc);
}
module.exports={translate};
