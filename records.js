(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudRecords=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function clean(rows){
    if(!Array.isArray(rows))return [];
    const seen=new Set();
    return rows.filter(r=>{
      if(!r||typeof r.key!=='string'||! /^(b:[0-8]|c:.+)$/.test(r.key)||r.key.length>16000||
        !Number.isFinite(r.ms)||!Number.isFinite(r.split)||r.split<=0||r.ms<r.split||r.ms>45000||seen.has(r.key))return false;
      seen.add(r.key);return true;
    }).slice(0,32).map(r=>({key:r.key,ms:Math.round(r.ms),split:Math.round(r.split)}));
  }
  function update(rows,key,ms,split){
    const valid=clean(rows),candidate=clean([{key,ms,split}])[0];
    const previous=valid.find(r=>r.key===key)||null;
    const improved=!!candidate&&(!previous||candidate.ms<previous.ms);
    return {rows:improved?[candidate,...valid.filter(r=>r.key!==key)].slice(0,32):valid,previous,improved};
  }
  function seconds(ms){return (Math.max(0,ms)/1000).toFixed(1)+'s';}
  function benchmarkText(target,finishedMs=null){
    if(!target||typeof target.label!=='string'||!/^Run \d{2,}$/.test(target.label)||
      !Number.isFinite(target.ms)||target.ms<1000||target.ms>45000)return '';
    const name=target.label+' · host-witnessed at start';
    if(finishedMs===null)return name+' · '+seconds(target.ms)+' to beat';
    if(!Number.isFinite(finishedMs)||finishedMs<1000||finishedMs>45000)return '';
    const tenths=Math.round(Math.abs(finishedMs-target.ms)/100);
    return !tenths?name+' · level to 0.1s':name+' · '+(tenths/10).toFixed(1)+'s '+
      (finishedMs<target.ms?'faster':'slower');
  }
  function splitComparison(split,best){
    if(!Number.isFinite(split)||split<=0||split>45000||!best||!Number.isFinite(best.split)||best.split<=0||best.split>45000)return '';
    const tenths=Math.round(Math.abs(split-best.split)/100);
    if(!tenths)return 'Level with best run at cloud';
    return (tenths/10).toFixed(1)+'s '+(split<best.split?'ahead of':'behind')+' best run at cloud';
  }
  function keyFor(id,spec){
    return spec?'c:'+ [spec.cloudShift,spec.spireShift,spec.cloudStyle,spec.cityStyle,spec.palette,JSON.stringify(spec.edits)].join('/'):'b:'+id;
  }
  function cleanBoard(rows){
    if(!Array.isArray(rows))return [];
    const seen=new Set(),out=[];
    for(const r of rows){
      if(!r||typeof r.key!=='string'||! /^(b:[0-8]|c:.+)$/.test(r.key)||r.key.length>16000||seen.has(r.key)||!Array.isArray(r.times))continue;
      const times=r.times.filter(n=>Number.isFinite(n)&&n>0&&n<=45000).map(Math.round).sort((a,b)=>a-b).slice(0,5);
      if(!times.length)continue;
      seen.add(r.key);out.push({key:r.key,times});if(out.length===32)break;
    }
    return out;
  }
  function addTime(rows,key,ms){
    const valid=cleanBoard(rows),prior=valid.find(r=>r.key===key);
    const next=cleanBoard([{key,times:[...(prior?.times||[]),ms]}])[0];
    return next?[next,...valid.filter(r=>r.key!==key)].slice(0,32):valid;
  }
  return {clean,update,seconds,benchmarkText,splitComparison,keyFor,cleanBoard,addTime};
});
