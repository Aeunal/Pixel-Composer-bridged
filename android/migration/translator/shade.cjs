'use strict';
// Offline compiler. Only the generated field is needed in the mobile app.
const acorn=(()=>{
  try{return require('acorn');}catch{return require('internal/deps/acorn/acorn/dist/acorn');}
})();
const Fields=require('../../assets/fields');
function translate(source,{inputs={},palette='C',offset=0,white=7}={}){
  const ast=acorn.parse(source,{ecmaVersion:2022,sourceType:'module',locations:true});
  const draw=ast.body.find(n=>n.type==='ExportNamedDeclaration'&&n.declaration?.id?.name==='draw')?.declaration;
  if(!draw?.body?.body)throw Error('Expected an exported draw function');
  const [p,t,o]=draw.params.map(n=>n.name);
  const fail=(n,msg)=>{throw Error('Line '+n.loc.start.line+': '+msg);};
  const outer=new Map(),lines=[],scope=new Map([[t,'stepTime'],['TAU','tau']]);
  const calls=draw.body.body.filter(s=>s.expression?.callee?.object?.name===p&&s.expression.callee.property.name==='shade');
  if(calls.length!==1)throw Error('Expected one top-level shade call');
  const call=calls[0].expression;
  for(const s of draw.body.body){
    if(s===calls[0])break;
    if(s.type==='VariableDeclaration'&&s.kind==='const')
      for(const d of s.declarations)outer.set(d.id.name,d.init);
  }
  const fn=call.arguments[4];
  if(call.arguments.length!==5||fn?.type!=='ArrowFunctionExpression'||fn.params.length!==2||fn.body.type!=='BlockStatement')
    fail(call,'Expected two-coordinate callback returning palette colors');
  const resolving=new Set();
  function bind(name,value){
    const key='src_'+name;
    lines.push(key+' = '+value);scope.set(name,key);
    return key;
  }
  function expr(n){
    if(n.type==='Literal'&&Number.isFinite(n.value))return String(n.value);
    if(n.type==='Identifier'){
      if(scope.has(n.name))return scope.get(n.name);
      if(n.name==='WHITE')return String(white);
      if(!outer.has(n.name)||resolving.has(n.name))fail(n,'Unknown identifier '+n.name);
      resolving.add(n.name);
      const value=expr(outer.get(n.name));
      resolving.delete(n.name);
      return bind(n.name,value);
    }
    if(n.type==='MemberExpression'){
      const obj=n.object.name,k=n.property.name;
      if(!n.computed&&obj===o&&Object.hasOwn(inputs,k))return inputs[k];
      if(!n.computed&&obj==='meta'&&k==='duration')return '(frames/fps)';
      if(n.computed&&obj===palette)return offset?'('+expr(n.property)+'-'+offset+')':expr(n.property);
    }
    if(n.type==='UnaryExpression'&&n.operator==='-')return '(-'+expr(n.argument)+')';
    if(['BinaryExpression','LogicalExpression'].includes(n.type)){
      const a=expr(n.left),b=expr(n.right),op=n.operator;
      if(op==='**')return 'pow('+a+','+b+')';
      if(['+','-','*','/','%','<','>','<=','>=','&&','||'].includes(op))return '('+a+op+b+')';
    }
    if(n.type==='ConditionalExpression')return 'if('+[n.test,n.consequent,n.alternate].map(expr).join(',')+')';
    if(n.type==='CallExpression'){
      const f=n.callee;
      if(f.object?.name==='Math'&&!f.computed&&/^(sin|cos|abs|floor|ceil|round|sqrt|min|max|pow|hypot|atan2)$/.test(f.property.name))
        return f.property.name+'('+n.arguments.map(expr).join(',')+')';
      if(f.name==='rand'&&n.arguments.length===2)return 'rand('+n.arguments.map(expr).join(',')+')';
      if(f.name==='noise'&&n.arguments.length===2){
        const [pos,seed]=n.arguments.map(expr);
        const key='noise'+lines.length;
        lines.push(key+'X = '+pos,key+'I = floor('+key+'X)',key+'F = '+key+'X-'+key+'I');
        return '(mix(rand('+key+'I,'+seed+'),rand('+key+'I+1,'+seed+'),'+key+'F*'+key+'F*(3-2*'+key+'F))*2-1)';
      }
      const helper=outer.get(f.name);
      if(helper?.type==='ArrowFunctionExpression'&&helper.params.length===1&&n.arguments.length===1){
        if(resolving.has(f.name))fail(n,'Recursive helper');
        resolving.add(f.name);
        const param=helper.params[0].name,prev=scope.get(param);
        scope.set(param,expr(n.arguments[0]));
        const result=expr(helper.body);
        if(prev===undefined)scope.delete(param);else scope.set(param,prev);
        resolving.delete(f.name);
        return '('+result+')';
      }
    }
    fail(n,'Unsupported '+n.type);
  }
  const [x0,y0,x1,y1]=call.arguments.slice(0,4).map(expr);
  fn.params.forEach((v,i)=>scope.set(v.name,['x','y'][i]));
  // Flatten pure guarded returns in execution order. Earlier returns win.
  const exits=[];
  function visit(n,guard){
    if(n.type==='BlockStatement')return n.body.forEach(s=>visit(s,guard));
    if(n.type==='VariableDeclaration'&&n.kind==='const'){
      for(const d of n.declarations){
        if(scope.has(d.id.name))fail(d,'Shadowed binding');
        bind(d.id.name,expr(d.init));
      }
      return;
    }
    if(n.type==='IfStatement'&&!n.alternate){
      const test=expr(n.test);
      return visit(n.consequent,guard?'('+guard+'&&'+test+')':test);
    }
    if(n.type==='ReturnStatement'){
      const value=n.argument?expr(n.argument):'-1';
      const key='branch'+exits.length;
      lines.push(key+' = '+value);exits.push([guard,key]);return;
    }
    fail(n,'Unsupported '+n.type);
  }
  visit(fn.body,'');
  const result=exits.reduceRight((rest,[test,value])=>test?'if('+test+','+value+','+rest+')':value,'-1');
  lines.push('index = '+result,
    'alpha = index>=0 && floor(x)>=floor('+x0+') && floor(x)<=ceil('+x1+') && floor(y)>=floor('+y0+') && floor(y)<=ceil('+y1+')');
  const field=lines.join('\n');
  Fields.compile(field);
  return field;
}
module.exports=translate;
