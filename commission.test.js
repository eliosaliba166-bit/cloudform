const test=require('node:test'),assert=require('node:assert/strict');
const P=require('./commission'),C=require('./circuit'),G=require('./geometry');
test('poster progress counts each exact saved Matchday pair once',()=>{
  assert.deepEqual(P.progress([],C.specs),[false,false,false]);
  assert.deepEqual(P.progress([C.specs[0],C.specs[0],{...C.specs[1],name:'Edited'}],C.specs),[true,false,false]);
  assert.deepEqual(P.progress(C.specs,C.specs),[true,true,true]);
  assert.deepEqual(P.progress([{...C.specs[2],edits:[{view:0,x:10,y:10,add:true}]}],C.specs),[false,false,false]);
});
test('poster outlines preserve closed paths for each original shadow',()=>{
  for(const spec of C.specs){
    const m=G.customSilhouettes(spec);
    for(const mask of [m.front,m.side]){
      const path=P.maskPath(mask,G.N);
      assert.match(path,/^M[\d .-]+Q/);
      assert.equal((path.match(/M/g)||[]).length,(path.match(/Z/g)||[]).length);
    }
  }
});

test('next pair follows collection order and skips saved pairs',()=>{
  assert.equal(P.nextIndex([true,false,false],0),1);
  assert.equal(P.nextIndex([true,false,true],2),1);
  assert.equal(P.nextIndex([true,true,true],1),2);
  assert.equal(P.nextIndex([],0),-1);
});
