const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');


(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:360,height:760},isMobile:true,hasTouch:true});
  const cdp=await page.context().newCDPSession(page);
  const errors=[];
  page.setDefaultTimeout(5000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e);});
  const val=()=>page.evaluate(()=>get(3).p.x);
  async function drag(target,dx,dy,pen=false){
    const r=await page.locator(target).boundingBox();
    const x=r.x+r.width/2,y=r.y+r.height/2;
    if(!pen){
      await page.mouse.move(x,y);await page.mouse.down();
      await page.mouse.move(x+dx,y+dy,{steps:5});await page.mouse.up();
    }else{
      for(const type of ['mousePressed','mouseMoved','mouseReleased']){
        const up=type==='mouseReleased',down=type==='mousePressed';
        await cdp.send('Input.dispatchMouseEvent',{type,x:down?x:x+dx,y:down?y:y+dy,
          pointerType:'pen',button:'left',buttons:up?0:1,force:up?0:.75,clickCount:1});
      }
    }
  }
  async function fingers(count){
    const touchPoints=Array.from({length:count},(_,i)=>({id:i+1,x:40+55*i,y:140}));
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  try{
    await page.goto('http://127.0.0.1:8765/index.html');
    await page.waitForSelector('#preview[data-renderer=worker][aria-busy=false]');
    await page.waitForSelector('.pivot');
    await page.screenshot({path:'narrow.png'});
    await page.tap('#grid');assert.ok(await page.isVisible('#pixelGrid'));
    await page.tap('#zoomIn');assert.equal(await page.evaluate(()=>zoom),2);
    await page.tap('#fit');assert.equal(await page.evaluate(()=>zoom),1);
    await page.tap('#grid');
    await drag('.pivot',-40,0);
    assert.ok(await val()<60);
    await fingers(2);await page.waitForFunction(()=>get(3).p.x===64);
    await fingers(3);await page.waitForFunction(()=>get(3).p.x<60);
    await page.tap('#undo');
    await page.tap('#options');
    await page.getByLabel('Draw and move handles with pen only').check();
    await page.getByLabel('Left-handed controls').check();
    assert.equal(await page.evaluate(()=>window.handleBack()),true);
    await drag('.pivot',-40,0);assert.equal(await val(),64);
    await drag('.pivot',-40,0,true);assert.ok(await val()<60);
    await drag('#grip',0,190);
    await page.waitForSelector('body[data-dock="0"]');
    await page.tap('#grip');
    await page.waitForSelector('body[data-dock="1"]');
    assert.equal(await page.evaluate(()=>get(3).p.radius),20,'Opening inspector changed radius');
    await drag('.radius',18,0,true);
    assert.ok(await page.evaluate(()=>get(3).p.radius>20));
    await page.tap('#undo');
    console.log('Handle, pen-only, left-handed layout, gestures and inspector passed');
    await page.tap('#graph');
    await page.screenshot({path:'board.png'});
    await page.tap('#g3 .out');await page.tap('#g4 .in0');
    assert.deepEqual(await page.evaluate(()=>get(4).inputs),[3,3]);
    await page.tap('#undo');
    await page.tap('#g4 .out');await page.tap('#g2 .in0');
    assert.equal(await page.evaluate(()=>get(2).inputs[0]),1);
    await page.tap('[aria-label="Insert between 3 and 4"]');
    await page.locator('.search').fill('invert');
    await page.tap('[aria-label="Favorite Invert"]');
    await page.getByText('Favorites',{exact:true}).tap();
    await page.getByText('Invert',{exact:true}).tap();
    assert.deepEqual(await page.evaluate(()=>[get(4).inputs,get(11).inputs,state.doc.output]),[[2,11],[3],9]);
    assert.deepEqual(await page.evaluate(()=>[numberOf(3),numberOf(11),numberOf(4)]),[3,4,5]);
    await page.tap('#add');
    await page.getByText('Recent',{exact:true}).tap();
    assert.equal(await page.locator('.pickNode').count(),1);
    await page.tap('#close');
    await drag('#g11 .graphCard',-30,-10);
    assert.ok(await page.evaluate(()=>get(11).position?.length===2));
    await page.tap('#undo');
    console.log('Graph connections, cycle rollback, insertion, search, favorites and recent passed');
    await page.tap('#project');
    await page.waitForSelector('.manage');
    await page.tap('.manage');
    await page.getByText('Recover previous as copy').tap();
    await page.waitForFunction(()=>state.doc.title.endsWith('recovered'));
    assert.equal(await page.evaluate(()=>!!get(11).position),true);
    assert.equal(await page.isDisabled('#undo'),true);
    await page.tap('#project');
    await page.waitForSelector('.gallery article:nth-child(2)');
    await page.screenshot({path:'projects.png'});
    await page.tap('.gallery article:not(.active) .openSaved');
    await page.waitForFunction(()=>state.doc.title==='Dusk ridge'&&$('saved').textContent==='Saved on device');
    assert.equal(await page.evaluate(()=>!!get(11).position),false);
    await page.reload();
    await page.waitForSelector('#nodes .selected');
    assert.deepEqual(await page.evaluate(()=>[state.doc.title,prefs.penOnly,prefs.left,favorites.has('invert')]),['Dusk ridge',true,true,true]);
    await page.tap('#time');
    await page.waitForSelector('#preview[aria-busy=false]');
    await page.screenshot({path:'timeline.png'});
    assert.deepEqual(errors,[]);
    console.log('Draft recovery and project isolation passed');
  }catch(err){
    await page.screenshot({path:'studio-error.png'});
    console.error((await page.locator('body').innerText()).slice(-600));throw err;
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
