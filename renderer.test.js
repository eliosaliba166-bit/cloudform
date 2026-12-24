const test=require('node:test'),assert=require('node:assert/strict');
const {softwareRenderer,shouldFallback}=require('./mesh.js');
test('recognizes known software WebGL drivers without rejecting hardware or masked names',()=>{
  for(const name of ['ANGLE (Google, Vulkan SwiftShader Device)', 'llvmpipe (LLVM 18)',
    'softpipe', 'swrast', 'Microsoft Basic Render Driver', 'ANGLE (Microsoft, WARP)'])
    assert.equal(softwareRenderer(name),true,name);
  for(const name of [null,'WebKit WebGL','ANGLE (NVIDIA GeForce RTX 4070)','Apple M3'])
    assert.equal(softwareRenderer(name),false,String(name));
});
test('only sustained slow visible frames trigger a renderer fallback',()=>{
  assert.equal(shouldFallback(Array(11).fill(150)),false);
  assert.equal(shouldFallback([...Array(9).fill(130),16,20,50]),true);
  assert.equal(shouldFallback([...Array(8).fill(130),16,20,50,60]),false);
  assert.equal(shouldFallback(Array(12).fill(2500)),false);
});
