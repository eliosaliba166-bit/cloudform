// Interactive view of the discrete three-shadow puzzle.
(function(root){
  'use strict';
  function mount(dialog){
    const C=root.CloudCarve,$=id=>dialog.querySelector('#'+id),grid=$('carveGrid'),canvas=$('carveModel');
    let puzzle=null,current=null,history=[],mode='cut',cursor=0,drag=null,hints=false,fit=null,layer=0,studyName='Cloudform',fine=false,fineLayer=4,fineCursor=0;
    let designing=false,originalTarget=null,originalSession=null,baseCode='',strictFine=false;
    const cells=[],rows=[],fineCells=[],mobile=matchMedia('(max-width:720px)');
    function picture(){
      const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;c.clearRect(0,0,w,h);
      const {s,ox,oy}=fit;
      const point=(x,z,y)=>[ox+(x-z)*s*.82,oy+((x+z)*.38-y*.88)*s];
      function face(points,colors){
        c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();
        const ys=points.map(p=>p[1]),g=c.createLinearGradient(0,Math.min(...ys),0,Math.max(...ys)+.01);
        g.addColorStop(0,colors[0]);g.addColorStop(1,colors[1]);
        c.fillStyle=g;c.fill();c.strokeStyle='rgba(42,42,64,.27)';c.lineWidth=.7;c.stroke();
      }
      if(!current)return;
      c.save();c.translate(w/2,h*.88);c.scale(1,.22);
      const shadow=c.createRadialGradient(0,0,0,0,0,w*.34);
      shadow.addColorStop(0,'rgba(6,15,34,.42)');shadow.addColorStop(1,'rgba(6,15,34,0)');
      c.fillStyle=shadow;c.beginPath();c.arc(0,0,w*.34,0,Math.PI*2);c.fill();c.restore();
      const voxels=[];
      for(let row=0;row<C.N;row++)for(let z=0;z<C.N;z++)for(let x=0;x<C.N;x++)
        if(current[C.index(x,row,z)])voxels.push({x,z,row,y:C.N-1-row});
      voxels.sort((a,b)=>(a.x+a.z+a.y)-(b.x+b.z+b.y));
      const has=(x,row,z)=>x>=0&&x<C.N&&z>=0&&z<C.N&&row>=0&&row<C.N&&current[C.index(x,row,z)];
      for(const {x,z,row,y} of voxels){
        if(!has(x,row-1,z))face([point(x,z,y+1),point(x+1,z,y+1),point(x+1,z+1,y+1),point(x,z+1,y+1)],['#ffdb9e','#f4ae70']);
        if(!has(x+1,row,z))face([point(x+1,z,y),point(x+1,z+1,y),point(x+1,z+1,y+1),point(x+1,z,y+1)],['#dc8657','#b85842']);
        if(!has(x,row,z+1))face([point(x,z+1,y),point(x+1,z+1,y),point(x+1,z+1,y+1),point(x,z+1,y+1)],['#f2ac74','#da8053']);
      }
    }
    function paintMask(canvas,mask,cols,rows,color,clear=true){
      const c=canvas.getContext('2d'),r=5,t=document.createElement('canvas');t.width=cols*r;t.height=rows*r;
      const ctx=t.getContext('2d'),im=ctx.createImageData(t.width,t.height),rgb=color.match(/\w\w/g).map(s=>parseInt(s,16));
      const at=(x,y)=>x>=0&&y>=0&&x<cols&&y<rows?mask[y*cols+x]:0;
      for(let y=0;y<t.height;y++)for(let x=0;x<t.width;x++){
        const fx=(x+.5)/r-.5,fy=(y+.5)/r-.5,ix=Math.floor(fx),iy=Math.floor(fy),u=fx-ix,v=fy-iy;
        const a=(at(ix,iy)*(1-u)+at(ix+1,iy)*u)*(1-v)+(at(ix,iy+1)*(1-u)+at(ix+1,iy+1)*u)*v,i=(y*t.width+x)*4;
        im.data.set(rgb,i);im.data[i+3]=255*Math.max(0,Math.min(1,(a-.32)/.36));
      }
      ctx.putImageData(im,0,0);if(clear)c.clearRect(0,0,canvas.width,canvas.height);
      c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(t,0,0,canvas.width,canvas.height);
    }
    function mini(canvas,base,now){
      const missing=base.map((v,i)=>v&&!now[i]?1:0);
      paintMask(canvas,missing,C.N,C.N,'dc795e');paintMask(canvas,now,C.N,C.N,'79cbd8',false);
    }
    function diagonal(canvas,mask){
      paintMask(canvas,mask,C.D,C.N,'9adfe5');
      const c=canvas.getContext('2d'),s=canvas.width/C.D;
      if(mobile.matches){c.strokeStyle='#ffd092';c.lineWidth=3;c.strokeRect(1,layer*s+1,canvas.width-2,s-2);}
    }
    function render(){
      if(!puzzle)return;
      const state=C.evaluate(puzzle.initial,puzzle.target,current);
      if(state.complete&&fine)strictFine=true;
      picture();mini($('carveFront'),state.base.front,state.now.front);mini($('carveSide'),state.base.side,state.now.side);
      diagonal($('carveTarget'),designing?state.base.diagonal:puzzle.target);diagonal($('carveCurrent'),state.now.diagonal);
      for(let i=0;i<cells.length;i++){
        const cell=cells[i],wanted=!!puzzle.target[i],present=!!state.now.diagonal[i];
        const kind=present?(wanted?'kept':'extra'):(wanted?'missing':'empty');
        cell.dataset.kind=kind;cell.textContent=hints?({kept:'●',extra:'×',missing:'○',empty:'·'})[kind]:(present?'●':'·');
        const removed=!!state.base.diagonal[i]&&!present,available=mode==='cut'?present:removed;
        cell.setAttribute('aria-label','Row '+(Math.floor(i/C.D)+1)+', column '+(i%C.D+1)+', '+(removed?'removed':kind)+
          (available?(mode==='cut'?', carve':', restore'):''));
        cell.setAttribute('aria-disabled',String(!available));
      }
      const message=state.complete?'Third shadow matched. Both original shadows are intact.':
        state.missingFront||state.missingSide?'Original shadow missing '+state.missingFront+' front and '+state.missingSide+' side cells. Restore or undo.':
        state.missing?'Target shadow missing '+state.missing+' cells. Restore or undo.':
        state.extra+' extra shadow cells to carve.';
      if($('carveStatus').textContent!==message)$('carveStatus').textContent=message;
      $('carveUndo').disabled=!history.length;dialog.dataset.complete=String(state.complete);
      $('carveSave').disabled=!state.complete||designing;
      $('carveFineToggle').disabled=designing;
      $('carveDesign').textContent=designing?'Discard design':state.complete?'Remix this challenge':'Design a challenge';
      $('carveHeading').textContent=designing?'Design a third shadow':'Third shadow · 45°';
      $('carveHelp').textContent=designing?'Carve or restore rays to shape the current shadow. The front and side must stay intact.':fine?'Compare the target and live shadow while editing individual volume cells.':'Compare the views, then drag across surplus rays. Use arrow keys and Space for keyboard editing.';
      $('carveTargetLabel').textContent=designing?'Original':'Target';
      $('carveSave').hidden=designing;$('carveFineToggle').hidden=designing;
      $('carveSharePanel').hidden=!designing;$('carveHints').hidden=designing||fine;
      if(designing){
        const initial=state.base.diagonal,removed=initial.reduce((n,v,i)=>n+Number(!!v&&!puzzle.target[i]),0),ready=removed>=3;
        $('carveCode').value=ready?C.pack(baseCode,puzzle.target):'';
        $('carveCopy').disabled=!ready;$('carvePlayDesign').disabled=!ready;
        $('carveStatus').textContent=ready?'Challenge ready to share or play.':removed+' of 3 required rays carved.';
      }
      $('carveFineToggle').setAttribute('aria-expanded',String(fine));
      $('carveFineToggle').textContent=fine?'Back to shadow rays':state.complete?'Fine-tune volume':'Sculpt in 3D';
      $('carveFinePanel').hidden=!fine;$('carveRayPanel').hidden=fine;
      for(const id of ['carveCut','carveRestore','carveHints'])$(id).hidden=fine;
      if(fine){
        $('carveFineHelp').textContent=strictFine?'All three shadows match. Fine-tune cells while preserving each view. Layer 1 is the top. Rows run front to back.':'Layer 1 is the top. Rows run front to back. Remove or restore cells to match the target while keeping the front and side shadows intact.';
        $('carveFineLayer').textContent='Volume layer '+(fineLayer+1)+' of '+C.N;
        $('carveFinePrev').disabled=fineLayer===0;$('carveFineNext').disabled=fineLayer===C.N-1;
        fineCells.forEach((cell,i)=>{
          const x=i%C.N,z=Math.floor(i/C.N),present=!!current[C.index(x,fineLayer,z)],original=!!puzzle.initial[C.index(x,fineLayer,z)];
          cell.dataset.present=String(present);cell.dataset.original=String(original);cell.textContent=present?'●':original?'○':'·';
          cell.setAttribute('aria-label','Column '+(x+1)+', depth '+(z+1)+', '+(present?'present':original?'removed':'empty'));
        });
      }
    }
    function act(i){
      if(!puzzle||i<0||i>=cells.length)return;
      if(designing){
        const result=C.designEdit(puzzle.initial,current,Math.floor(i/C.D),i%C.D,mode==='restore');
        if(!result.next){$('carveStatus').textContent=result.reason;return;}
        history.push(current);if(history.length>100)history.shift();current=result.next;puzzle.target=result.target;render();return;
      }
      const next=C.edit(puzzle.initial,current,Math.floor(i/C.D),i%C.D,mode==='restore');
      if(!next)return;
      history.push(current);if(history.length>100)history.shift();current=next;render();
    }
    function focus(i){
      if(i<0||i>=cells.length)return;
      setLayer(Math.floor(i/C.D));
      cells[cursor].tabIndex=-1;cursor=i;cells[cursor].tabIndex=0;cells[cursor].focus();
    }
    function setLayer(next){
      layer=Math.max(0,Math.min(C.N-1,next));
      if(cells.length&&Math.floor(cursor/C.D)!==layer){
        cells[cursor].tabIndex=-1;cursor=layer*C.D+cursor%C.D;cells[cursor].tabIndex=0;
      }
      rows.forEach((row,i)=>row.dataset.active=String(i===layer));
      $('carveLayer').textContent='Layer '+(layer+1)+' of '+C.N;
      $('carvePrev').disabled=layer===0;$('carveNext').disabled=layer===C.N-1;
    }
    for(let y=0;y<C.N;y++){
      const row=document.createElement('div');row.className='carve-row';row.setAttribute('role','row');rows.push(row);
      for(let r=0;r<C.D;r++){
        const cell=document.createElement('button'),i=y*C.D+r;cell.type='button';cell.setAttribute('role','gridcell');
        cell.tabIndex=i===0?0:-1;cell.dataset.index=String(i);cells.push(cell);row.appendChild(cell);
        cell.addEventListener('focus',()=>{setLayer(y);if(cursor!==i){cells[cursor].tabIndex=-1;cursor=i;cell.tabIndex=0;}});
        cell.addEventListener('click',e=>{if(e.detail===0)act(i);});
        cell.addEventListener('keydown',e=>{
          const x=i%C.D,y=Math.floor(i/C.D);let next=i;
          if(e.key==='ArrowLeft')next=y*C.D+Math.max(0,x-1);
          else if(e.key==='ArrowRight')next=y*C.D+Math.min(C.D-1,x+1);
          else if(e.key==='ArrowUp')next=Math.max(0,y-1)*C.D+x;
          else if(e.key==='ArrowDown')next=Math.min(C.N-1,y+1)*C.D+x;
          else if(e.key==='Home')next=e.ctrlKey?0:y*C.D;
          else if(e.key==='End')next=e.ctrlKey?cells.length-1:y*C.D+C.D-1;
          else return;
          e.preventDefault();focus(next);
        });
      }
      grid.appendChild(row);
    }
    function pointerCell(e){
      const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-index]');
      return cell&&grid.contains(cell)?Number(cell.dataset.index):null;
    }
    grid.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;const i=pointerCell(e);if(i===null)return;
      e.preventDefault();focus(i);drag={id:e.pointerId,seen:new Set([i])};grid.setPointerCapture(e.pointerId);act(i);
    });
    grid.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const i=pointerCell(e);if(i!==null&&!drag.seen.has(i)){drag.seen.add(i);act(i);}
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture'])grid.addEventListener(event,()=>{drag=null;});
    function setMode(next){mode=next;$('carveCut').setAttribute('aria-pressed',String(mode==='cut'));$('carveRestore').setAttribute('aria-pressed',String(mode==='restore'));render();}
    $('carveCut').onclick=()=>setMode('cut');$('carveRestore').onclick=()=>setMode('restore');
    $('carveHints').onclick=()=>{
      hints=!hints;grid.dataset.hints=String(hints);$('carveHints').setAttribute('aria-pressed',String(hints));legend();render();
    };
    function legend(){
      $('carveLegend').innerHTML=hints?'<span data-kind="kept">● Keep</span><span data-kind="extra">× Carve</span><span data-kind="missing">○ Restore</span>':
        '<span data-kind="kept">● Present</span><span>· Empty</span>';
    }
    $('carveUndo').onclick=()=>{if(history.length){current=history.pop();if(designing)puzzle.target=C.project(current).diagonal;strictFine=false;render();}};
    $('carveReset').onclick=()=>{if(puzzle){current=puzzle.initial.slice();history=[];if(designing)puzzle.target=C.project(current).diagonal;setMode('cut');}};
    $('carveFineToggle').onclick=()=>{fine=!fine;if(fine)strictFine=C.evaluate(puzzle.initial,puzzle.target,current).complete;render();if(fine)fineCells[fineCursor].focus();};
    $('carveDesign').onclick=()=>{
      if(!puzzle)return;
      if(!designing){
        const complete=C.evaluate(puzzle.initial,puzzle.target,current).complete;
        originalTarget=puzzle.target.slice();originalSession={current,history,mode,fine,hints};designing=true;
        current=complete?C.solution(puzzle.initial,puzzle.target):puzzle.initial.slice();puzzle.target=C.project(current).diagonal;
        history=[];fine=false;setMode('cut');
      }else{
        designing=false;puzzle.target=originalTarget;current=originalSession.current;history=originalSession.history;
        fine=originalSession.fine;hints=originalSession.hints;setMode(originalSession.mode);
      }
      if(designing)hints=false;grid.dataset.hints=String(hints);$('carveHints').setAttribute('aria-pressed',String(hints));legend();
      render();
    };
    $('carvePlayDesign').onclick=()=>{
      if(!designing||!C.validTarget(puzzle.initial,puzzle.target))return;
      designing=false;current=puzzle.initial.slice();history=[];setMode('cut');
      $('carveStatus').textContent='Your challenge is ready to solve.';
    };
    $('carveCopy').onclick=async()=>{
      const field=$('carveCode');if(!field.value)return;
      try{
        const url=root.CloudShare.publicBase(location.href);if(url)url.hash=new URLSearchParams({shadow:field.value}).toString();
        await navigator.clipboard.writeText(url?url.href:field.value);$('carveStatus').textContent='Challenge copied.';
      }catch(_){field.focus();field.select();$('carveStatus').textContent='Copy the selected challenge code.';}
    };
    function fineNavigate(next){
      fineLayer=Math.max(0,Math.min(C.N-1,next));render();
    }
    $('carveFinePrev').onclick=()=>fineNavigate(fineLayer-1);$('carveFineNext').onclick=()=>fineNavigate(fineLayer+1);
    for(let i=0;i<C.N*C.N;i++){
      const cell=document.createElement('button');cell.type='button';cell.tabIndex=i===0?0:-1;fineCells.push(cell);$('carveFineGrid').appendChild(cell);
      cell.onfocus=()=>{fineCells[fineCursor].tabIndex=-1;fineCursor=i;cell.tabIndex=0;};
      cell.onclick=()=>{
        const x=i%C.N,z=Math.floor(i/C.N),present=!!current[C.index(x,fineLayer,z)];
        const result=strictFine?C.sculpt(puzzle.initial,puzzle.target,current,x,fineLayer,z,!present):C.editCell(puzzle.initial,current,x,fineLayer,z,!present);
        if(result.next){history.push(current);if(history.length>100)history.shift();current=result.next;render();}
        else $('carveStatus').textContent=result.reason;
      };
      cell.onkeydown=e=>{
        const x=i%C.N,z=Math.floor(i/C.N);let j=i;
        if(e.key==='ArrowLeft')j=z*C.N+Math.max(0,x-1);else if(e.key==='ArrowRight')j=z*C.N+Math.min(C.N-1,x+1);
        else if(e.key==='ArrowUp')j=Math.max(0,z-1)*C.N+x;else if(e.key==='ArrowDown')j=Math.min(C.N-1,z+1)*C.N+x;
        else if(e.key==='Home')j=e.ctrlKey?0:z*C.N;else if(e.key==='End')j=e.ctrlKey?C.N*C.N-1:z*C.N+C.N-1;else return;
        e.preventDefault();fineCells[j].focus();
      };
    }
    $('carveSave').onclick=()=>{
      if(!puzzle)return;
      try{
        const svg=C.card(puzzle.initial,puzzle.target,current,studyName),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
        const link=document.createElement('a');link.href=url;link.download='cloudform-shadow-study.svg';link.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);$('carveStatus').textContent='Shadow study saved.';
      }catch(error){$('carveStatus').textContent=error.message;}
    };
    $('carvePrev').onclick=()=>{setLayer(layer-1);render();};
    $('carveNext').onclick=()=>{setLayer(layer+1);render();};
    mobile.addEventListener('change',()=>render());
    return {open(front,side,seed,name,options={}){
      studyName=name||'Cloudform';baseCode=options.base||'cf1.o.'+seed;designing=false;
      puzzle=C.create(front,side,seed);
      if(options.target){if(!C.validTarget(puzzle.initial,options.target))throw Error('This shadow challenge is invalid.');puzzle.target=options.target.slice();}
      current=puzzle.initial.slice();history=[];hints=false;fine=false;fineLayer=4;fineCursor=0;
      grid.dataset.hints='false';$('carveHints').setAttribute('aria-pressed','false');legend();
      let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
      for(let row=0;row<C.N;row++)for(let z=0;z<C.N;z++)for(let x=0;x<C.N;x++)if(puzzle.initial[C.index(x,row,z)]){
        for(const dx of [0,1])for(const dz of [0,1])for(const dy of [0,1]){
          const a=(x+dx-z-dz)*.82,b=(x+dx+z+dz)*.38-(C.N-1-row+dy)*.88;
          minX=Math.min(minX,a);maxX=Math.max(maxX,a);minY=Math.min(minY,b);maxY=Math.max(maxY,b);
        }
      }
      const s=Math.min((canvas.width-42)/(maxX-minX),(canvas.height-36)/(maxY-minY));
      fit={s,ox:canvas.width/2-(minX+maxX)*s/2,oy:canvas.height/2-(minY+maxY)*s/2};
      const initial=C.evaluate(puzzle.initial,puzzle.target,current);
      const first=initial.now.diagonal.findIndex((v,i)=>v&&!puzzle.target[i]);
      if(first>=0){cells[cursor].tabIndex=-1;cursor=first;cells[cursor].tabIndex=0;}
      setLayer(Math.floor(Math.max(0,first)/C.D));setMode('cut');
    }};
  }
  root.CloudWorkshop={mount};
})(globalThis);
