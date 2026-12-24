// A local exhibition of the most recently collected sculptures.
(function(root){
  'use strict';
  const glaze=[['#493660','#ed956f','#fff0bf'],['#8565c5','#bca9ff','#f8e4ff'],
    ['#3987a7','#70e4ec','#e2ffff'],['#b16c9e','#f2a6c9','#ffe9e6'],
    ['#596fb5','#9ba9ff','#e3e9ff'],['#408b87','#8de9c8','#e6ffeb'],
    ['#a66e9f','#d4a2f2','#f9e5ff'],['#506fbb','#81caff','#e2f4ff'],['#ad795c','#ffbe83','#fff0d1']];
  const meshCache=new Map();
  const imageCache=new Map(),requests=new Map();
  let worker=null,workerFailed=false,requestId=0,workerSource='';
  function stopWorker(error){
    workerFailed=true;if(worker)worker.terminate();worker=null;
    for(const p of requests.values()){clearTimeout(p.timer);p.reject(error);}requests.clear();
  }
  function getWorker(){
    if(worker||workerFailed)return worker;
    try{
      if(typeof Worker==='undefined'||location.protocol==='file:')return null;
      const bundle=document.getElementById('cloudform-package');
      if(bundle){
        if(!workerSource){
          const sources=JSON.parse(bundle.textContent).sources;
          workerSource=['geometry.js','surface.js','mesh.js','software.js','installation-worker.js'].map(n=>sources[n]).join('\n');
        }
        const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));
        try{worker=new Worker(url);}finally{URL.revokeObjectURL(url);}
      }else{
        if(!['http:','https:'].includes(location.protocol))return null;
        worker=new Worker(new URL('installation-worker.js',document.baseURI));
      }
      worker.onmessage=event=>{
        const msg=event.data,p=requests.get(msg.id);if(!p)return;
        requests.delete(msg.id);clearTimeout(p.timer);
        if(msg.error)p.reject(Error(msg.error));else p.resolve(msg.pixels);
      };
      worker.onerror=event=>{event.preventDefault();stopWorker(Error(event.message||'Installation worker unavailable'));};
      return worker;
    }catch(error){stopWorker(error);return null;}
  }
  async function imageFor(piece,angle,detail=false){
    const key=JSON.stringify([piece.key,angle,piece.palette,detail]);
    if(imageCache.has(key)){
      const image=imageCache.get(key);imageCache.delete(key);imageCache.set(key,image);return image;
    }
    const w=getWorker();if(!w)throw Error('Installation worker unavailable');
    const id=++requestId,pal=glaze[piece.palette%glaze.length]||glaze[2];
    const pixels=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>stopWorker(Error('Installation worker timed out')),30000);
      requests.set(id,{resolve,reject,timer});
      try{w.postMessage({id,key:piece.key,front:piece.masks.front,side:piece.masks.side,palette:pal,angle,detail});}
      catch(error){requests.delete(id);clearTimeout(timer);reject(error);}
    });
    const scale=detail?2:1,width=408*scale,height=294*scale;
    const tile=document.createElement('canvas');tile.width=width;tile.height=height;
    tile.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels),width,height),0,0);
    const image=document.createElement('canvas');image.width=width;image.height=height;image.dataset.renderSource='worker';
    const c=image.getContext('2d');c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    c.drawImage(tile,(408/2-34*4.1)*scale,(294/2-22*4.1)*scale,68*4.1*scale,49*4.1*scale);
    imageCache.set(key,image);if(imageCache.size>8)imageCache.delete(imageCache.keys().next().value);
    return image;
  }
  function meshFor(piece){
    let mesh=meshCache.get(piece.key);
    if(mesh)meshCache.delete(piece.key);
    else mesh=root.CloudMesh.build(piece.masks.front,piece.masks.side,1);
    meshCache.set(piece.key,mesh);
    if(meshCache.size>8)meshCache.delete(meshCache.keys().next().value);
    return mesh;
  }
  let localLiveRenderer=null,localLiveOnly=false,localLiveReason='';
  async function liveFrame(piece,angle,fine=false){
    if(!localLiveOnly&&location.protocol!=='file:'){
      try{return await imageFor(piece,angle,fine?'fine':true);}catch(error){localLiveOnly=true;localLiveReason=String(error?.message||error);}
    }
    // Keep the main thread responsive when a worker is unavailable.
    localLiveRenderer||=root.CloudSoftware.renderer({width:816,height:588});
    localLiveRenderer.upload(meshFor(piece));
    const image=localLiveRenderer.draw(angle,glaze[piece.palette%glaze.length]||glaze[2],816,588,8.2,.24);
    image.dataset.renderSource='local';return image;
  }
  function render(canvas,pieces,images=null){
    const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,items=pieces.slice(0,5);
    const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#101a36');sky.addColorStop(.58,'#2c4b76');sky.addColorStop(1,'#111f3a');
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    const light=c.createRadialGradient(w*.5,h*.40,0,w*.5,h*.40,w*.52);
    light.addColorStop(0,'#8bc9ef66');light.addColorStop(.48,'#5089c144');light.addColorStop(1,'#5089c100');c.fillStyle=light;c.fillRect(0,0,w,h);
    c.strokeStyle='#a6c8eb28';c.lineWidth=1;
    for(let i=0;i<12;i++){c.beginPath();c.ellipse(w*.5,h*.66,w*(.08+i*.047),h*(.12+i*.075),0,Math.PI,Math.PI*2);c.stroke();}
    for(let i=0;i<24;i++){c.beginPath();c.moveTo(w*.5,h*.62);c.lineTo(w*i/23,h);c.stroke();}
    for(let i=0;i<6;i++){const y=h*(.69+i*.055);c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}
    for(let i=0;i<115;i++){c.fillStyle=i%8===0?'#ffd8a099':'#c4e4ff66';c.fillRect((i*173+47)%997/997*w,(i*283+91)%887/887*h*.69,i%8===0?2:1,i%8===0?2:1);}
    if(!items.length)return;
    function panel(mask,cx,cy,pw,ph,label){
      const x=cx-pw/2,y=cy-ph/2;c.save();
      c.fillStyle='#0b1833cc';c.fillRect(x-3,y-3,pw+6,ph+6);
      const glass=c.createLinearGradient(x,y,x+pw,y+ph);glass.addColorStop(0,'#3e6092');glass.addColorStop(1,'#1a3157');
      c.fillStyle=glass;c.fillRect(x,y,pw,ph);c.strokeStyle='#d8b789aa';c.lineWidth=1.5;c.strokeRect(x+3,y+3,pw-6,ph-6);
      const n=root.Cloudform.N,res=4,tile=document.createElement('canvas');tile.width=tile.height=n*res;
      const t=tile.getContext('2d'),im=t.createImageData(n*res,n*res);
      const sample=(a,b)=>a>=0&&b>=0&&a<n&&b<n?mask[b*n+a]:0;
      for(let py=0;py<n*res;py++)for(let px=0;px<n*res;px++){
        const fx=(px+.5)/res-.5,fy=(py+.5)/res-.5,ix=Math.floor(fx),iy=Math.floor(fy),u=fx-ix,v=fy-iy;
        const a=(sample(ix,iy)*(1-u)+sample(ix+1,iy)*u)*(1-v)+(sample(ix,iy+1)*(1-u)+sample(ix+1,iy+1)*u)*v;
        const q=Math.max(0,Math.min(1,(a-.32)/.36)),j=(py*n*res+px)*4;
        im.data[j]=193;im.data[j+1]=232;im.data[j+2]=255;im.data[j+3]=Math.round(q*q*(3-2*q)*235);
      }
      t.putImageData(im,0,0);const sz=Math.min(pw*.80,ph*.73);c.drawImage(tile,cx-sz/2,cy-sz/2-ph*.06,sz,sz);
      c.fillStyle='#eed9b6';c.font='600 '+Math.round(ph*.085)+'px Segoe UI, sans-serif';c.textAlign='center';c.fillText(label,cx,y+ph*.92);c.restore();
    }
    panel(items[0].masks.front,w*.36,h*.25,w*.15,h*.34,'01 / CLOUD');
    panel(items[0].masks.side,w*.64,h*.25,w*.15,h*.34,'02 / '+(items[0].second||'Skyline').toUpperCase());
    const renderer=images?null:root.CloudSoftware.renderer();
    function exhibit(p,i,x,y,height){
      const pal=glaze[p.palette%glaze.length]||glaze[2];
      let image=images?.[i];
      if(!image){const mesh=meshFor(p);renderer.upload(mesh);image=renderer.draw(52+(i%3)*13,pal,408,294,4.1,.24);}
      const width=height*1.29;
      c.save();c.fillStyle='#09172eaa';c.shadowColor='#07142a';c.shadowBlur=height*.035;
      c.beginPath();c.ellipse(x,y,width*.39,height*.052,0,0,Math.PI*2);c.fill();c.shadowBlur=0;
      c.strokeStyle='#e8bc8799';c.lineWidth=Math.max(1,height*.005);c.stroke();
      c.drawImage(image,50,32,310,240,x-width/2,y-height*.88,width,height);c.restore();
    }
    const others=items.length-1;
    for(let j=0;j<others;j++){
      const side=j%2,rank=Math.floor(j/2),perSide=Math.ceil(others/2);
      const x=side?w*(.95-(rank+.5)*.23/perSide):w*(.05+(rank+.5)*.23/perSide);
      const height=Math.min(h*.62,w*.23/perSide*.95),y=h*(.82-.10*rank/Math.max(1,perSide-1));
      exhibit(items[j+1],j+1,x,y,height);
    }
    exhibit(items[0],0,w*.5,h*.92,h*.78);renderer?.destroy();
    c.strokeStyle='#d0e2ff55';c.strokeRect(10.5,10.5,w-21,h-21);
  }
  async function renderAsync(canvas,pieces,current=()=>true){
    const items=pieces.slice(0,5),images=[];
    try{
      for(let i=0;i<items.length;i++){
        if(!current())return false;
        images.push(await imageFor(items[i],52+(i%3)*13));
      }
    }catch(error){
      if(!current())return false;
      stopWorker(error);render(canvas,items);return true;
    }
    if(!current())return false;
    render(canvas,items,images);return true;
  }
  const api={render,renderAsync,liveFrame,get liveFallbackReason(){return localLiveReason;}};if(typeof module==='object'&&module.exports)module.exports=api;else root.CloudInstallation=api;
})(typeof globalThis==='object'?globalThis:this);
