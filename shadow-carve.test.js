const test=require('node:test'),assert=require('node:assert/strict');
const C=require('./shadow-carve.js'),G=require('./geometry.js'),{specs}=require('./circuit.js');

test('every collection pair has a solvable third shadow with the original views intact',()=>{
  for(let i=0;i<9+specs.length;i++){
    const masks=i<9?G.silhouettes(i):G.customSilhouettes(specs[i-9]);
    const puzzle=C.create(masks.front,masks.side,i),start=C.evaluate(puzzle.initial,puzzle.target,puzzle.initial);
    assert.ok(start.extra>0,`Puzzle ${i} needs at least one cut`);
    let current=puzzle.initial;
    for(let y=0;y<C.N;y++)for(let r=0;r<C.D;r++)if(!puzzle.target[y*C.D+r])
      current=C.edit(puzzle.initial,current,y,r)||current;
    const result=C.evaluate(puzzle.initial,puzzle.target,current);
    assert.equal(result.complete,true,`Puzzle ${i}`);
    assert.equal(C.components(puzzle.initial),1,`Initial puzzle ${i} is connected`);
    assert.equal(C.components(current),1,`Solved puzzle ${i} is connected`);
    assert.deepEqual(result.now.front,start.base.front);assert.deepEqual(result.now.side,start.base.side);
    assert.deepEqual(result.now.diagonal,puzzle.target);
  }
});

test('carving a required ray is visible and restoring recovers the original',()=>{
  const masks=G.silhouettes(0),p=C.create(masks.front,masks.side),i=p.target.findIndex(Boolean);
  const y=Math.floor(i/C.D),r=i%C.D,cut=C.edit(p.initial,p.initial,y,r);
  assert.ok(cut);assert.equal(C.evaluate(p.initial,p.target,cut).missing,1);
  const restored=C.edit(p.initial,cut,y,r,true);assert.deepEqual(restored,p.initial);
  assert.equal(C.edit(p.initial,p.initial,-1,0),null);assert.equal(C.edit(p.initial,p.initial,0,C.D),null);
  assert.throws(()=>C.create([],[]));
});

test('completed studies export safe vector views and incomplete studies cannot export',()=>{
  const masks=G.silhouettes(1),p=C.create(masks.front,masks.side,1);let current=p.initial;
  assert.throws(()=>C.card(p.initial,p.target,current),/Match all three/);
  for(let y=0;y<C.N;y++)for(let r=0;r<C.D;r++)if(!p.target[y*C.D+r])current=C.edit(p.initial,current,y,r)||current;
  const svg=C.card(p.initial,p.target,current,'<Cloud & "City">');
  assert.match(svg,/&lt;Cloud &amp; &quot;City&quot;&gt;/);assert.doesNotMatch(svg,/<Cloud/);
  for(const label of ['01 / Front','02 / Side','03 / 45°'])assert.ok(svg.includes(label));
});

test('individual volume edits preserve all three shadows and produce distinct study cards',()=>{
  for(let seed=0;seed<9+specs.length;seed++){
    const masks=seed<9?G.silhouettes(seed):G.customSilhouettes(specs[seed-9]),p=C.create(masks.front,masks.side,seed);
    let solved=p.initial;
    for(let y=0;y<C.N;y++)for(let r=0;r<C.D;r++)if(!p.target[y*C.D+r])solved=C.edit(p.initial,solved,y,r)||solved;
    let found=null;
    for(let y=0;y<C.N&&!found;y++)for(let z=0;z<C.N&&!found;z++)for(let x=0;x<C.N&&!found;x++){
      if(!solved[C.index(x,y,z)])continue;
      const result=C.sculpt(p.initial,p.target,solved,x,y,z);
      if(result.next)found={x,y,z,next:result.next};
    }
    assert.ok(found,`Puzzle ${seed} has a second form`);
    assert.equal(C.evaluate(p.initial,p.target,found.next).complete,true);
    assert.ok(C.components(found.next)<=C.components(solved));
    assert.notEqual(C.card(p.initial,p.target,found.next),C.card(p.initial,p.target,solved));
    const restored=C.sculpt(p.initial,p.target,found.next,found.x,found.y,found.z,true);
    assert.deepEqual(restored.next,solved);
    assert.ok(C.sculpt(p.initial,p.target,solved,-1,0,0).reason);
  }
});

test('visitors can design, encode and reconstruct valid third-shadow challenges',()=>{
  for(let seed=0;seed<9+specs.length;seed++){
    const masks=seed<9?G.silhouettes(seed):G.customSilhouettes(specs[seed-9]),p=C.create(masks.front,masks.side,seed);
    let current=p.initial,target=C.project(current).diagonal,removed=0;
    for(let y=0;y<C.N&&removed<3;y++)for(let r=0;r<C.D&&removed<3;r++){
      const result=C.designEdit(p.initial,current,y,r);
      if(result.next){current=result.next;target=result.target;removed++;}
    }
    assert.equal(removed,3,`Puzzle ${seed} has three legal design cuts`);
    assert.equal(C.validTarget(p.initial,target),true);
    const base='cf1.o.'+(seed%9),code=C.pack(base,target),decoded=C.unpack(code);
    assert.equal(decoded.base,base);assert.deepEqual(decoded.target,target);
    assert.deepEqual(C.unpack('https://example.com/#'+new URLSearchParams({shadow:code})).target,target);
    assert.equal(C.unpack(code+'v'),null);assert.equal(C.validTarget(p.initial,C.project(p.initial).diagonal),false);
    assert.throws(()=>C.pack('bad',target));
  }
});

test('each fixed puzzle can be solved by individual 3D cell edits',()=>{
  for(let seed=0;seed<9+specs.length;seed++){
    const masks=seed<9?G.silhouettes(seed):G.customSilhouettes(specs[seed-9]),p=C.create(masks.front,masks.side,seed);
    const goal=C.solution(p.initial,p.target);let current=p.initial,steps=0;
    while(!C.evaluate(p.initial,p.target,current).complete){
      let changed=false;
      for(let i=0;i<current.length;i++)if(current[i]&&!goal[i]){
        const x=i%C.N,z=Math.floor(i/C.N)%C.N,y=Math.floor(i/(C.N*C.N));
        const result=C.editCell(p.initial,current,x,y,z);
        if(result.next){current=result.next;steps++;changed=true;break;}
      }
      assert.ok(changed,`Puzzle ${seed} has a connected cell-removal path`);
    }
    assert.ok(steps>0);assert.equal(C.evaluate(p.initial,p.target,current).complete,true);
  }
});
