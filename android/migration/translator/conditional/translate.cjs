'use strict';

const acorn=(()=>{
  try{return require('acorn');}catch{return require('internal/deps/acorn/acorn/dist/acorn');}
})();
const parse=source=>acorn.parse(source,{ecmaVersion:2022,sourceType:'module',locations:true});
const list=node=>node.type==='BlockStatement'?node.body:[node];
const member=(node,object,key)=>node?.type==='MemberExpression'&&!node.computed&&node.object.name===object&&(!key||node.property.name===key);
const error=(node,msg)=>{throw Error('Line '+(node?.loc?.start.line??'?')+': '+msg);};

function descendants(node,visit){
  if(!node||typeof node.type!=='string')return;
  visit(node);
  for(const value of Object.values(node)){
    if(Array.isArray(value))value.forEach(child=>descendants(child,visit));
    else descendants(value,visit);
  }
}

// Follow source control flow, never invoke the effect or execute source text.
function analyze(source,{simulation,entry='create',rng='R',particles='ps',clock='t',hz=120}={}){
  const ast=parse(source),defs=new Map();
  for(const node of ast.body){
    if(node.type==='VariableDeclaration'&&node.kind==='const')
      for(const decl of node.declarations)defs.set(decl.id.name,decl.init);
  }
  function number(node,depth=0){
    if(depth>12)error(node,'Constant nesting is too deep');
    if(node?.type==='Literal'&&typeof node.value==='number')return node.value;
    if(node?.type==='Identifier'&&defs.has(node.name))return number(defs.get(node.name),depth+1);
    if(node?.type==='BinaryExpression'&&['+','-','*','/'].includes(node.operator)){
      const a=number(node.left,depth+1),b=number(node.right,depth+1);
      return node.operator==='+'?a+b:node.operator==='-'?a-b:node.operator==='*'?a*b:a/b;
    }
    error(node,'Expected a numeric constant');
  }
  const create=ast.body.map(node=>node.declaration??node)
    .find(node=>node.type==='FunctionDeclaration'&&node.id.name===entry);
  if(!create)error(ast,'Cannot find the effect factory');
  const result=create.body.body.find(node=>node.type==='ReturnStatement')?.argument;
  const update=result?.properties?.find(node=>node.key.name==='update')?.value;
  const phase=update?.body.body.find(node=>node.type==='IfStatement');
  if(!phase)error(create,'Cannot find update phases');

  // Derive the implicit random draw performed by the particle constructor.
  const simAst=parse(simulation);
  const particleClass=simAst.body.map(node=>node.declaration??node)
    .find(node=>node.type==='ClassDeclaration'&&node.id.name==='Particles');
  const spawn=particleClass?.body.body.find(node=>node.key.name==='spawn')?.value;
  const implicitRandom=node=>node.type==='CallExpression'&&node.callee.object?.object?.type==='ThisExpression'&&node.callee.object.property?.name==='R';
  let implicit=0;
  descendants(spawn?.body,node=>{
    if(implicitRandom(node)){
      if(node.callee.property?.name!=='next')error(node,'Unsupported particle RNG operation');
      implicit++;
    }
    if(['IfStatement','ForStatement','ConditionalExpression','LogicalExpression'].includes(node.type))
      descendants(node,child=>{if(implicitRandom(child))error(child,'Cannot count conditional draws inside particle spawn');});
  });
  if(!spawn||!implicit)error(spawn,'Cannot establish the source particle spawn draw count');

  function count(node){
    let draws=0;
    descendants(node,child=>{
      if(['ForStatement','WhileStatement','IfStatement','ConditionalExpression','LogicalExpression'].includes(child.type)){
        let conditionalRandom=false;
        descendants(child,n=>{
          if(n.type==='CallExpression'&&(member(n.callee,rng)||member(n.callee,particles,'spawn')))conditionalRandom=true;
        });
        if(conditionalRandom)error(child,'Nested stochastic control flow requires a separate rule');
      }
      if(child.type!=='CallExpression')return;
      if(member(child.callee,particles,'spawn'))draws+=implicit;
      if(member(child.callee,rng)){
        if(!['next','range','pick','chance','sign','int'].includes(child.callee.property.name))
          error(child,'Unknown RNG method '+child.callee.property.name);
        draws++;
      }
    });
    return draws;
  }
  function trials(node){
    return list(node).flatMap(statement=>{
      if(statement.type!=='IfStatement'){
        if(count(statement))error(statement,'Unexpected unconditional phase draws');
        return [];
      }
      if(statement.alternate||!member(statement.test.callee,rng,'chance'))
        error(statement,'Expected a single RNG chance without an alternate');
      const chance=number(statement.test.arguments[0]),skip=count(statement.consequent);
      if(chance<0||chance>1||skip>64)error(statement,'Chance or skip exceeds the field range');
      return [{chance,skip}];
    });
  }
  function boundary(node){
    if(node?.type!=='BinaryExpression'||node.operator!=='<'||node.left.name!==clock)
      error(node,'Expected an increasing time phase');
    return number(node.right);
  }
  const flight=phase.alternate,burst=flight?.alternate;
  if(!burst||burst.type!=='IfStatement'||burst.alternate)error(flight,'Expected a final one-shot burst');
  const ends=[boundary(phase.test),boundary(flight.test)];
  const counts=[0,0];
  if(ends[0]<=0||ends[0]>=ends[1]||ends[1]>256/hz)error(phase,'Unexpected phase duration');
  // Reference createFx advances one substep at a time using accumulated doubles.
  for(let t=1/hz;t<ends[1];t+=1/hz)counts[+(t>=ends[0])]++;
  const resultPhases=[phase,flight].map((node,i)=>({steps:counts[i],trials:trials(node.consequent)}));
  if(resultPhases.some(p=>p.steps>128||p.trials.length<1||p.trials.length>2))
    error(phase,'Each phase requires one or two trials and at most 128 steps');
  let offset=0;
  const impact=list(burst.consequent).flatMap(statement=>{
    if(statement.type!=='ForStatement'){
      if(count(statement))error(statement,'Unexpected RNG outside a burst loop');
      return [];
    }
    const decl=statement.init.declarations?.[0],limit=statement.test;
    if(!decl||statement.init.declarations.length!==1||number(decl.init)!==0||
      limit?.operator!=='<'||limit.left.name!==decl.id.name||
      statement.update?.operator!=='++'||statement.update.argument.name!==decl.id.name)
      error(statement,'Expected a constant, zero-based burst loop');
    const particles=number(limit.right);
    if(!Number.isInteger(particles)||particles<1||particles>512)error(limit,'Invalid burst size');
    const stride=count(statement.body),entry={particles,stride,offset};
    offset+=particles*stride;
    return [entry];
  });
  return {phases:resultPhases,impact,implicit};
}
const literal=n=>String(n).replace(/^0\./,'.');
function cursor(phase,start,steps=String(phase.steps)){
  const [a,b={chance:-1,skip:0}]=phase.trials;
  return 'rngTrials(seed,'+[start,steps,literal(a.chance),a.skip,literal(b.chance),b.skip].join(',')+')';
}
module.exports={analyze,cursor};
