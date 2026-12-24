// Identifier-free studies of the actual occupied cells, including their exact projections.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./shadow-repair.js'));
  else root.CloudLightCard=factory(root.CloudRepair);
})(globalThis,function(R){
  'use strict';
  const N=R.N;
  function projections(cells){
    if(!Array.isArray(cells)||!cells.length)throw Error('A cell study is required.');
    const front=new Uint8Array(N*N),side=new Uint8Array(N*N),top=new Uint8Array(N*N),seen=new Set();
    for(const cell of cells){
      if(!Array.isArray(cell)||cell.length!==3||cell.some(v=>!Number.isInteger(v)||v<0||v>=N))throw Error('Invalid cell.');
      const [x,y,z]=cell,key=cell.join(',');
      if(seen.has(key))throw Error('Duplicate cell.');
      seen.add(key);front[y*N+x]=1;side[y*N+z]=1;top[z*N+x]=1;
    }
    return {front,side,top};
  }
  function swap(cells,y,a,b){
    projections(cells);
    if([y,a,b].some(v=>!Number.isInteger(v)||v<0||v>=N)||a===b)throw Error('Invalid layer swap.');
    return cells.map(([x,row,z])=>[x,row,row!==y?z:z===a?b:z===b?a:z]);
  }
  // Only offer swaps that actually change the third projection.
  function options(cells){
    const original=projections(cells),result=[];
    for(let y=0;y<N;y++){
      const zs=[...new Set(cells.filter(c=>c[1]===y).map(c=>c[2]))].sort((a,b)=>a-b);
      for(let i=0;i<zs.length;i++)for(let j=i+1;j<zs.length;j++){
        const changed=swap(cells,y,zs[i],zs[j]),top=projections(changed).top;
        if(top.some((v,k)=>v!==original.top[k]))result.push({y,a:zs[i],b:zs[j]});
      }
    }
    return result;
  }
  function drawModel(c,cells,box){
    const occupied=new Set(cells.map(v=>v.join(','))),has=(x,y,z)=>occupied.has([x,y,z].join(','));
    const project=(x,z,h)=>[(x-z)*9,(x+z)*4.5-h*8.5],corners=[];
    for(const x of [0,N])for(const z of [0,N])for(const h of [0,N])corners.push(project(x,z,h));
    const minX=Math.min(...corners.map(p=>p[0])),maxX=Math.max(...corners.map(p=>p[0]));
    const minY=Math.min(...corners.map(p=>p[1])),maxY=Math.max(...corners.map(p=>p[1]));
    const scale=Math.min(box.w/(maxX-minX),box.h/(maxY-minY));
    const ox=box.x+(box.w-(maxX-minX)*scale)/2-minX*scale;
    const oy=box.y+(box.h-(maxY-minY)*scale)/2-minY*scale;
    function face(points,color){
      c.beginPath();points.forEach((p,i)=>{const [x,y]=project(...p);if(i)c.lineTo(ox+x*scale,oy+y*scale);else c.moveTo(ox+x*scale,oy+y*scale);});
      c.closePath();c.fillStyle=color;c.fill();c.strokeStyle='#233a55';c.lineWidth=1;c.stroke();
    }
    for(const [x,y,z] of cells.slice().sort((a,b)=>(a[0]+a[2]-a[1])-(b[0]+b[2]-b[1])||a[0]-b[0]||a[2]-b[2])){
      const h=N-1-y;
      if(!has(x+1,y,z))face([[x+1,z,h],[x+1,z+1,h],[x+1,z+1,h+1],[x+1,z,h+1]],'#a86f4c');
      if(!has(x,y,z+1))face([[x,z+1,h],[x+1,z+1,h],[x+1,z+1,h+1],[x,z+1,h+1]],'#cf9461');
      if(!has(x,y-1,z))face([[x,z,h+1],[x+1,z,h+1],[x+1,z+1,h+1],[x,z+1,h+1]],'#f4c18b');
    }
  }
  function render(canvas,cells,model){
    if(!['A','B'].includes(model))throw Error('Invalid study label.');
    const views=projections(cells);canvas.width=1400;canvas.height=900;
    const c=canvas.getContext('2d');
    const bg=c.createLinearGradient(0,0,1400,900);bg.addColorStop(0,'#172a46');bg.addColorStop(1,'#0d192d');
    c.fillStyle=bg;c.fillRect(0,0,1400,900);c.strokeStyle='#59738e';c.lineWidth=2;c.strokeRect(30,30,1340,840);
    function text(value,x,y,font,color){c.font=font;c.fillStyle=color;c.fillText(value,x,y);}
    text('CLOUDFORM  /  LIGHT STUDY',72,85,'700 22px system-ui, sans-serif','#ffc487');
    text('Model '+model,72,160,'500 56px Georgia, serif','#f5f2e8');
    text('One cell arrangement · Three projections',74,201,'500 24px system-ui, sans-serif','#a9c8df');
    c.fillStyle='#203754';c.fillRect(72,240,580,490);c.strokeStyle='#526c86';c.strokeRect(72,240,580,490);
    drawModel(c,cells,{x:95,y:260,w:534,h:435});
    text('Axonometric view',96,707,'500 19px system-ui, sans-serif','#a9c8df');
    for(const [i,key] of ['front','side','top'].entries()){
      const x=686+i*220,y=325,cell=21,mask=views[key];
      text(key.toUpperCase(),x,y-18,'700 20px system-ui, sans-serif',i===2?'#ffc487':'#8eddec');
      for(let r=0;r<N;r++)for(let col=0;col<N;col++){
        c.fillStyle=mask[r*N+col]?(i===2?'#ffc487':'#8eddec'):'#29435f';
        c.fillRect(x+col*cell,y+r*cell,cell-1,cell-1);
      }
    }
    text('Front and side use height rows. Top uses side rows.',686,565,'500 18px system-ui, sans-serif','#a9c8df');
    text(cells.length+' occupied cells',686,610,'600 25px system-ui, sans-serif','#f5f2e8');
    text('Discrete study · cells may be disconnected',686,647,'500 18px system-ui, sans-serif','#a9c8df');
    text('Two views can leave more than one possible shape.',72,803,'500 30px Georgia, serif','#f5f2e8');
    text('Cloudform · Local light study',72,842,'500 18px system-ui, sans-serif','#a9c8df');
    return canvas;
  }
  function download(cells,model){
    const canvas=render(document.createElement('canvas'),cells,model),a=document.createElement('a');
    a.download='cloudform-light-study-'+model.toLowerCase()+'.png';a.href=canvas.toDataURL('image/png');a.click();
  }
  return {projections,swap,options,render,download};
});
