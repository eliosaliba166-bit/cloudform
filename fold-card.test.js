const test=require('node:test'),assert=require('node:assert/strict');
const G=require('./geometry.js'),F=require('./fold-card.js');

test('fold card contours preserve both target masks before smoothing',()=>{
  function inside(loop,x,y){
    let hit=false;
    for(let i=0,j=loop.length-1;i<loop.length;j=i++){
      const [a,b]=loop[i],[c,d]=loop[j];
      if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;
    }
    return hit;
  }
  for(let id=0;id<9;id++){
    const {front,side}=G.silhouettes(id);
    for(const mask of [front,side]){
      const loops=F.contours(mask),restored=new Uint8Array(G.N*G.N);
      for(let y=0;y<G.N;y++)for(let x=0;x<G.N;x++){
        restored[y*G.N+x]=loops.reduce((v,loop)=>v^Number(inside(loop,x+.5,y+.5)),0);
      }
      assert.deepEqual(restored,mask);
      assert.match(F.maskPath(mask),/^M[\d. -]+C/);
    }
  }
});

test('fold card has physical dimensions, safe text and a scale check',()=>{
  const {front,side}=G.silhouettes(0);
  const svg=F.render({name:'<Cloud & "Co">',secondLabel:'A & B',front,side});
  assert.match(svg,/width="180mm" height="112mm"/);
  assert.match(svg,/&lt;Cloud &amp; &quot;Co&quot;&gt;/);
  assert.match(svg,/02 \/ A &amp; B/);
  assert.match(svg,/M8 107h50/);
  assert.match(svg,/stroke-dasharray/);
  assert.throws(()=>F.maskPath([]),/Invalid/);
  assert.throws(()=>F.maskPath(new Uint8Array(G.N*G.N)),/Empty/);
});

test('canvas outlines are cached and empty projections are skipped',()=>{
  const previous=global.Path2D;
  global.Path2D=class {constructor(data){this.data=data;}};
  try{
    const {front}=G.silhouettes(0),outline=F.canvasPath(front);
    assert.match(outline.data,/^M[\d. -]+C/);
    assert.equal(F.canvasPath(front),outline);
    assert.equal(F.canvasPath(new Uint8Array(G.N*G.N)),null);
    assert.equal(F.canvasPath(new Uint8Array(3)),null);
  }finally{if(previous===undefined)delete global.Path2D;else global.Path2D=previous;}
});
