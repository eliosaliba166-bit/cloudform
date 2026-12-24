const test=require('node:test'),assert=require('node:assert/strict'),C=require('./counterturn.js'),G=require('./geometry.js');

test('opposing controls cancel and motion clears agreement',()=>{
  const start=C.begin(),voted=C.vote(start,0,100,true).state;
  assert.equal(C.advance(voted,true,true,50).angle,52);
  const moved=C.advance(voted,true,false,50);assert.ok(moved.angle<52);assert.deepEqual(moved.votes,[null,null]);
  assert.equal(C.advance(start,false,true,1000).remaining,C.duration-100);
  assert.equal(C.advance({...start,remaining:10},false,false,20).status,'timeout');
});
test('two distinct timely votes are required for every shadow',()=>{
  let state=C.begin();assert.equal(C.vote(state,0,0,false).state,state);
  state=C.vote(state,0,0,true).state;state=C.vote(state,0,100,true).state;assert.equal(state.view,0);
  state=C.vote(state,1,C.agreementMs+101,true).state;assert.equal(state.view,0);
  state=C.vote(state,0,C.agreementMs+102,true).state;assert.equal(state.view,1);assert.equal(state.angle,0);
  state=C.vote(C.vote(state,0,4000,true).state,1,4100,true).state;assert.equal(state.round,1);
});
test('all three sculptures have valid real projections at both pins',()=>{
  let state=C.begin();
  for(const id of C.ids){
    const model=G.createModel(id);
    for(let view=0;view<2;view++){
      const angle=view*90,m=C.match(model,angle,view);assert.ok(G.canPin(m.score,angle,view?0:null));
      state=C.vote(C.vote(state,0,10,true).state,1,20,true).state;
    }
  }
  assert.equal(state.status,'complete');assert.equal(C.vote(state,0,30,true).state,state);
});
test('untimed practice keeps agreements open until the sculpture moves',()=>{
  let state=C.begin({relaxed:true});state=C.vote(state,0,0,true).state;
  state=C.advance(state,false,false,100);assert.equal(state.remaining,null);assert.equal(state.status,'playing');
  assert.equal(C.vote(state,1,60000,true).state.view,1);
  state=C.advance(state,true,false,20);assert.deepEqual(state.votes,[null,null]);
});
