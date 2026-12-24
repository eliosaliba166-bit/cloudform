const test=require('node:test'),assert=require('node:assert/strict');
const model=require('./model-export.js'),G=require('./geometry.js'),mesh=require('./mesh.js');
const tetra=()=>({positions:new Float32Array([0,0,0,1,0,0,0,1,0,0,0,1]),
  indices:new Uint16Array([0,2,1,0,1,3,0,3,2,1,2,3])});
test('binary STL has millimetre coordinates, outward normals and exact records',()=>{
  const data=model.encode(tetra(),80),view=new DataView(data);
  assert.equal(data.byteLength,84+4*50);assert.equal(view.getUint32(80,true),4);
  let volume=0,max=0,minZ=Infinity;
  for(let i=0;i<4;i++){
    const offset=84+i*50,values=Array.from({length:12},(_,j)=>view.getFloat32(offset+4*j,true));
    assert.ok(values.every(Number.isFinite));assert.ok(Math.abs(Math.hypot(...values.slice(0,3))-1)<1e-6);
    assert.equal(view.getUint16(offset+48,true),0);
    const [a,b,c]=[values.slice(3,6),values.slice(6,9),values.slice(9,12)];
    max=Math.max(max,...[...a,...b,...c].map(Math.abs));minZ=Math.min(minZ,a[2],b[2],c[2]);
    volume+=a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]);
  }
  assert.equal(max,80);assert.equal(minZ,0);assert.ok(volume>0);
});
test('open, inconsistent, disconnected and invalid surfaces are rejected',()=>{
  const open=tetra();open.indices=open.indices.slice(0,9);assert.throws(()=>model.inspect(open),/open/);
  const flipped=tetra();[flipped.indices[0],flipped.indices[1]]=[flipped.indices[1],flipped.indices[0]];
  assert.throws(()=>model.inspect(flipped),/inconsistent/);
  const disconnected=tetra();disconnected.positions=new Float32Array([...disconnected.positions,...Array.from(tetra().positions,v=>v+3)]);
  disconnected.indices=new Uint16Array([...disconnected.indices,...Array.from(tetra().indices,v=>v+4)]);
  assert.throws(()=>model.inspect(disconnected),/separate/);
  assert.throws(()=>model.encode(tetra(),NaN),/size/);
});
test('all nine original sculptures have a single closed, consistently wound surface',()=>{
  for(let i=0;i<9;i++){
    const s=G.silhouettes(i),surface=mesh.build(s.front,s.side),info=model.inspect(surface);
    assert.ok(info.triangles>1000);assert.ok(model.encode(surface).byteLength>1000);
  }
});
test('all Matchday sculptures export, including ambiguous surface-net cells',()=>{
  const {specs}=require('./circuit.js');
  for(const spec of specs){
    const masks=G.customSilhouettes(spec),result=model.encodeSurface(masks.front,masks.side,mesh.build);
    const view=new DataView(result.data);
    assert.equal(result.data.byteLength,84+50*view.getUint32(80,true));
    assert.ok(view.getUint32(80,true)>1000);
    if(spec.name==='Matchday Cloud Pad')assert.equal(result.method,'tetrahedral');
  }
});
