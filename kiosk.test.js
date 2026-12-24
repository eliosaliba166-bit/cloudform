const test=require('node:test'),assert=require('node:assert/strict'),kiosk=require('./kiosk.js');

test('booth reset is opt-in and has a full warning period',()=>{
  const state=kiosk.begin(false,100);
  assert.equal(kiosk.status(state,999999).phase,'off');
  kiosk.enable(state,true,100);
  assert.equal(kiosk.status(state,90099).phase,'active');
  assert.deepEqual(kiosk.status(state,90100),{phase:'warning',remaining:25000});
  assert.deepEqual(kiosk.status(state,115099),{phase:'warning',remaining:1});
  assert.equal(kiosk.status(state,115100).phase,'reset');
});
test('activity or an explicit extension restarts the clock',()=>{
  const state=kiosk.begin(true,0);
  kiosk.touch(state,95000);
  assert.equal(kiosk.status(state,95001).phase,'active');
  kiosk.touch(state,100);
  assert.equal(state.last,95000);
  kiosk.enable(state,false,96000);
  assert.equal(kiosk.status(state,1000000).phase,'off');
  kiosk.enable(state,true,1000000);
  assert.equal(kiosk.status(state,1000000).remaining,kiosk.IDLE_MS);
});
test('invalid clocks cannot trigger a reset',()=>{
  const state=kiosk.begin(true,50);
  assert.equal(kiosk.status(state,NaN).phase,'off');
  kiosk.touch(state,Infinity);assert.equal(state.last,50);
  assert.equal(kiosk.status(state,20).phase,'active');
});
test('a delayed timer always gives the full warning period',()=>{
  const state=kiosk.begin(true,0);
  assert.deepEqual(kiosk.status(state,200000),{phase:'warning',remaining:25000});
  assert.equal(kiosk.status(state,224999).phase,'warning');
  assert.equal(kiosk.status(state,225000).phase,'reset');
  kiosk.touch(state,225000);
  assert.equal(kiosk.status(state,225001).phase,'active');
});
