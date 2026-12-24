const test=require('node:test'), assert=require('node:assert/strict');
const G=require('./geometry.js'), M=require('./mesh.js');
test('all sculpture meshes have valid vertices, normals and indices',()=>{
  for(let i=0;i<9;i++){
    const m=G.silhouettes(i), mesh=M.build(m.front,m.side);
    assert.equal(mesh.positions.length,mesh.normals.length);
    assert.ok(mesh.positions.length>300 && mesh.indices.length>300);
    assert.ok(mesh.positions.every(Number.isFinite));
    assert.ok(mesh.normals.every(Number.isFinite));
    assert.ok(mesh.indices.every(v=>v<mesh.positions.length/3));
  }
});
