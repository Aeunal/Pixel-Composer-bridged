const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:390,height:825},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',err=>{errors.push(err.message);console.error(err);});
  page.setDefaultTimeout(15000);
  const ready=()=>page.waitForFunction(()=>document.querySelector('#preview')?.dataset.renderer==='worker'&&
    !runner.active&&$('saved').textContent==='Saved on device');
  const url='http://127.0.0.1:8765/index.html';
  try{
    await page.goto(url);await ready();
    await page.evaluate(async()=>{
      const doc=Engine.example();
      delete doc.schema;doc.nodes.forEach(n=>delete n.version);
      const info={name:'Legacy',dimensions:'128 × 80',nodes:10};
      doc.title='Before edit';
      await Vault.save('legacy',JSON.stringify(doc),info);
      doc.title='Legacy';
      await Vault.save('legacy',JSON.stringify(doc),info);
    });
    await page.reload();await ready();
    assert.deepEqual(await page.evaluate(async()=>{
      const row=await Vault.read(projectId);
      return [projectId,JSON.parse(row.data).schema,JSON.parse(row.previous).title,
        (await Vault.list()).find(x=>x.id===projectId).thumb?.startsWith('data:image/png')];
    }),['legacy',2,'Before edit',true]);
    await page.evaluate(async()=>{
      await Vault.save('corrupt',JSON.stringify(state.doc),{name:'Legacy'});
      await Vault.save('corrupt','broken',{name:'Interrupted'});
    });
    await page.reload();await ready();
    assert.deepEqual(await page.evaluate(async()=>[projectId!=='corrupt',state.doc.title,(await Vault.read('corrupt')).data]),
      [true,'Legacy','broken']);
    console.log('Schema migration, retained recovery revision and interrupted draft recovery passed');
    await page.evaluate(()=>{
      for(let i=0;i<50;i++){get(3).p.x=i;draw();}
    });
    await ready();
    assert.ok(await page.evaluate(()=>{
      const expected=Engine.render(state.doc).get(9);
      const visible=preview.getContext('2d').getImageData(0,0,128,80).data;
      return runner.skipped>=49&&expected.every((v,i)=>v===visible[i]);
    }));
    await page.evaluate(async()=>{
      const d=Engine.example();d.width=512;d.height=512;
      await loadProject(d);
      await loadProject(Engine.blank(24,17));
    });
    await ready();
    assert.deepEqual(await page.evaluate(()=>[preview.width,preview.height,results.size]),[24,17,1]);
    await page.evaluate(()=>{
      state.doc.frames=120;
      window.sentFiles=0;
      const old=deliver;
      window.deliver=(...args)=>{window.sentFiles++;old(...args);};
      sequence('gif');closePanel();
    });
    const [sheet]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>sequence('png'))]);
    const data=await fs.readFile(await sheet.path());
    assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],[264,187]);
    assert.equal(await page.evaluate(()=>window.sentFiles),1);
    console.log('Latest frame parity, project switch, cancellation and sprite sheet export passed');
    await page.evaluate(async()=>{
      const d=Engine.example();d.frames=8;d.fps=8;
      Parts.partition(d,[1,2,3,4],'Sky');
      await loadProject(d);
    });
    await page.tap('#time');await page.tap('#play');await page.tap('#canvasTab');
    await page.waitForFunction(()=>playing&&state.frame!==0);
    await page.tap('#graph');await page.tap('#partsButton');
    await page.getByText('Compile frame',{exact:true}).tap();
    await page.waitForFunction(()=>document.querySelectorAll('.partCard').length===2&&$('sheet').textContent.includes('Compiled · Ready'));
    await page.getByText('Sky · 4 nodes',{exact:true}).tap();
    assert.equal(await page.locator('.nodeBox').count(),4);
    assert.equal(await page.evaluate(()=>Parts.output()),4);
    await page.tap('#partsButton');await page.getByText('Edit complete graph',{exact:true}).tap();
    assert.equal(await page.locator('.nodeBox').count(),10);
    console.log('Timeline continuity, master compilation and live subproject navigation passed');
    await page.tap('#partsButton');
    await page.getByText('Reuse subgraph',{exact:true}).tap();
    await page.getByText('Create copy',{exact:true}).tap();
    await page.waitForFunction(()=>document.querySelectorAll('.partCard').length===3);
    assert.equal(await page.evaluate(()=>state.doc.nodes.length),14);
    await page.tap('#close');await page.tap('#project');
    await page.locator('.example').filter({hasText:'Body study'}).tap();
    await ready();
    await page.getByText('Edit field',{exact:true}).tap();
    const formula=page.getByLabel('Field formula',{exact:true});
    const original=await formula.inputValue();
    await page.getByLabel('Field frame',{exact:true}).fill('7');
    await page.locator('.fieldPreview canvas').tap();
    await page.waitForFunction(()=>document.querySelector('.fieldProbe').textContent.includes('radius'));
    await page.screenshot({path:'math-field.png'});
    await formula.fill('index=badToken');
    await page.waitForFunction(()=>document.querySelector('.fieldReport').textContent.includes('badToken'));
    const apply=page.getByText('Apply field',{exact:true});
    assert.ok(await apply.isDisabled());
    await formula.fill('index = 7*u');
    await apply.tap();await ready();
    assert.equal(await page.evaluate(()=>current().field),'index = 7*u');
    await page.tap('#undo');await ready();
    assert.equal(await page.evaluate(()=>current().field),original);
    console.log('Field probe, invalid formula, apply, undo and editable subgraph reuse passed');
    await page.tap('#project');
    await page.locator('.example').filter({hasText:'Light study'}).tap();
    await ready();
    await page.getByText('Inspect light',{exact:true}).tap();
    await page.getByLabel('Light frame',{exact:true}).fill('7');
    await page.locator('.lightPlane canvas').last().tap();
    await page.waitForFunction(()=>document.querySelector('.fieldProbe').textContent.includes('Result'));
    assert.equal(await page.locator('.lightPlane canvas').count(),3);
    await page.screenshot({path:'light-passes.png'});
    await page.tap('#close');
    const checks=await page.evaluate(async()=>{
      const {core}=await Stage.ready();
      const g=Lighting.example(Engine),d=Object.assign(Stage.show(),{width:128,height:32,fps:30,bg:'#ebe8f0'});
      d.tracks.push(Stage.graph(d,g,0));
      const show=Compositor.create(d,core);
      const result=[];
      for(const i of [0,7,14,3]){
        const img=show.draw(i).getContext('2d').getImageData(0,0,128,32).data;
        const graph={...g,nodes:[...g.nodes,Engine.node(20,'flat',[],{color:d.bg}),Engine.node(21,'blend',[20,g.output])],output:21};
        const target=Engine.render(Motion.sample(graph,i)).get(21);
        result.push(img.every((v,j)=>v===target[j]));
      }
      show.clear();
      return result;
    });
    assert.deepEqual(checks,[true,true,true,true]);
    console.log('Light inspector, worker preview and additive stage composition passed');
    await page.tap('#project');
    await page.locator('.example').filter({hasText:'Particle graph'}).tap();
    await ready();
    await page.getByText('Inspect particles',{exact:true}).tap();
    await page.getByLabel('Particle node',{exact:true}).selectOption('20');
    await page.getByLabel('Particle frame',{exact:true}).fill('1');
    await page.getByLabel('Particle ID',{exact:true}).fill('0');
    await page.waitForFunction(()=>document.querySelector('.particleValues')?.textContent.includes('Canvas px'));
    await page.screenshot({path:'particle-inspector.png'});
    await page.getByLabel('Particle node',{exact:true}).selectOption('23');
    await page.getByLabel('Particle frame',{exact:true}).fill('14');
    assert.match(await page.locator('.particleValues').innerText(),/Spiral|dist/);
    await page.tap('#close');
    await page.evaluate(()=>{state.selected=19;rebuild();});
    await page.getByText('Edit particle rule',{exact:true}).tap();
    const rule=page.getByLabel('Field formula',{exact:true});
    await rule.fill('dy = unknownSpeed');
    await page.waitForFunction(()=>document.querySelector('.fieldReport').textContent.includes('unknownSpeed'));
    await rule.fill('dy = 5*progress');
    await page.getByText('Apply field',{exact:true}).tap();await ready();
    assert.equal(await page.evaluate(()=>current().field),'dy = 5*progress');
    await page.tap('#undo');await ready();
    assert.match(await page.evaluate(()=>current().field),/progress.*0.5/);
    console.log('Particle ID inspection, timeline, rule validation, editing and undo passed');
    await page.tap('#project');await page.tap('#compareFX');
    const fxView=page.locator('.fxReview');
    await page.waitForFunction(()=>document.querySelector('.fxMetric')?.textContent.includes('No final differences'));
    await fxView.getByText('Check all frames',{exact:true}).tap();
    await page.waitForFunction(()=>document.querySelector('.fxFindings')?.textContent.includes('15 / 15 frames match'));
    await page.screenshot({path:'fx-verified.png'});
    await fxView.getByLabel('Compare graph node',{exact:true}).selectOption('20');
    await page.waitForFunction(()=>document.querySelector('.fxMetric')?.textContent.includes('pixels differ'));
    await fxView.getByText('Check all frames',{exact:true}).tap();
    await fxView.locator('.fxFindings button').first().tap();
    const errorHeat=await fxView.getByLabel('Difference pixels',{exact:true}).evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v));
    assert.ok(errorHeat);
    await page.screenshot({path:'fx-differences.png'});
    await fxView.getByLabel('Search references',{exact:true}).fill('weather/_lib#rows');
    assert.ok(await fxView.getByLabel('Reference effect',{exact:true}).locator('option').count()>0);
    await fxView.getByLabel('Search references',{exact:true}).fill('laser bolt');
    await fxView.getByText('Open editable copy',{exact:true}).tap();await ready();
    assert.equal(await page.evaluate(()=>state.doc.nodes.length),20);
    console.log('Reference filtering, native graph scan, layer mismatch, frame jump and heat map passed');
    await page.evaluate(()=>loadProject(Engine.blank(24,24)));
    await ready();
    await page.addInitScript(()=>{window.Worker=class{constructor(){throw Error('Worker unavailable');}};});
    await page.reload();
    await page.waitForSelector('#preview[data-renderer=local][aria-busy=false]');
    const [fallback]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>sequence('still'))]);
    const png=await fs.readFile(await fallback.path());
    assert.equal(png.readUInt32BE(16),24);
    assert.deepEqual(errors,[]);
    console.log('Worker fallback preview and PNG export passed');
  }catch(error){
    await page.screenshot({path:'architecture-error.png'});
    throw error;
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
