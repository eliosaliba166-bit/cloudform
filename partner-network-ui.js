(function(root){
  'use strict';
  function mount(dialog,proof){
    const $=id=>dialog.querySelector('#'+id),client=root.CloudBoothClient,R=root.CloudRepair;
    const example=proof.ruleExample();$('partnerNetworkRole').after(example);
    let session=null,view=null,selected=null,focus=0,timer=0,busy=false,failures=0,urls=[],generation=0,recovering=false,lastStudyKey='';
    const status=s=>{$('partnerNetworkStatus').textContent=s;};
    function stop(){clearInterval(timer);timer=0;}
    function grid(v){
      const host=document.createElement('div');host.className='partner-grid';
      for(let y=0;y<R.N;y++){
        const row=document.createElement('button');row.type='button';row.className='repair-row';
        row.dataset.selected=String(selected===y);row.setAttribute('aria-pressed',String(selected===y));
        row.dataset.repairGap=String(v.gaps?.includes(y+1));
        row.setAttribute('aria-label','Row '+(y+1)+', '+R.count(v.mask,y,R.N)+' ink squares'+
          (v.gaps?.includes(y+1)?', marked gap':''));
        row.setAttribute('aria-describedby','partnerNetworkKeyHint');
        row.tabIndex=focus===y?0:-1;
        const number=document.createElement('span');number.className='repair-row-number';number.textContent=y+1;
        number.setAttribute('aria-hidden','true');row.appendChild(number);
        for(let x=0;x<R.N;x++){
          const p=document.createElement('span');p.className='repair-pixel';p.dataset.ink=String(!!v.mask[y*R.N+x]);
          p.setAttribute('aria-hidden','true');row.appendChild(p);
        }
        row.onfocus=()=>{focus=y;for(const [i,b] of [...host.children].entries())b.tabIndex=i===y?0:-1;};
        row.onkeydown=e=>{
          const d={ArrowUp:-1,ArrowDown:1}[e.key];if(d===undefined)return;e.preventDefault();
          if(y+d>=0&&y+d<R.N)host.children[y+d].focus();
        };
        row.onclick=()=>{
          if(busy){status('Updating the pair. Try again when the update finishes.');return;}
          if(!view?.joined)return;
          focus=y;let message='';
          if(selected===y){selected=null;message='Selection cleared.';}
          else if(selected===null){
            if(!R.count(v.mask,y,R.N)){status('Choose a row with ink first.');return;}
            selected=y;message='Row '+(y+1)+' selected. Choose a destination.';
          }else{act('move',{from:selected,to:y});return;}
          render();status(message);$('partnerNetworkContent').querySelectorAll('button.repair-row')[y]?.focus();
        };
        host.appendChild(row);
      }
      return host;
    }
    function render(preserveGrid=false){
      if(!view)return;
      const v=view,host=$('partnerNetworkContent');
      const keep=preserveGrid&&!v.solved&&!!host.querySelector('.partner-grid');
      if(!keep)host.replaceChildren();
      dialog.dataset.turn=v.solved?'solved':'play';
      $('partnerNetworkPlay').dataset.revision=String(v.revision);
      $('partnerNetworkProgress').textContent='Pair '+(v.stage+1)+' of '+R.total;
      $('partnerNetworkGoal').textContent=(v.solved?v.firstTry:v.eligible)?'First try · '+v.par+' moves':'Practice solve';
      $('partnerNetworkRoom').textContent='Room '+v.code;
      const loopback=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
      const address=urls[0]||(!loopback?location.origin+'/':null);
      $('partnerNetworkAddress').textContent=v.role!==0?'Connected to the host’s room.':address?
        'Open '+address+' on the second screen and enter the room code.':
        'No LAN address was reported. Use a second local tab, or start the booth server on a private network.';
      $('partnerNetworkRole').textContent=v.solved?'Both shadows match':(v.role?'Side':'Front')+' player · private view';
      example.hidden=!!v.solved;if(example.hidden)example.open=false;
      $('partnerNetworkCheck').hidden=v.solved||!v.joined;$('partnerNetworkCheck').disabled=!v.joined;
      $('partnerNetworkUndo').hidden=v.solved||!v.canUndo;$('partnerNetworkUndo').disabled=!v.canUndo;
      $('partnerNetworkReset').hidden=v.solved||v.role!==0||!v.joined;$('partnerNetworkReset').disabled=v.solved||!v.joined;
      $('partnerNetworkNext').hidden=!v.solved||v.role!==0;
      $('partnerNetworkTeam').hidden=!v.solved;
      const finaleHost=$('partnerNetworkFinale');finaleHost.replaceChildren();finaleHost.hidden=true;
      $('partnerNetworkCard').hidden=!root.CloudPartnerCard.valid(v.lastProofs);
      $('partnerNetworkCard').textContent=v.solved&&v.stage===R.total-1?'Download team card':'Download last team card';
      const last=$('partnerNetworkLastStudy'),hasLast=root.CloudPartnerCard.valid(v.lastProofs);
      last.hidden=!hasLast||(v.solved&&v.stage===R.total-1);
      if(hasLast&&!last.hidden){
        const masks=v.lastProofs[R.total-1].masks,key=JSON.stringify(masks);
        if(key!==lastStudyKey){
          const study=root.CloudCrossSection.spotlight(...masks,{finale:true,previous:true,returnTo:$('partnerNetworkRole')});
          last.replaceChildren(...(study?[study]:[]));lastStudyKey=key;
        }
      }else{last.replaceChildren();lastStudyKey='';}
      if(v.solved){
        const masks=v.masks.map(m=>Uint8Array.from(m)),finale=v.stage===R.total-1;
        const summary=document.createElement('p');summary.textContent=v.firstTry?
          'First-try solve · '+v.moves+' moves.':
          'Practice solve · '+v.totalMoves+' moves tried · '+v.undos+' undos · '+v.failedChecks+' failed checks · '+v.resets+' resets.';
        host.appendChild(summary);
        $('partnerNetworkTeam').textContent='Team run · '+v.firstTryCount+' of '+v.completedPairs+' first tries'+
          (v.stage===R.total-1&&v.firstTryCount===R.total?' · Perfect run':'');
        $('partnerNetworkNext').textContent=v.stage===R.total-1?'Play a rematch →':'Next pair →';
        const spotlight=finale?root.CloudCrossSection.spotlight(...masks,{finale:true,returnTo:$('partnerNetworkRole')}):null;
        if(spotlight){finaleHost.appendChild(spotlight);finaleHost.hidden=false;}
        host.appendChild(proof.sculpture(masks));
        host.appendChild(proof.exactViews(masks));
        const cross=root.CloudCrossSection.mount(...masks);if(cross)host.appendChild(cross);
      }else if(!keep){
        const p=document.createElement('p');p.className='partner-network-gap-cue';
        p.textContent='Your gaps: '+v.gaps.join(' + ')+'. '+(selected!==null?
          'Row '+(selected+1)+' selected. Choose the gap only you have.':
          'Say your two gaps. Keep the shared gap empty and fill your other gap.');
        const keys=document.createElement('p');keys.id='partnerNetworkKeyHint';keys.className='partner-key-hint';
        keys.textContent='Up and Down move between rows. Enter or Space selects a row.';
        host.append(p,keys,grid({...v,mask:Uint8Array.from(v.mask)}));
      }
      if(!v.joined)status('Waiting for the second player.');
      else if(v.solved)status(v.role?'Solved. The host can start the next pair.':'Solved. Turn the sculpture or start the next pair.');
      else if(v.checked)status('Not yet. This is now a practice solve. Talk through the gaps.');
      else if(v.resets)status('Pair reset. This round is a practice solve.');
      else status('Each teammate has one square to place. Talk before you check.');
    }
    function apply(next){
      if(view&&next.revision<view.revision)return;
      if(view&&next.revision===view.revision)return;
      const wasSolved=!!view?.solved,active=document.activeElement;
      const actionFocused=[$('partnerNetworkUndo'),$('partnerNetworkReset'),$('partnerNetworkNext')].includes(active);
      const previousFocus=focus,previousStage=view?.stage;
      const rows=[...$('partnerNetworkContent').querySelectorAll('button.repair-row')];
      const focused=rows.indexOf(document.activeElement);
      const sameMask=!!view?.mask&&!!next.mask&&view.stage===next.stage&&
        view.mask.every((v,i)=>v===next.mask[i]);
      view=next;if(!sameMask)selected=null;
      focus=focused>=0?focused:actionFocused&&previousStage===next.stage?previousFocus:0;
      const keepGrid=sameMask&&!next.solved;render(keepGrid);
      if(focused>=0&&!next.solved&&!keepGrid){
        $('partnerNetworkContent').querySelectorAll('button.repair-row')[focused]?.focus({preventScroll:true});
        if(selected!==null)status('Row '+(selected+1)+' selected. Choose a destination.');
      }
      if(next.solved&&!wasSolved){$('partnerNetworkRole').focus({preventScroll:true});dialog.scrollTop=0;}
      else if(actionFocused&&(active.hidden||active.disabled)){
        const target=$('partnerNetworkContent').querySelectorAll('button.repair-row')[focus];
        (target||$('partnerNetworkRole')).focus();
      }
    }
    async function refresh(){
      if(!session||busy)return;
      const current=session;
      try{
        const result=await client.request('partner-view',{data:{code:current.code},secret:current.secret});
        // A poll started before an action can arrive while that action is pending.
        // Let the action response own the view until it finishes.
        if(session!==current||busy)return;failures=0;apply(result.view);
        if(recovering){
          recovering=false;if(!view.solved)status('Connection restored. Select rows again.');
        }
      }catch(error){
        if(session!==current||busy)return;
        if(error.status===403||error.status===404){
          stop();status('The room ended or access expired. Leave to start again.');return;
        }
        if(++failures>=3){stop();status('Connection lost or room expired. Retry or leave the room.');$('partnerNetworkRetry').hidden=false;}
      }
    }
    async function act(action,data={}){
      if(!session||busy)return;const current=session;busy=true;
      $('partnerNetworkContent').setAttribute('aria-busy','true');
      status('Updating the pair…');
      try{
        const result=await client.request('partner-'+action,{data:{code:current.code,revision:view.revision,...data},secret:current.secret});
        if(session!==current)return;failures=0;apply(result.view);
        if(action==='move'&&!view.solved){
          focus=data.to;$('partnerNetworkContent').querySelectorAll('button.repair-row')[focus]?.focus();
          status('Square moved.');
        }
        if(action==='undo'&&!view.solved)status('Move undone.');
      }catch(_){
        if(session===current){
          const rows=[...$('partnerNetworkContent').querySelectorAll('button.repair-row')];
          const activeRow=rows.indexOf(document.activeElement);
          selected=null;recovering=true;if(activeRow>=0)focus=activeRow;
          render();
          if(activeRow>=0)$('partnerNetworkContent').querySelectorAll('button.repair-row')[activeRow]?.focus();
          status('The pair changed or the connection failed. Refreshing.');
        }
      }finally{
        busy=false;$('partnerNetworkContent').setAttribute('aria-busy','false');
        if(session===current)refresh();
      }
    }
    async function connect(action,data){
      if(busy)return;busy=true;const ticket=generation;status('Connecting…');
      try{
        const result=await client.request('partner-'+action,{data});
        if(ticket!==generation){
          client.request('partner-leave',{data:{code:result.view.code},secret:result.secret}).catch(()=>{});return;
        }
        session={code:result.view.code,secret:result.secret};view=null;failures=0;
        $('partnerNetworkSetup').hidden=true;$('partnerNetworkPlay').hidden=false;$('partnerNetworkRetry').hidden=true;
        apply(result.view);$('partnerNetworkRole').focus({preventScroll:true});dialog.scrollTop=0;
        timer=setInterval(refresh,2500);
      }catch(_){if(ticket===generation)status('Could not connect. Check the code and private booth server.');}
      finally{busy=false;}
    }
    function leave(){
      generation++;stop();const old=session;session=null;view=null;selected=null;failures=0;recovering=false;
      $('partnerNetworkLastStudy').replaceChildren();lastStudyKey='';
      if(old)client.request('partner-leave',{data:{code:old.code},secret:old.secret}).catch(()=>{});
      $('partnerNetworkSetup').hidden=false;$('partnerNetworkPlay').hidden=true;$('partnerNetworkRetry').hidden=true;
      $('partnerNetworkCode').value='';status('');
    }
    $('partnerNetworkHost').onclick=()=>connect('create',{});
    $('partnerNetworkJoinForm').onsubmit=e=>{
      e.preventDefault();const code=$('partnerNetworkCode').value.trim().toUpperCase();
      if(/^[A-F0-9]{8}$/.test(code))connect('join',{code});
    };
    $('partnerNetworkCheck').onclick=()=>act('check');
    $('partnerNetworkUndo').onclick=()=>act('undo');
    $('partnerNetworkReset').onclick=()=>act('reset');
    $('partnerNetworkNext').onclick=()=>act('next');
    $('partnerNetworkCard').onclick=()=>{if(root.CloudPartnerCard.valid(view?.lastProofs))root.CloudPartnerCard.download(view.lastProofs);};
    $('partnerNetworkRetry').onclick=()=>{failures=0;$('partnerNetworkRetry').hidden=true;stop();timer=setInterval(refresh,2500);refresh();};
    $('partnerNetworkLeave').onclick=leave;
    $('partnerNetworkClose').onclick=()=>dialog.close();
    dialog.addEventListener('close',leave);
    return {configure(addresses){urls=Array.isArray(addresses)?addresses.filter(a=>typeof a==='string'&&/^http:\/\//.test(a)):[];},
      open(){leave();},close:leave};
  }
  root.CloudPartnerNetwork={mount};
})(globalThis);
