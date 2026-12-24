(function(){
  'use strict';
  const G=window.Cloudform,$=id=>document.getElementById(id);
  const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'null');}catch(_){return null;}};
  let heartbeatTime=0,modelKey='',model=null,queued=false,lastCue=null;
  function heartbeat(){
    try{heartbeatTime=Date.now();localStorage.setItem('cloudform-spotter-ready-v1',String(heartbeatTime));}
    catch(_){$('spotterStatus').textContent='Local storage is unavailable. Open both screens in the same browser profile.';}
  }
  function paint(canvas,mask){
    const c=canvas.getContext('2d'),tile=document.createElement('canvas'),res=4,n=G.N*res;tile.width=tile.height=n;
    const t=tile.getContext('2d'),image=t.createImageData(n,n);
    const sample=(x,y)=>mask&&x>=0&&y>=0&&x<G.N&&y<G.N?mask[y*G.N+x]:0;
    if(mask)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const fx=(x+.5)/res-.5,fy=(y+.5)/res-.5,ix=Math.floor(fx),iy=Math.floor(fy),u=fx-ix,v=fy-iy;
      const value=(sample(ix,iy)*(1-u)+sample(ix+1,iy)*u)*(1-v)+(sample(ix,iy+1)*(1-u)+sample(ix+1,iy+1)*u)*v;
      const a=Math.max(0,Math.min(1,(value-.32)/.36)),p=(y*n+x)*4;
      image.data[p]=38;image.data[p+1]=54;image.data[p+2]=86;image.data[p+3]=Math.round(a*a*(3-2*a)*255);
    }
    t.putImageData(image,0,0);
    const paper=c.createLinearGradient(0,0,canvas.width,canvas.height);
    paper.addColorStop(0,'#fff3d9');paper.addColorStop(1,'#e8d6b4');
    c.fillStyle=paper;c.fillRect(0,0,canvas.width,canvas.height);
    c.strokeStyle='#bda77f';c.lineWidth=2;c.strokeRect(8,8,canvas.width-16,canvas.height-16);
    const size=canvas.width*.88;c.imageSmoothingEnabled=true;
    c.drawImage(tile,(canvas.width-size)/2,(canvas.height-size)/2,size,size);
  }
  function render(){
    queued=false;
    const state=read('cloudform-display-v2')||{},live=read('cloudform-spotter-live-v1')||{};
    const active=state.spotter&&state.phase==='playing'&&Date.now()-Number(live.updated||0)<8000;
    if(!active){
      $('spotterStatus').textContent=state.spotter&&state.phase==='won'?'Pair complete · ready for the next sculpture':'Waiting for the operator to start.';
      $('spotterCue').textContent='Wait for the round';$('spotterCue').classList.remove('call');
      if(lastCue!==null){$('spokenCue').textContent='Round ended.';lastCue=null;}
      paint($('spotterTarget'),null);paint($('spotterLive'),null);return;
    }
    const current=state.current||{},key=JSON.stringify(current);
    if(key!==modelKey){
      const spec=current.spec;
      const masks=spec?G.customSilhouettes(spec):G.silhouettes(Number.isInteger(current.id)?current.id:0);
      model={...masks,...G.buildHull(masks.front,masks.side)};modelKey=key;
    }
    const view=live.view===1?1:0,name=view?G.secondViewName(current.spec):'Cloud';
    $('spotterStatus').textContent='View '+(view+1)+' · '+name;
    $('spotterTargetName').textContent='Target / '+name;
    $('spotterTarget').setAttribute('aria-label',name+' target shadow');
    paint($('spotterTarget'),view?model.side:model.front);
    paint($('spotterLive'),G.project(model.surface,Number(live.angle)||0));
    const ready=Number(live.match)>=90;
    if(ready!==lastCue){$('spokenCue').textContent=ready?'Call Pin.':'Keep turning.';lastCue=ready;}
    $('spotterCue').textContent=ready?'Call “Pin” · match ready':'Keep turning · '+Math.max(0,Math.min(100,Number(live.match)||0))+'%';
    $('spotterCue').classList.toggle('call',ready);
  }
  function queue(){if(!queued){queued=true;requestAnimationFrame(render);}}
  window.addEventListener('storage',e=>{if(e.key===null||['cloudform-display-v2','cloudform-spotter-live-v1'].includes(e.key))queue();});
  window.addEventListener('pagehide',()=>{
    try{if(Number(localStorage.getItem('cloudform-spotter-ready-v1'))===heartbeatTime)localStorage.removeItem('cloudform-spotter-ready-v1');}catch(_){}
  });
  $('fullscreen').onclick=async()=>{try{
    if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();
  }catch(_){}};
  document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'Exit full screen':'Full screen';});
  heartbeat();setInterval(heartbeat,1000);setInterval(queue,3000);render();
})();
