// Monotonic inactivity clock for the optional unattended booth reset.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudKiosk=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const IDLE_MS=90000,WARNING_MS=25000;
  function begin(enabled,time){return {enabled:!!enabled,last:Number.isFinite(time)?time:0,warnedAt:null};}
  function touch(state,time){if(Number.isFinite(time)&&time>=state.last){state.last=time;state.warnedAt=null;}return state;}
  function enable(state,enabled,time){state.enabled=!!enabled;state.last=Number.isFinite(time)?time:state.last;state.warnedAt=null;return state;}
  function status(state,time){
    if(!state.enabled||!Number.isFinite(time))return {phase:'off',remaining:0};
    const elapsed=Math.max(0,time-state.last);
    if(elapsed<IDLE_MS)return {phase:'active',remaining:IDLE_MS-elapsed};
    // A suspended event loop must still give the player the full warning period.
    if(state.warnedAt===null)state.warnedAt=time;
    const remaining=Math.max(0,WARNING_MS-(time-state.warnedAt));
    if(remaining>0)return {phase:'warning',remaining};
    return {phase:'reset',remaining:0};
  }
  return {IDLE_MS,WARNING_MS,begin,touch,enable,status};
});
