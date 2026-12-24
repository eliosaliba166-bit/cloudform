const test=require('node:test'),assert=require('node:assert/strict');
const stand=require('./shadow-stand.js'),stl=require('./model-export.js');

test('stand is one closed solid with the stated footprint and height',()=>{
  const mesh=stand.build(),info=stl.inspect(mesh);
  assert.deepEqual(info.min,[-80,0,-80]);assert.deepEqual(info.max,[80,96,80]);
  assert.equal(info.reverse,false);
  const data=stl.encode(mesh,160),view=new DataView(data);
  assert.equal(data.byteLength,84+50*view.getUint32(80,true));
  let volume6=0;
  for(let i=0;i<info.triangles;i++){
    const v=Array.from({length:9},(_,j)=>view.getFloat32(84+50*i+12+4*j,true));
    const [a,b,c]=[v.slice(0,3),v.slice(3,6),v.slice(6,9)];
    volume6+=a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]);
  }
  // Base and three posts, less four L-shaped registration marks.
  const expected=160*160*4+3*8*8*92-4*13*.7;
  assert.ok(Math.abs(volume6/6-expected)<.01,`${volume6/6} vs ${expected}`);
});
