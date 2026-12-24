const test=require('node:test'),assert=require('node:assert/strict'),D=require('./welcome-diagram.js');
test('the independent worked example repairs both mismatched rows and leaves the shared gap',()=>{
  const before=D.example(),after=D.example(true),occupied=row=>row.length>0;
  assert.deepEqual(before.map(v=>v.map(occupied)),[[true,false,true,true,false],[true,true,true,false,false]]);
  assert.deepEqual(after[0].map(occupied),after[1].map(occupied));
  assert.equal(after[0][4].length,0);
  for(let i=0;i<2;i++)assert.equal(before[i].flat().length,after[i].flat().length);
  assert.deepEqual(D.example(),before,'the example is independent across toggles');
});

test('the welcome sculpture is the visual hull of the repaired example',()=>{
  const views=D.example(true),cells=D.volume(views);
  assert.equal(new Set(cells.map(c=>c.join(','))).size,cells.length);
  const front=Array.from({length:D.size},()=>new Set()),side=Array.from({length:D.size},()=>new Set());
  for(const [x,y,z] of cells){
    assert.ok([x,y,z].every(n=>Number.isInteger(n)&&n>=0&&n<D.size));
    front[y].add(x);side[y].add(z);
  }
  for(const [i,projection] of [front,side].entries())for(let y=0;y<D.size;y++)
    assert.deepEqual([...projection[y]].sort((a,b)=>a-b),views[i][y].slice().sort((a,b)=>a-b));
  assert.ok(D.volume(D.example()).every(([,y])=>y!==1&&y!==3&&y!==4),
    'incompatible rows cannot be reconstructed before repair');
  const occupied=new Set(cells.map(c=>c.join(','))),seen=new Set(),queue=[cells[0]];
  while(queue.length){
    const [x,y,z]=queue.pop(),key=[x,y,z].join(',');if(seen.has(key))continue;seen.add(key);
    for(const c of [[x+1,y,z],[x-1,y,z],[x,y+1,z],[x,y-1,z],[x,y,z+1],[x,y,z-1]])
      if(occupied.has(c.join(','))&&!seen.has(c.join(',')))queue.push(c);
  }
  assert.equal(seen.size,cells.length,'the preview has no floating cells');
});
