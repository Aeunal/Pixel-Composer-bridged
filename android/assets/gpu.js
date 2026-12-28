'use strict';
// Integer textures keep RGBA bytes and alpha intact across chains. No
// canvas presentation, interpolation, blending or implicit premultiplication.
class TextureGraph {
  static ops=['flat','checker','shape','gradient','stripes','invert','gray','ramp','threshold',
    'poster','dither','adjust','hue','blend','mask','tile','sheet','offset','mirror','mosaic',
    'transform','wave','outline','shader','light'];
  static parameters={
    checker:['size'],shape:['x','y','radius'],stripes:['size'],threshold:['cut'],
    poster:['levels'],dither:['levels','strength'],adjust:['brightness','contrast','saturation'],
    blend:['opacity'],tile:['cols','rows'],sheet:['cols','rows','frame'],offset:['dx','dy'],
    mosaic:['size'],transform:['x','y','scale'],wave:['period','phase','strength'],
    outline:['width'],shader:['strength'],light:['x','y','radius','power']
  };
  supports(n){return (n.type!=='adjust'||(n.p.exposure??100)===100)&&(n.type!=='stripes'||!n.p.dx&&!n.p.dy)&&TextureGraph.ops.includes(n.type)&&(n.type!=='outline'||n.p.position==='Outside')&&(n.type!=='blend'||
    (n.p.alpha!=='Keep background'&&['Normal','Multiply','Screen','Add','Difference'].includes(n.p.mode)));}
  constructor(){
    const gl=this.gl=new OffscreenCanvas(1,1).getContext('webgl2',{
      antialias:false,premultipliedAlpha:false,depth:false,stencil:false});
    if(!gl)throw Error('WebGL 2 unavailable');
    this.free=[];this.reused=0;
    const program=this.program=gl.createProgram();
    function compile(stage,src){
      const shader=gl.createShader(stage);
      gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    compile(gl.VERTEX_SHADER,`#version 300 es
    void main(){
      vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
      gl_Position=vec4(p*2.-1.,0.,1.);
    }`);
    compile(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    precision highp int;
    uniform highp usampler2D source,other;
    uniform ivec2 size;
    uniform int op,mode;
    uniform vec3 ca,cb;
    uniform vec4 a,b;
    out uvec4 result;
    vec4 src(ivec2 xy){return vec4(texelFetch(source,xy,0));}
    vec4 pixel(ivec2 q){
      vec2 dim=vec2(size),p=vec2(q)+.5,uv=vec2(q)/max(dim-1.,vec2(1.));
      float shortest=min(dim.x,dim.y);
      vec2 delta=p-dim*a.xy/100.;
      if(op==0)return vec4(ca,255);
      if(op==1)return vec4(((q.x/int(a.x)+q.y/int(a.x))%2)==1?cb:ca,255);
      if(op==2){
        vec2 d=abs(delta);
        float r=shortest*a.z/100.;
        float dist=mode==0?length(d):mode==1?max(d.x,d.y):d.x+d.y;
        return dist<=r?vec4(ca,255):vec4(0);
      }
      if(op==3){
        float t=mode==0?uv.y:mode==1?uv.x:mode==2?(uv.x+uv.y)*.5:min(1.,length(uv-.5)*2.);
        return vec4(ca+(cb-ca)*t,255);
      }
      if(op==4)return vec4(mod(floor(dot(vec2(q),b.xy)/a.x),2.)==0.?ca:cb,255);
      vec4 s=src(q);
      vec3 rgb=s.rgb;
      float gray=dot(rgb,vec3(.2126,.7152,.0722));
      if(op<=12){
        vec3 v=rgb;
        if(op==5){
          if(mode==0)v=255.-rgb;
          else v[mode-1]=255.-v[mode-1];
        }else if(op==6)v=vec3(gray);
        else if(op==7)v=ca+(cb-ca)*gray/255.;
        else if(op==8)v=gray>=a.x*2.55?cb:ca;
        else if(op==9||op==10){
          const int matrix[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
          float shift=(float(matrix[(q.y%4)*4+q.x%4])-7.5)*a.y/1600.;
          v=floor(rgb*(a.x-1.)/255.+shift+.5)*255./(a.x-1.);
        }else if(op==11)v=(vec3(gray)+(rgb-gray)*a.z/100.-128.)*(1.+a.y/100.)+128.+a.x*2.55;
        else if(op==12){
          float mean=(rgb.r+rgb.g+rgb.b)/3.;
          v=vec3(mean)+(rgb-mean)*b.x+(rgb.brg-rgb.gbr)*b.y/sqrt(3.);
        }
        return vec4(rgb+(v-rgb)*b.w/100.,s.a);
      }
      if(op==13||op==14){
        vec4 f=vec4(texelFetch(other,q,0));
        if(op==14){
          float m=f.a/255.;
          if(mode==1||mode==3)m*=dot(f.rgb,vec3(.2126,.7152,.0722))/255.;
          return vec4(rgb,s.a*(mode>=2?1.-m:m));
        }
        float t=f.a*a.x/25500.,d=s.a/255.,alpha=t+(1.-t)*d;
        if(alpha==0.)return vec4(0);
        vec3 m=f.rgb;
        if(mode==1)m=rgb*f.rgb/255.;
        if(mode==2)m=255.-(255.-rgb)*(255.-f.rgb)/255.;
        if(mode==3)m=min(vec3(255.),rgb+f.rgb);
        if(mode==4)m=abs(rgb-f.rgb);
        return vec4((t*((1.-d)*f.rgb+d*m)+(1.-t)*d*rgb)/alpha,alpha*255.);
      }
      if(op==15)return src((q*ivec2(a.xy))%size);
      if(op==16){
        ivec2 cells=ivec2(a.xy);
        return src((q+ivec2(int(a.z)%cells.x,(int(a.z)/cells.x)%cells.y)*size)/cells);
      }
      if(op==17){
        ivec2 xy=q-ivec2(a.xy);
        if(mode==1&&(any(lessThan(xy,ivec2(0)))||any(greaterThanEqual(xy,size))))return vec4(0);
        return src(ivec2(mod(vec2(xy),dim)));
      }
      if(op==18){
        ivec2 xy=q;
        if(mode==4||(mode==0&&2*q.x>=size.x)||(mode==1&&2*q.x<size.x))xy.x=size.x-1-q.x;
        if(mode==5||(mode==2&&2*q.y>=size.y)||(mode==3&&2*q.y<size.y))xy.y=size.y-1-q.y;
        return src(xy);
      }
      if(op==19)return src(q-q%int(a.x));
      if(op==20){
        vec2 v=delta*100./a.z;
        ivec2 xy=ivec2(floor(vec2(dot(v,b.xy),dot(v,vec2(-b.y,b.x)))+dim*.5));
        if(any(lessThan(xy,ivec2(0)))||any(greaterThanEqual(xy,size)))return vec4(0);
        return src(xy);
      }
      if(op==21){
        float shift=floor(sin(6.28318530718*(float(q.y)/a.x+a.y/360.))*a.z+.5);
        return src(ivec2(int(mod(float(q.x)+shift,dim.x)),q.y));
      }
      if(op==22){
        if(s.a>0.)return s;
        int r=int(a.x);
        for(int y=max(q.y-r,0);y<=min(q.y+r,size.y-1);y++)
          for(int x=max(q.x-r,0);x<=min(q.x+r,size.x-1);x++)
            if(src(ivec2(x,y)).a>0.)return vec4(ca,255);
        return vec4(0);
      }
      if(op==23){
        float strength=a.x/100.;
        vec2 centered=p/dim-.5;
        if(mode==0)rgb*=1.-strength*min(1.,2.*dot(centered,centered));
        if(mode==1&&q.y%2==1)rgb*=1.-strength;
        if(mode==2){
          int offset=int(floor(strength*8.+.5));
          rgb.r=src(ivec2(max(0,q.x-offset),q.y)).r;
          rgb.b=src(ivec2(min(size.x-1,q.x+offset),q.y)).b;
        }
        return vec4(rgb,s.a);
      }
      float distanceRatio=max(0.,1.-length(delta)/(shortest*a.z/100.));
      return vec4(rgb*(b.z/100.+distanceRatio*distanceRatio*a.w/100.*ca/255.),s.a);
    }
    void main(){result=uvec4(roundEven(clamp(pixel(ivec2(gl_FragCoord.xy)),0.,255.)));}
    `);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);gl.disable(gl.DITHER);
    this.u={};
    for(const name of ['op','mode','a','b','ca','cb','size','source','other'])
      this.u[name]=gl.getUniformLocation(program,name);
    gl.uniform1i(this.u.source,0);gl.uniform1i(this.u.other,1);
    this.framebuffer=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.framebuffer);
    this.resize(1,1);this.empty=this.take();
    // A WebView can advertise WebGL 2 and silently return zeroes from
    // integer framebuffers. Exercise a generated surface, a CPU upload
    // and a chained blend before accepting any project textures.
    try{this.verifyPixels();}
    catch(error){this.dispose();throw error;}
  }
  verifyPixels(){
    this.resize(8,4);
    const flat=this.run({type:'flat',p:{color:'#5829ce'}},[]);
    const overlay=new Uint8ClampedArray(8*4*4);
    for(let i=0;i<overlay.length;i+=8)overlay.set([217,104,32,255],i);
    const blend=this.run({type:'blend',p:{mode:'Normal',opacity:100}},[flat,overlay]);
    const expected=[217,104,32,255,88,41,206,255];
    const pixels=this.read(blend);
    this.release(flat);this.release(blend);
    if(!pixels.every((x,i)=>x===expected[i%8]))throw Error('GPU pixel verification failed');
  }
  resize(w,h){
    if(w===this.w&&h===this.h)return;
    this.trim(0);this.w=w;this.h=h;
    this.gl.viewport(0,0,w,h);this.gl.uniform2i(this.u.size,w,h);
  }
  take(){
    if(this.free.length){this.reused++;return this.free.pop();}
    const gl=this.gl,texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8UI,this.w,this.h);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    return {texture,width:this.w,height:this.h,byteLength:this.w*this.h*4};
  }
  get pooled(){return this.free.length*this.w*this.h*4;}
  trim(max){while(this.free.length&&this.pooled>max)this.gl.deleteTexture(this.free.pop().texture);}
  release(t){
    if(this.free.length<3&&this.w===t.width&&this.h===t.height)this.free.push(t);
    else this.gl.deleteTexture(t.texture);
  }
  attach(t){
    const gl=this.gl;
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.texture,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer unavailable');
  }
  read(t){
    const gl=this.gl,bytes=new Uint8Array(t.byteLength);
    this.attach(t);
    gl.readPixels(0,0,t.width,t.height,gl.RGBA_INTEGER,gl.UNSIGNED_BYTE,bytes);
    this.check();return new Uint8ClampedArray(bytes.buffer);
  }
  check(){if(this.gl.isContextLost()||this.gl.getError()!==this.gl.NO_ERROR)throw Error('WebGL context or rendering error');}
  run(node,inputs){
    const gl=this.gl,u=this.u,p=node.p,t=node.type,dest=this.take(),temporary=[];
    this.attach(dest);
    for(let i=0;i<2;i++){
      gl.activeTexture(gl.TEXTURE0+i);
      const src=inputs[i]||this.empty;
      const tex=src.texture?src:this.take();
      gl.bindTexture(gl.TEXTURE_2D,tex.texture);
      if(!src.texture){
        gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,this.w,this.h,gl.RGBA_INTEGER,gl.UNSIGNED_BYTE,new Uint8Array(src.buffer,src.byteOffset,src.byteLength));
        temporary.push(tex);
      }
    }
    const choice=Object.entries(Registry.types[t].params).find(([,v])=>v.options);
    gl.uniform1i(u.mode,choice?choice[1].options.indexOf(p[choice[0]]):0);
    gl.uniform1i(u.op,TextureGraph.ops.indexOf(t));
    const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
    gl.uniform3fv(u.ca,rgb(p.color||p.a||p.top||'#000000'));
    gl.uniform3fv(u.cb,rgb(p.b||p.bottom||'#ffffff'));
    const rad=(p.angle||0)*Math.PI/180;
    gl.uniform4f(u.b,Math.cos(rad),Math.sin(rad),p.ambient||0,p.mix??100);
    // Uniform slots follow the named parameters of each operation.
    const slots=TextureGraph.parameters[t]||[];
    gl.uniform4fv(u.a,[0,1,2,3].map(i=>p[slots[i]]??0));
    gl.drawArrays(gl.TRIANGLES,0,3);this.check();
    temporary.forEach(tex=>this.release(tex));
    return dest;
  }
  dispose(){this.gl.getExtension('WEBGL_lose_context')?.loseContext();}
}
