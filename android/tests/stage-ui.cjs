module.exports=async(page,assert)=>{
  const tap=label=>page.getByRole('button',{name:label,exact:true}).tap();
  const control=name=>page.locator('#cutRoom').getByLabel(name,{exact:true});
  const field=async(name,value)=>{
    await control(name).fill(String(value));
    await control(name).blur();
  };
  const saved=()=>page.waitForFunction(()=>document.querySelector('.cutName small')?.textContent.includes('Saved'));
  const stored=()=>page.evaluate(async()=>JSON.parse((await Vault.read(await Vault.currentStage())).data));
  try{
    await page.tap('#project');await page.tap('#openFX');
    await page.waitForFunction(()=>document.querySelectorAll('.fxCard').length===244,null,{timeout:25000});
    await page.waitForTimeout(900);await page.screenshot({path:'pixelfx-gallery.png'});
    await page.getByLabel('Search PixelFX').fill('fireball throw');
    await page.locator('[data-id="moves/fireball-throw"]').tap();
    await saved();
    await tap('Pause stage');await tap('Rig');await tap('Skeleton');
    await field('Lean value',5);await saved();
    assert.equal((await stored()).tracks[0].edits[0].lean,5);
    await page.screenshot({path:'pixelfx-rig.png'});
    await tap('Undo stage change');await saved();
    assert.deepEqual((await stored()).tracks[0].edits,{});
    await tap('Redo stage change');await saved();
    await tap('Return to assets');await page.waitForSelector('#openFX');
    await page.locator('#shelf .cutLaunch').first().tap();
    await page.locator('.cutAdd button').filter({hasText:'Graph'}).tap();
    await tap('Orbit · Example');
    await tap('Layers');
    await page.locator('.cutAdd button').filter({hasText:'Graph'}).tap();
    await page.locator('.cutPlace').selectOption({index:1});
    await tap('Dusk ridge · Example');await tap('Layers');await tap('Caption');
    await field('Caption text','First light');await saved();
    const d=await stored();assert.equal(d.tracks[1].start,d.tracks[0].length);
    assert.equal(d.tracks[2].text,'First light');
    await tap('Timing');await control('Motion').selectOption('Still');await saved();
    await tap('Transform');await field('Offset Y value',48);await saved();
    await tap('Layers');await page.screenshot({path:'slideshow.png'});
    const output=()=>page.locator('.cutPreview canvas').evaluate(c=>c.toDataURL());
    const normal=await output();await tap('Show captions');await saved();assert.notEqual(await output(),normal);
    await tap('Show captions');await saved();assert.equal(await output(),normal);
    await page.reload();await saved();
    assert.equal((await stored()).tracks.length,3);
    await tap('Export stage');
    const download=async label=>{
      const [file]=await Promise.all([page.waitForEvent('download',{timeout:30000}),tap(label)]);
      return require('node:fs').readFileSync(await file.path());
    };
    assert.match((await download('WebVTT captions')).toString(),/First light/);
    await tap('Export stage');assert.equal((await download('Animated GIF')).subarray(0,3).toString(),'GIF');
    await tap('Export stage');const file=await download('Save editable project (.pcm.json)');
    await tap('Return to assets');await page.waitForSelector('#openFX');
    await page.locator('#jsonFile').setInputFiles({name:'show.pcm.json',mimeType:'application/json',buffer:file});
    await saved();assert.deepEqual(await stored(),JSON.parse(file));
    console.log('PixelFX gallery, pose edit, undo, slideshow sequence, captions, reload, GIF, VTT and editable round trip passed');
  }catch(e){await page.screenshot({path:'stage-error.png'});throw e;}
};
