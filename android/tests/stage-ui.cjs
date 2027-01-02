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
    await page.tap('#projectSettings');await tap('Attachment points');await tap('Add point');
    await page.locator('#sheet input[type=number]').first().fill('93');await tap('Save point');
    assert.equal(await page.evaluate(()=>state.doc.points[0].x),93);
    await page.tap('#close');await page.tap('#undo');
    assert.equal(await page.evaluate(()=>state.doc.points),undefined);
    await page.tap('#project');await page.tap('#openFX');
    await page.waitForFunction(()=>document.querySelectorAll('.fxCard').length===244,null,{timeout:25000});
    await page.waitForTimeout(900);await page.screenshot({path:'pixelfx-gallery.png'});
    const category=page.getByLabel('Effect category',{exact:true});
    const graphCount=await page.evaluate(()=>Object.keys(FxReview.verified).length);
    await category.selectOption('verified');assert.equal(await page.locator('.fxCard').count(),graphCount);
    await category.selectOption('reference');assert.equal(await page.locator('.fxCard').count(),244-graphCount);
    await category.selectOption({index:0});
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
    await tap('Return to assets');
    await page.evaluate(async()=>{
      await Stage.ready();
      const show=Stage.show();show.fps=30;
      const actor=Stage.effect('moves/fireball-throw'),laser=Stage.effect('projectiles/laser-bolt');
      laser.length=actor.length;show.tracks.push(actor,laser);
      await Cut.open(show);
    });
    await saved();await page.locator('.cutClip').first().tap();await tap('Transform');
    await control('Pivot').selectOption('Origin');await saved();
    await control('Follow layer').selectOption({index:1});await saved();
    await control('Follow point').selectOption('Near hand');await saved();
    await field('Rotation ° value',-35);await saved();
    const attached=(await stored()).tracks[1];
    assert.deepEqual([attached.pivot,attached.parent,attached.socket,attached.rotation],['Origin',0,'Near hand',-35]);
    await tap('Show pivot');await page.screenshot({path:'attachment.png'});await tap('Hide pivot');
    const start=await output();
    await control('Stage frame').fill('7');assert.equal(await control('Stage frame').inputValue(),'7');assert.notEqual(await output(),start);
    await control('Stage frame').fill('0');assert.equal(await output(),start);
    await tap('Layers');await tap('Lower');await saved();assert.equal((await stored()).tracks[0].parent,1);
    await tap('Undo stage change');await saved();assert.equal((await stored()).tracks[1].parent,0);
    await page.reload();await saved();assert.equal(await output(),start);
    console.log('Named points, animated hand attachment, transform, seek, layer order and restore passed');
    await page.evaluate(async()=>{
      const show=Object.assign(Stage.show(),{width:160,height:80,fps:30});
      show.tracks.push(Stage.graph(show,Particle.example(Engine),0));
      await Cut.open(show);
    });
    await saved();await tap('Graph inputs');
    const original=await output();
    await field('Beam length',66);await saved();
    assert.deepEqual(JSON.parse((await stored()).tracks[0].graph).variables.beamLength,[66]);
    assert.notEqual(await output(),original);
    await control('Graph node').selectOption('20');
    await field('Light % value',70);await saved();
    await page.screenshot({path:'clip-particles.png'});
    await tap('Undo stage change');await saved();
    assert.equal(JSON.parse((await stored()).tracks[0].graph).nodes.find(n=>n.id===20).p.intensity,30);
    await page.reload();await saved();
    assert.deepEqual(JSON.parse((await stored()).tracks[0].graph).variables.beamLength,[66]);
    console.log('Independent clip controls, undo and reload passed');
    await tap('Path');await tap('2×');
    const box=await page.locator('.cutPreview').boundingBox();
    const x=box.x+box.width/2,y=box.y+box.height/2;
    await tap('Record path');
    await page.mouse.move(x-100,y+35);await page.mouse.down();
    await page.mouse.move(x,y-40,{steps:5});await page.mouse.move(x+100,y,{steps:5});
    await page.mouse.up();await saved();
    const path=(await stored()).tracks[0].path;
    assert.ok(path.samples.length>=3);
    assert.ok(path.samples[0][1]>50&&path.samples.at(-1)[1]<110);
    await tap('Undo stage change');await saved();assert.equal((await stored()).tracks[0].path,undefined);
    await tap('Redo stage change');await saved();
    await tap('Redraw');
    await page.locator('.cutPreview canvas').evaluate(el=>el.addEventListener('pointerdown',e=>el.dataset.takeId=e.pointerId,{once:true}));
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+20,y+20);
    await page.locator('.cutPreview canvas').evaluate(el=>el.dispatchEvent(new PointerEvent('pointercancel',{pointerId:+el.dataset.takeId})));
    await page.mouse.up();await saved();
    assert.deepEqual((await stored()).tracks[0].path.samples,path.samples);
    await tap('Fit');
    await control('Path timing').selectOption('Even speed');await saved();
    await control('World trail').selectOption('On');await saved();
    await field('Radius px value',4);await saved();
    await control('World particles').check();await saved();
    await control('Stage frame').fill('10');
    const stats=await page.locator('.pathStats').innerText();assert.match(stats,/px\/s/);
    await page.locator('.cutFields').evaluate(p=>p.scrollTop=0);
    await page.screenshot({path:'path-recording.png'});
    await page.locator('#cutRoom').getByRole('button',{name:'Guide',exact:true}).tap();
    const withTrail=await output();
    await tap('Layers');assert.equal(await output(),withTrail);
    const edited=await stored();assert.equal(edited.tracks[0].world,true);
    assert.equal(edited.tracks[0].trail.size,4);
    await page.reload();await saved();
    await control('Stage frame').fill('10');assert.equal(await output(),withTrail);
    await tap('Export stage');
    const take=JSON.parse(await download('Save editable project (.pcm.json)'));
    assert.deepEqual(take.tracks[0].path.samples,path.samples);
    await tap('Return to assets');await page.tap('#openFXTemplates');
    await page.getByLabel('Search PixelFX').fill('fireball throw');
    await page.locator('[data-id="moves/fireball-throw"]').tap();await saved();
    assert.equal((await stored()).tracks.length,8);
    await page.locator('.cutClip').filter({hasText:'2 · Fireball'}).tap();
    await page.screenshot({path:'depth-layers.png'});
    await tap('Flight');await tap('Set up flight');await saved();
    assert.equal(await control('Target point').inputValue(),'Bullseye');
    await field('Arc height px value',24);await saved();
    await control('Stage frame').fill('48');
    await page.screenshot({path:'flight-anchors.png'});
    const response=control('Path response');
    assert.equal(await response.inputValue(),'Bend trail');
    const curved=await output();
    await response.selectOption('Fixed');await saved();assert.notEqual(await output(),curved);
    await response.selectOption('Face travel');await saved();assert.notEqual(await output(),curved);
    await response.selectOption('Bend trail');await saved();assert.equal(await output(),curved);
    await tap('Path');await tap('Draw flight');
    const area=await page.locator('.cutPreview canvas').boundingBox();
    const cx=area.x+area.width/2,cy=area.y+area.height/2;
    await page.mouse.move(cx-70,cy+30);await page.mouse.down();
    await page.mouse.move(cx,cy-30,{steps:7});await page.mouse.move(cx+65,cy+24,{steps:7});
    await page.mouse.up();await saved();
    const drawn=(await stored()).tracks.find(c=>c.cue===1);
    assert.equal(drawn.flight,undefined);assert.ok(drawn.path.samples.length>3);
    assert.equal(drawn.flow.mode,'Bend trail');
    await field('Tail memory ms value',320);await saved();
    await page.screenshot({path:'curved-trail.png'});
    await tap('Undo stage change');await saved();await tap('Undo stage change');await saved();
    await tap('Flight');assert.equal(await output(),curved);
    console.log('Flight orientation, curved shot, freehand replacement and undo passed');
    await tap('Depth');await tap('Add depth key');await saved();
    await field('Z offset value',-15);await saved();
    const guided=await stored(),ball=guided.tracks.find(c=>c.cue===1);
    assert.equal(ball.flight.arc,24);assert.equal(ball.zKeys[0].z,-15);
    await tap('Undo stage change');await saved();
    assert.equal((await stored()).tracks.find(c=>c.cue===1).zKeys[0].z,20);
    await tap('Layers');await page.locator('.cutAdd button').filter({hasText:'PixelFX'}).tap();
    await page.getByLabel('Search PixelFX').fill('fireball throw');
    await page.locator('[data-id="moves/fireball-throw"]').tap();await saved();
    const added=(await stored()).tracks.slice(8);
    assert.equal(added.length,4);
    assert.ok(added.every(c=>!c.actor&&!c.target&&c.backdrop==='none'));
    await tap('Undo stage change');await saved();await page.reload();await saved();
    assert.equal((await stored()).tracks.length,8);
    for(const id of await page.evaluate(()=>Object.keys(FxReview.verified))){
      const key=await page.evaluate(id=>FxReview.verified[id].inputs.seed,id);
      await tap('Return to assets');await page.tap(id==='holy/halo'?'#openFX':'#openFXTemplates');
      await page.getByLabel('Search PixelFX').fill(id.split('/')[1].replace('-',' '));
      await page.locator('[data-id="'+id+'"]').tap();await saved();
      if(id==='holy/halo'){
        assert.equal((await stored()).tracks[0].actor,true);
        await tap('Effect');await tap('Open effect only');await saved();
      }
      const target=(await stored()).tracks.at(-1);
      await page.locator('.cutClip').filter({hasText:target.name}).tap();
      const beforeGraph=await stored();
      assert.equal(beforeGraph.tracks.at(-1).kind,'graph');
      if(id==='impacts/hit-spark'){
        await tap('Graph inputs');
        assert.equal(await control('Hit aim').getAttribute('step'),'0.01');
        await field('Hit aim value',.73);await saved();
        const aimed=await stored();
        assert.deepEqual(JSON.parse(aimed.tracks.at(-1).graph).variables.hitAim,[.73]);
        assert.deepEqual(aimed.tracks.slice(0,-1),beforeGraph.tracks.slice(0,-1));
        await tap('Undo stage change');await saved();assert.deepEqual(await stored(),beforeGraph);
      }
      if(id==='water/drip'){
        await tap('Graph inputs');
        assert.equal(await control('Drop height').getAttribute('max'),'109');
        await control('Show stone').uncheck();await saved();
        const hidden=await stored();
        assert.deepEqual(JSON.parse(hidden.tracks.at(-1).graph).variables.showStone,[0]);
        assert.deepEqual(hidden.tracks.slice(0,-1),beforeGraph.tracks.slice(0,-1));
        await tap('Undo stage change');await saved();assert.deepEqual(await stored(),beforeGraph);
      }
      if(id==='projectiles/plasma-shot'){
        await tap('Graph inputs');
        assert.equal(await control('Plasma radius').getAttribute('min'),'3');
        await field('Plasma speed value',319);await saved();
        const tuned=await stored();
        assert.deepEqual(JSON.parse(tuned.tracks.at(-1).graph).variables.plasmaSpeed,[319]);
        await tap('Undo stage change');await saved();assert.deepEqual(await stored(),beforeGraph);
      }
      if(id.startsWith('projectiles/muzzle-')){
        await tap('Graph inputs');
        assert.equal(await control('Muzzle height').getAttribute('max'),'46');
        await field('Muzzle height value',32);await saved();
        const moved=await stored();
        assert.deepEqual(JSON.parse(moved.tracks.at(-1).graph).variables.muzzleHeight,[32]);
        for(const label of ['Palette 1',id.endsWith('shotgun')?'Shell 1':'Brass 1','Smoke 1'])
          assert.equal(await control(label).getAttribute('type'),'color');
        await tap('Undo stage change');await saved();assert.deepEqual(await stored(),beforeGraph);
      }
      if(id==='projectiles/bullet-tracer'){
        await tap('Graph inputs');
        assert.equal(await control('Trace speed').getAttribute('max'),'910');
        await field('Trace speed value',730);await saved();
        const speed=await stored();
        assert.deepEqual(JSON.parse(speed.tracks.at(-1).graph).variables.traceSpeed,[730]);
        await control('Smoke 1').evaluate(el=>{
          el.value='#552233';
          el.dispatchEvent(new Event('input',{bubbles:true}));
          el.dispatchEvent(new Event('change',{bubbles:true}));
        });
        await saved();
        const tinted=await stored();
        const graph=JSON.parse(tinted.tracks.at(-1).graph);
        assert.equal(graph.nodes.find(n=>n.type==='particle_volume').p.c0,'#552233');
        assert.deepEqual(tinted.tracks.slice(0,-1),beforeGraph.tracks.slice(0,-1));
        await tap('Undo stage change');await saved();assert.deepEqual(await stored(),speed);
        await tap('Undo stage change');await saved();assert.deepEqual(await stored(),beforeGraph);
      }
      await tap('Open original');await saved();
      assert.equal((await stored()).kind,'rig');
      await tap('Back to slideshow');await saved();
      assert.deepEqual(await stored(),beforeGraph);
      await page.screenshot({path:'layer-source.png'});
      await tap('Open graph');await page.waitForSelector('.sourceActions');
      assert.equal(await page.evaluate(()=>space),'graph');
      if(id==='water/ripples'){
        await page.evaluate(()=>choose(state.doc.nodes.find(n=>n.type==='particle_plot').id));
        const original=await page.evaluate(()=>current().field);
        await tap('Edit plot formula');
        const formula=original.replace('dy = s*ra','dy = .8*s*ra');
        assert.notEqual(formula,original);
        await page.getByLabel('Field formula',{exact:true}).fill(formula);
        await tap('Apply field');
        assert.equal(await page.evaluate(()=>current().field),formula);
        await page.tap('#undo');
        assert.equal(await page.evaluate(()=>current().field),original);
      }
      if(id==='pickups/crystal-shard'){
        for(const [type,label,input,value] of [['cut_hull','Edit cutting planes','Offset','2.5'],['path_light','Edit path segments','End Y','-3.5']]){
          await page.evaluate(type=>choose(state.doc.nodes.find(n=>n.type===type).id),type);
          const original=await page.evaluate(()=>current().field);
          await tap(label);
          await page.locator('#sheet').getByLabel(input,{exact:true}).fill(value);
          await tap('Apply geometry');
          assert.notEqual(await page.evaluate(()=>current().field),original);
          await page.tap('#undo');
          assert.equal(await page.evaluate(()=>current().field),original);
        }
      }
      if(id==='projectiles/arrow'){
        await page.evaluate(()=>choose(state.doc.nodes.find(n=>n.type==='pixel_stamp').id));
        const stamp=()=>page.evaluate(()=>current().field);
        const original=await stamp();
        await tap('Edit pixel stamp');
        await page.locator('.stampCanvas').tap({position:{x:5,y:5}});
        await tap('Apply stamp');
        assert.equal(await stamp(),'0'+original.slice(1));
        await page.tap('#undo');
        assert.equal(await stamp(),original);
      }
      await page.evaluate(key=>edit(()=>{state.doc.variables[key]=[22];}),key);
      await page.screenshot({path:'graph-source.png'});
      await tap('Apply to layer');await saved();
      const changed=await stored();
      assert.equal(JSON.parse(changed.tracks.at(-1).graph).variables[key][0],22);
      assert.deepEqual(changed.tracks.slice(0,-1),beforeGraph.tracks.slice(0,-1));
      await tap('Undo stage change');await saved();
      assert.deepEqual(await stored(),beforeGraph);
      await tap('Open graph');await page.waitForSelector('.sourceActions');
      await page.evaluate(key=>edit(()=>{state.doc.variables[key]=[23];}),key);
      await tap('Back to slideshow');await saved();
      assert.deepEqual(await stored(),beforeGraph);
    }
    for(const [move,child,key,prefix] of [
      ['moves/arrow-shot','impacts/hit-spark','strikeHeight'],
      ['moves/pistol-shots','projectiles/muzzle-pistol','muzzleHeight','4 ·']
    ]){
      await tap('Return to assets');await page.tap('#openFXTemplates');
      await page.getByLabel('Search PixelFX').fill(move.split('/')[1].replace('-',' '));
      await page.locator('[data-id="'+move+'"]').tap();await saved();
      const shot=await stored(),index=shot.tracks.findIndex(c=>c.fxSource===child&&(!prefix||c.name.startsWith(prefix)));
      assert.ok(index>=0);
      await page.locator('.cutClip').filter({hasText:shot.tracks[index].name}).tap();
      for(const [action,source] of [['Open original',move],['Cue source',child]]){
        await tap(action);await saved();
        assert.equal((await stored()).tracks[0].id,source);
        await tap('Back to slideshow');await saved();
        assert.deepEqual(await stored(),shot);
      }
      await tap('Open graph');await page.waitForSelector('.sourceActions');
      await page.evaluate(key=>edit(()=>{state.doc.variables[key]=[14];}),key);
      await tap('Apply to layer');await saved();
      const revised=await stored(),changed=JSON.parse(revised.tracks[index].graph);
      assert.deepEqual(changed.variables[key],[14]);
      assert.deepEqual(changed.variables.cueTicks,JSON.parse(shot.tracks[index].graph).variables.cueTicks);
      assert.deepEqual(revised.tracks.filter((c,i)=>i!==index),shot.tracks.filter((c,i)=>i!==index));
      await tap('Undo stage change');await saved();assert.deepEqual(await stored(),shot);
    }
    console.log('Graph source, original player, apply, return and undo passed');
    console.log('Depth, cue shot, template import and effect-only insert passed');
    console.log('Zoomed path recording, undo/redo, world trail, guide isolation, seek, reload and editable export passed');
    console.log('PixelFX gallery, pose edit, undo, slideshow sequence, captions, reload, GIF, VTT and editable round trip passed');
  }catch(e){await page.screenshot({path:'stage-error.png'});throw e;}
};
