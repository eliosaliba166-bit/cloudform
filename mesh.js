(function(root,factory){
  if(typeof module==='object'&&module.exports) module.exports=factory(require('./geometry.js'),require('./surface.js'));
  else root.CloudMesh=factory(root.Cloudform,root.CloudSurface);
})(typeof globalThis!=='undefined'?globalThis:this,function(G,Surface){
  'use strict';
  // Build a watertight surface from the intersection of the two silhouette volumes.
  function build(front,side,step,method){return Surface.build(front,side,step,method);}
  function softwareRenderer(name){
    return typeof name==='string'&&/swiftshader|llvmpipe|softpipe|swrast|software rasterizer|microsoft basic render|\bwarp\b/i.test(name);
  }
  function shouldFallback(intervals){
    return intervals.length>=12&&intervals.slice(-12).filter(ms=>ms>100&&ms<1000).length>=9;
  }
  function renderer({allowPerformanceCaveat=false}={}){
    const canvas=document.createElement('canvas');
    // Let the browser reject a severely slow software context and use the 2D renderer.
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true,
      failIfMajorPerformanceCaveat:!allowPerformanceCaveat});
    if(!gl) return null;
    // Some browsers still return a software context despite the caveat flag.
    // Inspect only for known software drivers and keep the name on this device.
    if(!allowPerformanceCaveat){
      const info=gl.getExtension('WEBGL_debug_renderer_info');
      if(info&&softwareRenderer(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))){
        gl.getExtension('WEBGL_lose_context')?.loseContext();return null;
      }
    }
    const vertex=`
      attribute vec3 position; attribute vec3 normal;
      uniform vec2 rotation; uniform vec2 scale; uniform float tilt;
      varying vec3 n; varying vec3 local; varying vec3 view;
      void main(){
        float c=rotation.x,s=rotation.y;
        vec3 p=vec3(position.x*c+position.z*s,position.y,-position.x*s+position.z*c);
        vec3 normalRot=vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c);
        float ct=cos(tilt),st=sin(tilt);
        vec3 q=vec3(p.x,p.y*ct-p.z*st,p.y*st+p.z*ct);
        n=normalize(vec3(normalRot.x,normalRot.y*ct-normalRot.z*st,normalRot.y*st+normalRot.z*ct));
        local=position; view=q;
        float perspective=1./(1.-q.z*.10*step(.001,abs(tilt)));
        gl_Position=vec4(q.x*scale.x*perspective,q.y*scale.y*perspective,-q.z*.42,1.);
      }`;
    const fragment=`
      precision mediump float;
      varying vec3 n; varying vec3 local; varying vec3 view;
      uniform vec3 low; uniform vec3 mid; uniform vec3 high;
      void main(){
        vec3 N=normalize(n), L=normalize(vec3(-.55,.83,.68)), V=vec3(0.,0.,1.);
        float diffuse=max(dot(N,L),0.);
        float fres=pow(1.-max(dot(N,V),0.),3.);
        float spec=pow(max(dot(N,normalize(L+V)),0.),38.);
        float bounce=max(dot(N,normalize(vec3(.75,-.25,.45))),0.);
        float glaze=.5+.5*sin(local.x*2.1+local.y*1.4+local.z*2.4);
        float light=clamp(.13+diffuse*.70+bounce*.12+glaze*.035,0.,1.);
        vec3 color=mix(low,mid,smoothstep(.02,.75,light));
        color=mix(color,high,clamp(spec*.75+fres*.20+smoothstep(.66,1.,light)*.22,0.,.88));
        color=mix(color,vec3(.56,.65,.92),fres*.10);
        // A warm key above the glaze and a narrow gilt line around the foot.
        color*=clamp(.91+.15*local.y-.065*local.x,.72,1.06);
        float gilt=1.-smoothstep(.008,.025,abs(local.y+.54));
        float groove=1.-smoothstep(.009,.025,abs(local.y+.575));
        color=mix(color,color*.66,groove*.65);
        color=mix(color,vec3(.98,.75,.43),gilt*.48);
        float contour=(local.y*1.15+local.x*.30+local.z*.18+.07*sin(local.x*3.+local.z*2.))*10.;
        float band=fract(contour);
        float cut=1.-smoothstep(.015,.075,abs(band-.5));
        float lip=1.-smoothstep(.015,.065,abs(band-.40));
        float facing=smoothstep(.12,.60,max(N.z,0.));
        color=mix(mix(color,low,cut*.055*facing),high,lip*.03*facing);
        gl_FragColor=vec4(color,1.);
      }`;
    function shader(type,source){
      const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
      return sh;
    }
    try{
      const program=gl.createProgram();
      gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
      gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return null;
      gl.useProgram(program);
      const pos=gl.createBuffer(), norm=gl.createBuffer(), index=gl.createBuffer();
      const uniform=name=>gl.getUniformLocation(program,name);
      const u={rotation:uniform('rotation'),scale:uniform('scale'),tilt:uniform('tilt'),low:uniform('low'),mid:uniform('mid'),high:uniform('high')};
      const attr=(name,buffer)=>{const a=gl.getAttribLocation(program,name);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,0,0);};
      attr('position',pos);attr('normal',norm);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
      let count=0;
      return {
        onContextLost(callback){canvas.addEventListener('webglcontextlost',callback,{once:true});},
        upload(mesh){
          gl.bindBuffer(gl.ARRAY_BUFFER,pos);gl.bufferData(gl.ARRAY_BUFFER,mesh.positions,gl.STATIC_DRAW);
          gl.bindBuffer(gl.ARRAY_BUFFER,norm);gl.bufferData(gl.ARRAY_BUFFER,mesh.normals,gl.STATIC_DRAW);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
          count=mesh.indices.length;
        },
        draw(angle,palette,width,height,scale,tilt=0){
          if(gl.isContextLost()) return null;
          if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
          gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
          gl.enable(gl.DEPTH_TEST);gl.useProgram(program);
          const a=angle*Math.PI/180;
          gl.uniform2f(u.rotation,Math.cos(a),Math.sin(a));
          gl.uniform1f(u.tilt,tilt);
          gl.uniform2f(u.scale,24*scale*2/width,24*scale*2/height);
          [u.low,u.mid,u.high].forEach((loc,i)=>{
            const h=parseInt(palette[i].slice(1),16);
            gl.uniform3f(loc,((h>>16)&255)/255,((h>>8)&255)/255,(h&255)/255);
          });
          gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
          return canvas;
        },
        readMask(angle){
          const size=392, data=new Uint8Array(size*size*4), mask=G.emptyMask();
          this.draw(angle,['#222222','#888888','#ffffff'],size,size,8);
          gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,data);
          for(let y=0;y<G.N;y++) for(let x=0;x<G.N;x++){
            let hits=0;
            for(const dy of [-2,-1,1,2]){
              const px=4+x*8, py=size-1-(20+y*8+dy);
              if(px>=0&&px<size&&py>=0&&py<size&&data[(py*size+px)*4+3]>100) hits++;
            }
            if(hits>=2) mask[y*G.N+x]=1;
          }
          return mask;
        },
        destroy(){
          const extension=gl.getExtension('WEBGL_lose_context');
          if(extension) extension.loseContext();
        }
      };
    }catch(_){return null;}
  }
  return {build,renderer,softwareRenderer,shouldFallback};
});
