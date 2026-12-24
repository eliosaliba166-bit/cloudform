// Short-lived, same-browser invitations. Nothing is sent to a server.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./shadow-repair.js'));
  else root.CloudSpectator=factory(root.CloudRepair);
})(globalThis,function(R){
  'use strict';
  const requestKey='cloudform-spectator-request-v1',answerKey='cloudform-spectator-answer-v1',ttl=300000;
  const validId=id=>typeof id==='string'&&/^[a-z0-9]{8,40}$/.test(id);
  const mask=m=>Array.isArray(m)&&m.length===R.N*R.N&&m.every(v=>v===0||v===1);
  function request(raw,now=Date.now()){
    if(!raw||!validId(raw.id)||!Number.isSafeInteger(raw.at)||raw.at>now||now-raw.at>ttl||
      !mask(raw.front)||!mask(raw.side)||!R.valid(raw.front,raw.side))return null;
    return {id:raw.id,at:raw.at,front:raw.front.slice(),side:raw.side.slice()};
  }
  function answer(raw,invitation){
    if(!raw||!invitation||raw.id!==invitation.id||![0,1].includes(raw.choice))return null;
    return {id:raw.id,choice:raw.choice};
  }
  return {requestKey,answerKey,ttl,request,answer};
});
