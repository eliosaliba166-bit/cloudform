const test=require('node:test'),assert=require('node:assert/strict'),S=require('./storage.js');
function memory(seed={}){
  const data=new Map(Object.entries(seed).map(([k,v])=>[k,JSON.stringify(v)]));
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
}
test('upgrades preserve compatible and custom results without changing the archive',()=>{
  const old=[{key:'b:1',ms:2000},{key:'b:4',ms:3000},{key:'c:custom',ms:4000}];
  const store=memory({'cloudform-gallery-v1':[0,3,8],'cloudform-records-v1':old,'cloudform-board-v1':old});
  assert.equal(S.upgrade(store),true);
  assert.deepEqual(JSON.parse(store.getItem('cloudform-gallery-v2')),[0]);
  assert.deepEqual(JSON.parse(store.getItem('cloudform-records-v2')),[old[0],old[2]]);
  assert.deepEqual(JSON.parse(store.getItem('cloudform-board-v1')),old);
  store.removeItem('cloudform-update-notice-v2');
  assert.equal(S.upgrade(store),false);
});
test('fresh storage and unavailable storage are safe',()=>{
  assert.equal(S.upgrade(memory()),false);
  assert.equal(S.upgrade({getItem(){throw Error('unavailable');}}),false);
});
