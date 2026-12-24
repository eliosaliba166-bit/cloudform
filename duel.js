// Local, two-player comparison on one fixed sculpture.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudDuel=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const limit=45000;
  const begin=()=>({turn:0,results:[]});
  const startAngle=first=>((first+52)%360+360)%360;
  function clean(state){
    if(!state||!Array.isArray(state.results)||state.results.length>2||state.turn!==state.results.length)return null;
    if(!state.results.every(r=>r&&['complete','timeout'].includes(r.result)&&Number.isInteger(r.ms)&&r.ms>=1&&r.ms<=limit&&
      (r.result!=='timeout'||r.ms===limit)&&typeof r.assisted==='boolean'))return null;
    return {turn:state.turn,results:state.results.map(r=>({result:r.result,ms:r.ms,assisted:r.assisted}))};
  }
  function finish(state,result,ms,assisted=false){
    state=clean(state);
    if(!state||state.turn>1||!['complete','timeout'].includes(result)||!Number.isFinite(ms))return null;
    const entry={result,ms:result==='timeout'?limit:Math.max(1,Math.min(limit,Math.round(ms))),assisted:!!assisted};
    return {turn:state.turn+1,results:[...state.results,entry]};
  }
  function outcome(state){
    state=clean(state);
    if(!state||state.results.length!==2)return null;
    const [a,b]=state.results;
    if(a.assisted||b.assisted)return {kind:'assisted'};
    if(a.result!==b.result)return {kind:'winner',player:a.result==='complete'?1:2};
    if(a.result==='timeout'||Math.round(a.ms/100)===Math.round(b.ms/100))return {kind:'draw'};
    return {kind:'winner',player:a.ms<b.ms?1:2};
  }
  return {limit,begin,startAngle,clean,finish,outcome};
});
