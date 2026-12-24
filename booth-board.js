(function(){
  'use strict';
  const $=id=>document.getElementById(id),ns='http://www.w3.org/2000/svg';
  let active=[],pending=null,signature='',selected='',timer=0,lastState=null;
  let requestedRun=new URLSearchParams(location.search).get('run')||'';
  const votes=new Map();let sending=false;
  let preview=null,wallMarkup='',wallSignature='';
  function renderWall(raw){
    const values=CloudBoothWall.counts(raw),key=values.join(',');
    $('cloudWall').hidden=false;$('wallLink').hidden=false;
    if(key===wallSignature)return;wallSignature=key;
    wallMarkup=CloudBoothWall.render(values);$('wallArt').innerHTML=wallMarkup;
    const filled=values.filter(Boolean).length;
    $('wallProgress').textContent=filled+' of 9 designs placed'+(filled===9?' · Wall complete':'');
  }
  $('saveWall').onclick=()=>{
    if(!wallMarkup)return;
    const url=URL.createObjectURL(new Blob([wallMarkup],{type:'image/svg+xml'}));
    const link=document.createElement('a');link.href=url;link.download='Cloudform-cloud-wall.svg';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  function previewDraft(){
    const cloud=document.querySelector('input[name="cloudStyle"]:checked'),city=document.querySelector('input[name="cityStyle"]:checked');
    if(preview&&cloud&&city){$('previewTitle').textContent='Your sculpture preview';preview.update(Number(cloud.value),Number(city.value));}
  }
  function newToken(){return [...crypto.getRandomValues(new Uint8Array(16))].map(n=>n.toString(16).padStart(2,'0')).join('');}
  function savedVote(id){
    if(votes.has(id))return votes.get(id);
    try{const v=JSON.parse(sessionStorage.getItem('cloudform-vote-'+id));if(v){votes.set(id,v);return v;}}catch(_){}
    return null;
  }
  function remember(id,v){
    votes.set(id,v);try{sessionStorage.setItem('cloudform-vote-'+id,JSON.stringify(v));}catch(_){}
  }
  function ballotText(run){
    if(!run)return '';
    if(run.picked)return 'A single design has been sent for this run.';
    const b=run.ballot;if(!b||!b.votes)return 'No crowd votes yet.';
    return b.votes+' '+(b.votes===1?'vote':'votes')+' · leading Cloud '+(b.leader.cloudStyle+1)+' / '+
      CloudAudiencePick.motifs[b.leader.cityStyle-3]+(b.tied?' · tie resolved by draw':'');
  }
  function updateBallot(run){
    const text=ballotText(run);if($('ballotStatus').textContent!==text)$('ballotStatus').textContent=text;
    $('sendVote').disabled=sending||!run||run.picked;
    $('sendDesign').disabled=sending||!run||run.picked||!!run.ballot?.votes;
  }
  function restoreVote(){
    const run=current(),vote=run&&savedVote(run.id);
    if(vote&&vote.recorded){document.querySelector('input[name="cloudStyle"][value="'+vote.cloudStyle+'"]').checked=true;
      document.querySelector('input[name="cityStyle"][value="'+vote.cityStyle+'"]').checked=true;}
  }
  function choice(container,name,value,label,mask){
    const wrap=document.createElement('label');wrap.className='choice';
    const input=document.createElement('input');input.type='radio';input.name=name;input.value=String(value);
    input.checked=value===(name==='cloudStyle'?0:3);
    const span=document.createElement('span'),svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 49 49');svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',CloudFoldCard.maskPath(mask));path.setAttribute('fill','#192e54');path.setAttribute('fill-rule','evenodd');
    svg.append(path);span.append(svg,document.createTextNode(label));wrap.append(input,span);container.append(wrap);
  }
  for(let i=0;i<3;i++){
    const cloud=Cloudform.customSilhouettes({cloudStyle:i,cityStyle:3});
    const city=Cloudform.customSilhouettes({cloudStyle:0,cityStyle:i+3});
    choice($('cloudChoices'),'cloudStyle',i,'Cloud '+(i+1),cloud.front);
    choice($('cityChoices'),'cityStyle',i+3,CloudAudiencePick.motifs[i],city.side);
  }
  preview=CloudBoothPreview.mount($('ballotPreview'));previewDraft();
  $('designForm').addEventListener('change',previewDraft);
  function current(){return active.find(r=>r.id===$('runSelect').value);}
  function showProgress(){
    const run=current(),text=!run?'':run.stage==='second'?'First view pinned · finishing the second view.':'Turning toward the first view.';
    if($('runProgress').textContent!==text)$('runProgress').textContent=text;
  }
  function updateForm(){
    const run=current();$('designForm').hidden=!run;
    showProgress();
    updateBallot(run);restoreVote();previewDraft();
    $('designStatus').textContent=!run?'Start a shared sprint on a player device to enable choices.':
      run.picked?'A design has been sent for this run.':'Choose the two shapes, then send them to the player.';
  }
  function renderStandings(state){
    const standings=$('witnessOnly').checked?state.witnessedStandings:state.standings;
    const rows=standings.map(r=>{
      const li=document.createElement('li'),time=document.createElement('b');
      li.append(document.createTextNode(r.label));
      if(r.witnessed){const badge=document.createElement('span');badge.className='witness-badge';badge.textContent='Witnessed';li.append(badge);}
      time.textContent=(r.ms/1000).toFixed(1)+'s';li.append(time);return li;
    });
    $('standings').replaceChildren(...rows);$('emptyStandings').hidden=rows.length>0;
    $('emptyStandings').textContent=$('witnessOnly').checked?'No host-witnessed runs yet.':'No completed sprints yet.';
    const choices=(state.crowdHistory||[]).map(r=>{
      const li=document.createElement('li');li.textContent=r.label+' · Cloud '+(r.pick.cloudStyle+1)+' / '+
        CloudAudiencePick.motifs[r.pick.cityStyle-3]+' · '+r.votes+' votes'+(r.tied?' · tie':'');return li;
    });
    $('crowdHistory').replaceChildren(...choices);$('emptyCrowd').hidden=choices.length>0;
  }
  function render(state){
    lastState=state;
    renderWall(state.wall);
    active=state.active;
    const next=JSON.stringify(active.map(r=>[r.id,r.label,r.picked]));
    if(next!==signature){
      selected=$('runSelect').value||selected;signature=next;
      const options=active.map(r=>{const o=document.createElement('option');o.value=r.id;o.textContent=r.label+(r.picked?' · design sent':'');return o;});
      if(requestedRun&&!active.some(r=>r.id===requestedRun)){
        const o=document.createElement('option');o.value='';o.textContent='Invited run ended or unavailable';options.unshift(o);
      }
      if(!options.length){const o=document.createElement('option');o.textContent='No active runs';options.push(o);}
      $('runSelect').replaceChildren(...options);$('runSelect').disabled=!active.length;
      if(requestedRun&&active.some(r=>r.id===requestedRun))$('runSelect').value=requestedRun;
      else if(requestedRun)$('runSelect').value='';
      else if(active.some(r=>r.id===selected))$('runSelect').value=selected;
      updateForm();
    }
    showProgress();
    updateBallot(current());
    if(!current()&&state.crowdHistory?.length){
      const pick=state.crowdHistory[0].pick;$('previewTitle').textContent='Latest crowd choice';preview.update(pick.cloudStyle,pick.cityStyle);
    }
    renderStandings(state);
    $('connection').textContent=active.length+' live '+(active.length===1?'run':'runs')+' · connected to local booth';
  }
  async function refresh(force=false){
    if(document.hidden)return;
    if(pending){if(!force)return pending;await pending;}
    pending=(async()=>{
      try{render(await CloudBoothClient.request('state'));}
      catch(_){$('connection').textContent='Shared booth is unavailable. Start the server with --booth on your local network.';
        $('cloudWall').hidden=true;$('wallLink').hidden=true;
        $('designForm').hidden=true;$('runSelect').disabled=true;active=[];signature='';showProgress();}
    })().finally(()=>{pending=null;});
    return pending;
  }
  $('runSelect').onchange=()=>{requestedRun='';updateForm();};
  $('witnessOnly').onchange=()=>{if(lastState)renderStandings(lastState);};
  $('designForm').onsubmit=async e=>{
    e.preventDefault();const run=current();if(!run||run.picked||sending)return;
    const vote=e.submitter?.id==='sendVote',data=new FormData(e.currentTarget);
    if(!vote&&run.ballot?.votes)return;
    sending=true;updateBallot(run);
    try{
      const choice={id:run.id,cloudStyle:Number(data.get('cloudStyle')),cityStyle:Number(data.get('cityStyle'))};
      if(vote){
        const previous=savedVote(run.id);choice.token=previous?.token||newToken();
        if(!previous)remember(run.id,{token:choice.token});
        const result=await CloudBoothClient.request('vote',{data:choice});
        remember(run.id,{token:result.token,recorded:true,cloudStyle:choice.cloudStyle,cityStyle:choice.cityStyle});run.ballot=result.ballot;
        updateBallot(run);$('designStatus').textContent='Vote recorded. You can change it until the run ends.';
      }else{
        await CloudBoothClient.request('pick',{data:choice});run.picked=true;updateForm();
      }
      await refresh(true);
    }catch(_){
      await refresh(true);
      updateBallot(current());
      $('designStatus').textContent=active.some(r=>r.id===run.id&&r.picked)
        ?'A design reached this run. The player can accept it after finishing.'
        :'Could not send. Check the run and try again.';
    }finally{sending=false;updateBallot(current());}
  };
  function resume(){clearInterval(timer);if(!document.hidden){refresh();timer=setInterval(refresh,3000);}}
  document.addEventListener('visibilitychange',resume);resume();
})();
