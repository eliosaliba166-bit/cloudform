// Two orthographic views share the same vertical axis. A nonempty row in
// either view must have at least one occupied cell in the other view.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudRepair=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const N=9;
  // Each form has three candidates and exactly one impossible pair.
  const forms=[
    {id:'f1',pairs:[
      [['....','.##.','####','####'],['....','###.','.##.','.##.']],
      [['....','###.','.##.','##..'],['....','.##.','....','.###']],
      [['.##.','####','.##.','....'],['###.','####','..##','....']]]},
    {id:'f2',pairs:[
      [['##..','.###','....','..##'],['.###','##..','....','###.']],
      [['###.','....','..##','.###'],['.##.','....','###.','##..']],
      [['....','..##','.###','###.'],['....','##..','....','.###']]]},
    {id:'f3',pairs:[
      [['.#..','....','####','.##.'],['###.','....','####','.#..']],
      [['....','..#.','###.','##..'],['....','###.','.##.','....']],
      [['..##','###.','....','.###'],['###.','..##','....','##..']]]},
    {id:'f4',pairs:[
      [['##..','....','.##.','###.'],['.###','....','....','..##']],
      [['....','....','.###','##..'],['....','....','###.','.##.']],
      [['###.','.#..','....','..##'],['##..','.###','....','####']]]}
  ];
  const letters=['a','b','c'];
  function checkForm(id){
    const form=forms.find(f=>f.id===id);if(!form)return null;
    return form.pairs.map((views,i)=>({id:letters[i],views}));
  }
  function checkAnswer(formId){
    const pairs=checkForm(formId);if(!pairs)return null;
    const impossible=pairs.filter(p=>!valid(...p.views.map(view=>Uint8Array.from(view.join(''),c=>Number(c==='#'))),4));
    return impossible.length===1?impossible[0].id:null;
  }
  function sampleForms(random=Math.random){
    const first=Math.floor(random()*forms.length);
    const offset=1+Math.floor(random()*(forms.length-1));
    return [forms[first].id,forms[(first+offset)%forms.length].id];
  }
  const patterns=[
    {names:['Cloud','Cup'],a:['.........','...###...','..#####..','.#######.','#########','.#######.','.#######.','..#####..','.........'],
      b:['.........','.######..','.#######.','.##..###.','.#######.','..#####..','...###...','.#######.','.........']},
    {names:['Peak','Bolt'],a:['.........','...###...','...###...','...###...','..#####..','..#####..','.#######.','#########','.........'],
      b:['.........','.....###.','....###..','...###...','..######.','....###..','...###...','..###....','.........']},
    {names:['Flag','Tower'],a:['.........','.########','.########','.#######.','.######..','.###.....','.###.....','###......','.........'],
      b:['.........','...###...','...###...','...###...','..#####..','..#####..','.#######.','#########','.........']}
  ];
  // One shared gap stays empty. Each player has one different gap to fill.
  // Every private pair occurs with two possible answers for each role.
  const gapRows=[2,4,6,8],gapVariants=[];
  for(const shared of gapRows)for(const front of gapRows)for(const side of gapRows)
    if(new Set([shared,front,side]).size===3)
      gapVariants.push([[shared,front].sort((a,b)=>a-b),[shared,side].sort((a,b)=>a-b)]);
  const count=(mask,y,n)=>{let k=0;for(let x=0;x<n;x++)k+=mask[y*n+x];return k;};
  function rows(a,b,n=N){
    if(!Number.isInteger(n)||n<1||n>12||a.length!==n*n||b.length!==n*n||
      [...a,...b].some(v=>v!==0&&v!==1))throw Error('Invalid shadow masks');
    return Array.from({length:n},(_,y)=>({a:count(a,y,n),b:count(b,y,n)}));
  }
  function conflicts(a,b,n=N){return rows(a,b,n).flatMap((r,y)=>(!!r.a!==!!r.b)?[y]:[]);}
  function valid(a,b,n=N){const r=rows(a,b,n);return r.some(v=>v.a)&&r.every(v=>!!v.a===!!v.b);}
  function move(mask,from,to){
    if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=mask.length||to>=mask.length||
      !mask[from]||mask[to])return null;
    const next=mask.slice();next[from]=0;next[to]=1;return next;
  }
  // A row move preserves ink and favors a short horizontal displacement.
  function transfer(mask,fromRow,toRow,n=N){
    if(![fromRow,toRow].every(y=>Number.isInteger(y)&&y>=0&&y<n)||fromRow===toRow)return null;
    let best=null,score=Infinity;
    for(let x=0;x<n;x++)if(mask[fromRow*n+x])for(let z=0;z<n;z++)if(!mask[toRow*n+z]){
      const inside=x>0&&x<n-1&&mask[fromRow*n+x-1]&&mask[fromRow*n+x+1];
      const neighbor=(z>0&&mask[toRow*n+z-1])||(z<n-1&&mask[toRow*n+z+1]);
      const cost=Math.abs(x-z)*4+Number(!!inside)*3+Number(!neighbor)*2+Math.abs(z-(n-1)/2)*.01;
      if(cost<score){score=cost;best={from:fromRow*n+x,to:toRow*n+z};}
    }
    return best?{...best,next:move(mask,best.from,best.to)}:null;
  }
  // For each possible set of occupied rows, retain all ink already inside.
  // Every cell outside must move, and each empty chosen row needs one cell.
  function plan(a,b,n=N){
    const r=rows(a,b,n);let best=null;
    for(let bits=1;bits<(1<<n);bits++){
      const chosen=Array.from({length:n},(_,y)=>!!(bits&(1<<y))),size=chosen.filter(Boolean).length;
      let cost=0,possible=true;
      for(const key of ['a','b']){
        const total=r.reduce((s,v)=>s+v[key],0);
        if(total<size||total>size*n){possible=false;break;}
        const outside=r.reduce((s,v,y)=>s+(!chosen[y]?v[key]:0),0);
        const missing=r.filter((v,y)=>chosen[y]&&!v[key]).length;
        cost+=Math.max(outside,missing);
      }
      if(possible&&(!best||cost<best.cost))best={cost,chosen};
    }
    if(!best)return null;
    const moves=[];
    for(const [view,original] of [a,b].entries()){
      const work=original.slice(),outside=[],missing=[];
      for(let i=0;i<n*n;i++)if(work[i]&&!best.chosen[Math.floor(i/n)])outside.push(i);
      for(let y=0;y<n;y++)if(best.chosen[y]&&!count(work,y,n))missing.push(y);
      function transfer(from,to){work[from]=0;work[to]=1;moves.push({view,from,to});}
      function empty(y){
        let best=-1,score=-Infinity;
        for(let x=0;x<n;x++)if(!work[y*n+x]){
          let s=-Math.abs(x-(n-1)/2)*.1;
          for(const [dy,weight] of [[-1,4],[1,4],[-2,2],[2,2]])
            if(y+dy>=0&&y+dy<n&&work[(y+dy)*n+x])s+=weight;
          if(s>score){score=s;best=y*n+x;}
        }
        return best;
      }
      while(missing.length&&outside.length)transfer(outside.shift(),empty(missing.shift()));
      while(missing.length){
        let from=-1;
        for(let y=0;y<n&&from<0;y++)if(best.chosen[y]&&count(work,y,n)>1)
          for(let x=0;x<n;x++)if(work[y*n+x]){from=y*n+x;break;}
        if(from<0)throw Error('No ink donor');
        transfer(from,empty(missing.shift()));
      }
      while(outside.length){
        let to=-1;for(let y=0;y<n&&to<0;y++)if(best.chosen[y])to=empty(y);
        if(to<0)throw Error('No space for ink');transfer(outside.shift(),to);
      }
    }
    return {cost:best.cost,moves};
  }
  function hull(a,b,n=N){
    if(!valid(a,b,n))return null;
    const voxels=[];
    for(let y=0;y<n;y++)for(let z=0;z<n;z++)if(b[y*n+z])
      for(let x=0;x<n;x++)if(a[y*n+x])voxels.push([x,y,z]);
    return voxels;
  }
  function gapPattern(variant){
    if(!Number.isInteger(variant)||variant<0||variant>=gapVariants.length)throw Error('Unknown puzzle variant');
    return gapVariants[variant].map(rows=>rows.slice());
  }
  function puzzle(id,variant=0){
    const p=patterns[id];if(!p)throw Error('Unknown puzzle');
    const gaps=gapPattern(variant);
    const masks=[p.a,p.b].map(lines=>Uint8Array.from(lines.join(''),c=>Number(c==='#')));
    gaps.forEach((positions,view)=>{
      const mask=masks[view];
      for(const row of positions){
        if(!Number.isInteger(row)||row<1||row>N)throw Error('Invalid puzzle gap');
        mask.fill(0,(row-1)*N,row*N);
      }
    });
    return {names:p.names.slice(),masks,par:plan(...masks).cost,gaps,variant};
  }
  function names(id){return patterns[id]?.names.slice()||[];}
  return {N,rows,conflicts,valid,move,transfer,plan,hull,puzzle,gapPattern,names,count,forms,checkForm,checkAnswer,sampleForms,
    total:patterns.length,variantCount:gapVariants.length};
});
