(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./geometry.js'));
  else root.CloudCircuit=factory(root.Cloudform);
})(typeof globalThis!=='undefined'?globalThis:this,function(G){
  'use strict';
  const legs=3,limit=45000;
  const specs=[
    {name:'Matchday Cloud Cup',cloudShift:0,spireShift:0,cloudStyle:0,cityStyle:3,palette:2,edits:[]},
    {name:'Matchday Cloud Pad',cloudShift:1,spireShift:0,cloudStyle:1,cityStyle:4,palette:5,edits:[]},
    {name:'Matchday Cloud Medal',cloudShift:-1,spireShift:0,cloudStyle:2,cityStyle:5,palette:7,edits:[]}
  ];
  const offsetFor=spec=>G.normalize(spec.cloudShift*17+spec.spireShift*23+spec.cloudStyle*41+spec.cityStyle*53+31);
  function startAngle(leg,course=2){
    if(!Number.isInteger(leg)||leg<0||leg>=legs||(course!==1&&course!==2))return null;
    return G.normalize(-offsetFor(specs[leg])+(course===1?52:[52,-70,82][leg]));
  }
  const models=new Map();
  function modelFor(leg){
    if(!models.has(leg)){
      const spec=specs[leg],m=G.customSilhouettes(spec);
      const offset=offsetFor(spec);
      models.set(leg,{...m,...G.buildHull(m.front,m.side),offset,views:[G.normalize(-offset),G.normalize(90-offset)]});
    }
    return models.get(leg);
  }
  const validPair=p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isInteger(n)&&n>=0&&n<36000);
  const validProof=p=>Array.isArray(p)&&p.length===legs&&p.every(validPair);
  function projectionFor(leg,centidegrees){
    if(!Number.isInteger(leg)||leg<0||leg>=legs||!Number.isInteger(centidegrees)||centidegrees<0||centidegrees>=36000)return null;
    const m=modelFor(leg),angle=centidegrees/100;
    return G.project(m.surface,G.normalize(Math.round((angle+m.offset)/2)*2));
  }
  function validPose(leg,view,n){
    const projection=projectionFor(leg,n);
    if(!projection)return false;
    const m=modelFor(leg),angle=n/100;
    const score=Math.min(G.orientationScore(angle,m.views[view]),G.softShadowSimilarity(projection,view?m.side:m.front));
    return G.canPin(score,angle,view?m.views[0]:null);
  }
  function verifyProof(proof){
    return validProof(proof)&&proof.every((pair,leg)=>pair.every((n,view)=>validPose(leg,view,n)));
  }
  function pinAngle(angle,leg,view){
    if(!Number.isFinite(angle)||!Number.isInteger(leg)||leg<0||leg>=legs||(view!==0&&view!==1))return null;
    const raw=G.normalize(angle)*100;
    // Preserve a valid pose at a rounding boundary when possible.
    for(const candidate of [Math.round(raw),Math.floor(raw),Math.ceil(raw)]){
      const n=candidate%36000;
      if(validPose(leg,view,n))return n;
    }
    return null;
  }
  const begin=(course=2)=>({splits:[],assisted:false,failed:false,...(course===2?{course:2}:{})});
  const validMs=n=>Number.isInteger(n)&&n>0&&n<=limit;
  function complete(run,ms,assisted=false,pins=null){
    if(!run||run.failed||run.splits.length>=legs)return run;
    if(!validMs(ms))return {...run,failed:true};
    const next={splits:[...run.splits,Math.round(ms)],assisted:run.assisted||assisted,failed:false,
      ...(run.course===2?{course:2}:{})};
    if(validPair(pins)&&(run.splits.length===0||run.proof?.length===run.splits.length))
      next.proof=[...(run.proof||[]),pins.slice()];
    return next;
  }
  function fail(run){return run?{...run,failed:true}:run;}
  function total(run){return (run?.splits||[]).reduce((a,b)=>a+b,0);}
  function cleanBest(raw){
    if(!raw||!Array.isArray(raw.splits)||raw.splits.length!==legs||!raw.splits.every(validMs))return null;
    const splits=raw.splits.map(Math.round);
    const best={splits,ms:splits.reduce((a,b)=>a+b,0)};
    if(raw.course===2)best.course=2;
    if(validProof(raw.proof))best.proof=raw.proof.map(p=>p.slice());
    return best;
  }
  function updateBest(previous,run){
    const best=cleanBest(previous);
    const next=run&&!run.failed&&!run.assisted?cleanBest(run):null;
    if(best&&next&&(best.course||1)!==(next.course||1))return {best,improved:false};
    return next&&(!best||next.ms<best.ms)?{best:next,improved:true}:{best,improved:false};
  }
  function encode(run){
    const result=run&&!run.assisted&&!run.failed&&cleanBest(run);
    if(!result)return null;
    const times=result.splits.map(n=>n.toString(36)).join('.');
    const prefix=result.course===2?'cc3.':'cc1.';
    if(result.proof&&verifyProof(result.proof))
      return (result.course===2?'cc3.':'cc2.')+times+'.'+result.proof.map(p=>p.map(n=>n.toString(36).padStart(3,'0')).join('')).join('.');
    return prefix+times;
  }
  function decode(input){
    if(typeof input!=='string'||input.length>1000)return null;
    let code=input.trim();
    if(code.startsWith('https://')){
      try{code=new URLSearchParams(new URL(code).hash.slice(1)).get('circuit')||'';}catch(_){return null;}
    }
    if(/^cc[23]\.[0-9a-z]{1,4}\.[0-9a-z]{1,4}\.[0-9a-z]{1,4}\.[0-9a-z]{6}\.[0-9a-z]{6}\.[0-9a-z]{6}$/.test(code)){
      const parts=code.split('.'),splits=parts.slice(1,4).map(s=>parseInt(s,36));
      if(parts.slice(1,4).some((s,i)=>splits[i].toString(36)!==s))return null;
      const proof=parts.slice(4).map(s=>[parseInt(s.slice(0,3),36),parseInt(s.slice(3),36)]);
      const best=cleanBest({splits,proof,...(parts[0]==='cc3'?{course:2}:{})});
      return best&&verifyProof(proof)?best:null;
    }
    if(/^cc3\.[0-9a-z]{1,4}\.[0-9a-z]{1,4}\.[0-9a-z]{1,4}$/.test(code)){
      const parts=code.slice(4).split('.'),splits=parts.map(s=>parseInt(s,36));
      return parts.every((s,i)=>splits[i].toString(36)===s)?cleanBest({splits,course:2}):null;
    }
    if(!/^cc1\.[0-9a-z]{1,4}\.[0-9a-z]{1,4}\.[0-9a-z]{1,4}$/.test(code))return null;
    const parts=code.slice(4).split('.'),splits=parts.map(s=>parseInt(s,36));
    if(parts.some((s,i)=>splits[i].toString(36)!==s))return null;
    return cleanBest({splits});
  }
  function difference(run,target){
    const goal=cleanBest(target);
    return goal&&run&&(run.course||1)===(goal.course||1)?
      total(run)-goal.splits.slice(0,run.splits.length).reduce((a,b)=>a+b,0):null;
  }
  return {legs,limit,specs,begin,complete,fail,total,cleanBest,updateBest,encode,decode,difference,pinAngle,verifyProof,projectionFor,startAngle};
});
