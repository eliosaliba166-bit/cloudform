// Two visitors share one sculpture. All inputs stay inside the dialog.
(function(root){
  'use strict';
  function mount(dialog){
    const C=root.CloudCounter,G=root.Cloudform,$=id=>dialog.querySelector('#'+id),scene=$('counterScene');
    const renderer=root.CloudSoftware.renderer({width:720,height:420});
    const palette=['#493660','#ed956f','#fff0bf'],held=[false,false],keys={KeyA:0,KeyL:1};
    let state=null,model=null,round=-1,frame=0,last=0,paint=0,dirty=true,active=false,cache=new Map();
    function mask(canvas,data){
      const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,n=G.N*4,t=document.createElement('canvas');
      const outline=root.CloudFoldCard.canvasPath(data);
      if(outline){
        const s=Math.min(w,h)*.86;c.clearRect(0,0,w,h);c.save();
        c.translate((w-s)/2,(h-s)/2);c.scale(s/G.N,s/G.N);c.fillStyle='#99dce5';c.fill(outline,'evenodd');c.restore();return;
      }
      t.width=t.height=n;const ctx=t.getContext('2d'),im=ctx.createImageData(n,n),sample=(x,y)=>x>=0&&y>=0&&x<G.N&&y<G.N?data[y*G.N+x]:0;
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const fx=(x+.5)/4-.5,fy=(y+.5)/4-.5,ix=Math.floor(fx),iy=Math.floor(fy),u=fx-ix,v=fy-iy;
        const a=(sample(ix,iy)*(1-u)+sample(ix+1,iy)*u)*(1-v)+(sample(ix,iy+1)*(1-u)+sample(ix+1,iy+1)*u)*v;
        const i=(y*n+x)*4;im.data[i]=153;im.data[i+1]=220;im.data[i+2]=229;im.data[i+3]=255*Math.max(0,Math.min(1,(a-.32)/.36));
      }
      ctx.putImageData(im,0,0);c.clearRect(0,0,w,h);c.imageSmoothingQuality='high';const s=Math.min(w,h)*.86;c.drawImage(t,(w-s)/2,(h-s)/2,s,s);
    }
    function loadRound(){
      if(round===state.round)return;
      round=state.round;model=G.createModel(C.ids[round]);cache=new Map();
      renderer.upload(root.CloudMesh.build(model.front,model.side,1.5));dirty=true;
      $('counterRound').textContent='Sculpture '+(round+1)+' of '+C.ids.length;
    }
    function measure(){
      const key=state.view+'/'+Math.round(state.angle/2)*2;
      if(!cache.has(key))cache.set(key,C.match(model,G.normalize(Math.round(state.angle/2)*2),state.view));
      const cached=cache.get(key);
      return {...cached,score:Math.min(cached.score,G.orientationScore(state.angle,state.view*90))};
    }
    function draw(){
      if(!model||!state)return;
      const measured=measure(),ctx=scene.getContext('2d'),w=scene.width,h=scene.height;
      ctx.clearRect(0,0,w,h);const glow=ctx.createRadialGradient(w/2,h*.45,0,w/2,h*.45,w*.46);
      glow.addColorStop(0,'#48638e');glow.addColorStop(1,'#1b2c4c');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
      ctx.save();ctx.translate(w/2,h*.85);ctx.scale(1,.18);const shadow=ctx.createRadialGradient(0,0,0,0,0,w*.3);
      shadow.addColorStop(0,'#10192eaa');shadow.addColorStop(1,'#10192e00');ctx.fillStyle=shadow;ctx.beginPath();ctx.arc(0,0,w*.3,0,Math.PI*2);ctx.fill();ctx.restore();
      const image=renderer.draw(state.angle,palette,w,h,Math.min(w/80,h/46)*.80,.24);if(image)ctx.drawImage(image,0,0);
      mask($('counterTarget'),state.view?model.side:model.front);mask($('counterLive'),measured.projection);
      $('counterView').textContent=state.view?'Second shadow':'Cloud shadow';
      $('counterMatch').textContent=Math.floor(measured.score*100)+'% match';
      $('counterMatch').dataset.ready=String(G.canPin(measured.score,state.angle,state.view?0:null));
      dirty=false;
    }
    function release(){held.fill(false);}
    function controls(enabled){for(let i=0;i<2;i++)for(const prefix of ['counterTurn','counterPin'])$(prefix+i).disabled=!enabled;}
    function announce(message){$('counterStatus').textContent=message;}
    function vote(seat){
      if(!active||state.status!=='playing')return;
      const m=measure(),eligible=G.canPin(m.score,state.angle,state.view?0:null),result=C.vote(state,seat,performance.now(),eligible);
      const previous=state.round;state=result.state;announce(result.reason);dirty=true;
      if(state.status==='complete'){active=false;release();controls(false);$('counterRelaxed').disabled=false;$('counterRelaxedLabel').hidden=false;$('counterStart').textContent='Play again';$('counterStart').hidden=false;}
      else if(state.round!==previous)loadRound();
    }
    function step(seat){
      if(!active)return;state=C.advance(state,seat===0,seat===1,24);dirty=true;
    }
    function tick(t){
      if(!dialog.open){frame=0;return;}
      const dt=last?t-last:0;last=t;
      if(active&&!document.hidden){
        const before=state.angle;state=C.advance(state,held[0],held[1],dt);
        if(before!==state.angle)dirty=true;
        if(state.status==='timeout'){active=false;release();controls(false);$('counterRelaxed').disabled=false;$('counterRelaxedLabel').hidden=false;announce('Time up. Try the course again.');$('counterStart').textContent='Play again';$('counterStart').hidden=false;}
      }
      if(state){
        $('counterClock').textContent=state.remaining===null?'∞':Math.ceil(state.remaining/1000)+'s';
        $('counterAngle').textContent=(Math.round(state.angle)%360)+'°';
        for(let i=0;i<2;i++)$('counterSeat'+i).textContent=state.votes[i]!==null&&t-state.votes[i]<=state.agreementMs?'Agreed':'Ready';
      }
      if(dirty&&t-paint>90){draw();paint=t;}
      frame=requestAnimationFrame(tick);
    }
    function start(){
      const relaxed=$('counterRelaxed').checked;state=C.begin({relaxed});round=-1;active=true;release();controls(true);loadRound();
      $('counterRelaxed').disabled=true;$('counterRelaxedLabel').hidden=true;$('counterStart').hidden=true;$('counterTurn0').focus();
      announce(relaxed?'Turn together. Both players agree to pin.':'Turn together. Both players agree within three seconds to pin.');dirty=true;
    }
    $('counterStart').onclick=start;
    for(let seat=0;seat<2;seat++){
      const turn=$('counterTurn'+seat),pin=$('counterPin'+seat);
      turn.addEventListener('pointerdown',e=>{if(e.button!==0||!active)return;e.preventDefault();step(seat);held[seat]=true;turn.setPointerCapture(e.pointerId);});
      for(const ev of ['pointerup','pointercancel','lostpointercapture'])turn.addEventListener(ev,()=>{held[seat]=false;});
      turn.onclick=e=>{if(e.detail===0)step(seat);};pin.onclick=()=>vote(seat);
    }
    dialog.addEventListener('keydown',e=>{
      if(!active)return;
      if(Object.hasOwn(keys,e.code)){e.preventDefault();e.stopPropagation();const seat=keys[e.code];if(!e.repeat&&!held[seat])step(seat);held[seat]=true;}
      else if(e.code==='KeyS'||e.code==='KeyK'){e.preventDefault();e.stopPropagation();if(!e.repeat)vote(e.code==='KeyS'?0:1);}
    });
    dialog.addEventListener('keyup',e=>{if(Object.hasOwn(keys,e.code)){held[keys[e.code]]=false;e.preventDefault();e.stopPropagation();}});
    window.addEventListener('blur',release);document.addEventListener('visibilitychange',release);
    $('counterClose').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>{active=false;release();cancelAnimationFrame(frame);frame=0;last=0;});
    return {open(){
      state=C.begin();round=-1;active=false;release();controls(false);last=0;paint=0;loadRound();$('counterRelaxed').checked=false;$('counterRelaxed').disabled=false;$('counterRelaxedLabel').hidden=false;$('counterStart').hidden=false;$('counterStart').textContent='Start together';
      announce('Two players. One sculpture. Hold your turn control, then agree on each pin.');
      dialog.showModal();if(!frame)frame=requestAnimationFrame(tick);
    }};
  }
  root.CloudCounterUI={mount};
})(globalThis);
