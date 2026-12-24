const test=require('node:test'),assert=require('node:assert/strict'),S=require('./session.js');
test('session reports count ended rounds and median completed time',()=>{
  const rows=[{result:'complete',ms:10000},{result:'timeout',ms:45000},{result:'complete',ms:20000},{result:'abandoned',ms:1000}];
  assert.deepEqual(S.summary(rows),{rounds:4,completed:2,medianMs:15000});
  assert.match(S.csv(rows),/2,timeout,45.0/);
});
test('session storage rejects invalid records and stays bounded',()=>{
  assert.deepEqual(S.clean([{result:'unknown',ms:1},{result:'complete',ms:-1}]),[]);
  assert.equal(S.clean(Array.from({length:120},()=>({result:'complete',ms:1000}))).length,100);
  assert.equal(S.summary([]).medianMs,null);
});

test('diagnostics distinguish tracked rounds from legacy outcomes',()=>{
  const rows=[{result:'complete',ms:9000},
    {result:'complete',ms:12000,firstPinMs:4000,hint:true,outline:false,paused:false},
    {result:'timeout',ms:45000,firstPinMs:8000,hint:false,outline:true,paused:true},
    {result:'abandoned',ms:3000,firstPinMs:5000,hint:false,outline:false,paused:false}];
  assert.deepEqual(S.diagnostics(rows),{tracked:3,firstPinMedianMs:6000,helped:2,paused:1,previewTracked:0,previewed:0});
  assert.match(S.csv(rows),/1,complete,9.0,,,,,,,\n/);
  assert.match(S.csv(rows),/2,complete,12.0,4.0,1,0,0/);
  assert.equal(S.clean(rows)[3].firstPinMs,null);
});
test('preview tracking remains distinct from hints and preserves legacy rows',()=>{
  const rows=[{result:'complete',ms:9000,hint:false,outline:false,paused:false,preview:true},
    {result:'complete',ms:10000,hint:false,outline:false,paused:false,preview:false},
    {result:'complete',ms:11000,hint:true,outline:false,paused:false}];
  const d=S.diagnostics(rows);assert.equal(d.helped,2);assert.equal(d.previewTracked,2);assert.equal(d.previewed,1);
  assert.equal(S.clean(rows)[2].preview,null);
  assert.match(S.csv(rows),/play_again,preview\n1,complete,9.0,,0,0,0,,,1\n/);
});

test('optional feedback is counted only when explicitly offered and answered once',()=>{
  const rows=[{result:'complete',ms:5000,feedbackOffered:true},{result:'timeout',ms:45000,feedbackOffered:false}];
  assert.deepEqual(S.feedbackSummary(rows),{offered:1,yes:0,maybe:0,no:0});
  const rated=S.rateLast(rows.slice(0,1),'maybe');
  assert.equal(rated.changed,true);
  assert.equal(S.rateLast(rated.rows,'yes').changed,false);
  assert.equal(S.rateLast(rows,'yes').changed,false);
  assert.equal(S.rateLast(rows.slice(0,1),'invalid').changed,false);
  assert.deepEqual(S.feedbackSummary(rated.rows),{offered:1,yes:0,maybe:1,no:0});
  assert.match(S.csv(rated.rows),/,1,maybe,\n/);
});
test('relay report separates handoffs, missing waits and incomplete rounds',()=>{
  const rows=[{result:'complete',resumed:true,waitMs:2000},{result:'timeout',resumed:false},
    {result:'abandoned',resumed:true,waitMs:6000},{result:'complete',resumed:true,waitMs:400000},
    {result:'complete',resumed:false,waitMs:1000},{result:'bad',resumed:true,waitMs:100}];
  assert.deepEqual(S.relaySummary(rows),{rounds:4,completed:2,resumed:3,measured:2,medianWaitMs:4000});
  assert.match(S.relayCsv(rows),/2,timeout,0,\n/);
  assert.match(S.relayCsv(rows),/4,complete,1,\n/);
  assert.equal(S.cleanRelays(Array.from({length:110},()=>({result:'timeout',resumed:false}))).length,100);
});
