(function(){
  'use strict';
  const G=window.Cloudform,$=id=>document.getElementById(id);
  function read(key,fallback){
    try{return JSON.parse(localStorage.getItem(key)||'null')??fallback;}catch(_){return fallback;}
  }
  function spec(raw){
    if(!raw||typeof raw!=='object')return null;
    const clamp=(n,a,b)=>Math.max(a,Math.min(b,Math.round(Number(n)||0)));
    return {name:String(raw.name||'Studio piece').slice(0,30),cloudShift:clamp(raw.cloudShift,-5,5),
      spireShift:clamp(raw.spireShift,-5,5),cloudStyle:clamp(raw.cloudStyle,0,2),cityStyle:clamp(raw.cityStyle,0,5),
      palette:clamp(raw.palette,0,8),edits:(Array.isArray(raw.edits)?raw.edits:[]).slice(0,600)};
  }
  function piece(raw){
    if(raw&&raw.spec){const s=spec(raw.spec);if(s)return {spec:s,name:s.name,masks:G.customSilhouettes(s)};}
    const id=raw&&Number.isInteger(raw.id)&&raw.id>=0&&raw.id<9?raw.id:0;
    return {id,name:G.pieceName(id),masks:G.silhouettes(id)};
  }
  function key(p){return p.spec?'c:'+JSON.stringify(p.spec):'b:'+p.id;}
  const liveFigure=document.createElement('figure'),liveCanvas=document.createElement('canvas'),liveCaption=document.createElement('figcaption');
  const liveLabel=document.createElement('span'),liveMeter=document.createElement('progress');
  liveFigure.id='liveSculpture';liveFigure.hidden=true;liveCanvas.width=960;liveCanvas.height=520;
  liveCanvas.setAttribute('role','img');liveCanvas.setAttribute('aria-label','Live rotating sculpture');
  liveLabel.textContent='Live sculpture · follows the player’s rotation';
  liveMeter.max=100;liveMeter.value=0;liveMeter.setAttribute('aria-label','Current shadow match');liveCaption.append(liveLabel,liveMeter);
  liveFigure.append(liveCanvas,liveCaption);document.querySelector('.live').append(liveFigure);
  let liveWanted=null,liveBusy=false,liveDrawn='',liveEpoch=0,liveUnavailable=false,audienceHeartbeat=0;
  let revealTimer=0,revealKey='',revealStage=-1,revealVisualStart=0,finishedRevealKey='';
  function heartbeat(){
    try{audienceHeartbeat=Date.now();localStorage.setItem('cloudform-audience-ready-v1',String(audienceHeartbeat));}catch(_){}
  }
  const revealShadow=document.createElement('canvas');revealShadow.width=revealShadow.height=196;
  function paintLive(image,job,canvas=liveCanvas){
    const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    const sky=c.createLinearGradient(0,0,w,h);sky.addColorStop(0,'#304f7e');sky.addColorStop(1,'#111e3c');c.fillStyle=sky;c.fillRect(0,0,w,h);
    c.strokeStyle='#b4d6f529';c.lineWidth=1;
    for(let x=0;x<w;x+=32){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();}
    for(let y=0;y<h;y+=32){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}
    const light=c.createRadialGradient(w*.5,h*.43,0,w*.5,h*.43,w*.48);
    light.addColorStop(0,'#a5d9ff66');light.addColorStop(1,'#4d8cc000');c.fillStyle=light;c.fillRect(0,0,w,h);
    c.fillStyle='#0b1835aa';c.beginPath();c.ellipse(w*.5,h*.72,w*.32,h*.065,0,0,Math.PI*2);c.fill();
    c.strokeStyle='#e8bc87aa';c.stroke();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    const s=image.width/408;
    if(job.surface){
      const dw=Math.min(w*.68,h*.96*310/240),dh=dw*240/310;
      c.drawImage(image,50*s,32*s,310*s,240*s,w*.01,(h-dh)/2,dw,dh);
      const side=Math.min(w*.25,h*.52),x=w*.72,y=(h-side)/2;
      paint(revealShadow,G.project(job.surface,job.angle-24),'263656','#f5e6c8');
      c.fillStyle='#d4ba91';c.fillRect(x-3,y-3,side+6,side+6);c.drawImage(revealShadow,x,y,side,side);
      c.fillStyle='#ffe0ad';c.font='600 16px Segoe UI, sans-serif';c.textAlign='center';c.fillText('LIVE SHADOW',x+side/2,y+side+24);
    }else c.drawImage(image,50*s,32*s,310*s,240*s,w*.05,-h*.08,w*.9,h*.99);
  }
  function hideLive(){
    if(liveWanted||liveDrawn){liveEpoch++;liveWanted=null;liveDrawn='';}
    liveFigure.hidden=true;document.querySelector('.live').classList.remove('has-live-art');
  }
  async function pumpLive(){
    if(liveBusy)return;liveBusy=true;
    try{
      while(liveWanted&&liveWanted.token!==liveDrawn){
        const job=liveWanted,epoch=liveEpoch;
        const image=await CloudInstallation.liveFrame(job.piece,job.angle,!!job.surface&&(job.angle===24||job.angle===114));
        if(epoch!==liveEpoch)continue;
        paintLive(image,job);liveDrawn=job.token;liveFigure.dataset.angle=String(G.normalize(job.angle-24));
        if(job.token.startsWith('reveal:')&&job.angle===24&&!revealVisualStart)revealVisualStart=Date.now();
        liveFigure.dataset.renderer=image.dataset.renderSource||'local';
        if(CloudInstallation.liveFallbackReason)liveFigure.dataset.fallback=CloudInstallation.liveFallbackReason;
        liveFigure.hidden=false;document.querySelector('.live').classList.add('has-live-art');
        if(location.protocol==='file:')await new Promise(resolve=>setTimeout(resolve,400));
      }
    }catch(error){liveUnavailable=true;liveFigure.dataset.error=String(error?.message||error);hideLive();}
    finally{liveBusy=false;}
  }
  function updateLive(state){
    const sample=read('cloudform-audience-angle-v1',null);
    if(liveUnavailable||state.phase!=='playing'||!sample||sample.revision!==state.revision||
      Date.now()-Number(sample.updated||0)>8000){hideLive();return;}
    const hasMatch=!state.spotter&&Number.isFinite(sample.match),match=Math.max(0,Math.min(100,Number(sample.match)||0));
    liveCanvas.setAttribute('aria-label','Live rotating sculpture');
    liveMeter.hidden=!hasMatch;liveMeter.value=match;
    liveLabel.textContent=hasMatch?'Live sculpture · '+match+'% shadow match':'Live sculpture · follows the player’s rotation';
    const p=piece(state.current),angle=G.normalize(Number(sample.angle)||0),palette=p.spec?p.spec.palette:p.id;
    queueSculpture(p,angle,JSON.stringify([state.revision,angle,palette]),state.revision);
  }
  function queueSculpture(p,angle,token,revision,surface=null){
    const palette=p.spec?p.spec.palette:p.id;
    if(liveWanted?.token===token||liveDrawn===token)return;
    if(liveWanted&&liveWanted.revision!==revision)liveEpoch++;
    liveWanted={token,revision,surface,angle:G.normalize(angle+24),piece:{key:key(p),masks:p.masks,palette}};
    pumpLive();
  }
  function stopReveal(){
    if(!revealKey)return;
    clearInterval(revealTimer);revealTimer=0;revealKey='';revealStage=-1;revealVisualStart=0;
    document.body.classList.remove('reveal-active');hideLive();
  }
  function syncReveal(state){
    const age=Date.now()-Number(state.revealAt||0);
    const eligible=state.phase==='won'&&!state.duel&&!liveUnavailable&&age>=0&&age<(revealKey?15000:4400)&&
      !matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.body.classList.contains('show-views');
    if(!eligible){stopReveal();return false;}
    const token=String(state.revision)+':'+String(state.revealAt);
    if(finishedRevealKey===token){stopReveal();return false;}
    if(revealKey===token)return true;
    stopReveal();hideLive();revealKey=token;document.body.classList.add('reveal-active');
    const p=piece(state.current),second=G.secondViewName(p.spec);
    const surface=G.buildHull(p.masks.front,p.masks.side).surface;
    liveCanvas.setAttribute('aria-label','Rotating sculpture and its live projected shadow');
    function frame(){
      if(liveUnavailable||matchMedia('(prefers-reduced-motion: reduce)').matches){stopReveal();render();return;}
      const elapsed=revealVisualStart?Date.now()-revealVisualStart:0;
      if(elapsed>=4400){finishedRevealKey=token;stopReveal();render();return;}
      // Hold both physical projections long enough to read them.
      const t=Math.max(0,Math.min(1,(elapsed-700)/2500)),ease=t*t*(3-2*t);
      const angle=Math.round(90*ease/3)*3;
      revealStage=elapsed<700?0:elapsed>=3200?1:-1;
      $('view0').classList.toggle('active',revealStage===0);
      $('view1').classList.toggle('active',revealStage===1);
      liveMeter.hidden=true;liveLabel.textContent='Pair complete · '+(revealStage===0?'01 / Cloud':revealStage===1?'02 / '+second:'Turning to '+second);
      queueSculpture(p,angle,'reveal:'+token+':'+angle,state.revision,surface);
    }
    frame();revealTimer=setInterval(frame,140);return true;
  }
  // Cache a small set of genuine projections for the empty-booth preview.
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let attractEpoch=0,attractTimer=0,attractOn=false,attractPaused=false,attractFrames=null,attractModel=null;
  function stopAttract(){
    if(attractOn){attractEpoch++;attractOn=false;clearInterval(attractTimer);attractTimer=0;}
    $('attractSculpture').hidden=true;$('attractToggle').hidden=true;
    document.querySelector('.live').classList.remove('has-attract');
  }
  async function syncAttract(eligible,current){
    if(!eligible||document.hidden){stopAttract();return;}
    const desired=key(current);
    if(attractModel&&attractModel.key!==desired){stopAttract();attractModel=null;attractFrames=null;}
    const epoch=attractEpoch;
    if(attractOn)return;
    attractOn=true;$('attractSculpture').hidden=false;
    $('attractToggle').hidden=motion.matches;
    $('attractToggle').textContent=attractPaused?'Resume preview':'Pause preview';
    document.querySelector('.live').classList.add('has-attract');
    try{
      attractModel||={key:desired,piece:{key:desired,masks:current.masks,palette:current.spec?current.spec.palette:current.id},
        surface:G.buildHull(current.masks.front,current.masks.side).surface};
      const show=frame=>{
        paintLive(frame.image,{surface:attractModel.surface,angle:frame.angle+24},$('attractCanvas'));
        $('attractCanvas').dataset.angle=String(frame.angle);
      };
      if(attractFrames?.length===1&&!motion.matches&&!attractPaused)attractFrames=null;
      if(!attractFrames){
        const frames=[];
        for(const angle of [0,7.5,15,22.5,30,37.5,45,52.5,60,67.5,75,82.5,90]){
          if(epoch!==attractEpoch||!attractOn)return;
          const image=await CloudInstallation.liveFrame(attractModel.piece,angle+24,angle===0||angle===90);
          if(epoch!==attractEpoch||!attractOn)return;
          // The software renderer reuses its canvas, so keep an independent frame.
          const snapshot=document.createElement('canvas');snapshot.width=image.width;snapshot.height=image.height;
          snapshot.getContext('2d').drawImage(image,0,0);
          frames.push({image:snapshot,angle});
          if(frames.length===1)show(frames[0]);
          if(motion.matches||attractPaused)break;
          await new Promise(resolve=>setTimeout(resolve,20));
        }
        if(epoch!==attractEpoch||!attractOn)return;
        attractFrames=frames;
      }
      show(attractFrames[0]);
      if(motion.matches||attractPaused||attractFrames.length<2)return;
      const order=[0,0,1,2,3,4,5,6,7,8,9,10,11,12,12,11,10,9,8,7,6,5,4,3,2,1];let i=0;
      attractTimer=setInterval(()=>{
        i=(i+1)%order.length;
        show(attractFrames[order[i]]);
      },300);
    }catch(_){if(epoch===attractEpoch)stopAttract();}
  }
  $('attractToggle').onclick=()=>{
    attractPaused=!attractPaused;clearInterval(attractTimer);attractTimer=0;
    stopAttract();render();
  };
  motion.addEventListener('change',()=>{stopAttract();if(attractFrames?.length===1&&!motion.matches)attractFrames=null;render();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAttract();else render();});
  heartbeat();setInterval(heartbeat,2000);
  window.addEventListener('pagehide',()=>{try{
    if(Number(localStorage.getItem('cloudform-audience-ready-v1'))===audienceHeartbeat)localStorage.removeItem('cloudform-audience-ready-v1');
  }catch(_){}});
  const maskPaths=new WeakMap();
  function paint(canvas,mask,ink,paper){
    if(window.CloudFoldCard&&typeof Path2D==='function'){
      let path=maskPaths.get(mask);
      if(!path){path=new Path2D(CloudFoldCard.maskPath(mask));maskPaths.set(mask,path);}
      const c=canvas.getContext('2d'),side=Math.min(canvas.width,canvas.height)*.88;
      c.fillStyle=paper;c.fillRect(0,0,canvas.width,canvas.height);c.save();
      c.translate((canvas.width-side)/2,(canvas.height-side)/2);c.scale(side/G.N,side/G.N);
      c.fillStyle='#'+ink;c.fill(path,'evenodd');c.restore();return;
    }
    const c=canvas.getContext('2d'),tile=document.createElement('canvas');
    const res=canvas.width>200?6:3,n=G.N*res;
    tile.width=tile.height=n;
    const t=tile.getContext('2d'),im=t.createImageData(n,n);
    const rgb=ink.match(/\w\w/g).map(v=>parseInt(v,16));
    const sample=(x,y)=>x>=0&&y>=0&&x<G.N&&y<G.N?mask[y*G.N+x]:0;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const fx=(x+.5)/res-.5,fy=(y+.5)/res-.5,ix=Math.floor(fx),iy=Math.floor(fy),u=fx-ix,v=fy-iy;
      const value=(sample(ix,iy)*(1-u)+sample(ix+1,iy)*u)*(1-v)+(sample(ix,iy+1)*(1-u)+sample(ix+1,iy+1)*u)*v;
      const a=Math.max(0,Math.min(1,(value-.32)/.36)),i=(y*n+x)*4;
      im.data[i]=rgb[0];im.data[i+1]=rgb[1];im.data[i+2]=rgb[2];im.data[i+3]=Math.round(a*a*(3-2*a)*255);
    }
    t.putImageData(im,0,0);c.fillStyle=paper;c.fillRect(0,0,canvas.width,canvas.height);
    const side=Math.min(canvas.width,canvas.height)*.88;
    c.imageSmoothingEnabled=true;c.drawImage(tile,(canvas.width-side)/2,(canvas.height-side)/2,side,side);
  }
  let pickSignature='',pickDraft=null;
  function renderPick(state,fresh){
    const panel=$('audiencePick'),p=state.pick;
    const valid=fresh&&(state.phase==='playing'||state.phase==='won')&&p&&
      Number.isSafeInteger(p.revision)&&p.revision===state.revision&&[-1,0,1,2].includes(p.current);
    panel.hidden=!valid;
    if(!valid){pickSignature='';pickDraft=null;return;}
    const choice=CloudAudiencePick.clean(read(CloudAudiencePick.key,null),p.revision);
    const signature=String(p.revision),groups=$('audienceChoices'),send=$('sendAudienceDesign');
    if(signature!==pickSignature){
      pickSignature=signature;
      pickDraft={revision:p.revision,cloudStyle:0,cityStyle:p.current===0?4:3};
      groups.replaceChildren();
      for(const [field,title,values] of [
        ['cloudStyle','1 / Cloud shape',[0,1,2]],['cityStyle','2 / Second shape',[3,4,5]]
      ]){
        const group=document.createElement('fieldset'),legend=document.createElement('legend');
        legend.textContent=title;group.appendChild(legend);
        const row=document.createElement('div');row.className='pick-options';group.appendChild(row);
        for(const value of values){
          const button=document.createElement('button'),canvas=document.createElement('canvas'),label=document.createElement('span');
          button.type='button';button.dataset.field=field;button.dataset.value=String(value);
          canvas.width=100;canvas.height=80;canvas.setAttribute('aria-hidden','true');
          const masks=G.customSilhouettes({cloudStyle:field==='cloudStyle'?value:0,cityStyle:field==='cityStyle'?value:3});
          paint(canvas,field==='cloudStyle'?masks.front:masks.side,'263656','#f5e6c8');
          label.textContent=field==='cloudStyle'?'Cloud '+(value+1):CloudAudiencePick.motifs[value-3];
          button.append(canvas,label);button.onclick=()=>{
            if(CloudAudiencePick.clean(read(CloudAudiencePick.key,null),p.revision))return;
            pickDraft[field]=value;renderPick(state,true);
          };
          row.appendChild(button);
        }
        groups.appendChild(group);
      }
    }
    const selected=choice||pickDraft;
    for(const button of groups.querySelectorAll('button')){
      button.setAttribute('aria-pressed',String(selected[button.dataset.field]===Number(button.dataset.value)));
      button.setAttribute('aria-disabled',String(!!choice));
    }
    const name=CloudAudiencePick.spec(selected).name;
    send.disabled=!!choice;
    send.onclick=()=>{
      const live=read('cloudform-display-v2',null);
      if(!live||live.pick?.revision!==p.revision||!['playing','won'].includes(live.phase)){render();return;}
      try{
        if(!CloudAudiencePick.clean(read(CloudAudiencePick.key,null),p.revision))
          localStorage.setItem(CloudAudiencePick.key,JSON.stringify(pickDraft));
        renderPick(state,true);
      }catch(_){$('audiencePickStatus').textContent='Local storage is unavailable on this display.';}
    };
    const status=choice?'Sent: '+name+'. The player can accept it after finishing.':'Selected: '+name+'.';
    if($('audiencePickStatus').textContent!==status)$('audiencePickStatus').textContent=status;
  }
  let installationKey='',pendingKey='',failedKey='',generation=0;
  function cancelInstallation(){if(pendingKey){pendingKey='';generation++;}}
  function render(){
    const raw=read('cloudform-display-v2',{}),state=raw&&typeof raw==='object'?raw:{};
    const current=piece(state.current||state.last),phase=state.phase,views=Math.max(0,Math.min(2,Number(state.views)||0));
    const fresh=Date.now()-(Number(state.updated)||0)<120000;
    renderPick(state,fresh);
    const live=fresh&&(phase==='playing'||phase==='handoff'),won=fresh&&phase==='won';
    const revealing=syncReveal(state);
    if(!revealing)updateLive(state);
    const second=G.secondViewName(current.spec),secondLower=second.toLowerCase();
    const duel=fresh?CloudDuel.clean(state.duel):null;
    $('duelLive').hidden=!duel;
    if(duel){
      const outcome=CloudDuel.outcome(duel),scores=$('duelLiveScores');scores.replaceChildren();
      $('duelLiveStatus').textContent=outcome?(outcome.kind==='winner'?'Player '+outcome.player+' wins':
        outcome.kind==='draw'?'Duel tied':'Assisted duel'):
        phase==='playing'?'Player '+(duel.turn+1)+' is playing':duel.turn===1?'Passing to player 2':'Player 1 ready';
      for(let i=0;i<2;i++){
        const row=document.createElement('li'),name=document.createElement('span'),value=document.createElement('b'),r=duel.results[i];
        name.textContent='Player '+(i+1);value.textContent=r?(r.result==='timeout'?'Time up':CloudRecords.seconds(Number(r.ms)||0)):'—';
        row.append(name,value);scores.append(row);
      }
    }
    $('city').nextElementSibling.textContent='02 / '+second;
    $('city').setAttribute('aria-label',second+' shadow');
    const status=fresh&&phase==='handoff'?'Cloud pinned · passing to player 2':
      live?(views?(state.relay?'Player 2 is finding the '+secondLower:'Cloud pinned · finding the '+secondLower):
        (state.relay?'Player 1 is finding the cloud':'A player is finding the cloud')):
      won?'Pair complete · '+current.name:'Turn the sculpture at the player station. Pin both shadows to add a piece.';
    if($('liveStatus').textContent!==status)$('liveStatus').textContent=status;
    $('view0').classList.toggle('active',revealing?revealStage===0:live&&views===0||won);
    $('view1').classList.toggle('active',revealing?revealStage===1:live&&views===1||won);
    paint($('cloud'),current.masks.front,'263656','#f5e6c8');
    paint($('city'),current.masks.side,'263656','#f5e6c8');
    const ranked=live||won||!state.last?current:piece(state.last);
    const board=CloudRecords.cleanBoard(read('cloudform-board-v2',[]));
    const times=board.find(r=>r.key===CloudRecords.keyFor(ranked.id,ranked.spec))?.times||[];
    $('boardName').textContent=ranked.name;
    const ranks=$('boardTimes');ranks.replaceChildren();
    if(!times.length){const li=document.createElement('li');li.className='no-times';li.textContent='No timed finishes yet';ranks.appendChild(li);}
    else times.slice(0,3).forEach((ms,i)=>{
      const li=document.createElement('li'),label=document.createElement('span'),time=document.createElement('b');
      label.textContent=String(i+1).padStart(2,'0');time.textContent=CloudRecords.seconds(ms);li.append(label,time);ranks.appendChild(li);
    });
    const ids=read('cloudform-gallery-v2',[]),custom=read('cloudform-studio-v1',[]);
    const list=[
      ...(Array.isArray(custom)?custom.slice(0,15).map(s=>piece({spec:s})):[]),
      ...(Array.isArray(ids)?[...new Set(ids.filter(i=>Number.isInteger(i)&&i>=0&&i<9))].map(id=>piece({id})):[])
    ];
    if(state.last){
      const last=piece(state.last),index=list.findIndex(p=>key(p)===key(last));
      if(index>0)list.unshift(...list.splice(index,1));
    }
    const exhibit=list.length>0&&!live&&!duel,featured=list.slice(0,5);
    syncAttract(!live&&!won&&!exhibit&&!duel&&!document.body.classList.contains('show-views'),current);
    const featureKey=exhibit?JSON.stringify(featured.map(p=>p.spec||p.id)):'';
    if(pendingKey&&pendingKey!==featureKey)cancelInstallation();
    if(exhibit&&featureKey!==installationKey&&featureKey!==failedKey&&!pendingKey){
      pendingKey=featureKey;const job=++generation,started=performance.now();
      const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=520;
      const pieces=featured.map(p=>({key:JSON.stringify(p.spec||p.id),masks:p.masks,
        palette:p.spec?p.spec.palette:p.id,second:G.secondViewName(p.spec)}));
      CloudInstallation.renderAsync(canvas,pieces,()=>generation===job).then(ok=>{
        if(!ok||generation!==job)return;
        const art=$('installationArt');art.getContext('2d').clearRect(0,0,art.width,art.height);
        art.getContext('2d').drawImage(canvas,0,0);art.dataset.renderMs=String(Math.round(performance.now()-started));
        installationKey=featureKey;pendingKey='';render();
      }).catch(error=>{if(generation===job){$('installationArt').dataset.renderError=String(error?.message||error);
        pendingKey='';failedKey=featureKey;render();}});
    }
    const ready=exhibit&&featureKey===installationKey;
    document.body.classList.toggle('exhibit-ready',ready);
    $('toggleViews').hidden=!ready;
    $('installation').hidden=!ready;
    $('installationPending').hidden=!pendingKey;
    $('installationStatus').textContent= $('liveStatus').textContent;
    if(exhibit){
      $('installationNote').textContent='Featured piece · '+featured[0].name+' · '+featured.length+' of '+list.length+' collected';
      const left=featured.filter((_,i)=>i>0&&i%2===1),right=featured.filter((_,i)=>i>0&&i%2===0).reverse();
      const names=[...left,featured[0],...right].map(p=>p.name).join(' · ');
      $('installationCast').textContent='On stage, left to right · '+names;
      $('installationArt').setAttribute('aria-label','Three-dimensional exhibition, left to right: '+names);
    }
    const grid=$('pieces');grid.replaceChildren();grid.hidden=!list.length;grid.classList.toggle('sparse',list.length<4);
    $('count').textContent=list.length+(list.length===1?' piece':' pieces');
    $('empty').hidden=list.length>0;
    for(const p of list){
      const f=document.createElement('figure'),art=document.createElement('div'),caption=document.createElement('figcaption');
      f.className='piece';art.className='art';caption.textContent=p.name;
      for(const mask of [p.masks.front,p.masks.side]){
        const c=document.createElement('canvas');c.width=130;c.height=100;c.setAttribute('aria-hidden','true');
        paint(c,mask,'f8dbac','#253b6e');art.appendChild(c);
      }
      f.append(art,caption);grid.appendChild(f);
    }
    if(list.length&&list.length<9){
      const el=document.createElement('div');el.className='placeholder';el.textContent='◇  Next sculpture';grid.appendChild(el);
    }
  }
  window.addEventListener('storage',e=>{
    if(e.key==='cloudform-audience-angle-v1'){updateLive(read('cloudform-display-v2',{}));return;}
    if(e.key===null||[CloudAudiencePick.key,'cloudform-display-v2','cloudform-gallery-v2','cloudform-studio-v1','cloudform-board-v2'].includes(e.key))render();
  });
  setInterval(render,30000);
  $('fullscreen').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch(_){}
  };
  $('toggleViews').onclick=()=>{
    const showing=document.body.classList.toggle('show-views');
    $('toggleViews').textContent=showing?'Show installation':'Show shadows';
    render();
  };
  document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'Exit full screen':'Full screen';});
  render();
})();
