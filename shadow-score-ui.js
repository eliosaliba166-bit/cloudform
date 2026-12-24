// Follow or author a moving shadow. No timing or identity data leaves the page.
(function(){
  'use strict';
  const $=id=>document.getElementById(id),G=Cloudform,S=CloudShadowScore,F=CloudFoldCard;
  let renderer=CloudMesh.renderer()||CloudSoftware.renderer({width:420,height:250});
  const palette=['#405a91','#72dbe3','#f0faff'];
  renderer.onContextLost?.(()=>{renderer=CloudSoftware.renderer({width:420,height:250});
    if(model)renderer.upload(CloudMesh.build(model.front,model.side,1));lastShadow='';});
  let score=S.examples[0],model=null,cache=new Map(),angle=0,mode='idle',started=0,lastFrame=0,nextTick=0,
    nextSample=0,samples=[],sum=0,ticks=0,frame=0,lastDraw=0,lastShadow='',drag=null,example=0,speed=1,lead=0,leadWanted=0;
  const held=new Set(),keys=new Set(['KeyA','KeyD','ArrowLeft','ArrowRight']);
  function trace(angles){
    if(!angles.length){$('tracePath').removeAttribute('d');return;}
    const turns=[angles[0]*5];for(let i=1;i<angles.length;i++)turns.push(turns[i-1]+S.delta(angles[i-1]*5,angles[i]*5));
    const low=Math.min(...turns),high=Math.max(...turns),range=Math.max(45,high-low);
    const d=turns.map((v,i)=>(i?'L':'M')+(8+624*i/(S.frames-1)).toFixed(1)+' '+(76-60*(v-low)/range).toFixed(1)).join('');
    $('tracePath').setAttribute('d',d);
  }
  function setModel(id){
    model=G.createModel(id);cache=new Map();lastShadow='';
    renderer.upload(CloudMesh.build(model.front,model.side,1));
    $('piece').value=String(id);
  }
  function shadow(a){
    const n=S.quantize(a)*5;if(!cache.has(n))cache.set(n,G.project(model.surface,n));return cache.get(n);
  }
  function backdrop(ctx,w,h){
    const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,'#34577e');g.addColorStop(1,'#182b49');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.strokeStyle='#b6d6f21c';ctx.lineWidth=1;
    for(let x=0;x<w;x+=24){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
    for(let y=0;y<h;y+=24){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
  }
  function drawShadow(canvas,mask,color){
    const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,s=Math.min(w,h)*.88;
    backdrop(c,w,h);const p=F.canvasPath(mask);if(!p)return;
    c.save();c.translate((w-s)/2,(h-s)/2);c.scale(s/G.N,s/G.N);c.fillStyle=color;
    c.shadowColor=color;c.shadowBlur=9;c.fill(p,'evenodd');c.restore();
  }
  function draw(t){
    const targetAngle=mode==='live'?lead:mode==='record'?angle:S.sample(score,t);
    const key=S.quantize(targetAngle)+'/'+S.quantize(angle);
    if(key!==lastShadow){drawShadow($('target'),shadow(targetAngle),'#9ce8ed');drawShadow($('live'),shadow(angle),'#f4bf82');lastShadow=key;}
    const canvas=$('sculpture'),c=canvas.getContext('2d');backdrop(c,canvas.width,canvas.height);
    const image=renderer.draw(angle,palette,canvas.width,canvas.height,4,.24);if(image)c.drawImage(image,0,0);
    $('degrees').textContent=Math.round(angle)+'°';$('turn').value=String(Math.round(angle)%360);
    $('leadDegrees').textContent=Math.round(lead)+'°';$('leadTurn').value=String(Math.round(lead)%360);
    const x=8+624*t/S.duration;$('traceCursor').setAttribute('d','M'+x.toFixed(1)+' 8V84');
  }
  function controls(){const busy=mode!=='idle';$('play').disabled=busy;$('record').disabled=busy;$('playTogether').disabled=busy;$('stop').disabled=!busy;
    $('piece').disabled=busy;$('nextExample').disabled=busy;$('load').disabled=busy;$('speed').disabled=busy;
    document.body.dataset.mode=mode;$('liveControls').hidden=mode!=='live';$('turnLabel').textContent=mode==='live'?'Follower’s sculpture':'Turn sculpture';
    $('code').disabled=busy;$('copy').disabled=busy||!S.decode($('code').value);}
  function stop(message){cancelAnimationFrame(frame);mode='idle';drag=null;held.clear();controls();$('modeLabel').textContent='Ready';
    $('status').textContent=message;trace(score.angles);draw(0);}
  function finish(){
    if(mode==='record'){
      const result=S.clean({id:Number($('piece').value),angles:samples});
      if(!result){stop('Movement was too short. Record again with at least 45° of total travel.');return;}
      score=result;$('code').value=S.encode(score);$('copy').disabled=false;
      $('shareStatus').textContent='Movement ready. Copy the code or follow your recording.';
      stop('Movement saved for this page.');
    }else{
      const result=ticks?Math.round(sum/ticks*100):0;$('match').textContent=result+'%';
      if(mode==='live'){
        const movement=S.clean({id:Number($('piece').value),angles:samples});
        if(!movement){$('match').textContent='—';stop('Live pair ended. The leader must move at least 45° to save a code.');return;}
        score=movement;$('code').value=S.encode(score);$('copy').disabled=false;
        $('shareStatus').textContent='Live movement saved. Copy its code for the next pair.';
      }
      stop('Performance complete. Your average shadow match was '+result+'%.');
    }
  }
  function loop(now){
    if(mode==='idle')return;
    if(now-lastFrame>350){stop('Performance paused after an interruption. Start again when ready.');return;}
    const dt=Math.min(100,now-lastFrame);lastFrame=now;
    if(mode==='live'){
      const direction=(a,b)=>Number(held.has(b))-Number(held.has(a));
      leadWanted=G.normalize(leadWanted+direction('KeyA','KeyD')*dt*.11);
      const difference=S.delta(lead,leadWanted),limit=dt*.18/speed;
      lead=G.normalize(lead+Math.max(-limit,Math.min(limit,difference)));
      angle=G.normalize(angle+direction('ArrowLeft','ArrowRight')*dt*.11);
    }
    const t=Math.min(S.duration,(now-started)/speed);$('time').value=t;
    if(mode==='record'||mode==='live'){
      const leaderAngle=mode==='live'?lead:angle;
      while(nextSample*S.step<=t&&samples.length<S.frames){samples=S.record(samples,Number($('piece').value),leaderAngle);nextSample++;trace(samples);}
    }
    if(mode!=='record'){
      while(nextTick<=t&&nextTick<=S.duration){
        sum+=S.match(shadow(angle),shadow(mode==='live'?lead:S.sample(score,nextTick)));ticks++;nextTick+=100;
      }
      if(ticks)$('match').textContent=Math.round(sum/ticks*100)+'%';
    }
    if(now-lastDraw>=55||t===S.duration){draw(t);lastDraw=now;}
    if(t>=S.duration){finish();return;}frame=requestAnimationFrame(loop);
  }
  function start(kind){
    if(mode!=='idle')return;mode=kind;speed=kind==='record'?1:Number($('speed').value);started=lastFrame=performance.now();lastDraw=0;nextTick=100;nextSample=1;
    sum=ticks=0;lead=leadWanted=angle;samples=kind==='record'||kind==='live'?S.record([],Number($('piece').value),angle):[];
    if(kind==='follow')angle=S.sample(score,0);else trace(samples);
    $('match').textContent=kind==='record'?'REC':'—';$('time').value=0;
    $('modeLabel').textContent=kind==='record'?'Recording movement':kind==='live'?'Live two-player':'Following shadow';
    $('status').textContent=kind==='record'?'Turn the sculpture for eight seconds.':kind==='live'?'Leader turns with A and D. Follower tracks with the arrow keys.':'Turn to match the moving target shadow.';
    controls();draw(0);frame=requestAnimationFrame(loop);
  }
  function turn(n){angle=G.normalize(n);if(mode==='idle')draw(0);}
  function load(s){score=s;angle=S.sample(score,0);setModel(score.id);trace(score.angles);$('match').textContent='—';$('time').value=0;draw(0);}
  $('piece').onchange=()=>{example=S.ids.indexOf(Number($('piece').value));load(S.examples[example]);$('code').value='';$('copy').disabled=true;};
  $('nextExample').onclick=()=>{example=(example+1)%S.examples.length;load(S.examples[example]);$('code').value='';$('copy').disabled=true;};
  $('turn').oninput=e=>turn(Number(e.target.value));$('left').onclick=()=>turn(angle-5);$('right').onclick=()=>turn(angle+5);
  function turnLead(n){if(mode==='live')leadWanted=G.normalize(n);}
  $('leadTurn').oninput=e=>turnLead(Number(e.target.value));$('leadLeft').onclick=()=>turnLead(leadWanted-5);$('leadRight').onclick=()=>turnLead(leadWanted+5);
  document.addEventListener('keydown',e=>{if(mode==='live'&&keys.has(e.code)){e.preventDefault();held.add(e.code);}});
  document.addEventListener('keyup',e=>held.delete(e.code));window.addEventListener('blur',()=>held.clear());
  const scene=$('sculpture');scene.onpointerdown=e=>{drag={x:e.clientX,angle};scene.setPointerCapture(e.pointerId);};
  scene.onpointermove=e=>{if(drag)turn(drag.angle+(e.clientX-drag.x)*.8);};
  scene.onpointerup=scene.onpointercancel=()=>{drag=null;};
  $('play').onclick=()=>start('follow');$('record').onclick=()=>start('record');$('playTogether').onclick=()=>start('live');
  $('stop').onclick=()=>stop('Performance stopped. Start again when ready.');
  $('load').onclick=()=>{const s=S.decode($('code').value);if(!s){$('shareStatus').textContent='Invalid movement code.';return;}
    load(s);$('copy').disabled=false;$('shareStatus').textContent='Movement loaded. Follow shadow to play it.';};
  $('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('code').value);$('shareStatus').textContent='Code copied.';}
    catch(_){$('code').focus();$('code').select();$('shareStatus').textContent='Code selected. Copy it with your keyboard.';}};
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode!=='idle')stop('Performance stopped when the page was hidden.');});
  if(new URLSearchParams(location.search).get('view')==='motion')$('backGame').href='?view=game';
  load(score);controls();
  if(location.hash==='#duet'){
    $('duet').hidden=false;$('duet').append($('playTogether'));
    const focusReady=()=>requestAnimationFrame(()=>$('playTogether').focus({preventScroll:true}));
    if(document.readyState==='complete')focusReady();else window.addEventListener('load',focusReady,{once:true});
  }
})();
