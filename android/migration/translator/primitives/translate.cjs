'use strict';
const acorn=(()=>{try{return require('acorn');}catch{return require('internal/deps/acorn/acorn/dist/acorn');}})();
const arities={px:2,dot:2,line:4,rect:4,circle:3,ellipse:4,ring:4};
const arithmetic=new Set(['+','-','*','/','%','<','<=','>','>=','&&','||','===','!==']);
const math=new Set(['abs','min','max','floor','ceil','round','sin','cos','exp','pow','sqrt','hypot','atan2']);
function children(n){
  return Object.values(n).flatMap(v=>Array.isArray(v)?v:[v]).filter(v=>v?.type);
}
function paths(node,trail=[],out=[]){
  const path=[...trail,node];out.push(path);
  for(const child of children(node))paths(child,path,out);
  return out;
}
function compile(source,{line,entry='draw',clock='stepTime',palettes={}}){
  const ast=acorn.parse(source,{ecmaVersion:2022,sourceType:'module',locations:true});
  const calls=paths(ast).filter(path=>{
    const n=path.at(-1),c=n.callee;
    return n.type==='CallExpression'&&c.type==='MemberExpression'&&!c.computed&&c.object.name==='p'&&
      Object.hasOwn(arities,c.property.name)&&n.loc.start.line===line;
  });
  if(calls.length!==1)throw Error('Expected exactly one primitive at source line '+line);
  const path=calls[0],call=path.at(-1),kind=call.callee.property.name,dim=arities[kind];
  if(call.arguments.length<dim+1||call.arguments.length>dim+2)throw Error('Unexpected primitive argument count');
  const scope=new Map(),variables=new Map([['TAU','tau']]),seen=new Set(),guards=[];
  let clockName;
  const output=[],colors=[];
  const fail=n=>{throw Error('Unsupported '+n.type+' at line '+n.loc.start.line);};
  if(!['time','stepTime'].includes(clock))throw Error('Unsupported clock');
  for(const [i,n] of path.entries()){
    if(n.type.includes('Function')||n.type==='Property'&&n.method){
      const name=n.id?.name??n.key?.name;
      if(name===entry){
        if(clockName)throw Error('Ambiguous enclosing draw function');
        clockName=n.params?.[1]?.name??n.value?.params?.[1]?.name??'t';
        variables.set(clockName,clock);
      }else if(clockName&&!(n.type==='FunctionExpression'&&path[i-1]?.method))fail(n);
    }
    if(n.type==='IfStatement')guards.push([n.test,path[i+1]===n.alternate]);
    if(/^(For|While|DoWhile|Switch|Try)/.test(n.type)||['LogicalExpression','ConditionalExpression'].includes(n.type))fail(n);
    if(n.type==='Program'||n.type==='BlockStatement'){
      for(const part of n.body){
        if(part===path[i+1])break;
        const decl=part.declaration||part;
        if(decl.type==='VariableDeclaration'&&decl.kind==='const')for(const d of decl.declarations){
          if(d.id.type==='Identifier')scope.set(d.id.name,d.init);
        }
      }
    }
  }
  // Method syntax contributes a Property and a FunctionExpression.
  if(!clockName)throw Error('Primitive must be inside '+entry);
  function color(c){
    let i=colors.indexOf(c);
    if(i<0){i=colors.length;colors.push(c);}
    if(i>7)throw Error('Primitive uses more than eight colors');
    return String(i);
  }
  function expr(n,mode='number',locals=new Map()){
    if(n.type==='Literal'){
      if(mode==='color'&&(n.value===0||n.value===null))return '-1';
      if(mode==='number'&&typeof n.value==='number'&&Number.isFinite(n.value))return n.raw;
    }
    if(n.type==='Identifier'){
      if(mode==='color'&&n.name==='WHITE')return color('#ffffff');
      if(mode==='number'&&(locals.has(n.name)||variables.has(n.name)))return locals.get(n.name)??variables.get(n.name);
      if(mode==='number'&&scope.has(n.name)&&!seen.has(n.name)){
        seen.add(n.name);
        const value=expr(scope.get(n.name),mode,locals),key='src_'+n.name;
        output.push(key+' = '+value);variables.set(n.name,key);seen.delete(n.name);
        return key;
      }
    }
    if(n.type==='UnaryExpression'&&n.operator==='-'&&mode==='number')return '(-'+expr(n.argument,mode,locals)+')';
    if((n.type==='BinaryExpression'||n.type==='LogicalExpression')&&arithmetic.has(n.operator)&&mode==='number')
      return '('+expr(n.left,mode,locals)+n.operator.replace('===','==').replace('!==','!=')+expr(n.right,mode,locals)+')';
    if(n.type==='ConditionalExpression')return 'if('+expr(n.test,'number',locals)+','+expr(n.consequent,mode,locals)+','+expr(n.alternate,mode,locals)+')';
    if(n.type==='MemberExpression'&&n.object.name==='Math'&&n.property.name==='PI'&&!n.computed&&mode==='number')return 'pi';
    if(n.type==='MemberExpression'&&n.computed&&mode==='color'){
      const named=palettes[n.object.name],index=n.property.type==='Literal'?n.property.value:undefined;
      const init=scope.get(n.object.name),array=init?.callee?.property?.name==='map'&&init.callee.object.type==='ArrayExpression'&&init.arguments.length===1&&init.arguments[0].name==='hex'?init.callee.object:null;
      const ink=named?.[index]??array?.elements[index]?.value;
      if(typeof ink==='string'&&/^#[0-9a-f]{6}$/i.test(ink))return color(ink);
    }
    if(n.type==='CallExpression'&&mode==='number'){
      const c=n.callee,run=n.arguments.map(v=>expr(v,mode,locals));
      if(c.object?.name==='Math'&&!c.computed&&math.has(c.property.name)){
        const binary=['min','max','pow','hypot','atan2'].includes(c.property.name);
        if(run.length!==(binary?2:1))fail(n);
        return c.property.name+'('+run.join(',')+')';
      }
      if(c.object?.name==='ease'&&c.property.name==='outCubic'&&run.length===1)return '(1-pow(1-'+run[0]+',3))';
    }
    fail(n);
  }
  const guard=guards.map(([condition,negate])=>'('+expr(condition)+(negate?'==0':'')+')').join(' && ')||'1';
  call.arguments.slice(0,dim).forEach((a,i)=>{const v=expr(a);output.push('p'+i+' = '+v);});
  const geometry={
    px:'covered = floor(x)==floor(p0) && floor(y)==floor(p1)',
    dot:'covered = floor(x)==floor(p0) && floor(y)==floor(p1)',
    rect:'covered = floor(x)>=round(p0) && floor(x)<round(p0+p2) && floor(y)>=round(p1) && floor(y)<round(p1+p3)',
    line:`xx = floor(x)-floor(p0)
yy = floor(y)-floor(p1)
vx = floor(p2)-floor(p0)
vy = floor(p3)-floor(p1)
major = abs(vx)>=abs(vy)
steps = max(abs(vx),abs(vy))
j = if(major,xx*sign(vx),yy*sign(vy))
fu = j/max(1,steps)
covered = if(steps==0,xx==0 && yy==0,j>=0 && j<=steps && xx==sign(vx)*floor(abs(vx)*fu+.5) && yy==sign(vy)*floor(abs(vy)*fu+.5))`,
    circle:`dx = x-p0
dy = y-p1
len = sqrt(dx*dx+dy*dy)
fu = if(p2<.6,0,len/p2)
ang = if(p2<.6,0,atan2(dy,dx))
covered = if(p2<.6,floor(x)==floor(p0) && floor(y)==floor(p1),dx*dx+dy*dy<=p2*p2)`,
    ellipse:`dx = (x-p0)/p2
dy = (y-p1)/p3
fu = sqrt(dx*dx+dy*dy)
ang = atan2(dy,dx)
covered = p2>0 && p3>0 && dx*dx+dy*dy<=1`,
    ring:`dx = x-p0
dy = y-p1
dsq = dx*dx+dy*dy
inner = max(0,p2-p3)
fu = if(p3>0,(sqrt(dsq)-inner)/if(p2==inner,1,p2-inner),1)
ang = atan2(dy,dx)
covered = p2>=0 && dsq<=p2*p2 && dsq>=inner*inner`
  }[kind];
  output.push(geometry);
  function value(n,mode){
    if(!n)return '1';
    if(n.type!=='ArrowFunctionExpression')return expr(n,mode);
    const params=kind==='line'?['fu']:['circle','ellipse','ring'].includes(kind)?['fu','ang']:[];
    if(n.params.length>params.length||n.params.some(p=>p.type!=='Identifier')||n.body.type==='BlockStatement')fail(n);
    return expr(n.body,mode,new Map(n.params.map((p,i)=>[p.name,params[i]])));
  }
  const tint=value(call.arguments[dim],'color'),alpha=value(call.arguments[dim+1],'number');
  output.push('index = '+tint,'alpha = covered && ('+guard+') && index>=0 && ('+alpha+')>bayer(screenX,py)');
  return {kind,colors,field:output.join('\n')};
}
module.exports=compile;
