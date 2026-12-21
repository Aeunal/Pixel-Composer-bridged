const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:8765/index.html');
    await page.waitForSelector('#preview[data-renderer=worker][aria-busy=false]');
    const result=await page.evaluate(()=>{
      const runner=new Execution(),diff={},checks={};
      for(const type of TextureGraph.ops){
        const d=Engine.blank(37,29);
        d.nodes=[Engine.node(1,'noise',[],{mode:'RGB'}),Engine.node(2,'ridge'),Engine.node(3,type,Registry.types[type].inputs.map((_,i)=>i+1))];
        d.output=3;
        let actual;
        runner.visit(d,0,[3],Resources.profile,(id,v,read)=>{actual=read();});
        const expected=Engine.render(d).get(3);
        diff[type]=actual.reduce((max,v,i)=>Math.max(max,Math.abs(v-expected[i])),0);
      }
      const d=Engine.blank(31,21);
      for(let id=2;id<=20;id++)d.nodes.push(Engine.node(id,'invert',[id-1]));
      d.output=20;
      const before=runner.metrics.reads;
      const budget={...Resources.profile,cache:31*21*4*3};
      runner.visit(d,0,[20],budget,(id,v,read)=>{checks.length=read().length;});
      checks.reads=runner.metrics.reads-before;
      checks.cached=runner.cached;checks.limit=budget.cache;
      return {diff,checks,metrics:runner.metrics,worker:window.document.querySelector('#preview').dataset.renderer};
    });
    console.log('GPU results',JSON.stringify(result));
    assert.equal(result.metrics.fallback,undefined);
    assert.ok(result.metrics.gpu>=45);
    assert.equal(result.checks.reads,1);
    assert.ok(result.checks.cached<=result.checks.limit&&result.metrics.textureReuses>0);
    for(const [type,error] of Object.entries(result.diff))assert.ok(error<=1,type+' error '+error);
    console.log('WebGL pixel comparison and texture reuse passed');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
