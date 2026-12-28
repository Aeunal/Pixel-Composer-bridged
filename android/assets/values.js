'use strict';
// Bounded constant folding for desktop ports. No expression strings or script callbacks.
const Values=(()=>{
  const limit=4096;
  const bounded=n=>{if(!Number.isInteger(n)||n<0||n>limit)throw Error('Value too large');return n;};
  const pack=a=>a.reduce((v,c,i)=>v+(Math.max(0,Math.min(255,Math.round(c)))||0)*256**i,0);
  const vec=v=>Array.isArray(v)?v:[v];
  const safe=v=>typeof v==='boolean'||Number.isFinite(v)||typeof v==='string'&&v.length<=limit;
  function append(base,items,spread){
    const out=base.slice();
    for(const item of items){
      if(spread&&Array.isArray(item)){bounded(out.length+item.length);out.push(...item);}
      else{bounded(out.length+1);out.push(item);}
    }
    return out;
  }
  const types={
    array:([kind,spread,...items])=>append([],items,spread),
    array_add:([a,spread,...items])=>append(a,items,spread),
    array_split:([a],index)=>a[index]??0,
    array_uniform:([a,n])=>Array(bounded(n)).fill(a),
    array_shift:([a,amount,mode])=>{
      if(!Array.isArray(a)||!Number.isInteger(amount))return;
      const out=[],n=a.length;
      for(let i=0;i<n;i++){
        const j=i-amount;
        if(!mode)out.push(a[(j%n+n)%n]);
        else if(j>=0&&j<n)out.push(a[j]);
        else if(mode===1)out.push(0);
      }
      return out;
    },
    array_set:([a,index,value])=>{
      const b=a.slice(),vs=vec(value);
      vec(index).forEach((k,i)=>{
        const j=k<0?b.length+k:k;
        if(Number.isInteger(j)&&j>=0&&j<b.length)b[j]=vs[i%vs.length];
      });
      return b;
    },
    array_insert:([a,i,v,spread])=>{
      if(!Number.isInteger(i)||i<0||i>a.length)return;
      const b=a.slice(),items=spread?vec(v):[v];
      bounded(b.length+items.length);b.splice(i,0,...items);return b;
    },
    array_remove:([a,mode,index,item,spread])=>{
      if(!Array.isArray(a))return;
      const b=a.slice(),items=mode===0?vec(index).slice().sort((x,y)=>y-x):spread?vec(item):[item];
      if(items.length*a.length>1000000)return;
      for(const k of items){
        const j=mode===0?(k<0?k+b.length:k):b.indexOf(k);
        if(Number.isInteger(j)&&j>=0&&j<b.length)b.splice(j,1);
      }
      return b;
    },
    switch:([text,fallback,mode,number,...pairs])=>{
      const key=mode===0?number:text;
      if(key===undefined)return;
      for(let i=0;i<pairs.length;i+=2)if(pairs[i]!==''&&pairs[i]===key)fallback=pairs[i+1];
      return fallback;
    },
    vector_direction:([[x,y],radians])=>((Math.atan2(-y,x)+2*Math.PI)%(2*Math.PI))*(radians?1:180/Math.PI),
    palette:([colors,[x,y]=[0,1]])=>{
      const at=t=>Math.floor(Math.max(0,Math.min(1,t))*colors.length);
      return colors.slice(at(Math.min(x,y)),at(Math.max(x,y)));
    },
    color_hsv:([h,s,v,n=1,a=1])=>{
      const norm=x=>Math.min(1,Math.max(0,n?x:x/255));
      const hue=norm(h)*6,sat=norm(s),val=norm(v)*255;
      return pack([0,4,2].map(k=>val*(1-sat*Math.min(1,Math.max(0,2-Math.abs((hue+k)%6-3))))).concat(norm(a)*255));
    },
    color_to_rgb:([c],i)=>Number.isFinite(c)&&i<3?(c>>>(8*i))&255:undefined,
    color_to_hsv:([c],i)=>{
      if(!Number.isFinite(c))return;
      const r=c&255,g=c>>>8&255,b=c>>>16&255,max=Math.max(r,g,b),d=max-Math.min(r,g,b);
      const h=!d?0:max===r?(g-b)/d:max===g?2+(b-r)/d:4+(r-g)/d;
      return [Math.round((h+6)%6*255/6),max?Math.round(255*d/max):0,max][i];
    },
    // Only time-independent, deterministic Node_Random outputs can be
    // folded. A shuffled or smoothed value requires a simulation history.
    random:a=>{
      if(!Number.isFinite(a[0])||a[3]||a[15]||a[22]===false)return;
      const R=typeof module==='undefined'?Raster:require('./raster.js');
      const rnd=R.artRandom(a[0],R.DESKTOP);
      let v;
      switch(a[9]??0){
        case 0:v=rnd.range(a[1]??0,a[2]??1);break;
        case 1:v=(a[11]??0)+Math.sqrt(-2*Math.log(rnd.next()))*Math.cos(2*Math.PI*rnd.next())*(a[12]??1);break;
        case 2:v=rnd.next()<=(a[13]??.5);break;
        case 3:{
          const count=bounded(Math.round(a[14]??1));
          v=0;for(let i=0;i<count;i++)v+=rnd.next()<=(a[13]??.5);
          break;
        }
        default:return;
      }
      return a[23]?Math.round(v):v;
    },
    number:([a,b])=>b?Math.round(a):a,number_simple:([a])=>a,boolean:([a])=>!!a,color:([a])=>a,string:([a])=>a,
    vector2:([x,y,i])=>i?[Math.round(x),Math.round(y)]:[x,y],
    vector3:([x,y,z,i])=>i?[x,y,z].map(Math.round):[x,y,z],
    vector4:([x,y,z,w,i])=>i?[x,y,z,w].map(Math.round):[x,y,z,w],
    vector_dot:([a,b])=>a.reduce((s,v,i)=>s+v*b[i],0),
    vector_cross_2d:([a,b])=>a[0]*b[1]-a[1]*b[0],
    vector_cross_3d:([a,b])=>[0,1,2].map(i=>a[(i+1)%3]*b[(i+2)%3]-a[(i+2)%3]*b[(i+1)%3]),
    vector_magnitude:([a])=>Math.hypot(...a),
    vector_normalize:([a])=>{const length=Math.hypot(...a)||1;return a.map(v=>v/length);},
    vector_split:([a],index)=>a[index],
    compare:([mode,a,b])=>[a===b,a!==b,a>b,a>=b,a<b,a<=b][mode],
    logic:([mode,...args])=>[args.every(Boolean),args.some(Boolean),!args[0],!args.every(Boolean),!args.some(Boolean),args.filter(Boolean).length%2===1][mode],
    math:([mode,left,right=0,degrees=1,integer,amt=0,from,to,vector,clamped])=>{
      const L=vec(left),R=vec(right),C=vec(amt);
      function calc(i){
        const a=Number(L[i%L.length]),b=Number(R[i%R.length]),c=Number(C[i%C.length]),r=degrees?a*Math.PI/180:a;
        const v=[
          ()=>a+b,()=>a-b,()=>a*b,()=>b?a/b:0,()=>a**b,()=>b>0?a**(1/b):0,
          ()=>Math.sin(r)*b,()=>Math.cos(r)*b,()=>Math.tan(r)*b,()=>b?((a%b)+b)%b:0,
          ()=>Math.floor(a),()=>Math.ceil(a),()=>Math.round(a),()=>a+(b-a)*c,()=>Math.abs(a),
          ()=>Math.max(b,Math.min(c,a)),()=>Math.round(a/b)*b,()=>a-Math.trunc(a),
          ()=>{let t=(a-from[0])/(from[1]-from[0]);if(clamped)t=Math.max(0,Math.min(1,t));return to[0]+t*(to[1]-to[0]);},
          ()=>Math.log(a)/Math.log(b),()=>Math.max(a,b),()=>Math.min(a,b)
        ][mode]?.();
        return integer?Math.round(v):v;
      }
      return vector||[left,right,amt].some(Array.isArray)?Array.from({length:Math.max(L.length,R.length,C.length)},(_,i)=>calc(i)):calc(0);
    },
    color_rgb:([r,g,b,n=1,a=n?1:255])=>pack([r,g,b,a].map(v=>n?v*255:v)),
    color_mix:([a,b,t])=>pack([0,8,16,24].map(k=>((a>>>k)&255)*(1-t)+((b>>>k)&255)*t)),
    array_length:([a])=>a.length,array_reverse:([a])=>a.slice().reverse(),array_unique:([a])=>[...new Set(a)],
    array_find:([a,b])=>a.indexOf(b),array_get:([a,i])=>a[i],
    array_copy:([a,i,n])=>a.slice(i,i+n),array_trim:([a,b,c])=>a.slice(b,a.length-c),
    array_sort:([a,desc])=>a.slice().sort((x,y)=>(desc?-1:1)*(x-y)),
    array_range:([a,b,step,inclusive,repeat])=>{
      if(!step)return [];
      if(repeat||a===b)return Array(bounded(Math.abs(step))).fill(a);
      const count=Math.abs((b-a)/step);
      return Array.from({length:bounded(inclusive?Math.floor(count)+1:Math.ceil(count))},(_,i)=>a+Math.sign(b-a)*i*Math.abs(step));
    },
    to_number:([a])=>Number(a),to_text:([a])=>String(a),
    string_length:([s,mode])=>mode?s.split(' ').length:Array.from(s).length,
    string_change_case:([s,mode])=>mode===0?s.toLowerCase():mode===1?s.toUpperCase():s.replace(/\b\w/g,c=>c.toUpperCase()),
    string_count:([s,t])=>s.split(t).length-1,
    string_get_char:([s,i,n])=>[...s].slice(i-1,i-1+n).join(''),
    string_delete:([s,i,n])=>{const a=[...s];a.splice(i-1,n);return a.join('');},
    string_insert:([s,t,i])=>{const a=[...s];a.splice(i-1,0,t);return a.join('');},
    string_join:([a,t])=>{bounded(a.length*t.length);return a.join(t);},
    string_replace:([s,f,r,all])=>{bounded(s.split(f).length*r.length);return all?s.replaceAll(f,()=>r):s.replace(f,()=>r);},
    string_split:([s,t,mode,n,trim])=>{if(mode)return;const a=s.split(t);return trim?a.map(x=>x.trim()):a;},
    string_trim:([s])=>s.trim()
  };
  function resolver(data,queried){
    const nodes=new Map(data.nodes.filter(n=>n.id!=null).map(n=>[n.id,n]));
    const cache=new Map(),seen=new Set(),used=new Set(),tunnels=new Map();
    const kind=n=>String(n?.type).toLowerCase().replace(/^node_/,'');
    for(const n of nodes.values())if(kind(n)==='tunnel_in')tunnels.set(n.inputs?.[0]?.r?.d,n);
    function follow(port){
      for(let i=0;i<64&&port?.from_node!=null;i++){
        const n=nodes.get(port.from_node);
        switch(kind(n)){
          case 'pin':case 'export':case 'group_output':port=n.inputs?.[0];break;
          case 'tunnel_in':port=n.inputs?.[1];break;
          case 'tunnel_out':port=tunnels.get(n.inputs?.[0]?.r?.d)?.inputs?.[1];break;
          case 'group_input':{
            const parent=nodes.get(n.group),list=parent?.attri?.custom_input_list;
            port=Array.isArray(list)?parent.inputs?.[list.indexOf(n.id)]:null;break;
          }
          case 'canvas_group':case 'group':{
            const id=n.attri?.custom_output_list?.[port.from_index||0];
            port=nodes.get(id)?.inputs?.[0];break;
          }
          default:return port;
        }
      }
      return port?.from_node==null?port:null;
    }
    let budget=100000;
    function read(port){
      if(queried&&port&&typeof port==='object')queried.add(port);
      const p=follow(port);
      if(p?.from_node==null)return p?.r?.d??p?.raw_value?.d??p?.def_val;
      const n=nodes.get(p.from_node),type=kind(n),index=p.from_index||0;
      if(!n||!Object.hasOwn(types,type)||seen.has(n)||seen.size>=48||!Array.isArray(n.inputs)||n.inputs.length>256)return;
      const key=JSON.stringify([n.id,index]);
      if(cache.has(key))return cache.get(key);
      if(--budget<0)return;
      seen.add(n);
      try{
        const args=n.inputs.map(read);
        if(args.some(a=>a!==undefined&&!safe(a)&&!(Array.isArray(a)&&a.length<=limit&&a.every(safe))))return;
        const v=types[type](args,index);
        if(!(safe(v)||Array.isArray(v)&&v.length<=limit&&v.every(safe)))return;
        budget-=v.length||1;
        cache.set(key,v);used.add(n);return v;
      }catch{return undefined;}finally{seen.delete(n);}
    }
    return {read,follow,used};
  }
  return {resolver,types:Object.keys(types).map(x=>'node_'+x)};
})();
if(typeof module!=='undefined')module.exports=Values;
