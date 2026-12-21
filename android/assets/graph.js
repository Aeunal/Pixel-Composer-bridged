'use strict';
const Graph=(()=>{
  const map=$('map'),world=$('world'),mini=$('mini'),status=$('wireStatus');
  const W=162,H=102;
  let pos=new Map(),camera={x:0,y:0,z:1},started=false,drag,wire,ghost,paths=[];
  let multi=false,chosen=new Set(),pointers=new Map();
  const input=(id,i)=>[pos.get(id)[0]+(i+1)*W/(get(id).inputs.length+1),pos.get(id)[1]];
  const output=id=>[pos.get(id)[0]+W/2,pos.get(id)[1]+H];
  function layout(ignore=false) {
    const levels=new Map(),columns=new Map(),coords=new Map();
    // Place shorter branches next to their consumer. A chain of blends
    // can then be read in two columns without wires crossing other cards.
    const sorted=Engine.order(state.doc);
    for(const n of [...sorted].reverse()){
      const depth=levels.get(n.id)||0;
      levels.set(n.id,depth);
      for(const id of n.inputs)levels.set(id,Math.max(levels.get(id)||0,depth+1));
    }
    const high=Math.max(...levels.values());
    for(const n of sorted){
      const level=high-levels.get(n.id);
      const col=columns.get(level)||0;
      columns.set(level,col+1);
      if(!ignore&&n.position)coords.set(n.id,[...n.position]);
      else coords.set(n.id,[col*192,level*192]);
    }
    // Keep new nodes out of manually positioned cards.
    for(const n of state.doc.nodes.filter(n=>ignore||!n.position)){
      const p=coords.get(n.id);
      while([...coords].some(([id,q])=>id!==n.id&&Math.abs(q[0]-p[0])<W+10&&Math.abs(q[1]-p[1])<H+24))p[0]+=192;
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
    const p=pos.get(state.selected);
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
    world.replaceChildren();pos=layout();paths=[];
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    world.append(svg);ghost=line(svg,0);
    for(const n of state.doc.nodes){
      const id=n.id;
      const box=el(world,'div','nodeBox');
      box.dataset.node=id;box.id='g'+id;
      box.classList.toggle('active',id===state.selected);
      const b=button(box,'',()=>select(id),'graphCard');
      b.setAttribute('aria-label',caption(n));
      const c=el(b,'canvas');watchCard(c,id);
      el(b,'strong','',caption(n));
      el(b,'small','',n.bypass?'BYPASS':state.doc.output===id?'OUTPUT':n.group||(n.inputs.length?Engine.types[n.type].inputs.join(' · '):'Source'));
      const socket=button(box,'',()=>{wire=wire===id?null:id;hint();},'socket out');
      socket.dataset.src=id;socket.setAttribute('aria-label','Connect from '+numberOf(id));
      n.inputs.forEach((src,i)=>{
        const pin=button(box,Engine.types[n.type].inputs[i].slice(0,1),()=>{
          if(wire)finish(wire,id,i);else pickInput(n,i);
        },'socket in'+i);
        pin.dataset.to=id;pin.dataset.port=i;pin.style.left=((i+1)*100/(n.inputs.length+1))+'%';
        pin.setAttribute('aria-label',Engine.types[n.type].inputs[i]+' of '+numberOf(id));
        const add=button(world,'+',()=>{
          const a=output(src),b=input(id,i);
          library({source:src,target:id,port:i,point:[(a[0]+b[0]-W)/2,(a[1]+b[1]-H)/2],insert:true});
        },'insert');
        add.setAttribute('aria-label','Insert between '+numberOf(src)+' and '+numberOf(id));
        paths.push({path:line(svg,i),src,id,i,add});
      });
    }
    route();repaint();hint();
    if(!started){
      started=true;
      const [x,y,r,b]=bounds(),p=pos.get(state.selected);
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
      edit(()=>{for(const n of state.doc.nodes)n.position=pos.get(n.id);});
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
      const p=pos.get(state.selected);
      if(p && (camera.x+p[0]*camera.z>map.clientWidth || camera.y+p[1]*camera.z>map.clientHeight ||
        camera.x+(p[0]+W)*camera.z<0 || camera.y+(p[1]+H)*camera.z<0)) focus();
      else minimap();
    }
  }).observe(map);
  function reset(){started=false;cancel();pointers.clear();drag=null;}
  return {show,reset,focus,repaint,cancel,layout};
})();
