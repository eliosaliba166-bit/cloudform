// A local, identifier-free print of the completed partner repairs.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./shadow-repair.js'));
  else root.CloudPartnerCard=factory(root.CloudRepair);
})(globalThis,function(R){
  'use strict';
  function valid(proofs){
    return Array.isArray(proofs)&&proofs.length>=1&&proofs.length<=R.total&&Array.from(proofs).every(p=>p&&typeof p.firstTry==='boolean'&&
      Array.isArray(p.masks)&&p.masks.length===2&&Array.from(p.masks).every(m=>m&&m.length===81&&Array.from(m).every(v=>v===0||v===1))&&R.valid(...p.masks));
  }
  function drawHull(c,masks,cx,top,scale){
    const voxels=[],has=(x,y,z)=>x>=0&&x<9&&y>=0&&y<9&&z>=0&&z<9&&!!masks[0][y*9+x]&&!!masks[1][y*9+z];
    for(let y=0;y<9;y++)for(let z=0;z<9;z++)for(let x=0;x<9;x++)if(has(x,y,z))voxels.push([x,y,z]);
    voxels.sort((a,b)=>(a[0]+a[2]-a[1])-(b[0]+b[2]-b[1]));
    const project=([x,y,z])=>[cx+(x-z)*scale,top+((x+z)*.46+y*.92)*scale];
    function face(points,color){
      c.beginPath();points.forEach((p,i)=>{const [x,y]=project(p);if(i)c.lineTo(x,y);else c.moveTo(x,y);});
      c.closePath();c.fillStyle=color;c.fill();c.strokeStyle='#183047';c.lineWidth=.45;c.stroke();
    }
    for(const [x,y,z] of voxels){
      if(!has(x,y-1,z))face([[x,y,z],[x+1,y,z],[x+1,y,z+1],[x,y,z+1]],'#b8e4e6');
      if(!has(x+1,y,z))face([[x+1,y,z],[x+1,y+1,z],[x+1,y+1,z+1],[x+1,y,z+1]],'#5ba9bf');
      if(!has(x,y,z+1))face([[x,y,z+1],[x+1,y,z+1],[x+1,y+1,z+1],[x,y+1,z+1]],'#38748f');
    }
  }
  function render(canvas,proofs){
    if(!valid(proofs))throw Error('One to three completed repairs are required.');
    const width=556+(proofs.length-1)*422;
    canvas.width=width;canvas.height=900;
    const c=canvas.getContext('2d'),score=proofs.filter(p=>p.firstTry).length;
    const bg=c.createLinearGradient(0,0,width,900);bg.addColorStop(0,'#172a46');bg.addColorStop(1,'#0d192d');
    c.fillStyle=bg;c.fillRect(0,0,width,900);
    c.strokeStyle='#59738e';c.lineWidth=2;c.strokeRect(30,30,width-60,840);
    c.fillStyle='#ffc487';c.font='700 22px system-ui, sans-serif';c.fillText('CLOUDFORM  /  PARTNER REPAIR',72,85);
    c.fillStyle='#f5f2e8';c.font='500 56px Georgia, serif';c.fillText('Team run',72,156);
    const count=['','One repair','Two repairs','Three repairs'][proofs.length];
    c.fillStyle='#a9c8df';c.font='500 24px system-ui, sans-serif';c.fillText(count+' · front and side shadows',74,198);
    c.fillStyle='#ffc487';c.font='700 48px system-ui, sans-serif';c.textAlign='right';c.fillText(score+' / '+proofs.length,width-80,144);
    c.font='600 19px system-ui, sans-serif';c.fillText('FIRST-TRY SOLVES',width-80,181);c.textAlign='left';
    proofs.forEach((p,i)=>{
      const x=72+i*422,y=244,w=410;
      c.fillStyle='#203754';c.fillRect(x,y,w,508);c.strokeStyle='#526c86';c.strokeRect(x,y,w,508);
      c.fillStyle='#f5f2e8';c.font='700 25px system-ui, sans-serif';c.fillText('PAIR 0'+(i+1),x+20,y+42);
      for(let role=0;role<2;role++){
        const ox=x+25+role*190,oy=y+105,cell=17,mask=p.masks[role];
        c.fillStyle=role?'#ffc487':'#8eddec';c.font='700 16px system-ui, sans-serif';c.fillText(role?'SIDE':'FRONT',ox,oy-14);
        for(let row=0;row<9;row++)for(let col=0;col<9;col++){
          c.fillStyle=mask[row*9+col]?(role?'#ffc487':'#8eddec'):'#29435f';
          c.fillRect(ox+col*cell,oy+row*cell,cell-1,cell-1);
        }
      }
      c.fillStyle=p.firstTry?'#8eddec':'#c6d7eb';c.font='600 21px system-ui, sans-serif';
      c.fillText(p.firstTry?'First-try solve':'Practice solve',x+25,y+318);
      drawHull(c,p.masks,x+w/2,y+334,8);
      c.fillStyle='#a9c8df';c.font='16px system-ui, sans-serif';c.fillText('Illustrative visual hull',x+25,y+490);
    });
    c.fillStyle='#f5f2e8';c.font='500 29px Georgia, serif';c.fillText('Two views, one object.',72,813);
    c.fillStyle='#a9c8df';c.font='18px system-ui, sans-serif';c.fillText('Cloudform · Local booth edition',72,845);
    return canvas;
  }
  function download(proofs){
    const canvas=render(document.createElement('canvas'),proofs),a=document.createElement('a');
    a.download='cloudform-team-run.png';a.href=canvas.toDataURL('image/png');a.click();
  }
  return {valid,render,download};
});
