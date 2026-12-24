const test=require('node:test'),assert=require('node:assert/strict');
const R=require('./shadow-repair.js');

function apply(a,b,moves,n){
  const masks=[a.slice(),b.slice()];
  for(const {view,from,to} of moves){
    const next=R.move(masks[view],from,to);assert.ok(next);masks[view]=next;
  }
  return masks;
}
function project(voxels,n){
  const a=new Uint8Array(n*n),b=a.slice();
  for(const [x,y,z] of voxels){a[y*n+x]=1;b[y*n+z]=1;}
  return [a,b];
}

// Independent dynamic program over possible row counts. For each shared
// support, maximize retained ink while preserving the total in each view.
function minimumByRowDP(masks,n){
  const counts=masks.map(mask=>Array.from({length:n},(_,y)=>
    Array.from(mask.slice(y*n,(y+1)*n)).filter(Boolean).length));
  const totals=counts.map(rows=>rows.reduce((a,b)=>a+b,0));
  let best=Infinity;
  for(let support=1;support<(1<<n);support++){
    let cost=0;
    for(let view=0;view<2;view++){
      let dp=Array(totals[view]+1).fill(-Infinity);dp[0]=0;
      for(let y=0;y<n;y++){
        const next=Array(dp.length).fill(-Infinity),occupied=!!(support&(1<<y));
        for(let used=0;used<dp.length;used++)if(Number.isFinite(dp[used])){
          for(let target=occupied?1:0;target<=(occupied?n:0)&&used+target<dp.length;target++){
            const retained=dp[used]+Math.min(counts[view][y],target);
            next[used+target]=Math.max(next[used+target],retained);
          }
        }
        dp=next;
      }
      cost+=totals[view]-dp[totals[view]];
    }
    best=Math.min(best,cost);
  }
  return best;
}

test('authored repair minima agree with an independent row-count dynamic program',()=>{
  for(let stage=0;stage<R.total;stage++)for(let variant=0;variant<R.variantCount;variant++){
    const {masks,par}=R.puzzle(stage,variant),plan=R.plan(...masks);
    assert.equal(par,minimumByRowDP(masks,R.N));
    assert.equal(plan.moves.length,par);
    const repaired=apply(...masks,plan.moves,R.N);
    const voxels=[];
    for(let y=0;y<R.N;y++)for(let x=0;x<R.N;x++)for(let z=0;z<R.N;z++)
      if(repaired[0][y*R.N+x]&&repaired[1][y*R.N+z])voxels.push([x,y,z]);
    assert.deepEqual(project(voxels,R.N),repaired);
  }
});
test('all authored pairs have a nonzero optimal repair and an exact visual hull',()=>{
  for(let i=0;i<R.total;i++)for(let variant=0;variant<R.variantCount;variant++){
    const {masks,par}=R.puzzle(i,variant),solution=R.plan(...masks);
    assert.equal(R.valid(...masks),false);assert.ok(par>0);assert.equal(solution.moves.length,par);
    const repaired=apply(...masks,solution.moves,R.N);
    assert.equal(R.valid(...repaired),true);
    assert.deepEqual(project(R.hull(...repaired),R.N),repaired);
    for(let v=0;v<2;v++)assert.equal(repaired[v].reduce((s,x)=>s+x,0),masks[v].reduce((s,x)=>s+x,0));
  }
});
test('each private view has two possible answers, depending on the other player’s gaps',()=>{
  for(let stage=0;stage<R.total;stage++){
    const answers=[new Map(),new Map()];
    for(let variant=0;variant<R.variantCount;variant++){
      const pair=R.puzzle(stage,variant);
      const plan=R.plan(...pair.masks);
      assert.equal(plan.cost,2);
      assert.deepEqual([0,1].map(view=>plan.moves.filter(m=>m.view===view).length),[1,1]);
      for(let view=0;view<2;view++){
        const destination=Math.floor(plan.moves.find(m=>m.view===view).to/R.N)+1;
        assert.equal(destination,pair.gaps[view].find(row=>!pair.gaps[1-view].includes(row)));
        const key=pair.masks[view].join(''),options=answers[view].get(key)||new Set();
        options.add(destination);answers[view].set(key,options);
      }
      for(const mask of pair.masks)for(let row=0;row<R.N;row++)
        if(R.count(mask,row,R.N))assert.ok(R.count(mask,row,R.N)>=3,'occupied rows must not be cheap to abandon');
    }
    for(const role of answers){
      assert.equal(role.size,6);
      for(const options of role.values())assert.equal(options.size,2,'neither role can infer the correct gap alone');
    }
  }
});
test('every two-move repair uses both private clues and fills each unique gap',()=>{
  for(let stage=0;stage<R.total;stage++)for(let variant=0;variant<R.variantCount;variant++){
    const puzzle=R.puzzle(stage,variant);let solutions=0;
    function search(masks,moves){
      if(moves.length===2){
        if(!R.valid(...masks))return;
        solutions++;
        assert.deepEqual(moves.map(m=>m.view).sort(),[0,1],'both players must move');
        for(const m of moves){
          const unique=puzzle.gaps[m.view].find(row=>!puzzle.gaps[1-m.view].includes(row));
          assert.equal(m.to+1,unique,'only the private gap can be filled');
        }
        return;
      }
      for(let view=0;view<2;view++)for(let from=0;from<R.N;from++)for(let to=0;to<R.N;to++){
        const transfer=R.transfer(masks[view],from,to);if(!transfer)continue;
        const next=masks.slice();next[view]=transfer.next;
        search(next,[...moves,{view,from,to}]);
      }
    }
    search(puzzle.masks,[]);assert.ok(solutions>0);
  }
});
test('minimum moves agree with exhaustive breadth-first search on every 2 by 2 pair',()=>{
  const n=2,unpack=k=>[0,1].map(v=>Uint8Array.from({length:4},(_,i)=>(k>>(v*4+i))&1));
  const queue=[],dist=new Int16Array(256).fill(-1);
  for(let k=0;k<256;k++)if(R.valid(...unpack(k),n)){dist[k]=0;queue.push(k);}
  for(let head=0;head<queue.length;head++){
    const k=queue[head],m=unpack(k);
    for(let v=0;v<2;v++)for(let a=0;a<4;a++)for(let b=0;b<4;b++){
      if(!m[v][a]||m[v][b])continue;
      const next=k^(1<<(v*4+a))^(1<<(v*4+b));
      if(dist[next]<0){dist[next]=dist[k]+1;queue.push(next);}
    }
  }
  for(let k=0;k<256;k++){
    const masks=unpack(k),p=R.plan(...masks,n);
    assert.equal(p?p.cost:-1,dist[k],String(k));
    if(p){assert.equal(p.moves.length,p.cost);assert.equal(R.valid(...apply(...masks,p.moves,n),n),true);}
  }
});
test('a row mismatch is impossible and invalid edits preserve input',()=>{
  const a=Uint8Array.from([1,0,0,0]),b=Uint8Array.from([0,0,1,0]);
  assert.deepEqual(R.conflicts(a,b,2),[0,1]);assert.equal(R.hull(a,b,2),null);
  assert.equal(R.move(a,0,0),null);assert.equal(R.move(a,-1,1),null);
  assert.deepEqual([...a],[1,0,0,0]);assert.throws(()=>R.rows(a,b,3));
  assert.equal(R.plan(new Uint8Array(4),b,2),null);
});
test('row transfers preserve ink and move exactly one square',()=>{
  for(let stage=0;stage<R.total;stage++)for(let variant=0;variant<R.variantCount;variant++)for(const mask of R.puzzle(stage,variant).masks)
    for(let a=0;a<R.N;a++)for(let b=0;b<R.N;b++){
      const transfer=R.transfer(mask,a,b);
      const source=R.count(mask,a,R.N),target=R.count(mask,b,R.N);
      assert.equal(!!transfer,a!==b&&source>0&&target<R.N);
      if(transfer){
        assert.equal(R.count(transfer.next,a,R.N),source-1);
        assert.equal(R.count(transfer.next,b,R.N),target+1);
        assert.equal(transfer.next.reduce((s,v,i)=>s+Number(v!==mask[i]),0),2);
      }
    }
});
test('each visual form has exactly one impossible pair and distinct forms can be sampled',()=>{
  const keys=new Set();
  for(const form of R.forms){
    const pairs=R.checkForm(form.id);
    const impossible=pairs.filter(c=>!R.valid(...c.views.map(v=>Uint8Array.from(v.join(''),x=>Number(x==='#'))),4));
    assert.equal(impossible.length,1,form.id);assert.equal(R.checkAnswer(form.id),impossible[0].id);
    keys.add(impossible[0].id);
    for(const pair of pairs)for(const view of pair.views){
      assert.equal(view.length,4);assert.ok(view.every(row=>/^[.#]{4}$/.test(row)));
    }
  }
  assert.equal(keys.size,3);assert.equal(R.checkForm('unknown'),null);
  for(let i=0;i<100;i++){const [a,b]=R.sampleForms();assert.notEqual(a,b);assert.ok(R.checkAnswer(a));assert.ok(R.checkAnswer(b));}
});
