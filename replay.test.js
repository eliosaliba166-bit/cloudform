const test=require('node:test');
const assert=require('node:assert/strict');
const replay=require('./replay.js');

test('a replay follows recorded angles across zero and marks both pins',()=>{
  const trace=replay.begin(350,100);
  replay.record(trace,10,200);
  replay.record(trace,30,300,0);
  replay.record(trace,90,500);
  replay.record(trace,120,600,1);
  const result=replay.finish(trace);
  assert.ok(result.duration>=2200&&result.duration<=6000);
  assert.deepEqual(replay.sample(result,0),{angle:350,pinned:0});
  const [a,b]=result.points;
  assert.equal(replay.sample(result,(a.time+b.time)/2).angle,0);
  assert.equal(replay.sample(result,result.points[2].time).pinned,1);
  assert.equal(replay.sample(result,result.duration).pinned,2);
  assert.equal(replay.sample(result,result.duration).angle,120);
});

test('pins hold and invalid or incomplete traces never produce a replay',()=>{
  assert.equal(replay.begin(NaN,0),null);
  const trace=replay.begin(0,0);
  replay.record(trace,90,20,1);
  assert.equal(replay.finish(trace),null);
  replay.record(trace,0,20,0);
  replay.record(trace,90,100,1);
  const result=replay.finish(trace);
  assert.equal(replay.sample(result,10).pinned,1);
  assert.equal(replay.sample(result,10).angle,0);
  const length=trace.points.length;
  replay.record(trace,180,90);replay.record(trace,90,200,1);
  assert.equal(trace.points.length,length);
});

test('long sessions stay bounded and preserve both pin events',()=>{
  const trace=replay.begin(0,0);
  for(let i=1;i<5000;i++)replay.record(trace,i%360,i*60,i===1000?0:i===4999?1:null);
  assert.ok(trace.points.length<=480);
  assert.ok(trace.points.some(p=>p.pin===0));
  assert.ok(trace.points.some(p=>p.pin===1));
  assert.equal(replay.finish(trace).duration,6000);
});

test('ordinary samples are throttled and pin events survive throttling',()=>{
  const trace=replay.begin(0,0);
  replay.record(trace,20,10);replay.record(trace,20,50);
  replay.record(trace,20,51,0);replay.record(trace,90,52,1);
  assert.deepEqual(trace.points.map(p=>p.pin),[null,0,1]);
  assert.equal(replay.sample(null,0),null);
});

test('slider travel preserves direction and accumulated turns between samples',()=>{
  const trace=replay.begin(10,0);
  replay.record(trace,100,10,null,90);
  replay.record(trace,350,100,null,250);
  replay.record(trace,350,200,0);
  replay.record(trace,10,300,null,20);
  replay.record(trace,90,400,1);
  const result=replay.finish(trace),[a,b]=result.points;
  assert.equal(replay.sample(result,(a.time+b.time)/2).angle,180);
  assert.equal(replay.sample(result,result.duration).angle,90);
});
