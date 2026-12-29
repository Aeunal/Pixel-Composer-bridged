'use strict';
module.exports=async(page,assert)=>{
  await page.tap('#sessions');await page.getByText('New session',{exact:true}).tap();
  await page.tap('#chatSettings');await page.getByLabel('Plan before edits').check();
  await page.getByLabel('Auto-proceed while away').check();await page.tap('#close');
  await page.evaluate(()=>{
    window.turns=[];window.okAuto=false;
    const done=['finish_step',{success:true,summary:'Verified.'}];
    const palette=['ask_palette',{node_id:1,question:'Which sky feels right?',recommended:0,options:[
      {name:'First light',colors:['#16295e','#835fbe','#ffb070']},
      {name:'Blue hour',colors:['#101838','#326499','#ffe3b8']}]}];
    window.script=[
      ['propose_plan',{summary:'Set the sun position first, then choose the light.',steps:['Move sun','Choose sky colors','Adjust grain']}],
      ['edit_project',{operations:[{op:'set',id:3,key:'radius',value:18},{op:'set',id:3,key:'x',value:51}]}],done,palette,done,
      ['ask_choice',{question:'How much grain?',options:['Subtle','Strong'],recommended:0}],
      ['set_param',{id:2,key:'strength',value:30}],done,
      ['finish_step',{success:false,summary:'Unable to verify this step.'}],
      ['ask_choice',{question:'Which texture?',options:['Quiet','Coarse'],recommended:1}],done];
    AndroidAI.progress=(phase,t)=>{if(phase==='input')window.token=t;};
    AndroidAI.canChoose=t=>window.okAuto&&token===t;
    AndroidAI.send=(id,body)=>{
      turns.push(JSON.parse(body));
      if(window.pauseNext||!script.length){window.paused=id;return;}
      const [name,args]=script.shift();
      const message={tool_calls:[{id:'step'+id,type:'function',function:{name,arguments:JSON.stringify(args)}}]};
      setTimeout(()=>chatReply(id,btoa(JSON.stringify({choices:[{message}]}))),turns.length===3?900:35);
    };
  });
  const tap=label=>page.getByRole('button',{name:label,exact:true}).last().tap();
  await page.fill('.compose textarea','Create a warm sunrise and ask me about colors.');await page.tap('.sendChat');
  await page.waitForSelector('.planActions .primary');
  assert.equal(await page.evaluate(()=>turns.length),1);
  await tap('Edit plan');
  await page.fill('.planText','Position the sun\nChoose a sky palette\nSet the grain');
  await tap('Save plan');
  await page.screenshot({path:'plan-review.png'});
  await tap('Start');
  await page.waitForFunction(()=>turns.length===3);
  assert.equal(await page.isDisabled('#editProject'),true);
  assert.equal(await page.evaluate(()=>get(3).p.radius),23);
  await page.tap('.followMode');await page.tap('.rate');await page.tap('.modeChat');
  await page.screenshot({path:'plan-working.png'});
  await page.waitForSelector('.questionCard');
  assert.equal(await page.evaluate(()=>get(3).p.x),51);
  assert.equal(await page.locator('.plan .stepMark.input').count(),2);
  await page.evaluate(()=>agentAuto(token));assert.equal(await page.evaluate(()=>turns.length),4);
  await page.screenshot({path:'plan-palette.png'});
  await page.locator('.decision').nth(1).tap();await page.tap('.customColors summary');
  await page.getByLabel('Color 2',{exact:true}).tap();
  const red=page.getByLabel('Custom color Red',{exact:true});
  assert.equal(await red.inputValue(),'50');
  await page.getByLabel('Custom color hex',{exact:true}).fill('#aa22ee');
  assert.equal(await red.inputValue(),'170');
  await page.screenshot({path:'plan-colors.png'});
  await tap('Use & continue');
  await page.getByText('How much grain?').waitFor();
  assert.equal(await page.evaluate(()=>get(1).colorRamp[1]),'#aa22ee');
  await page.fill('.customOption','Set strength to 30');await tap('Send answer');
  await page.waitForSelector('.plan>summary .done');
  assert.equal(await page.evaluate(()=>get(2).p.strength),30);
  assert.equal(await page.evaluate(()=>turns.length),8);
  assert.match(await page.evaluate(()=>JSON.stringify(turns[6].messages)),/Set strength to 30/);
  await tap('Revisit decision');await tap('Restore here');
  await page.waitForSelector('.customOption');
  assert.equal(await page.evaluate(()=>get(2).p.strength),60);
  await tap('Use & continue');await page.waitForSelector('.plan .failed');
  assert.equal(await page.evaluate(()=>turns.length),9);
  await page.evaluate(()=>window.pauseNext=true);await tap('Solve');
  await page.waitForFunction(()=>window.paused);assert.match(await page.evaluate(()=>turns.at(-1).messages[0].content),/Unable to verify this step/);await page.tap('.sendChat');await page.waitForSelector('.plan .paused');
  await page.evaluate(()=>window.pauseNext=false);await tap('Continue');
  await page.waitForSelector('.questionCard');
  await page.evaluate(()=>{window.okAuto=true;agentAuto(token);});
  await page.waitForSelector('.plan>summary .done');
  assert.ok(await page.getByText(/Auto-selected · Coarse/).count());
  await page.reload();await page.waitForSelector('.plan>summary .done');
  if(!await page.locator('.plan').evaluate(d=>d.open))await page.tap('.plan summary');
  await page.locator('.planRow .restore').first().tap();await tap('Restore here');
  await page.waitForFunction(()=>get(3).p.radius===23&&!get(1).colorRamp);
  console.log('Plan approval, preview lock, palette, RGB sync, checkpoints, retry, interruption, gated auto-choice and reload passed');
};
