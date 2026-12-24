const test=require('node:test'),assert=require('node:assert/strict'),B=require('./booth-ballot.cjs');
test('ballots are bounded and retrying a token is idempotent',()=>{
  const ballots=new Map(),choice={cloudStyle:1,cityStyle:4};
  const token=i=>i.toString(16).padStart(32,'0');
  for(let i=0;i<B.LIMIT;i++)assert.equal(B.cast(ballots,{...choice,token:token(i)}),token(i));
  assert.equal(B.cast(ballots,{...choice,token:token(B.LIMIT)}),null);
  assert.equal(B.cast(ballots,{...choice,token:token(0)}),token(0));
  assert.deepEqual(B.summary(ballots),{votes:B.LIMIT,leader:choice,tied:false});
  for(const raw of [{...choice,token:'x'},{...choice,token:token(0),cityStyle:9}])assert.equal(B.cast(ballots,raw),null);
});
