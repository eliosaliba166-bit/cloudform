// Artwork for a shared Matchday poster. Geometry is supplied by the caller.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudCommission=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const labels=['Cup','Controller','Medal'];
  const accents=['#80dbe4','#f5ab85','#bcb0f1'];
  function progress(pieces,specs){
    return specs.map(s=>Array.isArray(pieces)&&pieces.some(p=>p&&p.name===s.name&&
      p.cloudShift===s.cloudShift&&p.spireShift===s.spireShift&&p.cloudStyle===s.cloudStyle&&
      p.cityStyle===s.cityStyle&&p.palette===s.palette&&Array.isArray(p.edits)&&p.edits.length===0));
  }
  function nextIndex(earned,current){
    if(!Array.isArray(earned)||!Number.isInteger(current)||current<0||current>=earned.length)return -1;
    for(let step=1;step<=earned.length;step++){
      const index=(current+step)%earned.length;
      if(!earned[index])return index;
    }
    return (current+1)%earned.length;
  }
  function maskPath(mask,n){
    const edges=new Map(),key=(x,y)=>x+','+y,filled=(x,y)=>x>=0&&y>=0&&x<n&&y<n&&mask[y*n+x];
    const edge=(x,y,a,b)=>{const k=key(x,y);if(!edges.has(k))edges.set(k,[]);edges.get(k).push([a,b]);};
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(filled(x,y)){
      if(!filled(x,y-1))edge(x,y,x+1,y);
      if(!filled(x+1,y))edge(x+1,y,x+1,y+1);
      if(!filled(x,y+1))edge(x+1,y+1,x,y+1);
      if(!filled(x-1,y))edge(x,y+1,x,y);
    }
    let d='';const fmt=p=>p.map(v=>Number(v.toFixed(2))).join(' '),mid=(a,b)=>a.map((v,i)=>(v+b[i])/2);
    while(edges.size){
      const start=edges.keys().next().value,points=[];let at=start;
      do{points.push(at.split(',').map(Number));const next=edges.get(at);
        if(!next)throw Error('Open silhouette');const p=next.pop();if(!next.length)edges.delete(at);at=key(...p);
      }while(at!==start);
      let ring=points;
      for(let pass=0;pass<3;pass++)ring=ring.map((p,i)=>p.map((v,j)=>
        (ring[(i+ring.length-1)%ring.length][j]+2*v+ring[(i+1)%ring.length][j])/4));
      d+='M'+fmt(mid(ring.at(-1),ring[0]));
      for(let i=0;i<ring.length;i++)d+='Q'+fmt(ring[i])+' '+fmt(mid(ring[i],ring[(i+1)%ring.length]));
      d+='Z';
    }
    return d;
  }
  function render(canvas,G,specs,earned){
    canvas.width=1440;canvas.height=800;
    const c=canvas.getContext('2d'),W=1440,H=800,cream='#fff1d6',ink='#192e54';
    const text=(value,x,y,font,color,align='left')=>{
      c.font=font;c.fillStyle=color;c.textAlign=align;c.fillText(value,x,y);c.textAlign='left';
    };
    const line=(x1,y1,x2,y2,color,width=1)=>{
      c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=width;c.stroke();
    };
    c.fillStyle=ink;c.fillRect(0,0,W,H);
    // Fine ruled lines and an uninterrupted ribbon connect the three medallions.
    c.save();c.globalAlpha=.22;
    for(let y=0;y<H;y+=14)line(0,y,W,y,'#6482aa');
    c.restore();
    c.beginPath();c.moveTo(0,440);c.bezierCurveTo(330,210,480,610,760,365);
    c.bezierCurveTo(1010,170,1200,540,1440,300);c.strokeStyle='#315582';c.lineWidth=68;c.stroke();
    c.strokeStyle='#6e95b7';c.lineWidth=2;c.stroke();
    text('CLOUDFORM  /  SHADOW GALLERY',66,49,'700 17px system-ui','#8ddfe7');
    text('Matchday',62,119,'500 70px Georgia, serif',cream);
    text('SHADOW SERIES',416,112,'700 19px system-ui','#ffc891');
    text('BOOTH EDITION',1374,48,'700 17px system-ui','#ffc891','right');
    text('COLLECTION  /  01',1374,78,'500 18px Georgia, serif',cream,'right');
    line(66,143,1374,143,'#8299b4');
    specs.forEach((s,i)=>{
      const x=[260,720,1180][i],y=394,r=174,active=!!earned[i],accent=accents[i];
      c.save();c.translate(x,y);
      const g=c.createRadialGradient(-45,-60,12,0,0,r);
      g.addColorStop(0,active?'#426c94':'#304564');g.addColorStop(1,'#20365a');
      c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=g;c.fill();
      for(const radius of [r,r-10,r-22]){c.beginPath();c.arc(0,0,radius,0,Math.PI*2);
        c.strokeStyle=active?accent:'#657995';c.lineWidth=radius===r?3:1;c.stroke();}
      for(let a=0;a<60;a++){const t=a*Math.PI/30,outer=r-13,inner=outer-(a%5===0?9:4);
        line(Math.cos(t)*inner,Math.sin(t)*inner,Math.cos(t)*outer,Math.sin(t)*outer,active?accent:'#657995');}
      const masks=G.customSilhouettes(s),shape=new Path2D(maskPath(masks.side,G.N));
      c.translate(-126,-126);c.scale(5.15,5.15);
      if(active){
        c.save();c.translate(1.5,2);c.fillStyle=accent;c.fill(shape);c.restore();
        c.fillStyle=cream;c.fill(shape);
      }else{c.strokeStyle='#8192aa';c.lineWidth=.45;c.setLineDash([1.2,1]);c.stroke(shape);}
      c.restore();
      // A smaller cloud seal identifies the paired view on each medallion.
      c.save();c.translate(x+121,y+115);c.beginPath();c.arc(0,0,39,0,Math.PI*2);
      c.fillStyle='#20365a';c.fill();c.strokeStyle=active?accent:'#657995';c.lineWidth=2;c.stroke();
      c.translate(-28,-28);c.scale(1.14,1.14);
      const cloud=new Path2D(maskPath(masks.front,G.N));
      if(active){c.fillStyle=accent;c.fill(cloud);}else{c.lineWidth=1.1;c.stroke(cloud);}
      c.restore();
      text('0'+(i+1)+'  /  '+labels[i].toUpperCase(),x,605,'700 20px system-ui',active?accent:'#a4b2c4','center');
      text(active?'Cloud + '+G.secondViewName(s).toLowerCase()+' · pinned':'Awaiting a pair',x,635,'500 19px Georgia, serif',cream,'center');
    });
    line(66,675,1374,675,'#8299b4');
    const count=earned.filter(Boolean).length;
    text(count===3?'COMPLETE COLLECTION':'COLLECTION IN PROGRESS',66,718,'700 19px system-ui','#8ddfe7');
    text('One sculpture. Two shadows.',66,757,'500 24px Georgia, serif',cream);
    text(count+' / 3 PIECES',1374,744,'700 25px system-ui','#ffc891','right');
  }
  return {progress,nextIndex,maskPath,render};
});
