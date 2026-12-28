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
    const ready=()=>page.waitForFunction(()=>!!document.querySelector('.chatArt canvas')?.tile&&!runner.active);
    await ready();
    assert.deepEqual(await page.locator('#tabs button').evaluateAll(buttons=>buttons.map(b=>b.id)),
      ['graph','canvasTab','assistant','time','projectSettings']);
    assert.deepEqual(await page.evaluate(()=>[$('chatRoom').offsetTop,$('chatRoom').offsetHeight,document.querySelector('header').offsetHeight]),[54,706,54]);
    assert.equal(await page.isVisible('#add'),false);
    assert.equal(await page.isVisible('#editProject'),true);
    await page.screenshot({path:'assistant.png'});
    const example=await page.evaluate(async()=>{const result=await Archive.browse({query:'hex hole'});return Archive.browse(result.items[0]);});
    assert.ok(example.graph.nodes.some(n=>n.type==='camera3d'));
    assert.equal(JSON.stringify(example).includes('rgba'),false);
    // Pinch around the artwork center and drag. Page and controls must remain fixed.
    const cdp=await page.context().newCDPSession(page);
    const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
    await touch('touchStart',[135,180],[225,180]);
    await touch('touchMove',[70,180],[290,180]);
    await touch('touchMove',[45,157],[265,157]);
    await touch('touchEnd');
    const view=()=>page.locator('.chatArt canvas').evaluate(e=>[e.offsetWidth,e.offsetLeft,e.offsetTop,visualViewport.scale,getComputedStyle(e).imageRendering]);
    const zoom=await view();
    assert.ok(zoom[0]>500);assert.equal(zoom[3],1);assert.equal(zoom[4],'pixelated');
    await page.tap('.playChat');
    await page.waitForFunction(()=>state.frame>=2);
    await page.tap('.playChat');
    assert.deepEqual(await view(),zoom);
    await page.screenshot({path:'chat-zoom.png'});
    await page.tap('.resetZoom');
    await page.tap('#chatSettings');
    await page.getByLabel('Preview',{exact:true}).check();
    await page.getByLabel('Allow edits').check();
    await page.getByLabel('Share draft frames').check();
    await page.screenshot({path:'chat-settings.png'});
    await page.tap('#close');
    const selectFile=async(label,file)=>{
      await page.tap('.attach');
      const [input]=await Promise.all([page.waitForEvent('filechooser'),page.getByText(label,{exact:true}).tap()]);
      await input.setFiles(file);
    };
    const png=await page.locator('.chatArt').screenshot();
    await selectFile('Choose image',{name:'sky.png',mimeType:'image/png',buffer:png});
    await page.waitForSelector('.fileChip img');
    await selectFile('Choose file',{name:'brief.txt',mimeType:'text/plain',buffer:Buffer.from('Use sunrise tones')});
    await page.waitForSelector('.fileChip:nth-child(2)');
    await page.fill('.compose textarea','Move the sun');
    await page.screenshot({path:'chat-files.png'});
    await page.tap('.sendChat');
    await page.waitForSelector('.bubble.assistant');
    assert.deepEqual(await page.evaluate(()=>[get(3).p.x,get(3).label,state.past.length,requests.length]),[42,'Sun',1,2]);
    const parts=await page.evaluate(()=>requests[0].messages.at(-1).content);
    assert.equal(parts.filter(p=>p.image_url?.url.startsWith('data:image/png')).length,2);
    assert.ok(parts.at(-1).text.includes('Use sunrise tones'));
    assert.equal(await page.locator('.fileChip').count(),0);
    await page.locator('.receipt summary').tap();
    assert.match(await page.locator('.receipt').innerText(),/64 → 42/);
    await page.screenshot({path:'chat-receipt.png'});
    await page.setViewportSize({width:360,height:370});
    await page.fill('.compose textarea','Test keyboard');
    assert.ok(await page.locator('.messages').evaluate(e=>e.clientHeight>70));
    assert.ok(await page.locator('.compose').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));
    await page.screenshot({path:'chat-compact.png'});
    await page.setViewportSize({width:760,height:360});
    await page.screenshot({path:'chat-wide.png'});
    await page.setViewportSize({width:360,height:760});
    await page.tap('#sessions');
    assert.match(await page.locator('.sessionItem').innerText(),/30 tokens/);
    await page.getByText('New session',{exact:true}).tap();
    await page.tap('#sessions');
    assert.equal(await page.locator('.sessionItem').count(),2);
    await page.screenshot({path:'sessions.png'});
    await page.tap('#close');await page.tap('#editProject');
    await page.tap('#undo');
    assert.equal(await page.evaluate(()=>get(3).p.x),64);
    await page.waitForFunction(()=>$('saved').textContent==='Saved on device');
    await page.reload();await ready();
    await page.tap('#chatSettings');
    for(const label of ['Allow edits','Preview','Share draft frames'])assert.equal(await page.getByLabel(label,{exact:true}).isChecked(),true);
    await page.getByLabel('Allow edits').uncheck();
    await page.tap('#close');
    await page.tap('.modeChat');
    await page.locator('.transport input').evaluate(e=>{e.value=21;e.dispatchEvent(new Event('input'));});
    await page.tap('.playChat');
    await page.waitForFunction(()=>state.frame===23&&!playing);
    await page.tap('#sessions');await page.locator('.sessionName').last().tap();
    await page.waitForSelector('.bubble.assistant');
    const stored=await page.evaluate(async()=>JSON.stringify(await Vault.chats(projectId)));
    assert.doesNotMatch(stored,/data:image|Use sunrise tones/);
    await page.tap('#project');await page.waitForSelector('#shelf .example');
    await page.tap('#assistant');await ready();await page.tap('#chatSettings');
    assert.equal(await page.getByLabel('Allow edits').isChecked(),false);
    await page.tap('#close');await page.tap('#sessions');
    await page.getByText('Guide',{exact:true}).tap();
    await page.getByLabel('Node reference').selectOption('particles');
    await page.getByText(/Arc \(arc\)/).waitFor();
    assert.deepEqual(errors,[]);
    console.log('Chat navigation, pinch, playback, attachments, one-step undo, saved preferences, sessions and guide passed');
  }catch(e){await page.screenshot({path:'assistant-error.png'});throw e;}
  finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
