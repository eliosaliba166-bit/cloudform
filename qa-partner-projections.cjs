// Compare the actual software-rendered reveal at both certified angles.
const fs=require('node:fs'),path=require('node:path');
const P=require('./partner-repair.js'),R=require('./shadow-repair.js');
const G=require('./geometry.js'),M=require('./mesh.js'),S=require('./software.js');
// Match the canvas dimensions and row-control placement used by the reveal.
const width=660,height=390,raster=S.createRasterizer(width,height),rows=[];
for(let stage=0;stage<R.total;stage++)for(let puzzleVariant=0;puzzleVariant<R.variantCount;puzzleVariant++){
  let state=P.start(stage,{variant:puzzleVariant,starter:0});
  const plan=R.plan(...state.masks);
  for(const m of plan.moves){
    if(state.role!==m.view)state=P.uncover(P.pass(state));
    state=P.move(state,Math.floor(m.from/R.N),Math.floor(m.to/R.N));
  }
  if(!state.seen[1-state.role])state=P.uncover(P.pass(state));
  state=P.check(state).state;if(!state.solved||!P.view(state).firstTry)throw Error('Row-control solve failed');
  const solved=state.masks;
  const alternate=solved.map(m=>m.slice());
  for(let v=0;v<2;v++){
    const occupied=R.rows(...alternate).flatMap((r,y)=>r[v?'b':'a']?[y]:[]);
    let moved=false;
    for(const from of occupied)for(const to of occupied){
      if(moved||from===to||R.count(alternate[v],from,R.N)<2)continue;
      const m=R.transfer(alternate[v],from,to);if(m){alternate[v]=m.next;moved=true;}
    }
  }
  for(const [variant,masks] of [['minimum',solved],['alternate',alternate]]){
    if(!R.valid(...masks))throw Error('Invalid solution');
    const expanded=masks.map(P.expand),mesh=M.build(...expanded,1);
    for(const angle of [0,90]){
      const pixels=raster.draw(mesh,angle,['#254766','#43aabb','#d5f8ed'],0,true);
      const mask=G.emptyMask(),scale=width/68,ox=width/2,oy=height*22/49;
      for(let y=0;y<G.N;y++)for(let x=0;x<G.N;x++){
        const px=Math.floor(ox+(x-24)*scale),py=Math.floor(oy+(y-22)*scale);
        if(px>=0&&px<width&&py>=0&&py<height&&pixels[(py*width+px)*4+3])mask[y*G.N+x]=1;
      }
      const target=expanded[angle?1:0];
      rows.push({stage:stage+1,puzzleVariant,variant,angle,intersectionOverUnion:G.similarity(mask,target),
        softSimilarity:G.softShadowSimilarity(mask,target)});
    }
  }
}
const result={scope:'Actual row-control placement, software raster at the 660 × 390 reveal canvas, sampled on the renderer grid.',
  rows,minIoU:Math.min(...rows.map(r=>r.intersectionOverUnion)),
  minSoft:Math.min(...rows.map(r=>r.softSimilarity))};
if(result.minIoU<.90||result.minSoft<.99)throw Error('Partner projection fidelity below threshold: '+JSON.stringify(result));
if(process.argv.includes('--write'))fs.writeFileSync(path.join(__dirname,'partner-projections.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
