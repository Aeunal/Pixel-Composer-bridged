'use strict';
module.exports=async(page,assert)=>{
  await page.tap('#sessions');await page.getByText('New session',{exact:true}).tap();
  await page.tap('#chatSettings');
  await page.getByLabel('Share draft frames',{exact:true}).check();
  await page.getByLabel('Preview',{exact:true}).uncheck();await page.tap('#close');
  await page.evaluate(()=>{
    window.calls=[];
    const finish=summary=>['finish_step',{success:true,no_op:true,summary}];
    const actions=[['propose_plan',{steps:['Study timing','Decide whether to change it']}],
      ['check_loop',{node_id:3}],['compare_frames',{node_a:1,node_b:3,frame:0}],
      ['compare_preview',{frames:[0,2,4,6,12,23],node_id:3}],
      ['compare_preview',{frames:[0,1,2,3,4]}],finish('Checked the motion and compared two layers.'),
      finish('The timing already fits the brief.')];
    AndroidAI.send=(id,body)=>{
      calls.push(JSON.parse(body));
      const [name,args]=actions.shift()||['finish_step',{success:false,summary:'Unexpected call'}];
      const message={tool_calls:[{id:'c'+id,type:'function',function:{name,arguments:JSON.stringify(args)}}]};
      setTimeout(()=>chatReply(id,btoa(JSON.stringify({choices:[{message}]}))),20);
    };
  });
  const before=await page.evaluate(()=>JSON.stringify(state.doc));
  await page.fill('.compose textarea','Check the loop and compare the layers.');await page.tap('.sendChat');
  await page.getByRole('button',{name:'Start',exact:true}).tap();
  await page.waitForSelector('.plan>summary .done',{timeout:20000});
  assert.equal(await page.evaluate(()=>calls.length),7);
  assert.equal(await page.evaluate(()=>JSON.parse(calls[2].messages.at(-1).content).seam.from),23);
  assert.ok(await page.evaluate(()=>JSON.parse(calls[3].messages.at(-1).content).changed_pixels>0));
  for(const i of [4,5]){
    const last=await page.evaluate(i=>calls[i].messages.at(-1).content,i);
    assert.match(last[0].text,/Grid.*columns/);
    assert.match(last[1].image_url.url,/^data:image\/png/);
  }
  assert.equal(await page.evaluate(()=>JSON.stringify(state.doc)),before);
  if(!await page.locator('.plan').evaluate(d=>d.open))await page.tap('.plan summary');
  assert.equal(await page.locator('.stepNote').count(),2);
  await page.screenshot({path:'chat-frame-checks.png'});
  console.log('Compared layers, checked wrap, requested successive frame grids and completed two steps without edits');
};
