const test=require('node:test'),assert=require('node:assert/strict');
const C=require('./shadow-cross-section.js'),R=require('./shadow-repair.js');

test('cell coordinates count height from the base and preserve front and side positions',()=>{
  assert.deepEqual(C.cellCoordinates([[2,8,4],[0,8,1],[3,0,2]]),[
    {height:1,positions:[[1,2],[3,5]]},{height:9,positions:[[4,3]]}
  ]);
  assert.throws(()=>C.cellCoordinates([[0,0,0],[0,0,0]]));
});
test('every nonempty row pair has full and minimal exact projections',()=>{
  for(let n=1;n<=4;n++)for(let a=1;a<1<<n;a++)for(let b=1;b<1<<n;b++){
    const front=new Uint8Array(n*n),side=new Uint8Array(n*n);
    for(let x=0;x<n;x++){front[x]=(a>>x)&1;side[x]=(b>>x)&1;}
    for(const mode of ['full','fewest']){
      const s=C.slice(front,side,0,mode,n),xs=[...new Set(s.cells.map(c=>c[0]))].sort((a,b)=>a-b),
        zs=[...new Set(s.cells.map(c=>c[1]))].sort((a,b)=>a-b);
      assert.deepEqual(xs,s.x);assert.deepEqual(zs,s.z);
      assert.equal(new Set(s.cells.map(c=>c.join(','))).size,s.cells.length);
      assert.equal(s.cells.length,mode==='full'?s.x.length*s.z.length:Math.max(s.x.length,s.z.length));
    }
    if(n>1)assert.deepEqual(C.slice(front,side,1,'fewest',n).cells,[]);
  }
});
test('all repaired puzzle solutions have valid slice projections',()=>{
  for(let stage=0;stage<R.total;stage++){
    const masks=R.puzzle(stage).masks.map(m=>m.slice());
    for(const move of R.plan(...masks).moves)masks[move.view]=R.move(masks[move.view],move.from,move.to);
    assert.equal(R.valid(...masks),true);
    for(let y=0;y<R.N;y++)for(const mode of ['full','fewest']){
      const s=C.slice(...masks,y,mode);
      assert.deepEqual([...new Set(s.cells.map(c=>c[0]))].sort((a,b)=>a-b),s.x);
      assert.deepEqual([...new Set(s.cells.map(c=>c[1]))].sort((a,b)=>a-b),s.z);
    }
  }
});
test('reject incompatible shadows and invalid row or mode',()=>{
  const masks=R.puzzle(0).masks.map(m=>m.slice());
  assert.throws(()=>C.slice(...masks,0,'full'));
  for(const m of R.plan(...masks).moves)masks[m.view]=R.move(masks[m.view],m.from,m.to);
  assert.throws(()=>C.slice(...masks,-1,'full'));assert.throws(()=>C.slice(...masks,0,'unknown'));
});
test('editing detects missing projections and rejects cells outside the shadows',()=>{
  const a=Uint8Array.from([1,1,0,0]),b=Uint8Array.from([1,1,0,0]);
  assert.deepEqual(C.coverage(a,b,0,[[0,0],[1,1]],2),{missingX:[],missingZ:[],valid:true});
  assert.deepEqual(C.coverage(a,b,0,[[0,0]],2),{missingX:[1],missingZ:[1],valid:false});
  assert.throws(()=>C.coverage(a,b,0,[[2,0]],2));
  assert.throws(()=>C.coverage(a,b,0,[[0,0],[0,0]],2));
});

test('third-light studies distinguish exact front and side reconstructions across the collection',()=>{
  const P=require('./partner-repair.js'),answers=[0,0];
  for(let stage=0;stage<R.total;stage++)for(let variant=0;variant<R.variantCount;variant++){
    let state=P.start(stage,{variant});
    for(const m of R.plan(...state.masks).moves){
      if(state.role!==m.view)state=P.uncover(P.pass(state));
      state=P.move(state,Math.floor(m.from/R.N),Math.floor(m.to/R.N));
    }
    const study=C.spotlightStudy(...state.masks);assert.ok(study);answers[study.answer]++;
    assert.equal(study.models[0].cells.length,study.models[1].cells.length,'models must have equal material');
    const topCount=m=>m.top.reduce((n,v)=>n+v,0);
    assert.equal(topCount(study.models[0]),topCount(study.models[1]),'top shadows must have equal area');
    assert.deepEqual(study.target,study.models[study.answer].top);
    assert.deepEqual(C.topDifference(study.target,study.models[study.answer].top),{missing:[],extra:[]});
    const wrong=C.topDifference(study.target,study.models[1-study.answer].top);
    assert.ok(wrong.missing.length+wrong.extra.length>0);
    for(const model of study.models){
      const top=new Uint8Array(R.N*R.N),rows=Array.from({length:R.N},()=>[]);
      for(const [x,y,z] of model.cells){rows[y].push([x,z]);top[z*R.N+x]=1;}
      assert.deepEqual(top,model.top);
      for(let y=0;y<R.N;y++)assert.equal(C.coverage(...state.masks,y,rows[y]).valid,true);
    }
  }
  assert.ok(answers.every(n=>n>0),'both answer positions are used');
  assert.throws(()=>C.spotlightStudy(...R.puzzle(0).masks));
});
