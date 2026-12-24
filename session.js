(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudSession=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const results=['complete','timeout','abandoned'];
  const votes=['yes','maybe','no'];
  function clean(rows){
    return Array.isArray(rows)?rows.filter(r=>r&&results.includes(r.result)&&Number.isFinite(r.ms)&&r.ms>=0&&r.ms<=45000)
      .slice(-100).map(r=>({result:r.result,ms:Math.round(r.ms),
        firstPinMs:Number.isFinite(r.firstPinMs)&&r.firstPinMs>0&&r.firstPinMs<=r.ms?Math.round(r.firstPinMs):null,
        hint:typeof r.hint==='boolean'?r.hint:null,outline:typeof r.outline==='boolean'?r.outline:null,
        preview:typeof r.preview==='boolean'?r.preview:null,
        paused:typeof r.paused==='boolean'?r.paused:null,
        feedbackOffered:typeof r.feedbackOffered==='boolean'?r.feedbackOffered:null,
        feedback:r.feedbackOffered===true&&r.result==='complete'&&votes.includes(r.feedback)?r.feedback:null})):[];
  }
  function summary(rows){
    const valid=clean(rows),times=valid.filter(r=>r.result==='complete').map(r=>r.ms).sort((a,b)=>a-b);
    const n=times.length,median=n?(times[Math.floor((n-1)/2)]+times[Math.floor(n/2)])/2:null;
    return {rounds:valid.length,completed:n,medianMs:median};
  }
  function diagnostics(rows){
    const tracked=clean(rows).filter(r=>r.hint!==null&&r.outline!==null&&r.paused!==null);
    const pins=tracked.map(r=>r.firstPinMs).filter(n=>n!==null).sort((a,b)=>a-b),n=pins.length;
    const previewTracked=tracked.filter(r=>r.preview!==null);
    return {tracked:tracked.length,firstPinMedianMs:n?(pins[Math.floor((n-1)/2)]+pins[Math.floor(n/2)])/2:null,
      helped:tracked.filter(r=>r.hint||r.outline||r.preview).length,paused:tracked.filter(r=>r.paused).length,
      previewTracked:previewTracked.length,previewed:previewTracked.filter(r=>r.preview).length};
  }
  function feedbackSummary(rows){
    const offered=clean(rows).filter(r=>r.result==='complete'&&r.feedbackOffered===true);
    const counts={offered:offered.length,yes:0,maybe:0,no:0};
    for(const row of offered)if(row.feedback)counts[row.feedback]++;
    return counts;
  }
  function rateLast(rows,vote){
    const valid=clean(rows),last=valid[valid.length-1];
    if(!votes.includes(vote)||!last||last.result!=='complete'||last.feedbackOffered!==true||last.feedback)return {rows:valid,changed:false};
    last.feedback=vote;return {rows:valid,changed:true};
  }
  function csv(rows){
    const flag=v=>v===null?'':v?'1':'0';
    return ['round,result,seconds,first_pin_seconds,hint,outline,paused,feedback_offered,play_again,preview',...clean(rows).map((r,i)=>
      [(i+1),r.result,(r.ms/1000).toFixed(1),r.firstPinMs===null?'':(r.firstPinMs/1000).toFixed(1),
        flag(r.hint),flag(r.outline),flag(r.paused),flag(r.feedbackOffered),r.feedback||'',flag(r.preview)].join(','))].join('\n')+'\n';
  }
  function cleanRelays(rows){
    return Array.isArray(rows)?rows.filter(r=>r&&results.includes(r.result)&&typeof r.resumed==='boolean'&&(r.result!=='complete'||r.resumed))
      .slice(-100).map(r=>({result:r.result,resumed:r.resumed,
        waitMs:r.resumed&&Number.isFinite(r.waitMs)&&r.waitMs>=0&&r.waitMs<=300000?Math.round(r.waitMs):null})):[];
  }
  function relaySummary(rows){
    const valid=cleanRelays(rows),waits=valid.map(r=>r.waitMs).filter(n=>n!==null).sort((a,b)=>a-b),n=waits.length;
    return {rounds:valid.length,completed:valid.filter(r=>r.result==='complete').length,
      resumed:valid.filter(r=>r.resumed).length,measured:n,medianWaitMs:n?(waits[Math.floor((n-1)/2)]+waits[Math.floor(n/2)])/2:null};
  }
  function relayCsv(rows){
    return ['relay_round,result,handoff_resumed,handoff_wait_seconds',...cleanRelays(rows).map((r,i)=>
      [i+1,r.result,r.resumed?1:0,r.waitMs===null?'':(r.waitMs/1000).toFixed(1)].join(','))].join('\n')+'\n';
  }
  return {clean,summary,diagnostics,feedbackSummary,rateLast,csv,cleanRelays,relaySummary,relayCsv};
});
