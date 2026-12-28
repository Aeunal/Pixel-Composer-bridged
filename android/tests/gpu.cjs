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
      // Silently broken integer readback must switch to CPU before the
      // first tile is cached, including for non-selected visible layers.
      const original=TextureGraph.prototype.read;
      try{
        TextureGraph.prototype.read=t=>new Uint8ClampedArray(t.byteLength);
        const probe=new Execution(),fixture=Engine.example(),expected=Engine.render(fixture);
        const matching=[];
        probe.visit(fixture,0,[fixture.output,1,3],Resources.profile,(id,v,read)=>{
          if(read().every((x,i)=>x===expected.get(id)[i]))matching.push(id);
        });
        checks.silent=!probe.device&&matching.length===3&&probe.metrics.fallback==='GPU pixel verification failed';
      }finally{TextureGraph.prototype.read=original;}
      for(const type of TextureGraph.ops){
        const d=Engine.blank(37,29);
        d.nodes=[Engine.node(1,'noise',[],{mode:'RGB'}),Engine.node(2,'ridge'),Engine.node(3,type,Registry.types[type].inputs.map((_,i)=>i+1))];
        d.output=3;
        let actual;
        runner.visit(d,0,[3],Resources.profile,(id,v,read)=>{actual=read();});
        const expected=Engine.render(d).get(3);
        diff[type]=actual.reduce((max,v,i)=>Math.max(max,Math.abs(v-expected[i])),0);
      }
      // Exercise non-default choices with unequal alpha, including a GPU
      // output consumed by a CPU pass, then another GPU pass.
      for(const type of TextureGraph.ops){
        const spec=Registry.types[type];
        for(const [key,param] of Object.entries(spec.params)){
          for(const choice of (param.options||[]).slice(1)){
            const fixture=Engine.blank(23,17);
            fixture.nodes=[Engine.node(1,'shape'),Engine.node(2,'ridge'),
              Engine.node(3,type,spec.inputs.map((_,i)=>i+1),{[key]:choice})];
            fixture.output=3;
            let actual;
            runner.visit(fixture,0,[3],Resources.profile,(_,v,read)=>{actual=read();});
            const expected=Engine.render(fixture).get(3);
            diff[type+'/'+choice]=actual.reduce((max,v,i)=>Math.max(max,Math.abs(v-expected[i])),0);
          }
        }
      }
      const mixed=Engine.blank(23,17);
      mixed.nodes=[Engine.node(1,'shape'),Engine.node(2,'blur',[1]),Engine.node(3,'invert',[2])];
      mixed.output=3;
      const expected=Engine.render(mixed).get(3);
      runner.visit(mixed,0,[3],Resources.profile,(_,v,read)=>{checks.mixed=read().every((n,i)=>n===expected[i]);});
      const d=Engine.blank(31,21);
      for(let id=2;id<=20;id++)d.nodes.push(Engine.node(id,'invert',[id-1]));
      d.output=20;
      const before=runner.metrics.reads;
      const budget={...Resources.profile,cache:31*21*4*3};
      runner.visit(d,0,[20],budget,(id,v,read)=>{checks.length=read().length;});
      checks.reads=runner.metrics.reads-before;
      checks.cached=runner.cached;checks.limit=budget.cache;
      const metrics={...runner.metrics};
      runner.device.gl.getExtension('WEBGL_lose_context').loseContext();
      mixed.nodes[0].p.x=20;
      const cpu=Engine.render(mixed).get(3);
      runner.visit(mixed,0,[3],Resources.profile,(_,v,read)=>{checks.restored=!runner.device&&read().every((n,i)=>n===cpu[i]);});
      return {diff,checks,metrics,worker:window.document.querySelector('#preview').dataset.renderer};
    });
    console.log('GPU results',JSON.stringify(result));
    assert.equal(result.metrics.fallback,undefined);
    assert.ok(result.metrics.gpu>=45);
    assert.equal(result.checks.reads,1);
    assert.equal(result.checks.mixed,true);
    assert.equal(result.checks.silent,true);
    assert.equal(result.checks.restored,true);
    assert.ok(result.checks.cached<=result.checks.limit&&result.metrics.textureReuses>0);
    for(const [type,error] of Object.entries(result.diff))assert.ok(error<=1,type+' error '+error);
    console.log('WebGL pixel comparison and texture reuse passed');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
