const test=require('node:test'),assert=require('node:assert/strict');
const P=require('./partner-repair.js'),R=require('./shadow-repair.js');

test('successive repairs vary private gaps while preserving two possible answers',()=>{
  const key=(v,role)=>R.gapPattern(v)[role].join(',');
  for(let a=0;a<R.variantCount;a++)for(let b=0;b<R.variantCount;b++){
    const options=P.variantOptions([a,b]);
    assert.ok(options.every(o=>o.weight>0&&[0,1].every(role=>key(o.variant,role)!==key(b,role))));
    assert.deepEqual(options,P.variantOptions([b]),'older history must not change the candidate distribution');
    for(const role of [0,1]){
      const answers=new Map();
      for(const {variant} of options){
        const gaps=R.gapPattern(variant),own=gaps[role],other=gaps[1-role],k=own.join(',');
        if(!answers.has(k))answers.set(k,new Set());
        answers.get(k).add(own.find(row=>!other.includes(row)));
      }
      for(const possible of answers.values())assert.equal(possible.size,2,'each private view must retain two possible destinations');
    }
    for(const roll of [0,.25,.5,.75,.999999])assert.ok(options.some(o=>o.variant===P.nextVariant([a,b],()=>roll)));
  }
  assert.throws(()=>P.nextVariant([24]));assert.throws(()=>P.nextVariant([0,1,2]));
  assert.throws(()=>P.nextVariant([],()=>1));
});

test('private and handoff views disclose at most the active projection',()=>{
  const s=P.start(0,{variant:0}),front=P.view(s);
  assert.equal(front.role,0);assert.ok(front.mask);assert.equal(front.masks,undefined);
  assert.deepEqual(front.gaps,s.gaps[0]);assert.equal(front.par,2);
  assert.equal(front.canCheck,false);assert.equal(P.check(s).conflicts,null);
  const covered=P.pass(s);
  assert.deepEqual(P.view(covered),{covered:true,role:1,par:2,eligible:true});
  assert.equal(P.move(covered,1,2),covered);assert.equal(P.pass(covered),covered);
  const side=P.view(P.uncover(covered));
  assert.equal(side.role,1);assert.equal(side.canCheck,true);assert.ok(side.mask);assert.deepEqual(side.gaps,s.gaps[1]);
  assert.notDeepEqual(side.mask,front.mask);
  assert.deepEqual(P.view(P.cover(P.start(0,{variant:1}))),{covered:true,role:0,par:2,eligible:true});
});

test('each secret variant can be repaired through alternating private turns',()=>{
  for(let stage=0;stage<R.total;stage++)for(let variant=0;variant<R.variantCount;variant++){
    let s=P.start(stage,{variant,starter:stage%2});
    const plan=R.plan(...s.masks);
    for(const m of plan.moves){
      if(s.role!==m.view){s=P.uncover(P.pass(s));}
      const next=P.move(s,Math.floor(m.from/R.N),Math.floor(m.to/R.N));
      assert.notEqual(next,s);s=next;
    }
    if(!s.seen[1-s.role])s=P.uncover(P.pass(s));
    const result=P.check(s);
    assert.deepEqual(result.conflicts,[]);assert.equal(result.state.solved,true);
    const proof=P.view(result.state);assert.equal(proof.moves,plan.cost);
    assert.equal(R.valid(...proof.masks),true);
    assert.equal(proof.par,2);assert.equal(proof.firstTry,true);assert.equal(proof.totalMoves,2);
    assert.equal(P.move(result.state,1,2),result.state);
  }
});

test('checks report conflicts and undo cannot change the other player’s last move',()=>{
  let s=P.start(0,{variant:0}),initial=s.masks.map(mask=>mask.slice());
  const m=R.plan(...s.masks).moves[0];
  assert.equal(m.view,0);
  s=P.move(s,Math.floor(m.from/R.N),Math.floor(m.to/R.N));
  const before=P.undo(s);assert.equal(before.moves.length,0);
  assert.deepEqual(before.masks,initial);
  s=P.uncover(P.pass(s));assert.equal(P.undo(s),s);
  const result=P.check(s);assert.ok(result.conflicts.length);assert.equal(result.state.solved,false);
});

test('undo and failed checks remain in the score after a successful repair',()=>{
  let s=P.start(0,{variant:0,starter:0});
  const plan=R.plan(...s.masks);
  s=P.uncover(P.pass(s));s=P.check(s).state;
  assert.equal(s.failedChecks,1);assert.equal(P.view(s).eligible,false);
  s=P.uncover(P.pass(s));
  const first=plan.moves[0];
  s=P.move(s,Math.floor(first.from/R.N),Math.floor(first.to/R.N));
  s=P.undo(s);assert.equal(s.undos,1);assert.equal(s.totalMoves,1);assert.equal(P.view(s).eligible,false);
  for(const m of plan.moves){
    if(s.role!==m.view)s=P.uncover(P.pass(s));
    s=P.move(s,Math.floor(m.from/R.N),Math.floor(m.to/R.N));
  }
  const proof=P.view(P.check(s).state);
  assert.equal(proof.solved,true);assert.equal(proof.firstTry,false);
  assert.equal(proof.moves,2);assert.equal(proof.totalMoves,3);
  assert.equal(proof.undos,1);assert.equal(proof.failedChecks,1);
});

test('reset preserves the puzzle and attempt history without restoring first-try eligibility',()=>{
  let s=P.start(1,{variant:7,starter:1});
  const original=s.masks.map(m=>m.slice()),plan=R.plan(...s.masks);
  s=P.uncover(P.pass(s));s=P.check(s).state;
  s=P.reset(s);
  assert.deepEqual(s.masks,original);assert.equal(s.variant,7);assert.equal(s.resets,1);
  assert.equal(s.failedChecks,1);assert.equal(P.view(s).eligible,false);
  for(const m of plan.moves){
    if(s.role!==m.view)s=P.uncover(P.pass(s));
    s=P.move(s,Math.floor(m.from/R.N),Math.floor(m.to/R.N));
  }
  if(!s.seen[1-s.role])s=P.uncover(P.pass(s));
  const solved=P.check(s).state;
  assert.equal(solved.solved,true);assert.equal(P.view(solved).firstTry,false);
  assert.equal(P.view(solved).resets,1);assert.equal(P.reset(solved),solved);
});

test('covered turns reject moves, checks and undo without changing either view',()=>{
  for(let stage=0;stage<R.total;stage++)for(let variant=0;variant<R.variantCount;variant++){
    const initial=P.start(stage,{variant,starter:0}),first=R.plan(...initial.masks).moves[0];
    const moved=P.move(initial,Math.floor(first.from/R.N),Math.floor(first.to/R.N));
    const covered=P.pass(moved);
    assert.equal(P.move(covered,0,1),covered);
    assert.equal(P.undo(covered),covered);
    assert.deepEqual(P.check(covered),{state:covered,conflicts:null});
    const revealed=P.uncover(covered),side=P.view(revealed);
    assert.equal(P.undo(revealed),revealed);
    assert.equal(side.role,1);assert.deepEqual(side.mask,initial.masks[1]);
    assert.equal(side.masks,undefined);
    assert.equal(P.check(revealed).state.solved,false);
  }
});

test('renderer expansion preserves editor ink and projection evidence covers both angles',()=>{
  const report=require('./partner-projections.json');
  assert.equal(report.rows.length,R.total*R.variantCount*4);
  for(let stage=0;stage<R.total;stage++)for(let puzzleVariant=0;puzzleVariant<R.variantCount;puzzleVariant++)
    for(const variant of ['minimum','alternate'])for(const angle of [0,90])
      assert.equal(report.rows.filter(r=>r.stage===stage+1&&r.puzzleVariant===puzzleVariant&&r.variant===variant&&r.angle===angle).length,1);
  assert.equal(report.minIoU,Math.min(...report.rows.map(r=>r.intersectionOverUnion)));
  assert.equal(report.minSoft,Math.min(...report.rows.map(r=>r.softSimilarity)));
  assert.ok(report.minIoU>=.90&&report.minSoft>=.99);
  const mask=new Uint8Array(R.N*R.N);mask[4*R.N+4]=1;
  const expanded=P.expand(mask);
  assert.equal(expanded.length,49*49);assert.ok(expanded.some(Boolean));
  assert.throws(()=>P.expand(new Uint8Array(3)));
});
