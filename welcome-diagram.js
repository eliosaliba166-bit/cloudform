// A separate, small worked example for the welcome. It never reveals a live pair.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else {root.CloudWelcomeDiagram=factory();root.CloudWelcomeDiagram.mount(document);}
})(globalThis,function(){
  'use strict';
  const size=5;
  function example(repaired=false){
    const views=[[[1,2,3],[],[0,1,2,3,4],[1,2,3],[]],[[1,2,3],[1,2,3],[0,1,2,3,4],[],[]]];
    if(repaired){views[0][3].splice(1,1);views[0][1].push(2);views[1][1].splice(1,1);views[1][3].push(2);}
    return views;
  }
  // The example's visual hull, using the same front/side row convention as play.
  function volume(views){
    const cells=[];
    for(let y=0;y<size;y++)for(const x of views[0][y])for(const z of views[1][y])cells.push([x,y,z]);
    return cells;
  }
  function mount(doc){
    const figure=doc.querySelector('#welcomeDiagram');if(!figure)return;
    const fallback=figure.querySelector('img'),host=figure.querySelector('.welcome-diagram-graphic');
    const button=figure.querySelector('button'),caption=figure.querySelector('figcaption');
    if(!fallback||!host||!button||!caption)return;
    const ns='http://www.w3.org/2000/svg';let repaired=false,narrow=doc.documentElement.clientWidth<=720;
    function node(tag,attrs,text){
      const el=doc.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));
      if(text!==undefined)el.textContent=text;return el;
    }
    function draw(){
      const w=narrow?300:480,h=narrow?370:430;
      const svg=node('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':repaired?
        'Repaired sculpture preview. Both shadows now occupy rows 1, 2, 3 and 4. Row 5 stays empty.':
        'The sculpture shows the repaired result. Before repair, front is empty in rows 2 and 5. Side is empty in rows 4 and 5.'});
      const add=(tag,attrs,text)=>svg.appendChild(node(tag,attrs,text));
      add('rect',{x:2,y:2,width:w-4,height:h-4,rx:17,fill:'#192e47',stroke:'#55718a'});
      add('text',{x:20,y:27,fill:'#aac6d5','font-size':11,'font-weight':700,'letter-spacing':1.2},'CLOUDFORM  /  EXAMPLE');
      const stageH=narrow?166:194;
      add('rect',{x:14,y:38,width:w-28,height:stageH,rx:12,fill:'#14273e',stroke:'#405e77'});
      for(let x=28;x<w-16;x+=18)add('path',{d:'M'+x+' 39v'+(stageH-2),stroke:'#7295ae','stroke-opacity':.13});
      for(let y=52;y<38+stageH-1;y+=18)add('path',{d:'M15 '+y+'h'+(w-30),stroke:'#7295ae','stroke-opacity':.13});
      add('text',{x:25,y:54,fill:'#aac6d5','font-size':9,'font-weight':700,'letter-spacing':1},'VOLUME / AFTER REPAIR');
      add('ellipse',{cx:w/2,cy:38+stageH-15,rx:narrow?55:72,ry:7,fill:'#0b192b',opacity:.65});
      const project=(x,z,level)=>[(x-z)*10,(x+z)*5-level*9];
      const cells=volume(example(true)),occupied=new Set(cells.map(c=>c.join(',')));
      const has=(x,y,z)=>occupied.has([x,y,z].join(','));
      const corners=[];for(const x of [0,size])for(const z of [0,size])for(const level of [0,size])corners.push(project(x,z,level));
      const left=Math.min(...corners.map(p=>p[0]))-3,top=Math.min(...corners.map(p=>p[1]))-3;
      const vw=Math.max(...corners.map(p=>p[0]))-left+3,vh=Math.max(...corners.map(p=>p[1]))-top+3;
      const model=node('svg',{x:28,y:43,width:w-56,height:stageH-10,viewBox:[left,top,vw,vh].join(' ')});
      function face(points,fill){model.appendChild(node('polygon',{points:points.map(p=>project(...p).join(',')).join(' '),
        fill,stroke:'#77513f','stroke-width':.32,'stroke-linejoin':'round'}));}
      cells.sort((a,b)=>(a[0]+a[2]+size-1-a[1])-(b[0]+b[2]+size-1-b[1]));
      for(const [x,y,z] of cells){
        const h=size-1-y;
        if(!has(x+1,y,z))face([[x+1,z,h],[x+1,z+1,h],[x+1,z+1,h+1],[x+1,z,h+1]],'#ae7046');
        if(!has(x,y,z+1))face([[x,z+1,h],[x+1,z+1,h],[x+1,z+1,h+1],[x,z+1,h+1]],'#d99557');
        if(!has(x,y-1,z))face([[x,z,h+1],[x+1,z,h+1],[x+1,z+1,h+1],[x,z+1,h+1]],'#ffcf91');
      }
      svg.appendChild(model);
      add('text',{x:20,y:38+stageH+19,fill:'#f5e9d5','font-size':12,'font-weight':700},repaired?'SHADOWS / AFTER REPAIR':'SHADOWS / BEFORE REPAIR');
      const gridTop=38+stageH+48,step=narrow?19:25;
      const views=example(repaired);
      for(let v=0;v<2;v++){
        const x=narrow?12+v*145:32+v*240,color=v?'#ffc487':'#8eddec';
        add('text',{x:x+21,y:gridTop-7,fill:color,'font-size':13,'font-weight':700},v?'SIDE':'FRONT');
        for(let y=0;y<size;y++){
          const yy=gridTop+y*step;
          add('text',{x:x+4,y:yy+step*.72,fill:'#c4d7e7','font-size':11,'font-weight':600},String(y+1));
          for(let col=0;col<size;col++){
            const ink=views[v][y].includes(col),shared=y===4;
            add('rect',{x:x+21+col*step,y:yy,width:step-3,height:step-3,rx:3,
              fill:ink?color:shared?'#253d56':'#304b66',stroke:shared?'#657d91':'#405e77','stroke-width':1});
          }
        }
      }
      add('text',{x:20,y:h-14,fill:'#f5e9d5','font-size':12,'font-weight':600},repaired?
        'Rows 2 and 4 now match. Row 5 stays empty.':'Rows 2 and 4 disagree. Row 5 stays empty.');
      host.replaceChildren(svg);
      button.textContent=repaired?'Show starting shadows':'Show the repair';
      button.setAttribute('aria-pressed',String(repaired));
      caption.textContent=repaired?'Example repair · Both views now occupy the same rows.':'A valid pair has ink in the same rows.';
    }
    button.addEventListener('click',()=>{repaired=!repaired;draw();});
    draw();fallback.hidden=true;host.hidden=false;button.hidden=false;
    if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{
      const width=host.getBoundingClientRect().width;if(!width)return;
      const next=width<390;if(next!==narrow){narrow=next;draw();}
    }).observe(host);
  }
  return {size,example,volume,mount};
});
