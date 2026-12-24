const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http');
const {createRoom,privateHost,privatePeer}=require('./booth-room.cjs'),C=require('./circuit.js'),client=require('./booth-client.js');
const {start}=require('./serve.cjs');
function poses(){
  const s=C.specs[0],offset=(s.cloudShift*17+s.spireShift*23+s.cloudStyle*41+s.cityStyle*53+31)%360;
  return [((360-offset)%360)*100,((450-offset)%360)*100];
}
test('the shared wall counts each completed selected design once',async t=>{
  const {call,advance}=await fixture(t);
  assert.deepEqual((await call('state')).body.wall,Array(9).fill(0));
  const run=(await call('start',{})).body;
  await call('vote',{id:run.id,token:'1'.repeat(32),cloudStyle:2,cityStyle:5});
  assert.deepEqual((await call('state')).body.wall,Array(9).fill(0));
  await call('progress',{id:run.id,pin:poses()[0]},run.secret);advance(2000);
  const payload={id:run.id,pins:poses(),assisted:false};
  assert.equal((await call('finish',payload,run.secret)).status,200);
  assert.equal((await call('finish',payload,run.secret)).status,200);
  assert.deepEqual((await call('state')).body.wall,[0,0,0,0,0,0,0,0,1]);
  const direct=(await call('start',{})).body;
  await call('pick',{id:direct.id,cloudStyle:0,cityStyle:3});
  await call('progress',{id:direct.id,pin:poses()[0]},direct.secret);advance(2000);
  await call('finish',{id:direct.id,pins:poses(),assisted:false},direct.secret);
  assert.deepEqual((await call('state')).body.wall,[1,0,0,0,0,0,0,0,1]);
  const cancelled=(await call('start',{})).body;
  await call('pick',{id:cancelled.id,cloudStyle:1,cityStyle:4});
  await call('cancel',{id:cancelled.id},cancelled.secret);
  assert.deepEqual((await call('state')).body.wall,[1,0,0,0,0,0,0,0,1]);
});
async function fixture(t){
  let time=100000,n=0;
  const room=createRoom({now:()=>time,random:()=>String(++n).padStart(20,'0')});
  const server=http.createServer((req,res)=>room.handle(req,res,new URL(req.url,'http://localhost')));
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>new Promise(r=>server.close(r)));
  const base='http://127.0.0.1:'+server.address().port+'/booth-api/';
  async function call(route,data,secret,extra={}){
    const headers={...extra};
    if(data!==undefined)headers['Content-Type']='application/json';
    if(secret)headers.Authorization='Bearer '+secret;
    const response=await fetch(base+route,{method:data===undefined?'GET':'POST',headers,
      ...(data===undefined?{}:{body:JSON.stringify(data)})});
    return {status:response.status,body:await response.json()};
  }
  return {call,room,advance:ms=>time+=ms};
}
test('booth accepts private addresses and rejects public hosts',()=>{
  for(const h of ['localhost:4173','127.0.0.1','10.1.2.3:80','172.16.0.1','192.168.1.2','[::1]']){
    assert.equal(privateHost(h),true,h);
  }
  for(const h of ['example.com','192.169.1.2','172.32.0.1','8.8.8.8','localhost.evil.test','']){
    assert.equal(privateHost(h),false,h);
  }
  for(const ip of ['::1','::ffff:192.168.2.1','127.0.0.1'])assert.equal(privatePeer(ip),true,ip);
  for(const ip of ['::ffff:8.8.8.8','2001:db8::1',undefined])assert.equal(privatePeer(ip),false);
  const c=client(()=>{});assert.equal(c.localHost('192.168.2.1'),true);assert.equal(c.localHost('example.com'),false);
});
test('independent player and spectator complete a shared run once',async t=>{
  const {call,advance,room}=await fixture(t);
  const run=(await call('start',{})).body;
  assert.equal(run.benchmark,null);
  assert.equal((await call('state')).body.active[0].id,run.id);
  assert.equal((await call('pick',{id:run.id,cloudStyle:2,cityStyle:5})).status,200);
  assert.equal((await call('pick',{id:run.id,cloudStyle:0,cityStyle:3})).status,409);
  assert.deepEqual((await call('run',undefined,run.secret)).body.pick,{cloudStyle:2,cityStyle:5});
  advance(1500);
  assert.equal((await call('progress',{id:run.id,pin:poses()[0]},run.secret)).status,200);
  assert.equal((await call('state')).body.active[0].stage,'second');
  assert.equal((await call('progress',{id:run.id,pin:poses()[0]},run.secret)).status,200);
  assert.equal((await call('progress',{id:run.id,pin:poses()[1]},run.secret)).status,422);
  assert.equal((await call('progress',{id:run.id,pin:17001},run.secret)).status,409);
  advance(2700);
  const finish=await call('finish',{id:run.id,pins:poses(),assisted:false},run.secret);
  assert.equal(finish.status,200);assert.equal(finish.body.ms,4200);
  assert.deepEqual(finish.body.pick,{cloudStyle:2,cityStyle:5});
  const retry=await call('finish',{id:run.id,pins:poses(),assisted:false},run.secret);
  assert.equal(retry.status,200);assert.deepEqual(retry.body,finish.body);
  assert.equal((await call('finish',{id:run.id,pins:[17001,26000],assisted:false},run.secret)).status,409);
  assert.equal((await call('finish',{id:run.id,pins:poses(),assisted:false},'wrong')).status,404);
  const state=(await call('state')).body;
  assert.equal(state.active.length,0);assert.deepEqual(state.standings,[{label:run.label,ms:4200,witnessed:false}]);
  assert.deepEqual(state.witnessedStandings,[]);
  const {command}=require('./booth-operator.cjs');
  assert.match(command(room,'witness '+run.label),/marked witnessed/);
  assert.equal((await call('state')).body.witnessedStandings[0].label,run.label);
  const challenger=(await call('start',{})).body;
  assert.deepEqual(challenger.benchmark,{label:run.label,ms:4200});
  assert.match(command(room,'undo '+run.label),/removed/);
  assert.deepEqual((await call('state')).body.witnessedStandings,[]);
  assert.equal((await call('start',{})).body.benchmark,null);
  assert.equal((await call('cancel',{id:challenger.id},challenger.secret)).status,200);
  assert.match(command(room,'witness Run 999'),/not found/);
  assert.equal((await call('witness',{label:run.label},run.secret)).status,404);
  assert.ok(!JSON.stringify(state).includes(run.secret));
});
test('invalid proof, assistance, expiry and unauthorized access never rank',async t=>{
  const {call,advance}=await fixture(t);
  let r=(await call('start',{})).body;
  assert.equal((await call('run',undefined,'wrong')).status,404);
  assert.equal((await call('pick',{id:r.id,cloudStyle:9,cityStyle:5})).status,409);
  advance(1500);
  assert.equal((await call('finish',{id:r.id,pins:[0,0],assisted:false},r.secret)).status,422);
  r=(await call('start',{})).body;advance(1500);
  assert.equal((await call('finish',{id:r.id,pins:poses(),assisted:false},r.secret)).status,422);
  r=(await call('start',{})).body;
  assert.equal((await call('progress',{id:r.id,pin:17001},r.secret)).status,200);advance(1500);
  assert.equal((await call('finish',{id:r.id,pins:poses(),assisted:false},r.secret)).status,422);
  r=(await call('start',{})).body;advance(1500);
  assert.equal((await call('finish',{id:r.id,pins:poses(),assisted:true},r.secret)).status,422);
  r=(await call('start',{})).body;advance(46000);
  assert.equal((await call('finish',{id:r.id,pins:poses(),assisted:false},r.secret)).status,422);
  assert.equal((await call('state')).body.standings.length,0);
});
test('cross-origin and malformed requests are rejected',async t=>{
  const {call}=await fixture(t);
  assert.equal((await call('start',{},null,{Origin:'http://evil.example'})).status,403);
  assert.equal((await call('state',undefined,null,{'Sec-Fetch-Site':'cross-site'})).status,403);
  assert.equal((await call('start',[])).status,400);
  assert.equal((await call('start',{payload:'x'.repeat(1100)})).status,400);
});
test('normal local play does not enable shared booth endpoints',async t=>{
  const {server,url}=await start(0);
  t.after(()=>new Promise(r=>server.close(r)));
  const response=await fetch(new URL('booth-api/status',url));
  assert.equal(response.status,404);
});

test('crowd votes update, break ties deterministically and freeze at finish',async t=>{
  const {call,advance}=await fixture(t),run=(await call('start',{})).body;
  const vote=(token,cloudStyle,cityStyle)=>call('vote',{id:run.id,token:token.repeat(32),cloudStyle,cityStyle});
  assert.equal((await vote('a',2,5)).body.ballot.votes,1);
  const tie=(await vote('b',0,3)).body.ballot;
  assert.equal(tie.votes,2);assert.equal(tie.tied,true);
  assert.deepEqual((await call('state')).body.active[0].ballot,tie);
  assert.deepEqual((await vote('a',0,3)).body.ballot,{votes:2,leader:{cloudStyle:0,cityStyle:3},tied:false});
  await vote('c',2,5);await vote('d',2,5);await vote('e',2,5);
  assert.equal((await call('pick',{id:run.id,cloudStyle:1,cityStyle:4})).status,409);
  assert.equal((await call('vote',{id:run.id,token:'bad',cloudStyle:1,cityStyle:4})).status,409);
  assert.deepEqual((await call('state')).body.active[0].ballot.leader,{cloudStyle:2,cityStyle:5});
  assert.equal((await call('run',undefined,run.secret)).body.pick,null);
  await call('progress',{id:run.id,pin:poses()[0]},run.secret);advance(2000);
  const finish=await call('finish',{id:run.id,pins:poses(),assisted:false},run.secret);
  assert.deepEqual(finish.body.pick,{cloudStyle:2,cityStyle:5});
  assert.equal(finish.body.ballot.votes,5);
  assert.deepEqual((await call('finish',{id:run.id,pins:poses(),assisted:false},run.secret)).body,finish.body);
  assert.deepEqual((await call('state')).body.crowdHistory,[{label:run.label,pick:{cloudStyle:2,cityStyle:5},votes:5,tied:false}]);
  assert.equal((await vote('a',0,3)).status,409);
});

test('direct designs and expired runs reject crowd votes',async t=>{
  const {call,advance}=await fixture(t),run=(await call('start',{})).body;
  await call('pick',{id:run.id,cloudStyle:1,cityStyle:4});
  const ballot={id:run.id,token:'a'.repeat(32),cloudStyle:0,cityStyle:3};
  assert.equal((await call('vote',ballot)).status,409);
  const expired=(await call('start',{})).body;advance(45001);
  assert.equal((await call('vote',{...ballot,id:expired.id})).status,409);
});

test('client retries only idempotent progress and finish after a transport failure',async()=>{
  for(const route of ['progress','finish','start']){
    let calls=0;const c=client(async()=>{if(++calls===1)throw new TypeError('connection lost');return {ok:true,json:async()=>({ok:true})};});
    if(route==='start')await assert.rejects(c.request(route,{data:{}}));
    else assert.deepEqual(await c.request(route,{data:{}}),{ok:true});
    assert.equal(calls,route==='start'?1:2);
  }
  let calls=0;const rejected=client(async()=>{calls++;return {ok:false};});
  await assert.rejects(rejected.request('finish',{data:{}}));assert.equal(calls,1);
});
