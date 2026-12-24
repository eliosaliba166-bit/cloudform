// Export the same sculpture surface as a binary STL for a local slicer.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudModelExport=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function inspect(mesh){
    const p=mesh?.positions,f=mesh?.indices;
    if(!p||!f||p.length<12||p.length%3||f.length<3||f.length%3||f.length>750000)
      throw Error('The sculpture has no usable surface.');
    const n=p.length/3,parents=Int32Array.from({length:n},(_,i)=>i),used=new Uint8Array(n),edges=new Map();
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<p.length;i++){
      if(!Number.isFinite(p[i]))throw Error('The surface contains an invalid point.');
      const axis=i%3;min[axis]=Math.min(min[axis],p[i]);max[axis]=Math.max(max[axis],p[i]);
    }
    function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
    function join(a,b){parents[root(a)]=root(b);}
    let volume=0;
    for(let i=0;i<f.length;i+=3){
      const a=f[i],b=f[i+1],c=f[i+2];
      if(![a,b,c].every(v=>Number.isInteger(v)&&v>=0&&v<n)||a===b||b===c||c===a)
        throw Error('The surface contains an invalid triangle.');
      const A=a*3,B=b*3,C=c*3;
      const ux=p[B]-p[A],uy=p[B+1]-p[A+1],uz=p[B+2]-p[A+2];
      const vx=p[C]-p[A],vy=p[C+1]-p[A+1],vz=p[C+2]-p[A+2];
      if(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)<1e-12)
        throw Error('The surface contains a flat triangle.');
      volume+=p[A]*(p[B+1]*p[C+2]-p[B+2]*p[C+1])-p[A+1]*(p[B]*p[C+2]-p[B+2]*p[C])+p[A+2]*(p[B]*p[C+1]-p[B+1]*p[C]);
      used[a]=used[b]=used[c]=1;join(a,b);join(b,c);
      for(const [x,y] of [[a,b],[b,c],[c,a]]){
        const key=Math.min(x,y)*n+Math.max(x,y),edge=edges.get(key)||[0,0];
        edge[0]++;edge[1]+=x<y?1:-1;edges.set(key,edge);
      }
    }
    for(const [count,balance] of edges.values())if(count!==2||balance!==0)
      throw Error('The surface has open or inconsistent edges.');
    const components=new Set();for(let i=0;i<n;i++)if(used[i])components.add(root(i));
    if(components.size!==1)throw Error('The surface has separate pieces.');
    if(Math.abs(volume)<1e-9)throw Error('The surface has no enclosed volume.');
    return {min,max,reverse:volume<0,triangles:f.length/3};
  }
  function encode(mesh,size=80){
    if(!Number.isFinite(size)||size<=0||size>1000)throw Error('Invalid model size.');
    const info=inspect(mesh),{min,max,reverse,triangles}=info,p=mesh.positions,f=mesh.indices;
    const scale=size/Math.max(...max.map((v,i)=>v-min[i]));
    const cx=(min[0]+max[0])/2,cz=(min[2]+max[2])/2;
    // Rotate the game’s Y-up coordinates to the slicer’s Z-up build plate.
    function point(index){const i=index*3;return [(p[i]-cx)*scale,(-p[i+2]+cz)*scale,(p[i+1]-min[1])*scale];}
    const buffer=new ArrayBuffer(84+50*triangles),view=new DataView(buffer);
    const header='Cloudform sculpture | coordinates in millimetres';
    for(let i=0;i<header.length;i++)view.setUint8(i,header.charCodeAt(i));
    view.setUint32(80,triangles,true);
    for(let i=0;i<f.length;i+=3){
      const a=point(f[i]),b=point(f[i+(reverse?2:1)]),c=point(f[i+(reverse?1:2)]);
      const u=b.map((v,j)=>v-a[j]),v=c.map((x,j)=>x-a[j]);
      const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const length=Math.hypot(...normal),offset=84+50*(i/3);
      [...normal.map(x=>x/length),...a,...b,...c].forEach((x,j)=>view.setFloat32(offset+4*j,x,true));
      view.setUint16(offset+48,0,true);
    }
    return buffer;
  }
  function encodeSurface(front,side,build,size=80){
    try{return {data:encode(build(front,side,.75),size),method:'surface-net'};}
    catch(error){
      if(!/open or inconsistent edges|flat triangle|separate pieces/.test(error.message))throw error;
      return {data:encode(build(front,side,.75,'tetra'),size),method:'tetrahedral'};
    }
  }
  return {inspect,encode,encodeSurface};
});
