const test=require('node:test'),assert=require('node:assert/strict');
const L=require('./light-card.js'),C=require('./shadow-cross-section.js'),R=require('./shadow-repair.js');

test('projections reject malformed, duplicate and out-of-range cells',()=>{
  for(const cells of [null,[],[[0,0]],[[0,0,9]],[[0,0,0],[0,0,0]],[[0,0,0.5]]])assert.throws(()=>L.projections(cells));
  const v=L.projections([[2,3,4]]);
  assert.equal(v.front[3*9+2],1);assert.equal(v.side[3*9+4],1);assert.equal(v.top[4*9+2],1);
  assert.throws(()=>L.swap([[0,0,0]],0,1,1));
});

test('offered layer swaps preserve both repaired views and change the top shadow',()=>{
  const P=require('./partner-repair.js');let count=0,studies=0;
  for(let stage=0;stage<R.total;stage++)for(let variant=0;variant<R.variantCount;variant++){
    let state=P.start(stage,{variant});
    for(const m of R.plan(...state.masks).moves){
      if(state.role!==m.view)state=P.uncover(P.pass(state));
      state=P.move(state,Math.floor(m.from/R.N),Math.floor(m.to/R.N));
    }
    const study=C.spotlightStudy(...state.masks);assert.ok(study);studies++;
    for(const model of study.models){
      const before=L.projections(model.cells);
      assert.deepEqual(before.front,state.masks[0]);assert.deepEqual(before.side,state.masks[1]);assert.deepEqual(before.top,model.top);
      const options=L.options(model.cells);
      for(const {y,a,b} of options){
        const cells=L.swap(model.cells,y,a,b),after=L.projections(cells);
        assert.equal(cells.length,model.cells.length);assert.deepEqual(after.front,before.front);assert.deepEqual(after.side,before.side);
        assert.notDeepEqual(after.top,before.top);assert.deepEqual(L.swap(cells,y,a,b),model.cells);count++;
      }
    }
  }
  assert.ok(studies>0&&count>0);
});
