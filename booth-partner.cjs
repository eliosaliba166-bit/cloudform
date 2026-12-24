// Two-screen partner repair for the opt-in private booth server.
const crypto=require('node:crypto'),P=require('./partner-repair.js'),R=require('./shadow-repair.js');
function createPartnerRooms({now=()=>performance.now(),token=()=>crypto.randomBytes(18).toString('base64url'),
  code=()=>crypto.randomBytes(4).toString('hex').toUpperCase()}={}){
  const rooms=new Map(),ttl=15*60*1000,lease=60*1000;
  function prune(){
    const t=now();
    for(const [key,r] of rooms){
      if(t-r.created>ttl||t-r.seenAt[0]>lease){rooms.delete(key);continue;}
      if(r.keys[1]&&t-r.seenAt[1]>lease){
        r.keys[1]=null;r.seenAt[1]=null;r.state=fresh(0,false);r.recent=[r.state.variant];r.results=[];r.proofs=[];r.lastProofs=null;r.revision++;
      }
    }
  }
  function fresh(stage,joined){
    const s=P.start(stage);return {...s,seen:[joined,joined]};
  }
  function snapshot(r,role){
    const s={...r.state,role},v=P.view(s);
    const result={code:r.code,revision:r.revision,role,stage:s.stage,joined:!!r.keys[1],
      solved:s.solved,moves:s.moves.length,par:s.par,eligible:v.eligible,checked:!!s.checked,resets:s.resets,
      completedPairs:r.results.length,firstTryCount:r.results.filter(Boolean).length,
      canUndo:!s.solved&&s.moves.at(-1)?.role===role};
    if(s.solved){
      result.masks=s.masks.map(m=>Array.from(m));result.firstTry=v.firstTry;
      result.totalMoves=v.totalMoves;result.undos=v.undos;result.failedChecks=v.failedChecks;result.resets=v.resets;
    }
    else{
      result.mask=Array.from(v.mask);result.gaps=v.gaps.slice();result.canCheck=!!r.keys[1];
    }
    if(r.lastProofs)result.lastProofs=r.lastProofs;
    return result;
  }
  function handle(action,data,secret){
    prune();
    const error=(status,message)=>({status,body:{error:message}});
    if(action==='create'){
      if(rooms.size>=32)return error(503,'Partner rooms are full.');
      let id;for(let i=0;i<12;i++){const candidate=code();if(!rooms.has(candidate)){id=candidate;break;}}
      if(!id)return error(503,'Could not allocate a room.');
      const t=now(),key=token(),r={code:id,keys:[key,null],seenAt:[t,null],created:t,revision:0,state:fresh(0,false),results:[],proofs:[],lastProofs:null};
      r.recent=[r.state.variant];
      rooms.set(id,r);return {status:200,body:{secret:key,view:snapshot(r,0)}};
    }
    if(typeof data.code!=='string'||!(/^[A-F0-9]{8}$/).test(data.code))return error(400,'Enter an 8-character room code.');
    const r=rooms.get(data.code);if(!r)return error(404,'Room expired or unavailable.');
    if(action==='join'){
      if(r.keys[1])return error(409,'This room already has two players.');
      const key=token();r.keys[1]=key;r.seenAt[1]=now();r.state=fresh(0,true);r.recent=[r.state.variant];r.results=[];r.proofs=[];r.lastProofs=null;r.revision++;
      return {status:200,body:{secret:key,view:snapshot(r,1)}};
    }
    const role=r.keys.findIndex(k=>k&&k===secret);
    if(role<0)return error(403,'Invalid room access.');
    r.seenAt[role]=now();
    if(action==='view')return {status:200,body:{view:snapshot(r,role)}};
    if(action==='leave'){
      if(role===0)rooms.delete(r.code);
      else{r.keys[1]=null;r.seenAt[1]=null;r.state=fresh(0,false);r.recent=[r.state.variant];r.results=[];r.proofs=[];r.lastProofs=null;r.revision++;}
      return {status:200,body:{ok:true}};
    }
    if(!r.keys[1])return error(409,'Wait for the second player.');
    if(data.revision!==r.revision)return error(409,'The pair changed. Refresh and try again.');
    let s={...r.state,role};
    if(action==='move'){
      if(!Number.isInteger(data.from)||!Number.isInteger(data.to))return error(400,'Invalid rows.');
      const next=P.move(s,data.from,data.to);if(next===s)return error(400,'That move is unavailable.');s=next;
    }else if(action==='undo'){
      const next=P.undo(s);if(next===s)return error(409,'Your last move cannot be undone.');s=next;
    }else if(action==='check'){
      const result=P.check(s);if(result.conflicts===null)return error(409,'The pair cannot be checked.');
      s=result.state;if(s.solved){
        const proof=P.view(s);r.results[s.stage]=proof.firstTry;
        r.proofs[s.stage]={firstTry:proof.firstTry,masks:proof.masks.map(m=>Array.from(m))};
        if(s.stage===R.total-1)r.lastProofs=r.proofs.slice();
      }
      r.state=s;r.revision++;
      return {status:200,body:{view:snapshot(r,role)}};
    }else if(action==='next'){
      if(role!==0||!s.solved)return error(403,'Only the host can advance a solved pair.');
      const next=(s.stage+1)%R.total;if(next===0){r.results=[];r.proofs=[];}
      const variant=P.nextVariant(r.recent);s={...P.start(next,{variant}),seen:[true,true]};
      r.recent=[...r.recent,variant].slice(-2);
    }else if(action==='reset'){
      if(role!==0)return error(403,'Only the host can reset the pair.');
      if(s.solved)return error(409,'Advance the solved pair to start the next round.');
      s={...P.reset(s),seen:[true,true]};
    }else return error(404,'Unknown partner action.');
    r.state=s;r.revision++;
    return {status:200,body:{view:snapshot(r,role)}};
  }
  return {handle};
}
module.exports={createPartnerRooms};
