const test=require('node:test'),assert=require('node:assert/strict');
const S=require('./spectator-call.js'),R=require('./shadow-repair.js');

test('spectator invitations accept only fresh, compatible bounded masks',()=>{
  const p=R.puzzle(0,0),now=1000000,masks=p.masks.map(m=>m.slice());
  for(const m of R.plan(...masks).moves)masks[m.view]=R.move(masks[m.view],m.from,m.to);
  const raw={id:'abcdef1234',at:now,front:Array.from(masks[0]),side:Array.from(masks[1])};
  const call=S.request(raw,now);assert.ok(call);assert.notEqual(call.front,raw.front);
  for(const bad of [{...raw,id:'x'},{...raw,at:now+1},{...raw,at:now-S.ttl-1},
    {...raw,front:[1]},{...raw,side:Array(R.N*R.N).fill(2)},null])assert.equal(S.request(bad,now),null);
  assert.deepEqual(S.answer({id:raw.id,choice:1},call),{id:raw.id,choice:1});
  for(const bad of [{id:'other',choice:1},{id:raw.id,choice:2},null])assert.equal(S.answer(bad,call),null);
});
