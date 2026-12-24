const test=require('node:test'),assert=require('node:assert/strict');
const {createPartnerRooms}=require('./booth-partner.cjs'),R=require('./shadow-repair.js');
function fixture(){
  let t=0,n=0;
  const rooms=createPartnerRooms({now:()=>t,token:()=>String(++n),code:()=>String(n).padStart(8,'0')});
  const host=rooms.handle('create',{}).body,code=host.view.code;
  const guest=rooms.handle('join',{code}).body;
  return {rooms,code,host,guest,advance:ms=>{t+=ms;}};
}
test('private room views require a role secret and conceal the other projection',()=>{
  const {rooms,code,host,guest}=fixture();
  assert.equal(rooms.handle('view',{code},'wrong').status,403);
  assert.equal(rooms.handle('join',{code}).status,409);
  const a=rooms.handle('view',{code},host.secret).body.view,b=rooms.handle('view',{code},guest.secret).body.view;
  assert.equal(a.role,0);assert.equal(b.role,1);assert.ok(a.joined&&b.joined);
  assert.equal(a.masks,undefined);assert.equal(b.masks,undefined);assert.notDeepEqual(a.mask,b.mask);
  assert.equal(rooms.handle('reset',{code,revision:b.revision},guest.secret).status,403);
  assert.equal(rooms.handle('move',{code,revision:0,from:1,to:2},host.secret).status,409);
});
test('two roles solve each pair, with revision checks and host-only advancement',()=>{
  const {rooms,code,host,guest}=fixture();
  const call=(action,data,key)=>rooms.handle(action,{code,...data},key);
  for(let stage=0;stage<R.total;stage++){
    let view=call('view',{},host.secret).body.view;
    const guestView=call('view',{},guest.secret).body.view;
    const masks=[Uint8Array.from(view.mask),Uint8Array.from(guestView.mask)],plan=R.plan(...masks);
    assert.equal(plan.cost,2);assert.equal(view.par,2);assert.equal(guestView.par,2);
    assert.equal(view.gaps.length,2);assert.equal(guestView.gaps.length,2);
    for(const m of plan.moves){
      const key=m.view?guest.secret:host.secret;
      const result=call('move',{revision:view.revision,from:Math.floor(m.from/R.N),to:Math.floor(m.to/R.N)},key);
      assert.equal(result.status,200);view=result.body.view;
    }
    const check=call('check',{revision:view.revision},guest.secret);
    assert.equal(check.status,200);assert.equal(check.body.view.solved,true);
    assert.equal(check.body.view.firstTry,true);assert.equal(check.body.view.totalMoves,2);
    assert.equal(check.body.view.completedPairs,stage+1);assert.equal(check.body.view.firstTryCount,stage+1);
    assert.equal(check.body.conflicts,undefined,'the network response must not disclose conflict row numbers');
    assert.equal(check.body.view.masks.length,2);
    if(stage===R.total-1){
      assert.equal(check.body.view.lastProofs.length,3);
      assert.ok(check.body.view.lastProofs.every(p=>p.firstTry&&p.masks.length===2));
    }else assert.equal(check.body.view.lastProofs,undefined);
    assert.equal(call('next',{revision:check.body.view.revision},guest.secret).status,403);
    const next=call('next',{revision:check.body.view.revision},host.secret);
    assert.equal(next.status,200);assert.equal(next.body.view.stage,(stage+1)%R.total);
    if(stage===R.total-1){
      assert.equal(next.body.view.completedPairs,0,'a rematch starts a new team run');
      assert.deepEqual(next.body.view.lastProofs,check.body.view.lastProofs);
      assert.deepEqual(call('view',{},guest.secret).body.view.lastProofs,check.body.view.lastProofs,'guest can save after host starts a rematch');
      call('leave',{},guest.secret);
      assert.equal(call('join',{},null).body.view.lastProofs,undefined,'a new guest cannot see the previous team card');
    }
  }
});
test('a failed check changes both screens to practice and does not earn a first try',()=>{
  const {rooms,code,host,guest}=fixture(),call=(action,data,key)=>rooms.handle(action,{code,...data},key);
  let a=call('view',{},host.secret).body.view,b=call('view',{},guest.secret).body.view;
  const plan=R.plan(Uint8Array.from(a.mask),Uint8Array.from(b.mask));
  const failed=call('check',{revision:a.revision},guest.secret).body.view;
  assert.equal(failed.eligible,false);
  a=call('view',{},host.secret).body.view;assert.equal(a.eligible,false);
  let rev=a.revision;
  for(const m of plan.moves){
    const result=call('move',{revision:rev,from:Math.floor(m.from/R.N),to:Math.floor(m.to/R.N)},m.view?guest.secret:host.secret);
    assert.equal(result.status,200);rev=result.body.view.revision;
  }
  const solved=call('check',{revision:rev},guest.secret).body.view;
  assert.equal(solved.solved,true);assert.equal(solved.firstTry,false);
  assert.equal(solved.completedPairs,1);assert.equal(solved.firstTryCount,0);
});

test('reset after a failed second pair cannot turn a team run into a perfect score',()=>{
  const {rooms,code,host,guest}=fixture(),call=(action,data,key)=>rooms.handle(action,{code,...data},key);
  for(let stage=0;stage<R.total;stage++){
    let a=call('view',{},host.secret).body.view,b=call('view',{},guest.secret).body.view;
    const plan=R.plan(Uint8Array.from(a.mask),Uint8Array.from(b.mask));
    if(stage===1){
      let result=call('check',{revision:a.revision},guest.secret);
      assert.equal(result.body.view.eligible,false);
      result=call('reset',{revision:result.body.view.revision},host.secret);
      assert.equal(result.status,200);a=result.body.view;
      assert.equal(a.eligible,false);
      assert.deepEqual(a.mask,call('view',{},host.secret).body.view.mask);
    }
    let rev=a.revision;
    for(const m of plan.moves){
      const result=call('move',{revision:rev,from:Math.floor(m.from/R.N),to:Math.floor(m.to/R.N)},m.view?guest.secret:host.secret);
      assert.equal(result.status,200);rev=result.body.view.revision;
    }
    const result=call('check',{revision:rev},guest.secret);
    assert.equal(result.body.view.solved,true);assert.equal(result.body.view.firstTry,stage!==1);
    assert.equal(result.body.view.firstTryCount,stage===0?1:stage===1?1:2);
    assert.equal(call('reset',{revision:result.body.view.revision},host.secret).status,409);
    assert.equal(call('next',{revision:result.body.view.revision},host.secret).status,200);
  }
});
test('leaving revokes access, resets the remaining view and expires rooms',()=>{
  const {rooms,code,host,guest,advance}=fixture();
  assert.equal(rooms.handle('leave',{code},guest.secret).status,200);
  assert.equal(rooms.handle('view',{code},guest.secret).status,403);
  assert.equal(rooms.handle('view',{code},host.secret).body.view.joined,false);
  assert.equal(rooms.handle('join',{code}).status,200);
  advance(15*60*1000+1);assert.equal(rooms.handle('view',{code},host.secret).status,404);
});

test('inactive screens release the room and revoke abandoned guest access',()=>{
  const {rooms,code,host,guest,advance}=fixture();
  advance(60001);
  assert.equal(rooms.handle('view',{code},host.secret).status,404);
  const second=fixture();second.advance(30000);
  assert.equal(second.rooms.handle('view',{code:second.code},second.host.secret).status,200);
  second.advance(30001);
  const hostView=second.rooms.handle('view',{code:second.code},second.host.secret);
  assert.equal(hostView.body.view.joined,false);
  assert.equal(second.rooms.handle('view',{code:second.code},second.guest.secret).status,403);
  assert.equal(second.rooms.handle('join',{code:second.code}).status,200);
});
