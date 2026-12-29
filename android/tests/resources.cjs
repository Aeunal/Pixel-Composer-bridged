const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:390,height:825},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e);});
  page.setDefaultTimeout(30000);
  try{
    // Give layout time to run before the last deferred script arrives.
    await page.route('**/studio.js',async route=>{
      await new Promise(resolve=>setTimeout(resolve,350));
      await route.continue();
    });
    await page.goto('http://127.0.0.1:8765/index.html');
    assert.deepEqual(errors,[]);
    await page.waitForSelector('#preview[data-renderer=worker][aria-busy=false]');
    const before=await page.evaluate(()=>JSON.stringify(state.doc));
    await page.tap('#projectSettings');await page.getByText('Render statistics',{exact:true}).tap();
    await page.getByText('Profile this device').tap();
    await page.waitForSelector('#profileResults');
    console.log('Device profile',await page.locator('#profileResults').innerText());
    await page.screenshot({path:'profile.png'});
    await page.tap('#close');
    assert.equal(await page.evaluate(()=>JSON.stringify(state.doc)),before);
    const counts=await page.evaluate(async()=>{
      const db=await new Promise(resolve=>{indexedDB.open('PixelComposer').onsuccess=e=>resolve(e.target.result);});
      function count(){
        return new Promise(resolve=>{db.transaction('assets').objectStore('assets').count().onsuccess=e=>resolve(e.target.result);});
      }
      const images=[],d=Engine.blank(512,512);
      for(let i=1;i<=3;i++){
        const n=Engine.node(i,'image');
        n.rgba=new Uint8ClampedArray(512*512*4).fill(i*10);images.push(n);
      }
      d.nodes=images;
      const save=()=>Vault.save('fixture',d,{name:'Images',dimensions:'512 × 512',nodes:3});
      const values=[await count()];
      await save();values.push(await count());
      d.title='Renamed';await save();values.push(await count());
      d.nodes[0].rgba=new Uint8ClampedArray(512*512*4).fill(99);await save();
      values.push(await count());
      const row=await Vault.read('fixture');
      const a=await Vault.unpack('fixture',row),b=await Vault.unpack('fixture',row,true);
      values.push(a.nodes[0].rgba[0],b.nodes[0].rgba[0],row.data.length<1000);
      d.title='Edited';await save();values.push(await count());
      await Vault.remove('fixture');values.push(await count());
      db.close();
      await loadProject(a);
      return values;
    });
    assert.deepEqual(counts,[0,3,3,4,99,10,true,3,0]);
    await page.waitForFunction(()=>!runner.active&&$('saved').textContent==='Saved on device');
    await page.reload();
    await page.waitForSelector('#preview[data-renderer=worker][aria-busy=false]');
    assert.deepEqual(await page.evaluate(()=>state.doc.nodes.map(n=>n.rgba[0])),[99,20,30]);
    const [file]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>save('json'))]);
    const json=await fs.readFile(await file.path());
    const d=JSON.parse(json);
    assert.equal(d.nodes.length,3);assert.ok(json.length>4000000);
    assert.equal(Buffer.from(d.nodes[0].rgba,'base64').length,512*512*4);
    const oldId=await page.evaluate(()=>projectId);
    await page.setInputFiles('#jsonFile',{name:'images.pcm.json',mimeType:'application/json',buffer:json});
    await page.waitForFunction(id=>id!==projectId&&document.querySelector('#saved').textContent==='Saved on device'&&state.doc.nodes.length===3,oldId);
    assert.deepEqual(errors,[]);
    console.log('Binary assets, retained revision, cleanup, portable image project and profiling passed');
  }catch(err){
    await page.screenshot({path:'resource-error.png'});throw err;
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
