// Exact orthographic voxel slices for the two repaired projections.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./shadow-repair.js'),require('./light-card.js'));
  else root.CloudCrossSection=factory(root.CloudRepair,root.CloudLightCard);
})(globalThis,function(R,L){
  'use strict';
  function slice(front,side,y,mode,n=R.N){
    if(!R.valid(front,side,n)||!Number.isInteger(y)||y<0||y>=n||!['full','fewest'].includes(mode))throw Error('Invalid cross-section');
    const columns=mask=>Array.from({length:n},(_,x)=>x).filter(x=>mask[y*n+x]);
    const x=columns(front),z=columns(side),cells=[];
    if(mode==='full'){for(const b of z)for(const a of x)cells.push([a,b]);}
    else for(let i=0;i<Math.max(x.length,z.length);i++)cells.push([x[i%x.length],z[i%z.length]]);
    return {x,z,cells};
  }
  function coverage(front,side,y,cells,n=R.N){
    const s=slice(front,side,y,'full',n),xs=new Set(),zs=new Set(),seen=new Set();
    for(const [x,z] of cells){
      if(!s.x.includes(x)||!s.z.includes(z)||seen.has(x+','+z))throw Error('Invalid cell');
      seen.add(x+','+z);xs.add(x);zs.add(z);
    }
    const missingX=s.x.filter(x=>!xs.has(x)),missingZ=s.z.filter(z=>!zs.has(z));
    return {missingX,missingZ,valid:!missingX.length&&!missingZ.length};
  }
  // Two exact voxel studies can share the front and side views while casting
  // different shadows from above. The third light distinguishes them.
  function spotlightStudy(front,side){
    if(!R.valid(front,side))throw Error('Invalid spotlight shadows');
    // Keep the number of cells equal in both models. Only their arrangement
    // should distinguish the target light.
    const slices=Array.from({length:R.N},(_,y)=>slice(front,side,y,'full'));
    const candidates=[];
    for(const reverse of [false,true])for(let offset=0;offset<R.N;offset++){
      const cells=[],top=new Uint8Array(R.N*R.N);
      for(let y=0;y<R.N;y++){
        const {x,z}=slices[y];if(!x.length)continue;
        const add=(a,b)=>{cells.push([a,y,b]);top[b*R.N+a]=1;};
        const index=(i,n)=>(offset+(reverse?n-1-i%n:i))%n;
        if(x.length>=z.length)x.forEach((a,i)=>add(a,z[index(i,z.length)]));
        else z.forEach((b,i)=>add(x[index(i,x.length)],b));
      }
      if(!candidates.some(m=>m.top.every((v,i)=>v===top[i])))candidates.push({cells,top});
    }
    let models=null,distance=0,bestGap=Infinity;
    for(let a=0;a<candidates.length;a++)for(let b=a+1;b<candidates.length;b++){
      const d=candidates[a].top.reduce((n,v,i)=>n+Number(v!==candidates[b].top[i]),0);
      const count=m=>m.top.reduce((n,v)=>n+v,0);
      const gap=Math.abs(count(candidates[a])-count(candidates[b]));
      if(d&&(gap<bestGap||(gap===bestGap&&d>distance))){
        bestGap=gap;distance=d;models=[candidates[a],candidates[b]];
      }
    }
    if(!models)return null;
    let hash=2166136261;
    for(const v of [...front,...side])hash=Math.imul(hash^v,16777619)>>>0;
    if(hash&1)models.reverse();
    const answer=(hash>>>1)&1;
    return {models,answer,target:models[answer].top.slice()};
  }
  function topDifference(target,actual){
    const missing=[],extra=[];
    for(let i=0;i<target.length;i++){
      const point=[i%R.N,Math.floor(i/R.N)];
      if(target[i]&&!actual[i])missing.push(point);
      if(!target[i]&&actual[i])extra.push(point);
    }
    return {missing,extra};
  }
  // Display coordinates use one-based front/side positions and height from the base.
  function cellCoordinates(cells){
    L.projections(cells);
    const layers=[];
    for(let y=R.N-1;y>=0;y--){
      const positions=cells.filter(c=>c[1]===y).map(([x,,z])=>[x+1,z+1])
        .sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
      if(positions.length)layers.push({height:R.N-y,positions});
    }
    return layers;
  }
  function spotlight(front,side,{finale=false,previous=false,spectator=false,audience=false,returnTo=null,onChoice=null,invite=null}={}){
    const study=spotlightStudy(front,side);if(!study)return null;
    const ns='http://www.w3.org/2000/svg',details=document.createElement('details');
    details.className='cross-section spotlight-study';
    if(finale)details.dataset.finale='true';
    const heading=document.createElement('summary');
    const title=audience?'Predict the top shadow':spectator?'Invite a spectator · Predict the top shadow':previous?'Review last final light':finale?'Final light · Match the top shadow':'Try a third light';
    heading.textContent=title;details.appendChild(heading);
    let built=false;
    function build(){
    const intro=document.createElement('p');
    intro.textContent=(spectator?'Hand the screen to a spectator. ':'')+
      'Both models cast the same front and side shadows. Which one casts the target from above? Models are shown at an angle.';
    details.appendChild(intro);
    if(invite)details.appendChild(invite());
    function node(tag,attrs={}){
      const el=document.createElementNS(ns,tag);
      for(const [key,value] of Object.entries(attrs))el.setAttribute(key,String(value));
      return el;
    }
    function topView(mask,selected=null){
      const svg=node('svg',{viewBox:'0 0 108 108','aria-hidden':'true'});
      for(let z=0;z<R.N;z++)for(let x=0;x<R.N;x++){
        const i=z*R.N+x;
        const fill=selected===null?(mask[i]?'#ffc487':'#314b6b'):
          mask[i]&&selected[i]?'#ffc487':mask[i]?'#ff8088':selected[i]?'#8eddec':'#314b6b';
        svg.appendChild(node('rect',{x:x*12+1,y:z*12+1,width:10,height:10,rx:2,
          fill}));
      }
      return svg;
    }
    const project=(x,z,h)=>[(x-z)*9,(x+z)*4.5-h*8.5];
    const corners=[];
    for(const x of [0,R.N])for(const z of [0,R.N])for(const h of [0,R.N])corners.push(project(x,z,h));
    const left=Math.min(...corners.map(p=>p[0]))-3,top=Math.min(...corners.map(p=>p[1]))-3;
    const width=Math.max(...corners.map(p=>p[0]))-left+3,height=Math.max(...corners.map(p=>p[1]))-top+3;
    function modelView(cells){
      const svg=node('svg',{viewBox:[left,top,width,height].join(' '),'aria-hidden':'true'});
      const occupied=new Set(cells.map(([x,y,z])=>[x,y,z].join(',')));
      const has=(x,y,z)=>occupied.has([x,y,z].join(','));
      function face(points,fill){
        svg.appendChild(node('polygon',{points:points.map(p=>project(...p).join(',')).join(' '),
          fill,stroke:'#233a55','stroke-width':'.55','stroke-linejoin':'round'}));
      }
      const sorted=cells.slice().sort((a,b)=>
        (a[0]+a[2]-a[1])-(b[0]+b[2]-b[1])||a[0]-b[0]||a[2]-b[2]);
      for(const [x,y,z] of sorted){
        const h=R.N-1-y;
        if(!has(x+1,y,z))face([[x+1,z,h],[x+1,z+1,h],[x+1,z+1,h+1],[x+1,z,h+1]],'#a86f4c');
        if(!has(x,y,z+1))face([[x,z+1,h],[x+1,z+1,h],[x+1,z+1,h+1],[x,z+1,h+1]],'#cf9461');
        if(!has(x,y-1,z))face([[x,z,h+1],[x+1,z,h+1],[x+1,z+1,h+1],[x,z+1,h+1]],'#f4c18b');
      }
      return svg;
    }
    const target=document.createElement('figure');target.className='spotlight-target';
    const caption=document.createElement('figcaption');caption.textContent='Target · top shadow. Front → · Side ↓';
    target.append(topView(study.target),caption);details.appendChild(target);
    const readable=document.createElement('details'),readTitle=document.createElement('summary');
    readable.className='spotlight-coordinates';readTitle.textContent='Read the target and models as coordinates';
    readable.appendChild(readTitle);
    const key=document.createElement('p');
    key.textContent='Positions start at 1. Height 1 is the base. Each cell has a front and side position.';
    readable.appendChild(key);
    const targetText=document.createElement('p');targetText.textContent='Target top shadow · '+describe(study.target);
    readable.appendChild(targetText);
    study.models.forEach((model,i)=>{
      const title=document.createElement(audience?'h3':'h4');title.textContent='Model '+(i?'B':'A');readable.appendChild(title);
      for(const {height,positions} of cellCoordinates(model.cells)){
        const row=document.createElement('p');
        row.textContent='Height '+height+' · '+positions.map(([x,z])=>'front '+x+', side '+z).join(' · ');
        readable.appendChild(row);
      }
    });
    details.appendChild(readable);
    const choices=document.createElement('div');choices.className='spotlight-models';
    const status=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const comparison=document.createElement('figure');comparison.className='spotlight-target';comparison.hidden=true;
    const comparisonCaption=document.createElement('figcaption');
    const variation=document.createElement('details');variation.className='light-variation';variation.hidden=true;
    const variationTitle=document.createElement('summary');variationTitle.textContent='Make a light study';variation.appendChild(variationTitle);
    const explanation=document.createElement('p');
    explanation.textContent='Swap two side columns in one height layer. Each swap builds on the current arrangement while the front and side shadows stay fixed. Reset restores the chosen model.';
    variation.appendChild(explanation);
    const controls=document.createElement('div');controls.className='cross-controls';
    function selectControl(name){
      const label=document.createElement('label');label.textContent=name+' ';
      const select=document.createElement('select');label.appendChild(select);controls.appendChild(label);return select;
    }
    const layer=selectControl('Height from base'),pair=selectControl('Side columns');
    function action(label){const b=document.createElement('button');b.type='button';b.textContent=label;controls.appendChild(b);return b;}
    const apply=action('Apply swap'),reset=action('Reset study'),save=action('Save study · PNG');
    const preview=document.createElement('div');preview.className='light-variation-preview';
    const variationStatus=document.createElement('div');variationStatus.setAttribute('role','status');variationStatus.setAttribute('aria-live','polite');
    const coordinates=document.createElement('details');coordinates.className='light-coordinates';
    const coordinatesTitle=document.createElement('summary');coordinatesTitle.textContent='Read current cells as coordinates';
    const coordinateList=document.createElement('div');coordinates.append(coordinatesTitle,coordinateList);
    variation.append(controls,preview,variationStatus,coordinates);
    let selected=-1,current=null,swaps=[];
    function populatePairs(){
      pair.replaceChildren();
      for(const [i,s] of swaps.entries())if(s.y===Number(layer.value)){
        const option=document.createElement('option');option.value=String(i);option.textContent=(s.a+1)+' ↔ '+(s.b+1);pair.appendChild(option);
      }
      apply.disabled=!pair.options.length;
    }
    function showStudy(message){
      if(!current)return;
      const top=L.projections(current).top;
      const model=document.createElement('figure'),shadow=document.createElement('figure');
      const mc=document.createElement('figcaption'),sc=document.createElement('figcaption');
      mc.textContent='Model '+(selected?'B':'A')+' · current arrangement';sc.textContent='Current top shadow';
      model.append(modelView(current),mc);shadow.append(topView(top),sc);preview.replaceChildren(model,shadow);
      coordinateList.replaceChildren();
      for(const {height,positions} of cellCoordinates(current)){
        const p=document.createElement('p');
        p.textContent='Height '+height+' · '+positions.map(([x,z])=>'front '+x+', side '+z).join(' · ');
        coordinateList.appendChild(p);
      }
      variationStatus.textContent=message;
    }
    function selectStudy(i){
      selected=i;current=study.models[i].cells.map(c=>c.slice());refreshControls();
      showStudy(swaps.length?'Original model selected.':'No single-layer swap changes its top shadow.');
      if(!audience)variation.hidden=false;
    }
    function refreshControls(preferredLayer){
      swaps=L.options(current);
      layer.replaceChildren();
      for(const y of [...new Set(swaps.map(s=>s.y))].sort((a,b)=>b-a)){
        const option=document.createElement('option');option.value=String(y);option.textContent=String(R.N-y);layer.appendChild(option);
      }
      if([...layer.options].some(o=>o.value===String(preferredLayer)))layer.value=String(preferredLayer);
      populatePairs();layer.disabled=!swaps.length;pair.disabled=!swaps.length;
    }
    layer.onchange=populatePairs;
    apply.onclick=()=>{
      const s=swaps[Number(pair.value)];if(!s)return;
      current=L.swap(current,s.y,s.a,s.b);refreshControls(s.y);
      showStudy('Swap applied. The front and side shadows are unchanged.');
    };
    reset.onclick=()=>{if(selected>=0){current=study.models[selected].cells.map(c=>c.slice());refreshControls();showStudy('Original arrangement restored.');}};
    save.onclick=()=>{
      if(!current)return;
      try{L.download(current,selected?'B':'A');variationStatus.textContent='PNG prepared for download.';}
      catch{variationStatus.textContent='The PNG could not be prepared in this browser.';}
    };
    const buttons=study.models.map((model,i)=>{
      const button=document.createElement('button');button.type='button';
      const label=document.createElement('span');label.textContent='Choose model '+(i?'B':'A');
      const axes=document.createElement('small');axes.textContent='Front ↘ · Side ↙';
      button.append(modelView(model.cells),label,axes);
      button.onclick=async()=>{
        const diff=topDifference(study.target,model.top),correct=!diff.missing.length&&!diff.extra.length;
        if(onChoice){
          if(audience)buttons.forEach(b=>{b.disabled=true;});
          if(!await onChoice(i)){
            if(audience)buttons.forEach(b=>{b.disabled=false;});
            status.textContent='This invitation has ended. Ask the team for a new one.';return;
          }
        }
        if(finale){
          if(correct)details.dataset.matched='true';else delete details.dataset.matched;
          heading.textContent=correct?(previous?'Last final light matched':'Final light matched'):title;
        }
        status.textContent=correct?'Correct. Both original shadows and the top shadow match.':
          'Try again. This model has '+diff.extra.length+' extra and '+diff.missing.length+' missing top cells.';
        comparison.replaceChildren(topView(study.target,model.top),comparisonCaption);
        comparisonCaption.textContent='Selected top shadow · gold matches, pink is missing, blue is extra.';
        comparison.hidden=false;
        selectStudy(i);
        button.setAttribute('aria-pressed','true');buttons.forEach(b=>{if(b!==button)b.setAttribute('aria-pressed','false');});
      };
      button.setAttribute('aria-pressed','false');choices.appendChild(button);return button;
    });
    details.append(choices,status,comparison);
    if(!audience)details.appendChild(variation);
    const note=document.createElement('p');note.className='cross-note';
    note.textContent='These are discrete cell studies. Some cells may be disconnected.';
    details.appendChild(note);
    const text=document.createElement('details'),label=document.createElement('summary');
    label.textContent='Read the top shadows as coordinates';text.appendChild(label);
    function describe(mask){
      const rows=[];for(let z=0;z<R.N;z++){
        const xs=[];for(let x=0;x<R.N;x++)if(mask[z*R.N+x])xs.push(x+1);
        if(xs.length)rows.push('side '+(z+1)+': front '+xs.join(', '));
      }
      return rows.join('; ');
    }
    for(const [name,mask] of [['Target',study.target],...study.models.map((m,i)=>['Model '+(i?'B':'A'),m.top])]){
      const p=document.createElement('p');p.textContent=name+' · '+describe(mask);text.appendChild(p);
    }
    details.appendChild(text);
    if((finale||spectator)&&returnTo){
      const back=document.createElement('button');back.type='button';back.textContent=spectator?'Back to team result':previous?'Back to current pair':'Back to team result';
      back.onclick=()=>{details.open=false;returnTo.focus({preventScroll:true});returnTo.scrollIntoView({block:'nearest'});};
      details.appendChild(back);
    }
    }
    // The main result stays responsive until someone opens the optional study.
    details.addEventListener('toggle',()=>{if(details.open&&!built){built=true;build();}});
    return details;
  }
  function mount(front,side){
    const choices=[];
    for(let y=0;y<R.N;y++){
      const full=slice(front,side,y,'full'),fewest=slice(front,side,y,'fewest');
      if(full.cells.length>fewest.cells.length)choices.push({y,difference:full.cells.length-fewest.cells.length});
    }
    if(!choices.length)return null;
    const details=document.createElement('details');details.className='cross-section';
    const summary=document.createElement('summary');summary.textContent='Same shadows, different shapes';details.appendChild(summary);
    const intro=document.createElement('p');intro.textContent='Look down at one horizontal row. Both arrangements cover the same front and side columns.';details.appendChild(intro);
    const controls=document.createElement('div');controls.className='cross-controls';
    const label=document.createElement('label');label.textContent='Height from base ';
    const select=document.createElement('select');
    for(const {y} of choices.slice().sort((a,b)=>b.y-a.y)){const option=document.createElement('option');option.value=y;option.textContent=String(R.N-y);select.appendChild(option);}
    select.value=String([...choices].sort((a,b)=>b.difference-a.difference)[0].y);label.appendChild(select);controls.appendChild(label);
    const modes=['full','fewest','edit'];
    const buttons=modes.map((mode,i)=>{
      const b=document.createElement('button');b.type='button';b.textContent=['All possible cells','Fewest cells','Edit cells'][i];controls.appendChild(b);return b;
    });
    const reset=document.createElement('button');reset.type='button';reset.textContent='Reset row';controls.appendChild(reset);
    details.appendChild(controls);
    const figure=document.createElement('figure'),ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 270 270');svg.setAttribute('role','img');
    const axis=document.createElement('p');axis.className='cross-axis-label';axis.textContent='Front columns → · Side columns ↓';
    const plot=document.createElement('div');plot.className='cross-plot';
    function ticks(className){
      const el=document.createElement('div');el.className=className;el.setAttribute('aria-hidden','true');
      for(let i=1;i<=R.N;i++){const tick=document.createElement('span');tick.textContent=i;el.appendChild(tick);}return el;
    }
    const editor=document.createElement('div');editor.className='cross-editor';editor.setAttribute('role','group');
    editor.setAttribute('aria-label','Edit cells. Use arrow keys to move and Space to toggle.');
    plot.append(ticks('cross-x'),ticks('cross-y'),svg,editor);
    const caption=document.createElement('figcaption');caption.setAttribute('aria-live','polite');figure.append(axis,plot,caption);details.appendChild(figure);
    const key=document.createElement('p');key.className='cross-note';key.textContent='Gold cells contain volume. Light blue cells are available within both shadows. Dark cells fall outside the shadows.';details.appendChild(key);
    const hint=document.createElement('p');hint.className='cross-note';hint.textContent='Use arrow keys to move and Space to toggle. Edits are kept per height. Reset row restores the last selected preset.';details.appendChild(hint);
    details.insertBefore(hint,figure);
    const note=document.createElement('p');note.className='cross-note';note.textContent='These are discrete cell arrangements. Cells may be disconnected. The shaded sculpture is an illustrative surface.';details.appendChild(note);
    let mode='full',preset='full',custom=null,focusCell=null;
    const edits=new Map();
    const cellKey=(x,z)=>z*R.N+x;
    function presetCells(y){return new Set(slice(front,side,y,preset).cells.map(([x,z])=>cellKey(x,z)));}
    function draw(){
      const y=Number(select.value),s=slice(front,side,y,mode==='edit'?'fewest':mode);
      if(mode==='edit'){
        custom=edits.get(y)||presetCells(y);
      }
      const cells=mode==='edit'?[...custom].map(k=>[k%R.N,Math.floor(k/R.N)]):s.cells;
      const occupied=new Set(cells.map(([x,z])=>x+','+z));
      svg.toggleAttribute('hidden',mode==='edit');editor.hidden=mode!=='edit';hint.hidden=mode!=='edit';reset.hidden=mode!=='edit';editor.replaceChildren();
      svg.replaceChildren();
      for(let z=0;z<R.N;z++)for(let x=0;x<R.N;x++){
        const cell=document.createElementNS(ns,'rect');cell.setAttribute('x',x*30+1);cell.setAttribute('y',z*30+1);
        cell.setAttribute('width','28');cell.setAttribute('height','28');cell.setAttribute('rx','3');
        cell.setAttribute('fill',occupied.has(x+','+z)?'#ffc487':s.x.includes(x)&&s.z.includes(z)?'#456386':'#243c5b');svg.appendChild(cell);
      }
      const cols=a=>a.map(v=>v+1).join(', ');
      if(mode==='edit'){
        if(focusCell===null)focusCell=cellKey(s.x[0],s.z[0]);
        for(let z=0;z<R.N;z++)for(let x=0;x<R.N;x++){
          const cell=document.createElement('button'),key=cellKey(x,z);cell.type='button';cell.dataset.cell=key;
          cell.disabled=!s.x.includes(x)||!s.z.includes(z);cell.tabIndex=key===focusCell?0:-1;
          cell.setAttribute('aria-label','Front column '+(x+1)+', side column '+(z+1));
          cell.setAttribute('aria-pressed',String(custom.has(key)));
          cell.onfocus=()=>{focusCell=key;for(const b of editor.children)b.tabIndex=Number(b.dataset.cell)===key?0:-1;};
          cell.onclick=()=>{focusCell=key;edits.set(y,custom);if(custom.has(key))custom.delete(key);else custom.add(key);draw();editor.querySelector('[data-cell="'+key+'"]')?.focus();};
          cell.onkeydown=e=>{
            const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!delta)return;
            e.preventDefault();let nx=x+delta[0],nz=z+delta[1];
            while(nx>=0&&nx<R.N&&nz>=0&&nz<R.N){const next=editor.querySelector('[data-cell="'+cellKey(nx,nz)+'"]');
              if(next&&!next.disabled){next.focus();return;}nx+=delta[0];nz+=delta[1];}
          };
          editor.appendChild(cell);
        }
      }
      const check=coverage(front,side,y,cells);
      const result=mode!=='edit'?'':check.valid?' Both shadows preserved.':
        ' Missing '+[check.missingX.length?'front '+cols(check.missingX):'',check.missingZ.length?'side '+cols(check.missingZ):''].filter(Boolean).join(' and ')+'.';
      const text='Top view · '+cells.length+' cells. Front columns '+cols(s.x)+'. Side columns '+cols(s.z)+'.'+result;
      svg.setAttribute('aria-label',text);caption.textContent=text;
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(mode===modes[i])));
    }
    select.onchange=()=>{focusCell=null;draw();};
    buttons.forEach((b,i)=>b.onclick=()=>{mode=modes[i];if(mode!=='edit')preset=mode;focusCell=null;draw();});
    reset.onclick=()=>{edits.delete(Number(select.value));focusCell=null;draw();};
    draw();return details;
  }
  return {slice,coverage,spotlightStudy,topDifference,cellCoordinates,spotlight,mount};
});
