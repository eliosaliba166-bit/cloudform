// Canvas rasterizer for devices without a suitable WebGL context.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudSoftware=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
function createRasterizer(width=408,height=294){
  const pixels=new Uint8ClampedArray(width*height*4),depth=new Float32Array(width*height);
  let vertices=new Float32Array(0),contours=new Float32Array(0),facing=new Float32Array(0);
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const norm=(x,y,z)=>{const d=Math.hypot(x,y,z)||1;return [x/d,y/d,z/d];};
  const L=norm(-.55,.83,.68),H=norm(L[0],L[1],L[2]+1),B=norm(.75,-.25,.45);
  return {width,height,pixels,draw(mesh,angle,palette,tilt=.24,silhouette=false){
    const count=mesh.positions.length/3;
    if(vertices.length<count*6)vertices=new Float32Array(count*6);
    if(contours.length<count)contours=new Float32Array(count);
    if(facing.length<count)facing=new Float32Array(count);
    pixels.fill(0);depth.fill(-Infinity);
    const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),ct=Math.cos(tilt),st=Math.sin(tilt);
    const colors=palette.map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
    const scale=width/68*24,ox=width/2,oy=height*22/49;
    for(let i=0;i<count;i++){
      const j=i*3,k=i*6,x=mesh.positions[j],y=mesh.positions[j+1],z=mesh.positions[j+2];
      const px=x*c+z*s,pz=-x*s+z*c,qy=y*ct-pz*st,qz=y*st+pz*ct;
      const perspective=tilt?1/(1-qz*.10):1;
      vertices[k]=ox+px*scale*perspective;vertices[k+1]=oy-qy*scale*perspective;vertices[k+2]=qz;
      if(silhouette)continue;
      const nx=mesh.normals[j]*c+mesh.normals[j+2]*s;
      const nz0=-mesh.normals[j]*s+mesh.normals[j+2]*c;
      const ny=mesh.normals[j+1]*ct-nz0*st,nz=mesh.normals[j+1]*st+nz0*ct;
      facing[i]=smooth(.12,.60,Math.max(0,nz));
      const diffuse=Math.max(0,nx*L[0]+ny*L[1]+nz*L[2]);
      const fres=(1-Math.max(0,nz))**3;
      const spec=Math.max(0,nx*H[0]+ny*H[1]+nz*H[2])**38;
      const bounce=Math.max(0,nx*B[0]+ny*B[1]+nz*B[2]);
      const glaze=.5+.5*Math.sin(x*2.1+y*1.4+z*2.4);
      const light=clamp(.13+diffuse*.70+bounce*.12+glaze*.035);
      const foot=clamp(.91+.15*y-.065*x);
      const gilt=(1-smooth(.008,.025,Math.abs(y+.54)))*.48;
      const groove=(1-smooth(.009,.025,Math.abs(y+.575)))*.65;
      contours[i]=(y*1.15+x*.30+z*.18+.07*Math.sin(x*3+z*2))*10;
      for(let ch=0;ch<3;ch++){
        let col=mix(colors[0][ch],colors[1][ch],smooth(.02,.75,light));
        col=mix(col,colors[2][ch],Math.min(.88,spec*.75+fres*.20+smooth(.66,1,light)*.22));
        col=mix(col,[143,166,235][ch],fres*.10);
        col*=foot;col*=1-groove*.34;col=mix(col,[250,191,110][ch],gilt);
        vertices[k+3+ch]=col;
      }
    }
    const ids=mesh.indices;
    for(let i=0;i<ids.length;i+=3){
      const a=ids[i]*6,b=ids[i+1]*6,c=ids[i+2]*6;
      const ax=vertices[a],ay=vertices[a+1],bx=vertices[b],by=vertices[b+1],cx=vertices[c],cy=vertices[c+1];
      const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
      if(Math.abs(det)<1e-8)continue;
      const inv=1/det,x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(width-1,Math.ceil(Math.max(ax,bx,cx)));
      const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(height-1,Math.ceil(Math.max(ay,by,cy)));
      const daX=(by-cy)*inv,daY=(cx-bx)*inv,dbX=(cy-ay)*inv,dbY=(ax-cx)*inv;
      for(let y=y0;y<=y1;y++){
        let u=daX*(x0+.5-cx)+daY*(y+.5-cy),v=dbX*(x0+.5-cx)+dbY*(y+.5-cy);
        for(let x=x0;x<=x1;x++,u+=daX,v+=dbX){
          const w=1-u-v;if(u<0||v<0||w<0)continue;
          const p=(y*width+x)*4;
          if(silhouette){pixels[p+3]=255;continue;}
          const z=u*vertices[a+2]+v*vertices[b+2]+w*vertices[c+2],n=y*width+x;
          if(z<depth[n])continue;depth[n]=z;
          const contour=u*contours[ids[i]]+v*contours[ids[i+1]]+w*contours[ids[i+2]];
          const band=contour-Math.floor(contour);
          const face=u*facing[ids[i]]+v*facing[ids[i+1]]+w*facing[ids[i+2]];
          const cut=(1-smooth(.015,.075,Math.abs(band-.5)))*.055*face;
          const lip=(1-smooth(.015,.065,Math.abs(band-.40)))*.03*face;
          for(let ch=0;ch<3;ch++){
            const color=u*vertices[a+3+ch]+v*vertices[b+3+ch]+w*vertices[c+3+ch];
            pixels[p+ch]=mix(mix(color,colors[0][ch],cut),colors[2][ch],lip);
          }
          pixels[p+3]=255;
        }
      }
    }
    return pixels;
  }};
}
// Resolve a 2× raster in premultiplied alpha space to keep transparent edges clean.
function resolve2x(source,width,height){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||source.length!==width*height*16)
    throw Error('Invalid supersampled raster');
  const out=new Uint8ClampedArray(width*height*4),stride=width*8,offsets=[0,4,stride,stride+4];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=y*2*stride+x*8,o=(y*width+x)*4;
    let alpha=0,r=0,g=0,b=0;
    for(const offset of offsets){const p=i+offset,a=source[p+3];alpha+=a;r+=source[p]*a;g+=source[p+1]*a;b+=source[p+2]*a;}
    if(alpha){out[o]=r/alpha;out[o+1]=g/alpha;out[o+2]=b/alpha;out[o+3]=alpha/4;}
  }
  return out;
}
function renderer({width=408,height=294,supersample=false}={}){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const tile=document.createElement('canvas'),raster=createRasterizer(width*(supersample?2:1),height*(supersample?2:1)),tileCtx=tile.getContext('2d');
  tile.width=width;tile.height=height;
  const image=tileCtx.createImageData(tile.width,tile.height);let mesh,shadowMesh;
  return {
    upload(value,shadow=value){mesh=value;shadowMesh=shadow;},
    draw(angle,palette,width,height,scale,tilt=0){
      if(!mesh)return null;
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
      const pixels=raster.draw(tilt===0?shadowMesh:mesh,angle,palette,tilt,tilt===0);
      image.data.set(supersample?resolve2x(pixels,tile.width,tile.height):pixels);tileCtx.putImageData(image,0,0);
      ctx.clearRect(0,0,width,height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      ctx.drawImage(tile,width/2-34*scale,height/2-22*scale,68*scale,49*scale);
      return canvas;
    },
    destroy(){mesh=null;}
  };
}
return {createRasterizer,resolve2x,renderer};
});
