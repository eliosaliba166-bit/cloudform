// A discrete shadow-carving puzzle. Each ray crosses one horizontal layer at 45°.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudCarve=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const N=9,D=2*N-1,index=(x,y,z)=>(y*N+z)*N+x,ray=(x,z)=>x-z+N-1;
  function create(front,side,seed=0){
    const size=Math.sqrt(front.length);
    if(!Number.isInteger(size)||side.length!==front.length||size<N)throw Error('Invalid shadow pair');
    const initial=new Uint8Array(N*N*N),target=new Uint8Array(N*D);
    const sample=(mask,x,y)=>{
      let count=0,total=0;
      for(let j=Math.floor(y*size/N);j<Math.floor((y+1)*size/N);j++)
        for(let i=Math.floor(x*size/N);i<Math.floor((x+1)*size/N);i++){count+=mask[j*size+i]?1:0;total++;}
      return count>=Math.max(1,total*.22);
    };
    for(let y=0;y<N;y++){
      const xs=[],zs=[];
      for(let x=0;x<N;x++){if(sample(front,x,y))xs.push(x);if(sample(side,x,y))zs.push(x);}
      if(!xs.length||!zs.length)continue;
      for(const x of xs)for(const z of zs)initial[index(x,y,z)]=1;
      // Find a continuous band of diagonal rays that can still cover every
      // original front and side cell. A gently varying band avoids noisy holes.
      const possible=[];
      for(let lo=0;lo<D;lo++)for(let hi=lo;hi<D;hi++){
        const covers=(x,z)=>ray(x,z)>=lo&&ray(x,z)<=hi;
        if(xs.every(x=>zs.some(z=>covers(x,z)))&&zs.every(z=>xs.some(x=>covers(x,z))))possible.push({lo,hi});
      }
      const width=Math.min(...possible.map(b=>b.hi-b.lo)),allLo=ray(xs[0],zs.at(-1)),allHi=ray(xs.at(-1),zs[0]);
      const center=(allLo+allHi)/2+Math.sin(y*.7+seed*.9)*1.1;
      const wanted=Math.max(width,allHi-allLo-(2+((y+seed)%3===0?2:1)));
      possible.sort((a,b)=>{
        const cost=v=>Math.abs(v.hi-v.lo-wanted)*4+Math.abs((v.lo+v.hi)/2-center);
        return cost(a)-cost(b);
      });
      const {lo,hi}=possible[0];
      for(const x of xs)for(const z of zs){const r=ray(x,z);if(r>=lo&&r<=hi)target[y*D+r]=1;}
    }
    if(!initial.some(Boolean))throw Error('The shadow pair is empty');
    // Keep the full-ray solution as connected as the original visual hull.
    // A diagonal band can otherwise sever a thin bridge between two layers.
    let solved=initial.slice();
    for(let y=0;y<N;y++)for(let z=0;z<N;z++)for(let x=0;x<N;x++)
      if(!target[y*D+ray(x,z)])solved[index(x,y,z)]=0;
    const limit=components(initial);
    while(components(solved)>limit){
      let best=null;
      for(let y=0;y<N;y++)for(let r=0;r<D;r++)if(!target[y*D+r]){
        const next=edit(initial,solved,y,r,true);if(!next)continue;
        const count=components(next),added=next.reduce((sum,v,i)=>sum+v-solved[i],0);
        if(!best||count<best.count||(count===best.count&&added<best.added))best={y,r,next,count,added};
      }
      if(!best)break;
      target[best.y*D+best.r]=1;solved=best.next;
    }
    return {initial,target};
  }
  function project(voxels){
    const front=new Uint8Array(N*N),side=new Uint8Array(N*N),diagonal=new Uint8Array(N*D);
    for(let y=0;y<N;y++)for(let z=0;z<N;z++)for(let x=0;x<N;x++)if(voxels[index(x,y,z)]){
      front[y*N+x]=1;side[y*N+z]=1;diagonal[y*D+ray(x,z)]=1;
    }
    return {front,side,diagonal};
  }
  function edit(initial,current,y,r,restore=false){
    if(!Number.isInteger(y)||!Number.isInteger(r)||y<0||y>=N||r<0||r>=D)return null;
    const next=current.slice();let changed=false;
    for(let z=0;z<N;z++)for(let x=0;x<N;x++)if(ray(x,z)===r){
      const i=index(x,y,z),v=restore?initial[i]:0;
      if(next[i]!==v){next[i]=v;changed=true;}
    }
    return changed?next:null;
  }
  function evaluate(initial,target,current){
    const base=project(initial),now=project(current);let missingFront=0,missingSide=0,missing=0,extra=0;
    for(let i=0;i<base.front.length;i++){
      if(base.front[i]&&!now.front[i])missingFront++;
      if(base.side[i]&&!now.side[i])missingSide++;
    }
    for(let i=0;i<target.length;i++){
      if(target[i]&&!now.diagonal[i])missing++;
      if(!target[i]&&now.diagonal[i])extra++;
    }
    return {base,now,missingFront,missingSide,missing,extra,complete:!(missingFront||missingSide||missing||extra)};
  }
  function components(voxels){
    const seen=new Uint8Array(voxels.length);let count=0;
    for(let i=0;i<voxels.length;i++)if(voxels[i]&&!seen[i]){
      count++;const stack=[i];seen[i]=1;
      while(stack.length){
        const k=stack.pop(),x=k%N,z=Math.floor(k/N)%N,y=Math.floor(k/(N*N));
        for(const [a,b,c] of [[x-1,y,z],[x+1,y,z],[x,y-1,z],[x,y+1,z],[x,y,z-1],[x,y,z+1]]){
          if(a<0||a>=N||b<0||b>=N||c<0||c>=N)continue;
          const j=index(a,b,c);if(voxels[j]&&!seen[j]){seen[j]=1;stack.push(j);}
        }
      }
    }
    return count;
  }
  function editCell(initial,current,x,y,z,restore=false){
    if(![x,y,z].every(v=>Number.isInteger(v)&&v>=0&&v<N))return {reason:'Outside the sculpture.'};
    const i=index(x,y,z),value=restore?initial[i]:0;
    if(current[i]===value)return {reason:'This cell is already in that state.'};
    const next=current.slice();next[i]=value;
    const base=project(initial),now=project(next);
    if(base.front.some((v,j)=>v&&!now.front[j])||base.side.some((v,j)=>v&&!now.side[j]))return {reason:'That cell is needed for an original shadow.'};
    if(components(next)>components(current))return {reason:'That cut would separate the sculpture.'};
    return {next};
  }
  function sculpt(initial,target,current,x,y,z,restore=false){
    const result=editCell(initial,current,x,y,z,restore);if(!result.next)return result;
    if(!evaluate(initial,target,result.next).complete)return {reason:'That cell is needed for the third shadow.'};
    return result;
  }
  function designEdit(initial,current,y,r,restore=false){
    const next=edit(initial,current,y,r,restore);if(!next)return {reason:'This ray is already in that state.'};
    const base=project(initial),now=project(next);
    if(base.front.some((v,i)=>v&&!now.front[i])||base.side.some((v,i)=>v&&!now.side[i]))
      return {reason:'That ray is needed for an original shadow.'};
    if(components(next)>components(initial))return {reason:'That cut would separate the sculpture.'};
    return {next,target:now.diagonal};
  }
  function solution(initial,target){
    let solved=initial.slice();
    for(let y=0;y<N;y++)for(let r=0;r<D;r++)if(!target[y*D+r])solved=edit(initial,solved,y,r)||solved;
    return solved;
  }
  function validTarget(initial,target){
    if(!target||target.length!==N*D||Array.from(target).some(v=>v!==0&&v!==1))return false;
    const solved=solution(initial,target);
    const removed=project(initial).diagonal.reduce((n,v,i)=>n+Number(!!v&&!target[i]),0);
    return evaluate(initial,target,solved).complete&&components(solved)<=components(initial)&&removed>=3;
  }
  const alphabet='0123456789abcdefghijklmnopqrstuv';
  function pack(base,target){
    if(typeof base!=='string'||base.length>9900||!/^cf1\.(?:o\.[0-8]|c\.[A-Za-z0-9_-]+)$/.test(base)||!target||target.length!==N*D||Array.from(target).some(v=>v!==0&&v!==1))throw Error('Invalid shadow challenge.');
    let bits='';for(let i=0;i<target.length;i+=5){let n=0;for(let j=0;j<5;j++)n|=(target[i+j]||0)<<j;bits+=alphabet[n];}
    return 'cw1~'+base+'~'+bits;
  }
  function unpack(input){
    if(typeof input!=='string'||input.length>10000)return null;let code=input.trim();
    if(code.startsWith('https://')){try{code=new URLSearchParams(new URL(code).hash.slice(1)).get('shadow')||'';}catch(_){return null;}}
    const parts=code.split('~');
    if(parts.length!==3||parts[0]!=='cw1'||!/^cf1\.(?:o\.[0-8]|c\.[A-Za-z0-9_-]+)$/.test(parts[1])||
      parts[2].length!==Math.ceil(N*D/5)||!/^([0-9a-v]+)$/.test(parts[2]))return null;
    const target=new Uint8Array(N*D);let at=0;
    for(const ch of parts[2]){const n=alphabet.indexOf(ch);for(let j=0;j<5;j++,at++){
      if(at<target.length)target[at]=(n>>j)&1;else if((n>>j)&1)return null;
    }}
    return {base:parts[1],target};
  }
  function miniature(voxels){
    const point=(x,z,y)=>[(x-z)*.82,(x+z)*.38-y*.88],faces=[];
    const has=(x,y,z)=>x>=0&&x<N&&y>=0&&y<N&&z>=0&&z<N&&voxels[index(x,y,z)];
    const items=[];
    for(let row=0;row<N;row++)for(let z=0;z<N;z++)for(let x=0;x<N;x++)if(has(x,row,z))items.push({x,z,row,y:N-1-row});
    items.sort((a,b)=>(a.x+a.z+a.y)-(b.x+b.z+b.y));
    for(const {x,z,row,y} of items){
      if(!has(x,row-1,z))faces.push(['top',[point(x,z,y+1),point(x+1,z,y+1),point(x+1,z+1,y+1),point(x,z+1,y+1)]]);
      if(!has(x+1,row,z))faces.push(['right',[point(x+1,z,y),point(x+1,z+1,y),point(x+1,z+1,y+1),point(x+1,z,y+1)]]);
      if(!has(x,row,z+1))faces.push(['left',[point(x,z+1,y),point(x+1,z+1,y),point(x+1,z+1,y+1),point(x,z+1,y+1)]]);
    }
    const points=faces.flatMap(f=>f[1]);if(!points.length)return '';
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),loX=Math.min(...xs),hiX=Math.max(...xs),loY=Math.min(...ys),hiY=Math.max(...ys);
    const s=Math.min(380/(hiX-loX),180/(hiY-loY)),ox=855-(loX+hiX)*s/2,oy=662-(loY+hiY)*s/2;
    const colors={top:'#ffd397',right:'#c96c4c',left:'#ed9b66'};
    return faces.map(([kind,ps])=>`<polygon points="${ps.map(([x,y])=>`${(ox+x*s).toFixed(1)},${(oy+y*s).toFixed(1)}`).join(' ')}" fill="${colors[kind]}" stroke="#684c54" stroke-width=".45"/>`).join('');
  }
  function card(initial,target,current,name='Cloudform'){
    const result=evaluate(initial,target,current);if(!result.complete)throw Error('Match all three shadows first.');
    const escape=s=>String(s).slice(0,40).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    function panel(mask,cols,x,label){
      const cell=Math.min(300/cols,220/N),left=x+(330-cols*cell)/2,top=235+(250-N*cell)/2;
      let d='';for(let y=0;y<N;y++)for(let j=0;j<cols;j++)if(mask[y*cols+j])
        d+=`M${(left+j*cell).toFixed(2)} ${(top+y*cell).toFixed(2)}h${cell.toFixed(2)}v${cell.toFixed(2)}h-${cell.toFixed(2)}z`;
      return `<rect x="${x}" y="190" width="330" height="350" rx="14" fill="#263c60" stroke="#627fa4"/>`+
        `<path d="${d}" fill="#99dce5"/><text x="${x+18}" y="521" fill="#f4e8d1" font-size="22">${label}</text>`;
    }
    const volume=current.reduce((sum,v)=>sum+v,0);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 800" role="img" aria-labelledby="title desc">`+
      `<title id="title">${escape(name)} shadow study</title><desc id="desc">Three projections of a discrete carved volume and its isometric view.</desc>`+
      `<rect width="1120" height="800" rx="18" fill="#172943"/><g font-family="system-ui,Segoe UI,sans-serif">`+
      `<text x="45" y="55" fill="#8bd6e6" font-size="18" letter-spacing="4">CLOUDFORM / SHADOW STUDY</text>`+
      `<text x="43" y="125" fill="#f4e8d1" font-size="48" font-weight="700">${escape(name)}</text>`+
      panel(result.now.front,N,45,'01 / Front')+panel(result.now.side,N,395,'02 / Side')+panel(result.now.diagonal,D,745,'03 / 45°')+
      `<rect x="45" y="565" width="1030" height="195" rx="14" fill="#263c60" stroke="#627fa4"/>`+
      `<text x="65" y="605" fill="#8bd6e6" font-size="17" letter-spacing="2">04 / VOLUME</text>`+
      `<text x="65" y="654" fill="#f4e8d1" font-size="32" font-weight="700">${volume} cells</text>`+
      `<text x="65" y="690" fill="#bfcfe5" font-size="18">Isometric view of the actual carved volume</text>${miniature(current)}</g></svg>`;
  }
  return {N,D,index,ray,create,project,edit,evaluate,components,editCell,sculpt,designEdit,solution,validTarget,pack,unpack,card};
});
