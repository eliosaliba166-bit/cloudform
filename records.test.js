const test=require('node:test'),assert=require('node:assert/strict'),R=require('./records.js');
test('records keep the fastest completed run and its split',()=>{
  const first=R.update([],'b:0',12000,4000);
  assert.equal(first.improved,true);
  const slower=R.update(first.rows,'b:0',13000,5000);
  assert.equal(slower.improved,false);
  const faster=R.update(slower.rows,'b:0',10000,3500);
  assert.deepEqual(faster.rows,[{key:'b:0',ms:10000,split:3500}]);
  assert.equal(faster.previous.ms,12000);
});
test('invalid records cannot replace valid results',()=>{
  const rows=[{key:'b:2',ms:5000,split:2000}];
  for(const [ms,split] of [[-1,1],[50000,2000],[2000,3000],[5000,0],[NaN,1]]){
    assert.deepEqual(R.update(rows,'b:2',ms,split).rows,rows);
  }
  assert.equal(R.clean([...rows,...rows]).length,1);
  assert.equal(R.seconds(12345),'12.3s');
});
test('booth standings keep five fastest anonymous times per sculpture',()=>{
  let board=[];
  for(const ms of [9000,4000,8000,3000,7000,2000,6000])board=R.addTime(board,'b:0',ms);
  board=R.addTime(board,'b:1',5000);
  assert.deepEqual(board.find(r=>r.key==='b:0').times,[2000,3000,4000,6000,7000]);
  assert.deepEqual(R.addTime(board,'b:0',-1).find(r=>r.key==='b:0').times,[2000,3000,4000,6000,7000]);
  assert.equal(R.keyFor(0,null),'b:0');
  assert.equal(R.keyFor(0,{cloudShift:1,spireShift:2,cloudStyle:0,cityStyle:1,palette:2,edits:[]}), 'c:1/2/0/1/2/[]');
});

test('cloud split compares the same checkpoint of the fastest completed run',()=>{
  const best={ms:12000,split:4000};
  assert.equal(R.splitComparison(3650,best),'0.4s ahead of best run at cloud');
  assert.equal(R.splitComparison(4520,best),'0.5s behind best run at cloud');
  assert.equal(R.splitComparison(4030,best),'Level with best run at cloud');
  for(const split of [0,-1,NaN,45001])assert.equal(R.splitComparison(split,best),'');
  assert.equal(R.splitComparison(3000,null),'');
});

test('shared sprint benchmarks identify witnessed targets and compare completed server times',()=>{
  const target={label:'Run 01',ms:8200};
  assert.equal(R.benchmarkText(target),'Run 01 · host-witnessed at start · 8.2s to beat');
  assert.equal(R.benchmarkText(target,7500),'Run 01 · host-witnessed at start · 0.7s faster');
  assert.equal(R.benchmarkText(target,8800),'Run 01 · host-witnessed at start · 0.6s slower');
  assert.equal(R.benchmarkText(target,8220),'Run 01 · host-witnessed at start · level to 0.1s');
  for(const bad of [null,{label:'Player',ms:8200},{label:'Run 01',ms:Infinity},{label:'Run 01',ms:45001}])
    assert.equal(R.benchmarkText(bad),'');
  assert.equal(R.benchmarkText(target,NaN),'');
});
