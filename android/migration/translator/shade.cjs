'use strict';
// Offline compiler. Only the generated field is needed in the mobile app.
const acorn=(()=>{
  try{return require('acorn');}catch{return require('internal/deps/acorn/acorn/dist/acorn');}
})();
const Fields=require('../../assets/fields');
function translate(source,{inputs={},palette='C',offset=0,white=7,entry='draw',controls={},constants={}}={}){
  const ast=acorn.parse(source,{ecmaVersion:2022,sourceType:'module',locations:true});
  const draw=ast.body.map(n=>n.declaration||n).find(n=>n.type==='FunctionDeclaration'&&n.id.name===entry);
  if(!draw?.body?.body)throw Error('Expected an exported draw function');
  const [p,t,o]=draw.params.map(n=>n.name);
  const fail=(n,msg)=>{throw Error('Line '+n.loc.start.line+': '+msg);};
  const outer=new Map(),lines=[],scope=new Map([['TAU','tau']]);
  if(entry==='draw')scope.set(t,'stepTime');
  for(const s of ast.body)if(s.type==='VariableDeclaration'&&s.kind==='const')
    for(const d of s.declarations)if(d.id.type==='Identifier')outer.set(d.id.name,d.init);
  const calls=draw.body.body.filter(s=>s.expression?.callee?.object?.name===p&&s.expression.callee.property.name==='shade');
  if(calls.length!==1)throw Error('Expected one top-level shade call');
  const call=calls[0].expression;
  for(const s of draw.body.body){
    if(s===calls[0])break;
    if(s.type==='VariableDeclaration'&&s.kind==='const')
      for(const d of s.declarations)outer.set(d.id.name,d.init);
  }
  const fn=call.arguments[4];
  if(call.arguments.length!==5||fn?.type!=='ArrowFunctionExpression'||![2,3].includes(fn.params.length)||fn.body.type!=='BlockStatement')
    fail(call,'Expected two-coordinate callback returning palette colors');
  if(fn.params.some(n=>n.type!=='Identifier'))fail(fn,'Expected plain parameters');
  const output=fn.params[2]?.name;
  const resolving=new Set();
  let local;
  const used=new Set();
  function bind(name,value){
    const key='src_'+name;
    lines.push(key+' = '+value);scope.set(name,key);
    return key;
  }
  function expr(n){
    if(n.type==='Literal'&&Number.isFinite(n.value)){
      const key=local+':'+n.raw;
      if(Object.hasOwn(controls,key)){
        if(used.has(key))fail(n,'Ambiguous control '+key);
        used.add(key);
        return '('+controls[key]+')';
      }
      return String(n.value);
    }
    if(n.type==='Identifier'){
      if(scope.has(n.name))return scope.get(n.name);
      if(n.name==='WHITE')return String(white);
      if(!outer.has(n.name)||resolving.has(n.name))fail(n,'Unknown identifier '+n.name);
      if(Object.hasOwn(constants,n.name)){
        if(outer.get(n.name).type!=='Literal')fail(n,'Expected a literal parameter');
        return bind(n.name,constants[n.name]);
      }
      resolving.add(n.name);
      const value=expr(outer.get(n.name));
      resolving.delete(n.name);
      return bind(n.name,value);
    }
    if(n.type==='MemberExpression'){
      const obj=n.object.name,k=n.property.name;
      if(entry==='draw'&&!n.computed&&obj===o&&Object.hasOwn(inputs,k))return inputs[k];
      if(!n.computed&&obj==='meta'&&k==='duration')return '(frames/fps)';
      if(n.computed&&obj===palette)return offset?'('+expr(n.property)+'-'+offset+')':expr(n.property);
    }
    if(n.type==='UnaryExpression'&&n.operator==='!')return '('+expr(n.argument)+'==0)';
    if(n.type==='UnaryExpression'&&n.operator==='-')return '(-'+expr(n.argument)+')';
    if(['BinaryExpression','LogicalExpression'].includes(n.type)){
      const a=expr(n.left),b=expr(n.right),op=n.operator;
      if(op==='===')return '('+a+'=='+b+')';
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
  fn.params.slice(0,2).forEach((v,i)=>scope.set(v.name,['x','y'][i]));
  // Flatten pure guarded returns in execution order. Earlier returns win.
  const exits=[];
  function color(n){
    if(!n||n.type==='Literal'&&n.value===0)return '-1';
    if(n.type==='ConditionalExpression')return 'if('+expr(n.test)+','+color(n.consequent)+','+color(n.alternate)+')';
    if(n.type==='Identifier'&&n.name==='WHITE'||n.type==='MemberExpression'&&n.computed&&n.object.name===palette)return expr(n);
    fail(n,'Unsupported color');
  }
  function assigned(n){
    const e=n?.expression;
    return output&&e?.type==='AssignmentExpression'&&e.operator==='='&&e.left.object?.name===output&&
      !e.left.computed&&e.left.property.name==='c'?e.right:null;
  }
  function visit(n,guard){
    if(n.type==='BlockStatement')return n.body.forEach(s=>visit(s,guard));
    if(n.type==='VariableDeclaration'&&n.kind==='const'){
      for(const d of n.declarations){
        if(scope.has(d.id.name))fail(d,'Shadowed binding');
        local=d.id.name;bind(local,expr(d.init));local=undefined;
      }
      return;
    }
    if(n.type==='IfStatement'&&!n.alternate){
      const test=expr(n.test);
      return visit(n.consequent,guard?'('+guard+'&&'+test+')':test);
    }
    // Only terminal stores can be treated as returns. A later store
    // could overwrite their color, so reject all other assignments.
    if(n===fn.body.body.at(-1)){
      if(assigned(n)){exits.push(['',color(assigned(n))]);return;}
      if(n.type==='IfStatement'&&assigned(n.consequent)&&assigned(n.alternate)){
        exits.push([expr(n.test),color(assigned(n.consequent))],['',color(assigned(n.alternate))]);
        return;
      }
    }
    if(n.type==='ReturnStatement'){
      const value=color(n.argument);
      const key='branch'+exits.length;
      lines.push(key+' = '+value);exits.push([guard,key]);return;
    }
    fail(n,'Unsupported '+n.type);
  }
  visit(fn.body,'');
  if(used.size!==Object.keys(controls).length)fail(fn,'Missing control binding');
  const result=exits.reduceRight((rest,[test,value])=>test?'if('+test+','+value+','+rest+')':value,'-1');
  lines.push('index = '+result,
    'alpha = index>=0 && floor(x)>=floor('+x0+') && floor(x)<=ceil('+x1+') && floor(y)>=floor('+y0+') && floor(y)<=ceil('+y1+')');
  const field=lines.join('\n');
  Fields.compile(field);
  return field;
}
module.exports=translate;
module.exports.entries=source=>acorn.parse(source,{ecmaVersion:2022,sourceType:'module'}).body
  .map(n=>n.declaration||n)
  .filter(n=>n.type==='FunctionDeclaration'&&n.body.body.some(s=>s.expression?.callee?.property?.name==='shade'))
  .map(n=>n.id.name);
