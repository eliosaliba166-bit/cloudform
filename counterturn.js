// Shared sculpture rules for two visitors controlling opposite directions.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./geometry.js'));
  else root.CloudCounter=factory(root.Cloudform);
})(globalThis,function(G){
  'use strict';
  const duration=60000,agreementMs=3000,ids=[0,3,7];
  function begin({relaxed=false}={}){return {round:0,view:0,angle:52,remaining:relaxed?null:duration,agreementMs:relaxed?Infinity:agreementMs,votes:[null,null],status:'playing'};}
  function advance(state,left,right,ms){
    if(state.status!=='playing'||!Number.isFinite(ms)||ms<=0)return state;
    const dt=Math.min(ms,100,state.remaining??100),direction=Number(!!right)-Number(!!left);
    const angle=G.normalize(state.angle+direction*dt*.085),remaining=state.remaining===null?null:state.remaining-dt;
    return {...state,angle,remaining,votes:direction?[null,null]:state.votes,status:remaining===0?'timeout':'playing'};
  }
  function match(model,angle,view){
    const physical=G.normalize(Math.round(angle/2)*2),projection=G.project(model.surface,physical);
    const score=Math.min(G.orientationScore(angle,view*90),G.softShadowSimilarity(projection,view?model.side:model.front));
    return {projection,score};
  }
  function vote(state,seat,now,eligible){
    if(state.status!=='playing'||(seat!==0&&seat!==1)||!Number.isFinite(now))return {state,reason:'Round unavailable.'};
    if(!eligible)return {state,reason:'Align the shadow before agreeing.'};
    const votes=state.votes.map(t=>t!==null&&now-t>=0&&now-t<=state.agreementMs?t:null);votes[seat]=now;
    if(votes.some(t=>t===null))return {state:{...state,votes},reason:'Waiting for the other player.'};
    const angle=state.view*90,view=state.view+1;
    if(view<2)return {state:{...state,angle,view,votes:[null,null]},reason:'First shadow pinned.'};
    const round=state.round+1,status=round===ids.length?'complete':'playing';
    return {state:{...state,round,view:0,angle:52,votes:[null,null],status},reason:status==='complete'?'Course complete.':'Next sculpture.'};
  }
  return {duration,agreementMs,ids,begin,advance,match,vote};
});
