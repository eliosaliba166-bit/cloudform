// A printable, two-panel display card made from the game's target masks.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudFoldCard=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const N=49;
  const escape=s=>String(s).replace(/[\x00-\x1f\x7f]/g,' ').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  function contours(mask){
    if(!mask||mask.length!==N*N)throw Error('Invalid silhouette mask');
    const edges=new Map(),key=(x,y)=>x+','+y;
    const filled=(x,y)=>x>=0&&y>=0&&x<N&&y<N&&!!mask[y*N+x];
    function edge(x,y,xx,yy,dir){
      const k=key(x,y),list=edges.get(k)||[];
      list.push({x:xx,y:yy,dir});edges.set(k,list);
    }
    for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(filled(x,y)){
      if(!filled(x,y-1))edge(x,y,x+1,y,0);
      if(!filled(x+1,y))edge(x+1,y,x+1,y+1,1);
      if(!filled(x,y+1))edge(x+1,y+1,x,y+1,2);
      if(!filled(x-1,y))edge(x,y+1,x,y,3);
    }
    if(!edges.size)throw Error('Empty silhouette mask');
    const loops=[],priority=[1,0,3,2];
    while(edges.size){
      const start=edges.keys().next().value,[sx,sy]=start.split(',').map(Number);
      let x=sx,y=sy,dir=0,points=[];
      do{
        points.push([x,y]);
        const k=key(x,y),list=edges.get(k);
        if(!list?.length)throw Error('Open silhouette outline');
        const index=list.length===1?0:priority.map(d=>list.findIndex(e=>(e.dir-dir+4)%4===d)).find(i=>i>=0);
        const next=list.splice(index,1)[0];if(!list.length)edges.delete(k);
        x=next.x;y=next.y;dir=next.dir;
      }while(x!==sx||y!==sy);
      points=points.filter(([x,y],i,a)=>{
        const p=a[(i+a.length-1)%a.length],q=a[(i+1)%a.length];
        return (x-p[0])*(q[1]-y)!==(y-p[1])*(q[0]-x);
      });
      loops.push(points);
    }
    return loops;
  }
  function maskPath(mask){
    const point=p=>p.map(n=>Number(n.toFixed(3))).join(' ');
    return contours(mask).map(loop=>{
      // Resample the grid boundary before smoothing, keeping holes as separate paths.
      const dense=[];
      for(let i=0;i<loop.length;i++){
        const a=loop[i],b=loop[(i+1)%loop.length],steps=Math.abs(b[0]-a[0])+Math.abs(b[1]-a[1]);
        for(let j=0;j<steps;j++)dense.push([a[0]+(b[0]-a[0])*j/steps,a[1]+(b[1]-a[1])*j/steps]);
      }
      const count=dense.length,radius=Math.min(4,Math.floor((count-1)/4));
      const weights=Array.from({length:2*radius+1},(_,i)=>Math.exp(-((i-radius)**2)/(2*1.35**2)));
      const total=weights.reduce((a,b)=>a+b,0);
      const smooth=dense.map((_,i)=>[0,1].map(axis=>weights.reduce((sum,w,j)=>
        sum+w*dense[(i+j-radius+count)%count][axis],0)/total));
      // Cubic curves preserve a continuous tangent around the outline.
      const at=i=>smooth[(i+count)%count],parts=['M'+point(at(0))];
      for(let i=0;i<count;i++){
        const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
        const c1=b.map((v,k)=>v+(c[k]-a[k])/6),c2=c.map((v,k)=>v-(d[k]-b[k])/6);
        parts.push('C'+point(c1)+' '+point(c2)+' '+point(c));
      }
      return parts.join('')+'Z';
    }).join('');
  }
  const canvasPaths=new WeakMap();
  function canvasPath(mask){
    if(typeof Path2D==='undefined'||!mask||mask.length!==N*N)return null;
    if(canvasPaths.has(mask))return canvasPaths.get(mask);
    // Empty projections have no outline to draw.
    const path=mask.some(Boolean)?new Path2D(maskPath(mask)):null;
    canvasPaths.set(mask,path);return path;
  }
  function render({name,secondLabel,front,side}){
    const title=escape(String(name||'Cloudform').slice(0,30));
    const label=escape(String(secondLabel||'Second view').slice(0,24).toUpperCase());
    const panels=[[12,'01 / CLOUD',maskPath(front)],[94,'02 / '+label,maskPath(side)]];
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="180mm" height="112mm" viewBox="0 0 180 112">
<title>Cloudform foldable display · ${title}</title>
<rect width="180" height="112" fill="#fff"/>
<g font-family="Arial, sans-serif" fill="#182943">
<text x="8" y="5" font-size="2.6">Print at 100% · Cut the solid outline · Fold the dashed line to 90° · Stand on the bottom edge</text>
<rect x="8" y="9" width="164" height="92" fill="none" stroke="#182943" stroke-width=".35"/>
<path d="M90 9v92" stroke="#60728b" stroke-width=".35" stroke-dasharray="2 1.5"/>
${panels.map(([x,caption,path])=>`<text x="${x+3}" y="17" font-size="3" letter-spacing=".4">CLOUDFORM / SHADOW GALLERY</text>
<text x="${x+3}" y="25" font-family="Georgia, serif" font-size="4.3" ${title.length>22?'textLength="68" lengthAdjust="spacingAndGlyphs"':''}>${title}</text>
<rect x="${x+3}" y="29" width="68" height="56" rx="1" fill="none" stroke="#a3afbf" stroke-width=".3"/>
<path d="${path}" transform="translate(${x+13} 29) scale(1.1)" fill="#182943" fill-rule="evenodd"/>
<text x="${x+3}" y="93" font-size="3.4" font-weight="bold">${caption}</text>`).join('')}
<path d="M8 107h50M8 105v4M58 105v4" stroke="#182943" stroke-width=".4"/>
<text x="61" y="108" font-size="2.8">50 mm scale check</text>
</g></svg>`;
  }
  return {contours,maskPath,canvasPath,render};
});
