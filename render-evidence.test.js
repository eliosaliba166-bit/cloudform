const test=require('node:test'),assert=require('node:assert/strict');
const report=require('./render-evidence.json');

test('render evidence covers every piece and certified view',()=>{
  assert.equal(report.pieces,12);assert.equal(report.readbacks,48);
  assert.equal(report.rows.length,report.readbacks);
  const seen=new Set();
  for(const row of report.rows){
    assert.ok(Number.isInteger(row.piece)&&row.piece>=0&&row.piece<report.pieces);
    assert.ok([0,45,90,135].includes(row.angle));
    const key=row.piece+':'+row.angle;assert.ok(!seen.has(key),key);seen.add(key);
    for(const value of [row.projection,row.softProjection])assert.ok(Number.isFinite(value)&&value>=0&&value<=1);
    if(row.angle===0||row.angle===90)assert.ok(Number.isFinite(row.target)&&row.target>=0&&row.target<=1);
    else assert.equal(row.target,null);
  }
  for(let piece=0;piece<report.pieces;piece++)for(const angle of [0,45,90,135])assert.ok(seen.has(piece+':'+angle));
});

test('render evidence summaries match the measured rows',()=>{
  assert.equal(report.minSoftProjection,Math.min(...report.rows.map(r=>r.softProjection)));
  assert.equal(report.minTarget,Math.min(...report.rows.filter(r=>r.target!==null).map(r=>r.target)));
});
