(function(root){
  'use strict';
  function ruleExample(){
    const details=document.createElement('details'),summary=document.createElement('summary');
    details.className='partner-rule-example';summary.textContent='Example · Compare the gaps';details.appendChild(summary);
    const views=document.createElement('div');views.className='partner-rule-views';
    for(const [name,rows] of [['Front','Gaps 1 and 3'],['Side','Gaps 1 and 5']]){
      const view=document.createElement('div'),label=document.createElement('strong'),value=document.createElement('span');
      label.textContent=name;value.textContent=rows;view.append(label,value);views.appendChild(view);
    }
    const explanation=document.createElement('p');
    explanation.textContent='Both share gap 1, so leave it empty. Front moves ink from row 5 to row 3. Side moves ink from row 3 to row 5.';
    details.append(views,explanation);return details;
  }
  function mount(dialog){
    const P=root.CloudPartner,R=root.CloudRepair,$=id=>dialog.querySelector('#'+id);
    const example=ruleExample(),cueHost=document.createElement('div');cueHost.id='partnerGapCue';
    $('partnerRole').after(cueHost,example);
    const nextButton=$('partnerNext');
    let state,selected=null,focus=0,notice='',runResults=[],runProofs=[],recent=[];
    const sizeKey='cloudform.partner-large-rows.v1';
    let largeRows=false;
    try{largeRows=sessionStorage.getItem(sizeKey)==='true';}catch(_){}
    function applyRowSize(){
      dialog.dataset.largeRows=String(largeRows);
      $('partnerLargeRows').setAttribute('aria-pressed',String(largeRows));
      $('partnerRowSizeHint').hidden=!largeRows;
    }
    $('partnerLargeRows').onclick=()=>{
      largeRows=!largeRows;applyRowSize();
      try{sessionStorage.setItem(sizeKey,String(largeRows));}catch(_){}
    };
    applyRowSize();
    const cardKey='cloudform.last-partner-card.v1',cardButtons=
      ['boothWelcomeCard','partnerSavedCard'].map(id=>document.getElementById(id)).filter(Boolean);
    let lastCard=null;
    try{
      const saved=JSON.parse(sessionStorage.getItem(cardKey)||'null');
      if(root.CloudPartnerCard.valid(saved))lastCard=saved;
    }catch(_){}
    function updateCardButtons(){
      for(const button of cardButtons){
        button.hidden=!lastCard;
        button.onclick=()=>{if(lastCard)root.CloudPartnerCard.download(lastCard);};
      }
    }
    function rememberCard(){
      if(!root.CloudPartnerCard.valid(runProofs))return;
      lastCard=runProofs.slice();
      try{sessionStorage.setItem(cardKey,JSON.stringify(lastCard));}catch(_){}
      updateCardButtons();
    }
    updateCardButtons();
    let invitationId=null,inviteStatus=null;
    const S=root.CloudSpectator;
    function stored(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch(_){return null;}}
    function clearInvite(){
      if(!invitationId)return;
      try{
        if(stored(S.requestKey)?.id===invitationId)localStorage.removeItem(S.requestKey);
        if(stored(S.answerKey)?.id===invitationId)localStorage.removeItem(S.answerKey);
      }catch(_){}
      invitationId=null;inviteStatus=null;
    }
    function updateInvite(){
      if(!invitationId||!inviteStatus)return;
      const active=S.request(stored(S.requestKey)),answer=S.answer(stored(S.answerKey),active);
      if(!active||active.id!==invitationId){inviteStatus.textContent='Invitation ended. Open a new one to try again.';return;}
      if(answer)inviteStatus.textContent='Audience chose model '+(answer.choice?'B':'A')+'. Team score is unchanged.';
    }
    window.addEventListener('storage',e=>{if(S&&(e.key===S.requestKey||e.key===S.answerKey))updateInvite();});
    dialog.addEventListener('close',clearInvite);
    function inviteDisplay(masks){
      const box=document.createElement('div'),link=document.createElement('a'),status=document.createElement('p');
      box.className='spectator-invite';
      const display=document.querySelector('.display-link a');
      if(!S||!display)return box;
      link.href=display.getAttribute('href');link.target='_blank';link.rel='noopener';
      link.textContent='Invite on audience display ↗';status.setAttribute('role','status');
      status.textContent='Opens a separate tab in this browser profile. The first choice is shared with the team.';
      link.onclick=e=>{
        clearInvite();
        const id=Date.now().toString(36)+Math.random().toString(36).slice(2,12);
        const request=S.request({id,at:Date.now(),front:Array.from(masks[0]),side:Array.from(masks[1])});
        try{
          if(!request)throw Error('Invalid invitation');
          localStorage.removeItem(S.answerKey);localStorage.setItem(S.requestKey,JSON.stringify(request));
          invitationId=id;inviteStatus=status;status.textContent='Waiting for the audience choice…';
        }catch(_){e.preventDefault();status.textContent='Browser storage is unavailable. Use the on-screen spectator challenge.';}
      };
      box.append(link,status);return box;
    }
    const roleName=role=>role?'Side player':'Front player';
    function pixels(mask,interactive,gaps=[]){
      const grid=document.createElement('div');grid.className='partner-grid';
      for(let y=0;y<R.N;y++){
        const row=document.createElement(interactive?'button':'div');
        row.className='repair-row';row.dataset.selected=String(interactive&&selected===y);
        row.dataset.repairGap=String(gaps.includes(y+1));
        const label=document.createElement('span');label.className='repair-row-number';label.textContent=y+1;
        label.setAttribute('aria-hidden','true');row.appendChild(label);
        for(let x=0;x<R.N;x++){
          const p=document.createElement('span');p.className='repair-pixel';p.dataset.ink=String(!!mask[y*R.N+x]);
          p.setAttribute('aria-hidden','true');row.appendChild(p);
        }
        if(interactive){
          row.type='button';row.tabIndex=focus===y?0:-1;
          row.setAttribute('aria-label','Row '+(y+1)+', '+R.count(mask,y,R.N)+' ink squares'+
            (gaps.includes(y+1)?', marked gap':''));
          row.setAttribute('aria-describedby','partnerKeyHint');
          row.setAttribute('aria-pressed',String(selected===y));
          row.onclick=()=>choose(y);
          row.onfocus=()=>{focus=y;for(const [i,b] of [...grid.children].entries())b.tabIndex=i===y?0:-1;};
          row.onkeydown=e=>{
            const d={ArrowUp:-1,ArrowDown:1}[e.key];if(d===undefined)return;
            e.preventDefault();const next=y+d;if(next>=0&&next<R.N)grid.children[next].focus();
          };
        }
        grid.appendChild(row);
      }
      return grid;
    }
    function exactViews(masks){
      const details=document.createElement('details'),summary=document.createElement('summary');
      details.className='partner-exact';summary.textContent='View the exact shadow grids';
      const proof=document.createElement('div');proof.className='partner-proof';
      masks.forEach((mask,i)=>{
        const section=document.createElement('section'),heading=document.createElement('h3');
        heading.textContent=i?'Side':'Front';section.append(heading,pixels(mask,false));proof.appendChild(section);
      });
      details.append(summary,proof);return details;
    }
    function gapCue(gaps){
      const cue=document.createElement('div'),label=document.createElement('span'),rows=document.createElement('strong'),tip=document.createElement('small');
      cue.className='partner-gap-cue';label.textContent='YOUR TWO GAPS';
      rows.textContent='Row '+gaps[0]+'  +  Row '+gaps[1];
      tip.textContent='Leave the gap you share empty.';cue.append(label,rows,tip);return cue;
    }
    function shadowPreviews(masks){
      const pair=document.createElement('div');pair.className='partner-shadow-pair';
      const ns='http://www.w3.org/2000/svg',n=R.N;
      masks.forEach((mask,view)=>{
        const figure=document.createElement('figure'),svg=document.createElementNS(ns,'svg');
        const fill=document.createElementNS(ns,'path'),edge=document.createElementNS(ns,'path');
        const caption=document.createElement('figcaption'),rows=[];let shape='',outline='';
        const ink=(x,y)=>x>=0&&y>=0&&x<n&&y<n&&!!mask[y*n+x];
        for(let y=0;y<n;y++){
          const count=R.count(mask,y,n);if(count)rows.push(y+1);
          for(let x=0;x<n;){
            if(!ink(x,y)){x++;continue;}
            const start=x;while(ink(x,y))x++;
            shape+='M'+(start+1)+' '+(y+1)+'h'+(x-start)+'v1h-'+(x-start)+'z';
          }
          for(let x=0;x<n;x++)if(ink(x,y)){
            const a=x+1,b=y+1;
            if(!ink(x,y-1))outline+='M'+a+' '+b+'h1';
            if(!ink(x+1,y))outline+='M'+(a+1)+' '+b+'v1';
            if(!ink(x,y+1))outline+='M'+a+' '+(b+1)+'h1';
            if(!ink(x-1,y))outline+='M'+a+' '+b+'v1';
          }
        }
        const label=view?'Side shadow':'Front shadow';
        figure.dataset.view=view?'side':'front';caption.textContent=label;
        svg.setAttribute('viewBox','0 0 '+(n+2)+' '+(n+2));svg.setAttribute('role','img');
        svg.setAttribute('aria-label',label+', ink in rows '+rows.join(', '));
        fill.setAttribute('d',shape);fill.setAttribute('class','shadow-fill');
        edge.setAttribute('d',outline);edge.setAttribute('class','shadow-edge');
        svg.append(fill,edge);figure.append(svg,caption);pair.appendChild(figure);
      });
      return pair;
    }
    function sculpture(masks){
      const section=document.createElement('section');section.className='partner-sculpture';
      const canvas=document.createElement('canvas');canvas.width=660;canvas.height=390;
      canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Illustrative 3D view of the reconstructed visual hull');
      const title=document.createElement('h4');title.textContent='Reconstructed sculpture · illustrative 3D';
      section.appendChild(title);
      section.appendChild(shadowPreviews(masks));
      section.appendChild(canvas);
      const controls=document.createElement('div');controls.className='partner-turn';
      const label=document.createElement('label');label.htmlFor='partnerAngle';label.textContent='Turn the sculpture';
      const slider=document.createElement('input');slider.id='partnerAngle';slider.type='range';slider.min='0';slider.max='90';slider.value='35';
      const output=document.createElement('output');output.setAttribute('for','partnerAngle');
      const front=document.createElement('button'),side=document.createElement('button');
      front.textContent='Front';side.textContent='Side';
      controls.append(label,output,slider,front,side);section.appendChild(controls);
      const mesh=root.CloudMesh.build(...masks.map(P.expand),1);
      const ctx=canvas.getContext('2d');
      function quality(w,h){
        const tile=document.createElement('canvas');tile.width=w;tile.height=h;
        const context=tile.getContext('2d');
        return {tile,context,frame:context.createImageData(w,h),raster:root.CloudSoftware.createRasterizer(w,h)};
      }
      const full=quality(660,390),preview=quality(440,260);
      function draw(quick=false){
        const angle=Number(slider.value),w=canvas.width,h=canvas.height;
        const gradient=ctx.createLinearGradient(0,0,w,h);gradient.addColorStop(0,'#29466d');gradient.addColorStop(1,'#14233c');
        ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);ctx.strokeStyle='#a8ccf025';ctx.lineWidth=1;
        for(let x=0;x<w;x+=22){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
        for(let y=0;y<h;y+=22){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
        const target=quick?preview:full;
        target.frame.data.set(target.raster.draw(mesh,angle,['#3b334a','#c89365','#fff0c9'],angle===0||angle===90?0:.24));
        target.context.putImageData(target.frame,0,0);
        ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
        ctx.drawImage(target.tile,0,0,w,h);canvas.dataset.quality=quick?'preview':'full';output.textContent=angle+'°';
      }
      let pending=0,settleTimer=0;
      function settle(){
        if(pending)cancelAnimationFrame(pending);pending=0;clearTimeout(settleTimer);draw();
      }
      slider.oninput=()=>{
        output.textContent=slider.value+'°';clearTimeout(settleTimer);
        if(!pending)pending=requestAnimationFrame(()=>{pending=0;draw(true);});
        settleTimer=setTimeout(settle,180);
      };
      slider.onchange=settle;
      front.onclick=()=>{slider.value='0';settle();};side.onclick=()=>{slider.value='90';settle();};
      draw();return section;
    }
    function render(){
      const v=P.view(state),host=$('partnerContent');host.replaceChildren();
      dialog.dataset.turn=v.covered?'handoff':v.solved?'solved':v.role?'side':'front';
      example.hidden=!!(v.covered||v.solved);if(example.hidden)example.open=false;
      cueHost.hidden=example.hidden;
      cueHost.replaceChildren(...(cueHost.hidden?[]:[gapCue(v.gaps)]));
      dialog.dataset.ready=String(!!v.canCheck);
      $('partnerPass').hidden=!!(v.covered||v.solved);
      $('partnerCheck').hidden=!!(v.covered||v.solved||!v.canCheck);
      const canUndo=!v.covered&&!v.solved&&state.moves.at(-1)?.role===state.role;
      $('partnerUndo').hidden=!canUndo;
      $('partnerLargeRows').hidden=!!(v.covered||v.solved);
      $('partnerRowSizeHint').hidden=!!(v.covered||v.solved||!largeRows);
      nextButton.hidden=!v.solved;
      $('partnerReset').hidden=!!(v.covered||v.solved||
        (!state.totalMoves&&!state.failedChecks&&!state.undos&&!state.resets&&!state.seen.some(Boolean)));
      $('partnerUndo').disabled=!state.moves.length||state.moves.at(-1).role!==state.role;
      $('partnerCheck').disabled=!v.canCheck;
      $('partnerProgress').textContent='Pair '+(state.stage+1)+' of '+R.total;
      $('partnerGoal').textContent=(v.solved?v.firstTry:v.eligible)?'First try · '+v.par+' moves':'Practice solve';
      $('partnerInstructions').textContent=v.solved?'Turn the sculpture to compare its two shadows.':
        v.covered?'Call your gaps before handing over the device.':selected!==null?
          'Row '+(selected+1)+' selected. Choose the gap only you have.':
          'Say your two gaps. Keep the shared gap empty and fill your other gap.';
      if(v.covered){
        $('partnerRole').textContent='Pass the device';
        const p=document.createElement('p');p.textContent='Tell the next player your two gap numbers and hand them the device. '+
          'Look away while they reveal their view.';host.appendChild(p);
        const b=document.createElement('button');b.className='primary';b.textContent='Reveal my shadow';
        b.onclick=()=>{state=P.uncover(state);focus=0;notice='Call your two gap numbers before moving.';render();focusGrid();};
        host.appendChild(b);b.focus();
      }else if(v.solved){
        $('partnerRole').textContent='Both shadows match';
        const reveal=sculpture(v.masks),finale=state.stage===R.total-1;
        const spotlight=finale?root.CloudCrossSection.spotlight(...v.masks,{finale:true,returnTo:$('partnerRole')}):
          state.stage===0?root.CloudCrossSection.spotlight(...v.masks,{spectator:true,returnTo:$('partnerRole'),invite:()=>inviteDisplay(v.masks)}):null;
        host.appendChild(reveal);
        const summary=document.createElement('p');summary.textContent=v.firstTry?
          'First-try solve · '+v.moves+' moves.':
          'Practice solve · '+v.totalMoves+' moves tried · '+v.undos+' undos · '+v.failedChecks+' failed checks · '+v.resets+' resets.';
        const team=document.createElement('p');team.className='partner-run-summary';
        team.textContent='Team run · '+runResults.filter(Boolean).length+' of '+runResults.length+' first tries'+
          (finale&&runResults.every(Boolean)?' · Perfect run':'');
        nextButton.textContent=state.stage===R.total-1?'Play a rematch →':'Next pair →';
        // Keep the result and next action in view before the turnable proof.
        host.prepend(summary,team,...(finale&&spotlight?[spotlight]:[]),nextButton);
        if(root.CloudPartnerCard.valid(runProofs)){
          const card=document.createElement('button');card.type='button';card.className='partner-result-action';card.textContent='Download team card';
          card.onclick=()=>root.CloudPartnerCard.download(runProofs);host.insertBefore(card,reveal);
        }
        const finish=document.createElement('button');finish.type='button';finish.className='partner-result-action';
        finish.textContent='Finish turn';finish.onclick=()=>dialog.close();host.insertBefore(finish,reveal);
        if(!finale&&spotlight)host.insertBefore(spotlight,reveal);
        host.appendChild(exactViews(v.masks));
        const cross=root.CloudCrossSection.mount(...v.masks);if(cross)host.appendChild(cross);
        $('partnerRole').focus({preventScroll:true});dialog.scrollTop=0;
      }else{
        $('partnerRole').textContent=roleName(v.role)+' · private view';
        const keys=document.createElement('p');keys.id='partnerKeyHint';keys.className='partner-key-hint';
        keys.textContent='Up and Down move between rows. Enter or Space selects a row.';host.appendChild(keys);
        host.appendChild(pixels(v.mask,true,v.gaps));
      }
      $('partnerStatus').textContent=notice;
    }
    function focusGrid(){
      const row=$('partnerContent').querySelectorAll('button.repair-row')[focus];if(row)row.focus();
    }
    function choose(y){
      focus=y;const v=P.view(state);
      if(selected===y){selected=null;notice='Selection cleared.';}
      else if(selected===null){
        if(!R.count(v.mask,y,R.N)){notice='Choose a row with ink first.';}
        else{selected=y;notice='Row '+(y+1)+' selected. Choose a destination row.';}
      }else{
        const next=P.move(state,selected,y);
        if(next===state)notice='Choose a row with space for one more square.';
        else{state=next;selected=null;notice='One square moved.';}
      }
      render();focusGrid();
    }
    $('partnerPass').onclick=()=>{state=P.pass(state);selected=null;notice='';render();};
    $('partnerUndo').onclick=()=>{
      state=P.undo(state);selected=null;notice='Move undone.';render();
      if($('partnerUndo').hidden||$('partnerUndo').disabled)focusGrid();
    };
    $('partnerCheck').onclick=()=>{
      const result=P.check(state);if(result.conflicts===null)return;
      state=result.state;selected=null;
      if(state.solved){
        const result=P.view(state);runResults[state.stage]=result.firstTry;
        runProofs[state.stage]={firstTry:result.firstTry,masks:result.masks.map(m=>Array.from(m))};
        rememberCard();
      }
      notice=result.state.solved?'Both views are compatible.':'Not yet. This is now a practice solve. Talk through the gaps.';
      render();
    };
    nextButton.onclick=()=>{
      clearInvite();
      const next=(state.stage+1)%R.total;if(next===0){runResults=[];runProofs=[];}
      const variant=P.nextVariant(recent);recent=[...recent,variant].slice(-2);
      state=P.cover(P.start(next,{variant}));selected=null;focus=0;notice='';render();
    };
    $('partnerReset').onclick=()=>{state=P.cover(P.reset(state));selected=null;focus=0;notice='Pair reset. This round is now a practice solve.';render();};
    $('partnerClose').onclick=()=>dialog.close();
return {sculpture,pixels,exactViews,ruleExample,open(){clearInvite();runResults=[];runProofs=[];state=P.start();recent=[state.variant];selected=null;focus=0;notice='';render();}};
  }
  root.CloudPartnerUI={mount};
})(globalThis);
