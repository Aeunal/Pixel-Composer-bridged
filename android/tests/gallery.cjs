const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:390,height:825},isMobile:true,hasTouch:true});
    page.setDefaultTimeout(9000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto('http://127.0.0.1:8765/index.html');
    await page.waitForSelector('#preview[data-renderer=worker][aria-busy=false]');
    const tap=text=>page.getByText(text,{exact:true}).tap();
    await page.tap('#project');
    await tap('Desktop examples and collections');
    await page.waitForSelector('#sheet .openSaved img');
    await page.evaluate(()=>Promise.all([...document.querySelectorAll('#sheet img')].map(img=>{img.loading='eager';return img.decode();})));
    await page.screenshot({path:'examples.png'});
    await tap('Wood Floor');
    await tap('Explore original graph');
    await page.locator('summary').first().tap();
    await tap('Back without changes');
    await tap('Edit preview as pixels');
    await page.waitForFunction(()=>state.doc.nodes[0].type==='image'&&state.doc.title==='Wood Floor');
    await page.tap('#project');
    await tap('Desktop examples and collections');
    await page.locator('#sheet .filters button').filter({hasText:'Collections'}).tap();
    await page.locator('#sheet .search').fill('Starfield');
    await tap('Starfield');
    await tap('Explore original graph');
    await page.waitForSelector('summary');
    await tap('Back without changes');
    await tap('Back to examples');
    await page.locator('#sheet .search').fill('Swing');
    await tap('Swing');
    await tap('Apply to a copy of my project');
    await page.waitForFunction(()=>state.doc.nodes.some(n=>n.type==='transform'&&n.keys?.length));
    await page.waitForSelector('#preview[data-renderer=worker][aria-busy=false]');
    await page.tap('#add');
    await tap('Desktop catalog');
    await page.locator('#sheet .search').fill('Node_Perlin');
    await page.locator('summary').first().tap();
    await tap('Add Perlin');
    await page.waitForFunction(()=>state.doc.nodes.some(n=>n.type==='perlin'));
    await page.waitForSelector('#preview[data-renderer=worker][aria-busy=false]');
    for(const [title,ids] of [['Tree',[15,11,23,26]],['Random Shape Processor',[42,6]],['Box Explode 3D',[1]]]){
      await page.evaluate(async title=>{
        const entry=PCArchive.examples.find(e=>e.section==='Sample Projects'&&e.title===title);
        const data=await Desktop.read(Uint8Array.from(atob(entry.body),c=>c.charCodeAt(0)));
        await loadProject(Desktop.convert(data).doc);
      },title);
      for(const id of ids){
        await page.evaluate(id=>choose(id),id);
        await page.locator('#inspector button').filter({hasText:/Directions and settings|Desktop settings/}).first().tap();
        if(title==='Random Shape Processor'&&id===6){
          const color=page.locator('.paletteEditor input[type=color]').first();
          await color.fill('#f69754');
          await page.screenshot({path:'palette.png'});
        }
        if(id===15)await page.locator('#sheet button').filter({hasText:'↖'}).tap();
        await page.locator('#sheet button').filter({hasText:/^Apply$/}).tap();
        assert.ok(await page.evaluate(()=>$('shade').hidden),title+' settings');
        if(id===15)assert.ok(await page.evaluate(()=>current().renderParams.filter[0]));
      }
      if(title==='Random Shape Processor'){
        await page.evaluate(()=>choose(42));
        await tap('Original inputs · #42');
        await tap('Amount · 7 values');
        for(let i=1;i<=7;i++)await page.getByLabel('Amount '+i+' · Value',{exact:true}).fill('2');
        await tap('Graph and export');
        await tap('Open edited copy');
        await page.waitForFunction(()=>state.doc.nodes.find(n=>n.id===42)?.p.count===2);
        assert.equal(await page.evaluate(()=>state.doc.nodes.find(n=>n.id===42).renderParams.sequence),2);
      }
      if(title==='Box Explode 3D'){
        await tap('Use particle camera');
        assert.ok(await page.evaluate(()=>current().renderParams.simulate));
        await page.waitForSelector('#preview[data-renderer=worker][aria-busy=false]');
      }
    }
    // Exercise the actual strip after project load, horizontal scrolling
    // and a tab change while an animation is already playing.
    await page.evaluate(async()=>{
      const e=PCArchive.examples.find(n=>n.title==='Sci-fi Hex Hole');
      const data=await Desktop.read(Uint8Array.from(atob(e.body),c=>c.charCodeAt(0)));
      await loadProject(Desktop.convert(data).doc);
    });
    const visiblePainted=()=>page.waitForFunction(()=>{
      const bounds=$('nodes').getBoundingClientRect();
      const cards=[...document.querySelectorAll('#nodes canvas')].filter(c=>{
        const r=c.getBoundingClientRect();return r.left<bounds.right&&r.right>bounds.left;
      });
      return cards.length>=2&&cards.every(c=>c.tile?.pixels.length>0);
    });
    await visiblePainted();
    const selected=await page.evaluate(()=>state.selected);
    await page.evaluate(()=>{$('nodes').scrollLeft=0;});
    await visiblePainted();
    assert.equal(await page.evaluate(()=>state.selected),selected);
    await page.setViewportSize({width:455,height:825});
    await visiblePainted();
    await page.setViewportSize({width:390,height:825});
    await visiblePainted();
    await page.tap('#time');
    await page.getByText('Play',{exact:true}).first().tap();
    await page.tap('#canvasTab');
    await visiblePainted();
    assert.ok(await page.evaluate(()=>!!playing));
    await page.evaluate(()=>{stopPlayback();choose(2);});
    await tap('Original inputs · #2');
    const projection=page.getByLabel('7 · Projection',{exact:true});
    const fov=page.getByLabel('4 · FOV · Slider',{exact:true});
    await projection.waitFor();
    await page.getByLabel('Find a setting').fill('culling');
    assert.ok(await page.getByLabel('11 · Backface Culling',{exact:true}).isVisible());
    assert.equal(await projection.isVisible(),false);
    await page.getByLabel('Find a setting').fill('');
    await page.screenshot({path:'node-settings.png'});
    assert.equal(await fov.count(),1);
    assert.equal(await fov.isVisible(),false);
    await projection.selectOption('0');
    assert.ok(await fov.isVisible());
    assert.deepEqual(await fov.evaluate(s=>[s.min,s.max,s.step]),['10','90','1']);
    await page.getByLabel('7 · Projection · Reset to desktop default',{exact:true}).tap();
    assert.equal(await projection.inputValue(),'1');
    assert.equal(await fov.isVisible(),false);
    const cull=page.getByLabel('11 · Backface Culling',{exact:true});
    assert.equal(await cull.inputValue(),'1');
    await cull.selectOption('2');
    await page.getByText('Draft output',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>current().p.cull),'CW');
    await page.screenshot({path:'node-culling.png'});
    await page.getByRole('button',{name:'Resize draft preview'}).tap();
    await page.screenshot({path:'node-expanded.png'});
    await page.getByRole('button',{name:'Apply to this project'}).tap();
    await page.waitForFunction(()=>current().p.cull==='CCW'&&!runner.active);
    await visiblePainted();
    await page.waitForFunction(()=>[...document.querySelectorAll('#nodes canvas')].some(c=>
      +c.dataset.id===2&&c.tile&&c.tile===results.get(2)));
    await page.tap('#undo');
    assert.equal(await page.evaluate(()=>current().p.cull),'CW');
    console.log('Canvas card loading, playback and typed 3D input editing passed');
    await require('./stage-ui.cjs')(page,assert);
    assert.deepEqual(errors,[]);
    console.log('Offline gallery, original graphs, preview editing and catalog passed');
  }finally{await browser.close();}
})();
