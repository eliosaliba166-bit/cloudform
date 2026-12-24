// Render the exact proposed sculpture and its two shadows for the spectator.
(function(root){
  'use strict';
  const colors={2:['#3987a7','#70e4ec','#e2ffff'],5:['#408b87','#8de9c8','#e6ffeb'],
    7:['#506fbb','#81caff','#e2f4ff']};
  function mount(canvas){
    const c=canvas.getContext('2d'),cache=new Map(),pending=new Map(),timers=new Map();
    const tile=document.createElement('canvas');let worker=null,wanted='',fallback=false;
    function backdrop(){
      const w=canvas.width,h=canvas.height,g=c.createLinearGradient(0,0,w,h);
      g.addColorStop(0,'#345681');g.addColorStop(1,'#17284a');c.fillStyle=g;c.fillRect(0,0,w,h);
      c.strokeStyle='#b4d6f522';c.lineWidth=1;
      for(let x=0;x<w;x+=26){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();}
      for(let y=0;y<h;y+=26){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}
      const glow=c.createRadialGradient(w/2,h*.4,0,w/2,h*.4,w*.45);
      glow.addColorStop(0,'#9bcfff55');glow.addColorStop(1,'#9bcfff00');c.fillStyle=glow;c.fillRect(0,0,w,h);
      c.fillStyle='#10203f99';c.beginPath();c.ellipse(w/2,h*.81,w*.3,h*.065,0,0,Math.PI*2);c.fill();
      c.strokeStyle='#e5bd8988';c.stroke();
    }
    function paint(image){
      backdrop();delete canvas.dataset.rendered;if(!image)return;
      const s=image.width/408,w=canvas.width,h=canvas.height,dh=h*.93,dw=dh*310/240;
      c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
      c.drawImage(image,50*s,32*s,310*s,240*s,(w-dw)/2,(h-dh)/2,dw,dh);
      canvas.dataset.rendered=wanted;
    }
    function save(key,image){cache.set(key,image);if(wanted===key)paint(image);}
    function slow(){
      fallback=true;if(worker)worker.terminate();worker=null;
      const job=pending.get(wanted);pending.clear();for(const timer of timers.values())clearTimeout(timer);timers.clear();if(!job)return;
      try{
        const renderer=CloudSoftware.renderer();renderer.upload(CloudMesh.build(job.front,job.side,1));
        const image=renderer.draw(34,job.palette,408,294,5, .24);save(wanted,image);renderer.destroy();
      }catch(_){paint(null);}
    }
    try{
      worker=new Worker('installation-worker.js');
      worker.onmessage=event=>{
        const {id,pixels,error}=event.data,job=pending.get(id);if(!job)return;
        if(error){slow();return;}
        pending.delete(id);clearTimeout(timers.get(id));timers.delete(id);tile.width=816;tile.height=588;
        const t=tile.getContext('2d'),im=t.createImageData(816,588);im.data.set(new Uint8ClampedArray(pixels));t.putImageData(im,0,0);
        const image=document.createElement('canvas');image.width=816;image.height=588;
        image.getContext('2d').drawImage(tile,0,0);save(id,image);
      };
      worker.onerror=event=>{event.preventDefault();slow();};
    }catch(_){fallback=true;}
    function update(cloudStyle,cityStyle){
      const pick=CloudAudiencePick.clean({revision:1,cloudStyle,cityStyle},1);if(!pick)return;
      const key=cloudStyle+'/'+cityStyle;if(key===wanted)return;wanted=key;
      const spec=CloudAudiencePick.spec(pick),masks=Cloudform.customSilhouettes(spec),palette=colors[spec.palette];
      document.querySelector('#previewCloud path').setAttribute('d',CloudFoldCard.maskPath(masks.front));
      document.querySelector('#previewCity path').setAttribute('d',CloudFoldCard.maskPath(masks.side));
      document.getElementById('previewCityLabel').textContent=CloudAudiencePick.motifs[cityStyle-3];
      canvas.setAttribute('aria-label','3D sculpture preview for '+spec.name);
      document.getElementById('previewStatus').textContent='Preview · '+spec.name;
      if(cache.has(key)){paint(cache.get(key));return;}
      paint(null);const job={id:key,key,front:masks.front,side:masks.side,palette,angle:34,detail:true};
      if(pending.has(key))return;pending.set(key,job);
      if(fallback){slow();return;}
      try{timers.set(key,setTimeout(slow,12000));worker.postMessage(job);}catch(_){slow();}
    }
    return {update};
  }
  root.CloudBoothPreview={mount};
})(globalThis);
