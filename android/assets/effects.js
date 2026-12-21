'use strict';
const Effects=(()=>{
  let gl,program,texture;
  let disabled=false;
  function gpu(src,w,h,p) {
    if(disabled||(typeof document==='undefined'&&typeof OffscreenCanvas==='undefined'))return;
    try {
      if(!gl) {
        gl=(typeof document==='undefined'?new OffscreenCanvas(1,1):document.createElement('canvas')).getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:false});
        if(!gl)throw Error('WebGL unavailable');
        function shader(kind,code){
          const s=gl.createShader(kind);
          gl.shaderSource(s,code);gl.compileShader(s);
          if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
          gl.attachShader(program,s);gl.deleteShader(s);
        }
        program=gl.createProgram();
        shader(gl.VERTEX_SHADER,`#version 300 es
        void main(){
          vec2 pos=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
          gl_Position=vec4(pos*2.0-1.0,0.0,1.0);
        }`);
        shader(gl.FRAGMENT_SHADER,`#version 300 es
        precision highp float;
        uniform highp sampler2D tex;
        uniform float strength;
        uniform int mode;
        out vec4 color;
        void main(){
          ivec2 pt=ivec2(gl_FragCoord.xy);
          vec2 size=vec2(textureSize(tex,0));
          vec2 uv=gl_FragCoord.xy/size;
          vec4 raw=texelFetch(tex,pt,0);
          vec3 rgb=raw.rgb;
          if(mode==0) rgb*=1.0-strength*min(1.0,2.0*dot(uv-0.5,uv-0.5));
          if(mode==1 && (pt.y%2)==1)rgb*=1.0-strength;
          if(mode==2){
            int delta=int(round(strength*8.0));
            rgb.r=texelFetch(tex,ivec2(max(0,pt.x-delta),pt.y),0).r;
            rgb.b=texelFetch(tex,ivec2(min(int(size.x)-1,pt.x+delta),pt.y),0).b;
          }
          color=vec4(rgb,raw.a);
        }`);
        gl.linkProgram(program);
        if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Shader link failed');
        gl.useProgram(program);
        texture=gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
        gl.disable(gl.DITHER);
      }
      if(gl.isContextLost())throw Error('Context lost');
      if(gl.canvas.width!==w)gl.canvas.width=w;
      if(gl.canvas.height!==h)gl.canvas.height=h;
      gl.viewport(0,0,w,h);
      gl.uniform1i(gl.getUniformLocation(program,'mode'),['Vignette','Scanlines','RGB split'].indexOf(p.mode));
      gl.uniform1f(gl.getUniformLocation(program,'strength'),p.strength/100);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(src.buffer));
      gl.drawArrays(gl.TRIANGLES,0,3);
      const result=new Uint8Array(src.length);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,result);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Readback failed');
      return new Uint8ClampedArray(result.buffer);
    } catch {disabled=true;}
  }
  function render(type,w,h,p,src) {
    if(type==='shader') {
      const out=gpu(src,w,h,p);
      if(out)return out;
    }
    const out=new Uint8ClampedArray(w*h*4);
    const radius=Math.min(w,h)*p.radius/100;
    const co=Math.cos(p.angle*Math.PI/180),si=Math.sin(p.angle*Math.PI/180);
    const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
    const light=rgb(p.color||'#ffffff');
    if(type==='life') {
      let cells=new Uint8Array(w*h),next=cells.slice();
      for(let i=0;i<cells.length;i++) cells[i]=src[i*4+3]>127&&src[i*4]>p.cut*2.55?1:0;
      for(let step=0;step<p.steps;step++) {
        for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
          const k=y*w+x,x0=(x+w-1)%w,x1=(x+1)%w,y0=(y+h-1)%h*w,y1=(y+1)%h*w;
          const sum=cells[y0+x0]+cells[y0+x]+cells[y0+x1]+cells[y*w+x0]+cells[y*w+x1]+
            cells[y1+x0]+cells[y1+x]+cells[y1+x1];
          next[k]=sum===3||sum===2&&cells[k]?1:0;
        }
        [cells,next]=[next,cells];
      }
      const fill=[...light,255];
      for(let i=0;i<cells.length;i++)if(cells[i])out.set(fill,i*4);
      return out;
    }
    if(type==='particles') {
      let seed=p.seed;
      const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
      for(let i=0;i<p.count;i++) {
        const t=(p.phase/100+rand())%1, angle=rand()*Math.PI*2;
        const r=(.3+rand()*.7)*radius*t;
        const x=Math.floor(w*p.x/100+Math.cos(angle)*r),y=Math.floor(h*p.y/100+Math.sin(angle)*r+t*t*h*p.gravity/100);
        for(let j=0;j<p.size;j++)for(let a=0;a<p.size;a++){
          if(x+a<0||x+a>=w||y+j<0||y+j>=h)continue;
          const k=((y+j)*w+x+a)*4;
          out.set(light,k);out[k+3]=Math.max(out[k+3],255*(1-t*t));
        }
      }
      return out;
    }
    for(let j=0;j<h;j++)for(let i=0;i<w;i++) {
      const k=(j*w+i)*4,u=(i+.5)/w,v=(j+.5)/h;
      if(type==='shader') {
        const amount=p.strength/100,delta=Math.round(amount*8);
        const gain=p.mode==='Vignette'?1-amount*2*((u-.5)**2+(v-.5)**2):
          p.mode==='Scanlines' && j%2?1-amount:1;
        for(let c=0;c<3;c++)out[k+c]=src[k+c]*gain;
        if(p.mode==='RGB split'){
          out[k]=src[k-4*Math.min(i,delta)];out[k+2]=src[k+4*Math.min(w-1-i,delta)+2];
        }
        out[k+3]=src[k+3];
      } else if(type==='light') {
        const dx=i+.5-w*p.x/100,dy=j+.5-h*p.y/100;
        const gain=Math.max(0,1-Math.hypot(dx,dy)/radius)**2*p.power/100;
        for(let c=0;c<3;c++)out[k+c]=src[k+c]*(p.ambient/100+gain*light[c]/255);
        out[k+3]=src[k+3];
      } else if(type==='normal') {
        const x0=i===0?k:k-4,x1=i===w-1?k:k+4,y0=j===0?k:k-w*4,y1=j===h-1?k:k+w*4;
        const dx=(src[x0]-src[x1])*p.depth/255,dy=(src[y0]-src[y1])*p.depth/255;
        const len=Math.hypot(dx,dy,1);
        out[k]=128+127*dx/len;out[k+1]=128+127*dy/len;out[k+2]=128+127/len;out[k+3]=src[k+3];
      } else if(type==='relight') {
        const nx=src[k]/127.5-1,ny=src[k+1]/127.5-1,nz=src[k+2]/127.5-1;
        const dot=Math.max(0,(nx*co+ny*si+nz*.6)/1.166);
        for(let c=0;c<3;c++)out[k+c]=light[c]*(p.ambient/100+dot);
        out[k+3]=src[k+3];
      } else {
        // Orthographic ray intersection with a sphere or a Y-rotated box.
        const x=(i+.5-w/2)/radius,y=(j+.5-h/2)/radius;
        let a,b,normal;
        if(type==='sphere') {
          const square=1-x*x-y*y;
          if(square<0) continue;
          const z=Math.sqrt(square);
          a=(1.5+Math.atan2(x,z)/(2*Math.PI)+p.angle/360)%1;
          b=.5+Math.asin(y)/Math.PI;
          normal=[x,y,z];
        } else {
          if(Math.abs(y)>1||Math.abs(x)>Math.abs(co)+Math.abs(si))continue;
          const zA=Math.abs(si)<1e-7?Infinity:(1+Math.sign(si)*x*co)/Math.abs(si);
          const zB=Math.abs(co)<1e-7?Infinity:(1-Math.sign(co)*x*si)/Math.abs(co);
          if(zA<zB) {
            normal=[-co*Math.sign(si),0,Math.abs(si)];
            a=.5+.5*(x*si+zA*co)*Math.sign(si);
          } else {
            normal=[si*Math.sign(co),0,Math.abs(co)];
            a=.5+.5*(x*co-zB*si)*Math.sign(co);
          }
          b=(y+1)*.5;
        }
        const sx=Math.max(0,Math.min(w-1,Math.floor(a*w))),sy=Math.max(0,Math.min(h-1,Math.floor(b*h)));
        const idx=(sy*w+sx)*4;
        const diffuse=Math.max(0,-.5*normal[0]-.6*normal[1]+.62*normal[2]);
        const gain=p.ambient/100+(1-p.ambient/100)*diffuse;
        for(let c=0;c<3;c++)out[k+c]=src[idx+c]*gain;
        out[k+3]=src[idx+3];
      }
    }
    return out;
  }
  return {render,backend:()=>gl&&!disabled?'WebGL 2':'CPU'};
})();
if(typeof module!=='undefined')module.exports=Effects;
