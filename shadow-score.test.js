const test=require('node:test'),assert=require('node:assert/strict'),S=require('./shadow-score.js');
test('examples round trip and interpolate across the zero-degree seam',()=>{
  for(const e of S.examples){assert.ok(S.clean(e));assert.deepEqual(S.decode(S.encode(e)),e);}
  const e={id:0,angles:[70,2,...Array(15).fill(2)]};
  assert.equal(S.sample(e,250),0);assert.equal(S.sample(e,8000),10);
  assert.equal(S.quantize(359),0);assert.equal(S.delta(350,10),20);
});
test('codes reject invalid lengths, speeds, shapes and stationary recordings',()=>{
  const e=S.examples[0];assert.equal(S.decode('cfm1.bad'),null);assert.equal(S.decode('x'.repeat(161)),null);
  assert.equal(S.clean({...e,id:99}),null);assert.equal(S.clean({...e,angles:Array(17).fill(0)}),null);
  assert.equal(S.clean({...e,angles:[0,30,...Array(15).fill(30)]}),null);
  assert.equal(S.encode({...e,angles:[0]}),null);
});
test('recording limits turn speed and matching handles clipped shadows symmetrically',()=>{
  assert.deepEqual(S.record([0],0,150),[0,18]);assert.deepEqual(S.record([0],0,210),[0,54]);
  const a=Uint8Array.from([1,1,0]),b=Uint8Array.from([1,0,1]);a.outside=2;b.outside=1;
  assert.equal(S.match(a,b),.2);assert.equal(S.match(a,b),S.match(b,a));assert.equal(S.match(a,a),1);
});
