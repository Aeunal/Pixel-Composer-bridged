const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    const errors=[];
    const page=await browser.newPage({viewport:{width:390,height:825},isMobile:true,hasTouch:true});
    page.setDefaultTimeout(5000);
    page.on('pageerror',err=>{errors.push(err.message);console.error(err);});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../assets/index.html')).href);
    assert.equal(await page.locator('#nodes button').count(),10);
    await page.screenshot({path:'portrait.png'});
    await page.tap('#graph');
    await page.tap('#map button:first-of-type');
    await page.tap('#add');
    await page.getByText('Invert',{exact:true}).tap();
    assert.equal(await page.locator('#nodes button').count(),11);
    await page.tap('#undo');
    assert.equal(await page.locator('#nodes button').count(),10);
    await page.tap('#redo');
    await page.reload();
    assert.equal(await page.locator('#nodes button').count(),11);
    await page.setViewportSize({width:825,height:390});
    await page.screenshot({path:'landscape.png'});
    await page.tap('#export');
    const [download]=await Promise.all([page.waitForEvent('download'),page.getByText('Save PNG',{exact:true}).tap()]);
    const png=await require('node:fs/promises').readFile(await download.path());
    assert.equal(png.readUInt32BE(16),128);
    assert.equal(png.readUInt32BE(20),80);
    await page.reload();
    await page.tap('#add');
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.getByText('Image',{exact:true}).tap()]);
    await chooser.setFiles({name:'sample.png',mimeType:'image/png',buffer:png});
    await page.waitForSelector('#nodes button:nth-child(12)');
    await page.tap('#export');
    const [project]=await Promise.all([page.waitForEvent('download'),page.getByText('Save editable project (.pcm.json)').tap()]);
    await page.tap('#project');
    await page.getByText('Load Dusk ridge example').tap();
    await page.setInputFiles('#jsonFile',{name:'draft.pcm.json',mimeType:'application/json',
      buffer:await require('node:fs/promises').readFile(await project.path())});
    await page.waitForSelector('#nodes button:nth-child(12)');
    assert.deepEqual(errors,[]);
    console.log('Touch editor, undo, reload, PNG and project round trip passed');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
