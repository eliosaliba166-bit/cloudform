const test=require('node:test'),assert=require('node:assert/strict'),C=require('./circuit');
test('a circuit totals three independent rounds and preserves assistance',()=>{
  let run=C.begin();run=C.complete(run,1200);run=C.complete(run,2300,true);run=C.complete(run,3500);
  assert.deepEqual(run.splits,[1200,2300,3500]);assert.equal(C.total(run),7000);
  assert.equal(run.assisted,true);assert.equal(C.updateBest(null,run).best,null);
  assert.equal(C.complete(run,4000),run);
});
test('only valid complete unassisted circuits set or improve a best',()=>{
  const run=[1200,2300,3500].reduce((r,n)=>C.complete(r,n),C.begin());
  const result=C.updateBest(null,run);assert.equal(result.improved,true);assert.equal(result.best.ms,7000);
  assert.equal(C.updateBest(result.best,run).improved,false);
  assert.equal(C.updateBest(result.best,{...run,splits:[1000,2000,3000]}).improved,true);
  assert.equal(C.updateBest(result.best,C.fail(run)).improved,false);
  assert.equal(C.complete(C.begin(),45001).failed,true);
  assert.equal(C.cleanBest({splits:[1,2]}),null);
  assert.equal(C.cleanBest({splits:[1,NaN,3]}),null);
});
test('circuit challenges round trip and reject malformed or assisted scores',()=>{
  const run=[1234,2345,3456].reduce((r,n)=>C.complete(r,n),C.begin());
  const code=C.encode(run);
  assert.deepEqual(C.decode(code),C.cleanBest(run));
  assert.deepEqual(C.decode('https://example.com/#circuit='+code),C.decode(code));
  assert.equal(C.encode({...run,assisted:true}),null);
  for(const value of ['cc1.0.1.2','cc1.01.1.2','cc1.zzzz.1.2','cc1.1.2','cc1.-1.2.3'])assert.equal(C.decode(value),null);
  assert.equal(C.difference({course:2,splits:[1000,2000,3000]},C.decode(code)),-1035);
});

const centers=()=>C.specs.map(s=>{
  const G=require('./geometry');
  const offset=G.normalize(s.cloudShift*17+s.spireShift*23+s.cloudStyle*41+s.cityStyle*53+31);
  return [G.normalize(-offset)*100,G.normalize(90-offset)*100];
});
test('shared poses reproduce valid pins for all three Matchday sculptures',()=>{
  const proof=centers();
  assert.equal(C.verifyProof(proof),true);
  assert.equal(C.projectionFor(0,proof[0][0]).length,49*49);
  let run=C.begin();
  proof.forEach((p,i)=>{run=C.complete(run,12000+i,false,p);});
  const code=C.encode(run);
  assert.match(code,/^cc3\./);
  assert.deepEqual(C.decode(code),C.cleanBest(run));
  assert.equal(C.decode('https://example.com/#circuit='+code).proof.length,3);
});
test('rejects impossible poses, malformed proofs and incomplete runs',()=>{
  const proof=centers(),bad=proof.map(p=>p.slice());bad[1][1]=bad[1][0];
  assert.equal(C.verifyProof(bad),false);
  assert.equal(C.verifyProof([[36000,0],...proof.slice(1)]),false);
  let run=C.begin();proof.forEach(p=>{run=C.complete(run,12000,false,p);});
  const parts=C.encode(run).split('.');
  parts[5]=bad[1].map(n=>n.toString(36).padStart(3,'0')).join('');
  assert.equal(C.decode(parts.join('.')),null);
  assert.equal(C.encode({...run,assisted:true}),null);
  assert.equal(C.decode('cc2.1.2.3.zzzzzz.000000.000000'),null);
  assert.equal(C.decode('cc1.1.2.3').proof,undefined);
  assert.equal(C.pinAngle(-1,2,0),35900);
  assert.equal(C.pinAngle(170,0,1),null);
  assert.equal(C.pinAngle(1,3,0),null);
});
test('circuit starts are deterministic and vary the first search direction',()=>{
  const G=require('./geometry'),proof=centers();
  const offsets=C.specs.map((_,i)=>((C.startAngle(i)-proof[i][0]/100+540)%360)-180);
  assert.deepEqual(offsets,[52,-70,82]);
  assert.equal(C.startAngle(-1),null);
  assert.equal(C.startAngle(3),null);
  assert.equal(C.startAngle(1),C.startAngle(1));
  assert.deepEqual(C.specs.map((_,i)=>((C.startAngle(i,1)-proof[i][0]/100+540)%360)-180),[52,52,52]);
  const legacy=C.decode('cc1.1.2.3'),modern=C.cleanBest({course:2,splits:[1,2,3]});
  assert.equal(C.difference({course:2,splits:[1]},legacy),null);
  assert.equal(C.updateBest(legacy,{course:2,splits:[1,2,3]}).improved,false);
  assert.equal(C.decode(C.encode(modern)).course,2);
});
