const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:360,height:760},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e);});
  page.setDefaultTimeout(8000);
  try{
    await page.addInitScript(()=>{
      window.requests=[];
      window.AndroidAI={
        info:()=>JSON.stringify({ready:true,label:'Qwen · test server'}),cancel(){},
        send(id,body){
          requests.push(JSON.parse(body));
          const message=requests.length===1?{tool_calls:[{id:'edit-1',type:'function',function:{name:'edit_project',
            arguments:JSON.stringify({operations:[{op:'set',id:3,params:{x:42}},{op:'rename',id:3,label:'Sun'}]})}}]}:{content:'Moved the sun.'};
          setTimeout(()=>window.chatReply(id,btoa(JSON.stringify({choices:[{message}],usage:{prompt_tokens:10,completion_tokens:5,total_tokens:15}}))),20);
        }
      };
    });
    await page.goto('http://127.0.0.1:8765/index.html');
    await page.waitForSelector('#preview[aria-busy=false]');
    await page.waitForSelector('.chatStage');
    await page.waitForSelector('.messages');
    assert.equal(await page.locator('#tabs button').nth(2).getAttribute('id'),'assistant');
    assert.deepEqual(await page.locator('#panel').evaluate(p=>[p.offsetWidth,p.offsetHeight]),[360,760]);
    await page.screenshot({path:'assistant.png'});
    assert.ok(await page.evaluate(()=>!!document.querySelector('.chatStage canvas').tile));
    const example=await page.evaluate(async()=>{const result=await Archive.browse({query:'hex hole'});return Archive.browse(result.items[0]);});
    assert.ok(example.graph.nodes.some(n=>n.type==='camera3d'));
    assert.equal(JSON.stringify(example).includes('rgba'),false);
    await page.getByLabel('Preview',{exact:true}).check();
    await page.getByLabel('Allow edits').check();
    await page.fill('textarea','Move the sun');
    await page.getByText('Send',{exact:true}).tap();
    await page.waitForSelector('.bubble.assistant');
    assert.deepEqual(await page.evaluate(()=>[get(3).p.x,get(3).label,state.past.length,requests.length,requests[0].messages.at(-1).content[1].image_url.url.startsWith('data:image/png')]),[42,'Sun',1,2,true]);
    assert.match(await page.locator('.tokens').innerText(),/30 tokens/);
    assert.equal(await page.getByLabel('Allow edits').isChecked(),true);
    assert.equal(await page.getByLabel('Preview',{exact:true}).isChecked(),false);
    await page.locator('.receipt summary').tap();
    assert.match(await page.locator('.receipt').innerText(),/64 → 42/);
    await page.screenshot({path:'chat-receipt.png'});
    await page.setViewportSize({width:360,height:370});
    await page.fill('textarea','Test keyboard');
    assert.ok(await page.locator('.messages').evaluate(e=>e.clientHeight>70));
    assert.ok(await page.locator('.compose').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));
    await page.screenshot({path:'chat-compact.png'});
    await page.setViewportSize({width:360,height:760});
    await page.tap('[aria-label="New session"]');
    assert.equal(await page.locator('.chat .row select option').count(),2);
    await page.tap('#close');await page.tap('#undo');
    assert.equal(await page.evaluate(()=>get(3).p.x),64);
    await page.waitForFunction(()=>document.querySelector('#saved').textContent==='Saved on device');
    await page.reload();await page.waitForSelector('#preview[aria-busy=false]');
    await page.waitForSelector('.chatStage');
    assert.equal(await page.getByLabel('Allow edits').isChecked(),true);
    await page.locator('.modeChat').tap();
    await page.locator('.transport input').evaluate(e=>{e.value=21;e.dispatchEvent(new Event('input'));});
    await page.locator('.playChat').tap();
    await page.waitForFunction(()=>state.frame===23&&!playing);
    await page.getByLabel('Chat session').selectOption({index:1});
    await page.waitForSelector('.bubble.assistant');
    assert.match(await page.locator('.tokens').innerText(),/30 tokens/);
    await page.getByLabel('Allow edits').uncheck();
    await page.tap('#close');await page.tap('#assistant');
    await page.waitForSelector('.chatStage');
    assert.equal(await page.getByLabel('Allow edits').isChecked(),false);
    await page.getByText('Guide',{exact:true}).tap();
    await page.getByLabel('Node reference').selectOption('particles');
    await page.getByText(/Arc \(arc\)/).waitFor();
    assert.deepEqual(errors,[]);
    console.log('Assistant vision payload, edit tools, one-step undo, saved sessions, token counts and guide passed');
  }catch(e){await page.screenshot({path:'assistant-error.png'});throw e;}
  finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
