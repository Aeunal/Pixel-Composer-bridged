'use strict';
const Graph=(()=>{
  const map=$('map'),world=$('world'),mini=$('mini'),status=$('wireStatus');
  const W=162,H=102;
  let pos=new Map(),camera={x:0,y:0,z:1},started=false,drag,wire,ghost,paths=[];
  let multi=false,chosen=new Set(),pointers=new Map();
  const input=(id,i)=>[pos.get(id)[0]+(i+1)*W/(get(id).inputs.length+1),pos.get(id)[1]];
  function owner(id){
    const source=get(id)?.outputOf;
    return source&&get(source)?.type==='outline'?source:id;
  }
  const output=id=>{
    const p=pos.get(owner(id));return [p[0]+(id===owner(id)?W/2:W*.83),p[1]+H];
  };
  function place(coords,x,y){
    x=Math.max(-35000,Math.min(35000,x));y=Math.max(-35000,Math.min(35000,y));
    const clear=(x,y)=>![...coords.values()].some(q=>Math.abs(q[0]-x)<W+12&&Math.abs(q[1]-y)<H+50);
    if(clear(x,y))return [x,y];
    for(let k=1;k<=coords.size+1;k++){
      for(let j=0;j<=k;j++)for(const b of j?[j,-j]:[0])for(const a of [k-j,j-k]){
        const u=x+a*192,v=y+b*192;
        if(clear(u,v))return [u,v];
      }
    }
    return [x,y];
  }
  function layout(ignore=false,all=false){
    const coords=new Map(),doc=state.doc;
    const nodes=Engine.order(doc).filter(n=>(all||Parts.visible(n))&&owner(n.id)===n.id);
    const ids=new Set(nodes.map(n=>n.id)),levels=new Map();
    for(const n of [...nodes].reverse()){
      const level=levels.get(n.id)||0;
      levels.set(n.id,level);
      for(const id of n.inputs.map(owner).filter(id=>ids.has(id)))
        levels.set(id,Math.max(levels.get(id)||0,level+1));
    }
    const high=Math.max(0,...levels.values()),cols=new Map();
    if(!ignore)for(const n of nodes)if(n.position)coords.set(n.id,place(coords,...n.position));
    for(const n of nodes){
      if(coords.has(n.id))continue;
      const row=high-levels.get(n.id),column=cols.get(row)||0;
      cols.set(row,column+1);
      const up=n.inputs.map(owner).map(id=>coords.get(id)).filter(Boolean);
      const down=nodes.find(m=>m.inputs.map(owner).includes(n.id)&&coords.has(m.id));
      const anchor=down&&coords.get(down.id);
      let x=column*192,y=row*192;
      if(anchor){x=anchor[0];y=anchor[1]-192;}
      else if(up.length){
        x=up.reduce((v,p)=>v+p[0],0)/up.length;
        if(!ignore&&n.inputs.some(id=>get(id)?.position))y=Math.max(...up.map(p=>p[1]))+192;
      }else if(!n.inputs.length&&!nodes.some(m=>m.inputs.includes(n.id))){
        const focus=coords.get(doc.output)||[0,0];x=focus[0]-192;y=focus[1];
      }
      while([...coords.values()].some(p=>Math.abs(p[0]-x)<W+12&&Math.abs(p[1]-y)<H+50))x+=192;
      coords.set(n.id,place(coords,x,y));
    }
    return coords;
  }
  const point=(x,y)=>[(x-camera.x)/camera.z,(y-camera.y)/camera.z];
  const local=e=>[e.clientX-map.getBoundingClientRect().left,e.clientY-map.getBoundingClientRect().top];
  function bounds(){
    const x=[...pos.values()].map(p=>p[0]),y=[...pos.values()].map(p=>p[1]);
    return [Math.min(...x)-32,Math.min(...y)-32,Math.max(...x)+W+32,Math.max(...y)+H+32];
  }
  function minimap(){
    if(!pos.size)return;
    const [x,y,r,b]=bounds(),s=Math.min(212/(r-x),136/(b-y));
    const ctx=mini.getContext('2d');
    ctx.clearRect(0,0,212,136);
    for(const [id,p] of pos){
      ctx.fillStyle=id===state.selected?'#ff9c73':id===state.doc.output?'#79e0be':'#747b94';
      ctx.fillRect((p[0]-x)*s,(p[1]-y)*s,W*s,H*s);
    }
    ctx.strokeStyle='#fff';ctx.lineWidth=2;
    ctx.strokeRect((-camera.x/camera.z-x)*s,(-camera.y/camera.z-y)*s,map.clientWidth*s/camera.z,map.clientHeight*s/camera.z);
    mini.onclick=e=>center(x+e.offsetX*212/mini.clientWidth/s,y+e.offsetY*136/mini.clientHeight/s);
  }
  function transform(){
    world.style.transform='translate('+camera.x+'px,'+camera.y+'px) scale('+camera.z+')';
    minimap();
  }
  function center(x,y){
    camera.x=map.clientWidth/2-x*camera.z;camera.y=map.clientHeight/2-y*camera.z;transform();
  }
  function focus(){
    const p=pos.get(owner(state.selected))||pos.values().next().value;
    camera.z=1;center(p[0]+W/2,p[1]+H/2);
  }
  function fit(){
    const [x,y,r,b]=bounds();
    camera.z=Math.min(1.25,(map.clientWidth-12)/(r-x),(map.clientHeight-54)/(b-y));
    camera.z=Math.max(.04,camera.z);center((x+r)/2,(y+b)/2);
  }
  function curve(a,b) {
    const bend=Math.max(45,Math.abs(b[1]-a[1])/2);
    return 'M'+a.join(' ')+' C'+a[0]+' '+(a[1]+bend)+' '+b[0]+' '+(b[1]-bend)+' '+b.join(' ');
  }
  function line(svg,i){
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('fill','none');
    path.setAttribute('stroke',i?'#ff9c73':'#79e0be');
    path.setAttribute('stroke-width','2.5');
    svg.append(path);
    return path;
  }
  function route(){
    for(const [id,p] of pos) $('g'+id).style.transform='translate('+p[0]+'px,'+p[1]+'px)';
    for(const {path,src,id,i,add} of paths){
      const a=output(src),b=input(id,i);
      path.setAttribute('d',curve(a,b));
      add.style.left=(a[0]+b[0])/2+'px';add.style.top=(a[1]+b[1])/2+'px';
    }
    minimap();
  }
  function repaint(){
    world.querySelectorAll('canvas').forEach(c=>paint(c,+c.dataset.id));
  }
  function hint(){
    status.replaceChildren();status.hidden=!wire&&!multi;
    if(wire)button(status,'From #'+numberOf(wire)+' · Tap input or cancel',cancel,'','close');
    else if(multi){
      button(status,'Group '+chosen.size,()=>{
        if(!chosen.size)return toast('Choose at least one node');
        panel('Name group');
        const name=field('Group','text','Group 1');
        button(sheet,'Group selected',()=>{
          const ids=new Set(chosen);cancel();
          edit(()=>state.doc.nodes.forEach(n=>{if(ids.has(n.id))n.group=name.value.trim();}));
        },'tile primary');
      },'');
      button(status,'Split',()=>{const nodes=[...chosen];cancel();Parts.split(nodes);},'');
      button(status,'Done',cancel,'');
    }
    $('multi').classList.toggle('lit',multi);
    world.querySelectorAll('.nodeBox').forEach(v=>v.classList.toggle('marked',chosen.has(+v.dataset.node)));
  }
  function cancel(){
    const active=!!(multi||wire);multi=false;wire=null;chosen.clear();
    ghost?.removeAttribute('d');hint();return active;
  }
  function finish(src,id,port){
    cancel();
    edit(()=>{Engine.connect(state.doc,id,port,src);state.selected=id;state.solo=false;});
  }
  function select(id){
    if(multi){
      if(chosen.has(id))chosen.delete(id);else chosen.add(id);
      hint();return;
    }
    cancel();choose(id);focus();
  }
  function show(){
    Parts.toolbar();
    world.replaceChildren();pos=layout();paths=[];
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    world.append(svg);ghost=line(svg,0);
    for(const n of state.doc.nodes){
      const id=n.id;if(!pos.has(id))continue;
      const box=el(world,'div','nodeBox');
      box.dataset.node=id;box.id='g'+id;
      box.classList.toggle('active',id===state.selected);
      const b=button(box,'',()=>select(id),'graphCard');
      b.setAttribute('aria-label',caption(n));
      const c=el(b,'canvas');watchCard(c,id);
      el(b,'strong','',caption(n));
      el(b,'small','',n.bypass?'BYPASS':state.doc.output===id?'OUTPUT':n.group||(n.inputs.length?Engine.inputLabels(n).join(' · '):'Source'));
      const socket=button(box,'',()=>{wire=wire===id?null:id;hint();},'socket out');
      socket.dataset.src=id;socket.setAttribute('aria-label','Connect from '+numberOf(id));
      const edge=state.doc.nodes.find(v=>v.outputOf===id);
      if(edge){
        const extra=button(box,'E',()=>{wire=wire===edge.id?null:edge.id;hint();},'socket out edgeOut');
        extra.dataset.src=edge.id;extra.style.left='83%';extra.setAttribute('aria-label','Outline only output');
      }
      n.inputs.forEach((src,i)=>{
        const pin=button(box,Engine.inputLabels(n)[i].slice(0,1),()=>{
          if(wire)finish(wire,id,i);else pickInput(n,i);
        },'socket in'+i);
        pin.dataset.to=id;pin.dataset.port=i;pin.style.left=((i+1)*100/(n.inputs.length+1))+'%';
        pin.setAttribute('aria-label',Engine.inputLabels(n)[i]+' of '+numberOf(id));
        if(!pos.has(owner(src))){
          pin.textContent='↳';pin.onclick=()=>Parts.master();return;
        }
        const wireless=n.type==='junction'||get(src).type==='junction';
        if(wireless&&state.selected!==id&&state.selected!==src)return;
        const add=button(world,'+',()=>{
          const a=output(src),b=input(id,i);
          library({source:src,target:id,port:i,point:[(a[0]+b[0]-W)/2,(a[1]+b[1]-H)/2],insert:true});
        },'insert');
        add.setAttribute('aria-label','Insert between '+numberOf(src)+' and '+numberOf(id));
        const path=line(svg,i);
        if(wireless)path.setAttribute('stroke-dasharray','6 6');
        paths.push({path,src,id,i,add});
      });
    }
    route();repaint();hint();
    if(!started){
      started=true;
      const [x,y,r,b]=bounds(),p=pos.get(owner(state.selected))||pos.values().next().value;
      camera.z=Math.min(1,(map.clientWidth-18)/Math.min(390,r-x));
      // Show the surrounding connections and leave space for the toolbar.
      const half=map.clientWidth/2/camera.z;
      const cx=r-x<=2*half+64?(x+r)/2:Math.max(x+half-20,Math.min(r-half+20,p[0]+W/2));
      const cy=Math.max(y+(map.clientHeight/2-48)/camera.z,p[1]+H/2);
      center(cx,Math.min(cy,(b+y)/2+Math.max(0,(b-y-map.clientHeight/camera.z)/2)));
    }else transform();
  }
  function pair(){
    const [a,b]=[...pointers.values()];
    return {distance:Math.hypot(a[0]-b[0],a[1]-b[1]),x:(a[0]+b[0])/2,y:(a[1]+b[1])/2};
  }
  function zoom(x,y,z,anchor=point(x,y)){
    camera.z=Math.max(.04,Math.min(2.4,z));
    camera.x=x-anchor[0]*camera.z;camera.y=y-anchor[1]*camera.z;transform();
  }
  map.onwheel=e=>{e.preventDefault();zoom(...local(e),camera.z*Math.exp(-e.deltaY*.002));};
  map.onpointerdown=e=>{
    const xy=local(e);pointers.set(e.pointerId,xy);
    if(pointers.size>1){
      if(drag?.move) {pos=layout();route();}
      drag=null;cancel();map.setPointerCapture(e.pointerId);return;
    }
    const src=e.target.closest('[data-src]'),box=e.target.closest('.graphCard');
    if(e.target.closest('button')&&!box&&!src)return;
    drag={xy,id:box?+box.parentElement.dataset.node:null,src:src?+src.dataset.src:null,
      pos:layout(),camera:{...camera},pointer:e.pointerId};
  };
  map.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    const xy=local(e);
    if(pointers.size===2){
      const a=pair();pointers.set(e.pointerId,xy);const b=pair();
      zoom(b.x,b.y,camera.z*b.distance/Math.max(1,a.distance),point(a.x,a.y));return;
    }
    pointers.set(e.pointerId,xy);
    if(!drag||drag.pointer!==e.pointerId)return;
    const dx=xy[0]-drag.xy[0],dy=xy[1]-drag.xy[1];
    if(!drag.move&&Math.hypot(dx,dy)<5)return;
    if(!drag.move)map.setPointerCapture(e.pointerId);
    drag.move=true;
    if(drag.src){
      ghost.setAttribute('d',curve(output(drag.src),point(...xy)));
    } else if(drag.id){
      for(const id of chosen.has(drag.id)?chosen:[drag.id]){
        const p=drag.pos.get(id);
        pos.set(id,[p[0]+dx/camera.z,p[1]+dy/camera.z]);
      }
      route();
    } else {camera.x=drag.camera.x+dx;camera.y=drag.camera.y+dy;transform();}
  };
  map.onpointerup=e=>{
    pointers.delete(e.pointerId);
    const d=drag;drag=null;
    if(!d?.move)return;
    ghost.removeAttribute('d');
    if(d.src){
      const dest=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-to]');
      if(dest)finish(d.src,+dest.dataset.to,+dest.dataset.port);
      else if(map.contains(document.elementFromPoint(e.clientX,e.clientY))){
        const p=point(...local(e));library({source:d.src,point:[p[0]-W/2,p[1]]});
      }
    } else if(d.id) {
      edit(()=>{
        const moving=chosen.has(d.id)?chosen:new Set([d.id]);
        const fixed=new Map([...pos].filter(([id])=>!moving.has(id)));
        for(const id of moving)if(pos.has(id)){
          const origin=d.pos.get(id),p=pos.get(id);
          const limit=(v,x)=>Math.min(x+1152,Math.max(x-1152,v));
          fixed.set(id,place(fixed,limit(p[0],origin[0]),limit(p[1],origin[1])));
        }
        for(const [id,p] of fixed)get(id).position=p;
      });
    }
  };
  map.onpointercancel=e=>{pointers.delete(e.pointerId);drag=null;ghost.removeAttribute('d');pos=layout();route();};
  map.onclick=e=>{if(!e.target.closest('button')&&!multi&&!wire)setDock(0);};
  $('arrange').onclick=()=>{edit(()=>state.doc.nodes.forEach(n=>delete n.position));fit();};
  $('overview').onclick=fit;
  $('centerGraph').onclick=focus;
  $('multi').onclick=()=>{if(multi)cancel();else{wire=null;multi=true;hint();}};
  new ResizeObserver(()=>{
    if(pos.size&&map.clientWidth&&space==='graph'){
      const p=pos.get(owner(state.selected))||pos.values().next().value;
      if(p && (camera.x+p[0]*camera.z>map.clientWidth || camera.y+p[1]*camera.z>map.clientHeight ||
        camera.x+(p[0]+W)*camera.z<0 || camera.y+(p[1]+H)*camera.z<0)) focus();
      else minimap();
    }
  }).observe(map);
  function reset(){started=false;cancel();pointers.clear();drag=null;}
  return {show,reset,focus,repaint,cancel,layout};
})();
