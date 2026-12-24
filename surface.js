(function(root,factory){
  if(typeof module==='object'&&module.exports) module.exports=factory(require('./geometry.js'));
  else root.CloudSurface=factory(root.Cloudform);
})(typeof globalThis!=='undefined'?globalThis:this,function(G){
  'use strict';
  // Smooth signed distances keep the two projected outlines while rounding the surface.
  function distanceField(mask,softness){
    const pad=3,n=G.N+pad*2, count=n*n, inside=new Uint8Array(count);
    for(let y=0;y<G.N;y++) for(let x=0;x<G.N;x++) inside[(y+pad)*n+x+pad]=mask[y*G.N+x];
    function transform(value){
      const d=new Float32Array(count);
      for(let i=0;i<count;i++) d[i]=inside[i]===value?0:1000;
      const diag=Math.SQRT2;
      for(let y=1;y<n;y++) for(let x=1;x<n-1;x++){
        const i=y*n+x;
        d[i]=Math.min(d[i],d[i-1]+1,d[i-n]+1,d[i-n-1]+diag,d[i-n+1]+diag);
      }
      for(let y=n-2;y>=0;y--) for(let x=n-2;x>0;x--){
        const i=y*n+x;
        d[i]=Math.min(d[i],d[i+1]+1,d[i+n]+1,d[i+n+1]+diag,d[i+n-1]+diag);
      }
      return d;
    }
    const toIn=transform(1),toOut=transform(0),raw=new Float32Array(count);
    for(let i=0;i<count;i++) raw[i]=inside[i]?toOut[i]-.5:.5-toIn[i];
    const tmp=new Float32Array(count),smooth=new Float32Array(count);
    for(let y=1;y<n-1;y++) for(let x=1;x<n-1;x++){
      const i=y*n+x;tmp[i]=(raw[i-1]+2*raw[i]+raw[i+1])/4;
    }
    for(let y=1;y<n-1;y++) for(let x=1;x<n-1;x++){
      const i=y*n+x;smooth[i]=raw[i]*(1-softness)+(tmp[i-n]+2*tmp[i]+tmp[i+n])/4*softness;
    }
    return (x,y)=>{
      x=Math.max(1,Math.min(n-2.001,x+pad));y=Math.max(1,Math.min(n-2.001,y+pad));
      const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,i=b*n+a;
      return (smooth[i]*(1-u)+smooth[i+1]*u)*(1-v)+(smooth[i+n]*(1-u)+smooth[i+n+1]*u)*v;
    };
  }
  // A conforming tetrahedral surface is used for export when a surface-net cell is ambiguous.
  function tetraSurface(field,m,origin,step){
    const mm=m*m,positions=[],indices=[],edgeVertices=new Map();
    const tetrahedra=[[0,1,3,7],[0,3,2,7],[0,2,6,7],[0,6,4,7],[0,4,5,7],[0,5,1,7]];
    const offsets=[0,1,m,m+1,mm,mm+1,mm+m,mm+m+1];
    // Keep intersections away from grid corners after float32 conversion.
    for(let i=0;i<field.length;i++)if(Math.abs(field[i])<.04)field[i]=field[i]<0?-.04:.04;
    function grid(id){return [id%m,Math.floor(id/mm),Math.floor(id/m)%m];}
    function edge(a,b){
      const key=Math.min(a,b)*field.length+Math.max(a,b);
      if(edgeVertices.has(key))return edgeVertices.get(key);
      const A=grid(a),B=grid(b),t=field[a]/(field[a]-field[b]);
      const x=origin+(A[0]+t*(B[0]-A[0]))*step,y=origin+(A[1]+t*(B[1]-A[1]))*step,z=origin+(A[2]+t*(B[2]-A[2]))*step;
      const index=positions.length/3;positions.push((x-24)/24,(22-y)/24,(z-24)/24);edgeVertices.set(key,index);return index;
    }
    function triangle(a,b,c,d){
      const A=a*3,B=b*3,C=c*3,u=[positions[B]-positions[A],positions[B+1]-positions[A+1],positions[B+2]-positions[A+2]],
        v=[positions[C]-positions[A],positions[C+1]-positions[A+1],positions[C+2]-positions[A+2]];
      const dot=(u[1]*v[2]-u[2]*v[1])*d[0]+(u[2]*v[0]-u[0]*v[2])*d[1]+(u[0]*v[1]-u[1]*v[0])*d[2];
      if(dot<0)indices.push(a,c,b);else indices.push(a,b,c);
    }
    for(let y=0;y<m-1;y++)for(let z=0;z<m-1;z++)for(let x=0;x<m-1;x++){
      const base=x+m*z+mm*y,sign=field[base]>0;
      if(offsets.every(o=>(field[base+o]>0)===sign))continue;
      for(const tet of tetrahedra){
        const ids=tet.map(k=>base+offsets[k]),inside=ids.filter(i=>field[i]>0),outside=ids.filter(i=>field[i]<0);
        if(!inside.length||!outside.length)continue;
        const center=list=>list.reduce((s,id)=>{const p=grid(id);return s.map((v,k)=>v+p[k]/list.length);},[0,0,0]);
        const a=center(inside),b=center(outside),direction=[b[0]-a[0],a[1]-b[1],b[2]-a[2]];
        if(inside.length===1||outside.length===1){
          const one=inside.length===1?inside[0]:outside[0],others=inside.length===1?outside:inside;
          triangle(...others.map(i=>edge(one,i)),direction);
        }else{
          const [a,b]=inside,[c,d]=outside,p=edge(a,c),q=edge(a,d),r=edge(b,c),s=edge(b,d);
          triangle(p,r,q,direction);triangle(q,r,s,direction);
        }
      }
    }
    return {positions:new Float32Array(positions),indices:new Uint32Array(indices)};
  }
  function build(front,side,step=.75,method='nets'){
    // The moving Canvas preview uses a coarser net. Exports retain their fine surface.
    if(step!==.75&&step!==1&&!(step===1.5&&method==='nets'))throw Error('Unsupported surface resolution');
    if(method!=='nets'&&method!=='tetra')throw Error('Unsupported surface method');
    const frontD=distanceField(front,.9),sideD=distanceField(side,.25);
    // Shallow, flowing flutes give the cast surface a tactile ceramic finish.
    // Fade at the top and foot to keep the projected outline stable.
    function flute(x,y,z){
      const fade=Math.max(0,Math.min(1,(y-6)/4,(38-y)/4));
      if(!fade)return 0;
      const phase=x*.73+z*.51+y*.23+1.35*Math.sin(y*.115+z*.09);
      return .055*fade*fade*(3-2*fade)*Math.pow(.5+.5*Math.cos(phase),3);
    }
    const origin=-2.25,m=Math.ceil(52.5/step)+1,c=m-1,mm=m*m;
    const field=new Float32Array(m*mm),cell=new Int32Array(c*c*c);cell.fill(-1);
    const frontTable=new Float32Array(m*m),sideTable=new Float32Array(m*m);
    for(let y=0;y<m;y++) for(let x=0;x<m;x++){
      frontTable[y*m+x]=frontD(origin+x*step,origin+y*step);
      sideTable[y*m+x]=sideD(origin+x*step,origin+y*step);
    }
    for(let y=0;y<m;y++) for(let z=0;z<m;z++) for(let x=0;x<m;x++){
      const a=frontTable[y*m+x],b=sideTable[y*m+z],h=Math.max(1.15-Math.abs(a-b),0);
      field[x+m*z+mm*y]=Math.min(a,b)-h*h/(4*1.15)-
        flute(origin+x*step,origin+y*step,origin+z*step);
    }
    if(method==='tetra')return tetraSurface(field,m,origin,step);
    const edges=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
    const positions=[],normals=[],indices=[],f=new Float32Array(8);
    const cellAt=(x,y,z)=>x+c*(z+c*y);
    for(let y=0;y<c;y++) for(let z=0;z<c;z++) for(let x=0;x<c;x++){
      const base=x+m*z+mm*y;
      let bits=0;
      for(let k=0;k<8;k++){
        f[k]=field[base+(k&1)+((k>>1)&1)*m+((k>>2)&1)*mm];
        if(f[k]>0)bits|=1<<k;
      }
      if(bits===0||bits===255)continue;
      let u=0,v=0,w=0,hits=0;
      for(const [a,b] of edges) if((f[a]>0)!==(f[b]>0)){
        const t=f[a]/(f[a]-f[b]);
        u+=(a&1)+t*((b&1)-(a&1));
        w+=((a>>1)&1)+t*(((b>>1)&1)-((a>>1)&1));
        v+=((a>>2)&1)+t*(((b>>2)&1)-((a>>2)&1));hits++;
      }
      u/=hits;v/=hits;w/=hits;
      const px=origin+(x+u)*step,py=origin+(y+v)*step,pz=origin+(z+w)*step;
      // Sample a wider neighborhood for lighting to avoid grid-aligned bands.
      const a=frontD(px,py),b=sideD(pz,py),weight=Math.max(0,Math.min(1,.5+.5*(b-a)/1.15));
      const d=1.5,dx=weight*(frontD(px+d,py)-frontD(px-d,py))-
        (flute(px+d,py,pz)-flute(px-d,py,pz));
      const dz=(1-weight)*(sideD(pz+d,py)-sideD(pz-d,py))-
        (flute(px,py,pz+d)-flute(px,py,pz-d));
      const dy=weight*(frontD(px,py+d)-frontD(px,py-d))+(1-weight)*(sideD(pz,py+d)-sideD(pz,py-d))-
        (flute(px,py+d,pz)-flute(px,py-d,pz));
      const len=Math.hypot(dx,dy,dz)||1;
      cell[cellAt(x,y,z)]=positions.length/3;
      positions.push((px-24)/24,(22-py)/24,(pz-24)/24);
      normals.push(-dx/len,dy/len,-dz/len);
    }
    function quad(a,b,d,e,reverse){
      if(a<0||b<0||d<0||e<0)return;
      if(reverse)indices.push(a,d,b,a,e,d);
      else indices.push(a,b,d,a,d,e);
    }
    const at=(x,y,z)=>cell[cellAt(x,y,z)];
    for(let y=1;y<c;y++) for(let z=1;z<c;z++) for(let x=1;x<c;x++){
      const i=x+m*z+mm*y, positive=field[i]>0;
      if(positive!==(field[i+1]>0))quad(at(x,y-1,z-1),at(x,y-1,z),at(x,y,z),at(x,y,z-1),positive);
      if(positive!==(field[i+mm]>0))quad(at(x-1,y,z-1),at(x,y,z-1),at(x,y,z),at(x-1,y,z),positive);
      if(positive!==(field[i+m]>0))quad(at(x-1,y-1,z),at(x-1,y,z),at(x,y,z),at(x,y-1,z),positive);
    }
    if(positions.length/3>65535)throw Error('Surface exceeds WebGL index limit');
    return {positions:new Float32Array(positions),normals:new Float32Array(normals),indices:new Uint16Array(indices)};
  }
  return {build};
});
