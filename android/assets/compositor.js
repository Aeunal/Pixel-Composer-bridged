'use strict';
// The editor and export use the same pixel path. Limit live graph caches to
// the active clips and divide the device cache allowance between them.
const Compositor=(()=>{
  function canvas(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    return c.getContext('2d',{willReadFrequently:true});
  }
  function shader(ctx,c){
    if(c.shader==='None'||!c.strength)return;
    const {width:w,height:h}=ctx.canvas;
    const bytes=Effects.render('shader',w,h,{mode:c.shader,strength:c.strength},ctx.getImageData(0,0,w,h).data);
    ctx.putImageData(new ImageData(bytes,w,h),0,0);
  }
  function caption(c,t,d){
    const font=(c.bold?'bold ':'')+c.size+'px '+c.font,measure=canvas(1,1);
    measure.font=font;
    const lines=[],width=Math.max(c.size,d.width*.92);
    for(const line of c.text.split('\n')){
      let row='';
      for(const word of line.split(/(\s+)/)){
        if(row&&measure.measureText(row+word).width>width){lines.push(row.trim());row='';}
        for(const letter of word){
          if(row&&measure.measureText(row+letter).width>width){lines.push(row.trim());row='';}
          row+=letter;
        }
      }
      lines.push(row.trim());
    }
    const step=Math.ceil(c.size*1.28),pad=Math.ceil(c.size*.25)+c.stroke;
    const w=Math.ceil(Math.max(...lines.map(l=>measure.measureText(l).width)))+pad*2;
    const h=Math.min(d.height*2,step*lines.length+2*pad),ctx=canvas(w,h);
    ctx.fillStyle=c.fill;ctx.globalAlpha=c.plate/100;ctx.fillRect(0,0,w,h);
    ctx.font=font;ctx.fillStyle=c.ink;ctx.globalAlpha=1;
    ctx.strokeStyle=c.border;ctx.lineWidth=c.stroke*2;ctx.lineJoin='round';
    ctx.textAlign='center';ctx.textBaseline='middle';
    let left=c.motion==='Typewriter'?Math.ceil((t.t+.01)*Array.from(c.text).length):Infinity;
    lines.forEach((row,i)=>{
      const letters=Array.from(row),s=letters.slice(0,Math.max(0,left)).join(''),y=pad+(i+.5)*step;
      const x=(w-ctx.measureText(row).width+ctx.measureText(s).width)/2;
      if(c.stroke)ctx.strokeText(s,x,y);
      ctx.fillText(s,x,y);left-=letters.length;
    });
    return ctx;
  }
  function bones(ctx,image,c,core){
    const q=image.pose;if(!q)return;
    const {joints, bones}=core.skeleton(q),dir=c.flip?-1:1;
    const point=key=>[image.ox+dir*(joints[key][0]+(q.x||0)),image.oy+joints[key][1]+(q.y||0)];
    ctx.strokeStyle='#61ffd2';ctx.lineWidth=1;
    for(const [a,b] of bones){ctx.beginPath();ctx.moveTo(...point(a));ctx.lineTo(...point(b));ctx.stroke();}
    ctx.fillStyle='#ff923e';
    for(const k of Object.keys(joints)){const [x,y]=point(k);ctx.fillRect(Math.round(x)-1,Math.round(y)-1,3,3);}
  }
  function splitActor(state,c){
    const {ctx,image}=state,w=image.width;
    const groups=Stage.bodyPlanes(c,image);
    const raster=ctx.getImageData(0,0,w,image.height),src=new Uint32Array(raster.data.buffer);
    const parts=groups.map(({z,x,y,right,bottom,indices},i)=>{
      const width=right-x+1,height=bottom-y+1;
      let plane=state.parts?.[i]?.ctx;
      if(!plane||plane.canvas.width!==width||plane.canvas.height!==height)plane=canvas(width,height);
      const tile=plane.createImageData(width,height),dst=new Uint32Array(tile.data.buffer);
      for(const j of indices){
        dst[(Math.floor(j/w)-y)*width+j%w-x]=src[j];src[j]=0;
      }
      plane.putImageData(tile,0,0);
      return {ctx:plane,z,x,y};
    });
    ctx.putImageData(raster,0,0);
    return parts;
  }
  function create(d,core){
    const past=Stage.history(d),cache=new Map(),output=canvas(d.width,d.height);
    const count=d.tracks.filter(c=>c.kind==='graph').length;
    const budget={...Engine.limits,cache:Math.floor(Engine.limits.cache/Math.max(1,count))};
    function release(c){cache.get(c)?.runner?.clear();cache.delete(c);}
    function layer(c,t,guide,frame){
      let state=cache.get(c);
      if(!state){
        if(c.kind==='graph'){
          const doc=Vault.binary(JSON.parse(c.graph));
          // Dithering is evaluated in the source frame, before stage scale
          // and rotation. A runner belongs to this one immutable clip.
          if(doc.effectClock?.travel)doc.cueMirror=!!c.flip;
          if(c.flip)for(const node of doc.nodes)if(Engine.fields.active(node.type)||['particle_paint','particle_band','particle_plot','particle_polar','particle_taper','particle_metaballs','particle_ink'].includes(node.type)&&node.screenDither===true)node.stageMirror=true;
          state={doc,runner:new Execution(),ctx:canvas(doc.width,doc.height)};
        }else if(c.kind==='fx'){
          const g=Stage.layout(c.id);
          state={player:Stage.fxPlayer(c),ctx:canvas(g.w,g.h)};
        }else state={};
        cache.set(c,state);
      }
      if(c.kind==='caption'){
        if(!state.ctx||c.motion==='Typewriter'){state.ctx=caption(c,t,d);shader(state.ctx,c);}
        return state;
      }
      const {doc,ctx}=state;
      const n=doc?Stage.sourceFrame(c,t,doc.fps||12,doc.frames||24):Stage.sourceFrame(c,t,30,Stage.layout(c.id).ticks);
      if(!c.world&&n===state.frame&&state.guide===guide)return state;
      let data;
      if(doc){
        state.runner.visit(doc,n,[doc.output],budget,(_,version,read)=>{data=read();},c.world?past.births(c,frame,doc):null);
      }else{
        const image=state.player.read(n);
        data=image.pixels;state.shift=image.shift;state.image=image;
      }
      const {width,height}=ctx.canvas;
      // A layer shader deliberately consumes the flattened appearance. Without
      // one, transform both planes using the same nearest-neighbor matrix.
      const pair=!(c.shader!=='None'&&c.strength)&&Engine.lighting.split(data);
      if(c.flow?.mode==='Bend trail'&&Stage.moving(c)){
        state.base=pair?.base||data;state.light=pair?.light;
        if(c.shader!=='None'&&c.strength){
          ctx.putImageData(new ImageData(data,width,height),0,0);
          shader(ctx,c);state.base=ctx.getImageData(0,0,width,height).data;
        }
        state.frame=n;state.guide=guide;
        return state;
      }
      // Mirror whole source cells before scaling. A negative canvas scale
      // rounds half-pixel ties differently from sampling the flipped bitmap.
      // Never reverse cached runner data in place. Bent paths do their own
      // inverse mapping above and layer shaders retain their original order.
      state.mirrored=doc&&c.flip&&!(c.shader!=='None'&&c.strength);
      const image=bytes=>{
        if(!state.mirrored)return new ImageData(bytes,width,height);
        const copy=bytes.slice(),cells=new Uint32Array(copy.buffer);
        for(let i=0;i<cells.length;i+=width)cells.subarray(i,i+width).reverse();
        return new ImageData(copy,width,height);
      };
      if(pair){
        state.emission??=canvas(width,height);
        state.emission.putImageData(image(pair.light),0,0);
        data=pair.base;
      }else state.emission=null;
      ctx.putImageData(image(data),0,0);
      shader(ctx,c);
      if(guide&&state.image)bones(ctx,state.image,c,core);
      if(c.role==='actor')state.parts=splitActor(state,c);
      state.frame=n;state.guide=guide;
      return state;
    }
    let placed=new Map(),scratch;
    function illuminate(source,alpha){
      if(!d.transparent){
        output.globalCompositeOperation='lighter';
        output.drawImage(source,0,0);
        return;
      }
      // Canvas lighter sums alpha too. Use the reference alpha rule for
      // transparent stages and preserve the underlying color plane.
      const w=d.width,h=d.height;
      scratch??=canvas(w,h);
      scratch.resetTransform();scratch.clearRect(0,0,w,h);
      scratch.setTransform(output.getTransform());scratch.imageSmoothingEnabled=false;
      scratch.drawImage(source,0,0);
      const light=scratch.getImageData(0,0,w,h).data;
      if(alpha!==1)for(let i=0;i<light.length;i++)light[i]*=alpha;
      const base=output.getImageData(0,0,w,h);
      Engine.lighting.resolve(base.data,light,base.data);
      output.putImageData(base,0,0);
    }
    let brushCanvas;
    function trail(c,frame,time){
      const b=c.trail;
      const points=past.trace(c,frame,b.point,b.life);
      const items=Stage.paths.stamps(points,b,frame*1000/d.fps);
      if(!items.length)return;
      const {width:w,height:h}=d;
      brushCanvas??=canvas(w,h);
      const paint={shape:b.shape,radius:b.size,shrink:0,fade:0,c0:b.start,c1:b.start,c2:b.end,c3:b.end,
        intensity:b.glow,radiusLight:Math.min(32,b.size*2),lightColor:b.end};
      const result=Engine.particles.paintItems(w,h,paint,items.reverse());
      const pair=Engine.lighting.split(result);
      brushCanvas.putImageData(new ImageData(pair?.base||result,w,h),0,0);
      output.save();output.globalAlpha=time.alpha;output.globalCompositeOperation=c.blend;
      output.drawImage(brushCanvas.canvas,0,0);
      if(pair){
        brushCanvas.putImageData(new ImageData(pair.light,w,h),0,0);
        illuminate(brushCanvas.canvas,time.alpha);
      }
      output.restore();
    }
    let strip;
    function bend(pos){
      const tile=Stage.paths.warp(pos,pos.state.base,pos.state.light,d.width,d.height);
      if(!tile)return;
      const {width:w,height:h,x,y}=tile;
      if(!strip||strip.canvas.width!==w||strip.canvas.height!==h)strip=canvas(w,h);
      output.translate(x,y);
      strip.putImageData(new ImageData(tile.base,w,h),0,0);
      output.drawImage(strip.canvas,0,0);
      if(tile.light){
        strip.putImageData(new ImageData(tile.light,w,h),0,0);
        illuminate(strip.canvas,pos.time.alpha);
      }
    }
    function draw(frame,guide=false){
      output.clearRect(0,0,d.width,d.height);
      if(!d.transparent){output.fillStyle=d.bg;output.fillRect(0,0,d.width,d.height);}
      placed=Stage.placements(d,frame,(c,t)=>layer(c,t,guide,frame),null,past);
      const queue=[];
      for(const c of d.tracks){
        const pos=placed.get(c);
        if(!pos){release(c);continue;}
        const z=Stage.zAt(c,frame);
        queue.push({pos,z});
        for(const part of pos.state.parts||[])queue.push({pos,z:z+part.z,part});
      }
      // Stable ties retain track order. Attachments still refer to the
      // original indices regardless of which plane is currently closest.
      for(const {pos,part} of queue.sort((a,b)=>a.z-b.z)){
        const {c,time,x,y,px,py,state:{ctx,shift=[0,0]}}=pos;
        const foreground=c.kind==='fx'&&c.backdrop!=='none';
        if(!part&&c.trail&&!foreground)trail(c,frame,time);
        output.save();output.imageSmoothingEnabled=false;
        output.globalAlpha=time.alpha;output.globalCompositeOperation=c.blend;
        if(pos.spine){bend(pos);output.restore();continue;}
        output.translate(x,y);output.rotate(pos.angle??c.rotation*Math.PI/180);output.scale(time.scale,time.scale);
        output.translate(shift[0]-px,shift[1]-py);
        if(c.kind==='graph'&&c.flip&&!pos.state.mirrored){output.translate(ctx.canvas.width,0);output.scale(-1,1);}
        if(part)output.drawImage(part.ctx.canvas,part.x,part.y);
        else output.drawImage(ctx.canvas,0,0);
        if(!part&&pos.state.emission)illuminate(pos.state.emission.canvas,time.alpha);
        output.restore();
        if(!part&&c.trail&&foreground)trail(c,frame,time);
      }
      shader(output,d);
      return output.canvas;
    }
    return {draw,placement:c=>placed.get(c),clear:()=>{placed.clear();for(const c of cache.keys())release(c);}};
  }
  return {create};
})();
