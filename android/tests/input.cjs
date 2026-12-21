const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:360,height:760},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e);});
  page.setDefaultTimeout(7000);
  try{
    await page.goto('http://127.0.0.1:8765/index.html');
    await page.waitForSelector('#preview[aria-busy=false]');
    await page.evaluate(()=>{addNode('sphere',{});});
    await page.locator('.range output').first().tap();
    await page.locator('.sign').tap();
    await page.locator('#sheet input[aria-label=Angle]').fill('92');
    await page.getByText('Apply value').tap();
    assert.equal(await page.evaluate(()=>current().p.angle),-92);
    assert.equal(await page.locator('#handles button').count(),3);
    await page.tap('#time');
    await page.waitForSelector('#track input[aria-label="Key value"]');
    assert.equal(await page.locator('#nodes button').count(),0);
    await page.fill('#track input[aria-label="Key value"]','60');await page.tap('#track .sign');
    await page.getByText('Set key',{exact:true}).tap();
    assert.equal(await page.evaluate(()=>current().keys[0].value),-60);
    await page.tap('#canvasTab');
    await page.mouse.move(1,1);
    await page.evaluate(()=>{const r=$('grid').getBoundingClientRect();penPacket('hover',innerWidth,[r.x+15,r.y+15,0],false);});
    assert.equal(await page.locator('.penTip').innerText(),'Pixel grid');
    await page.evaluate(()=>penPacket('leave',innerWidth,[0,0,0],false));
    await page.tap('#add');await page.getByText('Draw pixels',{exact:true}).tap();
    await page.waitForSelector('#brush');
    const ink=await page.evaluate(()=>{
      const c=$('brush'),r=c.getBoundingClientRect(),ctx=c.getContext('2d');
      const run=(action,x,pressure)=>penPacket(action,innerWidth,[r.x+r.width*x,r.y+r.height/2,pressure],false);
      run('hover',.25,0);
      const hover=!document.querySelector('.penCursor').hidden;
      for(const x of [.25,.75]){run('down',x,x===.25?.1:1);run('up',x,0);}
      const count=x=>Array.from(ctx.getImageData(x,0,1,c.height).data).filter((v,i)=>i%4===3&&v).length;
      run('down',.5,1);run('cancel',.5,0);
      return [hover,count(32),count(96),count(64)];
    });
    assert.deepEqual(ink,[true,1,6,0]);
    await page.screenshot({path:'pen.png'});
    await page.tap('#close');
    assert.equal(await page.evaluate(()=>!!window.brushPen),false);
    // Undo is single-step by default. Opting in repeats only while held.
    await page.evaluate(()=>{
      for(let i=1;i<7;i++)edit(()=>{state.doc.title='Hold '+i;});
    });
    const undo=await page.locator('#undo').boundingBox();
    await page.mouse.move(undo.x+16,undo.y+16);
    await page.mouse.down();await page.waitForTimeout(720);await page.mouse.up();
    assert.equal(await page.evaluate(()=>state.doc.title),'Hold 5');
    await page.tap('#options');await page.getByLabel('Hold undo or redo to repeat').check();await page.tap('#close');
    await page.mouse.move(undo.x+16,undo.y+16);
    await page.mouse.down();await page.waitForFunction(()=>state.doc.title==='Hold 3');
    await page.mouse.up();
    const after=await page.evaluate(()=>state.doc.title);
    await page.waitForTimeout(380);
    assert.equal(await page.evaluate(()=>state.doc.title),after);
    assert.deepEqual(errors,[]);
    console.log('Signed editing, compact timeline, pivot handles, hover, pressure and cancelled pen strokes passed');
  }catch(e){await page.screenshot({path:'input-error.png'});throw e;}
  finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
