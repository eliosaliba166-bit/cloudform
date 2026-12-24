// A local, bounded record of the angles actually used during a round.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudReplay=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const normalize=a=>((a%360)+360)%360;
  const delta=(a,b)=>((b-a+540)%360)-180;
  function begin(angle,time){
    if(!Number.isFinite(angle)||!Number.isFinite(time))return null;
    angle=normalize(angle);
    return {angle,turn:angle,points:[{angle,turn:angle,time,pin:null}]};
  }
  function record(trace,angle,time,pin=null,travel=null){
    if(!trace||!Number.isFinite(angle)||!Number.isFinite(time)||![null,0,1].includes(pin))return;
    const points=trace.points,last=points.at(-1);
    if(time<last.time)return;
    if(pin!==null&&(points.some(p=>p.pin===pin)||(pin===1&&!points.some(p=>p.pin===0))))return;
    angle=normalize(angle);
    const step=Number.isFinite(travel)&&Math.abs(delta(normalize(trace.angle+travel),angle))<.1?travel:delta(trace.angle,angle);
    trace.turn+=step;trace.angle=angle;
    if(pin===null&&(time-last.time<50||Math.abs(trace.turn-last.turn)<.1))return;
    if(pin!==null&&last.pin===null&&Math.abs(last.turn-trace.turn)<.1&&time-last.time<50){
      last.pin=pin;return;
    }
    points.push({angle,turn:trace.turn,time,pin});
    // Keep both pin events and the endpoints while thinning long practice rounds.
    if(points.length>480){
      let index=0;
      trace.points=points.filter((p,i)=>i===0||i===points.length-1||p.pin!==null||(++index%2===0));
    }
  }
  function finish(trace){
    if(!trace||trace.points.length<2||![0,1].every(pin=>trace.points.some(p=>p.pin===pin)))return null;
    let t=0,pinned=0;
    const points=trace.points.map((p,i)=>{
      if(i){const prev=trace.points[i-1];t+=Math.max(35,Math.min(300,p.time-prev.time))+(prev.pin!==null?450:0);}
      if(p.pin!==null)pinned=Math.max(pinned,p.pin+1);
      return {angle:p.angle,turn:p.turn,time:t,pinned};
    });
    const raw=t+650,duration=Math.max(2200,Math.min(6000,raw));
    const scale=duration/raw;
    for(let i=0;i<points.length;i++){
      points[i].time*=scale;
      points[i].hold=trace.points[i].pin!==null?450*scale:0;
    }
    return {points,duration};
  }
  function sample(replay,time){
    if(!replay)return null;
    const {points,duration}=replay,t=Math.max(0,Math.min(duration,time));
    let lo=0,hi=points.length;
    while(lo+1<hi){const mid=(lo+hi)>>1;if(points[mid].time<=t)lo=mid;else hi=mid;}
    const a=points[lo],b=points[lo+1];
    if(!b)return {angle:a.angle,pinned:a.pinned};
    const holdTime=Math.min(a.hold,b.time-a.time);
    const fraction=Math.max(0,Math.min(1,(t-a.time-holdTime)/Math.max(.001,b.time-a.time-holdTime)));
    return {angle:normalize(a.turn+(b.turn-a.turn)*fraction),pinned:a.pinned};
  }
  return {begin,record,finish,sample};
});
