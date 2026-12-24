// Pass-and-play state. The view layer receives one projection at a time.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./shadow-repair.js'));
  else root.CloudPartner=factory(root.CloudRepair);
})(typeof globalThis!=='undefined'?globalThis:this,function(R){
  'use strict';
  // Exclude only the immediately previous private pair. Older exclusions can
  // reveal the answer from a player's own clues.
  function variantOptions(recent=[]){
    if(!Array.isArray(recent)||recent.length>2)throw Error('Expected at most two recent variants');
    const previous=recent.map(v=>R.gapPattern(v).map(rows=>rows.join(',')));
    const last=previous.at(-1);
    return Array.from({length:R.variantCount},(_,variant)=>{
      const gaps=R.gapPattern(variant).map(rows=>rows.join(','));
      const weight=last&&gaps.some((g,role)=>g===last[role])?0:1;
      return {variant,weight};
    }).filter(o=>o.weight>0);
  }
  function nextVariant(recent=[],random=Math.random){
    const options=variantOptions(recent),roll=random();
    if(!options.length||!Number.isFinite(roll)||roll<0||roll>=1)throw Error('Invalid variant selection');
    let position=roll*options.reduce((sum,o)=>sum+o.weight,0);
    for(const o of options){position-=o.weight;if(position<0)return o.variant;}
    return options.at(-1).variant;
  }
  function start(stage=0,options={}){
    if(Number.isInteger(options))options={variant:options};
    const variant=Number.isInteger(options.variant)?options.variant:Math.floor(Math.random()*R.variantCount);
    const starter=options.starter===0||options.starter===1?options.starter:stage%2;
    const p=R.puzzle(stage,variant);
    return {stage,variant,gaps:p.gaps.map(rows=>rows.slice()),masks:p.masks.map(m=>m.slice()),
      role:starter,starter,covered:false,seen:[false,false],moves:[],totalMoves:0,undos:0,failedChecks:0,resets:0,
      checked:false,solved:false,par:p.par};
  }
  function eligible(s){return !s.resets&&!s.undos&&!s.failedChecks&&s.totalMoves<=s.par;}
  function firstTry(s){return s.solved&&s.moves.length===s.par&&s.totalMoves===s.par&&eligible(s);}
  function view(s){
    if(s.covered)return {covered:true,role:s.role,par:s.par,eligible:eligible(s)};
    if(s.solved)return {solved:true,stage:s.stage,masks:s.masks.map(m=>m.slice()),moves:s.moves.length,par:s.par,
      firstTry:firstTry(s),totalMoves:s.totalMoves,undos:s.undos,failedChecks:s.failedChecks,resets:s.resets};
    return {covered:false,role:s.role,stage:s.stage,mask:s.masks[s.role].slice(),
      gaps:s.gaps[s.role].slice(),par:s.par,eligible:eligible(s),checked:s.checked,canCheck:s.seen[1-s.role],moves:s.moves.length};
  }
  function pass(s){
    if(s.covered||s.solved)return s;
    const seen=s.seen.slice();seen[s.role]=true;
    return {...s,role:1-s.role,covered:true,seen,checked:false};
  }
  function uncover(s){return s.covered?{...s,covered:false}:s;}
  function cover(s){return {...s,covered:true};}
  function reset(s){
    if(s.solved)return s;
    const fresh=start(s.stage,{variant:s.variant,starter:s.starter});
    return {...fresh,totalMoves:s.totalMoves,undos:s.undos,failedChecks:s.failedChecks,resets:s.resets+1};
  }
  // Expand the small editor grid onto the renderer's 49-cell canvas.
  function expand(mask){
    if(mask.length!==R.N*R.N)throw Error('Invalid partner mask');
    const out=new Uint8Array(49*49);
    for(let y=5;y<40;y++)for(let x=7;x<42;x++)
      out[y*49+x]=mask[Math.min(R.N-1,Math.floor((y-5)*R.N/35))*R.N+Math.min(R.N-1,Math.floor((x-7)*R.N/35))];
    return out;
  }
  function move(s,from,to){
    if(s.covered||s.solved)return s;
    const result=R.transfer(s.masks[s.role],from,to);
    if(!result)return s;
    const masks=s.masks.slice();masks[s.role]=result.next;
    return {...s,masks,moves:[...s.moves,{role:s.role,from:result.from,to:result.to}],totalMoves:s.totalMoves+1,checked:false};
  }
  function undo(s){
    const last=s.moves[s.moves.length-1];
    if(s.covered||s.solved||!last||last.role!==s.role)return s;
    const masks=s.masks.slice();masks[s.role]=R.move(masks[s.role],last.to,last.from);
    return {...s,masks,moves:s.moves.slice(0,-1),undos:s.undos+1,checked:false};
  }
  function check(s){
    if(s.covered||s.solved||!s.seen[1-s.role])return {state:s,conflicts:null};
    const conflicts=R.conflicts(...s.masks),solved=R.valid(...s.masks);
    return {state:{...s,checked:true,solved,failedChecks:s.failedChecks+Number(!solved)},conflicts};
  }
  return {start,variantOptions,nextVariant,view,pass,cover,uncover,reset,move,undo,check,expand};
});
