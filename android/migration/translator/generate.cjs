'use strict';
const fs=require('node:fs'),path=require('node:path');
const translate=require('./shade.cjs'),catalog=require('./catalog.cjs');
const assets=path.resolve(__dirname,'../../assets');
const read=id=>fs.readFileSync(path.join(assets,'pixelfx/src/fx',id+'.js'),'utf8');
const output=path.join(assets,'fx-graphs.js');
const begin='  // BEGIN compiled PixelFX fields',end='  // END compiled PixelFX fields';
const source=fs.readFileSync(output,'utf8');
const start=source.indexOf(begin),stop=source.indexOf(end);
if(start<0||stop<start)throw Error('Missing generated section');
const fields=catalog.map(([slug,,inputs,,config])=>{
  const field=translate(read((config?.category||'projectiles')+'/'+slug),{inputs,...config});
  return "    '"+slug+"':"+JSON.stringify(field.split('\n'),null,2).replaceAll('\n','\n    ')+".join('\\n')";
});
const generated=source.slice(0,start)+begin+'\n  const compiled={\n'+fields.join(',\n')+'\n  };\n'+source.slice(stop);
if(process.argv.includes('--write'))fs.writeFileSync(output,generated);
else if(generated!==source)throw Error('Outdated fields. Regenerate with --write and run check.cjs.');
