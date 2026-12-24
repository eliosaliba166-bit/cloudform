(function(root){
  'use strict';
  function mount(dialog){
    const R=root.CloudRepair,N=R.N,$=id=>dialog.querySelector('#'+id);
    const grids=[$('repairGridA'),$('repairGridB')],buttons=[[],[]];
    let stage=0,masks=[],history=[],selected=null,focus=[0,0],par=0,proofKey='',proofImage=null,priorMoves=0;
    let phase='',forms=[],preAnswer='-',postForm='',displayNames={};
    const records=[];
    function showQuestion(kind,form){
      phase=kind;$('repairPlay').hidden=true;$('repairStudyInvite').hidden=true;
      $('repairReflection').hidden=false;$('repairAnswers').hidden=false;$('repairSessionActions').hidden=true;
      $('repairAnswerFeedback').textContent='';
      $('repairQuestion').textContent=kind==='pre'?'Before play · Which pair is impossible?':'Which new pair is impossible?';
      $('repairQuestionHelp').textContent=kind==='pre'?'Choose a pair or skip. The answer will be explained after play.':
        'Compare the front and side of each pair. Optional answers and skips stay in this tab.';
      const choices=$('repairChoices');choices.replaceChildren();displayNames={};
      const pairs=R.checkForm(form).slice();
      for(let i=pairs.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pairs[i],pairs[j]]=[pairs[j],pairs[i]];}
      pairs.forEach((check,index)=>{
        const button=document.createElement('button');button.type='button';button.dataset.answer=check.id;
        const name=String.fromCharCode(65+index);
        displayNames[check.id]=name;
        const title=document.createElement('strong');title.textContent='Pair '+name;button.appendChild(title);
        const descriptions=[];
        check.views.forEach((view,v)=>{
          const label=document.createElement('span');label.className='repair-check-label';label.textContent=v?'Side':'Front';button.appendChild(label);
          const image=document.createElement('span');image.className='repair-check-image';image.setAttribute('aria-hidden','true');
          for(const ch of view.join('')){const pixel=document.createElement('i');pixel.dataset.ink=String(ch==='#');image.appendChild(pixel);}
          button.appendChild(image);
          descriptions.push((v?'Side':'Front')+' has ink in rows '+view.flatMap((r,y)=>r.includes('#')?[y+1]:[]).join(', '));
        });
        button.setAttribute('aria-label','Pair '+name+'. '+descriptions.join('. '));
        button.onclick=()=>answer(check.id);choices.appendChild(button);
      });
      choices.querySelector('button').focus();
    }
    function answer(value){
      if(phase==='pre'){
        preAnswer=value;phase='';$('repairReflection').hidden=true;$('repairPlay').hidden=false;
        buttons[0][0].focus();return;
      }
      if(phase!=='post')return;
      phase='done';records.push({moves:priorMoves+history.length,preForm:preAnswer==='-'?'-':forms[0],
        pre:preAnswer,postForm:postForm,post:value});
      if(records.length>200)records.shift();
      $('repairAnswers').hidden=true;$('repairSessionActions').hidden=false;
      if(value==='skip')$('repairAnswerFeedback').textContent='Question skipped.';
      else{
        const key=R.checkAnswer(postForm),pair=R.checkForm(postForm).find(p=>p.id===key);
        const conflict=R.conflicts(...pair.views.map(v=>Uint8Array.from(v.join(''),c=>Number(c==='#'))),4);
        $('repairAnswerFeedback').textContent=(value===key?'Correct. ':'Pair '+displayNames[key]+' is impossible. ')+
          'Front and side must occupy the same heights. Check '+conflict.map(y=>y+1).join(', ')+'.';
      }
      if(preAnswer!=='-'&&preAnswer!=='skip')
        $('repairAnswerFeedback').textContent+=' Before play, your answer was '+
          (preAnswer===R.checkAnswer(forms[0])?'correct.':'different from the impossible pair.');
      showLedger();$('repairAgain').focus();
    }
    const canvas=$('repairHull'),ctx=canvas.getContext('2d');
    function background(){
      const w=canvas.width,h=canvas.height;
      ctx.clearRect(0,0,w,h);
      const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,'#243e65');g.addColorStop(1,'#101e38');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.strokeStyle='#a8ccf018';ctx.lineWidth=1;
      for(let x=0;x<w;x+=24){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
      for(let y=0;y<h;y+=24){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    }
    function drawProof(conflicts){
      background();
      if(conflicts.length||!R.valid(...masks)){
        const s=17,top=80,left=[65,302];
        for(let v=0;v<2;v++){
          ctx.fillStyle='#dcecff';ctx.font='600 18px Segoe UI, sans-serif';ctx.textAlign='center';
          ctx.fillText(v?'SIDE':'FRONT',left[v]+N*s/2,top-18);
          for(let y=0;y<N;y++)for(let x=0;x<N;x++){
            if(masks[v][y*N+x]){ctx.fillStyle='#8edce6';ctx.fillRect(left[v]+x*s,top+y*s,s,s);}
          }
        }
        ctx.strokeStyle='#ffc377';ctx.lineWidth=2;
        for(const y of conflicts){ctx.beginPath();ctx.moveTo(53,top+y*s+s/2);ctx.lineTo(466,top+y*s+s/2);ctx.stroke();}
        canvas.setAttribute('aria-label','Two shadow views with conflicting rows joined in amber');
        $('repairProofText').textContent='Amber lines connect rows that cannot come from the same object.';
        return;
      }
      const voxels=R.hull(...masks),key=masks.map(m=>m.join('')).join('|');
      if(key!==proofKey){
        const expand=mask=>{
          const out=new Uint8Array(49*49);
          for(let y=5;y<40;y++)for(let x=7;x<42;x++)
            out[y*49+x]=mask[Math.min(8,Math.floor((y-5)*9/35))*9+Math.min(8,Math.floor((x-7)*9/35))];
          return out;
        };
        const mesh=CloudMesh.build(...masks.map(expand),1);
        const raster=CloudSoftware.createRasterizer(canvas.width,canvas.height);
        const pixels=raster.draw(mesh,30,['#254766','#43aabb','#d5f8ed'],.24);
        proofImage=document.createElement('canvas');proofImage.width=canvas.width;proofImage.height=canvas.height;
        const c=proofImage.getContext('2d'),image=c.createImageData(canvas.width,canvas.height);
        image.data.set(pixels);c.putImageData(image,0,0);proofKey=key;
      }
      ctx.drawImage(proofImage,0,0);
      canvas.setAttribute('aria-label','Isometric visual hull reconstructed from both shadows');
      $('repairProofText').textContent='Both grids match the '+voxels.length+'-cell hull. The smooth preview is illustrative.';
    }
    function render(message=''){
      const conflicts=R.conflicts(...masks),solved=R.valid(...masks);
      $('repairCase').textContent='Pair '+(stage+1)+' of '+R.total;
      $('repairMoves').textContent=history.length+' '+(history.length===1?'move':'moves');
      $('repairPar').textContent='Minimum '+par;
      for(let v=0;v<2;v++)for(let y=0;y<N;y++){
        const b=buttons[v][y],ink=R.count(masks[v],y,N),active=selected?.view===v&&selected.row===y;
        b.dataset.conflict=String(conflicts.includes(y));b.dataset.selected=String(active);
        b.setAttribute('aria-pressed',String(active));b.tabIndex=focus[v]===y?0:-1;
        b.setAttribute('aria-label',(v?'Side':'Front')+' row '+(y+1)+', '+ink+' ink squares'+
          (conflicts.includes(y)?', conflicting row':''));
        for(let x=0;x<N;x++)b.children[x+1].dataset.ink=String(!!masks[v][y*N+x]);
      }
      drawProof(conflicts);
      $('repairUndo').disabled=!history.length;$('repairNext').hidden=!solved;
      $('repairNext').textContent=stage===R.total-1?'Finish →':'Next pair →';
      $('repairStudyInvite').hidden=dialog.dataset.walkup==='true'||stage!==0||history.length>0||preAnswer!=='-';
      const status=message||(solved?(history.length===par?'Solved in the minimum '+par+' moves.':'Solved in '+history.length+' moves. Minimum is '+par+'.'):
        conflicts.length+' conflicting '+(conflicts.length===1?'row.':'rows.'));
      if($('repairStatus').textContent!==status)$('repairStatus').textContent=status;
    }
    function load(index){
      stage=index;const puzzle=R.puzzle(stage);masks=puzzle.masks.map(m=>m.slice());par=puzzle.par;
      history=[];selected=null;focus=[0,0];
      $('repairNameA').textContent='Front · '+puzzle.names[0];$('repairNameB').textContent='Side · '+puzzle.names[1];
      render();
    }
    function choose(view,row){
      focus[view]=row;
      if(selected?.view===view){
        if(selected.row===row){selected=null;render('Selection cleared.');return;}
        const result=R.transfer(masks[view],selected.row,row);
        if(!result){render('Choose a row with space for one more square.');return;}
        history.push({view,from:result.from,to:result.to});masks[view]=result.next;selected=null;render();return;
      }
      if(!R.count(masks[view],row,N)){render('Select a row with ink first.');return;}
      selected={view,row};render('Row '+(row+1)+' selected. Choose another row in this view.');
    }
    function focusCell(v,i){focus[v]=i;render($('repairStatus').textContent);buttons[v][i].focus();}
    for(let v=0;v<2;v++)for(let i=0;i<N;i++){
      const b=document.createElement('button');b.type='button';b.className='repair-row';buttons[v].push(b);grids[v].appendChild(b);
      const label=document.createElement('span');label.className='repair-row-number';label.textContent=i+1;label.setAttribute('aria-hidden','true');b.appendChild(label);
      for(let x=0;x<N;x++){
        const pixel=document.createElement('span');pixel.className='repair-pixel';pixel.setAttribute('aria-hidden','true');b.appendChild(pixel);
      }
      b.addEventListener('click',()=>choose(v,i));
      b.addEventListener('focus',()=>{focus[v]=i;for(let j=0;j<N;j++)buttons[v][j].tabIndex=j===i?0:-1;});
      b.addEventListener('keydown',e=>{
        const dx={ArrowUp:-1,ArrowDown:1}[e.key];
        if(dx===undefined)return;e.preventDefault();
        const next=i+dx;if(next>=0&&next<N)focusCell(v,next);
      });
    }
    $('repairClose').onclick=()=>dialog.close();
    $('repairReset').onclick=()=>load(stage);
    $('repairUndo').onclick=()=>{
      const last=history.pop();if(!last)return;
      masks[last.view]=R.move(masks[last.view],last.to,last.from);selected=null;render('Move undone.');
    };
    $('repairHint').onclick=()=>{
      const next=R.plan(...masks)?.moves[0];
      if(!next){render('Both shadows already match.');return;}
      const row=Math.floor(next.from/N);selected={view:next.view,row};focus[next.view]=row;
      render('Move one square in the '+(next.view?'side':'front')+' view to row '+(Math.floor(next.to/N)+1)+'.');
      buttons[next.view][row].focus();
    };
    function showLedger(){
      $('repairLedger').hidden=!records.length;
      $('repairLedgerCount').textContent=records.length+' anonymous '+(records.length===1?'check':'checks')+' in this tab';
    }
    function restart(){
      priorMoves=0;phase='';preAnswer='-';forms=R.sampleForms();postForm=forms[1];delete dialog.dataset.reflection;
      delete dialog.dataset.walkupComplete;$('repairWalkupResult').hidden=true;
      $('repairReflection').hidden=true;$('repairSessionActions').hidden=true;$('repairPlay').hidden=false;
      $('repairAnswers').hidden=false;$('repairAnswerFeedback').textContent='';load(0);showLedger();
    }
    $('repairStudyStart').onclick=()=>showQuestion('pre',forms[0]);
    $('repairSkip').onclick=()=>answer('skip');
    $('repairNext').onclick=()=>{
      if(stage<R.total-1){priorMoves+=history.length;load(stage+1);buttons[0][0].focus();return;}
      if(dialog.dataset.walkup==='true'){
        dialog.dataset.walkupComplete='true';$('repairPlay').hidden=true;$('repairWalkupResult').hidden=false;
        $('repairWalkupTitle').focus();return;
      }
      dialog.dataset.reflection='true';showQuestion('post',postForm);
    };
    $('repairWalkupAgain').onclick=()=>{restart();buttons[0][0].focus();};
    $('repairWalkupDone').onclick=()=>dialog.close();
    $('repairAgain').onclick=()=>{restart();buttons[0][0].focus();};
    $('repairClear').onclick=()=>{records.length=0;showLedger();};
    $('repairExport').onclick=()=>{
      const csv='check,total_moves,pre_form,pre_answer,post_form,post_answer\n'+records.map((r,i)=>
        [i+1,r.moves,r.preForm,r.pre,r.postForm,r.post].join(',')).join('\n')+'\n';
      const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');
      a.href=url;a.download='cloudform-shadow-repair-session.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    return {open({walkup=false}={}){dialog.dataset.walkup=String(walkup);restart();}};
  }
  root.CloudRepairUI={mount};
})(globalThis);
