(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudPostcard=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const WIDTH=1400,HEIGHT=900;
  function render(canvas,{name,front,side,palette,qr=null,secondLabel='Skyline'},paint){
    canvas.width=WIDTH;canvas.height=HEIGHT;
    const c=canvas.getContext('2d');
    c.fillStyle='#f3efe5';c.fillRect(0,0,WIDTH,HEIGHT);
    c.strokeStyle='#b9aa8e';c.lineWidth=2;c.strokeRect(30,30,WIDTH-60,HEIGHT-60);
    c.fillStyle='#974124';c.font='700 20px Segoe UI, sans-serif';c.fillText('CLOUDFORM  /  SHADOW GALLERY',66,76);
    c.fillStyle='#263656';c.font='500 58px Georgia, serif';c.fillText(String(name||'Cloudform').slice(0,30),66,151,1260);
    const panel=c.createLinearGradient(66,190,1334,740);panel.addColorStop(0,'#344d82');panel.addColorStop(1,'#182747');
    const panelHeight=qr?500:552;
    c.fillStyle=panel;c.fillRect(66,186,1268,panelHeight);
    c.strokeStyle='#e9d8b866';c.lineWidth=2;c.strokeRect(80,200,1240,panelHeight-28);
    c.strokeStyle='#e9d8b821';c.lineWidth=1;
    for(const center of [368,998]){
      for(const radius of [150,185,220]){c.beginPath();c.arc(center,442,radius,0,Math.PI*2);c.stroke();}
      c.beginPath();c.moveTo(center-235,442);c.lineTo(center+235,442);c.stroke();
    }
    c.strokeStyle='#e9d8b866';c.lineWidth=2;
    c.beginPath();c.moveTo(700,236);c.lineTo(700,qr?650:690);c.stroke();
    for(const [mask,x,label] of [[front,118,'01 / CLOUD'],[side,748,'02 / '+secondLabel.toUpperCase()]]){
      const tile=canvas.ownerDocument.createElement('canvas');tile.width=500;tile.height=qr?378:420;
      paint(tile,mask,palette,12);c.drawImage(tile,x,218,500,tile.height);
      c.fillStyle='#f5e8d2';c.font='700 18px Segoe UI, sans-serif';c.fillText(label,x+28,qr?638:685);
    }
    c.fillStyle='#263656';c.font='500 26px Georgia, serif';c.fillText('One sculpture. Two shadows.',66,802);
    c.fillStyle='#655845';c.font='18px Segoe UI, sans-serif';c.fillText('A Cloudform booth print',66,840);
    if(qr){
      c.imageSmoothingEnabled=false;c.drawImage(qr,1160,700,160,160);c.imageSmoothingEnabled=true;
      c.fillStyle='#655845';c.font='700 17px Segoe UI, sans-serif';c.fillText('Scan to play this challenge',875,790,275);
    }
    return canvas;
  }
  return {WIDTH,HEIGHT,render};
});
