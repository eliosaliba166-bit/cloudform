// A flat-printing base with two perpendicular pairs of screen posts.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudShadowStand=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function build(){
    // Boxes use printer coordinates in millimetres. Cuts are shallow alignment marks.
    const solids=[[-80,80,-80,80,0,4],
      [57,65,-65,-57,4,96],[57,65,57,65,4,96],[-65,-57,57,65,4,96]];
    const cuts=[];
    for(const x of [-1,1])for(const y of [-1,1]){
      const range=(a,b,s)=>s>0?[a,b]:[-b,-a];
      for(const [xr,yr] of [[range(36,43,x),range(42,43,y)],[range(42,43,x),range(36,43,y)]])
        cuts.push([ ...xr,...yr,3.3,4 ]);
    }
    const boxes=[...solids,...cuts];
    const axes=[0,2,4].map(a=>[...new Set(boxes.flatMap(b=>[b[a],b[a+1]]))].sort((a,b)=>a-b));
    const [xs,ys,zs]=axes,nx=xs.length-1,ny=ys.length-1,nz=zs.length-1;
    const filled=new Uint8Array(nx*ny*nz),index=(x,y,z)=>x+nx*(y+ny*z);
    const inside=(b,x,y,z)=>x>b[0]&&x<b[1]&&y>b[2]&&y<b[3]&&z>b[4]&&z<b[5];
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
      const a=(xs[x]+xs[x+1])/2,b=(ys[y]+ys[y+1])/2,c=(zs[z]+zs[z+1])/2;
      if(solids.some(box=>inside(box,a,b,c))&&!cuts.some(box=>inside(box,a,b,c)))filled[index(x,y,z)]=1;
    }
    const occupied=(x,y,z)=>x>=0&&x<nx&&y>=0&&y<ny&&z>=0&&z<nz&&filled[index(x,y,z)];
    const positions=[],indices=[],vertices=new Map();
    function vertex(x,y,z){
      const key=[x,y,z].join('/');if(vertices.has(key))return vertices.get(key);
      const i=positions.length/3;vertices.set(key,i);
      // Convert printer Z-up to the game’s Y-up coordinates for the STL encoder.
      positions.push(x,z,-y);return i;
    }
    function face(points){const [a,b,c,d]=points.map(p=>vertex(...p));indices.push(a,b,c,a,c,d);}
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
      if(!occupied(x,y,z))continue;
      const a=xs[x],b=xs[x+1],c=ys[y],d=ys[y+1],e=zs[z],f=zs[z+1];
      if(!occupied(x-1,y,z))face([[a,c,e],[a,c,f],[a,d,f],[a,d,e]]);
      if(!occupied(x+1,y,z))face([[b,c,e],[b,d,e],[b,d,f],[b,c,f]]);
      if(!occupied(x,y-1,z))face([[a,c,e],[b,c,e],[b,c,f],[a,c,f]]);
      if(!occupied(x,y+1,z))face([[a,d,e],[a,d,f],[b,d,f],[b,d,e]]);
      if(!occupied(x,y,z-1))face([[a,c,e],[a,d,e],[b,d,e],[b,c,e]]);
      if(!occupied(x,y,z+1))face([[a,c,f],[b,c,f],[b,d,f],[a,d,f]]);
    }
    return {positions:new Float32Array(positions),indices:new Uint32Array(indices)};
  }
  return {build};
});
