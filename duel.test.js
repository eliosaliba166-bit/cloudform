const test=require('node:test'),assert=require('node:assert/strict'),duel=require('./duel.js');
test('both players start at the same wrapped angle',()=>{
  assert.equal(duel.startAngle(350),42);assert.equal(duel.startAngle(0),52);
});
test('duels compare completed times, timeouts and ties',()=>{
  const run=(a,b)=>duel.outcome(duel.finish(duel.finish(duel.begin(),...a),...b));
  assert.deepEqual(run(['complete',9000],['complete',8000]),{kind:'winner',player:2});
  assert.deepEqual(run(['timeout',45000],['complete',44000]),{kind:'winner',player:2});
  assert.deepEqual(run(['complete',5000],['complete',5000]),{kind:'draw'});
  assert.deepEqual(run(['complete',5001],['complete',5030]),{kind:'draw'});
  assert.deepEqual(run(['timeout',45000],['timeout',45000]),{kind:'draw'});
});
test('assisted attempts cannot produce a winner and finished duels reject more turns',()=>{
  const state=duel.finish(duel.finish(duel.begin(),'complete',2000,true),'complete',3000);
  assert.deepEqual(duel.outcome(state),{kind:'assisted'});assert.equal(duel.finish(state,'complete',1000),null);
  assert.equal(duel.finish(duel.begin(),'complete',NaN),null);assert.equal(duel.outcome(duel.begin()),null);
  assert.equal(duel.clean({turn:2,results:[null,null]}),null);
  assert.equal(duel.outcome({turn:2,results:[{},{}]}),null);
});
