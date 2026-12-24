(function(){
  'use strict';
  const S=window.CloudSpectator,C=window.CloudCrossSection,panel=document.getElementById('spectatorCall');
  const host=document.getElementById('spectatorCallStudy'),status=document.getElementById('spectatorCallStatus');
  let current='',expiry=0;
  function read(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch(_){return null;}}
  function render(){
    const request=S.request(read(S.requestKey)),answer=S.answer(read(S.answerKey),request);
    document.body.classList.toggle('spectator-active',!!request);
    if(!request){panel.hidden=true;host.replaceChildren();current='';clearTimeout(expiry);return;}
    panel.hidden=false;
    if(answer){
      status.textContent='Model '+(answer.choice?'B':'A')+' was selected. The team has your choice.';
      host.replaceChildren();current=request.id;clearTimeout(expiry);expiry=setTimeout(render,Math.max(1,request.at+S.ttl-Date.now()+1));return;
    }
    if(current===request.id)return;
    current=request.id;clearTimeout(expiry);expiry=setTimeout(render,Math.max(1,request.at+S.ttl-Date.now()+1));
    status.textContent='Choose once to send your prediction to the team.';
    const study=C.spotlight(request.front,request.side,{audience:true,async onChoice(choice){
      function commit(){
        const active=S.request(read(S.requestKey));
        if(!active||active.id!==request.id||S.answer(read(S.answerKey),active))return false;
        try{
          localStorage.setItem(S.answerKey,JSON.stringify({id:active.id,choice}));
          status.textContent='Model '+(choice?'B':'A')+' sent to the team.';return true;
        }catch(_){return false;}
      }
      try{return navigator.locks?await navigator.locks.request(S.answerKey,commit):commit();}
      catch(_){return false;}
    }});
    host.replaceChildren(...(study?[study]:[]));if(study)study.open=true;
  }
  window.addEventListener('storage',e=>{if(e.key===null||e.key===S.requestKey||e.key===S.answerKey)render();});
  render();
})();
