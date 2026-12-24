(function () {
  'use strict';
  // A failed deferred asset must not leave a playable-looking, broken round.
  const modules=[
    ['geometry.js','Cloudform'],['surface.js','CloudSurface'],['session.js','CloudSession'],['records.js','CloudRecords'],
    ['circuit.js','CloudCircuit'],['replay.js','CloudReplay'],['kiosk.js','CloudKiosk'],['duel.js','CloudDuel'],
    ['counterturn.js','CloudCounter'],['counterturn-ui.js','CloudCounterUI'],['model-export.js','CloudModelExport'],
    ['shadow-stand.js','CloudShadowStand'],['shadow-carve.js','CloudCarve'],['shadow-workshop.js','CloudWorkshop'],
    ['fold-card.js','CloudFoldCard'],['booth-client.js','CloudBoothClient'],['commission.js','CloudCommission'],
    ['audience-pick.js','CloudAudiencePick'],['storage.js','CloudStorage'],['gamepad.js','CloudGamepad'],
    ['mesh.js','CloudMesh'],['software.js','CloudSoftware'],['postcard.js','CloudPostcard'],['share.js','CloudShare'],['qrcode.js','qrcode']
  ];
  const missing=modules.findIndex(([,name])=>!globalThis[name]);
  if(missing>=0){
    const source=document.currentScript?.src;
    const notice=document.createElement('p');notice.id='bootStatus';notice.setAttribute('role','alert');
    notice.textContent='Loading Cloudform components…';document.body.prepend(notice);
    const fail=()=>{document.getElementById('action').disabled=true;notice.textContent='Cloudform could not load all components. ';const retry=document.createElement('button');
      retry.textContent='Reload';retry.onclick=()=>location.reload();notice.append(retry);};
    if(!source||globalThis.__cloudformBootRetry){fail();return;}
    globalThis.__cloudformBootRetry=true;
    const load=name=>new Promise((resolve,reject)=>{
      const script=document.createElement('script'),url=new URL(name,source);url.searchParams.set('retry','1');
      script.src=url.href;script.onload=()=>{script.remove();resolve();};script.onerror=()=>{script.remove();reject(Error(name));};document.head.append(script);
    });
    (async()=>{
      try{
        for(const [file] of modules.slice(missing))await load(file);
        if(modules.some(([,name])=>!globalThis[name]))throw Error('Component unavailable');
        notice.remove();await load('app.js');
      }catch(_){if(!notice.isConnected)document.body.prepend(notice);fail();}
    })();
    return;
  }
  const G = window.Cloudform, $ = id => document.getElementById(id);
  try{
    $('updateNotice').hidden=!CloudStorage.upgrade(localStorage);
    $('dismissUpdate').onclick=()=>{localStorage.removeItem('cloudform-update-notice-v2');$('updateNotice').hidden=true;};
  }catch(_){}
  const scene = $('scene'), ctx = scene.getContext('2d');
  const renderPreference=new URLSearchParams(location.search).get('renderer');
  let gpuRenderer=renderPreference==='canvas'?null:
    window.CloudMesh.renderer({allowPerformanceCaveat:renderPreference==='webgl'});
  let sculptureRenderer=gpuRenderer||CloudSoftware.renderer();
  let stageDetail=false,stageDetailTimer=0,stageDetailRenderer=null;
  function settleStageDetail(){
    clearTimeout(stageDetailTimer);stageDetail=false;
    if(!gpuRenderer)stageDetailTimer=setTimeout(()=>{stageDetail=true;dirty=true;},220);
  }
  scene.dataset.renderer=gpuRenderer?'webgl':'canvas';
  function useCanvasRenderer(reason){
    if(!gpuRenderer)return;
    gpuRenderer.destroy();gpuRenderer=null;sculptureRenderer=CloudSoftware.renderer();
    if(model)sculptureRenderer.upload(CloudMesh.build(model.front,model.side,1.5),CloudMesh.build(model.front,model.side,1));
    scene.dataset.renderer='canvas';scene.dataset.renderReason=reason;dirty=true;settleStageDetail();
  }
  gpuRenderer?.onContextLost(()=>useCanvasRenderer('context-lost'));
  const sprite=document.createElement('canvas'), resolution=4;
  sprite.width=68*resolution; sprite.height=G.N*resolution;
  const spriteCtx=sprite.getContext('2d'), pixels=spriteCtx.createImageData(sprite.width,sprite.height);
  const depthBuffer=new Float32Array(sprite.width*sprite.height);
  const projectionSprite=document.createElement('canvas');
  projectionSprite.width=sprite.width;projectionSprite.height=sprite.height;
  const projectionCtx=projectionSprite.getContext('2d'),projectionPixels=projectionCtx.createImageData(sprite.width,sprite.height);
  const shadowCanvas=document.createElement('canvas');
  shadowCanvas.width=196; shadowCanvas.height=196;
  const shadowCtx=shadowCanvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RESULT_HOLD_MS=30000;
  const palettes = [
    ['#493660','#ed956f','#fff0bf'], ['#8565c5','#bca9ff','#f8e4ff'],
    ['#3987a7','#70e4ec','#e2ffff'], ['#b16c9e','#f2a6c9','#ffe9e6'],
    ['#596fb5','#9ba9ff','#e3e9ff'], ['#408b87','#8de9c8','#e6ffeb'],
    ['#a66e9f','#d4a2f2','#f9e5ff'], ['#506fbb','#81caff','#e2f4ff'],
    ['#ad795c','#ffbe83','#fff0d1']
  ];
  let id = 0, model, angle = 36, phase = 'ready', pins = [], practice = false, relay = false, spotter = false, together = false, handoffAt = 0, custom = null;
  let replayTrace=null,turnReplay=null,replayFrame=0,replayPosition=0,replayPlaying=false,replayStart=0,replayLastDraw=-Infinity,replayShadowKey=null;
  let modelPreviewRenderer=null,modelPreviewFineRenderer=null,modelPreviewMesh=null,modelPreviewFineTimer=0,modelPreviewSettled=false,
    modelWorker=null,modelJob=0,modelFallback=0,modelWatchdog=0,modelWorkerSource=null,duel=null;
  let boothRun=null,boothPick=null,boothPoll=0,boothStarting=false,boothInviteBase=null;
  function setBoothInvite(id=null){
    if(!boothInviteBase)return;
    const url=new URL('booth.html',boothInviteBase);if(id)url.searchParams.set('run',id);
    const input=$('boothInviteUrl');if(input.value===url.href)return;
    input.value=url.href;$('boothInviteLink').href=url.href;
    try{CloudShare.drawQr($('boothInviteQr'),url.href,qrcode);$('boothInviteQr').hidden=false;}
    catch(_){$('boothInviteQr').hidden=true;}
  }
  function configureBoothInvite(urls){
    const current=location.origin+'/',valid=(Array.isArray(urls)?urls:[]).filter(value=>{
      try{const u=new URL(value);return u.protocol==='http:'&&CloudBoothClient.localHost(u.hostname)&&u.pathname==='/'&&!u.username&&!u.password;}catch(_){return false;}
    });
    const loopback=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
    const choices=[...new Set(loopback?[...valid,current]:[current,...valid])];
    const select=$('boothInviteHost');select.replaceChildren(...choices.map(value=>{
      const option=document.createElement('option');option.value=value;option.textContent=value;return option;
    }));
    const apply=()=>{
      boothInviteBase=select.value;const host=new URL(boothInviteBase).hostname;
      $('boothInviteHint').textContent=['localhost','127.0.0.1','[::1]'].includes(host)
        ?'This address works on this computer only. Open a printed booth address for phones.'
        :'Choose the address on the spectators’ network.';
      setBoothInvite(boothRun?.id);
    };
    select.onchange=apply;apply();
  }
  function closeBoothRun(){
    clearInterval(boothPoll);boothPoll=0;
    const old=boothRun;boothRun=null;boothPick=null;setBoothInvite();
    if(old)CloudBoothClient.request('cancel',{data:{id:old.id},secret:old.secret}).catch(()=>{});
  }
  function saveBoothPick(pick,revision,ballot=null){
    if(!pick||revision!==displayRevision)return;
    const clean=CloudAudiencePick.clean({...pick,revision},revision);
    if(clean){boothPick={...clean,ballot};updateAudienceNext();}
  }
  function finishBoothRun(){
    const run=boothRun;if(!run)return;
    clearInterval(boothPoll);boothPoll=0;boothRun=null;setBoothInvite();
    if(assisted||roundPaused||run.pins.length!==2){
      CloudBoothClient.request('cancel',{data:{id:run.id},secret:run.secret}).catch(()=>{});
      $('boothStatus').textContent='Assisted rounds do not enter the shared board.';return;
    }
    $('boothStatus').textContent='Sending the completed run to the booth board…';
    Promise.resolve(run.progress).then(()=>{
      if(!run.progress)throw Error('First pin was not recorded.');
      return CloudBoothClient.request('finish',{data:{id:run.id,pins:run.pins,assisted:false},secret:run.secret});
    }).then(result=>{
      if(displayRevision!==run.revision)return;
      saveBoothPick(result.pick,run.revision,result.ballot||null);
      $('boothStatus').textContent='Run added to the shared board · '+CloudRecords.seconds(result.ms);
      const comparison=CloudRecords.benchmarkText(run.benchmark,result.ms);
      if(comparison){$('boothTarget').hidden=false;$('boothTarget').textContent=comparison;}
      if(phase==='won')$('message').textContent='Both views pinned. Shared board time · '+CloudRecords.seconds(result.ms)+'.';
    }).catch(()=>{
      CloudBoothClient.request('cancel',{data:{id:run.id},secret:run.secret}).catch(()=>{});
      if(displayRevision===run.revision)$('boothStatus').textContent='Shared board unavailable. Your local result remains.';
    });
  }
  $('boothStart').onclick=async()=>{
    if(boothStarting||!['ready','won','lost'].includes(phase))return;
    const revision=displayRevision;boothStarting=true;$('boothStart').disabled=true;
    $('boothStatus').textContent='Connecting to the booth…';
    try{
      const run=await CloudBoothClient.request('start',{data:{}});
      if(displayRevision!==revision||!['ready','won','lost'].includes(phase)){
        CloudBoothClient.request('cancel',{data:{id:run.id},secret:run.secret}).catch(()=>{});return;
      }
      load(0,matchdaySpecs[0]);setMode('solo',true);
      boothRun={...run,revision:displayRevision,pins:[]};
      setBoothInvite(run.id);
      const target=CloudRecords.benchmarkText(run.benchmark);
      $('boothTarget').hidden=!target;$('boothTarget').textContent=target;
      $('boothStatus').textContent=run.label+' · shared sprint';
      start();
      $('paceStatus').textContent=run.label+' · shared sprint';
      const active=boothRun;
      const poll=()=>CloudBoothClient.request('run',{secret:active.secret}).then(result=>{
        if(boothRun===active)saveBoothPick(result.pick,active.revision);
      }).catch(()=>{});
      boothPoll=setInterval(poll,2500);
    }catch(_){$('boothStatus').textContent='Could not start a shared sprint. Check the booth connection.';}
    finally{boothStarting=false;$('boothStart').disabled=false;}
  };
  function cancelModelJob(){
    modelJob++;if(modelWorker){modelWorker.terminate();modelWorker=null;}
    clearTimeout(modelFallback);clearTimeout(modelWatchdog);modelFallback=0;modelWatchdog=0;$('exportModel').disabled=false;
  }
  let kioskEnabled=false,lastKioskMove=0;
  try{kioskEnabled=localStorage.getItem('cloudform-kiosk-v1')==='on';}catch(_){}
  const kiosk=CloudKiosk.begin(kioskEnabled,performance.now());
  $('kioskEnabled').checked=kiosk.enabled;
  function markKioskActivity(){if(kiosk.enabled&&!$('idleDialog').open)CloudKiosk.touch(kiosk,performance.now());}
  let lastSpotterWrite=0,spotterWriteTimer=0;
  function spotterReady(){
    try{return Date.now()-Number(localStorage.getItem('cloudform-spotter-ready-v1')||0)<8000;}catch(_){return false;}
  }
  function publishSpotter(){
    if(!spotter||phase!=='playing')return;
    const delay=100-(performance.now()-lastSpotterWrite);
    if(delay>0){
      if(!spotterWriteTimer)spotterWriteTimer=setTimeout(()=>{spotterWriteTimer=0;publishSpotter();},delay+2);
      return;
    }
    clearTimeout(spotterWriteTimer);spotterWriteTimer=0;
    lastSpotterWrite=performance.now();
    try{localStorage.setItem('cloudform-spotter-live-v1',JSON.stringify({angle:G.normalize(angle+offset()),
      match:Math.floor(currentMatch*100),view:pins.length,updated:Date.now()}));}catch(_){}
  }
  const matchdaySpecs=CloudCircuit.specs;
  const matchdayIndex=spec=>matchdaySpecs.findIndex(p=>spec?.name===p.name&&spec.cityStyle===p.cityStyle&&
    spec.cloudShift===p.cloudShift&&spec.spireShift===p.spireShift&&spec.cloudStyle===p.cloudStyle&&
    spec.palette===p.palette&&spec.edits?.length===0);
  const isMatchday=spec=>matchdayIndex(spec)>=0;
  let circuit=null,circuitRecord=false,circuitTarget=null,circuitPins=[],shownCircuitProof=null;
  const circuitBests={1:null,2:null};
  for(const course of [1,2]){
    try{const best=CloudCircuit.cleanBest(JSON.parse(localStorage.getItem('cloudform-circuit-v'+course)||'null'));
      if(best&&(best.course||1)===course)circuitBests[course]=best;}catch(_){}
  }
  const circuitCourse=()=>circuit?.course||1;
  let deadline = 0, pausedAt = 0, animation = null, drag = null, dirty = true, idleTimer = null;
  const resultPointers=new Set();
  let lastDraw = 0, lastMatch = 0, currentMatch = 0, collected = [], customPieces = [], storageOK = true;
  let padPolling=false,padState=null,padTime=0,padShown='';
  function readPads(){try{return navigator.getGamepads?navigator.getGamepads():[];}catch(_){return [];}}
  function pollPad(t){
    if(!padPolling)return;
    if(document.hidden||$('counterDialog').open){padState=null;padTime=t;return;}
    const pads=readPads(),result=CloudGamepad.step(pads,padState,padTime?(t-padTime)/1000:0);
    padTime=t;padState=result.state;
    const mode=result.state?'standard':Array.from(pads).some(p=>p&&p.connected!==false)?'unsupported':'';
    if(mode!==padShown){
      padShown=mode;$('padStatus').hidden=!mode;
      $('padStatus').textContent=mode==='standard'?'Controller connected · Stick or D-pad to rotate · Bottom button to pin · Top button for a hint · Right button to pause or close':
        mode==='unsupported'?'Controller layout unsupported · Use the keyboard, pointer or touch controls.':'';
    }
    if(!result.state){padPolling=false;return;}
    if(result.action||result.hint||result.back||result.delta)markKioskActivity();
    if($('idleDialog').open){if(result.action||result.back)continueKiosk();return;}
    const dialog=document.querySelector('dialog[open]');
    if(dialog){if(result.back||(dialog===$('pauseDialog')&&result.action))dialog.close();return;}
    if(result.back&&(phase==='playing'||phase==='handoff')){$('pauseRound').click();return;}
    if(result.action)$('action').click();
    if(result.hint)$('assist').click();
    if(result.delta)rotate(result.delta);
  }
  window.addEventListener('gamepadconnected',()=>{padPolling=true;padState=null;padTime=0;});
  window.addEventListener('gamepaddisconnected',()=>{padPolling=true;padState=null;padTime=0;});
  if(Array.from(readPads()).some(p=>p))padPolling=true;
  let shadowScores=new Map(),studioEdits=[],brush=null,stroke=null,previewFrame=0,brushHistory=[],hadRestoredRows=false;
  let outlineOn=false,outlineLayers=[];
  let textGuide=false,guideTimer=0,clockWarning=0;
  function updateStageClock(){
    const time=$('time').textContent;
    const label=phase==='ready'?(together?'Together · untimed':practice?'Untimed practice':'Drag to start · 45s'):
      phase==='demo'?'Preview · untimed':phase==='handoff'?'Clock paused · '+time:
      phase==='won'?'Complete':phase==='lost'?'Time up':pausedAt?'Paused · '+time:
      together?'Together · untimed':practice?'Untimed practice':time+' left';
    const dock=phase==='ready'&&!practice?'45s · drag starts':label;
    if($('stageClock').textContent!==label)$('stageClock').textContent=label;
    if($('dockClock').textContent!==dock)$('dockClock').textContent=dock;
  }
  function setRoundTime(value){$('time').textContent=value;updateStageClock();}
  function roundTools(playing){
    $('pauseRound').hidden=!playing;
    $('guidedPractice').hidden=playing;
    $('assist').hidden=!playing;$('outline').hidden=!playing;$('modePicker').hidden=playing;$('playExtras').hidden=!playing;
    $('textGuide').hidden=!playing||spotter;
    $('guideHelp').hidden=!playing||!textGuide;
    $('exploreOptions').hidden=playing||phase!=='ready';
    $('matchday').hidden=playing||phase!=='ready';
  }
  function outlineLayer(mask){
    const n=196,canvas=document.createElement('canvas');canvas.width=canvas.height=n;
    const c=canvas.getContext('2d'),image=c.createImageData(n,n),alpha=new Float32Array(n*n);
    const scale=n/68,top=(n-49*scale)/2;
    const sample=(x,y)=>x>=0&&y>=0&&x<G.N&&y<G.N?mask[y*G.N+x]:0;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const fx=(x+.5)/scale-10-.5,fy=(y+.5-top)/scale-.5,ix=Math.floor(fx),iy=Math.floor(fy),u=fx-ix,v=fy-iy;
      alpha[y*n+x]=(sample(ix,iy)*(1-u)+sample(ix+1,iy)*u)*(1-v)+(sample(ix,iy+1)*(1-u)+sample(ix+1,iy+1)*u)*v;
    }
    for(let y=2;y<n-2;y++)for(let x=2;x<n-2;x++){
      const i=y*n+x,a=alpha[i];
      const edge=Math.max(Math.abs(a-alpha[i-2]),Math.abs(a-alpha[i+2]),Math.abs(a-alpha[i-2*n]),Math.abs(a-alpha[i+2*n]));
      if(edge>.2){const j=i*4;image.data[j]=183;image.data[j+1]=71;image.data[j+2]=32;image.data[j+3]=Math.min(255,edge*400);}
    }
    c.putImageData(image,0,0);return canvas;
  }
  const brushCursor=[{x:24,y:20},{x:24,y:20}];
  let roundStart=0,sessionRows=[],relayRows=[],relayWaitMs=null,relayResumed=false,hintUsed=false,outlineUsed=false,previewUsed=false,roundPaused=false,feedbackEligible=false;
  let displayLast=null,displayRevealAt=0,displayRevision=Date.now(),lastAudienceWrite=-Infinity,audienceWriteTimer=0,audienceUntil=0;
  try{audienceUntil=Number(localStorage.getItem('cloudform-audience-ready-v1')||0)+8000;}catch(_){}
  try{displayLast=JSON.parse(localStorage.getItem('cloudform-display-v2')||'null')?.last||null;}catch(_){}
  function displayPiece(){return custom?{spec:custom}:{id};}
  function pickEligible(){
    return (phase==='playing'||phase==='won')&&!practice&&!relay&&!spotter&&!together&&!duel&&!circuit;
  }
  function readAudiencePick(){
    if(boothPick&&boothPick.revision===displayRevision)return boothPick;
    try{return CloudAudiencePick.clean(JSON.parse(localStorage.getItem(CloudAudiencePick.key)||'null'),
      displayRevision);}catch(_){return null;}
  }
  function updateAudienceNext(){
    const pick=phase==='won'&&pickEligible()?readAudiencePick():null,button=$('audienceNext');
    button.hidden=!pick;
    if(pick)button.textContent=(pick.ballot?'Play crowd choice · ':'Play audience design · ')+CloudAudiencePick.spec(pick).name+
      (pick.ballot?' · '+pick.ballot.votes+' votes':'');
  }
  $('audienceNext').onclick=()=>{
    const pick=phase==='won'&&pickEligible()?readAudiencePick():null;
    if(pick){
      const spec=CloudAudiencePick.spec(pick);load(0,spec);
      $('message').textContent=(pick.ballot?'Crowd choice loaded · ':'Audience design loaded · ')+spec.name+'. Start the round when ready.';
      $('action').focus();
    }
  };
  function publishDisplay(){
    updateAudienceNext();
    try{
      localStorage.setItem('cloudform-display-v2',JSON.stringify({
        phase,relay,spotter,duel,revision:displayRevision,pick:pickEligible()?{revision:displayRevision,current:matchdayIndex(custom)}:null,revealAt:displayRevealAt,views:pins.length,current:displayPiece(),last:displayLast,updated:Date.now()
      }));
      if(phase==='playing')publishAudienceAngle();
    }catch(_){}
  }
  function publishAudienceAngle(){
    if(phase!=='playing')return;
    try{
      if(Date.now()>audienceUntil)return;
      const delay=180-(performance.now()-lastAudienceWrite);
      if(delay>0){
        if(!audienceWriteTimer)audienceWriteTimer=setTimeout(()=>{audienceWriteTimer=0;publishAudienceAngle();},delay+2);
        return;
      }
      clearTimeout(audienceWriteTimer);audienceWriteTimer=0;lastAudienceWrite=performance.now();
      localStorage.setItem('cloudform-audience-angle-v1',JSON.stringify({revision:displayRevision,
        angle:G.normalize(Math.round((angle+offset())/4)*4),palette:id,match:Math.floor(currentMatch*100),updated:Date.now()}));
    }catch(_){}
  }
  window.addEventListener('storage',e=>{
    if(e.key===CloudAudiencePick.key){updateAudienceNext();if(phase==='won')scheduleResultAdvance();}
    if(e.key==='cloudform-audience-ready-v1'){
      audienceUntil=e.newValue?Number(e.newValue)+8000:0;publishAudienceAngle();
    }
  });
  let records=[],firstSplit=0,assisted=false,near=false,pinBlocked=false,soundOn=false,audio=null;
  try{records=CloudRecords.clean(JSON.parse(localStorage.getItem('cloudform-records-v2')||'[]'));}catch(_){}
  let board=[];
  try{board=CloudRecords.cleanBoard(JSON.parse(localStorage.getItem('cloudform-board-v2')||'[]'));}catch(_){}
  function tone(notes){
    if(!soundOn||!audio)return;
    try{
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const now=audio.currentTime;
      notes.forEach(([hz,delay,length])=>{
        const osc=audio.createOscillator(),gain=audio.createGain(),t=now+delay;
        osc.type='sine';osc.frequency.value=hz;
        gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.055,t+.012);
        gain.gain.exponentialRampToValueAtTime(.0001,t+length);
        osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+length+.02);
        osc.onended=()=>{osc.disconnect();gain.disconnect();};
      });
    }catch(_){}
  }
  $('soundToggle').onclick=()=>{
    if(soundOn)soundOn=false;
    else{
      try{
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio)throw new Error('Audio unavailable');
        audio=audio||new Audio();soundOn=true;tone([[523.25,0,.14]]);
      }catch(_){$('soundToggle').textContent='Sound unavailable';return;}
    }
    $('soundToggle').textContent=soundOn?'Sound on':'Sound off';
    $('soundToggle').setAttribute('aria-pressed',String(soundOn));
  };
  const recordKey=()=>CloudRecords.keyFor(id,custom);
  const bestRecord=()=>records.find(r=>r.key===recordKey());
  const elapsed=()=>Math.max(1,Math.round(performance.now()-roundStart-(pausedAt?performance.now()-pausedAt:0)));
  function renderCircuitProof(){
    const proof=circuitTarget?.proof||null;
    $('circuitProof').hidden=!proof;
    if(proof===shownCircuitProof)return;
    shownCircuitProof=proof;
    const grid=$('circuitProofGrid');grid.replaceChildren();
    $('circuitProof').open=false;
    if(!proof)return;
    proof.forEach((pair,leg)=>{
      const row=document.createElement('div');row.className='proof-row';
      const label=document.createElement('strong');label.textContent=['Cup','Pad','Medal'][leg];row.append(label);
      pair.forEach((angle,view)=>{
        const figure=document.createElement('figure'),canvas=document.createElement('canvas'),caption=document.createElement('figcaption');
        canvas.width=100;canvas.height=100;canvas.setAttribute('aria-hidden','true');
        caption.textContent=(view?['Trophy','Controller','Medal'][leg]:'Cloud')+' · '+(angle/100).toFixed(2)+'°';
        maskArt(canvas,CloudCircuit.projectionFor(leg,angle),['#263656','#263656','#263656']);
        figure.append(canvas,caption);row.append(figure);
      });grid.append(row);
    });
  }
  function renderCircuit(){
    $('circuitPanel').hidden=!circuit;
    if(!circuit){renderCircuitProof();return;}
    $('preview').hidden=true;
    const circuitBest=circuitBests[circuitCourse()];
    $('circuitCourse').textContent=circuitCourse()===2?'Course 2 · Varied starts':'Course 1 · Original starts';
    const done=circuit.splits.length,finished=done===CloudCircuit.legs;
    $('circuitLegs').replaceChildren(...matchdaySpecs.map((spec,i)=>{
      const li=document.createElement('li');
      li.className=i<done?'complete':i===done&&!circuit.failed?'current':'';
      const name=document.createElement('span');name.textContent=['Cup','Pad','Medal'][i];
      const time=document.createElement('b');time.textContent=i<done?CloudRecords.seconds(circuit.splits[i]):i===done&&!circuit.failed?'Next':'—';
      li.append(name,time);return li;
    }));
    $('circuitTotal').textContent=(circuit.failed?'Circuit ended · ':finished?'Circuit complete · ':'Total so far · ')+
      CloudRecords.seconds(CloudCircuit.total(circuit))+(finished&&circuitRecord?' · New booth best':circuitBest?' · Best '+CloudRecords.seconds(circuitBest.ms):'')+
      (circuit.assisted?' · Assisted':'')+' · Play time only';
    $('circuitCard').hidden=!finished||circuit.failed;
    $('circuitShare').hidden=!finished||circuit.failed||circuit.assisted;
    $('circuitTarget').hidden=!circuitTarget;
    if(circuitTarget){
      const diff=CloudCircuit.difference(circuit,circuitTarget);
      $('circuitTarget').textContent='Shared target '+CloudRecords.seconds(circuitTarget.ms)+
        (circuitTarget.proof?' · Pin geometry checked · Time self-reported':' · Time only · Unverified')+
        (done?(diff===0?' · Tied':diff<0?' · '+CloudRecords.seconds(-diff)+' ahead':' · '+CloudRecords.seconds(diff)+' behind')+
          (finished?'':' at last split'):'');
    }
    renderCircuitProof();
    $('modePicker').hidden=true;$('guidedPractice').hidden=true;$('exploreOptions').hidden=true;
    if(phase==='ready')$('action').innerHTML='Start circuit challenge <span>→</span>';
    if(phase==='won'||phase==='lost'){
      $('raceAgain').hidden=true;$('savePrint').hidden=true;$('shareOpen').hidden=true;$('printNote').hidden=true;
      $('action').innerHTML=circuit.failed||finished?'Run circuit again <span>↻</span>':'Next circuit round <span>→</span>';
      $('message').textContent=circuit.failed?'Circuit ended. Run it again or exit to free play.':
        finished?'All three pairs complete. Your circuit time is on the scorecard.':
        'Round '+done+' complete. Continue to the next pair when ready.';
    }
  }
  function startCircuit(target=null){
    circuitTarget=target;circuit=CloudCircuit.begin(target?(target.course||1):2);circuitRecord=false;setMode('solo',true);
    load(0,matchdaySpecs[0],true);start();
  }
  function prepareCircuit(target){
    load(0,matchdaySpecs[0]);setMode('solo',true);
    circuitTarget=target;circuit=CloudCircuit.begin(target.course||1);circuitRecord=false;setAngle(startingAngle());renderCircuit();
    $('message').textContent='Circuit challenge loaded. Start when you are ready.';
  }
  function markAssisted(){
    assisted=true;
    if(circuit){circuit={...circuit,assisted:true};renderCircuit();}
  }
  function advanceCircuit(){
    if(circuit.failed||circuit.splits.length===CloudCircuit.legs){startCircuit(circuitTarget);return;}
    const next=circuit.splits.length;load(next,matchdaySpecs[next],true);start();
  }
  $('circuitStart').onclick=()=>startCircuit();
  $('circuitPrompt').onclick=()=>startCircuit();
  function renderDuel(){
    $('duelPanel').hidden=!duel;$('paceCard').hidden=!!duel;
    if(!duel)return;
    $('preview').hidden=true;
    $('modePicker').hidden=true;$('guidedPractice').hidden=true;$('exploreOptions').hidden=true;
    const scores=$('duelScores');scores.replaceChildren();
    for(let i=0;i<2;i++){
      const row=document.createElement('li'),name=document.createElement('strong'),value=document.createElement('span');
      name.textContent='Player '+(i+1);const result=duel.results[i];
      value.textContent=result?(result.result==='timeout'?'Time up':CloudRecords.seconds(result.ms))+(result.assisted?' · Assisted':''):
        i===duel.turn?'Current turn':'Waiting';
      row.append(name,value);scores.append(row);
    }
    const result=CloudDuel.outcome(duel);
    $('duelStatus').textContent=result?(result.kind==='winner'?'Player '+result.player+' wins.':result.kind==='draw'?'Duel tied.':'Assisted duel · no winner.'):
      phase==='playing'?'Player '+(duel.turn+1)+' is playing.':duel.turn===0?'Player 1 · Start when ready.':'Pass the controls to player 2.';
    if(phase==='ready')$('action').textContent='Player '+(duel.turn+1)+' start';
    else if(phase==='won'||phase==='lost')$('action').textContent=result?'Play duel again':'Player 2 start';
  }
  function startDuel(){
    load(0,matchdaySpecs[0]);setMode('solo',true);duel=CloudDuel.begin();renderDuel();
    $('message').textContent='Two players take turns on the same Cloud Cup.';
  }
  function endDuelTurn(result){
    $('clockAnnounce').textContent='';
    const ms=elapsed();if(ms>CloudDuel.limit)result='timeout';
    duel=CloudDuel.finish(duel,result,ms,assisted||roundPaused);roundStart=0;
    clearTimeout(guideTimer);textGuide=false;$('textGuide').setAttribute('aria-pressed','false');
    phase=result==='complete'?'won':'lost';animation=null;roundTools(false);
    $('action').removeAttribute('aria-disabled');delete $('action').dataset.pinState;delete $('action').dataset.pinLabel;
    $('stage').classList.toggle('revealed',result==='complete');setRoundTime(result==='complete'?'Done':'Time up');
    if(result==='complete'){
      $('printName').textContent=custom?custom.name:G.pieceName(id);
      const ink=['#263656','#263656','#263656'];maskArt($('printCloud'),model.front,ink);maskArt($('printCity'),model.side,ink);
    }
    $('message').textContent=result==='complete'?'Both views pinned.':'Time is up for this player.';
    renderDuel();publishDisplay();
  }
  function advanceDuel(){
    if(duel.turn>=2){startDuel();return;}
    load(0,matchdaySpecs[0],false,true);start();
  }
  $('duelStart').onclick=$('duelPrompt').onclick=startDuel;
  $('duelExit').onclick=()=>{load(0,matchdaySpecs[0]);setMode('solo',true);$('message').textContent='Duel closed. Start a free-play round when ready.';};
  $('circuitShare').onclick=()=>{if(CloudCircuit.encode(circuit))openChallenge(true,true);};
  $('circuitExit').onclick=()=>{load(0,matchdaySpecs[0]);$('message').textContent='Circuit closed. Start a free-play round when ready.';};
  $('circuitCard').onclick=()=>{
    if(!circuit||circuit.failed||circuit.splits.length!==CloudCircuit.legs)return;
    const card=document.createElement('canvas');card.width=1200;card.height=760;
    const c=card.getContext('2d'),bg=c.createLinearGradient(0,0,1200,760);
    bg.addColorStop(0,'#172c53');bg.addColorStop(1,'#294a7b');c.fillStyle=bg;c.fillRect(0,0,1200,760);
    c.strokeStyle='#83dce9';c.lineWidth=3;c.strokeRect(24,24,1152,712);
    c.fillStyle='#8eddec';c.font='700 21px Segoe UI, sans-serif';c.fillText('CLOUDFORM  /  MATCHDAY CIRCUIT',60,75);
    c.fillStyle='#fff1d4';c.font='500 58px Georgia, serif';c.fillText('Three pairs. One run.',60,145);
    for(let i=0;i<3;i++){
      const x=60+i*370,spec=matchdaySpecs[i],masks=G.customSilhouettes(spec);
      c.fillStyle='#e5d4b3';c.fillRect(x,190,340,350);
      for(const [j,mask] of [masks.front,masks.side].entries()){
        const tile=document.createElement('canvas');tile.width=tile.height=155;
        maskArt(tile,mask,['#263656','#263656','#263656']);c.drawImage(tile,x+12+j*160,228);
      }
      c.fillStyle='#263656';c.font='700 23px Segoe UI, sans-serif';c.fillText(['CUP','PAD','MEDAL'][i],x+20,435);
      c.font='500 42px Georgia, serif';c.fillText(CloudRecords.seconds(circuit.splits[i]),x+20,500);
    }
    c.fillStyle='#8eddec';c.font='700 20px Segoe UI, sans-serif';c.fillText('TOTAL PLAY TIME',60,604);
    c.fillStyle='#fff1d4';c.font='500 54px Georgia, serif';c.fillText(CloudRecords.seconds(CloudCircuit.total(circuit)),60,668);
    c.font='500 21px Segoe UI, sans-serif';c.fillText(circuit.assisted?'Assisted run':'Solo circuit',840,665);
    const a=document.createElement('a');a.download='cloudform-circuit.png';a.href=card.toDataURL('image/png');a.click();
  };
  function showPace(){
    const best=bestRecord();
    $('bestTime').textContent=best?CloudRecords.seconds(best.ms):'—';
    $('paceStatus').textContent=best?'Replay this sculpture to beat the booth best.':'Complete a timed round to set the first record.';
  }
  function finishPace(){
    if(circuit){$('paceStatus').textContent='Circuit times are tracked separately.';return;}
    const ms=elapsed(),key=recordKey(),best=bestRecord();
    if(practice||relay||assisted||!firstSplit||ms>45000){
      $('paceStatus').textContent='Relay, practice and assisted rounds do not set solo records.';return;
    }
    const result=CloudRecords.update(records,key,ms,firstSplit);
    if(!result.improved&&!best){$('paceStatus').textContent='This round could not be saved as a record.';return;}
    board=CloudRecords.addTime(board,key,ms);
    try{localStorage.setItem('cloudform-board-v2',JSON.stringify(board));}catch(_){}
    records=result.rows;
    if(result.improved){
      try{localStorage.setItem('cloudform-records-v2',JSON.stringify(records));}catch(_){}
    }
    $('bestTime').textContent=CloudRecords.seconds(bestRecord().ms);
    $('paceStatus').textContent=!best?'First record · '+CloudRecords.seconds(ms):
      result.improved?'New best · '+CloudRecords.seconds(best.ms-ms)+' faster':
      ms===best.ms?'Matched your best · '+CloudRecords.seconds(ms):
      CloudRecords.seconds(ms-best.ms)+' behind the booth best';
  }
  try{sessionRows=CloudSession.clean(JSON.parse(localStorage.getItem('cloudform-session-v1')||'[]'));}catch(_){}
  try{relayRows=CloudSession.cleanRelays(JSON.parse(localStorage.getItem('cloudform-relay-session-v1')||'[]'));}catch(_){}
  function saveSession(){
    try{localStorage.setItem('cloudform-session-v1',JSON.stringify(sessionRows));}catch(_){}
  }
  function saveRelay(){
    try{localStorage.setItem('cloudform-relay-session-v1',JSON.stringify(relayRows));}catch(_){}
  }
  function recordRound(result){
    if(!roundStart)return;
    if(circuit||duel){roundStart=0;return;}
    if(!practice&&relay){
      relayRows=CloudSession.cleanRelays([...relayRows,{result,resumed:relayResumed,waitMs:relayWaitMs}]);saveRelay();
    }else if(!practice){
      const now=performance.now(),paused=pausedAt?now-pausedAt:0;
      const ms=Math.max(0,Math.min(45000,now-roundStart-paused));
      feedbackEligible=result==='complete';
      sessionRows=CloudSession.clean([...sessionRows,{result,ms,firstPinMs:firstSplit||null,
        hint:hintUsed,outline:outlineUsed,preview:previewUsed,paused:roundPaused,feedbackOffered:feedbackEligible}]);saveSession();
    }
    roundStart=0;
  }
  function renderSession(){
    const report=CloudSession.summary(sessionRows);
    $('sessionRounds').textContent=report.rounds;$('sessionComplete').textContent=report.completed;
    $('sessionMedian').textContent=report.medianMs==null?'—':(report.medianMs/1000).toFixed(1)+'s';
    const detail=CloudSession.diagnostics(sessionRows);
    $('sessionPin').textContent=detail.firstPinMedianMs==null?'—':(detail.firstPinMedianMs/1000).toFixed(1)+'s';
    $('sessionHelp').textContent=detail.tracked?detail.helped+' / '+detail.tracked:'—';
    $('sessionPaused').textContent=detail.tracked?detail.paused+' / '+detail.tracked:'—';
    $('sessionPreview').textContent=detail.previewTracked?detail.previewed+' / '+detail.previewTracked:'—';
    const votes=CloudSession.feedbackSummary(sessionRows),responses=votes.yes+votes.maybe+votes.no;
    $('sessionFeedback').textContent=responses+' / '+votes.offered+' responded · '+votes.yes+' yes · '+votes.maybe+' maybe · '+votes.no+' no';
    const team=CloudSession.relaySummary(relayRows);
    $('relayRounds').textContent=team.completed+' / '+team.rounds;
    $('relayResumed').textContent=team.resumed+' / '+team.rounds;
    $('relayWait').textContent=team.medianWaitMs==null?'—':(team.medianWaitMs/1000).toFixed(1)+'s';
  }
  function cleanSpec(raw={}) {
    if(!raw||typeof raw!=='object')raw={};
    const clamp=(n,a,b)=>Math.max(a,Math.min(b,Math.round(Number(n)||0)));
    const edits=(Array.isArray(raw.edits)?raw.edits:[]).filter(e=>e&&Number.isInteger(e.x)&&Number.isInteger(e.y)&&
      e.x>=2&&e.x<=46&&e.y>=5&&e.y<=39&&[0,1].includes(e.view)).slice(0,600)
      .map(e=>({x:e.x,y:e.y,view:e.view,add:!!e.add}));
    return {name:String(raw.name||'My Cloudform').replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,30)||'My Cloudform',
      cloudShift:clamp(raw.cloudShift,-5,5),spireShift:clamp(raw.spireShift,-5,5),
      cloudStyle:clamp(raw.cloudStyle,0,2),cityStyle:clamp(raw.cityStyle,0,5),
      palette:clamp(raw.palette,0,8),edits};
  }
  const specKey=s=>[s.cloudShift,s.spireShift,s.cloudStyle,s.cityStyle,s.palette,JSON.stringify(s.edits)].join('/');
  const offset=()=>custom?G.normalize(custom.cloudShift*17+custom.spireShift*23+custom.cloudStyle*41+custom.cityStyle*53+31):G.orientationOffset(id);
  const views=()=>[G.normalize(-offset()),G.normalize(90-offset())];
  const nextPiece=()=>{
    const featured=matchdayIndex(custom);
    if(featured>=0){
      const earned=CloudCommission.progress(customPieces,matchdaySpecs);
      load(0,matchdaySpecs[CloudCommission.nextIndex(earned,featured)]);
    }
    else load(custom?0:(id+1)%9);
  };
  try {
    const raw = JSON.parse(localStorage.getItem('cloudform-gallery-v2') || '[]');
    if (Array.isArray(raw)) collected = [...new Set(raw.filter(n => Number.isInteger(n) && n >= 0 && n < 9))];
    const saved=JSON.parse(localStorage.getItem('cloudform-studio-v1')||'[]');
    if(Array.isArray(saved))customPieces=saved.slice(0,15).map(cleanSpec);
  } catch (_) { storageOK = false; }
  function save() {
    try { localStorage.setItem('cloudform-gallery-v2', JSON.stringify(collected));
      localStorage.setItem('cloudform-studio-v1',JSON.stringify(customPieces)); }
    catch (_) { storageOK = false; }
  }
  function maskArt(canvas, mask, palette, res=4) {
    const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    c.clearRect(0,0,w,h);
    const scale = Math.min(w,h) * .84 / G.N, ox = (w-G.N*scale)/2, oy = (h-G.N*scale)/2;
    const outline=canvas.id==='modelShadow'||canvas.id==='replayShadow'?null:CloudFoldCard.canvasPath(mask);
    if(outline){
      c.save();c.translate(ox,oy);c.scale(scale,scale);
      const gradient=c.createLinearGradient(0,0,0,G.N);
      gradient.addColorStop(0,palette[2]);gradient.addColorStop(.45,palette[1]);gradient.addColorStop(1,palette[0]);
      c.fillStyle=gradient;c.shadowColor=palette[1]+'66';c.shadowBlur=Math.min(w,h)*.025;
      c.fill(outline,'evenodd');c.restore();return;
    }
    const tile=document.createElement('canvas'),n=G.N*res;
    tile.width=n;tile.height=n;
    const t=tile.getContext('2d'),image=t.createImageData(n,n),pixels=image.data;
    const sample=(x,y)=>x>=0&&y>=0&&x<G.N&&y<G.N?mask[y*G.N+x]:0;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const fx=(x+.5)/res-.5,fy=(y+.5)/res-.5,ix=Math.floor(fx),iy=Math.floor(fy),u=fx-ix,v=fy-iy;
      const value=(sample(ix,iy)*(1-u)+sample(ix+1,iy)*u)*(1-v)+(sample(ix,iy+1)*(1-u)+sample(ix+1,iy+1)*u)*v;
      const a=Math.max(0,Math.min(1,(value-.32)/.36)),i=(y*n+x)*4;
      pixels[i]=pixels[i+1]=pixels[i+2]=255;pixels[i+3]=Math.round(a*a*(3-2*a)*255);
    }
    t.putImageData(image,0,0);t.globalCompositeOperation='source-in';
    const gradient = t.createLinearGradient(0,0,0,n);
    gradient.addColorStop(0,palette[2]); gradient.addColorStop(.45,palette[1]); gradient.addColorStop(1,palette[0]);
    t.fillStyle=gradient;t.fillRect(0,0,n,n);
    c.save();c.shadowColor=palette[1]+'66';c.shadowBlur=Math.min(w,h)*.025;
    c.drawImage(tile,ox,oy,G.N*scale,G.N*scale);c.restore();
  }
  function resize() {
    const r = scene.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    scene.width = Math.max(1,Math.round(r.width*d)); scene.height = Math.max(1,Math.round(r.height*d));
    dirty = true;
  }
  function draw() {
    const w = scene.width, h = scene.height, p = palettes[id], physicalAngle=angle+offset(), a = physicalAngle*Math.PI/180;
    const c = Math.cos(a), s = Math.sin(a), scale = Math.min(w/80,h/46)*.72;
    const cx = w*.38, cy = h/2 + h*.015, sizeX = scale*(Math.abs(c)+Math.abs(s));
    ctx.clearRect(0,0,w,h);
    const halo = ctx.createRadialGradient(cx,cy,0,cx,cy,Math.min(w,h)*.53);
    halo.addColorStop(0,p[1]+'28'); halo.addColorStop(1,p[1]+'00');
    ctx.fillStyle=halo; ctx.fillRect(0,0,w,h);
    ctx.save();
    for(let i=0;i<34;i++){
      const x=((i*173+31)%997)/997*w, y=((i*281+73)%887)/887*h;
      ctx.fillStyle=i%4===0?'#b3dfff65':'#b3dfff30';
      ctx.fillRect(x,y,i%4===0?2:1,i%4===0?2:1);
    }
    const floorY=h*.515+17.2*scale,rx=Math.min(w*.29,scale*23),ry=Math.min(h*.10,scale*6.3);
    ctx.save();ctx.translate(cx,floorY);ctx.scale(rx,ry);
    const floor=ctx.createRadialGradient(0,0,.08,0,0,1);
    floor.addColorStop(0,'#060e28b0');floor.addColorStop(.7,'#0d1b3b65');floor.addColorStop(1,'#192e5500');
    ctx.fillStyle=floor;ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.fillStyle='#101e3c99';ctx.beginPath();ctx.ellipse(cx,floorY+3,rx*.94,ry,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#9cc5ff45'; ctx.lineWidth=Math.max(1,w/900);
    ctx.beginPath(); ctx.ellipse(cx,floorY,rx,ry,0,0,Math.PI*2); ctx.stroke();
    ctx.strokeStyle='#e5c99e45';ctx.beginPath();ctx.ellipse(cx,floorY,rx*.82,ry*.74,0,0,Math.PI*2);ctx.stroke();
    ctx.setLineDash([4,7]); ctx.strokeStyle='#9cc5ff28';
    ctx.beginPath(); ctx.moveTo(cx, h*.08); ctx.lineTo(cx,h*.91); ctx.stroke(); ctx.restore();
    // The projected light connects the sculpture to its live shadow screen.
    {
      const x0=w*.45,x1=w*.68,side=Math.min(w*.30,h*.53),cy=h/2;
      const top=cy-side*.43,bottom=cy+side*.43;
      const light=ctx.createLinearGradient(x0,cy,x1,cy);
      light.addColorStop(0,'rgba(255,224,167,0)');
      light.addColorStop(.55,'rgba(255,224,167,.15)');
      light.addColorStop(1,'rgba(255,224,167,.08)');
      ctx.save();ctx.fillStyle=light;ctx.beginPath();ctx.moveTo(x0,cy-h*.12);
      ctx.lineTo(x1,top);ctx.lineTo(x1,bottom);ctx.lineTo(x0,cy+h*.12);ctx.closePath();ctx.fill();
      ctx.strokeStyle='rgba(255,224,167,.22)';ctx.lineWidth=Math.max(1,w/1000);
      ctx.beginPath();ctx.moveTo(x0,cy-h*.12);ctx.lineTo(x1,top);ctx.moveTo(x0,cy+h*.12);ctx.lineTo(x1,bottom);ctx.stroke();ctx.restore();
    }
    function shadowScreen(source,sx,sy,sw,sh){
      shadowCtx.clearRect(0,0,196,196);shadowCtx.globalCompositeOperation='source-over';
      const factor=Math.min(196/sw,196/sh),dw=sw*factor,dh=sh*factor;
      shadowCtx.drawImage(source,sx,sy,sw,sh,(196-dw)/2,(196-dh)/2,dw,dh);
      shadowCtx.globalCompositeOperation='source-in';shadowCtx.fillStyle='#263656';
      shadowCtx.fillRect(0,0,196,196);shadowCtx.globalCompositeOperation='source-over';
      const side=Math.min(w*.30,h*.53),x=w*.68,y=(h-side)/2,pad=side*.075;
      ctx.save();ctx.shadowColor='#07132f99';ctx.shadowBlur=18;ctx.shadowOffsetY=5;
      ctx.fillStyle='#d8c8a9';ctx.fillRect(x-3,y-3,side+6,side+6);
      ctx.shadowBlur=0;ctx.shadowOffsetY=0;
      const paper=ctx.createLinearGradient(x,y,x+side,y+side);
      paper.addColorStop(0,'#fff3d9');paper.addColorStop(1,'#e8d6b4');
      ctx.fillStyle=paper;ctx.fillRect(x,y,side,side);
      ctx.strokeStyle='#bda77f';ctx.lineWidth=1;ctx.strokeRect(x+4,y+4,side-8,side-8);
      if(spotter&&phase==='playing'){
        ctx.fillStyle='#263656';ctx.textAlign='center';ctx.font='600 '+Math.max(10,w/70)+'px Segoe UI, sans-serif';
        ctx.fillText('SPOTTER SCREEN',x+side/2,y+side/2);
      }else ctx.drawImage(shadowCanvas,x+pad,y+pad,side-2*pad,side-2*pad);
      if(outlineOn&&phase==='playing'&&outlineLayers[pins.length]){
        ctx.drawImage(outlineLayers[pins.length],x+pad,y+pad,side-2*pad,side-2*pad);
      }
      ctx.fillStyle='#d7e2fa';ctx.font='600 '+Math.max(9,w/85)+'px Segoe UI, sans-serif';
      ctx.textAlign='center';ctx.fillText('LIVE SHADOW',x+side/2,y+side+Math.max(15,w/55));
      ctx.restore();
    }
    if(!gpuRenderer&&stageDetail&&!stageDetailRenderer){
      stageDetailRenderer=CloudSoftware.renderer({width:816,height:588});
      stageDetailRenderer.upload(CloudMesh.build(model.front,model.side,.75));
    }
    const activeRenderer=!gpuRenderer&&stageDetail?stageDetailRenderer:sculptureRenderer;
    scene.dataset.detail=gpuRenderer?'webgl':stageDetail?'settled':'moving';
    if(activeRenderer){
      // The gallery camera sits beside and above the fixed shadow projector.
      const sculpture=activeRenderer.draw(physicalAngle+24,p,w,h,scale,.24);
      if(!sculpture&&gpuRenderer){useCanvasRenderer('context-lost');return draw();}
      if(sculpture){
        ctx.save();ctx.shadowColor=p[1]+'45';ctx.shadowBlur=15;
        ctx.drawImage(sculpture,-w*.12,h*.015,w,h);ctx.restore();
        // The exhibit camera has a slight elevation. The projector stays orthographic.
        const projection=activeRenderer.draw(physicalAngle,p,w,h,scale,0);
        if(projection)shadowScreen(projection,w/2-34*scale,h/2-22*scale,68*scale,49*scale);
        return;
      }
    }
    const sw=sprite.width, sh=sprite.height, data=pixels.data;
    data.fill(0); depthBuffer.fill(-100);
    const projected=projectionPixels.data;projected.fill(0);
    const camera=(physicalAngle+24)*Math.PI/180,cc=Math.cos(camera),ss=Math.sin(camera);
    const ct=Math.cos(.24),st=Math.sin(.24),shadowWidth=Math.abs(c)+Math.abs(s);
    const low=parseInt(p[0].slice(1),16), mid=parseInt(p[1].slice(1),16), high=parseInt(p[2].slice(1),16);
    for (const [x,y,z,nx,ny,nz] of model.surface) {
      const original=(x-G.MID)*c+(z-G.MID)*s;
      const sl=Math.max(0,Math.floor((original+34-shadowWidth/2)*resolution));
      const sr=Math.min(sw,Math.ceil((original+34+shadowWidth/2)*resolution));
      for(let yy=y*resolution;yy<Math.min(sh,(y+1)*resolution);yy++)for(let xx=sl;xx<sr;xx++){
        const j=(yy*sw+xx)*4;projected[j]=projected[j+1]=projected[j+2]=projected[j+3]=255;
      }
      const px=(x-G.MID)*cc+(z-G.MID)*ss,dep=-(x-G.MID)*ss+(z-G.MID)*cc;
      const qy=(22-y)*ct-dep*st,qz=((22-y)*st+dep*ct)/24,persp=1/(1-qz*.10);
      const py=22-qy*persp,halfY=(ct+st*(Math.abs(cc)+Math.abs(ss)))*persp/2;
      const halfX=(Math.abs(cc)+Math.abs(ss))*persp/2;
      const left=Math.max(0,Math.floor((px*persp+34-halfX)*resolution));
      const right=Math.min(sw,Math.ceil((px*persp+34+halfX)*resolution));
      const top=Math.max(0,Math.floor((py-halfY)*resolution)),bottom=Math.min(sh,Math.ceil((py+halfY)*resolution));
      const normalX=nx*cc+nz*ss,rawZ=-nx*ss+nz*cc;
      const normalY=ny*ct-rawZ*st,normalZ=ny*st+rawZ*ct;
      const diffuse=Math.max(0,-.42*normalX-.63*normalY+.65*normalZ);
      const rim=(1-Math.min(1,Math.abs(normalZ)))**2;
      const gloss=Math.max(0,-.23*normalX-.35*ny+.91*normalZ)**18;
      const etch=(y%4===0?.065:0)+(x%7===0&&z%5===0?.045:0);
      const light=Math.max(0,Math.min(1,.14+.52*diffuse+.16*rim+.29*gloss+(1-y/G.N)*.10+etch));
      const from=light<.55?low:mid, to=light<.55?mid:high;
      const t=light<.55?light/.55:(light-.55)/.45;
      let red=Math.round(((from>>16)&255)*(1-t)+((to>>16)&255)*t);
      let green=Math.round(((from>>8)&255)*(1-t)+((to>>8)&255)*t);
      let blue=Math.round((from&255)*(1-t)+(to&255)*t);
      const gilt=Math.max(0,1-Math.abs((22-y)/24+.54)/.035)*.65;
      red=Math.round(red*(1-gilt)+250*gilt);green=Math.round(green*(1-gilt)+191*gilt);blue=Math.round(blue*(1-gilt)+110*gilt);
      for(let yy=top;yy<bottom;yy++) for(let xx=left;xx<right;xx++){
        const n=yy*sw+xx;
        if(qz<depthBuffer[n]) continue;
        depthBuffer[n]=qz;
        const j=n*4; data[j]=red;data[j+1]=green;data[j+2]=blue;data[j+3]=255;
      }
    }
    spriteCtx.putImageData(pixels,0,0);
    projectionCtx.putImageData(projectionPixels,0,0);
    ctx.imageSmoothingEnabled=true;
    ctx.save(); ctx.shadowColor=p[1]+'60'; ctx.shadowBlur=12;
    ctx.drawImage(sprite,cx-34*scale,cy-22.5*scale,68*scale,G.N*scale); ctx.restore();
    shadowScreen(projectionSprite,0,0,projectionSprite.width,projectionSprite.height);
  }
  function setAngle(value,travel=null) {
    angle=G.normalize(value); dirty=true;
    settleStageDetail();
    if(phase==='playing')CloudReplay.record(replayTrace,angle,performance.now(),null,travel);
    $('rotation').value=String(Math.floor(angle));
    $('rotation').setAttribute('aria-valuetext',Math.round(angle)%360+' degrees');
    $('angle').textContent=String(Math.round(angle)%360).padStart(2,'0')+'°';
    if (phase==='playing') {match();publishAudienceAngle();}
  }
  function match() {
    const view=pins.length,physical=G.normalize(Math.round((angle+offset())/2)*2),key=view+'/'+physical;
    // Cap visually similar opposite views so the two pins remain distinct.
    const angular=G.orientationScore(angle,views()[view]);
    if(!shadowScores.has(key)){
      const projected=G.project(model.surface,physical);
      shadowScores.set(key,G.softShadowSimilarity(projected,view?model.side:model.front));
    }
    currentMatch=Math.min(angular,shadowScores.get(key));
    const ready=currentMatch>=G.THRESHOLD;
    const canPin=G.canPin(currentMatch,angle,pins.length?pins[0]:null);
    if(canPin&&pinBlocked){
      pinBlocked=false;
      if(!spotter&&!together&&!textGuide)$('message').textContent='Match ready. Pin the '+(pins.length?G.secondViewName(custom).toLowerCase():'cloud')+' view.';
    }
    const action=$('action');
    const label=spotter||together?'Pin when called':canPin?'Pin '+(pins.length?G.secondViewName(custom).toLowerCase():'cloud')+' view':'Rotate to unlock pin';
    const state=spotter||together||canPin?'ready':'locked';
    if(action.dataset.pinState!==state||action.dataset.pinLabel!==label){
      action.dataset.pinState=state;action.dataset.pinLabel=label;
      action.innerHTML=label+' <span aria-hidden="true">'+(state==='ready'?'◆':'↻')+'</span>';
      if(state==='locked')action.setAttribute('aria-disabled','true');else action.removeAttribute('aria-disabled');
    }
    if(ready&&!near&&!spotter&&!together)tone([[659.25,0,.09]]);
    near=ready;
    const percent=Math.floor(currentMatch*100);
    $('percent').textContent=percent+'%'; $('matchBar').style.width=percent+'%';
    $('matchProgress').setAttribute('aria-valuenow',String(percent));
    lastMatch=performance.now();publishSpotter();
    if(textGuide&&!spotter){
      clearTimeout(guideTimer);guideTimer=setTimeout(announceGuide,350);
    }
  }
  function announceGuide(){
    if(!textGuide||phase!=='playing'||pausedAt||spotter||pins.length>=2)return;
    const view=pins.length?G.secondViewName(custom):'Cloud',delta=shortDelta(angle,views()[pins.length]);
    const message=view+' · '+Math.floor(currentMatch*100)+'% match. '+
      (currentMatch>=G.THRESHOLD?'Ready to pin.':'Turn '+(delta<0?'left':'right')+'.');
    if($('message').textContent!==message)$('message').textContent=message;
  }
  function load(next,spec=null,keepCircuit=false,keepDuel=false) {
    $('heroSoloLabel').textContent='Play solo';$('heroSoloHint').textContent='45 seconds';
    closeBoothRun();
    $('boothTarget').hidden=true;$('boothTarget').textContent='';
    displayRevision++;displayRevealAt=0;
    cancelModelJob();
    clearTimeout(stageDetailTimer);stageDetailRenderer?.destroy();stageDetailRenderer=null;stageDetail=false;
    $('action').removeAttribute('aria-disabled');delete $('action').dataset.pinState;delete $('action').dataset.pinLabel;
    document.body.classList.remove('spotter-playing');
    if(phase==='playing'||phase==='handoff')recordRound('abandoned');
    if(circuit&&!keepCircuit){circuit=null;circuitTarget=null;}
    if(!keepDuel)duel=null;
    clearTimeout(idleTimer);
    resultPointers.clear();
    $('stage').classList.remove('revealed','previewing');$('preview').disabled=false;$('preview').hidden=false;$('preview').textContent='▷ Watch the reveal · 5 sec';
    $('stage').classList.add('ready-guide');
    $('action').disabled=false;
    custom=spec?cleanSpec(spec):null;id=custom?custom.palette:next%9;
    $('matchday').innerHTML=isMatchday(custom)?'<span aria-hidden="true">▦</span> Original collection · Cloud + Skyline':
      '<span aria-hidden="true">✦</span> Matchday collection · 3 pairs';
    const second=G.secondViewName(custom);
    $('target1').querySelector('strong').textContent=second;
    $('sidePreview').setAttribute('aria-label',second+' target silhouette');
    firstSplit=0;circuitPins=[];handoffAt=0;relayWaitMs=null;relayResumed=false;assisted=false;near=false;pinBlocked=false;hintUsed=false;outlineUsed=false;previewUsed=false;roundPaused=false;feedbackEligible=false;
    textGuide=false;clearTimeout(guideTimer);$('textGuide').setAttribute('aria-pressed','false');
    $('guideHelp').hidden=true;
    $('feedback').hidden=true;$('raceAgain').hidden=true;$('replayOpen').hidden=true;$('savePrint').hidden=true;$('printNote').hidden=true;$('shareOpen').hidden=true;$('carveAfter').hidden=true;
    replayTrace=null;turnReplay=null;
    clearModelPreview();
    $('modelTools').hidden=true;$('modelTools').open=false;$('modelStatus').textContent='';
    $('circuitPrompt').hidden=true;$('duelPrompt').hidden=true;
    $('collectionResult').hidden=true;
    outlineOn=false;$('outline').disabled=true;$('outline').setAttribute('aria-pressed','false');
    shadowScores=new Map();
    if(custom){const masks=G.customSilhouettes(custom);model={...masks,...G.buildHull(masks.front,masks.side)};}
    else model=G.createModel(id);
    outlineLayers=[outlineLayer(model.front),outlineLayer(model.side)];
    pins=[]; phase='ready'; animation=null; pausedAt=0;
    clockWarning=0;$('clockAnnounce').textContent='';
    roundTools(false);
    if(sculptureRenderer){
      if(gpuRenderer)sculptureRenderer.upload(CloudMesh.build(model.front,model.side));
      else sculptureRenderer.upload(CloudMesh.build(model.front,model.side,1.5),CloudMesh.build(model.front,model.side,1));
    }
    $('stageLabel').textContent=isMatchday(custom)?['MATCHDAY / CLOUD CUP','MATCHDAY / CLOUD PAD','MATCHDAY / CLOUD MEDAL'][matchdayIndex(custom)]:
      custom?'STUDIO / '+custom.name.toUpperCase():'SCULPTURE '+String(id+1).padStart(2,'0');
    $('action').innerHTML='Start round <span>→</span>'; $('assist').disabled=true;
    $('message').textContent='Start to play. Drag the sculpture, move the slider or use arrow keys. Pin each shadow at 90%.';
    setRoundTime(practice?'∞':'45s'); $('percent').textContent='—'; $('matchBar').style.width='0%';
    $('matchProgress').setAttribute('aria-valuenow','0');
    $('target0').className='target active'; $('target1').className='target';
    $('state0').textContent='Find this view'; $('state1').textContent='Waiting';
    const ink=['#263656','#263656','#263656'];
    maskArt($('frontPreview'),model.front,ink);
    maskArt($('sidePreview'),model.side,ink);
    maskArt($('dockPreview'),model.front,ink);$('dockName').textContent='Cloud';
    maskArt($('guideCloud'),model.front,ink);maskArt($('guideCity'),model.side,ink);
    $('stageInstruction').textContent='DRAG TO START';
    setAngle(startingAngle()); updateCount();showPace();publishDisplay();renderCircuit();renderDuel();
  }
  function startingAngle(){
    return duel?CloudDuel.startAngle(views()[0]):circuit?CloudCircuit.startAngle(circuit.splits.length,circuitCourse()):
      isMatchday(custom)?G.normalize(views()[0]+52):G.normalize(52+id*11);
  }
  function start() {
    if (phase!=='ready') return;
    if(spotter&&!spotterReady()){
      $('message').textContent='Open the spotter screen first, or choose Practice.';return;
    }
    $('heroSoloLabel').textContent='Round controls';$('heroSoloHint').textContent='Current round';
    $('stage').classList.remove('ready-guide');
    roundTools(true);
    document.body.classList.toggle('spotter-playing',spotter);
    if(spotter){$('playExtras').hidden=true;$('assist').hidden=true;$('outline').hidden=true;lastSpotterWrite=0;}
    phase='playing';setAngle(startingAngle());$('stageInstruction').textContent='DRAG TO ROTATE';
    roundStart=performance.now()||.001;deadline=roundStart+45000;setRoundTime(practice?'∞':'45s'); $('assist').disabled=false;$('preview').disabled=true;$('preview').hidden=true;
    $('clockAnnounce').textContent=together?'Untimed team round started.':practice?'Untimed practice started.':'Timed round started. 45 seconds.';
    replayTrace=CloudReplay.begin(angle,performance.now());turnReplay=null;
    $('paceStatus').textContent=relay?'Team relay · two players, one view each':practice?'Practice · no record will be saved':
      assisted?'Preview watched · no booth record':'Timed round · pin both views';
    $('outline').disabled=false;
    $('message').textContent=together?'One player turns. Your partner watches the match and calls Pin at 90%.':spotter?'Rotate slowly. Your partner calls Pin when the shadows match.':
      relay?'Player 1: rotate until the cloud matches, then pin it.':'Drag, use the arrows or move the slider. Pin unlocks at 90% match.'; match();renderCircuit();
    if(duel)renderDuel();
    publishDisplay();
  }
  function updateCount() {
    const total=collected.length+customPieces.length;
    $('galleryCount').textContent=total+(total===1?' piece':' pieces');
  }
  function finish() {
    $('clockAnnounce').textContent='';
    if(duel){endDuelTurn('complete');return;}
    document.body.classList.remove('spotter-playing');
    clearTimeout(guideTimer);textGuide=false;$('textGuide').setAttribute('aria-pressed','false');
    if(circuit){
      circuit=CloudCircuit.complete(circuit,elapsed(),assisted,circuitPins);
      const course=circuitCourse(),result=CloudCircuit.updateBest(circuitBests[course],circuit);
      if(result.improved){
        circuitBests[course]=result.best;circuitRecord=true;
        try{localStorage.setItem('cloudform-circuit-v'+course,JSON.stringify(result.best));}catch(_){}
      }
    }
    finishPace();
    recordRound('complete');
    turnReplay=CloudReplay.finish(replayTrace);replayTrace=null;
    phase='won';finishBoothRun();$('stage').classList.add('revealed');$('stageInstruction').textContent='PAIR COMPLETE';
    $('carveAfter').hidden=!!circuit||!!duel;
    $('feedback').hidden=!feedbackEligible;
    $('feedbackStatus').textContent='Optional · anonymous on this device';
    for(const button of $('feedback').querySelectorAll('button'))button.disabled=false;
    roundTools(false);
    displayLast=displayPiece();displayRevealAt=Date.now();publishDisplay();
    $('raceAgain').hidden=false;$('replayOpen').hidden=!turnReplay;$('savePrint').hidden=false;$('shareOpen').hidden=false;
    $('modelTools').hidden=false;tone([[523.25,0,.18],[659.25,.10,.2],[783.99,.20,.3]]);
    const printUrl=CloudShare.hostedLink(location.href,CloudShare.encode(custom||id));
    $('printNote').hidden=!(printUrl&&printUrl.length<=120);
    $('printName').textContent=custom?custom.name:G.pieceName(id);
    const ink=['#263656','#263656','#263656'];
    maskArt($('printCloud'),model.front,ink);maskArt($('printCity'),model.side,ink);
    const featured=matchdayIndex(custom);
    let full=false,duplicate=false;
    if(custom){
      duplicate=customPieces.some(p=>featured>=0?matchdayIndex(p)===featured:specKey(p)===specKey(custom));
      const studioCount=customPieces.filter(p=>!isMatchday(p)).length;
      if(!duplicate&&(isMatchday(custom)||studioCount<12)){customPieces.push({...custom});save();}
      else if(!duplicate)full=true;
    } else if (!collected.includes(id)) { collected.push(id); save(); }
    if(featured>=0)renderCollectionResult();
    $('circuitPrompt').hidden=!!circuit||featured<0||!CloudCommission.progress(customPieces,matchdaySpecs).every(Boolean);
    $('duelPrompt').hidden=!!circuit||featured!==0;
    updateCount(); $('assist').disabled=true;
    outlineOn=false;$('outline').disabled=true;$('outline').setAttribute('aria-pressed','false');
    $('action').innerHTML='Next sculpture <span>→</span>';
    if(featured>=0&&!circuit){
      const earned=CloudCommission.progress(customPieces,matchdaySpecs);
      if(!earned.every(Boolean)){
        const next=CloudCommission.nextIndex(earned,featured);
        $('action').textContent='Next: '+['Cloud Cup','Cloud Pad','Cloud Medal'][next];
      }
    }
    $('message').textContent=duplicate?'Pair complete. This design is already in your gallery.':
      full?'Pair complete. The studio gallery is full. Clear the gallery to save more.':
      storageOK?'Both views pinned. Your sculpture joined the gallery. The next sculpture loads after 30 seconds of inactivity.':'Both views pinned. Your sculpture joined this session’s gallery.';
    if(circuit)renderCircuit();else scheduleResultAdvance();
    setRoundTime('Done');
    animation={from:angle,delta:shortDelta(angle,views()[0]),start:performance.now(),duration:reduced?1:1100,reveal:true};
  }
  function shortDelta(from,to) { return ((to-from+540)%360)-180; }
  function stopDemo(){
    if(phase!=='demo')return;
    phase='ready';animation=null;$('stage').classList.remove('previewing');
    $('stage').classList.add('ready-guide');
    $('preview').textContent='▷ Watch the reveal · 5 sec';$('action').disabled=false;
    $('message').textContent='Start to play. Drag the sculpture, move the slider or use arrow keys. Pin each shadow at 90%.';
    setAngle(startingAngle());$('stageInstruction').textContent='DRAG TO START';updateStageClock();
  }
  $('preview').onclick=()=>{
    if(phase==='demo'){stopDemo();return;}
    if(phase!=='ready')return;
    markAssisted();previewUsed=true;
    phase='demo';updateStageClock();$('stage').classList.add('previewing');$('action').disabled=true;
    $('stage').classList.remove('ready-guide');
    $('preview').textContent='Skip preview';$('demoLabel').textContent='01 / Cloud';
    $('message').textContent='Watch one sculpture cast two different shadows.';
    const target=views()[0];
    animation={from:angle,delta:shortDelta(angle,target),start:performance.now(),duration:reduced?1:1000,demoStep:1};
  };
  function pin() {
    if (phase!=='playing') return;
    match();
    if (!G.canPin(currentMatch,angle,pins.length?pins[0]:null)) {
      pinBlocked=true;
      $('message').textContent=together?'Keep turning. Your partner calls Pin when the match reaches 90%.':spotter?'Keep rotating slowly until your partner calls Pin.':'Keep rotating. Pin when shadow match reaches 90%.';
      return;
    }
    if(boothRun){
      const run=boothRun,n=Math.round(G.normalize(angle)*100)%36000;
      run.pins.push(n);
      if(run.pins.length===1){
        run.progress=CloudBoothClient.request('progress',{data:{id:run.id,pin:n},secret:run.secret});
        run.progress.catch(()=>{});
      }
    }
    if(circuit)circuitPins.push(CloudCircuit.pinAngle(angle,circuit.splits.length,pins.length));
    const snapped=views()[pins.length];
    setAngle(snapped); pins.push(snapped);
    CloudReplay.record(replayTrace,snapped,performance.now(),pins.length-1);
    if(pins.length===1){firstSplit=elapsed();tone([[523.25,0,.15],[659.25,.08,.18]]);}
    near=false;
    const k=pins.length-1;
    $('target'+k).className='target pinned'; $('state'+k).textContent='✓ View pinned';
    if (pins.length===2) return finish();
    $('target1').className='target active'; $('state1').textContent=spotter||together?'Find this view':'Turn right ¼ turn';
    maskArt($('dockPreview'),model.side,['#263656','#263656','#263656']);$('dockName').textContent=G.secondViewName(custom);
    if(relay){
      phase='handoff';handoffAt=performance.now();
      $('action').removeAttribute('aria-disabled');delete $('action').dataset.pinState;delete $('action').dataset.pinLabel;
      setRoundTime(Math.max(0,Math.ceil((deadline-handoffAt)/1000))+'s');
      $('action').innerHTML='Player 2 ready <span>→</span>';
      $('message').textContent='Cloud pinned! Pass the controls to player 2. The clock resumes when they are ready.';
      publishDisplay();return;
    }
    const second=G.secondViewName(custom).toLowerCase();
    $('action').innerHTML=spotter||together?'Pin when called <span>◆</span>':'Pin '+second+' view <span>◆</span>';
    $('message').textContent=spotter||together?'First view pinned. Rotate until your partner calls Pin again.':
      'From the cloud view, turn right a quarter-turn to find the '+second+'.';
    if(spotter)lastSpotterWrite=0;match();
    if(textGuide)announceGuide();
    publishDisplay();
  }
  function resumeRelay(){
    if(phase!=='handoff')return;
    const pause=performance.now()-handoffAt;deadline+=pause;roundStart+=pause;handoffAt=0;
    relayResumed=true;relayWaitMs=pause;
    const second=G.secondViewName(custom).toLowerCase();
    phase='playing';updateStageClock();$('action').innerHTML='Pin '+second+' view <span>◆</span>';
    $('message').textContent='Player 2: from the cloud view, turn right a quarter-turn to find the '+second+'.';match();publishDisplay();
  }
  function rotate(delta) {
    if(phase==='demo')stopDemo();
    if (phase==='ready') start();
    if (phase!=='playing') return;
    animation=null; setAngle(angle+delta,delta);
  }
  $('action').onclick=()=> {
    if (phase==='ready') start();
    else if (phase==='playing') pin();
    else if (phase==='handoff') resumeRelay();
    else if (phase==='won'||phase==='lost'){
      if(duel)advanceDuel();
      else if(phase==='won')circuit?advanceCircuit():nextPiece();
      else circuit?startCircuit(circuitTarget):load(id,custom);
    }
  };
  $('matchday').onclick=()=>{
    if(isMatchday(custom)){
      load(0);$('message').textContent='Original collection loaded. Pin the cloud, then find the skyline.';
    }else{
      load(0,matchdaySpecs[0]);$('message').textContent='Matchday collection loaded. Pin the cloud, then find the trophy.';
    }
  };
  $('raceAgain').onclick=()=>{if(phase==='won'){load(id,custom);start();}};
  $('savePrint').onclick=()=>{
    if(phase!=='won')return;
    const canvas=document.createElement('canvas'),code=CloudShare.encode(custom||id),url=CloudShare.hostedLink(location.href,code);
    let qr=null;
    if(url&&url.length<=120){try{qr=CloudShare.drawQr(document.createElement('canvas'),url,qrcode);}catch(_){qr=null;}}
    CloudPostcard.render(canvas,{name:custom?custom.name:G.pieceName(id),front:model.front,side:model.side,secondLabel:G.secondViewName(custom),
      palette:palettes[custom?custom.palette:id],qr},maskArt);
    const link=document.createElement('a');link.download='cloudform-print.png';link.href=canvas.toDataURL('image/png');link.click();
    scheduleResultAdvance();
    $('message').textContent='Your booth print is ready as a PNG. The next sculpture loads after 30 seconds of inactivity.';
  };
  let modelPreviewFrame=0;
  function drawModelPreview(){
    modelPreviewFrame=0;if(!$('modelTools').open||!model)return;
    const angle=Number($('modelAngle').value),canvas=$('modelPreview'),c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    const bg=c.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#263c64');bg.addColorStop(1,'#111b32');
    c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle='#9cc5ff25';c.lineWidth=1;
    for(let x=12;x<w;x+=18){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();}
    for(let y=12;y<h;y+=18){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}
    if(!gpuRenderer){
      modelPreviewMesh||=CloudMesh.build(model.front,model.side,.75);
      if(!modelPreviewRenderer){
        modelPreviewRenderer=CloudSoftware.renderer();modelPreviewRenderer.upload(modelPreviewMesh);
      }
      if(modelPreviewSettled&&!modelPreviewFineRenderer){
        modelPreviewFineRenderer=CloudSoftware.renderer({width:816,height:588});
        modelPreviewFineRenderer.upload(modelPreviewMesh);
      }
    }
    const renderer=(modelPreviewSettled&&modelPreviewFineRenderer)||modelPreviewRenderer||sculptureRenderer;
    canvas.dataset.renderQuality=gpuRenderer?'webgl':modelPreviewSettled?'settled':'moving';
    if(renderer){
      const scale=Math.min(w/80,h/46)*.78;
      let rendered=renderer.draw(angle+24,palettes[id],w,h,scale,.24);
      if(!rendered&&gpuRenderer){useCanvasRenderer('context-lost');rendered=sculptureRenderer.draw(angle+24,palettes[id],w,h,scale,.24);}
      if(rendered)c.drawImage(rendered,0,0);
    }
    maskArt($('modelShadow'),G.project(model.surface,angle),['#263656','#263656','#263656']);
    $('modelAngle').setAttribute('aria-valuetext',angle+' degrees');
    const shadowName=angle===0?'Cloud shadow':angle===90?G.secondViewName(custom)+' shadow':'Projected shadow';
    $('modelShadow').setAttribute('aria-label',shadowName+' at '+angle+' degrees');
  }
  function clearModelPreview(){
    clearTimeout(modelPreviewFineTimer);cancelAnimationFrame(modelPreviewFrame);modelPreviewFrame=0;
    modelPreviewRenderer?.destroy();modelPreviewFineRenderer?.destroy();
    modelPreviewRenderer=modelPreviewFineRenderer=modelPreviewMesh=null;modelPreviewSettled=false;
  }
  function requestModelPreview(){
    if(!gpuRenderer){
      modelPreviewSettled=false;$('modelPreview').dataset.renderQuality='moving';clearTimeout(modelPreviewFineTimer);
      modelPreviewFineTimer=setTimeout(()=>{
        if(!$('modelTools').open)return;
        modelPreviewSettled=true;if(!modelPreviewFrame)modelPreviewFrame=requestAnimationFrame(drawModelPreview);
      },250);
    }
    if(!modelPreviewFrame)modelPreviewFrame=requestAnimationFrame(drawModelPreview);
  }
  $('modelTools').addEventListener('toggle',()=>{
    if($('modelTools').open){$('modelAngle').value='0';requestModelPreview();}
    else clearModelPreview();
    scheduleResultAdvance();
  });
  $('modelAngle').oninput=requestModelPreview;
  $('modelCloudView').onclick=()=>{$('modelAngle').value='0';requestModelPreview();};
  $('modelSecondView').onclick=()=>{$('modelAngle').value='90';requestModelPreview();};
  function createModelWorker(){
    if(typeof Worker==='undefined')return null;
    if(!document.getElementById('cloudform-package'))return new Worker(new URL('model-worker.js',document.baseURI));
    if(!modelWorkerSource){
      const bundle=JSON.parse(document.getElementById('cloudform-package').textContent).sources;
      modelWorkerSource=['geometry.js','surface.js','mesh.js','model-export.js','model-worker.js'].map(n=>bundle[n]).join('\n');
    }
    const url=URL.createObjectURL(new Blob([modelWorkerSource],{type:'text/javascript'}));
    try{return new Worker(url);}finally{URL.revokeObjectURL(url);}
  }
  $('exportFold').onclick=()=>{
    if(phase!=='won')return;
    try{
      const svg=CloudFoldCard.render({name:custom?custom.name:G.pieceName(id),
        secondLabel:G.secondViewName(custom),front:model.front,side:model.side});
      const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
      const link=document.createElement('a');link.download='cloudform-foldable-display.svg';link.href=url;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      $('modelStatus').textContent='Display downloaded. Print at 100% and check the 50 mm scale before cutting.';
    }catch(error){$('modelStatus').textContent='Could not create the display. '+error.message;}
  };
  $('exportModel').onclick=()=>{
    if(phase!=='won'||$('exportModel').disabled)return;
    cancelModelJob();const job=modelJob,front=model.front,side=model.side;
    $('exportModel').disabled=true;$('modelStatus').textContent='Preparing your STL…';
    function finish(result){
      if(job!==modelJob||phase!=='won')return;
      clearTimeout(modelWatchdog);modelWatchdog=0;
      if(modelWorker){modelWorker.terminate();modelWorker=null;}
      $('exportModel').disabled=false;
      if(result.error){$('modelStatus').textContent='Could not export this surface. '+result.error;return;}
      const url=URL.createObjectURL(new Blob([result.data],{type:'model/stl'}));
      const link=document.createElement('a');link.download='cloudform-sculpture-80mm.stl';link.href=url;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      $('modelStatus').textContent='STL exported in millimetres. Review the mesh and supports in your slicer.';
      scheduleResultAdvance();
    }
    function fallback(){
      if(job!==modelJob)return;
      clearTimeout(modelWatchdog);modelWatchdog=0;
      if(modelWorker){modelWorker.terminate();modelWorker=null;}
      modelFallback=setTimeout(()=>{
        modelFallback=0;if(job!==modelJob)return;
        try{finish(CloudModelExport.encodeSurface(front,side,CloudMesh.build));}
        catch(error){finish({error:error.message});}
      },50);
    }
    try{
      modelWorker=createModelWorker();
      if(!modelWorker){fallback();return;}
      modelWorker.onmessage=event=>finish(event.data);
      modelWorker.onerror=event=>{event.preventDefault();fallback();};
      modelWorker.onmessageerror=fallback;
      modelWatchdog=setTimeout(()=>finish({error:'Export timed out. Please try again.'}),30000);
      modelWorker.postMessage({front,side});
    }catch(_){fallback();}
  };
  $('exportStand').onclick=()=>{
    try{
      const data=CloudModelExport.encode(CloudShadowStand.build(),160);
      const url=URL.createObjectURL(new Blob([data],{type:'model/stl'})),link=document.createElement('a');
      link.href=url;link.download='cloudform-shadow-stand-160mm.stl';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      $('modelStatus').textContent='Shadow stand exported. Check the 160 mm base in your slicer.';
    }catch(error){$('modelStatus').textContent='Could not export the stand. '+error.message;}
  };
  $('feedback').addEventListener('click',e=>{
    const vote=e.target.dataset.vote;
    if(phase!=='won'||!feedbackEligible||!vote)return;
    const result=CloudSession.rateLast(sessionRows,vote);
    if(result.changed){sessionRows=result.rows;saveSession();$('feedbackStatus').textContent='Thanks for the feedback.';}
    else $('feedbackStatus').textContent='This response could not be saved.';
    feedbackEligible=false;
    for(const button of $('feedback').querySelectorAll('button'))button.disabled=true;
  });
  function resultHeld(){
    const focused=document.activeElement;
    return $('modelTools').open||resultPointers.size>0||($('action').closest('.targets').contains(focused)&&focused.matches(':focus-visible'));
  }
  function scheduleResultAdvance(){
    clearTimeout(idleTimer);
    if(circuit||duel)return;
    // Leave the carving handoff available until a touch visitor chooses an action.
    if(phase==='won'&&!$('carveAfter').hidden&&matchMedia('(pointer: coarse)').matches)return;
    if(!['won','lost'].includes(phase)||resultHeld()||document.querySelector('dialog[open]'))return;
    idleTimer=setTimeout(()=>{if(['won','lost'].includes(phase)&&!resultHeld())nextPiece();},RESULT_HOLD_MS);
  }
  for(const control of [$('feedback'),$('raceAgain'),$('replayOpen'),$('savePrint'),$('shareOpen'),$('carveAfter'),$('modelTools'),$('circuitPrompt'),$('duelPrompt'),$('collectionSave'),$('audienceNext')]){
    control.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'||e.pointerType==='pen'){resultPointers.add(control);if(phase==='won')clearTimeout(idleTimer);}});
    control.addEventListener('pointerleave',()=>{resultPointers.delete(control);scheduleResultAdvance();});
    control.addEventListener('pointercancel',()=>{resultPointers.delete(control);scheduleResultAdvance();});
  }
  for(const type of ['focusin','focusout'])document.querySelector('.targets').addEventListener(type,()=>queueMicrotask(scheduleResultAdvance));
  window.addEventListener('scroll',scheduleResultAdvance,{passive:true});
  $('assist').onclick=()=> {
    if (phase!=='playing'||spotter) return;
    markAssisted();hintUsed=true;$('paceStatus').textContent='Hint used · record tracking off';
    const target=views()[pins.length];
    const delta=shortDelta(angle,target);
    const view=pins.length?G.secondViewName(custom):'Cloud',percent=Math.floor(currentMatch*100);
    $('message').textContent=view+' · '+percent+'% match. '+(currentMatch>=G.THRESHOLD?'Ready to pin.':
      'Turn '+(delta<0?'left':'right')+' toward the target.');
  };
  $('outline').onclick=()=>{
    if(phase!=='playing'||spotter)return;
    outlineOn=!outlineOn;$('outline').setAttribute('aria-pressed',String(outlineOn));dirty=true;
    if(outlineOn){
      markAssisted();outlineUsed=true;$('paceStatus').textContent='Outline guide used · record tracking off';
      $('message').textContent='The orange outline shows the target on the live shadow.';
    }else $('message').textContent='Outline hidden. Rotate to match the target.';
  };
  $('textGuide').onclick=()=>{
    if(phase!=='playing'||spotter)return;
    textGuide=!textGuide;clearTimeout(guideTimer);
    $('textGuide').setAttribute('aria-pressed',String(textGuide));
    $('guideHelp').hidden=!textGuide;
    if(textGuide){
      markAssisted();hintUsed=true;$('paceStatus').textContent='Text guide on · record tracking off';announceGuide();
    }else $('message').textContent='Text guide off. This round remains assisted.';
  };
  $('guidedPractice').onclick=()=>{
    if(phase==='demo')stopDemo();
    if(phase==='won'||phase==='lost')load(id,custom);
    if(phase!=='ready')return;
    setMode('practice',true);start();$('textGuide').click();$('scene').focus();
  };
  function setMode(mode,force=false){
    if(!force&&(phase==='playing'||phase==='handoff'))return;
    if(phase==='demo')stopDemo();
    spotter=mode==='spotter';together=mode==='together';practice=mode==='practice'||spotter||together;relay=mode==='relay';
    $('modeHelp').textContent=relay?'Two players · clock pauses at handoff':
      spotter?'Same computer and browser · partner calls · unranked':together?'One turns · one calls Pin · untimed and unranked':practice?'No timer · no leaderboard entry':'45 seconds · saves local bests';
    $('spotterLink').hidden=!spotter;
    for(const key of ['solo','relay','practice','spotter','together'])$(key).setAttribute('aria-pressed',String(key===mode));
    if(phase==='ready'){
      setRoundTime(practice?'∞':'45s');
      $('message').textContent='Start to play. Drag the sculpture, move the slider or use arrow keys. Pin each shadow at 90%.';
    }
  }
  $('solo').onclick=()=>setMode('solo');
  $('practice').onclick=()=>setMode(practice&&!spotter&&!together?'solo':'practice');
  $('relay').onclick=()=>setMode(relay?'solo':'relay');
  $('spotter').onclick=()=>setMode(spotter?'solo':'spotter');
  $('together').onclick=()=>setMode(together?'solo':'together');
  const counterUI=CloudCounterUI.mount($('counterDialog'));
  $('counterOpen').onclick=()=>{
    if(phase==='playing'||phase==='handoff'){$('message').textContent='Finish or end this round before opening Counterturn.';return;}
    if(phase==='demo')stopDemo();counterUI.open();
  };
  setInterval(()=>{
    if(spotter&&phase==='playing'&&spotterReady()){publishSpotter();return;}
    if(spotter&&phase==='playing'){
      document.body.classList.remove('spotter-playing');setMode('practice',true);
      $('playExtras').hidden=false;$('assist').hidden=false;$('outline').hidden=false;$('textGuide').hidden=false;
      $('action').innerHTML='Pin '+(pins.length?G.secondViewName(custom).toLowerCase():'cloud')+' view <span>◆</span>';
      match();$('message').textContent='Spotter screen disconnected. Practice controls are restored.';
      dirty=true;publishDisplay();
    }
  },1000);
  $('rotateLeft').onclick=()=>rotate(-5); $('rotateRight').onclick=()=>rotate(5);
  $('rotation').oninput=e=>{ if (phase==='ready') start(); if (phase==='playing') { animation=null; const value=Number(e.target.value);setAngle(value,value-angle); } };
  document.addEventListener('keydown',e=>{
    if (document.querySelector('dialog[open]') || ['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)) return;
    if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
      e.preventDefault(); rotate((e.key==='ArrowLeft'?-1:1)*(e.shiftKey?10:2));
    }
  });
  scene.addEventListener('pointerdown',e=>{
    if(phase==='demo')stopDemo();
    if (phase==='ready') start();
    if (phase!=='playing') return;
    drag={x:e.clientX,id:e.pointerId}; scene.setPointerCapture(e.pointerId);
  });
  scene.addEventListener('pointermove',e=>{
    if (!drag || drag.id!==e.pointerId) return;
    const dx=e.clientX-drag.x; drag.x=e.clientX; rotate(dx*.55);
  });
  function endDrag(){drag=null;}
  scene.addEventListener('pointerup',endDrag); scene.addEventListener('pointercancel',endDrag);
  function renderCommission(){
    const earned=CloudCommission.progress(customPieces,matchdaySpecs),count=earned.filter(Boolean).length;
    $('commissionCount').textContent=count+' / 3';
    $('commissionSave').disabled=count!==3;
    $('commissionHelp').textContent=count===3?'All three Matchday pairs are saved on this device. The poster is ready to export.':
      'Collect the Cup, Controller and Medal pairs on this device to save the complete poster.';
    if($('commissionPanel').open){
      CloudCommission.render($('commissionArt'),G,matchdaySpecs,earned);
      $('commissionArt').setAttribute('aria-label','Matchday poster. '+['Cup','Controller','Medal']
        .map((name,i)=>name+(earned[i]?' collected':' awaiting a pair')).join('. '));
    }
  }
  const collectionThumbs=new Map();
  let collectionRenderKey='';
  function renderCollectionResult(){
    const earned=CloudCommission.progress(customPieces,matchdaySpecs),count=earned.filter(Boolean).length;
    const names=['Cloud Cup','Cloud Pad','Cloud Medal'];
    $('collectionResult').hidden=false;
    const key=earned.map(Number).join('');
    if(key===collectionRenderKey)return;
    collectionRenderKey=key;
    $('collectionResultCount').textContent=count+' / 3 saved';
    const list=$('collectionResultPieces');list.replaceChildren();
    matchdaySpecs.forEach((spec,i)=>{
      const item=document.createElement('li'),canvas=document.createElement('canvas');
      canvas.width=64;canvas.height=54;canvas.setAttribute('aria-hidden','true');
      const key=i+':'+earned[i];
      if(!collectionThumbs.has(key)){
        const image=document.createElement('canvas');image.width=64;image.height=54;
        maskArt(image,G.customSilhouettes(spec).side,earned[i]?['#184b91','#3378d0','#8eddec']:['#71839b','#91a5bc','#b4c5dc'],2);
        collectionThumbs.set(key,image);
      }
      canvas.getContext('2d').drawImage(collectionThumbs.get(key),0,0);
      const label=document.createElement('span');label.textContent=names[i];
      const state=document.createElement('small');state.textContent=earned[i]?'✓ Saved':'To collect';
      item.classList.toggle('saved',earned[i]);item.append(canvas,label,state);list.append(item);
    });
    $('collectionSave').hidden=count!==3;
  }
  $('collectionSave').onclick=()=>{if(phase==='won')saveCommission();};
  $('commissionPanel').addEventListener('toggle',renderCommission);
  function saveCommission(){
    if(!CloudCommission.progress(customPieces,matchdaySpecs).every(Boolean))return;
    const canvas=document.createElement('canvas');
    CloudCommission.render(canvas,G,matchdaySpecs,[true,true,true]);
    const a=document.createElement('a');a.download='cloudform-matchday-poster.png';a.href=canvas.toDataURL('image/png');a.click();
  }
  $('commissionSave').onclick=saveCommission;
  function renderGallery() {
    renderCommission();
    const grid=$('galleryGrid'); grid.replaceChildren();
    const hasPieces=collected.length+customPieces.length>0;
    grid.classList.toggle('has-pieces',hasPieces);grid.hidden=!hasPieces;$('galleryEmpty').hidden=hasPieces;
    function addPiece(label,paint,play){
      const featured=grid.children.length===0;
      const cell=document.createElement('button');cell.className=featured?'piece featured':'piece';cell.setAttribute('aria-label',label);
      const canvas=document.createElement('canvas');canvas.width=featured?520:260;canvas.height=featured?300:150;
      canvas.setAttribute('aria-label',label.replace(/^Play /,''));paint(canvas);cell.appendChild(canvas);
      cell.onclick=()=>{$('gallery').close();play();};grid.appendChild(cell);
    }
    for(const spec of [...customPieces].reverse()){
      addPiece('Play '+spec.name,c=>pairArt(c,spec.palette,G.customSilhouettes(spec),spec.name),()=>{load(0,spec);start();});
    }
    for(const i of [...collected].reverse())addPiece('Play '+G.pieceName(i),c=>pairArt(c,i),()=>{load(i);start();});
    if(!hasPieces)return;
    for(let i=grid.children.length;i<9;i++){
      const cell=document.createElement('div');cell.className='piece';
      const mark=document.createElement('span');mark.className='empty-mark';mark.textContent='◇';
      const label=document.createElement('span');label.textContent='Slot '+String(i+1).padStart(2,'0');
      cell.append(mark,label);grid.appendChild(cell);
    }
  }
  function pairArt(canvas,i,masks=G.silhouettes(i),name=G.pieceName(i)) {
    const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    const bg=c.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#344d82');bg.addColorStop(1,'#182747');
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    c.strokeStyle='#e9d8b855';c.strokeRect(5.5,5.5,w-11,h-11);
    const tile=document.createElement('canvas');tile.width=150;tile.height=150;
    maskArt(tile,masks.front,palettes[i]);c.drawImage(tile,w*.035,h*.08,w*.445,h*.72);
    maskArt(tile,masks.side,palettes[i]);c.drawImage(tile,w*.52,h*.08,w*.445,h*.72);
    c.fillStyle='#e9d8b855';c.fillRect(w/2,h*.19,1,h*.48);
    c.fillStyle='#f5e8d2';c.font='600 '+Math.round(h*.085)+'px Segoe UI, sans-serif';
    c.textAlign='center';c.fillText(name.slice(0,30),w/2,h*.91,w*.88);
  }
  function studioSpec(){return cleanSpec({name:$('pieceName').value,cloudShift:$('cloudShift').value,
    spireShift:$('spireShift').value,cloudStyle:$('cloudStyle').value,cityStyle:$('cityStyle').value,palette:$('glaze').value,edits:studioEdits});}
  function previewStudio(){
    for(const field of ['cloudShift','spireShift'])$(field+'Value').textContent=$(field).value;
    const spec=studioSpec(),masks=G.customSilhouettes(spec);
    $('studioSecondCaption').textContent='02 / '+G.secondViewName(spec);
    if(masks.restoredRows){
      $('brushStatus').textContent='A thin part was restored so both shadows can form one sculpture.';hadRestoredRows=true;
    }else if(hadRestoredRows){
      $('brushStatus').textContent='Both shadows are ready to build.';hadRestoredRows=false;
    }
    maskArt($('studioCloud'),masks.front,palettes[spec.palette]);
    maskArt($('studioSkyline'),masks.side,palettes[spec.palette]);
    if(brush)for(const [view,key] of [[0,'studioCloud'],[1,'studioSkyline']]){
      const canvas=$(key);if(document.activeElement!==canvas)continue;
      const c=canvas.getContext('2d'),scale=Math.min(canvas.width,canvas.height)*.84/G.N;
      const x=(canvas.width-G.N*scale)/2+(brushCursor[view].x+.5)*scale;
      const y=(canvas.height-G.N*scale)/2+(brushCursor[view].y+.5)*scale;
      c.save();c.strokeStyle='#fff1d4';c.lineWidth=2;c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.stroke();c.restore();
    }
  }
  function setBrush(mode){
    brush=mode;
    $('brushAdd').setAttribute('aria-pressed',String(brush==='add'));
    $('brushCut').setAttribute('aria-pressed',String(brush==='cut'));
    $('studio').classList.toggle('drawing',!!brush);
    $('brushStatus').textContent=brush?'Drag on a shadow, or use arrows and Space to '+(brush==='add'?'add':'cut')+' clay.':'Choose a brush and drag on either shadow to shape it.';
  }
  $('brushAdd').onclick=()=>setBrush('add');$('brushCut').onclick=()=>setBrush('cut');
  $('brushReset').onclick=()=>{
    if(studioEdits.length){brushHistory.push(studioEdits.slice());studioEdits=[];}
    previewStudio();$('brushStatus').textContent='Brush changes cleared.';
  };
  $('brushUndo').onclick=()=>{
    if(!brushHistory.length){$('brushStatus').textContent='No brush stroke to undo.';return;}
    const previous=brushHistory.pop();
    if(Array.isArray(previous))studioEdits=previous;
    else studioEdits.length=Math.min(studioEdits.length,previous);
    previewStudio();
    $('brushStatus').textContent='Last brush stroke undone.';
  };
  function brushPoint(canvas,e){
    const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height;
    const scale=Math.min(canvas.width,canvas.height)*.84/G.N;
    const clamp=n=>Math.max(-1,Math.min(G.N,Math.floor(n)));
    return {x:clamp((x-(canvas.width-G.N*scale)/2)/scale),y:clamp((y-(canvas.height-G.N*scale)/2)/scale)};
  }
  function paintStroke(p,view){
    const last=stroke?.last||p,steps=Math.max(1,Math.ceil(Math.hypot(p.x-last.x,p.y-last.y)));
    for(let i=1;i<=steps;i++){
      const x=Math.round(last.x+(p.x-last.x)*i/steps),y=Math.round(last.y+(p.y-last.y)*i/steps);
      if(x<2||x>46||y<5||y>39)continue;
      if(studioEdits.length>=600){$('brushStatus').textContent='Brush limit reached. Reset the brush to start again.';break;}
      const previous=studioEdits[studioEdits.length-1];
      if(!previous||previous.x!==x||previous.y!==y||previous.view!==view||previous.add!==(brush==='add'))
        studioEdits.push({x,y,view,add:brush==='add'});
    }
    if(stroke)stroke.last=p;
    if(!previewFrame)previewFrame=requestAnimationFrame(()=>{previewFrame=0;previewStudio();});
  }
  for(const [view,key] of [[0,'studioCloud'],[1,'studioSkyline']]){
    const canvas=$(key);
    canvas.addEventListener('focus',previewStudio);
    canvas.addEventListener('blur',previewStudio);
    canvas.addEventListener('keydown',e=>{
      if(!brush)return;
      const p=brushCursor[view],moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
      if(moves[e.key]){
        e.preventDefault();const [dx,dy]=moves[e.key],step=e.shiftKey?3:1;
        p.x=Math.max(2,Math.min(46,p.x+dx*step));p.y=Math.max(5,Math.min(39,p.y+dy*step));previewStudio();
      }else if(e.key===' '||e.key==='Enter'){
        e.preventDefault();brushHistory.push(studioEdits.length);if(brushHistory.length>40)brushHistory.shift();
        stroke={last:p};paintStroke(p,view);stroke=null;
      }
    });
    canvas.addEventListener('pointerdown',e=>{
      if(!brush)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);
      const p=brushPoint(canvas,e);brushCursor[view]=p;brushHistory.push(studioEdits.length);
      if(brushHistory.length>40)brushHistory.shift();
      stroke={id:e.pointerId,last:p};paintStroke(p,view);
    });
    canvas.addEventListener('pointermove',e=>{if(brush&&stroke?.id===e.pointerId){const p=brushPoint(canvas,e);brushCursor[view]=p;paintStroke(p,view);}});
    for(const type of ['pointerup','pointercancel'])canvas.addEventListener(type,()=>{stroke=null;});
  }
  function resumeAfterDialog(){
    if(pausedAt){const pause=performance.now()-pausedAt;deadline+=pause;if(roundStart)roundStart+=pause;pausedAt=0;
      if(phase==='playing'&&roundPaused)$('paceStatus').textContent='Round resumed · record tracking off';}
    updateStageClock();
    if(phase==='won'||phase==='lost')scheduleResultAdvance();
  }
  $('pauseRound').onclick=()=>{
    if(!['playing','handoff'].includes(phase)||pausedAt||document.querySelector('dialog[open]'))return;
    if(phase==='playing'){pausedAt=performance.now()||.001;updateStageClock();}
    markAssisted();roundPaused=true;
    $('paceStatus').textContent='Round paused · record tracking off';
    $('pauseDialog').showModal();
  };
  $('resumeRound').onclick=()=>$('pauseDialog').close();
  $('pauseDialog').addEventListener('close',resumeAfterDialog);
  $('endRound').onclick=()=>{
    const competition=!!(duel||circuit),piece=competition?matchdaySpecs[0]:custom,number=competition?0:id;
    resumeAfterDialog();$('pauseDialog').close();load(number,piece);
    if(competition)setMode('solo',true);
    $('message').textContent='Round ended. Start again when ready.';$('action').focus({preventScroll:true});
  };
  const workshop=CloudWorkshop.mount($('carveDialog'));
  const repair=CloudRepairUI.mount($('repairDialog'));
  const partner=CloudPartnerUI.mount($('partnerDialog'));
  const partnerNetwork=CloudPartnerNetwork.mount($('partnerNetworkDialog'),partner);
  let networkDirect=false,partnerDirect=false;
  function pauseForRepair(){
    stopDemo();clearTimeout(idleTimer);
    if(phase==='playing'){pausedAt=performance.now()||.001;updateStageClock();markAssisted();roundPaused=true;$('paceStatus').textContent='Round paused · record tracking off';}
  }
  function openPartnerNetwork(direct){
    networkDirect=direct;
    $('partnerNetworkPauseNotice').hidden=!(direct&&phase==='playing');
    if(direct)pauseForRepair();
    partnerNetwork.open();$('partnerNetworkDialog').showModal();$('partnerNetworkHost').focus();
  }
  $('heroNetworkRepair').onclick=()=>openPartnerNetwork(true);
  $('boothWelcomeStart').onclick=()=>{
    partnerDirect=true;pauseForRepair();partner.open();$('partnerDialog').showModal();$('partnerRole').focus();
  };
  $('boothWelcomeNetwork').onclick=()=>openPartnerNetwork(true);
  $('boothWelcomeSolo').onclick=()=>{
    pauseForRepair();repair.open({walkup:true});$('repairDialog').showModal();$('repairTitle').focus();
  };
  function showBoothWelcome(focus=true){
    $('boothActivities').hidden=true;$('boothWelcome').hidden=false;
    document.body.classList.add('booth-welcome-active');
    if(focus){window.scrollTo(0,0);$('boothWelcomeTitle').focus({preventScroll:true});}
  }
  $('boothWelcomeMore').onclick=()=>{
    $('boothWelcome').hidden=true;$('boothActivities').hidden=false;
    document.body.classList.remove('booth-welcome-active');
    $('boothWelcomeBack').hidden=false;resize();$('heroSolo').focus();
  };
  $('boothWelcomeBack').onclick=()=>{
    if(phase==='playing'||phase==='handoff'){
      $('message').textContent='Finish or end this round before returning to the booth welcome.';
      $('action').focus();return;
    }
    if(phase==='demo')stopDemo();showBoothWelcome();
  };
  $('partnerNetworkDialog').addEventListener('close',()=>{
    if(networkDirect){networkDirect=false;resumeAfterDialog();}
  });
  $('partnerDialog').addEventListener('close',()=>{
    if(partnerDirect){partnerDirect=false;resumeAfterDialog();}
  });
  $('partnerOpen').onclick=()=>{partnerDirect=false;partner.open();$('partnerDialog').showModal();};
  $('partnerNetworkOpen').onclick=()=>openPartnerNetwork(false);
  $('repairOpen').onclick=()=>{
    pauseForRepair();
    repair.open();$('repairDialog').showModal();
  };
  $('repairDialog').addEventListener('close',resumeAfterDialog);
  $('carveOpen').onclick=()=>{
    stopDemo();clearTimeout(idleTimer);
    if(phase==='playing'){pausedAt=performance.now();updateStageClock();markAssisted();roundPaused=true;$('paceStatus').textContent='Round paused · record tracking off';}
    workshop.open(model.front,model.side,id,custom?.name||G.pieceName(id),{base:CloudShare.encode(custom||id)});$('carveDialog').showModal();
  };
  $('carveAfter').onclick=()=>{if(phase==='won')$('carveOpen').click();};
  function guardShadowPage(event){
    if(phase==='playing'||phase==='handoff'){event.preventDefault();$('message').textContent='Finish or end this round before opening choreography.';return;}
    if(phase==='demo')stopDemo();
  }
  $('heroTogether').onclick=guardShadowPage;$('heroMotion').onclick=guardShadowPage;
  $('heroSolo').onclick=event=>{
    event.preventDefault();
    if(phase==='demo')stopDemo();
    if(phase==='ready'&&!circuit&&!duel){
      setMode('solo');start();$('scene').focus();return;
    }
    // Keep an ongoing round or competition intact.
    $('action').focus();
  };
  $('heroChallenge').onclick=()=>{
    $('carveOpen').click();
    if($('carveDialog').open)$('carveDesign').click();
  };
  function loadShadowChallenge(input){
    const challenge=CloudCarve.unpack(input),base=challenge&&CloudShare.decode(challenge.base);
    if(!base)return false;
    const seed=base.spec?base.spec.palette:base.id,masks=base.spec?G.customSilhouettes(base.spec):G.silhouettes(base.id);
    try{if(!CloudCarve.validTarget(CloudCarve.create(masks.front,masks.side,seed).initial,challenge.target))return false;}
    catch(_){return false;}
    if($('challenge').open)$('challenge').close();
    load(seed,base.spec||null);
    workshop.open(model.front,model.side,seed,custom?.name||G.pieceName(seed),{base:challenge.base,target:challenge.target});
    $('carveDialog').showModal();return true;
  }
  $('carveClose').onclick=()=>$('carveDialog').close();
  $('carveDialog').addEventListener('close',resumeAfterDialog);
  $('studioOpen').onclick=()=>{
    stopDemo();
    clearTimeout(idleTimer);if(phase==='playing'){pausedAt=performance.now();updateStageClock();markAssisted();roundPaused=true;$('paceStatus').textContent='Round paused · record tracking off';}
    if(!brush)setBrush('add');
    previewStudio();$('studio').showModal();
  };
  for(const field of ['cloudShift','spireShift','cloudStyle','cityStyle','glaze'])$(field).addEventListener('input',previewStudio);
  $('studioClose').onclick=()=>$('studio').close();
  $('studio').addEventListener('close',resumeAfterDialog);
  $('studioPlay').onclick=()=>{
    const spec=studioSpec();$('studio').close();load(0,spec);start();
  };
  $('galleryOpen').onclick=()=>{
    stopDemo();
    renderGallery();renderSession();$('sessionClear').textContent='Clear report';$('sessionStatus').textContent='';
    clearTimeout(idleTimer); if (phase==='playing'){pausedAt=performance.now();updateStageClock();markAssisted();roundPaused=true;$('paceStatus').textContent='Round paused · record tracking off';}
    $('clearGallery').textContent='Clear gallery';$('galleryStatus').textContent='';
    $('clearBoard').textContent='Clear booth times';$('boardStatus').textContent='';
    $('gallery').showModal();
  };
  $('clearGallery').onclick=()=>{
    if($('clearGallery').textContent==='Clear gallery'){
      $('clearGallery').textContent='Confirm clear';$('galleryStatus').textContent='Clear all saved pieces on this device?';return;
    }
    collected=[];customPieces=[];save();updateCount();renderGallery();
    collectionRenderKey='';$('collectionResult').hidden=true;$('circuitPrompt').hidden=true;
    if(phase==='won'&&!circuit)$('action').innerHTML='Next sculpture <span>→</span>';
    $('clearGallery').textContent='Clear gallery';$('galleryStatus').textContent='Gallery cleared.';
  };
  $('galleryClose').onclick=$('galleryBack').onclick=()=>$('gallery').close();
  $('galleryCreate').onclick=()=>{
    $('gallery').addEventListener('close',()=>$('studioOpen').click(),{once:true});$('gallery').close();
  };
  $('gallery').addEventListener('close',resumeAfterDialog);
  function openChallenge(share=false,shareCircuit=false){
    stopDemo();clearTimeout(idleTimer);
    if(phase==='playing'){pausedAt=performance.now();updateStageClock();markAssisted();roundPaused=true;$('paceStatus').textContent='Round paused · record tracking off';}
    $('sharePanel').hidden=!share;$('challengeEntry').hidden=share;$('qrPanel').hidden=true;$('challengeCode').value='';$('challengeStatus').textContent='';
    if(share){
      const code=shareCircuit?CloudCircuit.encode(circuit):CloudShare.encode(custom||id);
      let link=null;
      if(shareCircuit){
        const base=CloudShare.publicBase(location.href);
        if(base){base.hash='circuit='+code;link=base.href;}
      }else link=CloudShare.hostedLink(location.href,code);
      $('shareDescription').textContent=shareCircuit?(code.split('.').length===7?
        'Share the pinned poses and circuit time. Pin geometry can be checked; times and actual play remain unverified.':
        'Share this circuit time as a target. Shared times are unverified.'):
        'Share this sculpture’s code or hosted link. Custom codes include the piece name and drawing.';
      $('shareValue').value=link||code;
      $('shareNote').textContent=link?'Copy the link to share this challenge.':'This local version can share a code. A hosted HTTPS site can also provide a link and QR code.';
      if(link&&link.length<=500){
        try{
          CloudShare.drawQr($('shareQr'),link,qrcode);
          $('qrPanel').hidden=false;
        }catch(_){$('shareNote').textContent='Copy the link to share this puzzle.';}
      }else if(link)$('shareNote').textContent='This drawing needs a longer link. Copy the link to share it.';
    }
    $('challenge').showModal();
  }
  $('challengeOpen').onclick=()=>openChallenge(false);
  $('shareOpen').onclick=()=>openChallenge(true);
  $('challengeClose').onclick=()=>$('challenge').close();
  $('challenge').addEventListener('close',resumeAfterDialog);
  $('copyShare').onclick=async()=>{
    const field=$('shareValue');field.focus();field.select();
    try{await navigator.clipboard.writeText(field.value);$('challengeStatus').textContent='Copied.';}
    catch(_){$('challengeStatus').textContent='Selected. Press Ctrl+C or Cmd+C to copy.';}
  };
  $('loadChallenge').onclick=()=>{
    const input=$('challengeCode').value;
    if(CloudCarve.unpack(input)){
      if(!loadShadowChallenge(input))$('challengeStatus').textContent='That shadow challenge is invalid.';
      return;
    }
    const target=CloudCircuit.decode(input);
    if(target){$('challenge').close();prepareCircuit(target);return;}
    const decoded=CloudShare.decode(input);
    if(!decoded){$('challengeStatus').textContent='That code could not be read. Check it and try again.';return;}
    $('challenge').close();if(decoded.spec)load(decoded.spec.palette,decoded.spec);else load(decoded.id);
    $('message').textContent='Challenge loaded. Start the round when you are ready.';
  };
  $('sessionClear').onclick=()=>{
    if($('sessionClear').textContent==='Clear report'){
      $('sessionClear').textContent='Confirm clear report';$('sessionStatus').textContent='Remove solo and relay outcomes from this device?';return;
    }
    sessionRows=[];relayRows=[];saveSession();saveRelay();renderSession();$('sessionClear').textContent='Clear report';$('sessionStatus').textContent='Session report cleared.';
  };
  $('sessionExport').onclick=()=>{
    const url=URL.createObjectURL(new Blob([CloudSession.csv(sessionRows)],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='cloudform-session.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  $('relayExport').onclick=()=>{
    const url=URL.createObjectURL(new Blob([CloudSession.relayCsv(relayRows)],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='cloudform-relay-session.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  $('clearBoard').onclick=()=>{
    if($('clearBoard').textContent==='Clear booth times'){
      $('clearBoard').textContent='Confirm clear times';$('boardStatus').textContent='Remove all local timed standings and bests?';return;
    }
    board=[];records=[];circuitBests[1]=null;circuitBests[2]=null;
    try{localStorage.setItem('cloudform-board-v2','[]');localStorage.setItem('cloudform-records-v2','[]');
      localStorage.removeItem('cloudform-circuit-v1');localStorage.removeItem('cloudform-circuit-v2');}catch(_){}
    $('bestTime').textContent='—';if(phase!=='playing')showPace();
    $('clearBoard').textContent='Clear booth times';$('boardStatus').textContent='Booth times cleared.';
  };
  $('export').onclick=()=>{
    const entries=[...collected.map(i=>({i})),...customPieces.map(spec=>({spec}))];
    const slots=Math.max(9,entries.length);
    const canvas=document.createElement('canvas');canvas.width=900;canvas.height=85+Math.ceil(slots/3)*300+35;
    const c=canvas.getContext('2d');c.fillStyle='#f3efe5';c.fillRect(0,0,canvas.width,canvas.height);
    c.fillStyle='#263656';c.font='bold 25px Segoe UI, sans-serif';c.fillText('CLOUDFORM  /  BOOTH GALLERY',45,52);
    for(let i=0;i<slots;i++){
      const x=45+(i%3)*270,y=85+Math.floor(i/3)*300;
      c.fillStyle='#e4d9c5';c.fillRect(x,y,245,270);
      if(entries[i]){
        const art=document.createElement('canvas');art.width=220;art.height=130;
        const {spec,i:original}=entries[i];
        if(spec)pairArt(art,spec.palette,G.customSilhouettes(spec),spec.name);else pairArt(art,original);
        c.drawImage(art,x+12,y+55);
      } else {c.fillStyle='#675e51';c.font='18px Segoe UI, sans-serif';c.fillText('Empty slot '+(i+1),x+20,y+135);}
    }
    const a=document.createElement('a'); a.download='cloudform-gallery.png'; a.href=canvas.toDataURL('image/png'); a.click();
  };
  setInterval(()=>{
    if (phase!=='playing' || pausedAt) return;
    const left=Math.max(0,Math.ceil((deadline-performance.now())/1000));
    setRoundTime(practice?'∞':left+'s');
    if(!practice&&left>0&&left<=10){
      const threshold=left<=5?5:10;
      if(!clockWarning||threshold<clockWarning){
        clockWarning=threshold;$('clockAnnounce').textContent=threshold+' seconds or less remaining.';
      }
    }
    if(circuit){
      $('paceStatus').textContent=CloudRecords.seconds(elapsed())+' · Circuit round '+(circuit.splits.length+1)+' of 3'+
        (circuit.assisted?' · Assisted':'');
    }else if(boothRun&&!assisted){
      $('paceStatus').textContent=boothRun.label+' · shared sprint · '+CloudRecords.seconds(elapsed());
    }else if(!practice&&!relay&&!duel&&!assisted){
      const best=bestRecord();
      const split=firstSplit&&best?CloudRecords.splitComparison(firstSplit,best):'';
      $('paceStatus').textContent=CloudRecords.seconds(elapsed())+
        (firstSplit?' · Cloud split '+CloudRecords.seconds(firstSplit):' · First view')+
        (split?' · '+split:best?' · Best '+CloudRecords.seconds(best.ms):'');
    }
    if (!practice && left===0) {
      closeBoothRun();
      if(duel){endDuelTurn('timeout');return;}
      if(circuit)circuit=CloudCircuit.fail(circuit);
      recordRound('timeout');
      phase='lost';$('clockAnnounce').textContent='';updateStageClock(); animation=null; $('assist').disabled=true;
      $('action').removeAttribute('aria-disabled');delete $('action').dataset.pinState;delete $('action').dataset.pinLabel;
      roundTools(false);
      outlineOn=false;$('outline').disabled=true;$('outline').setAttribute('aria-pressed','false');
      publishDisplay();
      $('action').innerHTML='Retry sculpture <span>↻</span>';
      $('message').textContent='Time is up. Try again or use practice mode.';
      if(circuit)renderCircuit();else scheduleResultAdvance();
    }
  },100);
  function drawReplay(){
    if(!turnReplay||!model)return;
    const state=CloudReplay.sample(turnReplay,replayPosition),canvas=$('replayScene'),c=canvas.getContext('2d');
    const w=canvas.width,h=canvas.height,physical=G.normalize(state.angle+offset()),p=palettes[id];
    c.clearRect(0,0,w,h);
    const bg=c.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#263c64');bg.addColorStop(1,'#111b32');
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    c.strokeStyle='#9cc5ff25';c.lineWidth=1;
    for(let x=20;x<w;x+=24){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();}
    for(let y=18;y<h;y+=24){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}
    c.fillStyle='#101b32';c.beginPath();c.ellipse(w/2,h*.85,w*.31,h*.065,0,0,Math.PI*2);c.fill();
    c.strokeStyle='#9cc5ff80';c.stroke();
    if(sculptureRenderer){
      const rendered=sculptureRenderer.draw(physical+24,p,w,h,Math.min(w/80,h/46)*.82,.24);
      if(rendered)c.drawImage(rendered,0,0);
    }
    const shadowKey=Math.round(physical/3)*3%360;
    if(shadowKey!==replayShadowKey){
      maskArt($('replayShadow'),G.project(model.surface,shadowKey),['#263656','#263656','#263656']);
      replayShadowKey=shadowKey;
    }
    $('replaySeek').value=String(Math.round(1000*replayPosition/turnReplay.duration));
    $('replaySeek').setAttribute('aria-valuetext',(replayPosition/1000).toFixed(1)+' of '+(turnReplay.duration/1000).toFixed(1)+' seconds');
    const status=state.pinned+' of 2 views pinned';
    if($('replayStatus').textContent!==status)$('replayStatus').textContent=status;
  }
  function stopReplay(){
    replayPlaying=false;cancelAnimationFrame(replayFrame);replayFrame=0;$('replayToggle').textContent='Play replay';
  }
  function replayTick(t){
    if(!replayPlaying||!turnReplay||!$('replayDialog').open)return;
    replayPosition=Math.min(turnReplay.duration,Math.max(0,t-replayStart));
    if(t-replayLastDraw>=100||replayPosition>=turnReplay.duration){drawReplay();replayLastDraw=t;}
    if(replayPosition>=turnReplay.duration){stopReplay();return;}
    replayFrame=requestAnimationFrame(replayTick);
  }
  function playReplay(){
    if(!turnReplay)return;
    if(replayPosition>=turnReplay.duration)replayPosition=0;
    replayPlaying=true;replayStart=performance.now()-replayPosition;replayLastDraw=-Infinity;
    $('replayToggle').textContent='Pause replay';replayFrame=requestAnimationFrame(replayTick);
  }
  $('replayOpen').onclick=()=>{
    if(phase!=='won'||!turnReplay)return;
    clearTimeout(idleTimer);animation=null;replayPosition=0;replayShadowKey=null;stopReplay();
    $('replayDialog').showModal();drawReplay();
    if(!reduced)playReplay();
  };
  $('replayToggle').onclick=()=>replayPlaying?stopReplay():playReplay();
  $('replayRestart').onclick=()=>{replayPosition=0;replayStart=performance.now();drawReplay();};
  $('replaySeek').oninput=e=>{
    if(!turnReplay)return;
    replayPosition=Number(e.target.value)/1000*turnReplay.duration;
    replayStart=performance.now()-replayPosition;drawReplay();
  };
  $('replayClose').onclick=()=>$('replayDialog').close();
  $('replayDialog').addEventListener('close',()=>{stopReplay();dirty=true;scheduleResultAdvance();});
  function continueKiosk(){
    CloudKiosk.touch(kiosk,performance.now());
    if($('idleDialog').open)$('idleDialog').close();
  }
  function resetKiosk(){
    if($('idleDialog').open)$('idleDialog').close();
    for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
    for(const details of document.querySelectorAll('details[open]'))details.open=false;
    load(0,matchdaySpecs[0]);setMode('solo',true);
    $('message').textContent='Booth reset. Start a round to find the cloud and trophy.';
    CloudKiosk.touch(kiosk,performance.now());$('action').focus({preventScroll:true});
  }
  $('kioskEnabled').onchange=()=>{
    CloudKiosk.enable(kiosk,$('kioskEnabled').checked,performance.now());
    let saved=true;try{localStorage.setItem('cloudform-kiosk-v1',kiosk.enabled?'on':'off');}catch(_){saved=false;}
    $('kioskSettingStatus').textContent=(kiosk.enabled?'Inactivity reset enabled.':'Inactivity reset disabled.')+
      (saved?'':' This setting lasts for this session.');
  };
  $('idleContinue').onclick=continueKiosk;$('idleReset').onclick=resetKiosk;
  $('idleDialog').addEventListener('cancel',e=>{e.preventDefault();continueKiosk();});
  for(const event of ['pointerdown','keydown','input'])document.addEventListener(event,markKioskActivity,true);
  document.addEventListener('pointermove',()=>{
    const now=performance.now();if(now-lastKioskMove>1000){lastKioskMove=now;markKioskActivity();}
  },{passive:true,capture:true});
  document.addEventListener('visibilitychange',()=>{
    if(duel&&phase==='playing'&&document.hidden)markAssisted();
    if($('idleDialog').open)continueKiosk();
    CloudKiosk.touch(kiosk,performance.now());
  });
  setInterval(()=>{
    if(!kiosk.enabled||document.hidden)return;
    const now=performance.now();
    const changed=phase!=='ready'||!isMatchday(custom)||matchdayIndex(custom)!==0||practice||relay||spotter||
      !!document.querySelector('dialog[open],details[open]');
    if(!changed){CloudKiosk.touch(kiosk,now);return;}
    const state=CloudKiosk.status(kiosk,now);
    if(state.phase==='warning'){
      $('idleSeconds').textContent=String(Math.ceil(state.remaining/1000));
      if(!$('idleDialog').open)$('idleDialog').showModal();
    }else if(state.phase==='reset')resetKiosk();
  },500);
  let previousFrame=0,previousDraw=false;const frameIntervals=[];
  function frame(t) {
    if(gpuRenderer&&!['webgl','canvas'].includes(renderPreference)&&previousDraw&&previousFrame&&document.visibilityState==='visible'){
      frameIntervals.push(t-previousFrame);if(frameIntervals.length>12)frameIntervals.shift();
      if(CloudMesh.shouldFallback(frameIntervals))useCanvasRenderer('slow-frames');
    }else if(document.visibilityState!=='visible')frameIntervals.length=0;
    previousFrame=t;previousDraw=false;
    pollPad(t);
    if (animation) {
      const v=Math.min(1,(t-animation.start)/animation.duration);
      const ease=v*v*(3-2*v); setAngle(animation.from+animation.delta*ease);
      if(v>=1) {
        if(animation.demoStep===1){
          animation={from:views()[0],delta:0,start:t,duration:1100,demoStep:2};
        }else if(animation.demoStep===2){
          const pair=views();$('demoLabel').textContent='02 / '+G.secondViewName(custom);
          animation={from:pair[0],delta:shortDelta(pair[0],pair[1]),start:t,duration:reduced?1:1700,demoStep:3};
        }else if(animation.demoStep===3){
          animation={from:views()[1],delta:0,start:t,duration:1100,demoStep:4};
        }else if(animation.demoStep===4){stopDemo();}
        else if(animation.reveal) {
          const pair=views();
          animation={from:pair[0],delta:shortDelta(pair[0],pair[1]),start:t,duration:reduced?1:1400,reveal:false};
        }
        else animation=null;
      }
    }
    if (dirty && t-lastDraw>30) { draw(); dirty=false; lastDraw=t; previousDraw=true; }
    requestAnimationFrame(frame);
  }
  window.addEventListener('resize',resize);
  setInterval(()=>{if(phase==='playing'||phase==='handoff')publishDisplay();},10000);
  window.addEventListener('pagehide',()=>{
    try{localStorage.setItem('cloudform-display-v2',JSON.stringify({phase:'offline',last:displayLast,updated:Date.now()}));}catch(_){}
  });
  window.addEventListener('pageshow',()=>{if(model)publishDisplay();});
  load(0,new URLSearchParams(location.search).get('collection')==='originals'?null:matchdaySpecs[0]);
  function readSharedLink(){
    const params=new URLSearchParams(location.hash.slice(1)),shadowCode=params.get('shadow');
    if(shadowCode!==null){if(!loadShadowChallenge(shadowCode))$('message').textContent='This shadow challenge link could not be read.';return;}
    const circuitCode=params.get('circuit');
    if(circuitCode!==null){
      const target=CloudCircuit.decode(circuitCode);
      if(target)prepareCircuit(target);else $('message').textContent='This circuit challenge link could not be read.';
      return;
    }
    const shared=params.get('challenge');
    if(shared){const decoded=CloudShare.decode(shared);if(decoded){if(decoded.spec)load(decoded.spec.palette,decoded.spec);else load(decoded.id);
      $('message').textContent='Shared challenge loaded. Start the round when you are ready.';}
      else $('message').textContent='This challenge link could not be read.';}
  }
  readSharedLink();window.addEventListener('hashchange',readSharedLink);
  let boothWelcomeUntouched=true;
  for(const event of ['pointerdown','keydown','click','input','wheel'])
    document.addEventListener(event,()=>{boothWelcomeUntouched=false;},{capture:true,once:true,passive:true});
  const entryParams=new URLSearchParams(location.search);
  if(entryParams.get('booth')==='1'&&!location.hash&&!entryParams.has('challenge'))showBoothWelcome(false);
  if(location.protocol==='http:'&&CloudBoothClient.localHost(location.hostname)){
    CloudBoothClient.request('status').then(status=>{
      const enabled=status.enabled===true&&status.version===1;$('sharedBooth').hidden=!enabled;
      if(enabled){
        configureBoothInvite(status.lanUrls);partnerNetwork.configure(status.lanUrls);
        $('boothWelcomeNetwork').hidden=false;
        $('partnerNetworkOpen').hidden=false;$('partnerNetworkHint').hidden=false;$('heroNetworkRepair').hidden=false;
        if(boothWelcomeUntouched&&phase==='ready'&&!document.querySelector('dialog[open]')&&
          !location.hash&&!new URLSearchParams(location.search).has('challenge'))showBoothWelcome(false);
      }
    }).catch(()=>{});
  }
  resize(); requestAnimationFrame(frame);document.documentElement.dataset.cloudformReady='true';
})();
